"use server";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { Types } from "mongoose";
import ExcelJS from "exceljs";

import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import { getSessionSecret } from "@/lib/auth/session";
import { invalidateCachePrefix } from "@/lib/cache/redis";
import { PLACE_LABELS, REQUEST_STATUS_LABELS, TZ, SELLER_RANGES, STORE_RANGES, eventLocationLabel, formatEventDate, formatEventTime, whatsappLink } from "@/lib/events/constants";
import { EVENT_FORMATS, PLACES, type EventFormat, type Place } from "@/lib/events/enums";
import { DEFAULT_PROVINCE, RDC_PROVINCE_NAMES, isLocalityOf } from "@/lib/geo/rdc";
import { PUBLIC_EVENTS_CACHE_PREFIX } from "@/lib/events/data";
import { normalizeWhatsappGroupUrl } from "@/lib/events/whatsapp-group";
import { generateInviteCode, invitationPath, normalizeInviteCode } from "@/lib/events/invitation";
import { sendMetaEvent } from "@/lib/meta/capi";
import { inviteStageEventId, isTrackedInviteStage, scheduleInviteStage } from "@/lib/events/conversion";
import Event, { EVENT_PACKS, EVENT_STATUSES, type EventPack, type EventStatus } from "@/lib/models/Event";
import EventRequest, { REQUEST_STATUSES, type RequestStatus } from "@/lib/models/EventRequest";
import PlatformPromo from "@/lib/models/PlatformPromo";
import { isPlan, promoCoversPlan } from "@/lib/payments/plans";
import { normalizeCode } from "@/lib/payments/pricing";
import { appOrigin } from "@/lib/utils/app-url";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";
import { smsNotifier } from "@/lib/utils/sms";

const KINSHASA_OFFSET = "+01:00";
const SESSION_EXPIRED = { success: false, message: "Session administrateur expiree." } as const;

/** Invalide le cache Redis des pages publiques (liste et fiches) puis les pages ISR concernées. */
async function revalidateEvents(slug?: string) {
  await invalidateCachePrefix(PUBLIC_EVENTS_CACHE_PREFIX);
  revalidatePath("/evenements");
  if (slug) revalidatePath(`/evenements/${slug}`);
  revalidatePath("/platform/evenements");
}

const lines = (value: string | undefined, max = 20) =>
  (value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, max);

