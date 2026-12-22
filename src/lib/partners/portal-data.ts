import Annee from "@/lib/models/Annee";
import FinancingAccessLog from "@/lib/models/FinancingAccessLog";
import FinancingShare from "@/lib/models/FinancingShare";
import { resolveShareStatus, type ShareDisplayStatus, type ShareScope } from "@/lib/partners/sharing";
import connectToDb from "@/lib/utils/db";
import { Types } from "mongoose";

/* Lectures côté partenaire. Hors fichier d'actions : ces fonctions prennent un partnerId qui doit venir de la session, jamais d'un appel client. */

export interface PartnerShareRow {
  id: string;
  tenantName: string;
  status: ShareDisplayStatus;
  anneeLabels: string[];
  anneeIds: string[];
  scopes: ShareScope[];
  durationMonths: number;
  message: string;
  requestedAt: string;
  respondedAt: string | null;
  expiresAt: string | null;
}

const exerciceLabel = (debut: Date, fin: Date) =>
  debut.getFullYear() === fin.getFullYear() ? `Exercice ${debut.getFullYear()}` : `Exercice ${debut.getFullYear()}-${fin.getFullYear()}`;

/** Les demandes de CE partenaire uniquement (filtre partnerId issu de la session). */
export async function loadPartnerShares(partnerId: string): Promise<PartnerShareRow[]> {
  await connectToDb();
  const shares = await FinancingShare.find({ partnerId }).sort({ requestedAt: -1 }).limit(200).lean();
  const annees = await Annee.find({ _id: { $in: shares.flatMap((s) => s.anneeIds) } }).select("_id debut fin").lean();
  const labelOf = new Map(annees.map((a) => [a._id.toString(), exerciceLabel(a.debut, a.fin)]));
  const now = new Date();
  return shares.map((s) => ({
    id: s._id.toString(),
    tenantName: s.tenantName,
    status: resolveShareStatus({ status: s.status, expiresAt: s.expiresAt ?? null, revokedAt: s.revokedAt ?? null }, now),
    anneeLabels: s.anneeIds.map((id) => labelOf.get(id.toString()) ?? "Exercice"),
    anneeIds: s.anneeIds.map(String),
    scopes: s.scopes,
    durationMonths: s.durationMonths,
    message: s.message ?? "",
    requestedAt: s.requestedAt.toISOString(),
    respondedAt: s.respondedAt?.toISOString() ?? null,
    expiresAt: s.expiresAt?.toISOString() ?? null,
  }));
}

export interface PartnerActivityRow {
  id: string;
  shareId: string;
  anneeId: string;
  tenantName: string;
  at: string;
  action: "CONSULTATION" | "EXPORT_PDF";
}

/** Dernier accès de CE partenaire à chaque partage (lecture du journal) : sert à repérer les dossiers jamais ouverts. */
export async function loadPartnerLastViews(partnerId: string): Promise<Record<string, string>> {
  await connectToDb();
  const rows = await FinancingAccessLog.aggregate<{ _id: Types.ObjectId; at: Date }>([
    { $match: { partnerId: new Types.ObjectId(partnerId) } },
    { $group: { _id: "$shareId", at: { $max: "$at" } } },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id.toString(), r.at.toISOString()]));
}

export async function loadPartnerActivity(partnerId: string): Promise<PartnerActivityRow[]> {
  await connectToDb();
  const logs = await FinancingAccessLog.find({ partnerId }).sort({ at: -1 }).limit(10).lean();
  const shares = await FinancingShare.find({ _id: { $in: logs.map((l) => l.shareId) } }).select("tenantName").lean();
  const nameOf = new Map(shares.map((s) => [s._id.toString(), s.tenantName]));
  return logs.map((l) => ({ id: l._id.toString(), shareId: l.shareId.toString(), anneeId: l.anneeId.toString(), tenantName: nameOf.get(l.shareId.toString()) ?? "Commerce", at: l.at.toISOString(), action: l.action }));
}
