"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { Types, type PipelineStage } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import Commande from "@/lib/models/Commande";
import Customer from "@/lib/models/Customer";
import Promotion from "@/lib/models/Promotion";
import { Tenant } from "@/lib/models/User";
import { scheduleAdminNotification } from "@/lib/admin/notify";
import { applyPromotionRecharge } from "@/lib/payments/flexpay-results";
import { checkStatus, initiateCollection } from "@/lib/utils/payment.service";
import connectToDb from "@/lib/utils/db";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { revenueOrderMatch } from "@/lib/business/rules";
import { isCurrency, type Currency } from "@/lib/utils/money";
import { smsNotifier } from "@/lib/utils/sms";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const objectId = (value: string) => new Types.ObjectId(value);
/** Devise d'une promotion (les anciennes, sans champ, sont en USD). */
interface AudienceRow { customer: { _id: Types.ObjectId; name: string; phone: string; email?: string; matricule: string; promotions?: Types.ObjectId[] }; commandes: number; ventes: number; chiffreAffaires: Array<{ currency: string; amount: number }>; derniereCommande: Date }
const promotionCurrency = (value: unknown): Currency => (isCurrency(value) ? value : "USD");

export async function getTenantPromotionWorkspace(page = 1, search = "") {
  const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
  const { match: currencyFilter } = await getCurrencyScope();
  const query: Record<string, unknown> = { tenantId: objectId(tenantId), status: { $ne: "ARCHIVED" } };
  if (search.trim()) {
    const regex = { $regex: escapeRegex(search.trim()), $options: "i" };
    query.$or = [{ designation: regex }, { code: regex }];
  }

  const limit = 12;
  const [items, total, customerMetrics, revenueByCurrency] = await Promise.all([
    Promotion.find(query).sort({ createdAt: -1 }).skip((Math.max(1, page) - 1) * limit).limit(limit).lean(),
    Promotion.countDocuments(query),
    Commande.aggregate([
      { $match: { tenantId: objectId(tenantId), ...revenueOrderMatch(), ...currencyFilter } },
      { $group: { _id: "$clientId", orders: { $sum: 1 } } },
      { $group: { _id: null, buyingCustomers: { $sum: 1 }, orders: { $sum: "$orders" } } },
    ]),
    /* Ventes cumulées par devise d'origine : jamais additionnées entre devises. */
    Commande.aggregate([
      { $match: { tenantId: objectId(tenantId), ...revenueOrderMatch(), ...currencyFilter } },
      { $group: { _id: "$currency", amount: { $sum: "$totalAmount" } } },
    ]),
  ]);
  const customers = await Customer.countDocuments({ tenantId: objectId(tenantId) });
  const metrics = customerMetrics[0] ?? { buyingCustomers: 0, orders: 0 };

  return {
    items: items.map((promotion) => ({
      id: promotion._id.toString(), designation: promotion.designation, description: promotion.description,
      code: promotion.code, reduction: promotion.reduction, commandes: promotion.commandes ?? 1,
      currency: promotionCurrency(promotion.currency), credits: promotion.credits, status: promotion.status, photo: promotion.photo ?? null,
      recharges: promotion.recharges?.length ?? 0, createdAt: promotion.createdAt.toISOString(),
    })),
    total, page: Math.max(1, page), totalPages: Math.max(1, Math.ceil(total / limit)),
    metrics: { customers, buyingCustomers: metrics.buyingCustomers, inactiveCustomers: Math.max(0, customers - metrics.buyingCustomers), orders: metrics.orders, revenue: revenueByCurrency.filter((line: { _id: string }) => line._id === "USD" || line._id === "CDF").map((line: { _id: string; amount: number }) => ({ currency: line._id, amount: line.amount })) },
  };
}