const isCloudinaryUrl = (value: string) => /^https:\/\/res\.cloudinary\.com\/[^\s"'<>]+$/.test(value);
const isWebUrl = (value: string) => /^https?:\/\/[^\s"'<>]+$/.test(value);

/* ───── Événements (administrateur) ───── */

export interface EventInput {
  slug: string;
  title: string;
  tagline: string;
  edition: string;
  pack: string;
  summary: string;
  story: string;
  highlights: string;
  programme: string;
  criteria: string;
  date: string;
  time: string;
  durationMinutes: number | string;
  /** Absent (anciens appels) = présentiel. */
  format?: string;
  /** Absent (anciens appels) = Kinshasa. */
  province?: string;
  commune: string;
  venueName: string;
  venueAddress: string;
  meetingUrl?: string;
  /** Webinaire : lien du groupe WhatsApp proposé à la fin de l'inscription. */
  whatsappGroupUrl?: string;
  seats: number | string;
  promoCode: string;
  coverUrl: string;
}

async function parseEventInput(input: EventInput) {
  const errors: Record<string, string> = {};
  const slug = (input.slug ?? "").trim().toLowerCase();
  const title = (input.title ?? "").trim();
  const pack = input.pack as EventPack;
  const startsAt = new Date(`${(input.date ?? "").trim()}T${(input.time ?? "").trim()}:00${KINSHASA_OFFSET}`);
  const durationMinutes = Number(input.durationMinutes);
  const seats = Number(input.seats);
  const format: EventFormat = EVENT_FORMATS.includes(input.format as EventFormat) ? (input.format as EventFormat) : "PRESENTIEL";
  const province = (input.province ?? "").trim() || DEFAULT_PROVINCE;
  const commune = format === "WEBINAIRE" ? "" : (input.commune ?? "").trim();
  const meetingUrl = format === "WEBINAIRE" ? (input.meetingUrl ?? "").trim() : "";
  const groupInput = format === "WEBINAIRE" ? (input.whatsappGroupUrl ?? "").trim() : "";
  const whatsappGroupUrl = normalizeWhatsappGroupUrl(groupInput);
  const promoCode = input.promoCode?.trim() ? normalizeCode(input.promoCode) : null;
  const coverUrl = (input.coverUrl ?? "").trim() || null;

  if (!/^[a-z0-9-]{3,80}$/.test(slug)) errors.slug = "3 a 80 caracteres : lettres minuscules, chiffres et tirets.";
  if (title.length < 3 || title.length > 120) errors.title = "Titre entre 3 et 120 caracteres.";
  if (!EVENT_PACKS.includes(pack)) errors.pack = "Choisissez un pack.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "") || !/^\d{2}:\d{2}$/.test(input.time ?? "") || Number.isNaN(startsAt.getTime())) {
    errors.date = "Date et heure obligatoires.";
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 600) errors.durationMinutes = "Entre 15 et 600 minutes.";
  if (!Number.isInteger(seats) || seats < 1 || seats > 1000) errors.seats = "Entre 1 et 1000 places.";
  if (!RDC_PROVINCE_NAMES.includes(province)) errors.province = "Choisissez une province.";
  else if (format === "PRESENTIEL" && !isLocalityOf(province, commune)) errors.commune = "Choisissez la commune, la ville ou le territoire.";
  if (format === "WEBINAIRE" && meetingUrl && !isWebUrl(meetingUrl)) errors.meetingUrl = "Lien https:// attendu (Zoom, Meet, Teams…).";
  if (groupInput && !whatsappGroupUrl) errors.whatsappGroupUrl = "Lien de groupe attendu : https://chat.whatsapp.com/…";
  if (coverUrl && !isCloudinaryUrl(coverUrl)) errors.coverUrl = "Image a televerser depuis ce formulaire.";
  if (promoCode) {
    const promo = await PlatformPromo.findOne({ code: promoCode }).select("plans").lean();
    if (!promo) errors.promoCode = "Ce code promo n'existe pas. Creez-le d'abord dans Codes promo.";
    else if (isPlan(pack) && !promoCoversPlan(promo.plans, pack)) errors.promoCode = "Ce code promo ne vaut pas pour le pack de cet evenement.";
  }

  const programme = lines(input.programme, 30).map((line) => {
    const [time, ...rest] = line.split("|");
    return rest.length ? { time: time.trim(), label: rest.join("|").trim() } : { time: "", label: time.trim() };
  });

  return {
    errors,
    fields: {
      slug,
      title,
      tagline: (input.tagline ?? "").trim().slice(0, 200),
      edition: (input.edition ?? "").trim().toUpperCase().slice(0, 20),
      pack,
      summary: (input.summary ?? "").trim().slice(0, 400),
      story: (input.story ?? "").trim().slice(0, 6000),
      highlights: lines(input.highlights, 10),
      programme,
      criteria: lines(input.criteria, 10),
      startsAt,
      durationMinutes,
      format,
      province,
      commune,
      venueName: format === "WEBINAIRE" ? "" : (input.venueName ?? "").trim().slice(0, 120),
      venueAddress: format === "WEBINAIRE" ? "" : (input.venueAddress ?? "").trim().slice(0, 300),
      meetingUrl: meetingUrl.slice(0, 500),
      whatsappGroupUrl: whatsappGroupUrl ?? "",
      seats,
      promoCode,
      coverUrl,
    },
  };
}

export async function createEvent(input: EventInput): Promise<ActionResult<{ id: string }>> {
  const admin = await getPlatformAdmin();
  if (!admin) return SESSION_EXPIRED;
  await connectToDb();
  const { errors, fields } = await parseEventInput(input);
  if (Object.keys(errors).length) return { success: false, message: "Verifiez les champs indiques.", errors };
  if (await Event.exists({ slug: fields.slug })) {
    return { success: false, message: "Cette adresse de page existe deja.", errors: { slug: "Deja utilisee par un autre evenement." } };
  }
  const event = await Event.create({ ...fields, status: "DRAFT", createdBy: admin.email });
  await revalidateEvents();
  return { success: true, message: "Evenement cree en brouillon.", data: { id: event._id.toString() } };
}

export async function updateEvent(id: string, input: EventInput): Promise<ActionResult<{ id: string }>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Evenement introuvable." };
  await connectToDb();
  const { errors, fields } = await parseEventInput(input);
  if (Object.keys(errors).length) return { success: false, message: "Verifiez les champs indiques.", errors };
  if (await Event.exists({ slug: fields.slug, _id: { $ne: id } })) {
    return { success: false, message: "Cette adresse de page existe deja.", errors: { slug: "Deja utilisee par un autre evenement." } };
  }
  const previous = await Event.findByIdAndUpdate(id, { $set: fields }).select("slug").lean();
  if (!previous) return { success: false, message: "Evenement introuvable." };
  await revalidateEvents(previous.slug);
  await revalidateEvents(fields.slug);
  return { success: true, message: "Evenement enregistre.", data: { id } };
}

