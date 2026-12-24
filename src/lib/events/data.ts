import { Types } from "mongoose";
import { cache } from "react";
import { cached, publicCacheKey, withBuildFallback } from "@/lib/cache/redis";
import Event, { type EventPack, type EventStatus, type IEvent } from "@/lib/models/Event";
import EventRequest, { type IEventRequest, type RequestStatus } from "@/lib/models/EventRequest";
import connectToDb from "@/lib/utils/db";
import type { EventFormat, Place } from "@/lib/events/enums";
import { normalizeInviteCode } from "@/lib/events/invitation";

/* Lecture des événements. Les pages publiques ne reçoivent jamais l'adresse exacte. */

export interface PublicEventRow {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  edition: string;
  pack: EventPack;
  summary: string;
  story: string;
  highlights: string[];
  programme: Array<{ time: string; label: string }>;
  criteria: string[];
  startsAt: string;
  durationMinutes: number;
  format: EventFormat;
  province: string;
  commune: string;
  seats: number;
  coverUrl: string | null;
  gallery: Array<{ url: string; caption: string }>;
  thanks: { text: string; partners: Array<{ name: string; url: string; logoUrl: string }>; speakers: Array<{ name: string; role: string }> };
  status: EventStatus;
  statusMessage: string;
}

export interface AdminEventRow extends PublicEventRow {
  venueName: string;
  venueAddress: string;
  meetingUrl: string;
  whatsappGroupUrl: string;
  promoCode: string | null;
  requests: Record<RequestStatus, number> & { total: number };
}

export interface AdminRequestRow {
  id: string;
  fullName: string;
  phone: string;
  province: string;
  commune: string;
  metier: string;
  sellers: string;
  stores: string;
  salesTracking: string;
  timing: string;
  status: RequestStatus;
  place: Place | null;
  inviteCode: string | null;
  source: string;
  /** Angle de la publicité (utm_content : paix, liberte, perte…), null hors publicité. */
  angle: string | null;
  note: string;
  createdAt: string;
  invitedAt: string | null;
  checkedInAt: string | null;
}

type EventDoc = Omit<IEvent, "venueAddress" | "venueName" | "promoCode" | "meetingUrl" | "whatsappGroupUrl"> &
  Partial<Pick<IEvent, "venueAddress" | "venueName" | "promoCode" | "meetingUrl" | "whatsappGroupUrl">>;

function toPublic(e: EventDoc): PublicEventRow {
  return {
    id: e._id.toString(),
    slug: e.slug,
    title: e.title,
    tagline: e.tagline ?? "",
    edition: e.edition ?? "",
    pack: e.pack,
    summary: e.summary ?? "",
    story: e.story ?? "",
    highlights: e.highlights ?? [],
    programme: (e.programme ?? []).map((p) => ({ time: p.time ?? "", label: p.label ?? "" })),
    criteria: e.criteria ?? [],
    startsAt: e.startsAt.toISOString(),
    durationMinutes: e.durationMinutes,
    format: e.format ?? "PRESENTIEL",
    province: e.province || "Kinshasa",
    commune: e.commune ?? "",
    seats: e.seats,
    coverUrl: e.coverUrl ?? null,
    gallery: (e.gallery ?? []).map((g) => ({ url: g.url, caption: g.caption ?? "" })),
    thanks: {
      text: e.thanks?.text ?? "",
      partners: (e.thanks?.partners ?? []).map((p) => ({ name: p.name ?? "", url: p.url ?? "", logoUrl: p.logoUrl ?? "" })),
      speakers: (e.thanks?.speakers ?? []).map((s) => ({ name: s.name ?? "", role: s.role ?? "" })),
    },
    status: e.status,
    statusMessage: e.statusMessage ?? "",
  };
}

// Les liens du webinaire et de son groupe WhatsApp, comme l'adresse exacte, ne sont jamais exposés sur les pages publiques.
const PUBLIC_FIELDS = "-venueAddress -venueName -meetingUrl -whatsappGroupUrl -promoCode -createdBy";

/** Durée de vie (secondes) des événements publics en cache ; les actions d'administration les invalident. */
export const PUBLIC_EVENTS_TTL = 300;
/** Préfixe des clés de cache des pages événements publiques (liste et fiches). */
export const PUBLIC_EVENTS_CACHE_PREFIX = publicCacheKey("events");

/** Événements publiés : à venir (du plus proche au plus lointain) et éditions terminées. */
export const getPublicEvents = cache(
  (): Promise<{ upcoming: PublicEventRow[]; past: PublicEventRow[] }> =>
    withBuildFallback(() => cached(publicCacheKey("events", "list"), PUBLIC_EVENTS_TTL, loadPublicEvents), { upcoming: [], past: [] })
);

async function loadPublicEvents(): Promise<{ upcoming: PublicEventRow[]; past: PublicEventRow[] }> {
  await connectToDb();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [upcoming, past] = await Promise.all([
    Event.find({ status: { $in: ["OPEN", "SCHEDULED", "POSTPONED", "CANCELLED"] }, startsAt: { $gte: yesterday } })
      .select(PUBLIC_FIELDS).sort({ startsAt: 1 }).limit(30).lean<EventDoc[]>(),
    Event.find({ status: "DONE" }).select(PUBLIC_FIELDS).sort({ startsAt: -1 }).limit(30).lean<EventDoc[]>(),
  ]);
  return { upcoming: upcoming.map(toPublic), past: past.map(toPublic) };
}

