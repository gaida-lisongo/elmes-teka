import { Types } from "mongoose";

import Commande from "@/lib/models/Commande";
import Depense from "@/lib/models/Depense";
import Liquidite from "@/lib/models/Liquidite";
import Fonds from "@/lib/models/Fonds";
import Creance from "@/lib/models/Creance";
import Dette from "@/lib/models/Dette";
import connectToDb from "@/lib/utils/db";
import {
  BUSINESS_TIMEZONE,
  businessYearMonth,
  chargeExpenseMatch,
  pendingExpenseMatch,
  pendingOrderMatch,
  revenueOrderMatch,
  roundMoney,
} from "@/lib/business/rules";
import { CURRENCIES, isCurrency, type Currency } from "@/lib/utils/money";

/*
 * Agrégations du groupe Bilan (Journal, Clôture). Toutes les règles de calcul viennent de
 * `@/lib/business/rules` : recette = vente CONFIRMÉE/PAYÉE/LIVRÉE, charge = dépense APPROUVÉE
 * (statut du document), les montants en attente sont renvoyés à part et jamais additionnés.
 * Un total par devise, jamais de somme USD + CDF. Le tenant vient toujours de la session (appelant).
 * Module serveur : il charge des modèles Mongoose, ne jamais l'importer dans un composant client.
 */

export interface MoneyLine {
  currency: Currency;
  amount: number;
}

export interface MonthlyFlow {
  currency: Currency;
  /** Recettes par mois (ventes qui font une recette). */
  revenue: number[];
  /** Charges par mois (dépenses approuvées). */
  charges: number[];
}

export interface ExerciseSummary {
  revenue: MoneyLine[];
  charges: MoneyLine[];
  /** Recettes moins charges, par devise. */
  result: MoneyLine[];
  pendingRevenue: MoneyLine[];
  pendingCharges: MoneyLine[];
  revenueCount: number;
  chargeCount: number;
  pendingOrderCount: number;
  pendingExpenseCount: number;
  /** Libellés des mois de l'exercice, du mois de début au mois de fin. */
  months: string[];
  monthly: MonthlyFlow[];
}

const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

type Group = { _id: string; amount: number; count: number };
type MonthGroup = { _id: { currency: string; y: number; m: number }; amount: number };

function lines(groups: Group[]): MoneyLine[] {
  return CURRENCIES.flatMap((currency) => {
    const g = groups.find((x) => x._id === currency);
    return g ? [{ currency, amount: roundMoney(g.amount, currency) }] : [];
  });
}

const count = (groups: Group[]) => groups.reduce((n, g) => (isCurrency(g._id) ? n + g.count : n), 0);

/**
 * Chiffres d'un exercice pour le tenant de la session : recettes, charges, résultat, en attente,
 * et la série mensuelle recettes / charges : mois à l'heure de Kinshasa, montants rattachés par
 * exercice (anneeId), comme l'histogramme du tableau de bord — la somme des mois égale le total.
 */