export async function createPromotion(input: { designation: string; description: string; code: string; reduction: number; commandes: number; currency?: Currency }) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    const code = input.code.trim().toUpperCase();
    if (!input.designation.trim() || !input.description.trim() || !code) return { success: false, message: "Tous les champs obligatoires doivent être renseignés." } as const;
    if (!Number.isInteger(input.commandes) || input.commandes < 1) return { success: false, message: "Le seuil de ventes doit être un entier positif." } as const;
    if (!Number.isFinite(input.reduction) || input.reduction < 0 || input.reduction > 100) return { success: false, message: "Réduction invalide." } as const;
    if (input.currency !== undefined && !isCurrency(input.currency)) return { success: false, message: "Devise invalide." } as const;
    const promotion = await Promotion.create({ tenantId, designation: input.designation.trim(), description: input.description.trim(), code, reduction: input.reduction, commandes: input.commandes, currency: promotionCurrency(input.currency), credits: 0, recharges: [] });
    revalidatePath("/clients"); revalidatePath("/clients/promotions");
    return { success: true, message: "Promotion créée.", data: { id: promotion._id.toString(), code: promotion.code } } as const;
  } catch (error: unknown) {
    const e = error as { code?: number; message?: string };
    return { success: false, message: e?.code === 11000 ? "Ce code de promotion existe déjà." : e?.message || "Création impossible." } as const;
  }
}

export async function updatePromotion(id: string, input: { designation: string; description: string; reduction: number; commandes: number; status: "ACTIVE" | "INACTIVE"; currency?: Currency }) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    if (!Types.ObjectId.isValid(id) || !Number.isInteger(input.commandes) || input.commandes < 1 || input.reduction < 0 || input.reduction > 100 || (input.currency !== undefined && !isCurrency(input.currency))) return { success: false, message: "Données invalides." } as const;
    const result = await Promotion.updateOne({ _id: id, tenantId }, { $set: { designation: input.designation.trim(), description: input.description.trim(), reduction: input.reduction, commandes: input.commandes, status: input.status, ...(input.currency ? { currency: input.currency } : {}) } });
    if (!result.matchedCount) return { success: false, message: "Promotion introuvable." } as const;
    revalidatePath("/clients"); revalidatePath("/clients", "layout");
    return { success: true, message: "Promotion modifiée.", data: null } as const;
  } catch (error: unknown) { return { success: false, message: (error as Error).message || "Modification impossible." } as const; }
}

export async function archivePromotion(id: string) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    if (!Types.ObjectId.isValid(id)) return { success: false, message: "Promotion invalide." } as const;
    const db = await connectToDb(); const session = await db.startSession(); let removed = 0;
    try { await session.withTransaction(async () => { const result = await Promotion.updateOne({ _id: id, tenantId }, { $set: { status: "ARCHIVED" } }, { session }); if (!result.matchedCount) throw new Error("Promotion introuvable."); const cleanup = await Customer.updateMany({ tenantId, promotions: objectId(id) }, { $pull: { promotions: objectId(id) } }, { session }); removed = cleanup.modifiedCount; }); } finally { await session.endSession(); }
    revalidatePath("/clients"); revalidatePath("/clients", "layout");
    return { success: true, message: "Promotion archivée et associations retirées.", data: { removed } } as const;
  } catch (error: unknown) { return { success: false, message: (error as Error).message || "Archivage impossible." } as const; }
}

