import { Types } from "mongoose";
import { requireActiveAnnee, requireSubscribedSalerSession } from "@/lib/auth/require-saler";
import Depense from "@/lib/models/Depense";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { isCurrency, type Currency } from "@/lib/utils/money";
import { BUSINESS_TIMEZONE, ENGAGED_EXPENSE_STATUSES } from "@/lib/business/rules";

/*
 * Agrégations du tableau de bord « Dépenses » d'un exercice, côté vendeur.
 * Le périmètre (tenant, boutique, exercice) vient TOUJOURS de la session vendeur
 * (requireSubscribedSalerSession + requireActiveAnnee), jamais du client.
 * Montants : un total par devise, jamais d'addition USD + CDF.
 */

export type ExpenseCategory = "RENT" | "SALARY" | "UTILITIES" | "TRANSPORT" | "TAX" | "PURCHASE" | "OTHER";
export type ExpenseStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface ExpensesOverview {
  /** Mois de l'exercice, dans l'ordre (libellés courts, ex. « Jan 26 »). */
  months: string[];
  /** Index du mois en cours dans `months`, -1 s'il est hors exercice. */
  currentMonth: number;
  /** Montant par mois et par devise (dépenses en attente + approuvées). */
  monthly: Array<{ currency: Currency; data: number[] }>;
  /** Répartition par catégorie de charge et par devise (lignes en attente + approuvées). */
  byCategory: Array<{ currency: Currency; category: ExpenseCategory; amount: number }>;
  /** Nombre de dépenses par statut, toutes devises du périmètre confondues (des nombres, pas des montants). */
  statusCounts: Record<ExpenseStatus, number>;
  /** Montant par statut et par devise. */
  statusTotals: Array<{ currency: Currency; status: ExpenseStatus; amount: number }>;
  /** Mes dépenses (créées par le vendeur connecté) en attente. */
  myPending: number;
  exercise: { debut: string; fin: string };
}

const TZ = BUSINESS_TIMEZONE;
const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
const CATEGORIES: ExpenseCategory[] = ["RENT", "SALARY", "UTILITIES", "TRANSPORT", "TAX", "PURCHASE", "OTHER"];

function monthKey(year: number, month: number) {
  return year * 12 + (month - 1);
}

function kinshasaParts(d: Date) {
  // Kinshasa = UTC+1 sans heure d'été.
  const shifted = new Date(d.getTime() + 60 * 60 * 1000);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
}

export async function getExpensesOverview(slug: string): Promise<ExpensesOverview | null> {
  try {
    const context = await requireSubscribedSalerSession();
    const annee = await requireActiveAnnee(context, slug);
    const { match: currencyFilter } = await getCurrencyScope();
    const base = {
      tenantId: new Types.ObjectId(context.tenantId),
      shopId: new Types.ObjectId(context.storeId),
      anneeId: new Types.ObjectId(annee.id),
      ...currencyFilter,
    };
    // Vue « engagé » du vendeur (en attente + approuvé) : ce n'est pas la charge comptable,
    // qui ne retient que APPROVED (src/lib/business/rules.ts). Le détail par statut est dans statusTotals.
    const live = { ...base, status: { $in: ENGAGED_EXPENSE_STATUSES } };

    const [monthlyRows, categoryRows, statusRows, myPending] = await Promise.all([
      Depense.aggregate<{ _id: { currency: string; y: number; m: number }; amount: number }>([
        { $match: live },
        {
          $group: {
            _id: {
              currency: "$currency",
              y: { $year: { date: "$createdAt", timezone: TZ } },
              m: { $month: { date: "$createdAt", timezone: TZ } },
            },
            amount: { $sum: "$totalAmount" },
          },
        },
      ]),
      Depense.aggregate<{ _id: { currency: string; category: string | null }; amount: number }>([
        { $match: live },
        { $unwind: "$depenses" },
        { $group: { _id: { currency: "$currency", category: "$depenses.category" }, amount: { $sum: "$depenses.amount" } } },
      ]),
      Depense.aggregate<{ _id: { currency: string; status: string }; count: number; amount: number }>([
        { $match: base },
        { $group: { _id: { currency: "$currency", status: "$status" }, count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } },
      ]),
      Depense.countDocuments({ ...base, agentId: new Types.ObjectId(context.userId), status: "PENDING" }),
    ]);

    // Mois de l'exercice (bornés à 24 pour rester lisibles).
    const start = kinshasaParts(new Date(annee.debut));
    // Fin enregistrée à 23 h 59 UTC : 12 h de marge pour ne pas compter le mois suivant.
    const end = kinshasaParts(new Date(new Date(annee.fin).getTime() - 12 * 60 * 60 * 1000));
    const first = monthKey(start.year, start.month);
    const count = Math.max(1, Math.min(24, monthKey(end.year, end.month) - first + 1));
    const multiYear = start.year !== end.year;
    const months = Array.from({ length: count }, (_, i) => {
      const k = first + i;
      const label = MONTHS[k % 12];
      return multiYear ? `${label} ${String(Math.floor(k / 12)).slice(2)}` : label;
    });
    const now = kinshasaParts(new Date());
    const nowIdx = monthKey(now.year, now.month) - first;
    const currentMonth = nowIdx >= 0 && nowIdx < count ? nowIdx : -1;

    const series = new Map<Currency, number[]>();
    for (const r of monthlyRows) {
      if (!isCurrency(r._id.currency)) continue;
      const idx = monthKey(r._id.y, r._id.m) - first;
      if (idx < 0 || idx >= count) continue;
      const data = series.get(r._id.currency) ?? Array.from({ length: count }, () => 0);
      data[idx] += r.amount;
      series.set(r._id.currency, data);
    }

    const statusCounts: Record<ExpenseStatus, number> = { PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 };
    const statusTotals: ExpensesOverview["statusTotals"] = [];
    for (const r of statusRows) {
      const s = r._id.status as ExpenseStatus;
      if (!(s in statusCounts)) continue;
      statusCounts[s] += r.count;
      if (isCurrency(r._id.currency)) statusTotals.push({ currency: r._id.currency, status: s, amount: r.amount });
    }

    return {
      months,
      currentMonth,
      monthly: [...series.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, data]) => ({ currency, data })),
      byCategory: categoryRows
        .filter((r) => isCurrency(r._id.currency))
        .map((r) => ({
          currency: r._id.currency as Currency,
          category: (CATEGORIES.includes(r._id.category as ExpenseCategory) ? r._id.category : "OTHER") as ExpenseCategory,
          amount: r.amount,
        })),
      statusCounts,
      statusTotals,
      myPending,
      exercise: { debut: annee.debut, fin: annee.fin },
    };
  } catch {
    return null;
  }
}
