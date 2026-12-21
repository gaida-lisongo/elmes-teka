"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import connectToDb from "@/lib/utils/db";
import {
  requireSubscribedSalerSession,
  requireActiveAnnee,
} from "@/lib/auth/require-saler";
import type { ActionResult } from "@/lib/utils/action-result";
import { publishTenantEvent } from "@/lib/utils/realtime";
import Commande from "@/lib/models/Commande";
import Customer from "@/lib/models/Customer";
import Product from "@/lib/models/Product";
import Promotion from "@/lib/models/Promotion";
import Stock from "@/lib/models/Stock";
import Depense, { type IDepenseItem } from "@/lib/models/Depense";
import SupplyRequest from "@/lib/models/SupplyRequest";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { formCurrency, isCurrency, type Currency } from "@/lib/utils/money";
import {
  ENGAGED_EXPENSE_STATUSES,
  averageBasket,
  isPendingOrder,
  isRevenueOrder,
  promotionDiscount,
  roundMoney,
} from "@/lib/business/rules";

const oid = (value: string) => new Types.ObjectId(value);
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ref = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
const normalizePhone = (value: string) => value.replace(/[^\d+]/g, "").trim();

/** Codes d'erreur internes traduits pour l'écran : le vendeur ne doit jamais voir « INSUFFICIENT_STOCK ». */
const ERROR_MESSAGES: Record<string, string> = {
  ACTIVE_ANNEE_REQUIRED: "Aucun exercice actif pour cette boutique. Contactez le patron.",
  CLIENT_INVALID: "Client introuvable. Choisissez ou créez le client.",
  INSUFFICIENT_STOCK: "Stock insuffisant pour un des produits. Vérifiez les quantités.",
  MIXED_CURRENCY: "Une vente ne peut pas mélanger USD et CDF.",
  PRICE_MISSING: "Un produit n'a pas de prix dans la devise de la vente. Choisissez l'autre devise ou demandez au patron de compléter le prix.",
  CURRENCY_INVALID: "Devise invalide. Choisissez USD ou CDF.",
  PRODUCT_INVALID: "Un produit est introuvable ou désactivé.",
  QUANTITY_INVALID: "Quantité invalide.",
  REQUEST_NOT_PENDING: "Cette demande a déjà été traitée.",
  STOCK_ITEM_MISSING: "Un produit n'est pas dans le stock de cette boutique.",
  SESSION_REQUIRED: "Votre session a expiré. Reconnectez-vous.",
  SALER_SESSION_REQUIRED: "Votre session a expiré. Reconnectez-vous.",
  SALER_INACTIVE: "Votre compte vendeur est désactivé.",
  SALER_SCOPE_INVALID: "Cette boutique ne vous est pas affectée.",
  SALER_WORKSPACE_INVALID: "Cette boutique ne vous est pas affectée.",
  FORBIDDEN_TENANT_ONLY: "Action réservée au patron.",
  INVALID_TENANT: "Compte entreprise introuvable.",
  TENANT_INACTIVE: "Le compte de l'entreprise est inactif.",
};

function failureMessage(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (ERROR_MESSAGES[error.message]) return ERROR_MESSAGES[error.message];
  // Erreurs techniques (MongoDB, Mongoose, codes non traduits) : on journalise et on affiche un message simple.
  if (/^[A-Z_]+$/.test(error.message) || /^(Mongo|Mongoose|Cast|Validation|Version)/.test(error.name)) {
    console.error("WORKSPACE_ACTION_ERROR", error);
    return fallback + " Réessayez dans un instant.";
  }
  return error.message;
}

async function scope(slug: string) {
  const context = await requireSubscribedSalerSession();
  const annee = await requireActiveAnnee(context, slug);
  return { context, annee };
}

export async function getWorkspaceHeader(slug: string) {
  try {
    const data = await scope(slug);
    return {
      success: true,
      message: "Contexte charge.",
      data: {
        store: {
          id: data.context.storeId,
          designation: data.context.storeDesignation,
          reference: data.context.storeReference,
        },
        annee: data.annee,
      },
    } as const;
  } catch {
    return {
      success: false,
      message:
        "Aucun exercice actif n’est disponible pour enregistrer cette opération. Contactez le gestionnaire de votre entreprise.",
    } as const;
  }
}

export async function searchCustomers(
  query: string,
): Promise<
  ActionResult<
    Array<{
      id: string;
      name: string;
      phone: string;
      email: string;
      matricule: string;
    }>
  >
> {
  try {
    const context = await requireSubscribedSalerSession();
    const q = query.trim();
    if (q.length < 2)
      return { success: true, message: "Recherche.", data: [] };
    const regex = { $regex: escapeRegex(q), $options: "i" };
    const customers = await Customer.find({
      tenantId: oid(context.tenantId),
      $or: [
        { phone: regex },
        { name: regex },
        { email: regex },
        { matricule: regex },
      ],
    })
      .select("name phone email matricule")
      .limit(8)
      .lean();
    return {
      success: true,
      message: "Clients trouves.",
      data: customers.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        phone: c.phone,
        email: c.email ?? "",
        matricule: c.matricule,
      })),
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur recherche client."),
    };
  }
}

