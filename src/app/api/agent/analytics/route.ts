import { NextRequest, NextResponse } from "next/server";
import { Types, type PipelineStage } from "mongoose";

import { verifyAgentKey } from "@/lib/agent/auth";
import { TZ } from "@/lib/events/constants";
import { chargeExpenseMatch, netLineRevenueExpr, netRatioStage, pendingOrderMatch, revenueOrderMatch } from "@/lib/business/rules";
import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Depense from "@/lib/models/Depense";
import Event from "@/lib/models/Event";
import EventRequest from "@/lib/models/EventRequest";
import Product from "@/lib/models/Product";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import SupplyRequest from "@/lib/models/SupplyRequest";
import { Saler, Tenant, User } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";

/*
 * Analyse de la plateforme pour l'agent (skill elmes-data) : LECTURE SEULE, agrégats uniquement.
 * Jamais renvoyé : mots de passe, clés API, secrets, données marketing (IP, cookies), noms ou numéros des clients finaux.
 * Les commerces (tenants) sont identifiés par leur identifiant, leur nom commercial et leur slug.
 */
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const DAY = 24 * 60 * 60 * 1000;
const VIEWS = ["overview", "tenants", "sales", "products", "stock", "expenses", "ai"] as const;
type View = (typeof VIEWS)[number];

/**
 * Ventes comptées : mêmes règles que l'application (src/lib/business/rules.ts) —
 * CONFIRMED, PAID, DELIVERED. Les ventes PENDING sont remontées à part (pendingInRange).
 */
const SOLD = revenueOrderMatch();
/** Dépenses comptées : document APPROVED (montant du document). */
const CHARGED = chargeExpenseMatch();

type Range = { from: Date; to: Date };
type Filters = Range & { tenantId: Types.ObjectId | null; limit: number };

