"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requireFinancingAccess } from "@/lib/credit/dossier";
import Annee from "@/lib/models/Annee";
import FinancingAccessLog from "@/lib/models/FinancingAccessLog";
import FinancingShare from "@/lib/models/FinancingShare";
import Partner from "@/lib/models/Partner";
import PartnerAgent from "@/lib/models/PartnerAgent";
import { Tenant } from "@/lib/models/User";
import type { IPartner } from "@/lib/partners/constants";
import { resolveStage, type Approval, type MeetingMode, type MissionStage } from "@/lib/partners/missions";
import {
  CONSENT_VERSION,
  SHARE_DURATIONS_MONTHS,
  normalizeScopes,
  resolveShareStatus,
  type ShareDisplayStatus,
  type ShareScope,
} from "@/lib/partners/sharing";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";
import { publishPartnerEvent } from "@/lib/utils/realtime";

/* ───── Côté tenant : vitrine des partenaires, demandes de partage, révocation, journal d'accès ───── */

export interface ShowcasePartner {
  id: string;
  institutionName: string;
  type: IPartner["type"];
  bccAgrement: string;
  website: string;
  headOffice: string;
  mission: string;
  targetClients: string;
  products: string;
}

export interface ShareableAnnee { id: string; label: string; debut: string; fin: string }

export interface TenantShareRow {
  id: string;
  partnerId: string;
  partnerName: string;
  status: ShareDisplayStatus;
  anneeLabels: string[];
  scopes: ShareScope[];
  durationMonths: number;
  message: string;
  responseNote: string;
  requestedAt: string;
  respondedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  stage: MissionStage;
  rendezVous: { at: string; mode: MeetingMode; place: string; note: string } | null;
  approval: Approval | null;
  agent: { fullName: string; phone: string } | null;
}

export interface TenantAccessLogRow { id: string; partnerName: string; anneeLabel: string; action: "CONSULTATION" | "EXPORT_PDF"; at: string }

const exerciceLabel = (debut: Date, fin: Date) => {
  const a = debut.getFullYear();
  const b = fin.getFullYear();
  return a === b ? `Exercice ${a}` : `Exercice ${a}-${b}`;
};

/** Business et Premium seulement : retourne l'identifiant du tenant ou une erreur lisible. */
async function guard(): Promise<{ ok: true; tenantId: string } | { ok: false; message: string }> {
  let tenantId: string;
  try {
    ({ tenantId } = await requireTenantSession());
  } catch {
    return { ok: false, message: "Session expirée. Reconnectez-vous." };
  }
  try {
    await requireFinancingAccess(tenantId);
  } catch {
    return { ok: false, message: "La demande de soutien à un partenaire est réservée aux packs Business et Premium." };
  }
  return { ok: true, tenantId };
}

/** Un partenaire ACTIF est visible de tous, sauf s'il est réservé à certains tenants (démonstration). */
function visibleTo(tenantId: string) {
  return {
    status: "ACTIF" as const,
    $or: [
      { visibleToTenantIds: { $exists: false } },
      { visibleToTenantIds: { $size: 0 } },
      { visibleToTenantIds: new Types.ObjectId(tenantId) },
    ],
  };
}

/** Vitrine : uniquement les partenaires ACTIFS, uniquement leurs informations publiques (jamais contact interne ni notes). */
export async function listShowcasePartners(): Promise<ActionResult<{ partners: ShowcasePartner[]; annees: ShareableAnnee[] }>> {
  const g = await guard();
  if (!g.ok) return { success: false, message: g.message };
  await connectToDb();
  const [partners, annees] = await Promise.all([
    Partner.find(visibleTo(g.tenantId))
      .select("institutionName type bccAgrement website headOffice mission targetClients products")
      .sort({ institutionName: 1 })
      .limit(100)
      .lean(),
    Annee.find({ tenantId: g.tenantId, status: { $in: ["ACTIVE", "COMPLETED"] }, "provider.status": "PAID" })
      .select("_id debut fin")
      .sort({ debut: -1 })
      .limit(10)
      .lean(),
  ]);
  return {
    success: true,
    message: "ok",
    data: {
      partners: partners.map((p) => ({
        id: p._id.toString(),
        institutionName: p.institutionName,
        type: p.type,
        bccAgrement: p.bccAgrement,
        website: p.website ?? "",
        headOffice: p.headOffice ?? "",
        mission: p.mission ?? "",
        targetClients: p.targetClients ?? "",
        products: p.products ?? "",
      })),
      annees: annees.map((a) => ({ id: a._id.toString(), label: exerciceLabel(a.debut, a.fin), debut: a.debut.toISOString(), fin: a.fin.toISOString() })),
    },
  };
}

