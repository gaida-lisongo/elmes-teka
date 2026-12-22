import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import Annee from "@/lib/models/Annee";
import PlatformPromo from "@/lib/models/PlatformPromo";
import Promotion from "@/lib/models/Promotion";
import { Tenant } from "@/lib/models/User";
import { invalidateCache } from "@/lib/cache/redis";
import { PUBLIC_PROMOS_CACHE_KEY } from "@/lib/platform/data";
import { scheduleAdminNotification } from "@/lib/admin/notify";
import { schedulePackPurchase } from "@/lib/events/conversion";
import connectToDb from "@/lib/utils/db";
import type { StatusResponse } from "@/lib/utils/payment.service";

/*
 * Application d'un statut FlexPay (issu de /check) aux documents en base.
 * Partagé par le webhook et par les actions « Vérifier le paiement ».
 * Ce module n'est pas un fichier "use server" : l'appelant doit avoir
 * authentifié la requête (session tenant ou clé de callback).
 * Les mises à jour sont conditionnées au statut PENDING : un callback rejoué
 * ou une vérification concurrente ne crédite jamais deux fois.
 */

/**
 * Compare le montant/la devise renvoyés par FlexPay (/check → transaction) à ceux attendus.
 * Un champ absent n'est pas bloquant (FlexPay ne le renvoie pas toujours) ; un champ présent
 * et différent l'est.
 */
export function paymentMismatch(
  raw: { amount?: unknown; currency?: unknown } | null | undefined,
  expected: { amount?: number | null; currency?: string | null } | null | undefined,
): boolean {
  if (!raw || !expected) return false;
  if (raw.amount !== undefined && raw.amount !== null && raw.amount !== "" && expected.amount != null) {
    const paid = Number(raw.amount);
    if (!Number.isFinite(paid) || Math.abs(paid - expected.amount) > 0.009) return true;
  }
  if (raw.currency && expected.currency && String(raw.currency).trim().toUpperCase() !== expected.currency.toUpperCase()) return true;
  return false;
}

export type AppliedPayment = { state: "PAID" | "PENDING" | "FAILED"; message: string; tenantId?: string };

export const ANNEE_PREFIX = "ANNEE-";
export const PROMO_PREFIX = "PROMO-";
export const AI_RECHARGE_PREFIX = "RCH-";

/** Dotation du Conseiller à l'activation d'un exercice Premium. */
export function newAiCredits(now = new Date()) {
  return { total: 100, used: 0, lastResetAt: now };
}

/**
 * Pose la dotation sur les exercices Premium visés qui n'en ont pas. La condition est dans
 * l'écriture : des crédits existants ne sont jamais écrasés et un replay n'ajoute rien.
 */
export async function grantPremiumCredits(filter: Record<string, unknown>): Promise<void> {
  await Annee.updateMany({ ...filter, plan: "PREMIUM", aiCredits: null }, { $set: { aiCredits: newAiCredits() } });
}

/**
 * Type de paiement « recharge de crédits IA » : applique le statut FlexPay à un ordre enregistré
 * par le serveur. Le passage PENDING → PAID et l'ajout des crédits sont une seule écriture.
 */