export async function getPromotionAudience(code: string, page = 1, search = "", targetIds: string[] = []) {
  const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
  const { match: currencyFilter } = await getCurrencyScope();
  const promotion = await Promotion.findOne({ tenantId, code: code.toUpperCase(), status: { $ne: "ARCHIVED" } }).lean();
  if (!promotion) return null;
  /* Éligibilité : nombre de VENTES (documents de recette) du client, dans la devise DE LA PROMOTION — jamais celle de l'affichage, jamais de conversion. */
  const currency = promotionCurrency(promotion.currency);
  const targets = [...new Set(targetIds)].filter((id) => Types.ObjectId.isValid(id)).slice(0, 50).map(objectId);
  const match: Record<string, unknown> = { tenantId: objectId(tenantId), currency, ...revenueOrderMatch() };
  const pipeline: PipelineStage[] = [
    { $match: match },
    { $project: { clientId: 1, lines: { $size: "$commandes" }, totalAmount: 1, createdAt: 1 } },
    { $group: { _id: "$clientId", commandes: { $sum: "$lines" }, ventes: { $sum: 1 }, amount: { $sum: "$totalAmount" }, derniereCommande: { $max: "$createdAt" } } },
    { $set: { chiffreAffaires: [{ currency, amount: "$amount" }] } },
    { $match: { ventes: { $gte: promotion.commandes ?? 1 } } },
    { $lookup: { from: "customers", localField: "_id", foreignField: "_id", as: "customer" } },
    { $unwind: "$customer" },
    { $match: { "customer.tenantId": objectId(tenantId), ...(search.trim() ? { $or: [{ "customer.name": { $regex: escapeRegex(search.trim()), $options: "i" } }, { "customer.phone": { $regex: escapeRegex(search.trim()), $options: "i" } }, { "customer.matricule": { $regex: escapeRegex(search.trim()), $options: "i" } }] } : {}) } },
    { $sort: { ventes: -1, derniereCommande: -1 } },
    { $facet: { items: [{ $skip: (Math.max(1, page) - 1) * 20 }, { $limit: 20 }], selection: [{ $limit: 50 }, { $project: { _id: 1 } }], targeted: targets.length ? [{ $match: { _id: { $in: targets }, "customer.promotions": { $ne: promotion._id } } }, { $limit: 50 }, { $project: { _id: 1 } }] : [{ $limit: 0 }], meta: [{ $count: "total" }] } },
  ];
  const [[audience], associatedClients, usage] = await Promise.all([
    Commande.aggregate(pipeline),
    Customer.countDocuments({ tenantId, promotions: promotion._id }),
    Commande.aggregate([{ $match: { tenantId: objectId(tenantId), "promotion.promotionId": promotion._id, ...revenueOrderMatch(), ...currencyFilter } }, { $group: { _id: "$currency", orders: { $sum: 1 }, revenue: { $sum: "$totalAmount" }, discounts: { $sum: "$discountAmount" } } }]),
  ]);
  const total = audience?.meta?.[0]?.total ?? 0;
  return {
    promotion: { id: promotion._id.toString(), designation: promotion.designation, description: promotion.description, code: promotion.code, reduction: promotion.reduction, commandes: promotion.commandes ?? 1, currency, credits: promotion.credits ?? 0, status: promotion.status, photo: promotion.photo ?? null, smsStats: promotion.smsStats ?? { sent: 0, failed: 0, skipped: 0, lastSentAt: null }, recharges: (promotion.recharges ?? []).map((r) => ({ orderNumber: r.orderNumber, credits: r.credits, amount: r.amount, status: r.status, message: r.message, createdAt: r.createdAt.toISOString() })) },
    items: (audience?.items ?? []).map((item: AudienceRow) => ({ id: item.customer._id.toString(), name: item.customer.name, phone: item.customer.phone, email: item.customer.email ?? "", matricule: item.customer.matricule, commandes: item.commandes, ventes: item.ventes, chiffreAffaires: item.chiffreAffaires, derniereCommande: item.derniereCommande.toISOString(), associated: (item.customer.promotions ?? []).some((id: Types.ObjectId) => id.toString() === promotion._id.toString()) })),
    selectionIds: (audience?.selection ?? []).map((item: { _id: Types.ObjectId }) => item._id.toString()),
    /* Clients de la recommandation encore éligibles et non associés : présélectionnés, jamais envoyés sans clic du tenant. */
    targetedIds: (audience?.targeted ?? []).map((item: { _id: Types.ObjectId }) => item._id.toString()),
    metrics: { associatedClients, usage: usage.map((item) => ({ currency: item._id, orders: item.orders, revenue: item.revenue, discounts: item.discounts })) },
    total, page: Math.max(1, page), totalPages: Math.max(1, Math.ceil(total / 20)),
  };
}

