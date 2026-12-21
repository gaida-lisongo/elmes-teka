import { Types } from "mongoose";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Creance from "@/lib/models/Creance";
import Dette from "@/lib/models/Dette";
import Depense from "@/lib/models/Depense";
import Fonds from "@/lib/models/Fonds";
import Immobilisation from "@/lib/models/Immobilisation";
import Liquidite from "@/lib/models/Liquidite";
import Product from "@/lib/models/Product";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import {
  BUSINESS_TIMEZONE,
  OPEN_PAYABLE_STATUSES,
  OPEN_RECEIVABLE_STATUSES,
  VALID_CASH_STATUS,
  chargeExpenseMatch,
  netLineRevenueExpr,
  netRatioStage,
  revenueOrderMatch,
  straightLineNetValue,
} from "@/lib/business/rules";
import {
  convertAmount,
  monthKeyOf,
  previousMonthKeys,
  type AnalysisCurrency,
  type CreditInput,
  type DebtInput,
  type MonthAmount,
  type MonthCategoryAmount,
  type ProductSaleInput,
} from "./analysis";
import { DEFAULT_CREDIT_PARAMS } from "./params";

/**
 * Chargeur serveur de l'analyse de crédit. `tenantId` vient TOUJOURS de la session
 * (jamais du client). Agrège toutes les boutiques du tenant, par agrégations (pas de N+1).
 *
 * Coût d'achat unitaire : `Product.purchasePrice` ([{ amount, currency }]) ; à défaut, le dernier achat
 * approuvé de ce produit (ligne de dépense PURCHASE avec article et quantité : montant / quantité).
 * Achats de marchandises : lignes de dépense dont la catégorie est dans PURCHASE_CATEGORIES (exclues
 * des charges). Sans coût connu, le moteur signale « coût d'achat non disponible » au lieu d'inventer une valeur.
 */
export const PURCHASE_CATEGORIES = ["PURCHASE", "ACHAT", "ACHATS", "MARCHANDISES"];

export interface LoadCreditOptions {
  currency?: AnalysisCurrency;
  /** CDF pour 1 USD. */
  usdCdfRate: number;
  referenceDate?: Date;
  household?: CreditInput["household"];
  declaredGuarantees?: CreditInput["declaredGuarantees"];
  loan?: CreditInput["loan"];
  declaredCmvRate?: number | null;
}

const oid = (id: string) => new Types.ObjectId(id);
type Row = Record<string, unknown>;

function monthStartUtc(key: string): Date {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1) - 60 * 60 * 1000); // minuit de Kinshasa
}