export async function createWorkspaceCustomer(input: {
  name: string;
  phone: string;
  email?: string;
}): Promise<
  ActionResult<{
    id: string;
    name: string;
    phone: string;
    email: string;
    matricule: string;
  }>
> {
  try {
    const context = await requireSubscribedSalerSession();
    const phone = normalizePhone(input.phone);
    if (input.name.trim().length < 2 || phone.length < 8)
      return { success: false, message: "Nom ou téléphone invalide." };
    const existing = await Customer.findOne({
      tenantId: oid(context.tenantId),
      phone,
    }).lean();
    if (existing) return { success: false, message: "Ce client existe déjà." };
    const customer = await Customer.create({
      tenantId: oid(context.tenantId),
      name: input.name.trim(),
      phone,
      email: input.email?.trim().toLowerCase() || undefined,
      matricule: `CLI-${randomBytes(4).toString("hex").toUpperCase()}`,
    });
    return {
      success: true,
      message: "Client cree.",
      data: {
        id: customer._id.toString(),
        name: customer.name,
        phone: customer.phone,
        email: customer.email ?? "",
        matricule: customer.matricule,
      },
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur creation client."),
    };
  }
}

/** Articles du tenant proposables dans un achat de marchandises (déclaré par le vendeur). */
export async function getPurchaseProducts(slug: string) {
  try {
    const { context } = await scope(slug);
    const products = await Product.find({ tenantId: oid(context.tenantId), status: "ACTIVE" })
      .select("designation code")
      .sort({ designation: 1 })
      .limit(300)
      .lean();
    return {
      success: true,
      message: "Articles chargés.",
      data: products.map((p) => ({ id: p._id.toString(), designation: p.designation, code: p.code })),
    } as const;
  } catch (error: unknown) {
    return { success: false, message: failureMessage(error, "Erreur articles.") } as const;
  }
}

export async function getSaleProducts(slug: string, search = "") {
  try {
    const { context, annee } = await scope(slug);
    const stock = await Stock.findOne({
      shopId: oid(context.storeId),
      anneeId: oid(annee.id),
      status: "ACTIVE",
    })
      .populate({
        path: "stocks.product",
        match: {
          tenantId: oid(context.tenantId),
          status: "ACTIVE",
          ...(search
            ? {
                $or: [
                  {
                    designation: { $regex: escapeRegex(search), $options: "i" },
                  },
                  { code: { $regex: escapeRegex(search), $options: "i" } },
                ],
              }
            : {}),
        },
        select: "designation code price photos",
      })
      .lean();
    const data = (stock?.stocks ?? [])
      .filter((s) => (s.product as any)?._id)
      .map((s) => {
        const p = s.product as any;
        return {
          id: p._id.toString(),
          designation: p.designation,
          code: p.code,
          price: p.price ?? [],
          photo: p.photos?.[0]?.url ?? null,
          quantity: s.qte,
        };
      });
    return { success: true, message: "Produits charges.", data } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur produits."),
    } as const;
  }
}

