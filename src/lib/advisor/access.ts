import { Types } from "mongoose";

import { getTenantSession } from "@/lib/auth/require-tenant";
import { getSubscriptionState, SUBSCRIPTION_REQUIRED_MESSAGE } from "@/lib/payments/subscription-access";
import { hasPlanFeature } from "@/lib/payments/plans";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";

export type AdvisorAccess =
  | { ok: true; tenantId: string; anneeId: string; credits: { total: number; used: number; remaining: number } }
  | { ok: false; code: "auth" | "subscription" | "plan"; message: string };

/**
 * Contrôle serveur du Conseiller : session patron (tenant), abonnement payé et en cours, plan Premium
 * (fonction « ai » de PLAN_FEATURES). À appeler au début de chaque action et de la page.
 */
export async function checkAdvisorAccess(): Promise<AdvisorAccess> {
  const session = await getTenantSession();
  if (!session) return { ok: false, code: "auth", message: "Non autorisé." };
  const state = await getSubscriptionState(session.tenantId);
  if (!state.active || !state.anneeId || !Types.ObjectId.isValid(state.anneeId)) return { ok: false, code: "subscription", message: SUBSCRIPTION_REQUIRED_MESSAGE };
  if (!hasPlanFeature(state.plan, "ai")) return { ok: false, code: "plan", message: "Le Conseiller est réservé au pack Premium." };
  await connectToDb();
  const annee = await Annee.findOne({ _id: state.anneeId, tenantId: session.tenantId, plan: "PREMIUM", status: "ACTIVE" }).select("aiCredits").lean();
  if (!annee) return { ok: false, code: "plan", message: "Exercice Premium actif requis." };
  const total = annee.aiCredits?.total ?? 0;
  const used = annee.aiCredits?.used ?? 0;
  return { ok: true, tenantId: session.tenantId, anneeId: state.anneeId, credits: { total, used, remaining: Math.max(0, total - used) } };
}