export async function loadCreditInput(tenantId: string, options: LoadCreditOptions): Promise<CreditInput> {
  if (!Types.ObjectId.isValid(tenantId)) throw new Error("Tenant invalide.");
  if (!(options.usdCdfRate > 0)) throw new Error("Taux USD/CDF requis.");
  await connectToDb();
  const tid = oid(tenantId);
  const currency = options.currency ?? "USD";
  const rate = options.usdCdfRate;
  const ref = options.referenceDate ?? new Date();
  const conv = (amount: number, from: string) => convertAmount(amount, from, currency, rate);

  const keys = previousMonthKeys(ref, DEFAULT_CREDIT_PARAMS.historyWindowMonths);
  const from = monthStartUtc(keys[0]);
  const to = monthStartUtc(monthKeyOf(ref)); // début du mois en cours : borne exclue
  const dateFmt = { format: "%Y-%m", date: "$createdAt", timezone: BUSINESS_TIMEZONE };

  const stores = await Store.find({ tenantId: tid }).select("_id").lean();
  const storeIds = stores.map((s) => s._id);
  const latestAnnee = await Annee.findOne({ tenantId: tid, debut: { $lte: ref } }).sort({ debut: -1 }).select("_id").lean();

  const [revByMonth, revByProduct, expenses, withdrawals, cashRows, receivableRows, debtRows, assets, stockRows, lastPurchases] = await Promise.all([
    Commande.aggregate([
      { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: from, $lt: ref } } },
      { $group: { _id: { month: { $dateToString: dateFmt }, currency: "$currency" }, amount: { $sum: "$totalAmount" } } },
    ]) as Promise<Row[]>,
    Commande.aggregate([
      { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: from, $lt: to } } },
      netRatioStage(),
      { $unwind: "$commandes" },
      { $group: {
        _id: { product: "$commandes.product", currency: "$currency" },
        revenue: { $sum: netLineRevenueExpr() }, qte: { $sum: "$commandes.qte" }, designation: { $last: "$commandes.designation" },
      } },
    ]) as Promise<Row[]>,
    Depense.aggregate([
      { $match: { tenantId: tid, ...chargeExpenseMatch(), createdAt: { $gte: from, $lt: to } } },
      { $unwind: "$depenses" },
      { $group: { _id: { month: { $dateToString: dateFmt }, currency: "$currency", category: "$depenses.category" }, amount: { $sum: "$depenses.amount" } } },
    ]) as Promise<Row[]>,
    Fonds.aggregate([
      { $match: { tenantId: tid, status: VALID_CASH_STATUS, type: "RETRAIT", dateOperation: { $gte: from, $lt: to } } },
      { $group: { _id: { month: { $dateToString: { format: "%Y-%m", date: "$dateOperation", timezone: BUSINESS_TIMEZONE } }, currency: "$currency" }, amount: { $sum: "$montant" } } },
    ]) as Promise<Row[]>,
    Liquidite.aggregate([
      { $match: { tenantId: tid, status: VALID_CASH_STATUS, dateOperation: { $lte: ref } } },
      { $group: { _id: "$currency", amount: { $sum: { $cond: [{ $eq: ["$type", "SORTIE"] }, { $multiply: ["$montant", -1] }, "$montant"] } } } },
    ]) as Promise<Row[]>,
    Creance.aggregate([
      { $match: { tenantId: tid, status: { $in: OPEN_RECEIVABLE_STATUSES } } },
      { $group: { _id: "$currency", amount: { $sum: "$montant" } } },
    ]) as Promise<Row[]>,
    Dette.find({ tenantId: tid, status: { $in: OPEN_PAYABLE_STATUSES as Array<"EN_COURS"> } }).select("fournisseurNom designation montant currency dateEcheance").lean(),
    Immobilisation.find({ tenantId: tid }).select("designation categorie valeurAchat currency dureeVieAns dateAcquisition status").lean(),
    latestAnnee && storeIds.length
      ? (Stock.aggregate([
          { $match: { shopId: { $in: storeIds }, anneeId: latestAnnee._id, status: "ACTIVE" } },
          { $unwind: "$stocks" },
          { $group: { _id: "$stocks.product", qte: { $sum: "$stocks.qte" } } },
        ]) as Promise<Row[]>)
      : Promise.resolve([] as Row[]),
    /* Dernier achat approuvé par article et par devise (repli du coût unitaire). */
    Depense.aggregate([
      { $match: { tenantId: tid, ...chargeExpenseMatch() } },
      { $sort: { createdAt: -1 } },
      { $unwind: "$depenses" },
      { $match: { "depenses.category": "PURCHASE", "depenses.product": { $exists: true, $ne: null }, "depenses.qte": { $gt: 0 } } },
      { $group: { _id: { product: "$depenses.product", currency: "$currency" }, amount: { $first: "$depenses.amount" }, qte: { $first: "$depenses.qte" } } },
    ]) as Promise<Row[]>,
  ]);

  /* Produits : un seul find pour le stock et les ventes. */
  const productIds = new Set<string>();
  for (const r of revByProduct) if ((r._id as Row).product) productIds.add(String((r._id as Row).product));
  for (const r of stockRows) productIds.add(String(r._id));
  for (const r of lastPurchases) productIds.add(String((r._id as Row).product));
  const products = productIds.size
    ? await Product.find({ tenantId: tid, _id: { $in: [...productIds].map(oid) } }).select("designation price purchasePrice").lean()
    : [];
  const priceOf = (list: unknown): number | null => {
    const arr = Array.isArray(list) ? (list as Array<{ amount: number; currency: string }>) : [];
    const exact = arr.find((p) => p.currency === currency);
    const any = exact ?? arr[0];
    return any && any.amount > 0 ? conv(any.amount, any.currency) : null;
  };
  /* Coût du dernier achat approuvé : montant / quantité, dans la monnaie d'analyse (le plus récent des devises). */
  const lastCost = new Map<string, number>();
  for (const r of lastPurchases) {
    const id = r._id as Row;
    const qte = Number(r.qte);
    if (qte > 0 && Number(r.amount) > 0) lastCost.set(String(id.product), conv(Number(r.amount), String(id.currency)) / qte);
  }
  const productById = new Map(products.map((p) => [String(p._id), {
    designation: p.designation,
    price: priceOf(p.price),
    cost: priceOf((p as unknown as Row).purchasePrice) ?? lastCost.get(String(p._id)) ?? null,
  }]));

  /* Séries mensuelles dans la monnaie d'analyse. */
  const addMonth = (acc: Map<string, number>, key: string, v: number) => acc.set(key, (acc.get(key) ?? 0) + v);
  const revenue = new Map<string, number>();
  for (const r of revByMonth) { const id = r._id as Row; addMonth(revenue, String(id.month), conv(Number(r.amount), String(id.currency))); }
  const monthlyRevenue: MonthAmount[] = [...revenue].map(([month, amount]) => ({ month, amount }));

  const charges = new Map<string, MonthCategoryAmount>();
  const purchases = new Map<string, number>();
  let purchasesSeen = false;
  for (const r of expenses) {
    const id = r._id as Row;
    const category = String(id.category ?? "OTHER");
    const amount = conv(Number(r.amount), String(id.currency));
    if (PURCHASE_CATEGORIES.includes(category.toUpperCase())) { purchasesSeen = true; addMonth(purchases, String(id.month), amount); continue; }
    const k = `${id.month}|${category}`;
    const prev = charges.get(k);
    charges.set(k, { month: String(id.month), category, amount: (prev?.amount ?? 0) + amount });
  }

  const wd = new Map<string, number>();
  for (const r of withdrawals) { const id = r._id as Row; addMonth(wd, String(id.month), conv(Number(r.amount), String(id.currency))); }

  /* Ventes par produit (coût unitaire si disponible). */
  const productSales: ProductSaleInput[] = [];
  const salesAcc = new Map<string, { revenue: number; qte: number; designation: string }>();
  for (const r of revByProduct) {
    const id = r._id as Row;
    if (!id.product) continue;
    const key = String(id.product);
    const acc = salesAcc.get(key) ?? { revenue: 0, qte: 0, designation: String(r.designation ?? "") };
    acc.revenue += conv(Number(r.revenue), String(id.currency));
    acc.qte += Number(r.qte) || 0;
    salesAcc.set(key, acc);
  }
  for (const [productId, a] of salesAcc) {
    const p = productById.get(productId);
    const realized = a.qte > 0 ? a.revenue / a.qte : 0;
    productSales.push({
      productId, designation: p?.designation ?? a.designation, revenue: a.revenue,
      unitPrice: realized > 0 ? realized : p?.price ?? 0, unitCost: p?.cost ?? null,
    });
  }

  /* Bilan. */
  const sumCurrency = (rows: Row[]) => rows.reduce((acc, r) => acc + conv(Number(r.amount), String(r._id)), 0);
  const debts: DebtInput[] = debtRows.map((d) => ({
    label: d.designation || d.fournisseurNom, amount: conv(d.montant, d.currency), dueDate: d.dateEcheance ? new Date(d.dateEcheance).toISOString() : null,
  }));
  const fixedAssets = assets.map((a) => {
    const net = straightLineNetValue({
      valeurAchat: a.valeurAchat, dureeVieAns: a.dureeVieAns, dateAcquisition: a.dateAcquisition, status: a.status, currency: a.currency, now: ref,
    });
    return { designation: a.designation, category: a.categorie, purchaseValue: conv(a.valeurAchat, a.currency), netValue: conv(net, a.currency) };
  });
  const stock = stockRows.map((r) => {
    const p = productById.get(String(r._id));
    return { productId: String(r._id), designation: p?.designation ?? "Article", qte: Number(r.qte) || 0, unitCost: p?.cost ?? null, unitPrice: p?.price ?? 0 };
  });

  return {
    referenceDate: ref.toISOString(), currency, usdCdfRate: rate,
    monthlyRevenue, productSales,
    monthlyPurchases: purchasesSeen ? [...purchases].map(([month, amount]) => ({ month, amount })) : null,
    declaredCmvRate: options.declaredCmvRate ?? null,
    monthlyCharges: [...charges.values()],
    monthlyWithdrawals: [...wd].map(([month, amount]) => ({ month, amount })),
    household: options.household ?? null,
    balance: { cash: sumCurrency(cashRows), receivables: sumCurrency(receivableRows), stock, fixedAssets, debts },
    declaredGuarantees: options.declaredGuarantees ?? null,
    loan: options.loan ?? null,
  };
}
