/*
 * Règles de calcul métier d'ELMES-TEKA — SOURCE UNIQUE.
 *
 * Toute agrégation (tableau de bord, journal, clôture, exercices, boutiques, clients,
 * analyses, exports…) DOIT passer par ces constantes et ces filtres. Une page qui compte
 * autrement qu'une autre affiche des chiffres faux : c'est ce que ce module empêche.
 *
 * Décision de l'utilisateur (décembre 2026) :
 * - Recette (chiffre d'affaires, résultat) : vente CONFIRMÉE, PAYÉE ou LIVRÉE.
 *   Une vente EN ATTENTE n'est pas une recette : elle s'affiche à part, jamais additionnée.
 *   BROUILLON et ANNULÉE ne comptent jamais.
 * - Charge : dépense APPROUVÉE, d'après le statut de la DÉPENSE (pas celui de ses lignes).
 *   Une dépense EN ATTENTE s'affiche à part ; REJETÉE et ANNULÉE ne comptent jamais.
 * - Jamais d'addition entre devises : chaque total est calculé par devise (USD, CDF).
 *
 * Ce fichier ne charge aucun modèle Mongoose : il est importable côté client comme serveur.
 */

/* ── Ventes (Commande.status) ─────────────────────────────────────────── */

/** Statuts d'une vente qui comptent dans le chiffre d'affaires et le résultat. */
export const REVENUE_ORDER_STATUSES: string[] = ["CONFIRMED", "PAID", "DELIVERED"];

/** Ventes en attente : affichées à part, jamais dans le chiffre d'affaires. */
export const PENDING_ORDER_STATUSES: string[] = ["PENDING"];

/** Ventes qui ne comptent nulle part (ni recette, ni en attente). */
export const VOID_ORDER_STATUSES: string[] = ["DRAFT", "CANCELLED"];

/** Filtre Mongo des ventes qui font une recette. */
export function revenueOrderMatch(): { status: { $in: string[] } } {
  return { status: { $in: REVENUE_ORDER_STATUSES } };
}

/** Filtre Mongo des ventes en attente. */
export function pendingOrderMatch(): { status: { $in: string[] } } {
  return { status: { $in: PENDING_ORDER_STATUSES } };
}

export function isRevenueOrder(status: unknown): boolean {
  return typeof status === "string" && REVENUE_ORDER_STATUSES.includes(status);
}

/* ── Dépenses (Depense.status, statut du document) ───────────────────── */

/** Statuts d'une dépense qui comptent en charge. */
export const CHARGE_EXPENSE_STATUSES: string[] = ["APPROVED"];

/** Dépenses en attente de validation : affichées à part, jamais dans les charges. */
export const PENDING_EXPENSE_STATUSES: string[] = ["PENDING"];

/** Dépenses qui ne comptent nulle part. */
export const VOID_EXPENSE_STATUSES: string[] = ["REJECTED", "CANCELLED"];

/** Filtre Mongo des dépenses qui font une charge (statut du document, jamais des lignes). */
export function chargeExpenseMatch(): { status: { $in: string[] } } {
  return { status: { $in: CHARGE_EXPENSE_STATUSES } };
}

/** Filtre Mongo des dépenses en attente. */
export function pendingExpenseMatch(): { status: { $in: string[] } } {
  return { status: { $in: PENDING_EXPENSE_STATUSES } };
}

export function isChargeExpense(status: unknown): boolean {
  return typeof status === "string" && CHARGE_EXPENSE_STATUSES.includes(status);
}