export async function createSale(
  slug: string,
  input: {
    customerId: string;
    lines: Array<{ productId: string; quantity: number }>;
    promotionId?: string;
    /** Devise de la vente (USD ou CDF), modifiable par vente ; par défaut la préférence du vendeur. */
    currency?: string;
  },
): Promise<ActionResult<{ id: string; reference: string }>> {
  const db = await connectToDb();
  const session = await db.startSession();
  try {
    const { context, annee } = await scope(slug);
    if (!Types.ObjectId.isValid(input.customerId) || !input.lines.length)
      return { success: false, message: "Client ou produits invalides." };
    // Devise de la vente : validée côté serveur, jamais convertie.
    if (input.currency !== undefined && !isCurrency(input.currency))
      return { success: false, message: ERROR_MESSAGES.CURRENCY_INVALID };
    const saleCurrency: Currency = isCurrency(input.currency)
      ? input.currency
      : formCurrency((await getCurrencyScope()).preference);
    let created: any;
    await session.withTransaction(async () => {
      const customer = await Customer.findOne({
        _id: input.customerId,
        tenantId: context.tenantId,
      })
        .session(session)
        .lean();
      if (!customer) throw new Error("CLIENT_INVALID");
      const ids = [...new Set(input.lines.map((l) => l.productId))];
      if (
        ids.length !== input.lines.length ||
        ids.some((id) => !Types.ObjectId.isValid(id))
      )
        throw new Error("PRODUCT_INVALID");
      const products = await Product.find({
        _id: { $in: ids.map(oid) },
        tenantId: oid(context.tenantId),
        status: "ACTIVE",
      })
        .session(session)
        .lean();
      if (products.length !== ids.length) throw new Error("PRODUCT_INVALID");
      const currency: Currency = saleCurrency;
      let subtotal = 0;
      const lines = input.lines.map((line) => {
        if (!Number.isInteger(line.quantity) || line.quantity < 1)
          throw new Error("QUANTITY_INVALID");
        const product = products.find(
          (p) => p._id.toString() === line.productId,
        )!;
        const price = product.price.find((p) => p.currency === currency);
        if (!price) throw new Error("PRICE_MISSING");
        // Arrondi dans la devise de la vente : pas de 0,1 + 0,2 = 0,30000000000000004 en USD.
        const total = roundMoney(price.amount * line.quantity, currency);
        subtotal = roundMoney(subtotal + total, currency);
        return {
          product: product._id,
          designation: product.designation,
          code: product.code,
          qte: line.quantity,
          unitPrice: price.amount,
          currency: price.currency as "USD" | "CDF",
          reduction: 0,
          total,
        };
      });
      let promotion: any = null;
      let discountAmount = 0;
      const promotionIds = customer.promotions ?? [];
      const candidates = await Promotion.find({
        _id: { $in: promotionIds },
        tenantId: oid(context.tenantId),
        status: "ACTIVE",
      })
        .session(session)
        .lean();
      const selected = input.promotionId
        ? candidates.find((p) => p._id.toString() === input.promotionId)
        : candidates.sort((a, b) => b.reduction - a.reduction)[0];
      if (selected) {
        // Remise arrondie dans la devise (au centime en USD) et jamais supérieure au sous-total.
        discountAmount = promotionDiscount(subtotal, selected.reduction, currency);
        promotion = {
          promotionId: selected._id,
          designation: selected.designation,
          code: selected.code,
          reduction: selected.reduction,
          discountAmount,
        };
      }
      for (const line of lines) {
        const updated = await Stock.updateOne(
          {
            shopId: oid(context.storeId),
            anneeId: oid(annee.id),
            status: "ACTIVE",
            stocks: {
              $elemMatch: { product: line.product, qte: { $gte: line.qte } },
            },
          },
          { $inc: { "stocks.$[item].qte": -line.qte } },
          { arrayFilters: [{ "item.product": line.product }], session },
        );
        if (updated.modifiedCount !== 1) throw new Error("INSUFFICIENT_STOCK");
      }
      const reference = ref("CMD");

      const createdDocs = await Commande.create(
        [
          {
            tenantId: oid(context.tenantId),
            agentId: oid(context.salerId),
            commandes: lines,
            anneeId: oid(annee.id),
            clientId: oid(input.customerId),
            currency,
            shopId: oid(context.storeId),
            promotion,
            subtotal,
            discountAmount,
            totalAmount: roundMoney(subtotal - discountAmount, currency),
            status: "CONFIRMED",
            reference,
            invoice: { generatedAt: new Date() },
          },
        ],
        { session },
      );
      created = createdDocs[0];
    });
    await publishTenantEvent(
      (await requireSubscribedSalerSession()).tenantId,
      "commandes",
      "commande.created",
      {
        id: created._id.toString(),
        reference: created.reference,
        storeId: created.shopId.toString(),
        salerId: created.agentId.toString(),
        totalAmount: created.totalAmount,
        currency: created.currency,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      },
    );
    revalidatePath(`/commandes/${slug}`);
    return {
      success: true,
      message: "Vente enregistrée.",
      data: { id: created._id.toString(), reference: created.reference },
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur creation vente."),
    };
  } finally {
    await session.endSession();
  }
}

export async function listSales(
  slug: string,
  page = 1,
  search = "",
  status = "",
) {
  try {
    const { context, annee } = await scope(slug);
    const { match: currencyFilter } = await getCurrencyScope();
    const base = {
      tenantId: oid(context.tenantId),
      shopId: oid(context.storeId),
      anneeId: oid(annee.id),
      ...currencyFilter,
    };
    const match: Record<string, unknown> = { ...base };
    if (status) match.status = status;
    if (search)
      match.reference = { $regex: escapeRegex(search), $options: "i" };
    const [items, total, grouped] = await Promise.all([
      Commande.find(match)
        .populate("clientId", "name phone")
        .sort({ createdAt: -1 })
        .skip((page - 1) * 12)
        .limit(12)
        .lean(),
      Commande.countDocuments(match),
      // Synthèse sur toutes les ventes de la monnaie de travail, groupée par devise (jamais de somme croisée).
      // Règles de src/lib/business/rules.ts : recette = CONFIRMED/PAID/DELIVERED ; PENDING à part.
      Commande.aggregate<{
        _id: { currency: string; status: string };
        count: number;
        amount: number;
      }>([
        { $match: base },
        {
          $group: {
            _id: { currency: "$currency", status: "$status" },
            count: { $sum: 1 },
            amount: { $sum: "$totalAmount" },
          },
        },
      ]),
    ]);
    const revenue = grouped.filter((g) => isRevenueOrder(g._id.status));
    const byCurrency = (["USD", "CDF"] as const)
      .map((currency) => {
        const rows = revenue.filter((g) => g._id.currency === currency);
        const count = rows.reduce((s, g) => s + g.count, 0);
        const amount = roundMoney(rows.reduce((s, g) => s + g.amount, 0), currency);
        return { currency: currency as string, count, amount, average: averageBasket(amount, count, currency) };
      })
      .filter((line) => line.count > 0);
    return {
      success: true,
      message: "Ventes chargees.",
      data: {
        summary: {
          confirmedCount: revenue.reduce((s, g) => s + g.count, 0),
          pendingCount: grouped
            .filter((g) => isPendingOrder(g._id.status))
            .reduce((s, g) => s + g.count, 0),
          cancelledCount: grouped
            .filter((g) => g._id.status === "CANCELLED")
            .reduce((s, g) => s + g.count, 0),
          byCurrency,
        },
        items: items.map((c) => ({
          id: c._id.toString(),
          reference: c.reference,
          customerName: (c.clientId as any)?.name ?? "",
          phone: (c.clientId as any)?.phone ?? "",
          totalAmount: c.totalAmount,
          currency: c.currency,
          status: c.status,
          cancellationStatus: c.cancellation?.status ?? null,
          cancellationReason: c.cancellation?.reason ?? "",
          productCount: c.commandes.length,
          createdAt: c.createdAt.toISOString(),
        })),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / 12)),
      },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur ventes."),
    } as const;
  }
}

