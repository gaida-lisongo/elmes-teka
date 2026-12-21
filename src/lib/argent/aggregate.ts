import { businessYearMonth } from "@/lib/business/rules";
/*
 * Agrégations des pages « Argent » (Liquidités, Créances, Dettes, Fonds, Immobilisations).
 *
 * Fonctions pures, sans modèle Mongoose : appelées dans les `page.tsx` (côté serveur) sur
 * les listes déjà renvoyées par les Server Actions, puis passées au client pour les graphiques.
 * Elles ne recalculent aucun montant métier : elles RÉPARTISSENT les montants fournis par
 * les actions, mois par mois ou catégorie par catégorie, et toujours PAR DEVISE
 * (jamais d'addition USD + CDF, jamais de conversion — règle de src/lib/business/rules.ts).
 */

import { CURRENCIES, isCurrency, type Currency } from "@/lib/utils/money";

export interface ChartSeries {
  id: string;
  label: string;
  data: number[];
  currency?: Currency;
}

export interface ChartData {
  categories: string[];
  series: ChartSeries[];
  /** Montants dont la date tombe hors de la période affichée (non dessinés). */
  outside: number;
  /** Barre à mettre en avant (mois en cours), absente si hors période. */
  current?: number;
}

/** Ligne à répartir : date ISO, montant (positif) et devise d'origine. */
export interface DatedAmount {
  date: string;
  amount: number;
  currency: string;
}

const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const MONTH_YEAR = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Mois à l'heure de Kinshasa (règle DATES de rules.ts), pas en UTC. */
const monthKey = (d: Date) => {
  const { year, month } = businessYearMonth(d);
  return year * 12 + month - 1;
};

/**
 * Mois de l'exercice, du début à la fin (au plus `max`). Les bornes sont décalées de 12 h
 * vers l'intérieur pour qu'un début enregistré à minuit heure locale (veille en UTC) ne
 * fasse pas apparaître le mois précédent.
 */
export function exerciceMonths(debut: Date | string, fin: Date | string, max = 24): { keys: number[]; labels: string[] } {
  const half = 12 * 60 * 60 * 1000;
  const start = new Date(new Date(debut).getTime() + half);
  const end = new Date(new Date(fin).getTime() - half);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return { keys: [], labels: [] };
  const first = monthKey(start);
  const last = Math.min(monthKey(end), first + max - 1);
  const keys: number[] = [];
  for (let k = first; k <= last; k++) keys.push(k);
  const multiYear = Math.floor(first / 12) !== Math.floor(last / 12);
  const labels = keys.map((k) => {
    const d = new Date(Date.UTC(Math.floor(k / 12), k % 12, 15));
    return (multiYear ? MONTH_YEAR : MONTH).format(d).replace(".", "");
  });
  return { keys, labels };
}

/**
 * Répartit des montants par mois et par devise. Une série par couple (groupe, devise) ayant
 * au moins un montant non nul ; `groups` donne l'ordre et le libellé des groupes
 * (ex. Entrées / Sorties). Les montants hors période sont comptés dans `outside`.
 */
export function monthlyByCurrency(
  months: { keys: number[]; labels: string[] },
  groups: Array<{ id: string; label: string; lines: DatedAmount[] }>,
): ChartData {
  const index = new Map(months.keys.map((k, i) => [k, i]));
  const series: ChartSeries[] = [];
  let outside = 0;

  for (const g of groups) {
    const byCurrency: Partial<Record<Currency, number[]>> = {};
    for (const l of g.lines) {
      if (!isCurrency(l.currency) || !Number.isFinite(l.amount)) continue;
      const d = new Date(l.date);
      const i = Number.isNaN(d.getTime()) ? undefined : index.get(monthKey(d));
      if (i === undefined) {
        outside += 1;
        continue;
      }
      const arr = (byCurrency[l.currency] ??= months.keys.map(() => 0));
      arr[i] += l.amount;
    }
    for (const c of CURRENCIES) {
      const data = byCurrency[c];
      if (data && data.some((v) => v !== 0)) {
        series.push({ id: `${g.id}-${c}`, label: groups.length > 1 ? `${g.label} ${c}` : c, data: data.map(round2), currency: c });
      }
    }
  }

  /* Libellés d'onglet courts : « Entrées » s'il n'y a qu'une devise, « Entrées USD » sinon, « USD » pour un seul groupe. */
  const multiCurrency = new Set(series.map((s) => s.currency)).size > 1;
  for (const s of series) {
    const g = groups.find((x) => s.id.startsWith(`${x.id}-`));
    s.label = groups.length > 1 ? (multiCurrency ? `${g?.label} ${s.currency}` : g?.label ?? s.label) : (s.currency ?? s.label);
  }
  const now = months.keys.indexOf(monthKey(new Date()));
  return { categories: months.labels, series, outside, ...(now >= 0 ? { current: now } : {}) };
}

/** Répartit des montants par catégorie (ordre et libellés donnés) et par devise. */
export function byCategoryAndCurrency(
  categories: Array<{ id: string; label: string }>,
  lines: Array<{ category: string; amount: number; currency: string }>,
): ChartData {
  const index = new Map(categories.map((c, i) => [c.id, i]));
  const byCurrency: Partial<Record<Currency, number[]>> = {};
  let outside = 0;
  for (const l of lines) {
    if (!isCurrency(l.currency) || !Number.isFinite(l.amount)) continue;
    const i = index.get(l.category);
    if (i === undefined) {
      outside += 1;
      continue;
    }
    const arr = (byCurrency[l.currency] ??= categories.map(() => 0));
    arr[i] += l.amount;
  }
  const series: ChartSeries[] = [];
  for (const c of CURRENCIES) {
    const data = byCurrency[c];
    if (data && data.some((v) => v !== 0)) series.push({ id: c, label: c, data: data.map(round2), currency: c });
  }
  return { categories: categories.map((c) => c.label), series, outside };
}

const round2 = (v: number) => Math.round(v * 100) / 100;
