/**
 * Période d'un exercice : le client choisit le mois et l'année de début, la fin est
 * toujours calculée ici, 12 mois après (ex. 2026-12 : du 1er décembre 2026 au 30 novembre 2027).
 * Module pur : utilisable côté serveur, côté client et dans les tests.
 */
export const EXERCICE_MONTHS = 12;
/** On peut préparer un exercice au plus 24 mois à l'avance. */
const MAX_MONTHS_AHEAD = 24;

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export interface ExercicePeriod {
  debut: Date;
  fin: Date;
  slug: string;
  label: string;
}

/** Mois « AAAA-MM » à l'heure de Kinshasa (UTC+1, sans heure d'été). */
export function monthOf(date: Date): string {
  return new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 7);
}

/** `null` si le mois n'est pas au format AAAA-MM. */
export function exercicePeriod(month: unknown): ExercicePeriod | null {
  const parts = typeof month === "string" ? /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(month) : null;
  if (!parts) return null;
  const year = Number(parts[1]);
  const index = Number(parts[2]) - 1;
  const debut = new Date(Date.UTC(year, index, 1));
  const fin = new Date(Date.UTC(year, index + EXERCICE_MONTHS, 1) - 1);
  const last = fin.toISOString().slice(0, 7);
  return {
    debut,
    fin,
    // Janvier garde l'ancien format : les liens des exercices existants ne changent pas.
    slug: index === 0 ? `${year}-${year}` : `${month}-${last}`,
    label: periodText(debut, fin),
  };
}

/** « du 1 décembre 2026 au 30 novembre 2027 » */
export function periodText(debut: Date, fin: Date): string {
  return `du ${DAY.format(debut).replace(/^1 /, "1er ")} au ${DAY.format(fin)}`;
}

/** Message d'erreur si la période est déjà finie ou trop lointaine, sinon `null`. */
export function periodError(period: ExercicePeriod, now = new Date()): string | null {
  if (period.fin <= now) return "Cette période est déjà terminée. Choisissez un mois de début plus récent.";
  if (period.debut > new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + MAX_MONTHS_AHEAD, 1))) {
    return "Choisissez un mois de début dans les 24 prochains mois.";
  }
  return null;
}

/** Filtre Mongo des exercices qui partagent au moins un instant avec la période. */
export function overlapMatch(period: Pick<ExercicePeriod, "debut" | "fin">) {
  return { debut: { $lte: period.fin }, fin: { $gte: period.debut } };
}

/** Mois proposé : le mois en cours, ou celui qui suit le dernier exercice s'il n'est pas fini. */
export function suggestedMonth(ends: Array<Date | string>, now = new Date()): string {
  const latest = Math.max(0, ...ends.map((end) => new Date(end).getTime()).filter(Number.isFinite));
  if (latest < now.getTime()) return monthOf(now);
  const last = new Date(latest);
  return new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1)).toISOString().slice(0, 7);
}

/** Premier et dernier jour d'un exercice, justes quel que soit le fuseau de l'appareil. */
export function exerciceDays(debut: Date | string, fin: Date | string, month: "2-digit" | "short" | "long" = "short"): { debut: string; fin: string } {
  const format = (value: Date | string, timeZone: string) =>
    new Date(value).toLocaleDateString("fr-FR", { day: month === "2-digit" ? "2-digit" : "numeric", month, year: "numeric", timeZone });
  // Les anciens débuts peuvent être enregistrés à minuit de Kinshasa, soit la veille en UTC.
  return { debut: format(debut, "Africa/Kinshasa"), fin: format(fin, "UTC") };
}

/** Exercice de travail : l'exercice ouvert déjà commencé, avant celui préparé pour plus tard. Liste triée du plus récent au plus ancien. */
export function currentExercise<T extends { status?: string; startDate: string }>(exercises: T[], now = new Date()): T | null {
  const open = exercises.filter((exercise) => exercise.status === "ACTIVE");
  return open.find((exercise) => new Date(exercise.startDate) <= now) ?? open[0] ?? exercises[0] ?? null;
}
