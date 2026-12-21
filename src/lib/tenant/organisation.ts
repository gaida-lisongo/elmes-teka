import { Types } from "mongoose";
import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Depense from "@/lib/models/Depense";
import Store from "@/lib/models/Store";
import { Saler } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { PLAN_STORE_LIMITS, type Plan } from "@/lib/payments/plans";
import { getSubscriptionState } from "@/lib/payments/subscription-access";
import { chargeExpenseMatch, revenueOrderMatch, roundMoney } from "@/lib/business/rules";

/*
 * Agrégations des pages Organisation de l'espace Tenant (points de vente, vendeurs, exercices).
 * Le tenantId vient TOUJOURS de la session (page serveur) : jamais d'un paramètre client.
 * Montants : un total par devise d'origine, jamais d'addition USD + CDF.
 */

export type MoneyLine = { currency: "USD" | "CDF"; amount: number };

const toLines = (rows: Array<{ _id: unknown; amount: number }>): MoneyLine[] =>
  rows
    .filter((r) => r._id === "USD" || r._id === "CDF")
    .map((r) => ({ currency: r._id as "USD" | "CDF", amount: roundMoney(r.amount, r._id as string) }));

export interface StoresOverview {
  plan: Plan | null;
  /** Boutiques autorisées par le plan (null : illimité). */
  storeLimit: number | null;
  /** Boutiques non archivées : ce sont elles qui occupent une place du plan. */
  storesUsed: number;
  archived: number;
  /** Boutiques actives sans aucun vendeur affecté. */
  storesWithoutSaler: number;
  ventes: MoneyLine[];
  depenses: MoneyLine[];
}

/** Synthèse de toutes les boutiques du tenant (et non de la seule page affichée). */
export async function getStoresOverview(tenantId: string): Promise<StoresOverview> {
  await connectToDb();
  const tenantOid = new Types.ObjectId(tenantId);
  const { match: currencyMatch } = await getCurrencyScope();
  const [subscription, stores] = await Promise.all([
    getSubscriptionState(tenantId),
    Store.find({ tenantId: tenantOid }).select("_id status").lean(),
  ]);
  const ids = stores.map((s) => s._id);
  const live = stores.filter((s) => s.status !== "ARCHIVED");

  const [ventes, depenses, staffed] = await Promise.all([
    ids.length
      ? Commande.aggregate([
          // Règles de src/lib/business/rules.ts : recette = vente CONFIRMED/PAID/DELIVERED.
          { $match: { tenantId: tenantOid, shopId: { $in: ids }, ...currencyMatch, ...revenueOrderMatch() } },
          { $group: { _id: "$currency", amount: { $sum: "$totalAmount" } } },
        ])
      : [],
    ids.length
      ? Depense.aggregate([
          // Charge = dépense APPROVED (statut du document), montant du document.
          { $match: { tenantId: tenantOid, shopId: { $in: ids }, ...currencyMatch, ...chargeExpenseMatch() } },
          { $group: { _id: "$currency", amount: { $sum: "$totalAmount" } } },
        ])
      : [],
    Saler.distinct("storeId", { tenantId: tenantOid, storeId: { $ne: null } }),
  ]);
  const staffedIds = new Set((staffed as unknown[]).map((id) => String(id)));

  return {
    plan: subscription.plan,
    storeLimit: subscription.plan ? PLAN_STORE_LIMITS[subscription.plan] : PLAN_STORE_LIMITS.STARTER,
    storesUsed: live.length,
    archived: stores.length - live.length,
    storesWithoutSaler: live.filter((s) => s.status !== "INACTIVE" && !staffedIds.has(s._id.toString())).length,
    ventes: toLines(ventes),
    depenses: toLines(depenses),
  };
}

export interface SalersOverview {
  suspended: number;
  /** Vendeurs par boutique (boutiques non archivées), pour la répartition. */
  byStore: Array<{ storeId: string; designation: string; count: number }>;
}

export async function getSalersOverview(tenantId: string): Promise<SalersOverview> {
  await connectToDb();
  const tenantOid = new Types.ObjectId(tenantId);
  const [statusRows, storeRows, stores] = await Promise.all([
    Saler.aggregate([{ $match: { tenantId: tenantOid } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Saler.aggregate([{ $match: { tenantId: tenantOid, storeId: { $ne: null } } }, { $group: { _id: "$storeId", n: { $sum: 1 } } }]),
    Store.find({ tenantId: tenantOid, status: { $ne: "ARCHIVED" } }).select("_id designation").sort({ createdAt: 1 }).lean(),
  ]);
  const counts = new Map(storeRows.map((r: { _id: Types.ObjectId; n: number }) => [r._id.toString(), r.n]));
  return {
    suspended: statusRows.find((r: { _id: string }) => r._id === "SUSPENDED")?.n ?? 0,
    byStore: stores.map((s) => ({ storeId: s._id.toString(), designation: s.designation, count: counts.get(s._id.toString()) ?? 0 })),
  };
}

export interface AnneesOverview {
  plan: Plan | null;
  /** Exercice qui porte l'abonnement en cours (payé, période en cours). */
  subscriptionAnneeId: string | null;
  subscriptionEnd: string | null;
  byStatus: { PENDING: number; ACTIVE: number; COMPLETED: number };
  /** Abonnements réglés, par devise. */
  paid: MoneyLine[];
}

export async function getAnneesOverview(tenantId: string): Promise<AnneesOverview> {
  await connectToDb();
  const tenantOid = new Types.ObjectId(tenantId);
  const subscription = await getSubscriptionState(tenantId);
  const [statusRows, paidRows, upgradeRows, current] = await Promise.all([
    Annee.aggregate([{ $match: { tenantId: tenantOid } }, { $group: { _id: { $ifNull: ["$status", "ACTIVE"] }, n: { $sum: 1 } } }]),
    Annee.aggregate([
      { $match: { tenantId: tenantOid, "provider.status": "PAID", "provider.amount": { $gt: 0 } } },
      { $group: { _id: "$provider.currency", amount: { $sum: "$provider.amount" } } },
    ]),
    // Les changements de formule payés font aussi partie des abonnements réglés.
    Annee.aggregate([
      // Demande en cours (`upgrade`) et demandes archivées (`upgradeHistory`), chacune une seule fois.
      { $match: { tenantId: tenantOid } },
      { $project: { items: { $concatArrays: [{ $cond: [{ $ifNull: ["$upgrade", false] }, ["$upgrade"], []] }, { $ifNull: ["$upgradeHistory", []] }] } } },
      { $unwind: "$items" },
      { $match: { "items.status": "PAID", "items.amount": { $gt: 0 } } },
      { $group: { _id: { $ifNull: ["$items.currency", "USD"] }, amount: { $sum: "$items.amount" } } },
    ]),
    subscription.anneeId ? Annee.findById(subscription.anneeId).select("fin").lean() : null,
  ]);
  const n = (s: string) => statusRows.find((r: { _id: string }) => r._id === s)?.n ?? 0;
  return {
    plan: subscription.plan,
    subscriptionAnneeId: subscription.anneeId,
    subscriptionEnd: current?.fin ? new Date(current.fin).toISOString() : null,
    byStatus: { PENDING: n("PENDING"), ACTIVE: n("ACTIVE"), COMPLETED: n("COMPLETED") },
    paid: toLines(
      [...paidRows, ...upgradeRows].reduce<Array<{ _id: unknown; amount: number }>>((acc, row) => {
        const found = acc.find((r) => r._id === row._id);
        if (found) found.amount += row.amount;
        else acc.push({ _id: row._id, amount: row.amount });
        return acc;
      }, []),
    ),
  };
}