/** Fiche publique d'un événement (dédoublonnée entre generateMetadata et la page). */
export const getPublicEvent = cache(async (slug: string): Promise<PublicEventRow | null> => {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  return withBuildFallback(() => cached(publicCacheKey("events", "slug", slug), PUBLIC_EVENTS_TTL, () => loadPublicEvent(slug)), null);
});

async function loadPublicEvent(slug: string): Promise<PublicEventRow | null> {
  await connectToDb();
  const event = await Event.findOne({ slug, status: { $ne: "DRAFT" } }).select(PUBLIC_FIELDS).lean<EventDoc>();
  return event ? toPublic(event) : null;
}

const emptyCounts = (): AdminEventRow["requests"] => ({
  total: 0, REQUESTED: 0, QUALIFIED: 0, INVITED: 0, CONFIRMED: 0, ATTENDED: 0, CUSTOMER: 0, DECLINED: 0,
});

function toAdmin(e: IEvent, counts = emptyCounts()): AdminEventRow {
  return { ...toPublic(e), venueName: e.venueName ?? "", venueAddress: e.venueAddress ?? "", meetingUrl: e.meetingUrl ?? "", whatsappGroupUrl: e.whatsappGroupUrl ?? "", promoCode: e.promoCode ?? null, requests: counts };
}

export async function getAdminEvents(): Promise<AdminEventRow[]> {
  await connectToDb();
  const [events, groups] = await Promise.all([
    Event.find().sort({ startsAt: -1 }).limit(200).lean<IEvent[]>(),
    EventRequest.aggregate<{ _id: { eventId: Types.ObjectId; status: RequestStatus }; count: number }>([
      { $group: { _id: { eventId: "$eventId", status: "$status" }, count: { $sum: 1 } } },
    ]),
  ]);
  const byEvent = new Map<string, AdminEventRow["requests"]>();
  for (const g of groups) {
    const key = g._id.eventId.toString();
    const counts = byEvent.get(key) ?? emptyCounts();
    counts[g._id.status] = g.count;
    counts.total += g.count;
    byEvent.set(key, counts);
  }
  return events.map((e) => toAdmin(e, byEvent.get(e._id.toString())));
}

function requestSource(r: IEventRequest): string {
  const t = r.tracking ?? {};
  if (t.utmCampaign || t.utmSource) return [t.utmSource, t.utmCampaign].filter(Boolean).join(" / ");
  if (t.fbclid) return "facebook";
  return "direct";
}

export async function getAdminEvent(id: string): Promise<{ event: AdminEventRow; requests: AdminRequestRow[] } | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectToDb();
  const [event, requests] = await Promise.all([
    Event.findById(id).lean<IEvent>(),
    EventRequest.find({ eventId: id }).sort({ createdAt: -1 }).limit(2000).lean<IEventRequest[]>(),
  ]);
  if (!event) return null;
  const counts = emptyCounts();
  for (const r of requests) {
    counts[r.status] += 1;
    counts.total += 1;
  }
  return {
    event: toAdmin(event, counts),
    requests: requests.map((r) => ({
      id: r._id.toString(),
      fullName: r.fullName,
      phone: r.phone,
      province: r.province || "Kinshasa",
      commune: r.commune,
      metier: r.metier,
      sellers: r.sellers ?? "",
      stores: r.stores ?? "",
      salesTracking: r.salesTracking ?? "",
      timing: r.timing ?? "",
      status: r.status,
      place: r.place ?? null,
      inviteCode: r.inviteCode ?? null,
      source: requestSource(r),
      angle: r.tracking?.utmContent ?? null,
      note: r.note ?? "",
      createdAt: r.createdAt.toISOString(),
      invitedAt: r.invitedAt ? r.invitedAt.toISOString() : null,
      checkedInAt: r.checkedInAt ? r.checkedInAt.toISOString() : null,
    })),
  };
}

export interface InvitationView {
  code: string;
  fullName: string;
  status: RequestStatus;
  place: Place | null;
  checkedInAt: string | null;
  event: PublicEventRow & { venueName: string; venueAddress: string; meetingUrl: string; promoCode: string | null };
}

/** Page d'invitation personnelle : l'adresse n'est montrée qu'aux invités d'un événement maintenu. */
export async function getInvitation(rawCode: string): Promise<InvitationView | null> {
  const code = normalizeInviteCode(rawCode);
  if (!code) return null;
  await connectToDb();
  const request = await EventRequest.findOne({ inviteCode: code }).lean<IEventRequest>();
  if (!request || request.status === "DECLINED") return null;
  const event = await Event.findById(request.eventId).lean<IEvent>();
  if (!event || event.status === "DRAFT") return null;
  const showAddress = event.status === "OPEN" || event.status === "SCHEDULED";
  return {
    code,
    fullName: request.fullName,
    status: request.status,
    place: request.place ?? null,
    checkedInAt: request.checkedInAt ? request.checkedInAt.toISOString() : null,
    event: {
      ...toPublic(event),
      venueName: showAddress ? event.venueName ?? "" : "",
      venueAddress: showAddress ? event.venueAddress ?? "" : "",
      meetingUrl: showAddress ? event.meetingUrl ?? "" : "",
      promoCode: event.promoCode ?? null,
    },
  };
}