export async function applyAiRecharge(reference: string, result: StatusResponse, tenantId?: string): Promise<AppliedPayment> {
  await connectToDb();
  const anneeId = reference.slice(AI_RECHARGE_PREFIX.length, AI_RECHARGE_PREFIX.length + 24);
  if (!Types.ObjectId.isValid(anneeId) || !result.success || !result.orderNumber) return { state: "FAILED", message: "Paiement non vérifié." };
  const ownerFilter = { _id: anneeId, ...(tenantId ? { tenantId } : {}) };
  const annee = await Annee.findOne(ownerFilter).select("tenantId aiRecharges").lean();
  const recharge = annee?.aiRecharges?.find((item) => item.reference === reference);
  if (!annee || !recharge) return { state: "FAILED", message: "Recharge introuvable." };
  const owner = annee.tenantId.toString();
  if ((recharge.orderNumber && result.orderNumber !== recharge.orderNumber) ||
      (result.reference && result.reference !== reference) || (!recharge.orderNumber && result.reference !== reference)) {
    return { state: "FAILED", message: "Paiement différent de la demande.", tenantId: owner };
  }
  if (recharge.status === "PAID") return { state: "PAID", message: "Cette recharge a déjà été créditée.", tenantId: owner };
  if (recharge.status === "FAILED") return { state: "FAILED", message: "Cette recharge a échoué. Contactez le support si vous avez été débité.", tenantId: owner };
  if (result.status === "EN_ATTENTE") return { state: "PENDING", message: "Le paiement est toujours en attente.", tenantId: owner };

  const pending = { ...ownerFilter, aiRecharges: { $elemMatch: { reference, status: "PENDING" } } };
  if (result.status !== "SUCCES") {
    await Annee.updateOne(pending, { $set: { "aiRecharges.$.status": "FAILED", "aiRecharges.$.message": result.message ?? "Paiement échoué." } });
    return { state: "FAILED", message: "Le paiement a échoué.", tenantId: owner };
  }
  if (paymentMismatch(result.raw, recharge)) {
    console.error("[FLEX] Montant/devise différent pour la recharge", reference, result.raw?.amount, result.raw?.currency);
    return { state: "PENDING", message: "Montant payé différent du montant attendu.", tenantId: owner };
  }
  // Un exercice sans dotation la reçoit d'abord : la recharge s'additionne à elle.
  await grantPremiumCredits(ownerFilter);
  const updated = await Annee.updateOne(pending, {
    $inc: { "aiCredits.total": recharge.credits },
    $set: {
      "aiRecharges.$.status": "PAID",
      "aiRecharges.$.orderNumber": result.orderNumber,
      "aiRecharges.$.message": result.message ?? "Paiement confirmé.",
      "aiRecharges.$.paidAt": new Date(),
    },
  });
  if (!updated.modifiedCount) return { state: "PAID", message: "Cette recharge a déjà été créditée.", tenantId: owner };
  await notifyConfirmed(owner, "Recharge de credits IA payee", [
    ["Credits", recharge.credits],
    ["Montant", `${recharge.amount} ${recharge.currency}`],
    ["Commande FlexPay", result.orderNumber],
  ]);
  revalidatePath("/advisor");
  return { state: "PAID", message: `${recharge.credits} crédits ajoutés.`, tenantId: owner };
}

/**
 * Compte une utilisation payée d'un code promo plateforme (quota).
 * Ne sert plus qu'aux exercices créés avant la réservation atomique (promoClaimed).
 */
export async function recordPromoUse(code?: string | null): Promise<void> {
  if (!code) return;
  await PlatformPromo.updateOne({ code }, { $inc: { uses: 1 } });
  // Le nombre de places restantes est affiché sur le site : on rafraîchit le cache des promos publiques.
  await invalidateCache(PUBLIC_PROMOS_CACHE_KEY);
}

export const PROMO_QUOTA_REACHED = "Le quota de ce code promo est atteint.";

/**
 * Réserve une utilisation d'un code promo. Statut, période et quota sont vérifiés
 * dans la même écriture : dix inscriptions simultanées ne peuvent pas dépasser un
 * quota de dix. Renvoie false si le code n'est plus utilisable.
 */
export async function claimPromoUse(code?: string | null): Promise<boolean> {
  if (!code) return true;
  const now = new Date();
  const result = await PlatformPromo.updateOne(
    {
      code,
      status: "ACTIVE",
      startsAt: { $lte: now },
      endsAt: { $gte: now },
      $or: [{ maxUses: null }, { $expr: { $lt: ["$uses", "$maxUses"] } }],
    },
    { $inc: { uses: 1 } },
  );
  if (result.modifiedCount === 1) await invalidateCache(PUBLIC_PROMOS_CACHE_KEY);
  return result.modifiedCount === 1;
}

/** Rend une utilisation réservée (jamais en dessous de zéro). */
export async function releasePromoUse(code?: string | null): Promise<void> {
  if (!code) return;
  await PlatformPromo.updateOne({ code, uses: { $gt: 0 } }, { $inc: { uses: -1 } });
  await invalidateCache(PUBLIC_PROMOS_CACHE_KEY);
}

/** Libère, une seule fois, la réservation d'un exercice non payé. */
export async function releaseAnneePromoClaim(anneeId: string | Types.ObjectId): Promise<void> {
  const annee = await Annee.findOneAndUpdate(
    { _id: anneeId, "provider.promoClaimed": true, "provider.status": { $ne: "PAID" } },
    { $set: { "provider.promoClaimed": false } },
  )
    .select("provider.promoCode")
    .lean();
  await releasePromoUse(annee?.provider?.promoCode);
}

async function notifyConfirmed(tenantId: string, title: string, rows: Array<[string, string | number | null | undefined]>) {
  const tenant = await Tenant.findById(tenantId).select("designation email telephone").lean();
  scheduleAdminNotification(`Paiement confirme - ${tenant?.designation ?? tenantId}`, title, [
    ["Entreprise", tenant?.designation],
    ["Contact", [tenant?.email, tenant?.telephone].filter(Boolean).join(" - ")],
    ...rows,
  ]);
}

