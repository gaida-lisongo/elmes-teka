"use server";

import { Types } from "mongoose";

import { requirePartnerSession } from "@/lib/auth/partner-session";
import { parseRate } from "@/lib/credit/dossier";
import Annee from "@/lib/models/Annee";
import FinancingShare from "@/lib/models/FinancingShare";
import { loadSharedDossier } from "@/lib/partners/shared-dossier";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";

export interface ApprovalReference { amount: number; currency: "USD" | "CDF"; anneeLabel: string; provisional: boolean }

/**
 * Montant finançable recommandé, pour le rappeler au moment de valider. Lu par le seul chemin
 * d'accès au dossier (consentement vérifié, consultation journalisée) ; `null` s'il n'est pas consultable.
 */
export async function getApprovalReference(shareId: string, currency: string): Promise<ActionResult<ApprovalReference | null>> {
  const partner = await requirePartnerSession().catch(() => null);
  if (!partner) return { success: false, message: "Session expirée. Reconnectez-vous." };
  if (!Types.ObjectId.isValid(shareId) || (currency !== "USD" && currency !== "CDF")) return { success: false, message: "Demande introuvable." };
  await connectToDb();
  const share = await FinancingShare.findOne({ _id: shareId, partnerId: partner.partnerId }).select("anneeIds tenantId").lean();
  if (!share) return { success: false, message: "Demande introuvable." };
  const latest = await Annee.findOne({ _id: { $in: share.anneeIds }, tenantId: share.tenantId }).sort({ debut: -1 }).select("_id").lean();
  if (!latest) return { success: true, message: "", data: null };
  const result = await loadSharedDossier(partner, shareId, latest._id.toString(), { currency, usdCdfRate: parseRate(undefined) });
  const amount = result.ok ? result.dossier.summary.recommendedAmount : null;
  if (!result.ok || amount === null) return { success: true, message: "", data: null };
  return { success: true, message: "", data: { amount, currency, anneeLabel: result.annee.label, provisional: result.dossier.summary.status !== "COMPLET" } };
}
