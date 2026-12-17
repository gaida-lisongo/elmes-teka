import { cache } from "react";
import { cached, publicCacheKey, withBuildFallback } from "@/lib/cache/redis";
import Annee from "@/lib/models/Annee";
import Event from "@/lib/models/Event";
import PlatformPromo from "@/lib/models/PlatformPromo";
import Promotion from "@/lib/models/Promotion";
import Store from "@/lib/models/Store";
import { Tenant, User } from "@/lib/models/User";
import { countPaidReferrals } from "@/lib/payments/pricing";
import connectToDb from "@/lib/utils/db";

/* Données de supervision pour l'administrateur de la plateforme (toutes entreprises). */

export interface PlatformPaymentRow {
  id: string;
  kind: "ABONNEMENT" | "RECHARGE_SMS";
  tenant: string;
  label: string;
  amount: number;
  currency: string;
  status: string;
  discount: string | null;
  orderNumber: string | null;
  date: string;
}

export interface PlatformOverview {
  tenants: { total: number; last30Days: number; referred: number };
  stores: number;
  exercises: { pending: number; active: number; completed: number };
  revenue: Array<{ currency: string; amount: number; count: number }>;
  payments: PlatformPaymentRow[];
  topReferrers: Array<{ tenant: string; code: string | null; total: number; paid: number }>;
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  await connectToDb();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [tenantsTotal, tenantsRecent, tenantsReferred, stores, exerciseGroups, revenue, annees, recharges, referrerGroups] =
    await Promise.all([
      Tenant.countDocuments(),
      Tenant.countDocuments({ createdAt: { $gte: since } }),
      Tenant.countDocuments({ referredBy: { $ne: null } }),
      Store.countDocuments(),
      Annee.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Annee.aggregate([
        { $match: { "provider.status": "PAID", "provider.amount": { $gt: 0 } } },
        { $group: { _id: "$provider.currency", amount: { $sum: "$provider.amount" }, count: { $sum: 1 } } },
      ]),
      Annee.find({ "provider.orderNumber": { $ne: null } })
        .select("tenantId debut fin provider updatedAt")
        .sort({ updatedAt: -1 })
        .limit(30)
        .populate("tenantId", "designation")
        .lean(),
      Promotion.aggregate([
        { $unwind: "$recharges" },
        { $sort: { "recharges.createdAt": -1 } },
        { $limit: 20 },
        { $lookup: { from: "tenants", localField: "tenantId", foreignField: "_id", as: "tenant" } },
        { $project: { code: 1, recharges: 1, tenant: { $arrayElemAt: ["$tenant.designation", 0] } } },
      ]),
      Tenant.aggregate([
        { $match: { referredBy: { $ne: null } } },
        { $group: { _id: "$referredBy", total: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 10 },
        { $lookup: { from: "tenants", localField: "_id", foreignField: "_id", as: "parrain" } },
        { $project: { total: 1, designation: { $arrayElemAt: ["$parrain.designation", 0] }, code: { $arrayElemAt: ["$parrain.referralCode", 0] } } },
      ]),
    ]);

  const byStatus = Object.fromEntries(exerciseGroups.map((g: { _id: string; count: number }) => [g._id, g.count]));

  const payments: PlatformPaymentRow[] = [
    ...annees.map((a) => ({
      id: a._id.toString(),
      kind: "ABONNEMENT" as const,
      tenant: (a.tenantId as unknown as { designation?: string })?.designation ?? "-",
      label: `Exercice ${a.debut.getFullYear()}`,
      amount: a.provider?.amount ?? 0,
      currency: a.provider?.currency ?? "USD",
      status: a.provider?.status ?? "PENDING",
      discount: a.provider?.discountPercent ? `-${a.provider.discountPercent} % (${a.provider.promoCode ?? a.provider.discountSource})` : null,
      orderNumber: a.provider?.orderNumber ?? null,
      date: (a.updatedAt as Date).toISOString(),
    })),
    ...recharges.map((r: { _id: unknown; code: string; tenant?: string; recharges: { orderNumber: string; credits: number; amount: number; currency: string; status: string; createdAt: Date } }) => ({
      id: `${String(r._id)}-${r.recharges.orderNumber}`,
      kind: "RECHARGE_SMS" as const,
      tenant: r.tenant ?? "-",
      label: `${r.recharges.credits} credits SMS (${r.code})`,
      amount: r.recharges.amount,
      currency: r.recharges.currency,
      status: r.recharges.status,
      discount: null,
      orderNumber: r.recharges.orderNumber,
      date: new Date(r.recharges.createdAt).toISOString(),
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 40);

  const topReferrers = await Promise.all(
    referrerGroups.map(async (g: { _id: { toString(): string }; total: number; designation?: string; code?: string }) => ({
      tenant: g.designation ?? "-",
      code: g.code ?? null,
      total: g.total,
      paid: await countPaidReferrals(g._id.toString()),
    }))
  );

  return {
    tenants: { total: tenantsTotal, last30Days: tenantsRecent, referred: tenantsReferred },
    stores,
    exercises: { pending: byStatus.PENDING ?? 0, active: byStatus.ACTIVE ?? 0, completed: byStatus.COMPLETED ?? 0 },
    revenue: revenue.map((r: { _id: string; amount: number; count: number }) => ({ currency: r._id, amount: r.amount, count: r.count })),
    payments,
    topReferrers,
  };
}

export interface PlatformPromoRow {
  id: string;
  code: string;
  label: string;
  reduction: number;
  startsAt: string;
  endsAt: string;
  maxUses: number | null;
  uses: number;
  isPublic: boolean;
  status: "ACTIVE" | "INACTIVE";
  state: "A_VENIR" | "EN_COURS" | "EXPIRE" | "EPUISE" | "DESACTIVE";
  signups: number;
}

export async function getPlatformPromos(): Promise<PlatformPromoRow[]> {
  await connectToDb();
  const promos = await PlatformPromo.find().sort({ createdAt: -1 }).lean();
  const signupGroups = await Tenant.aggregate([
    { $match: { signupPromoCode: { $in: promos.map((p) => p.code) } } },
    { $group: { _id: "$signupPromoCode", count: { $sum: 1 } } },
  ]);
  const signups = Object.fromEntries(signupGroups.map((g: { _id: string; count: number }) => [g._id, g.count]));
  const now = new Date();
  return promos.map((p) => ({
    id: p._id.toString(),
    code: p.code,
    label: p.label,
    reduction: p.reduction,
    startsAt: p.startsAt.toISOString(),
    endsAt: p.endsAt.toISOString(),
    maxUses: p.maxUses ?? null,
    uses: p.uses,
    isPublic: p.isPublic,
    status: p.status,
    state:
      p.status === "INACTIVE"
        ? "DESACTIVE"
        : p.maxUses !== null && p.uses >= p.maxUses
          ? "EPUISE"
          : p.endsAt < now
            ? "EXPIRE"
            : p.startsAt > now
              ? "A_VENIR"
              : "EN_COURS",
    signups: signups[p.code] ?? 0,
  }));
}

/* =========================================================
   GESTION DES TENANTS
========================================================= */

export interface TenantRow {
  id: string;
  designation: string;
  email: string;
  telephone: string;
  matricule: string;
  userId: string;
  status: string;
  /** Plan de l'abonnement réel (exercice ACTIVE + PAID) ; "NONE" sinon. */
  plan: string;
  /** Choix fait à l'inscription (n'est pas un abonnement). */
  preferredPlan: string;
  subscription: "PAID" | "FREE" | "PENDING" | "NONE";
  nRef: string;
  createdAt: string;
  activeAnnee: {
    id: string;
    debut: string;
    fin: string;
    plan: string;
    status: string;
    paymentStatus: string;
  } | null;
}

export interface TenantFilters {
  status?: string;
  subscription?: string;
  plan?: string;
}

export async function getTenants(
  page = 1,
  search = "",
  filters: TenantFilters = {}
): Promise<{ rows: TenantRow[]; total: number; storeCounts?: Record<string, number> }> {
  await connectToDb();
  const PER_PAGE = 20;
  const skip = (page - 1) * PER_PAGE;

  const tenantFilter: Record<string, unknown> = {};
  if (search.trim()) {
    const q = search.trim();
    tenantFilter.$or = [
      { designation: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { nRef: { $regex: q, $options: "i" } },
    ];
  }

  if (["ACTIVE", "SUSPENDED", "PENDING", "INACTIVE"].includes(filters.status ?? "")) {
    tenantFilter.status = filters.status;
  }

  // Filtres d'abonnement et de plan : calculés à partir de l'exercice actif (même règle que l'affichage).
  const sub = ["PAID", "FREE", "PENDING", "NONE"].includes(filters.subscription ?? "") ? filters.subscription : "";
  const plan = ["STARTER", "BUSINESS", "PREMIUM"].includes(filters.plan ?? "") ? filters.plan : "";
  if (sub || plan) {
    const paidMatch: Record<string, unknown> = { status: "ACTIVE", "provider.status": "PAID" };
    if (plan) paidMatch.plan = plan;
    if (sub === "PAID") paidMatch["provider.amount"] = { $gt: 0 };
    if (sub === "FREE") paidMatch["provider.amount"] = 0;
    if (sub === "PENDING") {
      const pending = await Annee.find({ $nor: [{ status: "ACTIVE", "provider.status": "PAID" }] }).select("_id").lean();
      tenantFilter.activeAnneeId = { $in: pending.map((a) => a._id) };
    } else if (sub === "NONE") {
      tenantFilter.$and = [{ $or: [{ activeAnneeId: null }, { activeAnneeId: { $exists: false } }] }];
    } else {
      const ok = await Annee.find(paidMatch).select("_id").lean();
      tenantFilter.activeAnneeId = { $in: ok.map((a) => a._id) };
    }
    if (plan && sub === "NONE") tenantFilter.activeAnneeId = { $in: [] };
    if (plan && sub === "PENDING") tenantFilter.activeAnneeId = { $in: [] };
  }

  const [tenants, total] = await Promise.all([
    Tenant.find(tenantFilter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(PER_PAGE)
      .select("designation email telephone userId status nRef preferredPlan activeAnneeId createdAt")
      .lean(),
    Tenant.countDocuments(tenantFilter),
  ]);

  // Charger les User pour récupérer les matricules
  const userIds = tenants.map((t) => t.userId);
  const users = await User.find({ _id: { $in: userIds } })
    .select("_id matricule")
    .lean();
  const userMap = Object.fromEntries(users.map((u) => [u._id.toString(), u.matricule]));

  // Charger les exercices actifs
  const anneeIds = tenants.map((t) => t.activeAnneeId).filter(Boolean);
  const annees = anneeIds.length
    ? await Annee.find({ _id: { $in: anneeIds } })
        .select("_id debut fin plan status provider")
        .lean()
    : [];
  const anneeMap = Object.fromEntries(annees.map((a) => [a._id.toString(), a]));

  const rows: TenantRow[] = tenants.map((t) => {
    const annee = t.activeAnneeId ? anneeMap[t.activeAnneeId.toString()] : null;
    const isPaid = !!annee && annee.status === "ACTIVE" && annee.provider?.status === "PAID";
    const subscription: TenantRow["subscription"] = !annee
      ? "NONE"
      : isPaid
        ? annee.provider?.amount === 0 ? "FREE" : "PAID"
        : "PENDING";
    return {
      id: t._id.toString(),
      designation: t.designation,
      email: t.email,
      telephone: t.telephone,
      matricule: userMap[t.userId.toString()] ?? "-",
      userId: t.userId.toString(),
      status: t.status,
      plan: isPaid && annee ? annee.plan : "NONE",
      preferredPlan: t.preferredPlan ?? "STARTER",
      subscription,
      nRef: t.nRef,
      createdAt: t.createdAt instanceof Date ? t.createdAt.toISOString() : String(t.createdAt),
      activeAnnee: annee
        ? {
            id: annee._id.toString(),
            debut: annee.debut instanceof Date ? annee.debut.toISOString() : String(annee.debut),
            fin: annee.fin instanceof Date ? annee.fin.toISOString() : String(annee.fin),
            plan: annee.plan,
            status: annee.status,
            paymentStatus: annee.provider?.status ?? "PENDING",
          }
        : null,
    };
  });

  const storeGroups = rows.length
    ? await Store.aggregate([
        { $match: { tenantId: { $in: tenants.map((t) => t._id) } } },
        { $group: { _id: "$tenantId", count: { $sum: 1 } } },
      ])
    : [];
  const storeCounts = Object.fromEntries(storeGroups.map((g: { _id: { toString(): string }; count: number }) => [g._id.toString(), g.count]));

  return { rows, total, storeCounts };
}

export interface PlatformDashboard {
  tenants: { total: number; active: number; suspended: number; last30Days: number };
  subscriptions: { paid: number; free: number; pending: number; none: number };
  revenue: Array<{ currency: string; amount: number; count: number }>;
  recentTenants: Array<{ id: string; designation: string; email: string; createdAt: string }>;
  toProcess: Array<{ id: string; tenantId: string; tenant: string; amount: number; currency: string; status: string; date: string }>;
  toProcessCount: number;
  activePromos: number;
  upcomingEvents: Array<{ id: string; title: string; startsAt: string; status: string }>;
}

/** Indicateurs du tableau de bord plateforme (lecture seule). */
export async function getPlatformDashboard(): Promise<PlatformDashboard> {
  await connectToDb();
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const staleBefore = new Date(now.getTime() - 60 * 60 * 1000);
  const toProcessFilter = {
    "provider.orderNumber": { $ne: null },
    $or: [{ "provider.status": "FAILED" }, { "provider.status": "PENDING", updatedAt: { $lt: staleBefore } }],
  };

  const [total, active, suspended, recent, recentTenants, paidGroups, noAnnee, revenue, toProcess, toProcessCount, activePromos, events] =
    await Promise.all([
      Tenant.countDocuments(),
      Tenant.countDocuments({ status: "ACTIVE" }),
      Tenant.countDocuments({ status: "SUSPENDED" }),
      Tenant.countDocuments({ createdAt: { $gte: since } }),
      Tenant.find().sort({ createdAt: -1 }).limit(5).select("designation email createdAt").lean(),
      Annee.aggregate([
        { $lookup: { from: "tenants", localField: "_id", foreignField: "activeAnneeId", as: "t" } },
        { $match: { "t.0": { $exists: true } } },
        {
          $group: {
            _id: {
              $cond: [
                { $and: [{ $eq: ["$status", "ACTIVE"] }, { $eq: ["$provider.status", "PAID"] }] },
                { $cond: [{ $eq: ["$provider.amount", 0] }, "FREE", "PAID"] },
                "PENDING",
              ],
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Tenant.countDocuments({ $or: [{ activeAnneeId: null }, { activeAnneeId: { $exists: false } }] }),
      Annee.aggregate([
        { $match: { "provider.status": "PAID", "provider.amount": { $gt: 0 } } },
        { $group: { _id: "$provider.currency", amount: { $sum: "$provider.amount" }, count: { $sum: 1 } } },
      ]),
      Annee.find(toProcessFilter).select("tenantId provider updatedAt").sort({ updatedAt: -1 }).limit(5).populate("tenantId", "designation").lean(),
      Annee.countDocuments(toProcessFilter),
      PlatformPromo.countDocuments({ status: "ACTIVE", startsAt: { $lte: now }, endsAt: { $gte: now } }),
      Event.find({ startsAt: { $gte: now }, status: { $in: ["OPEN", "SCHEDULED"] } }).sort({ startsAt: 1 }).limit(3).select("title startsAt status").lean(),
    ]);

  const sub = Object.fromEntries(paidGroups.map((g: { _id: string; count: number }) => [g._id, g.count]));

  return {
    tenants: { total, active, suspended, last30Days: recent },
    subscriptions: { paid: sub.PAID ?? 0, free: sub.FREE ?? 0, pending: sub.PENDING ?? 0, none: noAnnee },
    revenue: revenue.map((r: { _id: string; amount: number; count: number }) => ({ currency: r._id, amount: r.amount, count: r.count })),
    recentTenants: recentTenants.map((t) => ({
      id: t._id.toString(),
      designation: t.designation,
      email: t.email,
      createdAt: (t.createdAt as Date).toISOString(),
    })),
    toProcess: toProcess.map((a) => {
      const t = a.tenantId as unknown as { _id?: { toString(): string }; designation?: string } | null;
      return {
        id: a._id.toString(),
        tenantId: t?._id?.toString() ?? "",
        tenant: t?.designation ?? "-",
        amount: a.provider?.amount ?? 0,
        currency: a.provider?.currency ?? "USD",
        status: a.provider?.status ?? "PENDING",
        date: (a.updatedAt as Date).toISOString(),
      };
    }),
    toProcessCount,
    activePromos,
    upcomingEvents: events.map((e) => ({ id: e._id.toString(), title: e.title, startsAt: e.startsAt.toISOString(), status: e.status })),
  };
}

export type PublicPromo = { code: string; label: string; reduction: number; endsAt: string; remaining: number | null };

/** Clé de cache des codes promo publics (invalidée par les actions promo et les utilisations). */
export const PUBLIC_PROMOS_CACHE_KEY = publicCacheKey("promos", "active");

/**
 * Codes promo publics actuellement valides, pour le site internet.
 * Mis en cache 5 minutes ; une promo arrivée à échéance entre-temps est retirée à la lecture.
 */
export const getPublicPromos = cache(async (): Promise<PublicPromo[]> => {
  const promos = await withBuildFallback(() => cached(PUBLIC_PROMOS_CACHE_KEY, 300, loadPublicPromos), []);
  const now = Date.now();
  return promos.filter((p) => new Date(p.endsAt).getTime() >= now);
});

async function loadPublicPromos(): Promise<PublicPromo[]> {
  await connectToDb();
  const now = new Date();
  const promos = await PlatformPromo.find({ status: "ACTIVE", isPublic: true, startsAt: { $lte: now }, endsAt: { $gte: now } })
    .select("code label reduction endsAt maxUses uses")
    .sort({ endsAt: 1 })
    .limit(3)
    .lean();
  return promos
    .filter((p) => p.maxUses === null || p.uses < p.maxUses)
    .map((p) => ({
      code: p.code,
      label: p.label,
      reduction: p.reduction,
      endsAt: p.endsAt.toISOString(),
      remaining: p.maxUses === null ? null : p.maxUses - p.uses,
    }));
}
