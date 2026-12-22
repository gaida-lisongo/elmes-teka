"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requirePartnerSession, type PartnerSession } from "@/lib/auth/partner-session";
import FinancingShare from "@/lib/models/FinancingShare";
import PartnerAgent from "@/lib/models/PartnerAgent";
import {
  MEETING_MODE_LABELS,
  STAGE_STATE_LABELS,
  agentAssignable,
  canTransition,
  formatMeeting,
  parseApproval,
  parseRendezVous,
  resolveStage,
  type ApprovalInput,
  type MissionStage,
  type RendezVousInput,
} from "@/lib/partners/missions";
import { addMonths } from "@/lib/partners/sharing";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";
import { formatAmount } from "@/lib/utils/money";
import { publishTenantPartnerEvent } from "@/lib/utils/realtime";

/*
 * Suivi des missions et agents du partenaire. Le partnerId vient TOUJOURS de la session :
 * il figure dans chaque requête, donc une demande ou un agent d'une autre institution est introuvable.
 */

const EXPIRED: ActionResult<never> = { success: false, message: "Session expirée. Reconnectez-vous." };
const NOT_FOUND: ActionResult<never> = { success: false, message: "Demande introuvable." };

async function session(): Promise<PartnerSession | null> {
  try {
    return await requirePartnerSession();
  } catch {
    return null;
  }
}

type Change =
  | { to: "RDV"; rendezVous: RendezVousInput }
  | { to: "VALIDE"; approval: ApprovalInput }
  | { to: "ANALYSE" | "CLOS"; note?: string };

/** Unique chemin de changement d'étape. Répondre à une demande en attente fixe aussi son statut de partage. */
async function transition(shareId: string, change: Change): Promise<ActionResult<null>> {
  const partner = await session();
  if (!partner) return EXPIRED;
  if (!Types.ObjectId.isValid(shareId)) return NOT_FOUND;
  const now = new Date();

  let details: Record<string, unknown> = {};
  let detailText = "";
  let responseNote = "";
  if (change.to === "RDV") {
    const parsed = parseRendezVous(change.rendezVous, now);
    if (!parsed.ok) return { success: false, message: parsed.message };
    const rv = parsed.value;
    details = { rendezVous: rv };
    detailText = `${formatMeeting(rv.at)}, ${MEETING_MODE_LABELS[rv.mode].toLowerCase()} : ${rv.place}`;
    responseNote = rv.note;
  } else if (change.to === "VALIDE") {
    const parsed = parseApproval(change.approval);
    if (!parsed.ok) return { success: false, message: parsed.message };
    const a = parsed.value;
    details = { approval: { ...a, validatedAt: now } };
    detailText = `${formatAmount(a.amount, a.currency)} sur ${a.durationMonths} mois`;
    responseNote = a.note;
  } else if (change.to === "ANALYSE" || change.to === "CLOS") {
    responseNote = String(change.note ?? "").trim().slice(0, 600);
  } else {
    return NOT_FOUND;
  }

  await connectToDb();
  const current = await FinancingShare.findOne({ _id: shareId, partnerId: partner.partnerId })
    .select("status stage expiresAt revokedAt durationMonths tenantId")
    .lean();
  if (!current) return NOT_FOUND;
  if (!canTransition(current, change.to, now)) return { success: false, message: "Ce changement d'étape n'est pas possible pour cette demande." };

  const pending = current.status === "EN_ATTENTE";
  const refused = pending && change.to === "CLOS";
  const from = resolveStage(current, now);
  const label = refused
    ? "Demande refusée"
    : change.to === "RDV"
      ? `${pending ? "Demande acceptée, rendez-vous proposé" : "Rendez-vous fixé"} : ${detailText}`
      : change.to === "VALIDE"
        ? `${pending ? "Demande acceptée, dossier validé" : "Dossier validé"} : ${detailText}`
        : change.to === "CLOS"
          ? "Mission close"
          : pending
            ? "Demande acceptée, analyse en cours"
            : "Analyse en cours";

  const set: Record<string, unknown> = { stage: change.to, ...details };
  // Revenir en analyse annule la validation (elle reste dans l'historique).
  if (from === "VALIDE" && change.to === "ANALYSE") set.approval = null;
  if (responseNote) set.responseNote = responseNote;
  if (pending) {
    set.status = refused ? "REFUSE" : "ACCEPTE";
    set.respondedAt = now;
    set.responseNote = responseNote;
    set.expiresAt = refused ? null : addMonths(now, current.durationMonths);
  }

  // Le statut et l'étape lus sont dans le filtre : une révocation ou un changement concurrent gagne.
  const updated = await FinancingShare.findOneAndUpdate(
    { _id: shareId, partnerId: partner.partnerId, status: current.status, stage: current.stage ?? null },
    { $set: set, $push: { history: { at: now, by: partner.email, label, ...(responseNote ? { note: responseNote } : {}) } } },
  ).select("_id").lean();
  if (!updated) return { success: false, message: "La demande a changé entre-temps. Actualisez la page." };

  const tenantId = current.tenantId.toString();
  if (pending) {
    await publishTenantPartnerEvent(tenantId, "share-responded", { shareId, decision: set.status, partnerName: partner.institutionName });
  } else {
    await publishTenantPartnerEvent(tenantId, "share-updated", { shareId, stage: change.to, partnerName: partner.institutionName });
  }
  revalidatePath("/partenaire", "layout");
  return { success: true, message: refused ? "Demande refusée." : `Étape : ${STAGE_STATE_LABELS[change.to]}.`, data: null };
}

