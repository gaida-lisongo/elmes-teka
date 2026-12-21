/*
 * Ménage du tenant : constantes, types et conversion vers l'entrée du moteur de crédit.
 * Fichier SANS Mongoose : importable côté client (formulaires) comme côté serveur.
 */

import { convertAmount, type AnalysisCurrency, type DeclaredGuarantees, type HouseholdInput } from "./analysis";

export const HOUSEHOLD_CHARGE_KEYS = [
  "rent", "food", "education", "utilities", "clothing", "communication", "transport", "sharing", "domestics", "other",
] as const;
export type HouseholdChargeKey = (typeof HOUSEHOLD_CHARGE_KEYS)[number];

export const HOUSEHOLD_CHARGE_LABELS: Record<HouseholdChargeKey, { label: string; hint: string }> = {
  rent: { label: "Loyer", hint: "Loyer mensuel de votre logement (0 si vous êtes propriétaire)." },
  food: { label: "Nourriture", hint: "Repas et provisions du foyer sur un mois." },
  education: { label: "Éducation", hint: "Frais scolaires, fournitures, transport scolaire (au mois)." },
  utilities: { label: "Eau et électricité", hint: "Factures mensuelles d'eau, d'électricité, de charbon ou de gaz." },
  clothing: { label: "Habillement", hint: "Vêtements du foyer, ramenés au mois." },
  communication: { label: "Communication", hint: "Crédit téléphonique, internet." },
  transport: { label: "Transport", hint: "Déplacements du foyer (hors transport de l'activité)." },
  sharing: { label: "Partage et solidarité", hint: "Aide à la famille, cotisations, dons." },
  domestics: { label: "Domestiques", hint: "Salaires du personnel de maison." },
  other: { label: "Autres dépenses", hint: "Santé, loisirs, tout ce qui n'entre pas ailleurs." },
};

export type IncomeFrequency = "MONTHLY" | "WEEKLY" | "YEARLY";
export const INCOME_FREQUENCY_LABELS: Record<IncomeFrequency, string> = {
  MONTHLY: "Par mois", WEEKLY: "Par semaine", YEARLY: "Par an",
};
/** Nombre de mois-équivalents : montant mensuel = montant × facteur. */
const FREQUENCY_TO_MONTHLY: Record<IncomeFrequency, number> = { MONTHLY: 1, WEEKLY: 52 / 12, YEARLY: 1 / 12 };

export interface HouseholdOtherIncome { label: string; amount: number; frequency: IncomeFrequency }

/** Document Household sérialisé (utilisable côté client). */
export interface HouseholdData {
  currency: AnalysisCurrency;
  charges: Partial<Record<HouseholdChargeKey, number>>;
  otherIncomes: HouseholdOtherIncome[];
  dependants: number;
  declaredGuarantees: DeclaredGuarantees;
  updatedAt: string | null;
}

export const EMPTY_HOUSEHOLD = (currency: AnalysisCurrency): HouseholdData => ({
  currency, charges: {}, otherIncomes: [], dependants: 0, declaredGuarantees: {}, updatedAt: null,
});

export function monthlyAmount(amount: number, frequency: IncomeFrequency): number {
  return (Number.isFinite(amount) && amount > 0 ? amount : 0) * (FREQUENCY_TO_MONTHLY[frequency] ?? 1);
}

/** Le ménage a-t-il au moins une dépense ou un revenu saisi ? */
export function isHouseholdFilled(h: HouseholdData | null): boolean {
  if (!h) return false;
  return Object.values(h.charges).some((v) => (v ?? 0) > 0) || h.otherIncomes.some((o) => o.amount > 0);
}

/** Convertit le ménage saisi (dans sa devise) vers la monnaie d'analyse, au taux donné. */
export function toHouseholdInput(h: HouseholdData | null, currency: AnalysisCurrency, usdCdfRate: number): HouseholdInput | null {
  if (!isHouseholdFilled(h) || !h) return null;
  const conv = (v: number) => convertAmount(v, h.currency, currency, usdCdfRate);
  const out: HouseholdInput = {};
  for (const key of HOUSEHOLD_CHARGE_KEYS) {
    const v = h.charges[key];
    if (v && v > 0) out[key] = conv(v);
  }
  out.otherIncome = h.otherIncomes
    .filter((o) => o.amount > 0)
    .map((o) => ({ label: o.label || "Autre revenu", amount: conv(monthlyAmount(o.amount, o.frequency)) }));
  return out;
}

export function toDeclaredGuarantees(h: HouseholdData | null, currency: AnalysisCurrency, usdCdfRate: number): DeclaredGuarantees | null {
  const g = h?.declaredGuarantees;
  if (!h || !g) return null;
  const conv = (v: number | undefined) => (v && v > 0 ? convertAmount(v, h.currency, currency, usdCdfRate) : undefined);
  const out: DeclaredGuarantees = {
    savings: conv(g.savings), householdGoods: conv(g.householdGoods), realEstate: conv(g.realEstate),
    coDebtor: conv(g.coDebtor), rentalDeposit: conv(g.rentalDeposit), coDebtorLabel: g.coDebtorLabel,
  };
  return Object.values(out).some((v) => typeof v === "number" && v > 0) ? out : null;
}
