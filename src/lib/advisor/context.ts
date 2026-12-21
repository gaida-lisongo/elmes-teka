import { Types } from "mongoose";
import FinancingShare from "@/lib/models/FinancingShare";
import Partner from "@/lib/models/Partner";

import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Creance from "@/lib/models/Creance";
import Customer from "@/lib/models/Customer";
import Depense from "@/lib/models/Depense";
import Dette from "@/lib/models/Dette";
import Fonds from "@/lib/models/Fonds";
import Immobilisation from "@/lib/models/Immobilisation";
import Liquidite from "@/lib/models/Liquidite";
import Product from "@/lib/models/Product";
import Promotion from "@/lib/models/Promotion";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import { Saler, Tenant, User } from "@/lib/models/User";
import {
  BUSINESS_TIMEZONE,
  OPEN_PAYABLE_STATUSES,
  OPEN_RECEIVABLE_STATUSES,
  VALID_CASH_STATUS,
  chargeExpenseMatch,
  netLineRevenueExpr,
  netRatioStage,
  pendingExpenseMatch,
  pendingOrderMatch,
  revenueOrderMatch,
  roundMoney,
  signedCashAmount,
  straightLineNetValue,
} from "@/lib/business/rules";
import { monthKeyOf, previousMonthKeys } from "@/lib/credit/analysis";
import { DEFAULT_USD_CDF_RATE, buildTenantDossier } from "@/lib/credit/dossier";
import { computeRFM } from "@/lib/mining/customer-rfm";
import { readPromotionRecommendations } from "./promotions-bridge";
import type { AdvisorContext, AdvisorSections, ByCur, Cur } from "./format";
import type { AdvisorSectionId } from "./roles";

/*
 * Constructeur du contexte du Conseiller. Serveur seulement.
 * `tenantId` vient TOUJOURS de la session (jamais du client) et filtre chaque requête.
 * Agrégations compactes ; aucun téléphone, e-mail ni identifiant interne dans le résultat.
 * Les recettes et charges suivent src/lib/business/rules.ts, un total par devise, heure de Kinshasa.
 */

type Row = Record<string, unknown>;
type MonthRow = NonNullable<AdvisorSections["ventes"]>["months"][number];
const DAY = 86_400_000;
const CURRENCIES: Cur[] = ["USD", "CDF"];
const isCur = (c: unknown): c is Cur => c === "USD" || c === "CDF";
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const idStr = (v: unknown) => (v == null ? "" : String(v));

function monthStartUtc(key: string): Date {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1) - 60 * 60 * 1000); // minuit de Kinshasa
}

const CATEGORY_LABELS: Record<string, string> = {
  RENT: "Loyer", SALARY: "Salaires", UTILITIES: "Services (eau, électricité, internet)", TRANSPORT: "Transport",
  TAX: "Taxes", PURCHASE: "Achats de marchandises (approvisionnement)", OTHER: "Autres",
};

