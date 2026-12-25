import { Types } from "mongoose";
import connectToDb from "@/lib/utils/db";
import Commande from "@/lib/models/Commande";
import { requireActiveAnnee, requireSubscribedSalerSession } from "@/lib/auth/require-saler";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { isCurrency, type Currency } from "@/lib/utils/money";
import { BUSINESS_TIMEZONE, netLineRevenueExpr, netRatioStage, revenueOrderMatch, roundMoney } from "@/lib/business/rules";

/*
 * Agrégations de la page Ventes d'un exercice (espace vendeur).
 * Le périmètre (tenant, boutique, exercice) vient TOUJOURS de la session vendeur,
 * jamais du client. Les montants restent groupés par devise d'origine : aucune somme USD + CDF.
 */

const TZ = BUSINESS_TIMEZONE;
const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

export interface SalesScope {
  tenantId: string;
  storeId: string;
  anneeId: string;
  debut: string;
  fin: string;
}

export interface SalesInsights {
  /** Mois de l'exercice (« Jan 26 »…) et index du mois en cours (-1 hors exercice). */
  months: string[];
  currentMonth: number;
  /** Chiffre d'affaires mensuel des ventes non annulées, une série par devise. */
  monthly: Array<{ currency: Currency; data: number[] }>;
  /** Nombre de ventes non annulées par mois (toutes devises : c'est un compte, pas un montant). */
  monthlyCount: number[];
  today: { count: number; revenue: Array<{ currency: Currency; amount: number }> };
  /** Articles les plus vendus de l'exercice, par devise de vente. */
  topProducts: Array<{ productId: string; designation: string; code: string; currency: Currency; quantity: number; revenue: number; orders: number }>;
  pendingCancellations: number;
  /** Avancement de l'exercice (0-100) et jours restants. */
  progress: number;
  daysLeft: number;
}

const monthKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" }).format(d).slice(0, 7);
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

function exerciseMonths(debut: Date, fin: Date) {
  const keys: string[] = [];
  const labels: string[] = [];
  const cursor = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), 15));
  // Fin enregistrée à 23 h 59 UTC : 12 h de marge pour ne pas compter le mois suivant.
  const last = monthKey(new Date(fin.getTime() - 12 * 60 * 60 * 1000));
  for (let i = 0; i < 24; i++) {
    const key = monthKey(cursor);
    keys.push(key);
    labels.push(`${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`);
    if (key >= last) break;
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return { keys, labels };
}

/** Agrégations pour un périmètre déjà vérifié côté serveur. */
export async function getSalesInsightsFor(scope: SalesScope): Promise<SalesInsights> {
  await connectToDb();
  const { match: currencyFilter } = await getCurrencyScope();
  const base = {
    tenantId: new Types.ObjectId(scope.tenantId),
    shopId: new Types.ObjectId(scope.storeId),
    anneeId: new Types.ObjectId(scope.anneeId),
    ...currencyFilter,
  };
  // Recette = CONFIRMED/PAID/DELIVERED (src/lib/business/rules.ts) : DRAFT et PENDING exclues.
  const valid = { ...base, ...revenueOrderMatch() };

  const [byMonth, products, pendingCancellations] = await Promise.all([
    Commande.aggregate<{ _id: { month: string; day: string; currency: string }; count: number; amount: number }>([
      { $match: valid },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: TZ } },
            day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } },
            currency: "$currency",
          },
          count: { $sum: 1 },
          amount: { $sum: "$totalAmount" },
        },
      },
    ]),
    Commande.aggregate<{ _id: { product: Types.ObjectId; currency: string }; designation: string; code: string; quantity: number; revenue: number; orders: number }>([
      { $match: valid },
      netRatioStage(),
      { $unwind: "$commandes" },
      {
        $group: {
          _id: { product: "$commandes.product", currency: "$currency" },
          designation: { $first: "$commandes.designation" },
          code: { $first: "$commandes.code" },
          quantity: { $sum: "$commandes.qte" },
          // CA net de la remise promotionnelle, réparti au prorata des lignes.
          revenue: { $sum: netLineRevenueExpr() },
          orders: { $sum: 1 },
        },
      },
      { $sort: { quantity: -1, revenue: -1 } },
      { $limit: 5 },
    ]),
    Commande.countDocuments({ ...base, status: { $ne: "CANCELLED" }, "cancellation.status": "PENDING" }),
  ]);

  const debut = new Date(scope.debut);
  const fin = new Date(scope.fin);
  const { keys, labels } = exerciseMonths(debut, fin);
  const now = new Date();
  const currentMonth = keys.indexOf(monthKey(now));
  const today = dayKey(now);

  const series = new Map<Currency, number[]>();
  const monthlyCount = keys.map(() => 0);
  const todayRevenue = new Map<Currency, number>();
  let todayCount = 0;
  for (const g of byMonth) {
    if (!isCurrency(g._id.currency)) continue;
    const i = keys.indexOf(g._id.month);
    if (i >= 0) {
      const data = series.get(g._id.currency) ?? keys.map(() => 0);
      data[i] += g.amount;
      series.set(g._id.currency, data);
      monthlyCount[i] += g.count;
    }
    if (g._id.day === today) {
      todayCount += g.count;
      todayRevenue.set(g._id.currency, (todayRevenue.get(g._id.currency) ?? 0) + g.amount);
    }
  }

  const total = fin.getTime() - debut.getTime();
  const progress = total > 0 ? Math.max(0, Math.min(100, Math.round(((now.getTime() - debut.getTime()) / total) * 100))) : 0;
  const daysLeft = Math.max(0, Math.ceil((fin.getTime() - now.getTime()) / 86_400_000));

  return {
    months: labels,
    currentMonth,
    monthly: (["USD", "CDF"] as Currency[]).filter((c) => series.has(c)).map((c) => ({ currency: c, data: series.get(c)!.map((v) => roundMoney(v, c)) })),
    monthlyCount,
    today: { count: todayCount, revenue: [...todayRevenue].map(([currency, amount]) => ({ currency, amount: roundMoney(amount, currency) })) },
    topProducts: products
      .filter((p) => isCurrency(p._id.currency))
      .map((p) => ({
        productId: p._id.product.toString(),
        designation: p.designation,
        code: p.code ?? "",
        currency: p._id.currency as Currency,
        quantity: p.quantity,
        revenue: roundMoney(p.revenue, p._id.currency),
        orders: p.orders,
      })),
    pendingCancellations,
    progress,
    daysLeft,
  };
}

/** Page Ventes : boutique et exercice actif du vendeur connecté. `null` si le périmètre est invalide. */
export async function getSalerSalesInsights(slug: string): Promise<SalesInsights | null> {
  try {
    const context = await requireSubscribedSalerSession();
    const annee = await requireActiveAnnee(context, slug);
    return await getSalesInsightsFor({ tenantId: context.tenantId, storeId: context.storeId, anneeId: annee.id, debut: annee.debut, fin: annee.fin });
  } catch {
    return null;
  }
}
