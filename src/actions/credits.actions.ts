"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { getTenantSession } from "@/lib/auth/require-tenant";
import { AI_RECHARGE_PREFIX, applyAiRecharge } from "@/lib/payments/flexpay-results";
import { RECHARGE_PACKS, type RechargePack } from "@/lib/payments/plans";
import { checkStatus, initiateCollection, isUncertainInitiation } from "@/lib/utils/payment.service";
import { getSubscriptionState, SUBSCRIPTION_REQUIRED_MESSAGE } from "@/lib/payments/subscription-access";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import type { ActionResponse } from "./annees.actions";

export interface CreditsBalance {
  total: number;
  used: number;
  remaining: number;
  lastResetAt: string;
}

export async function getCreditsBalance(anneeId: string): Promise<CreditsBalance | null> {
  const session = await getTenantSession();
  if (!session) return null;

  await connectToDb();

  if (!Types.ObjectId.isValid(anneeId)) return null;

  const annee = await Annee.findOne({
    _id: anneeId,
    tenantId: session.tenantId,
    plan: "PREMIUM",
  })
    .select("aiCredits")
    .lean();

  if (!annee) return null;

  const credits = annee.aiCredits;
  if (!credits) return { total: 0, used: 0, remaining: 0, lastResetAt: new Date().toISOString() };

  return {
    total: credits.total,
    used: credits.used,
    remaining: Math.max(0, credits.total - credits.used),
    lastResetAt: credits.lastResetAt.toISOString(),
  };
}

export async function deductCredits(
  anneeId: string,
  amount: number,
): Promise<ActionResponse> {
  const session = await getTenantSession();
  if (!session) return { success: false, message: "Non autorisé." };
  if (!(await getSubscriptionState(session.tenantId)).active) return { success: false, message: SUBSCRIPTION_REQUIRED_MESSAGE };

  await connectToDb();

  if (!Types.ObjectId.isValid(anneeId)) {
    return { success: false, message: "Exercice invalide." };
  }

  const annee = await Annee.findOne({
    _id: anneeId,
    tenantId: session.tenantId,
    plan: "PREMIUM",
  })
    .select("aiCredits")
    .lean();

  if (!annee) return { success: false, message: "Exercice Premium introuvable." };

  const credits = annee.aiCredits;
  const remaining = credits ? credits.total - credits.used : 0;

  if (remaining < amount) {
    return { success: false, message: `Crédits insuffisants (${remaining} restants, ${amount} requis).` };
  }

  await Annee.updateOne(
    { _id: anneeId, tenantId: session.tenantId },
    { $inc: { "aiCredits.used": amount } },
  );

  revalidatePath("/advisor");
  return { success: true, message: `${amount} crédit(s) déduit(s).`, data: undefined };
}

/** Délai avant de pouvoir lancer une autre recharge tant que la précédente attend (évite un double prélèvement). */
const PENDING_RETRY_DELAY_MS = 5 * 60 * 1000;

/**
 * Recharge par Mobile Money, sur le module de paiement commun (initiateCollection, puis callback
 * FlexPay) : l'ordre est enregistré avant l'appel, le montant vient du barème serveur et les
 * crédits ne sont ajoutés qu'après confirmation (applyAiRecharge).
 */
export async function initiateRecharge(
  anneeId: string,
  pack: RechargePack,
  phone: string,
): Promise<ActionResponse<{ orderNumber: string; amount: number }>> {
  const session = await getTenantSession();
  if (!session) return { success: false, message: "Non autorisé." };
  if (!(await getSubscriptionState(session.tenantId)).active) return { success: false, message: SUBSCRIPTION_REQUIRED_MESSAGE };

  await connectToDb();

  if (!Types.ObjectId.isValid(anneeId)) {
    return { success: false, message: "Exercice invalide." };
  }
  if (!Object.hasOwn(RECHARGE_PACKS, pack)) return { success: false, message: "Pack de recharge invalide." };
  if (typeof phone !== "string" || phone.trim().length < 8) return { success: false, message: "Numéro de téléphone invalide." };

  const filter = { _id: anneeId, tenantId: session.tenantId, plan: "PREMIUM" as const, status: "ACTIVE" as const, "provider.status": "PAID" as const };
  if (!(await Annee.exists(filter))) return { success: false, message: "Exercice Premium actif introuvable." };

  const { credits, usd } = RECHARGE_PACKS[pack];
  const reference = `${AI_RECHARGE_PREFIX}${anneeId}-${randomUUID()}`;
  const reserved = await Annee.updateOne(
    { ...filter, aiRecharges: { $not: { $elemMatch: { status: "PENDING", createdAt: { $gt: new Date(Date.now() - PENDING_RETRY_DELAY_MS) } } } } },
    { $push: { aiRecharges: { reference, orderNumber: null, credits, amount: usd, currency: "USD", status: "PENDING", message: "Initiation du paiement en cours.", createdAt: new Date() } } },
  );
  if (!reserved.modifiedCount) {
    return { success: false, message: "Une recharge attend déjà votre validation. Vérifiez son paiement, ou réessayez dans quelques minutes." };
  }

  const result = await initiateCollection({ phone: phone.trim(), amount: usd, currency: "USD", reference });
  const orderNumber = result.success ? result.orderNumber : undefined;
  const uncertain = isUncertainInitiation(result);
  await Annee.updateOne(
    { _id: anneeId, tenantId: session.tenantId, aiRecharges: { $elemMatch: { reference, status: "PENDING" } } },
    { $set: {
      "aiRecharges.$.orderNumber": orderNumber ?? null,
      "aiRecharges.$.status": orderNumber || uncertain ? "PENDING" : "FAILED",
      "aiRecharges.$.message": result.message ?? result.error ?? "Paiement non initié.",
    } },
  );

  if (!orderNumber) {
    return {
      success: false,
      message: uncertain
        ? "Réponse du prestataire inconnue. Ne repayez pas tout de suite ; contactez le support si vous avez été débité."
        : result.error ?? "Le paiement n'a pas pu être initié.",
    };
  }
  return { success: true, message: `Validez ${usd} USD sur votre téléphone, puis vérifiez le paiement.`, data: { orderNumber, amount: usd } };
}

/** Vérifie auprès de FlexPay les recharges en attente de l'exercice (si le callback n'est pas arrivé). */
export async function verifyRecharge(anneeId: string): Promise<ActionResponse> {
  const session = await getTenantSession();
  if (!session) return { success: false, message: "Non autorisé." };
  await connectToDb();
  if (!Types.ObjectId.isValid(anneeId)) return { success: false, message: "Exercice invalide." };

  const annee = await Annee.findOne({ _id: anneeId, tenantId: session.tenantId }).select("aiRecharges").lean();
  const pending = (annee?.aiRecharges ?? []).filter((item) => item.status === "PENDING" && item.orderNumber).slice(-5).reverse();
  if (!pending.length) return { success: false, message: "Aucune recharge en attente à vérifier." };

  let paid = 0;
  let message = "Vérification impossible pour le moment.";
  for (const item of pending) {
    const status = await checkStatus(item.orderNumber!);
    if (!status.success) continue;
    const applied = await applyAiRecharge(item.reference, status, session.tenantId);
    if (applied.state === "PAID") paid += item.credits;
    message = applied.message;
  }
  if (!paid) return { success: false, message };
  revalidatePath("/advisor");
  return { success: true, message: `${paid} crédits ajoutés.`, data: undefined };
}
