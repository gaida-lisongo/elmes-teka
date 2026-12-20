/*
 * Types partagés des écrans de stock (sans import de modèle Mongoose : utilisables côté client).
 */

export interface StockPrice {
  amount: number;
  currency: string;
}

/** Une ligne de stock : un article dans une boutique pour un exercice. */
export interface StockLine {
  storeId: string;
  storeDesignation: string;
  productId: string;
  designation: string;
  code: string;
  categorie: string;
  photo: string | null;
  qte: number;
  seuilCritique: number;
  /** Tous les prix de l'article, chacun dans sa devise (filtrés côté client selon la préférence). */
  prices: StockPrice[];
}

export type StockLevel = "critical" | "warning" | "ok";

export type SupplyStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export type SupplyCounts = Record<SupplyStatus, number>;

export interface SupplyRequestItem {
  id: string;
  reference: string;
  storeId: string;
  storeDesignation: string;
  status: SupplyStatus;
  description: string;
  createdAt: string;
  reviewedAt: string | null;
  products: Array<{ id: string; designation: string; code: string; qte: number }>;
}

export interface ExerciseInfo {
  id: string;
  slug: string;
  /** « 2026 - 2026 » */
  label: string;
  debut: string;
  fin: string;
  status: string;
}

/** Vue « patron » d'un exercice : toutes ses boutiques. */
export interface TenantExerciseStock {
  annee: ExerciseInfo;
  stores: Array<{ id: string; designation: string }>;
  lines: StockLine[];
  counts: SupplyCounts;
  requests: SupplyRequestItem[];
}

/** Niveau d'alerte d'une ligne (même règle que l'ancienne page Stocks). */
export function stockLevel(qte: number, seuil: number): StockLevel {
  if (qte === 0) return "critical";
  if (seuil > 0) {
    if (qte <= seuil) return "critical";
    if (qte <= seuil * 2) return "warning";
    return "ok";
  }
  if (qte <= 5) return "warning";
  return "ok";
}

export const SUPPLY_LABEL: Record<SupplyStatus, string> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Rejetée",
  CANCELLED: "Annulée",
};

export const SUPPLY_TONE: Record<SupplyStatus, "warning" | "success" | "error" | "neutral"> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "error",
  CANCELLED: "neutral",
};

export function exerciseTitle(label: string): string {
  const [a, b] = label.split(" - ");
  return !b || a === b ? `Exercice ${a}` : `Exercice ${a}-${b}`;
}