export interface TenantPartnerEventRow { id: string; partnerName: string; label: string; note: string; at: string }

/** Événements récents (30 jours) posés par les partenaires sur les demandes du tenant : rendez-vous, étape, agent, validation. */
export async function listTenantPartnerEvents(): Promise<ActionResult<TenantPartnerEventRow[]>> {
  const g = await guard();
  if (!g.ok) return { success: false, message: g.message };
  await connectToDb();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const shares = await FinancingShare.find({ tenantId: new Types.ObjectId(g.tenantId), "history.at": { $gte: since } })
    .select("partnerId history")
    .lean();
  const partners = await Partner.find({ _id: { $in: shares.map((s) => s.partnerId) } }).select("institutionName").lean();
  const nameOf = new Map(partners.map((p) => [p._id.toString(), p.institutionName]));
  const events = shares.flatMap((s) =>
    (s.history ?? []).flatMap((h, i) =>
      h.at >= since
        ? [{ id: `${s._id}-${i}`, partnerName: nameOf.get(s.partnerId.toString()) ?? "Institution", label: h.label, note: h.note ?? "", at: h.at.toISOString() }]
        : [],
    ),
  );
  events.sort((a, b) => b.at.localeCompare(a.at));
  return { success: true, message: "ok", data: events.slice(0, 20) };
}

export async function listTenantShares(): Promise<ActionResult<{ shares: TenantShareRow[]; log: TenantAccessLogRow[] }>> {
  const g = await guard();
  if (!g.ok) return { success: false, message: g.message };
  await connectToDb();
  const tid = new Types.ObjectId(g.tenantId);
  const [shares, logs, annees] = await Promise.all([
    FinancingShare.find({ tenantId: tid }).sort({ requestedAt: -1 }).limit(100).lean(),
    FinancingAccessLog.find({ tenantId: tid }).sort({ at: -1 }).limit(50).lean(),
    Annee.find({ tenantId: tid }).select("_id debut fin").lean(),
  ]);
  const partners = await Partner.find({ _id: { $in: shares.map((s) => s.partnerId) } }).select("institutionName").lean();
  const nameOf = new Map(partners.map((p) => [p._id.toString(), p.institutionName]));
  const agents = await PartnerAgent.find({ _id: { $in: shares.flatMap((s) => (s.agentId ? [s.agentId] : [])) } }).select("partnerId fullName phone").lean();
  // Clé partenaire + agent : un agent n'est montré qu'au titre de sa propre institution.
  const agentOf = new Map(agents.map((a) => [`${a.partnerId}:${a._id}`, { fullName: a.fullName, phone: a.phone ?? "" }]));
  const labelOf = new Map(annees.map((a) => [a._id.toString(), exerciceLabel(a.debut, a.fin)]));
  const now = new Date();
  return {
    success: true,
    message: "ok",
    data: {
      shares: shares.map((s) => ({
        id: s._id.toString(),
        partnerId: s.partnerId.toString(),
        partnerName: nameOf.get(s.partnerId.toString()) ?? "Institution",
        status: resolveShareStatus({ status: s.status, expiresAt: s.expiresAt ?? null, revokedAt: s.revokedAt ?? null }, now),
        anneeLabels: s.anneeIds.map((id) => labelOf.get(id.toString()) ?? "Exercice"),
        scopes: s.scopes,
        durationMonths: s.durationMonths,
        message: s.message ?? "",
        responseNote: s.responseNote ?? "",
        requestedAt: s.requestedAt.toISOString(),
        respondedAt: s.respondedAt?.toISOString() ?? null,
        expiresAt: s.expiresAt?.toISOString() ?? null,
        revokedAt: s.revokedAt?.toISOString() ?? null,
        stage: resolveStage(s, now),
        rendezVous: s.rendezVous ? { at: s.rendezVous.at.toISOString(), mode: s.rendezVous.mode, place: s.rendezVous.place, note: s.rendezVous.note ?? "" } : null,
        approval: s.approval ? { amount: s.approval.amount, currency: s.approval.currency, durationMonths: s.approval.durationMonths, note: s.approval.note ?? "" } : null,
        agent: agentOf.get(`${s.partnerId}:${s.agentId}`) ?? null,
      })),
      log: logs.map((l) => ({
        id: l._id.toString(),
        partnerName: l.partnerName,
        anneeLabel: labelOf.get(l.anneeId.toString()) ?? "Exercice",
        action: l.action,
        at: l.at.toISOString(),
      })),
    },
  };
}

