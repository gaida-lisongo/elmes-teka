import { Types } from "mongoose";

import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import { revenueOrderMatch } from "@/lib/business/rules";
import Customer from "@/lib/models/Customer";
import Product from "@/lib/models/Product";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import { Saler, Tenant, User } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";

/* Requêtes serveur de l'espace admin plateforme : fiche détaillée d'un tenant et liste globale des paiements. */

export interface TenantDetailStore {
  id: string;
  designation: string;
  description: string;
  reference: string;
  status: string;
  salers: number;
  createdAt: string;
}

export interface TenantDetailSaler {
  id: string;
  userId: string;
  pseudo: string;
  telephone: string;
  email: string;
  matricule: string;
  status: string;
  storeId: string | null;
  storeName: string | null;
}

export interface TenantDetailProduct {
  id: string;
  designation: string;
  categorie: string;
  code: string;
  status: string;
  prices: Array<{ amount: number; currency: string }>;
}

export interface AnneePaymentInfo {
  id: string;
  label: string;
  plan: string;
  status: string;
  providerStatus: string;
  amount: number;
  currency: string;
  baseAmount: number | null;
  discount: string | null;
  orderNumber: string | null;
  message: string;
  paidAt: string | null;
  manual: { by: string; at: string; note: string } | null;
  upgrades: Array<{ target: string; from: string | null; amount: number; status: string; orderNumber: string | null; reference: string; createdAt: string | null }>;
  isActiveAnnee: boolean;
  createdAt: string;
}

export interface TenantDetail {
  id: string;
  designation: string;
  nRef: string;
  status: string;
  email: string;
  telephone: string;
  matricule: string;
  createdAt: string;
  plan: string | null;
  activeAnnee: { id: string; label: string } | null;
  stats: {
    stores: number;
    products: number;
    salers: number;
    customers: number;
    annees: number;
    stockUnits: number;
    salesCount: number;
    revenue: Array<{ currency: string; amount: number }>;
  };
  activity: Array<{ id: string; reference: string; status: string; total: number; currency: string; date: string }>;
  stores: TenantDetailStore[];
  salers: TenantDetailSaler[];
  products: TenantDetailProduct[];
  annees: AnneePaymentInfo[];
}

const iso = (d?: Date | null) => (d ? new Date(d).toISOString() : null);

type LeanAnnee = {
  _id: Types.ObjectId;
  debut: Date;
  fin: Date;
  plan: string;
  status: string;
  createdAt: Date;
  provider?: {
    status?: string;
    amount?: number;
    currency?: string;
    baseAmount?: number | null;
    discountPercent?: number;
    discountSource?: string | null;
    promoCode?: string | null;
    orderNumber?: string | null;
    message?: string;
    paidAt?: Date | null;
    manual?: { by: string; at: Date; note: string };
  };
  upgradeHistory?: Array<{ target: string; from?: string; amount: number; status: string; orderNumber: string | null; reference: string; createdAt?: Date }>;
};

export function serializeAnnee(a: LeanAnnee, activeId: string | null): AnneePaymentInfo {
  const p = a.provider;
  return {
    id: a._id.toString(),
    label: `${a.debut.getUTCFullYear()} - ${a.fin.getUTCFullYear()}`,
    plan: a.plan,
    status: a.status,
    providerStatus: p?.status ?? "PENDING",
    amount: p?.amount ?? 0,
    currency: p?.currency ?? "USD",
    baseAmount: p?.baseAmount ?? null,
    discount: p?.discountPercent ? `${p.discountPercent} %${p.discountSource ? ` (${p.discountSource})` : ""}${p.promoCode ? ` ${p.promoCode}` : ""}` : null,
    orderNumber: p?.orderNumber ?? null,
    message: p?.message ?? "",
    paidAt: iso(p?.paidAt),
    manual: p?.manual ? { by: p.manual.by, at: iso(p.manual.at) ?? "", note: p.manual.note } : null,
    upgrades: (a.upgradeHistory ?? []).map((u) => ({
      target: u.target,
      from: u.from ?? null,
      amount: u.amount,
      status: u.status,
      orderNumber: u.orderNumber ?? null,
      reference: u.reference,
      createdAt: iso(u.createdAt),
    })),
    isActiveAnnee: activeId === a._id.toString(),
    createdAt: a.createdAt.toISOString(),
  };
}