export async function setEventStatus(id: string, status: EventStatus, statusMessage = ""): Promise<ActionResult<null>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id) || !EVENT_STATUSES.includes(status)) return { success: false, message: "Statut invalide." };
  if ((status === "POSTPONED" || status === "CANCELLED") && statusMessage.trim().length < 5) {
    return { success: false, message: "Expliquez la situation aux inscrits.", errors: { statusMessage: "Message obligatoire (5 caracteres minimum)." } };
  }
  await connectToDb();
  const event = await Event.findByIdAndUpdate(id, { $set: { status, statusMessage: statusMessage.trim().slice(0, 500) } }).select("slug").lean();
  if (!event) return { success: false, message: "Evenement introuvable." };
  await revalidateEvents(event.slug);
  return { success: true, message: "Statut mis a jour.", data: null };
}

/**
 * Supprime un événement et toutes ses demandes d'invitation (action irréversible, confirmée dans l'interface).
 * Les invitations envoyées deviennent invalides : préférer « Annulé » pour un événement réel déjà communiqué.
 */
export async function deleteEvent(id: string): Promise<ActionResult<{ requests: number }>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Evenement introuvable." };
  await connectToDb();
  const deleted = await Event.findByIdAndDelete(id).select("slug").lean();
  if (!deleted) return { success: false, message: "Evenement introuvable." };
  const { deletedCount } = await EventRequest.deleteMany({ eventId: deleted._id });
  await revalidateEvents(deleted.slug);
  return {
    success: true,
    message: deletedCount ? `Evenement supprime avec ses ${deletedCount} demande(s).` : "Evenement supprime.",
    data: { requests: deletedCount },
  };
}

export interface EventMemoriesInput {
  gallery: Array<{ url: string; caption: string }>;
  thanksText: string;
  /** Une ligne par partenaire : « Nom | lien | logo ». */
  partners: string;
  /** Une ligne par intervenant : « Nom | rôle ». */
  speakers: string;
}

/** Galerie et remerciements, affichés une fois l'événement terminé. */
export async function updateEventMemories(id: string, input: EventMemoriesInput): Promise<ActionResult<null>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Evenement introuvable." };
  const gallery = (input.gallery ?? []).slice(0, 40).map((g) => ({ url: (g.url ?? "").trim(), caption: (g.caption ?? "").trim().slice(0, 160) }));
  if (gallery.some((g) => !isCloudinaryUrl(g.url))) return { success: false, message: "Photo invalide : televersez-la depuis ce formulaire." };
  const partners = lines(input.partners, 20).map((line) => {
    const [name, url = "", logoUrl = ""] = line.split("|").map((part) => part.trim());
    return { name: name.slice(0, 80), url: isWebUrl(url) ? url : "", logoUrl: isCloudinaryUrl(logoUrl) ? logoUrl : "" };
  });
  const speakers = lines(input.speakers, 20).map((line) => {
    const [name, role = ""] = line.split("|").map((part) => part.trim());
    return { name: name.slice(0, 80), role: role.slice(0, 120) };
  });
  await connectToDb();
  const event = await Event.findByIdAndUpdate(id, {
    $set: { gallery, thanks: { text: (input.thanksText ?? "").trim().slice(0, 3000), partners, speakers } },
  })
    .select("slug")
    .lean();
  if (!event) return { success: false, message: "Evenement introuvable." };
  await revalidateEvents(event.slug);
  return { success: true, message: "Galerie et remerciements enregistres.", data: null };
}

/* ───── Demandes d'invitation (administrateur) ───── */