function parseFilters(params: URLSearchParams): Filters | string {
  // Dates AAAA-MM-JJ lues à l'heure de Kinshasa (UTC+1) ; `to` inclut toute la journée.
  const day = (v: string, end: boolean) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T${end ? "23:59:59.999" : "00:00:00.000"}+01:00`) : new Date(v);
  const rawTo = params.get("to");
  const rawFrom = params.get("from");
  const to = rawTo ? day(rawTo, true) : new Date();
  const from = rawFrom ? day(rawFrom, false) : new Date(to.getTime() - 30 * DAY);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) return "Dates invalides (from, to au format AAAA-MM-JJ).";
  if (to.getTime() - from.getTime() > 400 * DAY) return "Periode maximale : 400 jours.";
  const rawTenant = params.get("tenantId");
  if (rawTenant && !Types.ObjectId.isValid(rawTenant)) return "tenantId invalide.";
  const limit = Math.min(Math.max(Number(params.get("limit")) || 50, 1), 500);
  return { from, to, tenantId: rawTenant ? new Types.ObjectId(rawTenant) : null, limit };
}

const inRange = (f: Range) => ({ createdAt: { $gte: f.from, $lte: f.to } });
const forTenant = (f: Filters) => (f.tenantId ? { tenantId: f.tenantId } : {});
const countBy = (field: string): PipelineStage[] => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }, { $sort: { count: -1 } }];
const asMap = (rows: { _id: string | null; count: number }[]) => Object.fromEntries(rows.map((r) => [r._id ?? "NONE", r.count]));

async function overview(f: Filters) {
  const [users, tenants, salers, stores, annees, products, orders, ordersInRange, pendingInRange, events, requests, newTenants] = await Promise.all([
    User.aggregate(countBy("status")),
    Tenant.aggregate(countBy("status")),
    Saler.aggregate(countBy("status")),
    Store.aggregate(countBy("status")),
    Annee.aggregate([{ $group: { _id: { plan: "$plan", status: "$status" }, count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Product.aggregate(countBy("status")),
    Commande.aggregate(countBy("status")),
    Commande.aggregate([{ $match: { ...inRange(f), ...SOLD } }, { $group: { _id: "$currency", count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } }]),
    Commande.aggregate([{ $match: { ...inRange(f), ...pendingOrderMatch() } }, { $group: { _id: "$currency", count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } }]),
    Event.aggregate(countBy("status")),
    EventRequest.aggregate(countBy("status")),
    Tenant.countDocuments(inRange(f)),
  ]);
  return {
    accounts: { users: asMap(users), tenants: asMap(tenants), salers: asMap(salers), newTenantsInRange: newTenants },
    stores: asMap(stores),
    annees: annees.map((a) => ({ plan: a._id.plan, status: a._id.status, count: a.count })),
    products: asMap(products),
    orders: { allTimeByStatus: asMap(orders), soldInRange: ordersInRange.map((o) => ({ currency: o._id, count: o.count, amount: o.amount })), pendingInRange: pendingInRange.map((o) => ({ currency: o._id, count: o.count, amount: o.amount })) },
    events: { byStatus: asMap(events), requestsByStatus: asMap(requests) },
  };
}

async function tenants(f: Filters) {
  const list = await Tenant.find(f.tenantId ? { _id: f.tenantId } : {})
    .select("designation slug status type createdAt activeAnneeId signupPromoCode storesId")
    .sort({ createdAt: -1 })
    .limit(f.limit)
    .lean();
  const ids = list.map((t) => t._id);
  const match = { tenantId: { $in: ids } };
  const [salers, products, sales, lastSale, supply, expenses, annees] = await Promise.all([
    Saler.aggregate([{ $match: match }, { $group: { _id: "$tenantId", count: { $sum: 1 } } }]),
    Product.aggregate([{ $match: match }, { $group: { _id: "$tenantId", count: { $sum: 1 } } }]),
    Commande.aggregate([
      { $match: { ...match, ...inRange(f), ...SOLD } },
      { $group: { _id: { tenantId: "$tenantId", currency: "$currency" }, count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } },
    ]),
    Commande.aggregate([{ $match: { ...match, ...SOLD } }, { $group: { _id: "$tenantId", at: { $max: "$createdAt" } } }]),
    SupplyRequest.aggregate([{ $match: { ...match, ...inRange(f) } }, { $group: { _id: "$tenantId", count: { $sum: 1 } } }]),
    Depense.aggregate([
      { $match: { ...match, ...inRange(f), ...CHARGED } },
      { $group: { _id: { tenantId: "$tenantId", currency: "$currency" }, amount: { $sum: "$totalAmount" } } },
    ]),
    Annee.find({ _id: { $in: list.map((t) => t.activeAnneeId).filter(Boolean) } }).select("plan status debut fin aiCredits").lean(),
  ]);
  const byId = <T extends { _id: unknown }>(rows: T[]) => new Map(rows.map((r) => [String(r._id), r]));
  const salersBy = byId(salers);
  const productsBy = byId(products);
  const lastBy = byId(lastSale);
  const supplyBy = byId(supply);
  const anneeBy = byId(annees);
  return list.map((t) => {
    const id = String(t._id);
    const annee = t.activeAnneeId ? anneeBy.get(String(t.activeAnneeId)) : undefined;
    return {
      id,
      designation: t.designation,
      slug: t.slug,
      status: t.status,
      type: t.type,
      createdAt: t.createdAt,
      signupPromoCode: t.signupPromoCode ?? null,
      activeAnnee: annee ? { plan: annee.plan, status: annee.status, debut: annee.debut, fin: annee.fin, aiCreditsUsed: annee.aiCredits?.used ?? 0 } : null,
      stores: t.storesId?.length ?? 0,
      salers: salersBy.get(id)?.count ?? 0,
      products: productsBy.get(id)?.count ?? 0,
      salesInRange: sales.filter((s) => String(s._id.tenantId) === id).map((s) => ({ currency: s._id.currency, count: s.count, amount: s.amount })),
      lastSaleAt: lastBy.get(id)?.at ?? null,
      supplyRequestsInRange: supplyBy.get(id)?.count ?? 0,
      expensesInRange: expenses.filter((e) => String(e._id.tenantId) === id).map((e) => ({ currency: e._id.currency, amount: e.amount })),
    };
  });
}

async function sales(f: Filters) {
  const match = { ...inRange(f), ...forTenant(f), ...SOLD };
  const [daily, byStore, byStatus, promotions] = await Promise.all([
    Commande.aggregate([
      { $match: match },
      { $group: { _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } }, currency: "$currency" }, count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } },
      { $sort: { "_id.day": 1 } },
    ]),
    Commande.aggregate([
      { $match: match },
      { $group: { _id: { shopId: "$shopId", currency: "$currency" }, count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } },
      { $lookup: { from: "stores", localField: "_id.shopId", foreignField: "_id", as: "store", pipeline: [{ $project: { designation: 1, tenantId: 1 } }] } },
      { $sort: { count: -1 } },
      { $limit: f.limit },
    ]),
    Commande.aggregate([{ $match: { ...inRange(f), ...forTenant(f) } }, ...countBy("status")]),
    Commande.aggregate([
      { $match: { ...match, promotion: { $ne: null } } },
      { $group: { _id: "$promotion.code", count: { $sum: 1 }, discount: { $sum: "$discountAmount" } } },
    ]),
  ]);
  return {
    daily: daily.map((d) => ({ day: d._id.day, currency: d._id.currency, count: d.count, amount: d.amount })),
    byStore: byStore.map((s) => ({ shopId: String(s._id.shopId), store: s.store[0]?.designation ?? null, tenantId: s.store[0] ? String(s.store[0].tenantId) : null, currency: s._id.currency, count: s.count, amount: s.amount })),
    ordersByStatusInRange: asMap(byStatus),
    promotions: promotions.map((p) => ({ code: p._id, count: p.count, discount: p.discount })),
  };
}

async function products(f: Filters) {
  const top = await Commande.aggregate([
    { $match: { ...inRange(f), ...forTenant(f), ...SOLD } },
    netRatioStage(),
    { $unwind: "$commandes" },
    // Montant net de la remise de la vente (somme des produits = CA des ventes).
    { $group: { _id: { product: "$commandes.product", currency: "$commandes.currency" }, designation: { $first: "$commandes.designation" }, tenantId: { $first: "$tenantId" }, qty: { $sum: "$commandes.qte" }, amount: { $sum: netLineRevenueExpr() }, orders: { $sum: 1 } } },
    { $sort: { qty: -1 } },
    { $limit: f.limit },
  ]);
  return top.map((p) => ({ productId: String(p._id.product), designation: p.designation, tenantId: String(p.tenantId), currency: p._id.currency, qty: p.qty, amount: p.amount, orders: p.orders }));
}

async function stock(f: Filters) {
  const match = { ...inRange(f), ...forTenant(f) };
  // Les entrées de stock n'ont pas de tenantId : filtre par les boutiques du commerce.
  const shopFilter = f.tenantId ? { shopId: { $in: (await Store.find({ tenantId: f.tenantId }).select("_id").lean()).map((s) => s._id) } } : {};
  const [entries, supplies, products] = await Promise.all([
    Stock.aggregate([
      { $match: { ...inRange(f), ...shopFilter } },
      { $unwind: { path: "$stocks", preserveNullAndEmptyArrays: true } },
      { $group: { _id: { shopId: "$shopId", status: "$status" }, entries: { $addToSet: "$_id" }, qty: { $sum: { $ifNull: ["$stocks.qte", 0] } } } },
      { $lookup: { from: "stores", localField: "_id.shopId", foreignField: "_id", as: "store", pipeline: [{ $project: { designation: 1, tenantId: 1 } }] } },
      { $limit: f.limit },
    ]),
    SupplyRequest.aggregate([{ $match: match }, ...countBy("status")]),
    Product.aggregate([{ $match: forTenant(f) }, ...countBy("status")]),
  ]);
  return {
    entriesByStore: entries.map((e) => ({ shopId: String(e._id.shopId), store: e.store[0]?.designation ?? null, tenantId: e.store[0] ? String(e.store[0].tenantId) : null, status: e._id.status, entries: e.entries.length, qty: e.qty })),
    supplyRequestsByStatus: asMap(supplies),
    productsByStatus: asMap(products),
  };
}

async function expenses(f: Filters) {
  const rows = await Depense.aggregate([
    { $match: { ...inRange(f), ...forTenant(f), ...CHARGED } },
    { $unwind: "$depenses" },
    { $group: { _id: { category: "$depenses.category", nature: "$depenses.nature", currency: "$currency" }, amount: { $sum: "$depenses.amount" }, count: { $sum: 1 } } },
    { $sort: { amount: -1 } },
  ]);
  return rows.map((r) => ({ category: r._id.category, nature: r._id.nature, currency: r._id.currency, amount: r.amount, count: r.count }));
}

/** Conseiller IA : les conversations ne sont pas enregistrées, seuls les crédits consommés le sont. */
async function ai(f: Filters) {
  const rows = await Annee.find({ "aiCredits.total": { $gt: 0 }, ...forTenant(f) })
    .select("tenantId plan status aiCredits")
    .populate<{ tenantId: { designation?: string } | null }>("tenantId", "designation")
    .limit(f.limit)
    .lean();
  return rows.map((a) => ({
    anneeId: String(a._id),
    tenant: a.tenantId?.designation ?? null,
    plan: a.plan,
    status: a.status,
    creditsTotal: a.aiCredits?.total ?? 0,
    creditsUsed: a.aiCredits?.used ?? 0,
    lastResetAt: a.aiCredits?.lastResetAt ?? null,
  }));
}

const HANDLERS: Record<View, (f: Filters) => Promise<unknown>> = { overview, tenants, sales, products, stock, expenses, ai };

/**
 * GET /api/agent/analytics?view=overview|tenants|sales|products|stock|expenses|ai
 *   &from=AAAA-MM-JJ&to=AAAA-MM-JJ (défaut : 30 derniers jours) &tenantId=… &limit=50
 */
export async function GET(request: NextRequest) {
  if (!verifyAgentKey(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  const params = request.nextUrl.searchParams;
  const view = (params.get("view") ?? "overview") as View;
  if (!VIEWS.includes(view)) return NextResponse.json({ error: `view inconnue. Valeurs : ${VIEWS.join(", ")}` }, { status: 400, headers: noStore });
  const filters = parseFilters(params);
  if (typeof filters === "string") return NextResponse.json({ error: filters }, { status: 400, headers: noStore });
  try {
    await connectToDb();
    const data = await HANDLERS[view](filters);
    return NextResponse.json({ ok: true, view, from: filters.from, to: filters.to, tenantId: filters.tenantId ? String(filters.tenantId) : null, data }, { headers: noStore });
  } catch (error) {
    console.error("[agent/analytics]", view, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Erreur de lecture." }, { status: 500, headers: noStore });
  }
}