export async function getTenantDetail(id: string): Promise<TenantDetail | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectToDb();
  const tenantId = new Types.ObjectId(id);
  const tenant = await Tenant.findById(tenantId)
    .select("designation nRef status email telephone userId activeAnneeId createdAt")
    .lean();
  if (!tenant) return null;

  const [owner, stores, salers, products, annees, customers] = await Promise.all([
    User.findById(tenant.userId).select("matricule").lean(),
    Store.find({ tenantId }).select("designation description reference status createdAt").sort({ createdAt: -1 }).lean(),
    Saler.find({ tenantId }).select("userId storeId status").lean(),
    Product.find({ tenantId }).select("designation categorie code status price").sort({ createdAt: -1 }).limit(300).lean(),
    Annee.find({ tenantId }).sort({ debut: -1 }).lean(),
    Customer.countDocuments({ tenantId }),
  ]);

  const activeId = tenant.activeAnneeId?.toString() ?? null;
  const activeAnnee = annees.find((a) => a._id.toString() === activeId) ?? null;
  const isPaid = !!activeAnnee && activeAnnee.status === "ACTIVE" && activeAnnee.provider?.status === "PAID";

  const users = salers.length
    ? await User.find({ _id: { $in: salers.map((s) => s.userId) } }).select("pseudo telephone email matricule").lean()
    : [];
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));
  const storeName = new Map(stores.map((s) => [s._id.toString(), s.designation]));
  const salerCount = new Map<string, number>();
  for (const s of salers) if (s.storeId) salerCount.set(s.storeId.toString(), (salerCount.get(s.storeId.toString()) ?? 0) + 1);

  const salesMatch = activeAnnee ? { tenantId, anneeId: activeAnnee._id, ...revenueOrderMatch() } : null;
  const [stockAgg, salesAgg, recent] = activeAnnee && salesMatch
    ? await Promise.all([
        Stock.aggregate([
          { $match: { anneeId: activeAnnee._id, shopId: { $in: stores.map((s) => s._id) }, status: { $ne: "CANCELLED" } } },
          { $unwind: "$stocks" },
          { $group: { _id: null, units: { $sum: "$stocks.qte" } } },
        ]),
        Commande.aggregate([
          { $match: salesMatch },
          { $group: { _id: "$currency", amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
        ]),
        Commande.find({ tenantId, anneeId: activeAnnee._id })
          .select("reference status totalAmount currency createdAt")
          .sort({ createdAt: -1 })
          .limit(8)
          .lean(),
      ])
    : [[], [], []];

  return {
    id,
    designation: tenant.designation,
    nRef: tenant.nRef,
    status: tenant.status,
    email: tenant.email,
    telephone: tenant.telephone,
    matricule: owner?.matricule ?? "-",
    createdAt: tenant.createdAt.toISOString(),
    plan: isPaid && activeAnnee ? activeAnnee.plan : null,
    activeAnnee: activeAnnee ? { id: activeAnnee._id.toString(), label: `${activeAnnee.debut.getUTCFullYear()} - ${activeAnnee.fin.getUTCFullYear()}` } : null,
    stats: {
      stores: stores.length,
      products: products.length,
      salers: salers.length,
      customers,
      annees: annees.length,
      stockUnits: stockAgg[0]?.units ?? 0,
      salesCount: (salesAgg as Array<{ count: number }>).reduce((n, g) => n + g.count, 0),
      revenue: (salesAgg as Array<{ _id: string; amount: number }>).map((g) => ({ currency: g._id, amount: g.amount })),
    },
    activity: (recent as Array<{ _id: Types.ObjectId; reference: string; status: string; totalAmount: number; currency: string; createdAt: Date }>).map((c) => ({
      id: c._id.toString(),
      reference: c.reference,
      status: c.status,
      total: c.totalAmount,
      currency: c.currency,
      date: c.createdAt.toISOString(),
    })),
    stores: stores.map((s) => ({
      id: s._id.toString(),
      designation: s.designation,
      description: s.description ?? "",
      reference: s.reference,
      status: s.status,
      salers: salerCount.get(s._id.toString()) ?? 0,
      createdAt: s.createdAt.toISOString(),
    })),
    salers: salers.map((s) => {
      const u = userMap.get(s.userId.toString());
      return {
        id: s._id.toString(),
        userId: s.userId.toString(),
        pseudo: u?.pseudo ?? "-",
        telephone: u?.telephone ?? "-",
        email: u?.email ?? "-",
        matricule: u?.matricule ?? "-",
        status: s.status,
        storeId: s.storeId?.toString() ?? null,
        storeName: s.storeId ? storeName.get(s.storeId.toString()) ?? null : null,
      };
    }),
    products: products.map((p) => ({
      id: p._id.toString(),
      designation: p.designation,
      categorie: p.categorie,
      code: p.code,
      status: p.status,
      prices: (p.price ?? []).map((x) => ({ amount: x.amount, currency: x.currency })),
    })),
    annees: (annees as unknown as LeanAnnee[]).map((a) => serializeAnnee(a, activeId)),
  };
}

/* ───── Liste globale des paiements d'exercices ───── */

export interface PlatformAnneeRow extends AnneePaymentInfo {
  tenantId: string;
  tenantName: string;
  tenantRef: string;
}

export const PAYMENTS_PER_PAGE = 20;

export async function getPlatformAnneePayments(
  filter: { status?: string; q?: string; page?: number }
): Promise<{ rows: PlatformAnneeRow[]; total: number; counts: Record<string, number> }> {
  await connectToDb();
  const page = Math.max(1, filter.page ?? 1);
  const q = (filter.q ?? "").trim().slice(0, 80);
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const match: Record<string, unknown> = {};
  if (["PENDING", "FAILED", "PAID"].includes(filter.status ?? "")) match["provider.status"] = filter.status;
  if (q) {
    const tenants = await Tenant.find({ $or: [{ designation: { $regex: escaped, $options: "i" } }, { nRef: { $regex: escaped, $options: "i" } }] })
      .select("_id")
      .limit(200)
      .lean();
    match.$or = [{ "provider.orderNumber": { $regex: escaped, $options: "i" } }, { tenantId: { $in: tenants.map((t) => t._id) } }];
  }

  const [annees, total, countGroups] = await Promise.all([
    Annee.find(match).sort({ updatedAt: -1 }).skip((page - 1) * PAYMENTS_PER_PAGE).limit(PAYMENTS_PER_PAGE).lean(),
    Annee.countDocuments(match),
    Annee.aggregate([{ $group: { _id: "$provider.status", n: { $sum: 1 } } }]),
  ]);

  const tenants = await Tenant.find({ _id: { $in: annees.map((a) => a.tenantId) } })
    .select("designation nRef activeAnneeId")
    .lean();
  const tMap = new Map(tenants.map((t) => [t._id.toString(), t]));

  return {
    rows: (annees as unknown as Array<LeanAnnee & { tenantId: Types.ObjectId }>).map((a) => {
      const t = tMap.get(a.tenantId.toString());
      return {
        ...serializeAnnee(a, t?.activeAnneeId?.toString() ?? null),
        tenantId: a.tenantId.toString(),
        tenantName: t?.designation ?? "-",
        tenantRef: t?.nRef ?? "",
      };
    }),
    total,
    counts: Object.fromEntries((countGroups as Array<{ _id: string; n: number }>).map((g) => [g._id, g.n])),
  };
}