export async function setRequestStatus(id: string, status: RequestStatus): Promise<ActionResult<null>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id) || !REQUEST_STATUSES.includes(status)) return { success: false, message: "Statut invalide." };
  await connectToDb();
  const set: Record<string, unknown> = { status };
  if (status === "CONFIRMED") set.confirmedAt = new Date();
  if (status === "ATTENDED") set.checkedInAt = new Date();
  const previous = await EventRequest.findOneAndUpdate({ _id: id }, { $set: set }).select("status").lean();
  if (!previous) return { success: false, message: "Demande introuvable." };
  if (previous.status !== status && isTrackedInviteStage(status)) scheduleInviteStage({ requestId: id, stage: status });
  revalidatePath("/platform/evenements");
  return { success: true, message: "Statut mis a jour.", data: null };
}

/** Supprime une demande d'invitation (doublon, test, demande abusive). Son code d'invitation devient invalide. */
export async function deleteRequest(id: string): Promise<ActionResult<null>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Demande introuvable." };
  await connectToDb();
  const deleted = await EventRequest.findByIdAndDelete(id).select("inviteCode").lean();
  if (!deleted) return { success: false, message: "Demande introuvable." };
  if (deleted.inviteCode) revalidatePath(invitationPath(deleted.inviteCode));
  revalidatePath("/platform/evenements");
  return { success: true, message: "Demande supprimee.", data: null };
}

export async function setRequestNote(id: string, note: string): Promise<ActionResult<null>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Demande introuvable." };
  await connectToDb();
  await EventRequest.updateOne({ _id: id }, { $set: { note: (note ?? "").trim().slice(0, 500) } });
  revalidatePath("/platform/evenements");
  return { success: true, message: "Note enregistree.", data: null };
}

/** Liste des demandes en Excel : une feuille « Toutes » puis une feuille par zone (commune). Les demandes refusées sont exclues. */
export async function exportEventRequests(id: string): Promise<ActionResult<{ buffer: number[]; filename: string }>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Evenement introuvable." };
  await connectToDb();
  const [event, requests] = await Promise.all([
    Event.findById(id).select("slug title").lean<{ slug: string; title: string }>(),
    EventRequest.find({ eventId: id, status: { $ne: "DECLINED" } }).sort({ commune: 1, createdAt: 1 }).limit(2000).lean(),
  ]);
  if (!event) return { success: false, message: "Evenement introuvable." };

  const workbook = new ExcelJS.Workbook();
  const columns = [
    { header: "Nom", key: "name", width: 28 },
    { header: "Telephone", key: "phone", width: 18 },
    { header: "Province", key: "province", width: 16 },
    { header: "Commune / territoire", key: "commune", width: 22 },
    { header: "Activite", key: "metier", width: 30 },
    { header: "Boutiques", key: "stores", width: 20 },
    { header: "Vendeurs", key: "sellers", width: 18 },
    { header: "Statut", key: "status", width: 12 },
    { header: "Place", key: "place", width: 16 },
    { header: "Note", key: "note", width: 30 },
  ];
  const rows = requests.map((r) => ({
    name: r.fullName,
    phone: `+${r.phone}`,
    province: r.province || DEFAULT_PROVINCE,
    commune: r.commune,
    metier: r.metier,
    stores: r.stores ?? "",
    sellers: r.sellers ?? "",
    status: REQUEST_STATUS_LABELS[r.status],
    place: r.place ? PLACE_LABELS[r.place] : "",
    note: r.note ?? "",
  }));
  const addSheet = (name: string, data: typeof rows) => {
    const sheet = workbook.addWorksheet(name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
    sheet.columns = columns;
    sheet.addRows(data);
    const header = sheet.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF465FFF" } };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  };
  addSheet("Toutes", rows);
  const zones = [...new Set(rows.map((r) => r.commune))].sort((a, b) => a.localeCompare(b, "fr"));
  for (const zone of zones) addSheet(zone, rows.filter((r) => r.commune === zone));

  const buffer = Array.from(new Uint8Array(await workbook.xlsx.writeBuffer()));
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: TZ });
  return { success: true, message: `${rows.length} demandes exportees.`, data: { buffer, filename: `${event.slug}-demandes-${day}.xlsx` } };
}

type InvitationPayload = { code: string; invitationUrl: string; message: string; whatsappUrl: string; phone: string };