export interface ShareRequestInput {
  partnerId: string;
  anneeIds: string[];
  scopes: string[];
  durationMonths: number;
  message: string;
  /** Case de consentement explicite cochée par le tenant. */
  consent: boolean;
}

/** Demande de partage : le consentement est horodaté ici, côté serveur. Le tenant vient de la session. */
export async function requestPartnerShare(input: ShareRequestInput): Promise<ActionResult<{ id: string }>> {
  const g = await guard();
  if (!g.ok) return { success: false, message: g.message };
  if (input.consent !== true) return { success: false, message: "Le consentement explicite est requis pour partager votre dossier." };
  if (!Types.ObjectId.isValid(input.partnerId)) return { success: false, message: "Partenaire introuvable." };
  if (!(SHARE_DURATIONS_MONTHS as readonly number[]).includes(input.durationMonths)) return { success: false, message: "Durée de partage invalide." };
  const anneeIds = [...new Set((input.anneeIds ?? []).filter((id) => Types.ObjectId.isValid(id)))];
  if (anneeIds.length === 0 || anneeIds.length > 10) return { success: false, message: "Choisissez au moins un exercice à partager." };
  const scopes = normalizeScopes(input.scopes);

  await connectToDb();
  const [partner, annees, tenant] = await Promise.all([
    Partner.findOne({ _id: input.partnerId, ...visibleTo(g.tenantId) }).select("_id institutionName").lean(),
    // Les exercices doivent appartenir au tenant de la session : jamais un identifiant pris tel quel du client.
    Annee.find({ _id: { $in: anneeIds }, tenantId: g.tenantId }).select("_id").lean(),
    Tenant.findById(g.tenantId).select("designation").lean(),
  ]);
  if (!partner) return { success: false, message: "Ce partenaire n'est pas disponible." };
  if (annees.length !== anneeIds.length) return { success: false, message: "Exercice invalide." };

  const open = await FinancingShare.exists({
    tenantId: g.tenantId,
    partnerId: partner._id,
    $or: [{ status: "EN_ATTENTE" }, { status: "ACCEPTE", expiresAt: { $gt: new Date() } }],
  });
  if (open) return { success: false, message: "Une demande est déjà en cours avec cette institution. Révoquez-la avant d'en créer une autre." };

  const now = new Date();
  const share = await FinancingShare.create({
    tenantId: g.tenantId,
    partnerId: partner._id,
    anneeIds,
    scopes,
    durationMonths: input.durationMonths,
    status: "EN_ATTENTE",
    message: (input.message ?? "").trim().slice(0, 600),
    tenantName: tenant?.designation ?? "Commerce",
    consent: { acceptedAt: now, version: CONSENT_VERSION, scopes },
    requestedAt: now,
  });
  await publishPartnerEvent(partner._id.toString(), "share-requested", { shareId: share._id.toString(), tenantName: tenant?.designation ?? "Commerce" });
  revalidatePath("/financement");
  return { success: true, message: "Demande envoyée. Rien n'est visible tant que l'institution n'a pas accepté.", data: { id: share._id.toString() } };
}

/** Révocation à tout moment : l'accès du partenaire est coupé immédiatement (la règle d'accès relit la base à chaque lecture). */
export async function revokePartnerShare(shareId: string): Promise<ActionResult<null>> {
  let tenantId: string;
  try {
    ({ tenantId } = await requireTenantSession());
  } catch {
    return { success: false, message: "Session expirée. Reconnectez-vous." };
  }
  if (!Types.ObjectId.isValid(shareId)) return { success: false, message: "Demande introuvable." };
  await connectToDb();
  const now = new Date();
  const updated = await FinancingShare.findOneAndUpdate(
    { _id: shareId, tenantId, status: { $in: ["EN_ATTENTE", "ACCEPTE"] } },
    { $set: { status: "REVOQUE", revokedAt: now } },
  ).select("partnerId").lean();
  if (!updated) return { success: false, message: "Cette demande ne peut plus être révoquée." };
  await publishPartnerEvent(updated.partnerId.toString(), "share-revoked", { shareId });
  revalidatePath("/financement");
  return { success: true, message: "Partage révoqué. L'institution n'a plus accès à votre dossier.", data: null };
}