/**
 * Le vendeur ne peut plus annuler seul une vente : il envoie une demande motivée,
 * que le patron valide ou refuse (reviewSaleCancellation). Le stock n'est rendu qu'à la validation.
 */
export async function cancelSale(slug: string, id: string, reason = "") {
  try {
    const { context, annee } = await scope(slug);
    if (!Types.ObjectId.isValid(id))
      return { success: false, message: "Vente invalide." } as const;
    const motif = reason.trim().slice(0, 500);
    if (motif.length < 3)
      return { success: false, message: "Indiquez le motif de l'annulation." } as const;
    const sale = await Commande.findOneAndUpdate(
      {
        _id: id,
        tenantId: context.tenantId,
        shopId: context.storeId,
        anneeId: annee.id,
        status: { $ne: "CANCELLED" },
        "cancellation.status": { $ne: "PENDING" },
      },
      {
        $set: {
          cancellation: {
            status: "PENDING",
            reason: motif,
            requestedBy: oid(context.salerId),
            requestedAt: new Date(),
            reviewedAt: null,
          },
        },
      },
      { new: true },
    ).lean();
    if (!sale)
      return { success: false, message: "Vente introuvable ou demande déjà en attente." } as const;
    await publishTenantEvent(
      context.tenantId,
      "commandes",
      "commande.cancellation_requested",
      {
        id,
        reference: sale.reference,
        storeId: context.storeId,
        salerId: context.salerId,
      },
    );
    revalidatePath(`/commandes/${slug}`);
    return { success: true, message: "Demande d'annulation envoyée au gestionnaire.", data: null } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur annulation."),
    } as const;
  }
}

export async function listExpenses(
  slug: string,
  page = 1,
  search = "",
  status = "",
) {
  try {
    const { context, annee } = await scope(slug);
    const { match: currencyFilter } = await getCurrencyScope();
    const base = {
      tenantId: oid(context.tenantId),
      shopId: oid(context.storeId),
      anneeId: oid(annee.id),
      ...currencyFilter,
    };
    const match: Record<string, unknown> = { ...base };
    if (status) match.status = status;
    if (search)
      match.reference = { $regex: escapeRegex(search), $options: "i" };
    const [items, total, grouped] = await Promise.all([
      Depense.find(match)
        .sort({ createdAt: -1 })
        .skip((page - 1) * 12)
        .limit(12)
        .lean(),
      Depense.countDocuments(match),
      Depense.aggregate<{
        _id: { currency: string; status: string };
        count: number;
        amount: number;
      }>([
        // « Montant engagé » de la page Dépenses du vendeur : en attente + approuvé (pas une charge).
        { $match: { ...base, status: { $in: ENGAGED_EXPENSE_STATUSES } } },
        {
          $group: {
            _id: { currency: "$currency", status: "$status" },
            count: { $sum: 1 },
            amount: { $sum: "$totalAmount" },
          },
        },
      ]),
    ]);
    return {
      success: true,
      message: "Depenses chargees.",
      data: {
        summary: {
          pendingCount: grouped
            .filter((g) => g._id.status === "PENDING")
            .reduce((s, g) => s + g.count, 0),
          approvedCount: grouped
            .filter((g) => g._id.status === "APPROVED")
            .reduce((s, g) => s + g.count, 0),
          byCurrency: grouped.map((g) => ({
            currency: g._id.currency as string,
            amount: g.amount as number,
          })),
        },
        items: items.map((d) => ({
          id: d._id.toString(),
          reference: d.reference,
          lines: d.depenses.map((l: any) => ({
            category: l.category ?? "OTHER",
            nature: l.nature ?? "VARIABLE",
            libelle: l.libelle,
            amount: l.amount,
            observation: l.observation ?? "",
            status: l.status,
            qte: l.qte ?? null,
          })),
          totalAmount: d.totalAmount,
          currency: d.currency,
          status: d.status,
          createdAt: d.createdAt.toISOString(),
          canEdit: d.agentId.toString() === context.userId,
        })),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / 12)),
      },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur depenses."),
    } as const;
  }
}