/** Attribue le code personnel (une seule fois) et prépare le message d'invitation. */
async function prepareInvitation(id: string, place?: Place): Promise<ActionResult<InvitationPayload>> {
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Demande introuvable." };
  await connectToDb();
  const request = await EventRequest.findById(id).lean();
  if (!request) return { success: false, message: "Demande introuvable." };
  if (request.status === "DECLINED") return { success: false, message: "Cette demande est refusee." };
  const event = await Event.findById(request.eventId).lean();
  if (!event || !["OPEN", "SCHEDULED"].includes(event.status)) {
    return { success: false, message: "L'evenement doit etre ouvert ou programme pour inviter." };
  }

  let code = request.inviteCode;
  for (let attempt = 0; !code && attempt < 5; attempt += 1) {
    const candidate = generateInviteCode();
    try {
      const updated = await EventRequest.updateOne({ _id: id, inviteCode: null }, { $set: { inviteCode: candidate } });
      if (updated.modifiedCount) code = candidate;
      else code = (await EventRequest.findById(id).select("inviteCode").lean())?.inviteCode ?? null;
    } catch {
      // Collision très improbable sur l'index unique : nouvel essai.
    }
  }
  if (!code) return { success: false, message: "Impossible de generer le code d'invitation." };

  await EventRequest.updateOne(
    { _id: id, status: { $in: ["REQUESTED", "QUALIFIED"] } },
    { $set: { status: "INVITED", invitedAt: new Date() } },
  );

  const invitationUrl = `${await appOrigin()}${invitationPath(code)}`;
  const firstName = request.fullName.split(/\s+/)[0];
  const when = `${formatEventDate(event.startsAt.toISOString())} a ${formatEventTime(event.startsAt.toISOString())}`;
  const online = event.format === "WEBINAIRE";
  const inviteWhat = online ? "lien de connexion au webinaire" : "adresse et QR code d'entree";
  const message = place && !online
    ? `Bonjour ${firstName}, merci pour votre choix : votre place ${PLACE_LABELS[place]} au TEKA-Talk « ${event.title} » est confirmee.\n` +
      `${when}, ${eventLocationLabel(event)}.\n` +
      `Votre invitation personnelle (${inviteWhat}) : ${invitationUrl}\n` +
      `Presentez ce QR code a l'entree. A bientot !\nELMES-TEKA`
    : `Bonjour ${firstName}, votre place au ${online ? "webinaire" : "TEKA-Talk"} « ${event.title} » est reservee.\n` +
      `${when}, ${eventLocationLabel(event)}.\n` +
      `Votre invitation personnelle (${inviteWhat}) : ${invitationUrl}\n` +
      (online ? `Connectez-vous quelques minutes avant le debut.\nELMES-TEKA` : `Repondez OUI pour confirmer votre presence. Places limitees.\nELMES-TEKA`);

  revalidatePath("/platform/evenements");
  return {
    success: true,
    message: "Invitation prete.",
    data: { code, invitationUrl, message, whatsappUrl: whatsappLink(request.phone, message), phone: request.phone },
  };
}

/**
 * Parcours WhatsApp : l'invité choisit sa place (Gold, Argent, Bronze) dans le catalogue, l'administrateur la reporte ici.
 * Une seule action : place enregistrée, code d'invitation créé si besoin, demande confirmée, message avec le QR prêt à envoyer.
 */
export async function confirmRequestPlace(id: string, place: Place): Promise<ActionResult<InvitationPayload>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id) || !PLACES.includes(place)) return { success: false, message: "Place invalide." };
  await connectToDb();
  const placed = await EventRequest.updateOne({ _id: id, status: { $ne: "DECLINED" } }, { $set: { place } });
  if (!placed.matchedCount) return { success: false, message: "Demande introuvable ou refusee." };
  const prepared = await prepareInvitation(id, place);
  if (!prepared.success) return prepared;
  const confirmed = await EventRequest.findOneAndUpdate(
    { _id: id, status: "INVITED" },
    { $set: { status: "CONFIRMED", confirmedAt: new Date() } },
  )
    .select("_id")
    .lean();
  if (confirmed) scheduleInviteStage({ requestId: id, stage: "CONFIRMED" });
  revalidatePath(invitationPath(prepared.data.code));
  return { ...prepared, message: `Place ${PLACE_LABELS[place]} confirmee.` };
}

/** Invitation par WhatsApp (sans API) : le navigateur de l'administrateur ouvre la discussion pré-remplie. */
export async function inviteRequest(id: string): Promise<ActionResult<InvitationPayload>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  return prepareInvitation(id);
}