export async function initiatePromotionRecharge(input: { promotionId: string; credits: number; phone: string }) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    if (!Types.ObjectId.isValid(input.promotionId) || !Number.isInteger(input.credits) || input.credits < 30 || input.credits % 30 !== 0) return { success: false, message: "Les crédits doivent être achetés par multiples de 30." } as const;
    if (input.phone.trim().length < 8) return { success: false, message: "Numéro de transaction invalide." } as const;
    const promotion = await Promotion.findOne({ _id: input.promotionId, tenantId, status: { $ne: "ARCHIVED" } }).select("_id code").lean();
    if (!promotion) return { success: false, message: "Promotion introuvable." } as const;
    const amount = (input.credits / 30) * 2;
    const reference = `PROMO-${promotion.code}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const payment = await initiateCollection({ phone: input.phone.trim(), amount, currency: "USD", reference });
    if (!payment.success || !payment.orderNumber) return { success: false, message: payment.error || "Le paiement n'a pas pu être initié." } as const;
    await Promotion.updateOne({ _id: promotion._id, tenantId }, { $push: { recharges: { orderNumber: payment.orderNumber, credits: input.credits, amount, currency: "USD", phone: input.phone.trim(), status: "PENDING", message: payment.message || "Paiement initié.", createdAt: new Date() } } });
    const tenant = await Tenant.findById(tenantId).select("designation email").lean();
    scheduleAdminNotification(`Paiement initié - ${tenant?.designation ?? tenantId}`, "Recharge de crédits SMS initiée", [["Entreprise", tenant?.designation], ["Contact", tenant?.email], ["Promotion", promotion.code], ["Credits", input.credits], ["Montant", `${amount} USD`], ["Commande FlexPay", payment.orderNumber]]);
    revalidatePath(`/clients/promotions/${promotion.code}`);
    return { success: true, message: "Paiement initié.", data: { orderNumber: payment.orderNumber, credits: input.credits, amount } } as const;
  } catch (error: unknown) { return { success: false, message: (error as Error).message || "Recharge impossible." } as const; }
}

export async function verifyPromotionRecharge(promotionId: string, orderNumber: string) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    const promotion = await Promotion.findOne({ _id: promotionId, tenantId, recharges: { $elemMatch: { orderNumber, status: "PENDING" } } }).select("_id").lean();
    if (!promotion) return { success: false, message: "Recharge en attente introuvable." } as const;
    const status = await checkStatus(orderNumber);
    if (!status.success) return { success: false, message: status.error || "Vérification impossible." } as const;
    const applied = await applyPromotionRecharge(orderNumber, status, tenantId);
    if (applied.state !== "PAID" || !applied.credits) return { success: false, message: applied.message } as const;
    return { success: true, message: applied.message, data: { credits: applied.credits } } as const;
  } catch (error: unknown) { return { success: false, message: (error as Error).message || "Vérification impossible." } as const; }
}

export async function removePromotionFromAllCustomers(promotionId: string) {
  try { const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId); if (!Types.ObjectId.isValid(promotionId)) return { success: false, message: "Promotion invalide." } as const; const promotion = await Promotion.findOne({ _id: promotionId, tenantId }).select("_id code").lean(); if (!promotion) return { success: false, message: "Promotion introuvable." } as const; const result = await Customer.updateMany({ tenantId, promotions: promotion._id }, { $pull: { promotions: promotion._id } }); revalidatePath(`/clients/promotions/${promotion.code}`); return { success: true, message: `${result.modifiedCount} association(s) retirée(s).`, data: { removed: result.modifiedCount } } as const; } catch (error: unknown) { return { success: false, message: (error as Error).message || "Nettoyage impossible." } as const; }
}

export async function sendPromotionSmsToCustomers(input: { promotionId: string; customerIds: string[]; message: string }) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    const ids = [...new Set(input.customerIds)].filter((id) => Types.ObjectId.isValid(id));
    if (!Types.ObjectId.isValid(input.promotionId) || !ids.length || ids.length > 50) return { success: false, message: "Sélection invalide ou supérieure à 50 clients." } as const;
    const template = input.message.trim();
    if (!template || template.length > 1530 || /{{(?!name|promotion|code|reduction)[^}]+}}/.test(template)) return { success: false, message: "Message invalide ou variable non autorisée." } as const;
    const [promotion, tenant] = await Promise.all([Promotion.findOne({ _id: input.promotionId, tenantId, status: "ACTIVE" }).lean(), Tenant.findById(tenantId).select("slug").lean()]);
    if (!promotion || !tenant?.slug) return { success: false, message: "Promotion active introuvable." } as const;
    const requestedIds = ids.map(objectId);
    /* Éligible = au moins N VENTES de recette dans la devise de la promotion (pas l'affichage, pas les lignes). */
    const eligibleRows = await Commande.aggregate([{ $match: { tenantId: objectId(tenantId), clientId: { $in: requestedIds }, currency: promotionCurrency(promotion.currency), ...revenueOrderMatch() } }, { $group: { _id: "$clientId", ventes: { $sum: 1 } } }, { $match: { ventes: { $gte: promotion.commandes ?? 1 } } }]);
    const customers = await Customer.find({ _id: { $in: eligibleRows.map((row) => row._id) }, tenantId }).select("name phone promotions").lean();
    const eligible = customers.filter((customer) => !(customer.promotions ?? []).some((id) => id.toString() === promotion._id.toString()));
    const alreadyAssociated = customers.length - eligible.length;
    if (!eligible.length) return { success: true, message: "Aucun nouveau client à notifier.", data: { totalRequested: ids.length, sent: 0, failed: 0, skipped: ids.length, results: [] } } as const;
    const reservation = await Promotion.updateOne({ _id: promotion._id, tenantId, status: "ACTIVE", credits: { $gte: eligible.length } }, { $inc: { credits: -eligible.length } });
    if (!reservation.modifiedCount) return { success: false, message: `Crédits insuffisants : ${eligible.length} requis.` } as const;
    const results: Array<{ customerId: string; success: boolean; phone?: string; message: string }> = [];
    for (let index = 0; index < eligible.length; index += 10) {
      const batch = eligible.slice(index, index + 10);
      const sent = await Promise.all(batch.map(async (customer) => {
        try { 
          const personalized = template.replaceAll("{{name}}", customer.name).replaceAll("{{promotion}}", promotion.designation).replaceAll("{{code}}", promotion.code).replaceAll("{{reduction}}", String(promotion.reduction)); 
          const normalizedPhone = smsNotifier.normalizePhone(customer.phone); 
          const response = await smsNotifier.send_simple({ 
            phone: normalizedPhone, 
            message: personalized, 
            clientReference: `promo-${promotion._id}-${customer._id}` 
          }); 
          console.log("Result message : ", response);

          const delivered = response.success && response.data?.success === true && response.data?.status === "sent"; 
          const accepted = response.success && response.data?.success === true && ["accepted", "sent"].includes(response.data?.status); 
          return { 
            customerId: customer._id.toString(), 
            delivered, 
            accepted, 
            phone: normalizedPhone, 
            message: delivered ? "SMS envoyé." : accepted ? "SMS accepté, livraison non confirmée." : response.error ?? "Échec SMS." 
          }; 
          } catch (error: unknown) { 
            return { 
              customerId: customer._id.toString(), 
              delivered: false, 
              accepted: false, 
              phone: "00000000000", 
              message: (error as Error).message || "Numéro invalide." 
            }; 
          }
      }));
      results.push(...sent.map((item) => ({ customerId: item.customerId, success: item.delivered, phone: `${item.phone.slice(0, 5)}****${item.phone.slice(-2)}`, message: item.message })));
      const successfulIds = sent.filter((item) => item.delivered).map((item) => objectId(item.customerId));
      if (successfulIds.length) await Customer.updateMany({ _id: { $in: successfulIds }, tenantId }, { $addToSet: { promotions: promotion._id } });
      const acceptedCount = sent.filter((item) => item.accepted).length; const deliveredCount = successfulIds.length; const failedCount = sent.length - acceptedCount; const pendingCount = acceptedCount - deliveredCount;
      await Promotion.updateOne({ _id: promotion._id, tenantId }, { $inc: { credits: sent.length - acceptedCount, "smsStats.sent": deliveredCount, "smsStats.failed": failedCount, "smsStats.skipped": pendingCount }, $set: { "smsStats.lastSentAt": new Date() } });
    }
    const sent = results.filter((item) => item.success).length; const failed = results.filter((item) => !item.success).length;
    revalidatePath(`/clients/promotions/${promotion.code}`);
    return { success: true, message: sent ? "Diffusion terminée." : "Aucune livraison n'a été confirmée.", data: { totalRequested: ids.length, sent, failed, skipped: alreadyAssociated, results } } as const;
  } catch (error: unknown) { return { success: false, message: (error as Error).message || "Envoi SMS impossible." } as const; }
}