export async function buildAdvisorContext(tenantId: string): Promise<AdvisorContext> {
  if (!Types.ObjectId.isValid(tenantId)) throw new Error("Tenant invalide.");
  await connectToDb();
  const tid = new Types.ObjectId(tenantId);
  const now = new Date();
  const since90 = new Date(now.getTime() - 90 * DAY);
  const since30 = new Date(now.getTime() - 30 * DAY);
  const monthKeys = [...previousMonthKeys(now, 5), monthKeyOf(now)];
  const from6 = monthStartUtc(monthKeys[0]);
  const from3 = monthStartUtc(monthKeys[3]);
  const dateFmt = { format: "%Y-%m", date: "$createdAt", timezone: BUSINESS_TIMEZONE };

  const [tenant, stores, latestAnnee, currentAnnee] = await Promise.all([
    Tenant.findById(tid).select("designation").lean(),
    Store.find({ tenantId: tid }).select("designation").lean(),
    Annee.findOne({ tenantId: tid, debut: { $lte: now } }).sort({ debut: -1 }).select("_id").lean(),
    Annee.findOne({ tenantId: tid, status: "ACTIVE", debut: { $lte: now }, fin: { $gt: now } }).sort({ debut: -1 }).select("plan").lean(),
  ]);
  const storeName = new Map(stores.map((s) => [String(s._id), s.designation as string]));
  const storeIds = stores.map((s) => s._id);

  const unavailable: AdvisorSectionId[] = [];
  const sections: AdvisorSections = {};
  /** Une section qui échoue n'empêche pas les autres : le conseiller le sait et le dit. */
  const run = async (id: AdvisorSectionId, fn: () => Promise<void>) => {
    try { await fn(); } catch { unavailable.push(id); }
  };

  /* Articles vendus sur 90 jours : lus d'abord, ils servent au repérage du sur-stock. */
  let soldProducts = new Set<string>();
  await run("articles", async () => {
    const rows = (await Commande.aggregate([
      { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: since90 } } },
      netRatioStage(),
      { $unwind: "$commandes" },
      { $group: { _id: { product: "$commandes.product", currency: "$currency" }, revenue: { $sum: netLineRevenueExpr() }, qty: { $sum: "$commandes.qte" }, name: { $last: "$commandes.designation" } } },
      { $sort: { revenue: -1 } },
    ])) as Row[];
    soldProducts = new Set(rows.map((r) => idStr((r._id as Row).product)));
    sections.articles = {
      top: rows.filter((r) => isCur((r._id as Row).currency)).slice(0, 15).map((r) => {
        const cur = String((r._id as Row).currency);
        return { name: String(r.name ?? "Article"), currency: cur, revenue: roundMoney(num(r.revenue), cur), qty: num(r.qty) };
      }),
      noSale: [],
    };
  });

  await Promise.all([
    run("ventes", async () => {
      const [byMonth, pending] = await Promise.all([
        Commande.aggregate([
          { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: from6, $lt: now } } },
          { $group: { _id: { month: { $dateToString: dateFmt }, currency: "$currency" }, revenue: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
        ]) as Promise<Row[]>,
        Commande.aggregate([
          { $match: { tenantId: tid, ...pendingOrderMatch() } },
          { $group: { _id: "$currency", amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
        ]) as Promise<Row[]>,
      ]);
      sections.ventes = {
        months: monthKeys.map((month) => {
          const row: MonthRow = { month };
          for (const r of byMonth) {
            const k = r._id as Row;
            if (k.month === month && isCur(k.currency)) row[k.currency] = { revenue: roundMoney(num(r.revenue), k.currency), count: num(r.count) };
          }
          return row;
        }),
        pending: pending.filter((r) => isCur(r._id)).map((r) => ({ currency: String(r._id), amount: roundMoney(num(r.amount), String(r._id)), count: num(r.count) })),
      };
    }),

    run("boutiques", async () => {
      const rows = (await Commande.aggregate([
        { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: since90 } } },
        { $group: { _id: { shop: "$shopId", currency: "$currency" }, revenue: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
        { $sort: { revenue: -1 } },
      ])) as Row[];
      sections.boutiques = rows.filter((r) => isCur((r._id as Row).currency)).map((r) => {
        const k = r._id as Row;
        const cur = String(k.currency);
        return {
          name: storeName.get(idStr(k.shop)) ?? "Boutique", currency: cur, revenue: roundMoney(num(r.revenue), cur), count: num(r.count),
          averageBasket: roundMoney(num(r.count) ? num(r.revenue) / num(r.count) : 0, cur),
        };
      });
    }),

    run("vendeurs", async () => {
      const rows = (await Commande.aggregate([
        { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: since90 } } },
        { $group: { _id: { agent: "$agentId", currency: "$currency" }, revenue: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
        { $sort: { revenue: -1 } },
        { $limit: 30 },
      ])) as Row[];
      const salers = await Saler.find({ tenantId: tid, _id: { $in: rows.map((r) => (r._id as Row).agent) } }).select("userId").lean();
      const users = await User.find({ _id: { $in: salers.map((s) => s.userId) } }).select("pseudo").lean();
      const pseudo = new Map(users.map((u) => [String(u._id), u.pseudo as string]));
      const salerName = new Map(salers.map((s) => [String(s._id), pseudo.get(String(s.userId)) ?? "Vendeur"]));
      sections.vendeurs = rows.filter((r) => isCur((r._id as Row).currency)).map((r) => {
        const k = r._id as Row;
        const cur = String(k.currency);
        return { name: salerName.get(idStr(k.agent)) ?? "Vendeur", currency: cur, revenue: roundMoney(num(r.revenue), cur), count: num(r.count) };
      });
    }),

    run("stock", async () => {
      if (!latestAnnee || !storeIds.length) { sections.stock = { products: 0, outOfStock: [], belowThreshold: [], overstock: [] }; return; }
      const [stockRows, products] = await Promise.all([
        Stock.aggregate([
          { $match: { shopId: { $in: storeIds }, anneeId: latestAnnee._id, status: "ACTIVE" } },
          { $unwind: "$stocks" },
          { $group: { _id: "$stocks.product", qte: { $sum: "$stocks.qte" } } },
        ]) as Promise<Row[]>,
        Product.find({ tenantId: tid, status: "ACTIVE" }).select("designation seuilCritique").lean(),
      ]);
      const qty = new Map(stockRows.map((r) => [idStr(r._id), num(r.qte)]));
      const outOfStock: Array<{ name: string }> = [];
      const belowThreshold: Array<{ name: string; qty: number; threshold: number }> = [];
      const noSale: Array<{ name: string; qty: number }> = [];
      for (const p of products) {
        const id = String(p._id);
        if (!qty.has(id)) continue;
        const q = qty.get(id)!;
        const threshold = num(p.seuilCritique);
        if (q <= 0) outOfStock.push({ name: p.designation });
        else if (threshold > 0 && q <= threshold) belowThreshold.push({ name: p.designation, qty: q, threshold });
        else if (!soldProducts.has(id)) noSale.push({ name: p.designation, qty: q });
      }
      noSale.sort((a, b) => b.qty - a.qty);
      sections.stock = { products: qty.size, outOfStock, belowThreshold, overstock: noSale.slice(0, 10) };
      if (sections.articles) sections.articles.noSale = noSale.slice(0, 10);
    }),

    run("clients", async () => {
      const [total, newLast30] = await Promise.all([
        Customer.countDocuments({ tenantId: tid }),
        Customer.countDocuments({ tenantId: tid, createdAt: { $gte: since30 } }),
      ]);
      type C = NonNullable<AdvisorSections["clients"]>;
      const segments: C["segments"] = [];
      const atRisk: C["atRisk"] = [];
      const top: C["top"] = [];
      if (latestAnnee) {
        for (const cur of CURRENCIES) {
          const rfm = await computeRFM(tenantId, String(latestAnnee._id), cur);
          const agg = new Map<string, { count: number; revenue: number }>();
          for (const e of rfm) {
            const a = agg.get(e.segment) ?? { count: 0, revenue: 0 };
            a.count += 1; a.revenue += e.totalRevenue;
            agg.set(e.segment, a);
          }
          for (const [segment, a] of agg) segments.push({ currency: cur, segment, count: a.count, revenue: roundMoney(a.revenue, cur) });
          const byRevenue = [...rfm].sort((x, y) => y.totalRevenue - x.totalRevenue);
          for (const e of byRevenue.filter((x) => x.segment === "À risque").slice(0, 5)) {
            atRisk.push({ name: e.name, currency: cur, revenue: e.totalRevenue, orders: e.orderCount, daysSinceLast: Math.floor((now.getTime() - new Date(e.lastOrderDate).getTime()) / DAY) });
          }
          for (const e of byRevenue.slice(0, 4)) top.push({ name: e.name, currency: cur, revenue: e.totalRevenue, orders: e.orderCount, segment: e.segment });
        }
      }
      sections.clients = { total, newLast30, segments, atRisk, top };
    }),

    run("tresorerie", async () => {
      const [cash, funds, rec, pay, assets] = await Promise.all([
        Liquidite.aggregate([
          { $match: { tenantId: tid, status: VALID_CASH_STATUS, dateOperation: { $lte: now } } },
          { $group: { _id: { currency: "$currency", type: "$type" }, amount: { $sum: "$montant" } } },
        ]) as Promise<Row[]>,
        Fonds.aggregate([
          { $match: { tenantId: tid, status: VALID_CASH_STATUS } },
          { $group: { _id: { currency: "$currency", type: "$type" }, amount: { $sum: "$montant" } } },
        ]) as Promise<Row[]>,
        Creance.aggregate([
          { $match: { tenantId: tid, status: { $in: [...OPEN_RECEIVABLE_STATUSES, "CONTENTIEUX"] } } },
          { $group: { _id: "$currency",
            open: { $sum: { $cond: [{ $in: ["$status", OPEN_RECEIVABLE_STATUSES] }, "$montant", 0] } },
            overdue: { $sum: { $cond: [{ $and: [{ $in: ["$status", OPEN_RECEIVABLE_STATUSES] }, { $lt: ["$dateEcheance", now] }] }, "$montant", 0] } },
            other: { $sum: { $cond: [{ $eq: ["$status", "CONTENTIEUX"] }, "$montant", 0] } } } },
        ]) as Promise<Row[]>,
        Dette.aggregate([
          { $match: { tenantId: tid, status: { $in: [...OPEN_PAYABLE_STATUSES, "LITIGIEUSE"] } } },
          { $group: { _id: "$currency",
            open: { $sum: { $cond: [{ $in: ["$status", OPEN_PAYABLE_STATUSES] }, "$montant", 0] } },
            overdue: { $sum: { $cond: [{ $and: [{ $in: ["$status", OPEN_PAYABLE_STATUSES] }, { $lt: ["$dateEcheance", now] }] }, "$montant", 0] } },
            other: { $sum: { $cond: [{ $eq: ["$status", "LITIGIEUSE"] }, "$montant", 0] } } } },
        ]) as Promise<Row[]>,
        Immobilisation.find({ tenantId: tid }).select("valeurAchat currency dureeVieAns dateAcquisition status").lean(),
      ]);
      const signed = (rows: Row[]): ByCur => {
        const out: ByCur = {};
        for (const r of rows) {
          const k = r._id as Row;
          if (isCur(k.currency)) out[k.currency] = (out[k.currency] ?? 0) + signedCashAmount(k.type, num(r.amount));
        }
        for (const c of CURRENCIES) if (out[c] !== undefined) out[c] = roundMoney(out[c]!, c);
        return out;
      };
      const fixedAssets: ByCur = {};
      for (const a of assets) {
        if (!isCur(a.currency)) continue;
        fixedAssets[a.currency] = (fixedAssets[a.currency] ?? 0) + straightLineNetValue({
          valeurAchat: num(a.valeurAchat), dureeVieAns: num(a.dureeVieAns), dateAcquisition: a.dateAcquisition, status: a.status, currency: a.currency, now,
        });
      }
      const money = (r: Row, key: string) => roundMoney(num(r[key]), String(r._id));
      sections.tresorerie = {
        liquidity: signed(cash),
        funds: signed(funds),
        receivables: rec.filter((r) => isCur(r._id)).map((r) => ({ currency: String(r._id), open: money(r, "open"), overdue: money(r, "overdue"), litigation: money(r, "other") })),
        payables: pay.filter((r) => isCur(r._id)).map((r) => ({ currency: String(r._id), open: money(r, "open"), overdue: money(r, "overdue"), disputed: money(r, "other") })),
        fixedAssets,
      };
    }),

    run("depenses", async () => {
      const [rows, pendingCount] = await Promise.all([
        Depense.aggregate([
          { $match: { tenantId: tid, ...chargeExpenseMatch(), createdAt: { $gte: from3, $lt: now } } },
          { $unwind: "$depenses" },
          { $group: { _id: { currency: "$currency", category: "$depenses.category" }, amount: { $sum: "$depenses.amount" },
            fixed: { $sum: { $cond: [{ $eq: ["$depenses.nature", "FIXED"] }, "$depenses.amount", 0] } } } },
          { $sort: { amount: -1 } },
        ]) as Promise<Row[]>,
        Depense.countDocuments({ tenantId: tid, ...pendingExpenseMatch() }),
      ]);
      sections.depenses = {
        byCategory: rows.filter((r) => isCur((r._id as Row).currency)).map((r) => {
          const k = r._id as Row;
          const cur = String(k.currency);
          return { currency: cur, category: CATEGORY_LABELS[String(k.category ?? "OTHER")] ?? "Autres", amount: roundMoney(num(r.amount), cur), fixed: roundMoney(num(r.fixed), cur) };
        }),
        pendingCount,
      };
    }),

    run("promotions", async () => {
      const [promos, usage] = await Promise.all([
        Promotion.find({ tenantId: tid, status: "ACTIVE" }).select("designation code reduction credits smsStats").lean(),
        Commande.aggregate([
          { $match: { tenantId: tid, ...revenueOrderMatch(), createdAt: { $gte: since90 }, "promotion.promotionId": { $exists: true } } },
          { $group: { _id: "$promotion.promotionId", count: { $sum: 1 } } },
        ]) as Promise<Row[]>,
      ]);
      const used = new Map(usage.map((u) => [idStr(u._id), num(u.count)]));
      sections.promotions = promos.map((p) => ({
        name: p.designation, code: p.code, reduction: num(p.reduction), usedOrders90: used.get(String(p._id)) ?? 0,
        smsSent: num(p.smsStats?.sent), credits: num(p.credits),
      }));
    }),

    run("financement", async () => {
      try {
        const { dossier: d } = await buildTenantDossier(tenantId, { currency: "USD", usdCdfRate: DEFAULT_USD_CDF_RATE });
        sections.financement = {
          currency: "USD",
          status: d.summary.status, headline: d.summary.headline, recommendedAmount: d.summary.recommendedAmount,
          limitingConstraint: d.summary.limitingConstraint, retainedRevenue: d.summary.retainedRevenue, capacity: d.summary.capacity,
          installment: d.summary.installment, guaranteeCoverage: d.summary.guaranteeCoverage, guaranteesTotal: d.summary.guaranteesTotal,
          ratios: d.ratios.map((r) => ({ key: r.key, label: r.label, value: r.value, unit: r.unit, verdict: r.verdict })),
          signals: d.signals.map((s) => s.message),
          missing: d.dataQuality.missing.map((m) => ({ field: m.field, impact: m.impact })),
          reason: d.recommendation.reason,
        };
      } catch {
        sections.financement = null; // pack insuffisant ou données absentes : le texte le dit
      }
    }),

    run("recoPromotions", async () => {
      sections.recoPromotions = await readPromotionRecommendations(tenantId);
    }),

    run("partenariats", async () => {
      sections.partenariats = await readPartnerships(tid);
    }),
  ]);

  return {
    date: new Intl.DateTimeFormat("fr-FR", { timeZone: BUSINESS_TIMEZONE, day: "2-digit", month: "2-digit", year: "numeric" }).format(now),
    company: tenant?.designation || "Mon entreprise",
    plan: String(currentAnnee?.plan ?? "PREMIUM"),
    sections,
    unavailable,
  };
}

/** Demandes de partage du dossier avec un partenaire (module Partenaire, `FinancingShare`). */
async function readPartnerships(tid: Types.ObjectId): Promise<NonNullable<AdvisorSections["partenariats"]>> {
  const docs = await FinancingShare.find({ tenantId: tid })
    .sort({ createdAt: -1 })
    .limit(8)
    .select("partnerId status durationMonths createdAt")
    .lean();
  const partners = await Partner.find({ _id: { $in: docs.map((d) => d.partnerId) } })
    .select("institutionName")
    .lean();
  const pname = new Map(partners.map((p) => [String(p._id), String(p.institutionName ?? "Institution")]));
  return docs.map((d) => ({
    partner: pname.get(String(d.partnerId)) ?? "Institution",
    status: String(d.status ?? "—"),
    amount: null,
    currency: null,
    date: d.createdAt instanceof Date ? d.createdAt.toISOString().slice(0, 10) : "—",
  }));
}