export async function proposeRendezVous(shareId: string, rendezVous: RendezVousInput) {
  return transition(shareId, { to: "RDV", rendezVous });
}

export async function validateDossier(shareId: string, approval: ApprovalInput) {
  return transition(shareId, { to: "VALIDE", approval });
}

/** Passage en analyse (accepte une demande en attente) ou clôture (la refuse si elle est en attente). */
export async function moveMission(shareId: string, to: Extract<MissionStage, "ANALYSE" | "CLOS">, note = "") {
  if (to !== "ANALYSE" && to !== "CLOS") return NOT_FOUND;
  return transition(shareId, { to, note });
}

/** `agentId` vide : retire l'agent. */
export async function assignAgent(shareId: string, agentId: string): Promise<ActionResult<null>> {
  const partner = await session();
  if (!partner) return EXPIRED;
  if (!Types.ObjectId.isValid(shareId) || (agentId && !Types.ObjectId.isValid(agentId))) return NOT_FOUND;
  await connectToDb();
  const now = new Date();
  const current = await FinancingShare.findOne({ _id: shareId, partnerId: partner.partnerId }).select("status stage expiresAt revokedAt tenantId").lean();
  if (!current) return NOT_FOUND;
  if (resolveStage(current, now) === "CLOS") return { success: false, message: "Cette mission est close." };
  let label = "Agent retiré";
  if (agentId) {
    const agent = await PartnerAgent.findOne({ _id: agentId, partnerId: partner.partnerId }).lean();
    if (!agent || !agentAssignable(agent, partner.partnerId)) return { success: false, message: "Cet agent n'est pas disponible." };
    label = `Agent assigné : ${agent.fullName}`;
  }
  await FinancingShare.updateOne(
    { _id: shareId, partnerId: partner.partnerId },
    { $set: { agentId: agentId || null }, $push: { history: { at: now, by: partner.email, label } } },
  );
  await publishTenantPartnerEvent(current.tenantId.toString(), "share-updated", { shareId, partnerName: partner.institutionName });
  revalidatePath("/partenaire", "layout");
  return { success: true, message: label, data: null };
}

export interface AgentInput { id?: string; fullName: string; phone: string; email: string }

export async function saveAgent(input: AgentInput): Promise<ActionResult<null>> {
  const partner = await session();
  if (!partner) return EXPIRED;
  const fullName = String(input?.fullName ?? "").trim().slice(0, 120);
  const phone = String(input?.phone ?? "").trim().slice(0, 30);
  const email = String(input?.email ?? "").trim().toLowerCase().slice(0, 160);
  if (fullName.length < 2) return { success: false, message: "Indiquez le nom complet de l'agent." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, message: "Adresse e-mail invalide." };
  await connectToDb();
  if (input.id) {
    if (!Types.ObjectId.isValid(input.id)) return { success: false, message: "Agent introuvable." };
    const updated = await PartnerAgent.findOneAndUpdate({ _id: input.id, partnerId: partner.partnerId }, { $set: { fullName, phone, email } }).lean();
    if (!updated) return { success: false, message: "Agent introuvable." };
  } else {
    await PartnerAgent.create({ partnerId: partner.partnerId, fullName, phone, email, active: true });
  }
  revalidatePath("/partenaire", "layout");
  return { success: true, message: input.id ? "Agent mis à jour." : "Agent ajouté.", data: null };
}

export async function setAgentActive(agentId: string, active: boolean): Promise<ActionResult<null>> {
  const partner = await session();
  if (!partner) return EXPIRED;
  if (!Types.ObjectId.isValid(agentId)) return { success: false, message: "Agent introuvable." };
  await connectToDb();
  const updated = await PartnerAgent.findOneAndUpdate({ _id: agentId, partnerId: partner.partnerId }, { $set: { active: active === true } }).lean();
  if (!updated) return { success: false, message: "Agent introuvable." };
  revalidatePath("/partenaire", "layout");
  return { success: true, message: active ? "Agent réactivé." : "Agent désactivé.", data: null };
}