export async function applyAnneePayment(
  anneeId: string,
  result: StatusResponse,
  tenantId?: string,
): Promise<AppliedPayment> {
  await connectToDb();
  if (!Types.ObjectId.isValid(anneeId)) return { state: "FAILED", message: "Exercice invalide." };
  const filter = { _id: anneeId, ...(tenantId ? { tenantId } : {}) };

  const annee = await Annee.findOne(filter).select("tenantId status debut fin plan provider").lean();
  if (!annee) return { state: "FAILED", message: "Exercice introuvable." };
  const owner = annee.tenantId.toString();
  if (annee.status !== "PENDING") {
    // Replay : rattrape une dotation interrompue, sans jamais toucher des crédits existants.
    if (annee.plan === "PREMIUM") await grantPremiumCredits({ ...filter, status: "ACTIVE", "provider.status": "PAID" });
    return { state: "PAID", message: "Exercice deja actif.", tenantId: owner };
  }
  if (result.orderNumber && annee.provider?.orderNumber && result.orderNumber !== annee.provider.orderNumber) {
    return { state: "PENDING", message: "Transaction differente de celle en cours.", tenantId: owner };
  }

  if (result.status === "SUCCES") {
    // FlexPay renvoie amount/currency dans la transaction : si présents, ils doivent correspondre.
    // Absents → pas de blocage (comportement historique).
    if (paymentMismatch(result.raw, annee.provider)) {
      console.error("[FLEX] Montant/devise différent pour l'exercice", anneeId, result.raw?.amount, result.raw?.currency);
      const message = "Montant payé différent du montant attendu.";
      await Annee.updateOne({ ...filter, status: "PENDING" }, { $set: { "provider.message": message } });
      return { state: "PENDING", message, tenantId: owner };
    }
    const activated = await Annee.updateOne(
      { ...filter, status: "PENDING" },
      {
        $set: {
          status: "ACTIVE",
          "provider.status": "PAID",
          "provider.message": result.message ?? "Paiement confirme.",
          "provider.paidAt": new Date(),
        },
      },
    );
    if (annee.plan === "PREMIUM") await grantPremiumCredits({ ...filter, status: "ACTIVE" });
    if (activated.modifiedCount) {
      if (!annee.provider?.promoClaimed) await recordPromoUse(annee.provider?.promoCode);
      schedulePackPurchase({ anneeId, tenantId: owner, amount: annee.provider?.amount, currency: annee.provider?.currency, plan: annee.plan });
      await notifyConfirmed(owner, "Abonnement annuel paye", [
        ["Exercice", `${annee.debut.getFullYear()} - ${annee.fin.getFullYear()}`],
        ["Montant", `${annee.provider?.amount} ${annee.provider?.currency}`],
        ["Reduction", annee.provider?.discountPercent ? `${annee.provider.discountPercent} % (${annee.provider.discountSource})` : null],
        ["Commande FlexPay", annee.provider?.orderNumber],
        ["Canal", result.raw?.channel],
      ]);
    }
    revalidatePath("/annees");
    revalidatePath("/", "layout");
    return { state: "PAID", message: "Paiement confirme, exercice actif.", tenantId: owner };
  }

  const failed = result.status === "ECHEC";
  await Annee.updateOne(
    { ...filter, status: "PENDING" },
    {
      $set: {
        "provider.status": failed ? "FAILED" : "PENDING",
        "provider.message": result.message ?? (failed ? "Paiement echoue." : "Paiement en attente."),
      },
    },
  );
  if (failed) await releaseAnneePromoClaim(anneeId);
  revalidatePath("/annees");
  return failed
    ? { state: "FAILED", message: "Le paiement a echoue.", tenantId: owner }
    : { state: "PENDING", message: "Paiement toujours en attente.", tenantId: owner };
}

