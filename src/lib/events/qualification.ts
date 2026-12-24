/* Qualification d'une inscription (étape facultative, juste après la demande). Sans dépendance serveur : importable côté client. */

export const SALES_TRACKING = ["Dans un cahier", "Sur Excel", "Avec une application", "Je ne note pas"] as const;
export const TIMINGS = ["Tout de suite", "Ce mois-ci", "Plus tard"] as const;

export type SalesTracking = (typeof SALES_TRACKING)[number];
export type Timing = (typeof TIMINGS)[number];

export function parseQualification(input: { salesTracking?: unknown; timing?: unknown } | null | undefined): { salesTracking: SalesTracking; timing: Timing } | null {
  const salesTracking = SALES_TRACKING.find((value) => value === input?.salesTracking);
  const timing = TIMINGS.find((value) => value === input?.timing);
  return salesTracking && timing ? { salesTracking, timing } : null;
}

/** Règle du fondateur (24/12/2026) : qualifié si la personne veut s'y mettre tout de suite ou ce mois-ci. */
export const isQualified = (timing: Timing): boolean => timing !== "Plus tard";