export async function createExpense(
  slug: string,
  input: {
    currency: "USD" | "CDF";
    lines: Array<{ libelle: string; amount: number; observation?: string; category?: string; nature?: string; productId?: string; qte?: number }>;
  },
) {
  try {
    const { context, annee } = await scope(slug);
    if (
      !["USD", "CDF"].includes(input.currency) ||
      !input.lines.length ||
      input.lines.some(
        (l) =>
          (l.category !== undefined && !["RENT", "SALARY", "UTILITIES", "TRANSPORT", "TAX", "PURCHASE", "OTHER"].includes(l.category)) ||
          (l.productId !== undefined && (l.category !== "PURCHASE" || !Types.ObjectId.isValid(l.productId))) ||
          (l.qte !== undefined && (!Number.isFinite(l.qte) || l.qte <= 0)) ||
          (l.nature !== undefined && !["FIXED", "VARIABLE"].includes(l.nature)) ||
          l.libelle.trim().length < 2 ||
          !Number.isFinite(l.amount) ||
          l.amount <= 0,
      )
    )
      return { success: false, message: "Lignes invalides." } as const;
    // Article d'un achat de marchandises : il doit appartenir au tenant (jamais l'identifiant du client seul).
    const purchaseIds = [...new Set(input.lines.map((l) => l.productId).filter((id): id is string => !!id))];
    if (purchaseIds.length) {
      const owned = await Product.countDocuments({ _id: { $in: purchaseIds.map(oid) }, tenantId: oid(context.tenantId) });
      if (owned !== purchaseIds.length) return { success: false, message: "Article introuvable." } as const;
    }
    const totalAmount = input.lines.reduce((s, l) => s + l.amount, 0);
    const expense = await Depense.create({
      tenantId: context.tenantId,
      anneeId: annee.id,
      shopId: context.storeId,
      agentId: context.userId,
      currency: input.currency,
      totalAmount,
      status: "PENDING",
      reference: ref("DEP"),
      depenses: input.lines.map(({ productId, qte, ...l }) => ({
        ...l,
        ...(productId && l.category === "PURCHASE" ? { product: oid(productId), ...(qte ? { qte } : {}) } : {}),
        libelle: l.libelle.trim(),
        category: (l.category ?? "OTHER") as IDepenseItem["category"],
        nature: (l.nature ?? "VARIABLE") as IDepenseItem["nature"],
        status: "PENDING",
      })),
    });
    await publishTenantEvent(context.tenantId, "depenses", "depense.created", {
      id: expense._id.toString(),
      reference: expense.reference,
      storeId: context.storeId,
      salerId: context.salerId,
      totalAmount,
      currency: input.currency,
      status: expense.status,
      createdAt: expense.createdAt.toISOString(),
    });
    revalidatePath(`/depenses/${slug}`);
    return {
      success: true,
      message: "Dépense créée.",
      data: { id: expense._id.toString() },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur lors du traitement de la dépense."),
    } as const;
  }
}

export async function cancelExpense(slug: string, id: string) {
  try {
    const { context, annee } = await scope(slug);
    const result = await Depense.updateOne(
      {
        _id: id,
        tenantId: context.tenantId,
        shopId: context.storeId,
        anneeId: annee.id,
        agentId: context.userId,
        status: "PENDING",
      },
      { $set: { status: "CANCELLED" } },
    );
    if (result.modifiedCount !== 1)
      return { success: false, message: "Dépense non modifiable." } as const;
    await publishTenantEvent(context.tenantId, "depenses", "depense.updated", {
      id,
      storeId: context.storeId,
      salerId: context.salerId,
      anneeId: annee.id,
      status: "CANCELLED",
      createdAt: new Date().toISOString(),
    });
    revalidatePath(`/depenses/${slug}`);
    return { success: true, message: "Dépense annulée.", data: null } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur annulation."),
    } as const;
  }
}

export async function listSupplyRequests(slug: string, page = 1, status = "") {
  try {
    const { context, annee } = await scope(slug);
    const match: any = {
      tenantId: oid(context.tenantId),
      shopId: oid(context.storeId),
      anneeId: oid(annee.id),
      agentId: oid(context.salerId),
    };
    if (status) match.status = status;
    const [items, total, stock] = await Promise.all([
      SupplyRequest.find(match)
        .populate("products.product", "designation code")
        .sort({ createdAt: -1 })
        .skip((page - 1) * 12)
        .limit(12)
        .lean(),
      SupplyRequest.countDocuments(match),
      Stock.findOne({ shopId: context.storeId, anneeId: annee.id }).lean(),
    ]);
    return {
      success: true,
      message: "Demandes chargees.",
      data: {
        items: items.map((r) => ({
          id: r._id.toString(),
          reference: r.reference,
          products: r.products.map((p) => ({
            id: (p.product as any)?._id?.toString(),
            designation: (p.product as any)?.designation,
            qte: p.qte,
          })),
          status: r.status,
          description: r.description ?? "",
          createdAt: r.createdAt.toISOString(),
        })),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / 12)),
        stock: (stock?.stocks ?? []).map((s) => ({
          productId: s.product.toString(),
          qte: s.qte,
        })),
      },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur stocks."),
    } as const;
  }
}

