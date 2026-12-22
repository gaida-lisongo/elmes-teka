import { resolveShareStatus, type ShareStatus } from "./sharing";

/*
 * Suivi d'une demande côté partenaire : étapes, transitions, rendez-vous et montant accordé.
 * Module pur, sans Mongoose : importable côté client et testé seul (tests/partners).
 * L'étape ne change rien à la règle d'accès au dossier (voir sharing.ts).
 */

export const MISSION_STAGES = ["NOUVELLE", "RDV", "ANALYSE", "VALIDE", "CLOS"] as const;
export type MissionStage = (typeof MISSION_STAGES)[number];

export const STAGE_LABELS: Record<MissionStage, string> = {
  NOUVELLE: "Nouvelles demandes",
  RDV: "Rendez-vous fixé",
  ANALYSE: "Analyse en cours",
  VALIDE: "Dossier validé",
  CLOS: "Refusé ou clos",
};

/** Libellé d'une demande isolée (vue du commerçant, fiche). */
export const STAGE_STATE_LABELS: Record<MissionStage, string> = {
  NOUVELLE: "En attente de réponse",
  RDV: "Rendez-vous fixé",
  ANALYSE: "Analyse en cours",
  VALIDE: "Dossier validé",
  CLOS: "Refusé ou clos",
};

export const STAGE_TRANSITIONS: Record<MissionStage, readonly MissionStage[]> = {
  NOUVELLE: ["RDV", "ANALYSE", "VALIDE", "CLOS"],
  RDV: ["RDV", "ANALYSE", "VALIDE", "CLOS"],
  ANALYSE: ["RDV", "VALIDE", "CLOS"],
  VALIDE: ["ANALYSE", "CLOS"],
  CLOS: [],
};

export interface StageShare {
  status: ShareStatus;
  stage?: MissionStage | null;
  expiresAt?: Date | string | null;
  revokedAt?: Date | string | null;
}

/** Étape affichée. Les demandes antérieures au suivi n'ont pas d'étape : elle se déduit du statut. */
export function resolveStage(share: StageShare, now: Date): MissionStage {
  const status = resolveShareStatus({ status: share.status, expiresAt: share.expiresAt ?? null, revokedAt: share.revokedAt ?? null }, now);
  if (status === "REVOQUE" || status === "REFUSE") return "CLOS";
  if (status === "EN_ATTENTE") return "NOUVELLE";
  if (status === "EXPIRE") return share.stage === "VALIDE" ? "VALIDE" : "CLOS";
  return share.stage && share.stage !== "NOUVELLE" ? share.stage : "ANALYSE";
}

/** Étapes accessibles depuis l'état actuel. Un partage expiré ne peut plus qu'être clos. */
export function allowedTargets(share: StageShare, now: Date): readonly MissionStage[] {
  const targets = STAGE_TRANSITIONS[resolveStage(share, now)];
  const status = resolveShareStatus({ status: share.status, expiresAt: share.expiresAt ?? null, revokedAt: share.revokedAt ?? null }, now);
  return status === "EXPIRE" ? targets.filter((t) => t === "CLOS") : targets;
}

export const canTransition = (share: StageShare, to: MissionStage, now: Date) => allowedTargets(share, now).includes(to);

/* ── Rendez-vous ── */

export const MEETING_MODES = ["AGENCE", "VISITE", "TELEPHONE"] as const;
export type MeetingMode = (typeof MEETING_MODES)[number];
export const MEETING_MODE_LABELS: Record<MeetingMode, string> = { AGENCE: "En agence", VISITE: "Visite au commerce", TELEPHONE: "Téléphone" };

/** Kinshasa : UTC+1 toute l'année. */
const KINSHASA_OFFSET_MS = 60 * 60 * 1000;

export interface RendezVousInput { date: string; time: string; mode: string; place: string; note?: string }
export interface RendezVous { at: Date; mode: MeetingMode; place: string; note: string }
type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

export function parseRendezVous(input: RendezVousInput, now: Date): Parsed<RendezVous> {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input?.date ?? "");
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(input?.time ?? "");
  if (!d || !t) return { ok: false, message: "Indiquez la date et l'heure du rendez-vous." };
  const local = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  if (new Date(local).getUTCDate() !== +d[3]) return { ok: false, message: "Date invalide." };
  const at = new Date(local - KINSHASA_OFFSET_MS);
  if (at.getTime() < now.getTime()) return { ok: false, message: "Le rendez-vous doit être à venir (heure de Kinshasa)." };
  if (!(MEETING_MODES as readonly string[]).includes(input.mode)) return { ok: false, message: "Choisissez le mode du rendez-vous." };
  const place = String(input.place ?? "").trim().slice(0, 200);
  if (!place) return { ok: false, message: input.mode === "TELEPHONE" ? "Indiquez le numéro à appeler." : "Indiquez le lieu du rendez-vous." };
  return { ok: true, value: { at, mode: input.mode as MeetingMode, place, note: String(input.note ?? "").trim().slice(0, 600) } };
}

export const formatMeeting = (iso: string | Date) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* ── Montant accordé : une seule devise par montant ── */

export interface ApprovalInput { amount: number | string; currency: string; durationMonths: number | string; note?: string }
export interface Approval { amount: number; currency: "USD" | "CDF"; durationMonths: number; note: string }

export function parseApproval(input: ApprovalInput): Parsed<Approval> {
  const currency = input?.currency;
  if (currency !== "USD" && currency !== "CDF") return { ok: false, message: "Choisissez une devise : USD ou CDF." };
  const factor = currency === "USD" ? 100 : 1;
  const amount = Math.round(Number(String(input.amount).replace(/\s/g, "").replace(",", ".")) * factor) / factor;
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, message: "Indiquez un montant accordé supérieur à zéro." };
  const durationMonths = Number(input.durationMonths);
  if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 120) return { ok: false, message: "La durée va de 1 à 120 mois." };
  return { ok: true, value: { amount, currency, durationMonths, note: String(input.note ?? "").trim().slice(0, 600) } };
}

/** Un agent n'est assignable que s'il appartient à CE partenaire et s'il est actif. */
export function agentAssignable(agent: { partnerId: unknown; active: boolean } | null | undefined, partnerId: string): boolean {
  return !!agent && String(agent.partnerId) === partnerId && agent.active === true;
}