/** Invitation par SMS (Coussema), en complément de WhatsApp. */
export async function inviteRequestBySms(id: string): Promise<ActionResult<InvitationPayload>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  const prepared = await prepareInvitation(id);
  if (!prepared.success) return prepared;
  const sent = await smsNotifier.send_simple({ phone: prepared.data.phone, message: prepared.data.message, clientReference: `TK-${id}` });
  if (!sent.success) return { success: false, message: sent.error ?? "Envoi du SMS impossible." };
  return { ...prepared, message: "SMS envoye." };
}

/** Accueil le jour J : le QR scanné ouvre la page d'invitation, l'administrateur marque la présence. */
export async function checkInInvitation(rawCode: string): Promise<ActionResult<{ fullName: string }>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  const code = normalizeInviteCode(rawCode);
  if (!code) return { success: false, message: "Code invalide." };
  await connectToDb();
  // Un invité qui a déjà payé son pack (CUSTOMER) doit aussi pouvoir entrer : on garde son statut client.
  const request = await EventRequest.findOne({ inviteCode: code, status: { $in: ["INVITED", "CONFIRMED", "ATTENDED", "CUSTOMER"] } })
    .select("fullName status checkedInAt")
    .lean();
  if (!request) return { success: false, message: "Invitation introuvable ou deja traitee." };
  if (!request.checkedInAt) {
    const set = request.status === "CUSTOMER" ? { checkedInAt: new Date() } : { status: "ATTENDED" as const, checkedInAt: new Date() };
    // Filtre sur checkedInAt vide : deux scans simultanés n'enregistrent la présence qu'une fois.
    const updated = await EventRequest.updateOne({ _id: request._id, checkedInAt: null }, { $set: set });
    if (updated.modifiedCount === 1) scheduleInviteStage({ requestId: String(request._id), stage: "ATTENDED" });
  }
  revalidatePath(invitationPath(code));
  revalidatePath("/platform/evenements");
  return {
    success: true,
    message: request.checkedInAt ? "Deja enregistre a l'entree." : "Presence enregistree.",
    data: { fullName: request.fullName },
  };
}

/* ───── Actions publiques ───── */

/** L'invité confirme sa venue depuis sa page d'invitation (le code personnel fait office de preuve). */
export async function confirmInvitation(rawCode: string): Promise<ActionResult<null>> {
  const code = normalizeInviteCode(rawCode);
  if (!code) return { success: false, message: "Invitation introuvable." };
  await connectToDb();
  const confirmed = await EventRequest.findOneAndUpdate({ inviteCode: code, status: "INVITED" }, { $set: { status: "CONFIRMED", confirmedAt: new Date() } })
    .select("_id")
    .lean();
  if (!confirmed && !(await EventRequest.exists({ inviteCode: code, status: { $in: ["CONFIRMED", "ATTENDED", "CUSTOMER"] } }))) {
    return { success: false, message: "Invitation introuvable." };
  }
  if (confirmed) scheduleInviteStage({ requestId: String(confirmed._id), stage: "CONFIRMED", byInvitee: true });
  revalidatePath(invitationPath(code));
  revalidatePath("/platform/evenements");
  return { success: true, message: "Merci, votre presence est confirmee.", data: null };
}

/** Numéro congolais saisi librement (0812…, +243 812…) ramené au format stocké 243XXXXXXXXX ; null si invalide. */
function toRequestPhone(raw: string | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  const local = digits.startsWith("243") ? digits.slice(3) : digits.replace(/^0/, "");
  return /^[89]\d{8}$/.test(local) ? `243${local}` : null;
}

type PlaceResult = { firstName: string; place: Place; placeEventId: string | null };

/**
 * Place choisie par l'invité lui-même : place enregistrée, code d'invitation créé, demande « Invitée »,
 * puis conversion Meta « PlaceChosen » (après l'écriture en base). Place figée une fois la demande confirmée.
 */
