/*
 * Périodes des états financiers — fonctions pures (aucune base). Périodes glissantes qui se
 * terminent aujourd'hui, à l'heure de Kinshasa, indépendantes des exercices.
 */
import { BUSINESS_UTC_OFFSET_MINUTES, businessDayBounds } from "@/lib/business/rules";

/** « semaine » = 7 derniers jours ; un nombre = X derniers mois (1 à 12). */
export type PeriodChoice = "semaine" | number;

export interface StatementPeriod {
  /** Bornes UTC incluses : 00:00 (Kinshasa) du premier jour, 23:59:59.999 du dernier. */
  start: Date;
  end: Date;
  label: string;
}

/** Valide un choix venu du client ; `null` s'il est invalide. */
export function parsePeriodChoice(value: unknown): PeriodChoice | null {
  if (value === "semaine") return "semaine";
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 12 ? value : null;
}

export function periodLabel(choice: PeriodChoice): string {
  if (choice === "semaine") return "7 derniers jours";
  const names: Record<number, string> = { 1: "Dernier mois", 3: "3 derniers mois (trimestre)", 6: "6 derniers mois (semestre)", 12: "12 derniers mois (année)" };
  return names[choice] ?? `${choice} derniers mois`;
}

const OFFSET_MS = BUSINESS_UTC_OFFSET_MINUTES * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const lastDayOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

export function statementPeriod(choice: PeriodChoice, now: Date = new Date()): StatementPeriod {
  const today = businessDayBounds(now);
  let start: Date;
  if (choice === "semaine") {
    start = new Date(today.start.getTime() - 6 * DAY_MS);
  } else {
    const local = new Date(now.getTime() + OFFSET_MS);
    const y = local.getUTCFullYear();
    const m = local.getUTCMonth();
    const d = local.getUTCDate();
    // Même jour X mois plus tôt (ramené à la fin du mois s'il n'existe pas), puis le lendemain.
    // Un dernier jour de mois reste un dernier jour de mois : au 28 février, « 1 mois » = tout février.
    const target = lastDayOfMonth(y, m - choice);
    const anchor = d === lastDayOfMonth(y, m) ? target : Math.min(d, target);
    start = new Date(Date.UTC(y, m - choice, anchor + 1) - OFFSET_MS);
  }
  return { start, end: today.end, label: periodLabel(choice) };
}