export async function createSupplyRequest(
  slug: string,
  input: {
    description?: string;
    products: Array<{ productId: string; qte: number }>;
  },
) {
  try {
    const { context, annee } = await scope(slug);
    if (
      !input.products.length ||
      input.products.some(
        (p) =>
          !Types.ObjectId.isValid(p.productId) ||
          !Number.isInteger(p.qte) ||
          p.qte < 1,
      )
    )
      return { success: false, message: "Produits invalides." } as const;
    const ids = [...new Set(input.products.map((p) => p.productId))];
    const products = await Product.find({
      _id: { $in: ids.map(oid) },
      tenantId: context.tenantId,
      status: "ACTIVE",
    })
      .select("_id")
      .lean();
    if (products.length !== ids.length)
      return { success: false, message: "Produit non autorisé." } as const;
    const request = await SupplyRequest.create({
      tenantId: context.tenantId,
      anneeId: annee.id,
      shopId: context.storeId,
      agentId: context.salerId,
      products: input.products.map((p) => ({
        product: oid(p.productId),
        qte: p.qte,
      })),
      reference: ref("STK"),
      description: input.description?.trim(),
      status: "PENDING",
    });
    await publishTenantEvent(context.tenantId, "stocks", "stock.requested", {
      id: request._id.toString(),
      reference: request.reference,
      storeId: context.storeId,
      salerId: context.salerId,
      productCount: request.products.length,
      status: request.status,
      createdAt: request.createdAt.toISOString(),
    });
    revalidatePath(`/stocks/${slug}`);
    revalidatePath("/", "layout");
    return {
      success: true,
      message: "Demande envoyée.",
      data: { id: request._id.toString() },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur demande."),
    } as const;
  }
}

export async function cancelSupplyRequest(slug: string, id: string) {
  try {
    const { context, annee } = await scope(slug);
    const result = await SupplyRequest.updateOne(
      {
        _id: id,
        tenantId: context.tenantId,
        shopId: context.storeId,
        anneeId: annee.id,
        agentId: context.salerId,
        status: "PENDING",
      },
      { $set: { status: "CANCELLED" } },
    );
    if (result.modifiedCount !== 1)
      return { success: false, message: "Demande non annulable." } as const;
    await publishTenantEvent(context.tenantId, "stocks", "stock.updated", {
      id,
      storeId: context.storeId,
      salerId: context.salerId,
      anneeId: annee.id,
      status: "CANCELLED",
      createdAt: new Date().toISOString(),
    });
    revalidatePath(`/stocks/${slug}`);
    return { success: true, message: "Demande annulée.", data: null } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur annulation."),
    } as const;
  }
}

export async function listCustomers(page = 1, search = "") {
  try {
    const context = await requireSubscribedSalerSession();
    const match: any = { tenantId: oid(context.tenantId) };
    if (search)
      match.$or = [
        { name: { $regex: escapeRegex(search), $options: "i" } },
        { phone: { $regex: escapeRegex(search), $options: "i" } },
        { matricule: { $regex: escapeRegex(search), $options: "i" } },
      ];
    const [items, total] = await Promise.all([
      Customer.find(match)
        .populate("promotions", "designation code reduction status")
        .sort({ createdAt: -1 })
        .skip((page - 1) * 12)
        .limit(12)
        .lean(),
      Customer.countDocuments(match),
    ]);
    const ids = items.map((i) => i._id);
    const { match: currencyFilter } = await getCurrencyScope();
    // Un total par client ET par devise : jamais de somme de devises différentes.
    const stats = await Commande.aggregate([
      {
        $match: {
          tenantId: oid(context.tenantId),
          clientId: { $in: ids },
          ...currencyFilter,
        },
      },
      {
        $group: {
          _id: { clientId: "$clientId", currency: "$currency" },
          count: { $sum: 1 },
          total: { $sum: "$totalAmount" },
          last: { $max: "$createdAt" },
        },
      },
    ]);
    return {
      success: true,
      message: "Clients charges.",
      data: {
        items: items.map((c) => {
          const own = stats.filter(
            (x) => x._id.clientId.toString() === c._id.toString(),
          );
          const last = own.reduce<Date | null>(
            (m, x) => (!m || x.last > m ? x.last : m),
            null,
          );
          return {
            id: c._id.toString(),
            name: c.name,
            phone: c.phone,
            email: c.email ?? "",
            matricule: c.matricule,
            promotions: (c.promotions as any[]) ?? [],
            orderCount: own.reduce((n, x) => n + x.count, 0),
            totals: own.map((x) => ({
              currency: x._id.currency as string,
              amount: x.total as number,
            })),
            lastOrder: last?.toISOString() ?? null,
            createdAt: c.createdAt.toISOString(),
          };
        }),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / 12)),
      },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur clients."),
    } as const;
  }
}