async function applyPlace(requestId: string, place: Place): Promise<ActionResult<PlaceResult>> {
  const request = await EventRequest.findById(requestId).select("fullName status place").lean();
  if (!request) return { success: false, message: "Demande introuvable." };
  const firstName = request.fullName.split(/\s+/)[0];
  if (request.status === "DECLINED") return { success: false, message: "Cette demande n'a pas ete retenue. Ecrivez-nous sur WhatsApp." };
  if (["CONFIRMED", "ATTENDED", "CUSTOMER"].includes(request.status)) {
    return { success: true, message: "Votre place est deja confirmee.", data: { firstName, place: request.place ?? place, placeEventId: null } };
  }
  await EventRequest.updateOne({ _id: requestId }, { $set: { place } });
  const prepared = await prepareInvitation(requestId);
  if (!prepared.success) return prepared;
  scheduleInviteStage({ requestId, stage: "PLACE", byInvitee: true });
  return {
    success: true,
    message: `Place ${PLACE_LABELS[place]} enregistree.`,
    data: { firstName, place, placeEventId: inviteStageEventId(requestId, "PLACE") },
  };
}

const parsePlace = (value: string | undefined): Place | null => {
  const place = (value ?? "").trim().toUpperCase() as Place;
  return PLACES.includes(place) ? place : null;
};

/** Jeton remis à l'auteur d'une nouvelle demande pour choisir sa place (étape 3 du formulaire), sans exposer l'identifiant seul. */
const placeSignature = (requestId: string) => createHmac("sha256", getSessionSecret()).update(`event-place:${requestId}`).digest("base64url");
const placeTokenFor = (requestId: string) => `${requestId}.${placeSignature(requestId)}`;