export async function getExerciseSummary(
  tenantId: string,
  annee: { _id: Types.ObjectId | string; debut: Date; fin: Date },
  currencyFilter: { currency?: Currency },
): Promise<ExerciseSummary> {
  await connectToDb();
  const base = { tenantId: new Types.ObjectId(tenantId), anneeId: new Types.ObjectId(String(annee._id)), ...currencyFilter };
  const byCurrency = { $group: { _id: "$currency", amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } };
  const byMonth = {
    $group: {
      _id: {
        currency: "$currency",
        y: { $year: { date: "$createdAt", timezone: BUSINESS_TIMEZONE } },
        m: { $month: { date: "$createdAt", timezone: BUSINESS_TIMEZONE } },
      },
      amount: { $sum: "$totalAmount" },
    },
  };

  const [rev, chg, pRev, pChg, revM, chgM] = await Promise.all([
    Commande.aggregate<Group>([{ $match: { ...base, ...revenueOrderMatch() } }, byCurrency]),
    Depense.aggregate<Group>([{ $match: { ...base, ...chargeExpenseMatch() } }, byCurrency]),
    Commande.aggregate<Group>([{ $match: { ...base, ...pendingOrderMatch() } }, byCurrency]),
    Depense.aggregate<Group>([{ $match: { ...base, ...pendingExpenseMatch() } }, byCurrency]),
    Commande.aggregate<MonthGroup>([{ $match: { ...base, ...revenueOrderMatch() } }, byMonth]),
    Depense.aggregate<MonthGroup>([{ $match: { ...base, ...chargeExpenseMatch() } }, byMonth]),
  ]);

  const revenue = lines(rev);
  const charges = lines(chg);
  const result = CURRENCIES.flatMap((currency) => {
    const r = revenue.find((l) => l.currency === currency);
    const c = charges.find((l) => l.currency === currency);
    return r || c ? [{ currency, amount: roundMoney((r?.amount ?? 0) - (c?.amount ?? 0), currency) }] : [];
  });

  // Mois de l'exercice à l'heure de Kinshasa, du début à la fin.
  const keys: Array<{ y: number; m: number }> = [];
  const first = businessYearMonth(annee.debut);
  const last = businessYearMonth(annee.fin);
  for (let k = first.year * 12 + first.month - 1; k <= last.year * 12 + last.month - 1 && keys.length < 36; k++) {
    keys.push({ y: Math.floor(k / 12), m: (k % 12) + 1 });
  }
  const multiYear = new Set(keys.map((k) => k.y)).size > 1;
  const months = keys.map((k) => (multiYear ? `${MONTHS[k.m - 1]} ${String(k.y).slice(2)}` : MONTHS[k.m - 1]));
  // Exercice sur une année civile : regroupement par mois seul (comme le tableau de bord),
  // pour qu'une vente rattachée à l'exercice mais datée hors de ses bornes reste comptée.
  const series = (groups: MonthGroup[], currency: Currency) =>
    keys.map((k) =>
      roundMoney(
        groups
          .filter((g) => g._id.currency === currency && g._id.m === k.m && (!multiYear || g._id.y === k.y))
          .reduce((sum, g) => sum + g.amount, 0),
        currency,
      ),
    );
  const monthly = CURRENCIES.filter((c) => revM.some((g) => g._id.currency === c) || chgM.some((g) => g._id.currency === c)).map((currency) => ({
    currency,
    revenue: series(revM, currency),
    charges: series(chgM, currency),
  }));

  return {
    revenue,
    charges,
    result,
    pendingRevenue: lines(pRev),
    pendingCharges: lines(pChg),
    revenueCount: count(rev),
    chargeCount: count(chg),
    pendingOrderCount: count(pRev),
    pendingExpenseCount: count(pChg),
    months,
    monthly,
  };
}

/* ── Journal : sens et statut de chaque écriture ─────────────────────── */

export type JournalDirection = "IN" | "OUT" | "NONE";

export interface JournalDetail {
  direction: JournalDirection;
  /** Statut du document d'origine (ex. PENDING, APPROVED, EN_COURS). */
  status?: string;
}

/**
 * Sens (entrée / sortie) et statut des écritures du journal, par « TYPE:référence ».
 * `getJournalOperations` ne les renvoie pas : on les relit, en lecture seule, pour le même
 * tenant et le même exercice. Créances et dettes ne sont ni des entrées ni des sorties d'argent.
 */
export async function getJournalDetails(tenantId: string, anneeId: string): Promise<Record<string, JournalDetail>> {
  await connectToDb();
  const base = { tenantId: new Types.ObjectId(tenantId), anneeId: new Types.ObjectId(anneeId) };
  type Doc = { reference: string; status?: string; type?: string };
  const [commandes, depenses, liquidites, fonds, creances, dettes] = await Promise.all([
    Commande.find(base).select("reference status").lean<Doc[]>(),
    Depense.find(base).select("reference status").lean<Doc[]>(),
    Liquidite.find(base).select("reference status type").lean<Doc[]>(),
    Fonds.find(base).select("reference status type").lean<Doc[]>(),
    Creance.find(base).select("reference status").lean<Doc[]>(),
    Dette.find(base).select("reference status").lean<Doc[]>(),
  ]);
  const map: Record<string, JournalDetail> = {};
  for (const d of commandes) map[`COMMANDE:${d.reference}`] = { direction: "IN", status: d.status };
  for (const d of depenses) map[`DEPENSE:${d.reference}`] = { direction: "OUT", status: d.status };
  for (const d of liquidites) map[`LIQUIDITE:${d.reference}`] = { direction: d.type === "SORTIE" ? "OUT" : "IN", status: d.status };
  for (const d of fonds) map[`FONDS:${d.reference}`] = { direction: d.type === "RETRAIT" ? "OUT" : "IN", status: d.status };
  for (const d of creances) map[`CREANCE:${d.reference}`] = { direction: "NONE", status: d.status };
  for (const d of dettes) map[`DETTE:${d.reference}`] = { direction: "NONE", status: d.status };
  return map;
}