export async function getCustomerDetail(id: string) {
  try {
    const context = await requireSubscribedSalerSession();
    if (!Types.ObjectId.isValid(id))
      return { success: false, message: "Client invalide." } as const;
    const customer = await Customer.findOne({
      _id: id,
      tenantId: context.tenantId,
    })
      .populate("promotions", "designation code reduction status")
      .lean();
    if (!customer)
      return { success: false, message: "Client introuvable." } as const;
    const { match: currencyFilter } = await getCurrencyScope();
    const orders = await Commande.find({
      tenantId: context.tenantId,
      clientId: id,
      ...currencyFilter,
    })
      .select("reference totalAmount currency status invoice createdAt")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return {
      success: true,
      message: "Detail charge.",
      data: {
        customer: {
          id: customer._id.toString(),
          name: customer.name,
          phone: customer.phone,
          email: customer.email ?? "",
          matricule: customer.matricule,
          createdAt: customer.createdAt.toISOString(),
          promotions: (customer.promotions as any[]) ?? [],
        },
        orders: orders.map((o) => ({
          id: o._id.toString(),
          reference: o.reference,
          totalAmount: o.totalAmount,
          currency: o.currency,
          status: o.status,
          invoice: Boolean(o.invoice),
          createdAt: o.createdAt.toISOString(),
        })),
      },
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur lors du chargement du détail."),
    } as const;
  }
}

export async function updateCustomer(
  id: string,
  input: { name: string; phone: string; email?: string },
) {
  try {
    const context = await requireSubscribedSalerSession();
    const phone = normalizePhone(input.phone);
    const result = await Customer.updateOne(
      { _id: id, tenantId: context.tenantId },
      {
        $set: {
          name: input.name.trim(),
          phone,
          email: input.email?.trim().toLowerCase() || undefined,
        },
      },
    );
    if (!result.matchedCount)
      return { success: false, message: "Client introuvable." } as const;
    revalidatePath("/clients");
    return { success: true, message: "Client modifie.", data: null } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur modification."),
    } as const;
  }
}

export async function listAvailablePromotions(customerId: string) {
  try {
    const context = await requireSubscribedSalerSession();
    const customer = await Customer.findOne({
      _id: customerId,
      tenantId: context.tenantId,
    }).lean();
    if (!customer)
      return { success: false, message: "Client introuvable." } as const;
    const promotions = await Promotion.find({
      tenantId: context.tenantId,
      status: "ACTIVE",
      _id: { $nin: customer.promotions ?? [] },
    })
      .select("designation code reduction")
      .limit(30)
      .lean();
    return {
      success: true,
      message: "Promotions chargees.",
      data: promotions.map((p) => ({
        id: p._id.toString(),
        designation: p.designation,
        code: p.code,
        reduction: p.reduction,
      })),
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur promotions."),
    } as const;
  }
}

export async function setCustomerPromotion() {
  return {
    success: false,
    message:
      "L'association d'une promotion est reservee au workflow SMS du tenant.",
  } as const;
}

export async function getTenantSupplyRequests() {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    const requests = await SupplyRequest.find({
      tenantId: oid(tenantId),
      status: "PENDING",
    })
      .populate("shopId", "designation")
      .populate("products.product", "designation code")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return {
      success: true,
      message: "Notifications chargees.",
      data: requests.map((r) => ({
        id: r._id.toString(),
        reference: r.reference,
        store: (r.shopId as any)?.designation ?? "Boutique",
        productCount: r.products.length,
        createdAt: r.createdAt.toISOString(),
      })),
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur notifications."),
    } as const;
  }
}

export async function reviewSupplyRequest(
  id: string,
  decision: "APPROVED" | "REJECTED",
) {
  const db = await connectToDb();
  const mongoSession = await db.startSession();
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    if (
      !Types.ObjectId.isValid(id) ||
      !["APPROVED", "REJECTED"].includes(decision)
    )
      return { success: false, message: "Décision invalide." } as const;
    let request: any;
    await mongoSession.withTransaction(async () => {
      request = await SupplyRequest.findOne({
        _id: id,
        tenantId: oid(tenantId),
        status: "PENDING",
      }).session(mongoSession);
      if (!request) throw new Error("REQUEST_NOT_PENDING");
      if (decision === "APPROVED") {
        for (const item of request.products) {
          const result = await Stock.updateOne(
            {
              shopId: request.shopId,
              anneeId: request.anneeId,
              "stocks.product": item.product,
            },
            { $inc: { "stocks.$.qte": item.qte } },
            { session: mongoSession },
          );
          if (result.modifiedCount !== 1) throw new Error("STOCK_ITEM_MISSING");
        }
      }
      request.status = decision;
      request.reviewedBy = oid(tenantId);
      request.reviewedAt = new Date();
      await request.save({ session: mongoSession });
    });
    await publishTenantEvent(tenantId, "stocks", "stock.updated", {
      id,
      reference: request.reference,
      storeId: request.shopId.toString(),
      status: decision,
    });
    revalidatePath("/", "layout");
    return {
      success: true,
      message:
        decision === "APPROVED"
          ? "Approvisionnement valide."
          : "Demande rejetée.",
      data: null,
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur validation."),
    } as const;
  } finally {
    await mongoSession.endSession();
  }
}

