/*
 * Notation RFM pure (sans Mongoose) : terciles, scores 1–3, segments.
 * Utilisée par `computeRFM` (customer-rfm.ts) et testable sans base.
 */
import { BUSINESS_UTC_OFFSET_MINUTES, roundMoney } from "@/lib/business/rules";

export interface RFMEntry {
  clientId: string;
  name: string;
  scoreR: 1 | 2 | 3;
  scoreF: 1 | 2 | 3;
  scoreM: 1 | 2 | 3;
  segment: string;
  totalRevenue: number;
  orderCount: number;
  lastOrderDate: string;
}

/** Noms des segments RFM, dans l'ordre d'affichage. */
export const RFM_SEGMENTS = ["Champions", "Loyaux", "Potentiels", "À risque", "Petits acheteurs"] as const;

export interface RFMRow {
  clientId: string;
  name: string;
  /** Somme des montants des ventes comptées en recette, dans UNE devise. */
  totalRevenue: number;
  /** Nombre de ventes (documents) comptées en recette. */
  orderCount: number;
  lastOrderDate: Date;
}

const OFFSET_MS = BUSINESS_UTC_OFFSET_MINUTES * 60 * 1000;
const DAY_MS = 86_400_000;

/** Jours calendaires écoulés (heure de Kinshasa) entre `date` et `now`, jamais négatif. */
export function businessDaysSince(date: Date, now: Date): number {
  const a = Math.floor((now.getTime() + OFFSET_MS) / DAY_MS);
  const b = Math.floor((new Date(date).getTime() + OFFSET_MS) / DAY_MS);
  return Math.max(0, a - b);
}

function tercile(values: number[]): [number, number] {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  return [sorted[Math.floor(n / 3)] ?? 0, sorted[Math.floor((2 * n) / 3)] ?? 0];
}

function scoreAsc(value: number, t1: number, t2: number): 1 | 2 | 3 {
  if (value <= t1) return 1;
  if (value <= t2) return 2;
  return 3;
}

function scoreDesc(value: number, t1: number, t2: number): 1 | 2 | 3 {
  if (value >= t2) return 1;
  if (value >= t1) return 2;
  return 3;
}

/** Segment d'un client d'après ses trois scores (3 = meilleur). */
export function rfmSegment(scoreR: number, scoreF: number, scoreM: number): string {
  if (scoreR === 3 && scoreF === 3 && scoreM === 3) return "Champions";
  if (scoreR + scoreF >= 5) return "Loyaux";
  if (scoreR === 1) return "À risque";
  if (scoreM === 1) return "Petits acheteurs";
  return "Potentiels";
}

/** Note des clients déjà agrégés (une devise). Ordre d'entrée conservé. */
export function scoreRFMRows(rows: RFMRow[], currency: string, now: Date = new Date()): RFMEntry[] {
  if (!rows.length) return [];
  const recencies = rows.map((r) => businessDaysSince(r.lastOrderDate, now));
  const [rT1, rT2] = tercile(recencies);
  const [fT1, fT2] = tercile(rows.map((r) => r.orderCount));
  const [mT1, mT2] = tercile(rows.map((r) => r.totalRevenue));
  return rows.map((r, i) => {
    const scoreR = scoreDesc(recencies[i]!, rT1, rT2);
    const scoreF = scoreAsc(r.orderCount, fT1, fT2);
    const scoreM = scoreAsc(r.totalRevenue, mT1, mT2);
    return {
      clientId: r.clientId,
      name: r.name,
      scoreR,
      scoreF,
      scoreM,
      segment: rfmSegment(scoreR, scoreF, scoreM),
      totalRevenue: roundMoney(r.totalRevenue, currency),
      orderCount: r.orderCount,
      lastOrderDate: new Date(r.lastOrderDate).toISOString(),
    };
  });
}