function requestIdFromPlaceToken(token: string | undefined): string | null {
  const [id, signature] = (token ?? "").split(".");
  if (!id || !signature || !Types.ObjectId.isValid(id)) return null;
  const expected = Buffer.from(placeSignature(id));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

/** Étape 3 du formulaire (facultative) : choix de la place juste après la demande. */
export async function choosePlaceAfterRequest(input: { token: string; place: string }): Promise<ActionResult<PlaceResult>> {
  const place = parsePlace(input.place);
  if (!place) return { success: false, message: "Choisissez une place Gold, Argent ou Bronze." };
  const requestId = requestIdFromPlaceToken(input.token);
  if (!requestId) return { success: false, message: "Lien expire. Choisissez votre place depuis WhatsApp." };
  await connectToDb();
  return applyPlace(requestId, place);
}

/**
 * Lien des fiches du catalogue WhatsApp (slug + place, numéro saisi ou passé dans le lien).
 * Retrouve la demande par événement + numéro. Le QR n'est pas affiché (n'importe qui peut taper un numéro) :
 * l'équipe l'envoie sur WhatsApp en confirmant.
 */
export async function choosePlace(input: { eventSlug: string; place: string; phone: string }): Promise<ActionResult<PlaceResult>> {
  const place = parsePlace(input.place);
  if (!place) return { success: false, message: "Choisissez une place Gold, Argent ou Bronze." };
  const phone = toRequestPhone(input.phone);
  if (!phone) return { success: false, message: "Numero WhatsApp congolais attendu, ex. 0812345678.", errors: { phone: "Numero WhatsApp congolais attendu, ex. 0812345678." } };
  await connectToDb();
  const event = await Event.findOne({ slug: (input.eventSlug ?? "").trim().toLowerCase(), status: { $in: ["OPEN", "SCHEDULED"] } }).select("_id").lean();
  if (!event) return { success: false, message: "Les invitations sont fermees pour cet evenement." };
  const request = await EventRequest.findOne({ eventId: event._id, phone }).select("_id").lean();
  if (!request) return { success: false, message: "Aucune demande avec ce numero. Remplissez d'abord le formulaire de l'atelier." };
  return applyPlace(String(request._id), place);
}

export interface InvitationRequestInput {
  eventSlug: string;
  fullName: string;
  phone: string;
  /** Absent (ancien formulaire) = Kinshasa. */
  province?: string;
  commune: string;
  metier: string;
  sellers: string;
  stores: string;
  consent: boolean;
  /** Champ piège invisible : rempli uniquement par les robots. */
  website?: string;
  tracking?: { utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string; fbclid?: string; pageUrl?: string };
}

const short = (value: unknown, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : undefined);

export async function requestInvitation(
  input: InvitationRequestInput,
): Promise<ActionResult<{ metaEventId: string; firstName: string; placeToken: string | null; groupUrl: string | null }>> {
  const errors: Record<string, string> = {};
  const fullName = (input.fullName ?? "").trim().replace(/\s+/g, " ");
  const phone = toRequestPhone(input.phone);
  const province = (input.province ?? "").trim() || DEFAULT_PROVINCE;
  const commune = (input.commune ?? "").trim();
  const metier = (input.metier ?? "").trim();

  if (fullName.length < 3 || fullName.length > 80) errors.fullName = "Indiquez votre nom (3 caracteres minimum).";
  if (!phone) errors.phone = "Numero WhatsApp congolais attendu, ex. 0812345678.";
  if (!RDC_PROVINCE_NAMES.includes(province)) errors.commune = "Choisissez votre province.";
  else if (!isLocalityOf(province, commune)) errors.commune = "Choisissez votre commune, ville ou territoire.";
  if (metier.length < 2 || metier.length > 80) errors.metier = "Indiquez votre activite.";
  if (!(SELLER_RANGES as readonly string[]).includes(input.sellers)) errors.sellers = "Choisissez une reponse.";
  if (!(STORE_RANGES as readonly string[]).includes(input.stores)) errors.stores = "Choisissez une reponse.";
  if (!input.consent) errors.consent = "Votre accord est necessaire pour vous recontacter.";
  if (!phone || Object.keys(errors).length) return { success: false, message: "Verifiez les champs indiques.", errors };

  const firstName = fullName.split(" ")[0];
  // Robot : on répond comme si tout allait bien, sans rien enregistrer.
  if (input.website) return { success: true, message: "Demande recue.", data: { metaEventId: randomUUID(), firstName, placeToken: null, groupUrl: null } };

  // En-têtes et cookies lus en parallèle de la base.
  const [, h, jar] = await Promise.all([connectToDb(), headers(), cookies()]);
  const event = await Event.findOne({ slug: (input.eventSlug ?? "").trim().toLowerCase(), status: "OPEN" }).select("_id title slug format whatsappGroupUrl").lean();
  if (!event) return { success: false, message: "Les demandes sont fermees pour cet evenement." };

  // Webinaire : le groupe WhatsApp remplace la discussion, y compris pour une personne déjà inscrite qui revient.
  const groupUrl = event.format === "WEBINAIRE" ? normalizeWhatsappGroupUrl(event.whatsappGroupUrl) : null;

  const existing = await EventRequest.findOne({ eventId: event._id, phone }).select("metaEventId").lean();
  if (existing) return { success: true, message: "Votre demande est deja enregistree.", data: { metaEventId: existing.metaEventId, firstName, placeToken: null, groupUrl } };

  const fbclid = short(input.tracking?.fbclid, 500);
  const fbc = jar.get("_fbc")?.value ?? (fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined);
  const tracking = {
    utmSource: short(input.tracking?.utmSource, 100),
    utmMedium: short(input.tracking?.utmMedium, 100),
    utmCampaign: short(input.tracking?.utmCampaign, 150),
    utmContent: short(input.tracking?.utmContent, 150),
    fbclid,
    fbp: jar.get("_fbp")?.value?.slice(0, 200),
    fbc: fbc?.slice(0, 600),
    pageUrl: short(input.tracking?.pageUrl, 500),
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || undefined,
    userAgent: short(h.get("user-agent") ?? undefined, 400),
  };
  const metaEventId = randomUUID();

  let created;
  try {
    created = await EventRequest.create({
      eventId: event._id,
      fullName,
      phone,
      province,
      commune,
      metier,
      sellers: input.sellers,
      stores: input.stores,
      tracking,
      metaEventId,
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return { success: true, message: "Votre demande est deja enregistree.", data: { metaEventId, firstName, placeToken: null, groupUrl } };
    }
    throw error;
  }

  // Après l'écriture en base : conversion « Lead » côté serveur (dédoublonnée avec le pixel par event_id).
  after(() =>
    sendMetaEvent({
      eventName: "Lead",
      eventId: metaEventId,
      eventSourceUrl: tracking.pageUrl,
      user: { phone, firstName, city: commune, ip: tracking.ip, userAgent: tracking.userAgent, fbp: tracking.fbp, fbc: tracking.fbc },
      customData: { content_name: event.title, content_category: "TEKA-Talk" },
    }),
  );

  // Pas de revalidatePath : /platform/evenements est rendu à chaque visite (force-dynamic).
  // L'appeler ici faisait recalculer la fiche publique dans la réponse au visiteur (plusieurs secondes).
  return { success: true, message: "Demande recue.", data: { metaEventId, firstName, placeToken: placeTokenFor(String(created._id)), groupUrl } };
}