export async function getTenantSaleCancellations() {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    const sales = await Commande.find({
      tenantId: oid(tenantId),
      status: { $ne: "CANCELLED" },
      "cancellation.status": "PENDING",
    })
      .populate("shopId", "designation")
      .populate("cancellation.requestedBy", "pseudo")
      .sort({ "cancellation.requestedAt": -1 })
      .limit(20)
      .lean();
    return {
      success: true,
      message: "Annulations en attente.",
      data: sales.map((c) => ({
        id: c._id.toString(),
        reference: c.reference,
        store: (c.shopId as unknown as { designation?: string } | null)?.designation ?? "Boutique",
        agent: (c.cancellation?.requestedBy as unknown as { pseudo?: string } | null)?.pseudo ?? "",
        reason: c.cancellation?.reason ?? "",
        totalAmount: c.totalAmount,
        currency: c.currency,
        createdAt: (c.cancellation?.requestedAt ?? c.createdAt).toISOString(),
      })),
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur notifications."),
    } as const;
  }
}

/** Le patron valide (vente annulée, stock rendu) ou refuse (la vente reste valable) une demande d'annulation. */
export async function reviewSaleCancellation(
  id: string,
  decision: "APPROVED" | "REJECTED",
) {
  const db = await connectToDb();
  const mongoSession = await db.startSession();
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    if (
      !Types.ObjectId.isValid(id) ||
      !["APPROVED", "REJECTED"].includes(decision)
    )
      return { success: false, message: "Décision invalide." } as const;
    // Valeurs relevées dans la transaction pour l'événement temps réel.
    let result = { reference: "", storeId: "", status: "" };
    await mongoSession.withTransaction(async () => {
      const sale = await Commande.findOne({
        _id: id,
        tenantId: oid(tenantId),
        status: { $ne: "CANCELLED" },
        "cancellation.status": "PENDING",
      }).session(mongoSession);
      if (!sale) throw new Error("Demande déjà traitée ou introuvable.");
      if (decision === "APPROVED") {
        for (const line of sale.commandes) {
          await Stock.updateOne(
            {
              shopId: sale.shopId,
              anneeId: sale.anneeId,
              "stocks.product": line.product,
            },
            { $inc: { "stocks.$.qte": line.qte } },
            { session: mongoSession },
          );
        }
        sale.status = "CANCELLED";
      }
      sale.set("cancellation.status", decision);
      sale.set("cancellation.reviewedAt", new Date());
      await sale.save({ session: mongoSession });
      result = { reference: sale.reference, storeId: sale.shopId.toString(), status: sale.status };
    });
    await publishTenantEvent(tenantId, "commandes", "commande.updated", {
      id,
      ...result,
      cancellation: decision,
    });
    revalidatePath("/", "layout");
    return {
      success: true,
      message:
        decision === "APPROVED" ? "Vente annulée, stock restitué." : "Annulation refusee.",
      data: null,
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur validation."),
    } as const;
  } finally {
    await mongoSession.endSession();
  }
}

export async function getTenantExpenses() {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    const expenses = await Depense.find({
      tenantId: oid(tenantId),
      status: "PENDING",
    })
      .populate("shopId", "designation")
      .populate("agentId", "pseudo matricule")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return {
      success: true,
      message: "Depenses en attente.",
      data: expenses.map((e) => ({
        id: e._id.toString(),
        reference: e.reference,
        store: (e.shopId as any)?.designation ?? "Boutique",
        agent: (e.agentId as any)?.pseudo ?? "",
        totalAmount: e.totalAmount,
        currency: e.currency,
        lineCount: e.depenses.length,
        createdAt: e.createdAt.toISOString(),
      })),
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur depenses tenant."),
    } as const;
  }
}

export async function reviewExpense(
  id: string,
  decision: "APPROVED" | "REJECTED",
) {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    if (
      !Types.ObjectId.isValid(id) ||
      !["APPROVED", "REJECTED"].includes(decision)
    )
      return { success: false, message: "Décision invalide." } as const;
    const result = await Depense.updateOne(
      {
        _id: id,
        tenantId: oid(tenantId),
        status: "PENDING",
      },
      { $set: { status: decision } },
    );
    if (result.modifiedCount !== 1)
      return { success: false, message: "Dépense non modifiable." } as const;
    await publishTenantEvent(tenantId, "depenses", "depense.updated", {
      id,
      status: decision,
    });
    revalidatePath("/", "layout");
    return {
      success: true,
      message:
        decision === "APPROVED" ? "Dépense approuvée." : "Dépense rejetée.",
      data: null,
    } as const;
  } catch (error: unknown) {
    return {
      success: false,
      message: failureMessage(error, "Erreur lors de la validation de la dépense."),
    } as const;
  }
}
