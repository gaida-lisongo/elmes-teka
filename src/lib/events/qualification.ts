/* Questions posées après une inscription (étape facultative) : elles préparent l'appel, elles ne qualifient pas. Sans dépendance serveur : importable côté client. */

export const SALES_TRACKING = ["Dans un cahier", "Sur Excel", "Avec une application", "Je ne note pas"] as const;
export const TIMINGS = ["Tout de suite", "Ce mois-ci", "Plus tard"] as const;

export type SalesTracking = (typeof SALES_TRACKING)[number];
export type Timing = (typeof TIMINGS)[number];

export function parseQualification(input: { salesTracking?: unknown; timing?: unknown } | null | undefined): { salesTracking: SalesTracking; timing: Timing } | null {
  const salesTracking = SALES_TRACKING.find((value) => value === input?.salesTracking);
  const timing = TIMINGS.find((value) => value === input?.timing);
  return salesTracking && timing ? { salesTracking, timing } : null;
}