export async function applyPromotionRecharge(
  orderNumber: string,
  result: StatusResponse,
  tenantId?: string,
): Promise<AppliedPayment & { credits?: number }> {
  await connectToDb();
  const promotion = await Promotion.findOne({
    ...(tenantId ? { tenantId } : {}),
    recharges: { $elemMatch: { orderNumber, status: "PENDING" } },
  })
    .select("tenantId code recharges")
    .lean();
  if (!promotion) return { state: "FAILED", message: "Recharge en attente introuvable." };
  const owner = promotion.tenantId.toString();
  const recharge = promotion.recharges.find((item) => item.orderNumber === orderNumber && item.status === "PENDING");
  if (!recharge) return { state: "PAID", message: "Recharge deja traitee.", tenantId: owner };

  const pendingItem = { arrayFilters: [{ "item.orderNumber": orderNumber, "item.status": "PENDING" }] };
  if (result.status === "EN_ATTENTE") return { state: "PENDING", message: "Le paiement est toujours en attente.", tenantId: owner };

  if (result.status === "ECHEC") {
    await Promotion.updateOne(
      { _id: promotion._id },
      { $set: { "recharges.$[item].status": "FAILED", "recharges.$[item].message": result.message || "Paiement echoue." } },
      pendingItem,
    );
    revalidatePath(`/clients/${promotion.code}`);
    return { state: "FAILED", message: "Le paiement a echoue.", tenantId: owner };
  }

  const updated = await Promotion.updateOne(
    { _id: promotion._id, recharges: { $elemMatch: { orderNumber, status: "PENDING" } } },
    {
      $inc: { credits: recharge.credits },
      $set: {
        "recharges.$[item].status": "PAID",
        "recharges.$[item].message": result.message || "Paiement confirme.",
        "recharges.$[item].paidAt": new Date(),
      },
    },
    pendingItem,
  );
  if (!updated.modifiedCount) return { state: "PAID", message: "Cette recharge a deja ete creditee.", tenantId: owner };
  await notifyConfirmed(owner, "Recharge de credits SMS payee", [
    ["Promotion", promotion.code],
    ["Credits", recharge.credits],
    ["Montant", `${recharge.amount} ${recharge.currency}`],
    ["Commande FlexPay", orderNumber],
  ]);
  revalidatePath(`/clients/${promotion.code}`);
  return { state: "PAID", message: `${recharge.credits} credits ajoutes.`, tenantId: owner, credits: recharge.credits };
}

export async function applyUpgradePayment(anneeId: string, reference: string, result: StatusResponse, tenantId?: string): Promise<AppliedPayment> {
  await connectToDb();
  if (!Types.ObjectId.isValid(anneeId) || !result.success || !result.orderNumber) return { state: "FAILED", message: "Paiement non vérifié." };
  const ownerFilter = { _id: anneeId, ...(tenantId ? { tenantId } : {}) };
  const annee = await Annee.findOne(ownerFilter).lean();
  if (!annee) return { state: "FAILED", message: "Exercice introuvable." };
  const owner = annee.tenantId.toString();
  const payment = annee.upgrade?.reference === reference ? annee.upgrade : annee.upgradeHistory?.find(item => item.reference === reference);
  if (!payment || (payment.orderNumber && result.orderNumber !== payment.orderNumber) ||
      (result.reference && result.reference !== reference) || (!payment.orderNumber && result.reference !== reference)) {
    return { state: "FAILED", message: "Paiement différent de la demande.", tenantId: owner };
  }
  if (payment.status === "PAID" && payment.target === "PREMIUM") await grantPremiumCredits(ownerFilter);
  if (payment.status !== "PENDING") return { state: payment.status, message: payment.status === "PAID" ? "Formule déjà activée." : "Cette demande a échoué. Contactez le support si vous avez été débité.", tenantId: owner };
  if (annee.upgrade?.reference !== reference) return { state: "FAILED", message: "Demande archivée : vérification manuelle requise.", tenantId: owner };
  const state = result.status === "SUCCES" ? "PAID" : result.status === "ECHEC" ? "FAILED" : "PENDING";
  const from = payment.from ?? "STARTER";
  const updated = await Annee.updateOne({ ...ownerFilter, "upgrade.reference": reference, "upgrade.status": "PENDING",
    ...(from === "STARTER" ? { $or: [{ plan: "STARTER" }, { plan: { $exists: false } }] } : { plan: from }),
  }, { $set: {
    "upgrade.status": state,
    "upgrade.orderNumber": result.orderNumber,
    "upgrade.message": result.message ?? "Paiement vérifié.",
    ...(state === "PAID" ? { plan: payment.target, "upgrade.paidAt": new Date() } : {}),
  } });
  if (!updated.modifiedCount) {
    const actual = await Annee.findOne(ownerFilter).select("upgrade").lean();
    const actualState = actual?.upgrade?.reference === reference ? actual.upgrade.status : "FAILED";
    return { state: actualState, message: actualState === "PAID" ? "Formule déjà activée." : "Paiement non appliqué : vérifiez la demande en cours.", tenantId: owner };
  }
  if (state === "PAID" && payment.target === "PREMIUM") await grantPremiumCredits(ownerFilter);
  revalidatePath("/annees");
  revalidatePath("/", "layout");
  return { state, message: state === "PAID" ? "Nouvelle formule activée." : state === "FAILED" ? "Paiement échoué." : "Paiement en attente.", tenantId: owner };
}
