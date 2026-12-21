/*
 * Règles de calcul métier d'ELMES-TEKA — SOURCE UNIQUE.
 *
 * Toute agrégation (tableau de bord, journal, clôture, exercices, boutiques, clients,
 * analyses, exports…) DOIT passer par ces constantes et ces fonctions. Une page qui compte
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
 * Règles complémentaires (audit des calculs, décembre 2026) :
 * - MONTANTS. Le montant d'une vente est `Commande.totalAmount` (= sous-total − remise
 *   promotionnelle) ; celui d'une dépense est `Depense.totalAmount` (= somme de ses lignes,
 *   fixée à la création, les lignes ne sont jamais modifiées ensuite). On n'additionne JAMAIS
 *   les lignes d'une dépense en filtrant sur `depenses.status` : ce statut de ligne reste
 *   « PENDING » pour toujours (l'approbation ne change que le document), il ne dit rien.
 * - CHIFFRE D'AFFAIRES PAR PRODUIT : la remise d'une vente est portée par le document ; le
 *   CA net d'une ligne = total de la ligne × (totalAmount ÷ somme des totaux de lignes).
 *   Ainsi la somme des CA par produit égale le CA des ventes.
 * - DÉCOMPTES : « nombre de ventes » et « nombre de dépenses » comptent des documents, avec
 *   les mêmes statuts que le montant (panier moyen = CA ÷ ventes comptées dans ce CA).
 * - ARRONDIS : USD au centime (2 décimales), CDF à l'unité (0 décimale), demi vers le haut.
 *   La remise d'une promotion est arrondie dans la devise de la vente.
 * - RÉSULTAT : recettes − charges, devise par devise ; une devise sans mouvement vaut 0.
 * - POURCENTAGES : une division par zéro donne 0 (jamais NaN ni Infinity).
 * - DATES : l'activité est datée à l'heure de Kinshasa (UTC+1, sans heure d'été).
 *   « Aujourd'hui » = de 00:00 à 23:59:59.999 heure de Kinshasa ; les regroupements par mois
 *   ou par jour passent le fuseau `Africa/Kinshasa` à MongoDB. Les montants d'un exercice
 *   sont rattachés par `anneeId` (et non par la date) : un graphique mensuel d'exercice
 *   filtre par `anneeId`, pour que la somme des mois égale le total de l'exercice.
 * - TRÉSORERIE ET FONDS : seules les opérations VALIDE comptent ; ENTREE et APPORT en plus,
 *   SORTIE et RETRAIT en moins (solde par devise).
 * - CRÉANCES ET DETTES : « restant à encaisser / à payer » = statut EN_COURS. Les créances
 *   en CONTENTIEUX et les dettes LITIGIEUSES sont affichées à part (décision à confirmer).
 * - IMMOBILISATIONS : amortissement linéaire à partir de la date d'acquisition ; aucune
 *   dépréciation avant l'acquisition, valeur nette jamais négative ni supérieure au prix
 *   d'achat ; un bien AMORTI ou CÉDÉ a une valeur nette nulle.
 *
 * Ce fichier ne charge aucun modèle Mongoose : il est importable côté client comme serveur.
 */

/* ── Ventes (Commande.status) ─────────────────────────────────────────── */

/** Statuts possibles d'une vente (miroir de Commande.status, sans importer le modèle). */
export type OrderStatus = "DRAFT" | "PENDING" | "CONFIRMED" | "PAID" | "DELIVERED" | "CANCELLED";

/** Statuts d'une vente qui comptent dans le chiffre d'affaires et le résultat. */
export const REVENUE_ORDER_STATUSES: OrderStatus[] = ["CONFIRMED", "PAID", "DELIVERED"];

/** Ventes en attente : affichées à part, jamais dans le chiffre d'affaires. */
export const PENDING_ORDER_STATUSES: OrderStatus[] = ["PENDING"];

/** Ventes qui ne comptent nulle part (ni recette, ni en attente). */
export const VOID_ORDER_STATUSES: OrderStatus[] = ["DRAFT", "CANCELLED"];

/** Filtre Mongo des ventes qui font une recette. */
export function revenueOrderMatch(): { status: { $in: OrderStatus[] } } {
  return { status: { $in: [...REVENUE_ORDER_STATUSES] } };
}

/** Filtre Mongo des ventes en attente. */
export function pendingOrderMatch(): { status: { $in: OrderStatus[] } } {
  return { status: { $in: [...PENDING_ORDER_STATUSES] } };
}

export function isRevenueOrder(status: unknown): boolean {
  return typeof status === "string" && (REVENUE_ORDER_STATUSES as string[]).includes(status);
}

export function isPendingOrder(status: unknown): boolean {
  return typeof status === "string" && (PENDING_ORDER_STATUSES as string[]).includes(status);
}

/** Expression d'agrégation : vrai si la vente (champ `$status`) fait une recette. */
export function isRevenueOrderExpr(field = "$status"): { $in: [string, string[]] } {
  return { $in: [field, [...REVENUE_ORDER_STATUSES]] };
}

/**
 * Étapes d'agrégation qui ajoutent `_netRatio` à une vente AVANT `$unwind: "$commandes"` :
 * rapport entre le montant encaissé (totalAmount) et la somme des totaux de lignes.
 * Le CA net d'une ligne est ensuite `{ $multiply: ["$commandes.total", "$_netRatio"] }`.
 */
export function netRatioStage(): { $set: { _netRatio: Record<string, unknown> } } {
  return {
    $set: {
      _netRatio: {
        $let: {
          vars: { lines: { $sum: "$commandes.total" } },
          in: { $cond: [{ $gt: ["$$lines", 0] }, { $divide: ["$totalAmount", "$$lines"] }, 0] },
        },
      },
    },
  };
}

/** Expression du CA net d'une ligne déroulée (après `netRatioStage` puis `$unwind`). */
export function netLineRevenueExpr(): Record<string, unknown> {
  return { $multiply: ["$commandes.total", { $ifNull: ["$_netRatio", 1] }] };
}

/** CA net d'une ligne (version JS de netLineRevenueExpr). */
export function netLineRevenue(lineTotal: number, orderTotal: number, linesTotal: number): number {
  if (!Number.isFinite(lineTotal) || !Number.isFinite(orderTotal) || !(linesTotal > 0)) return 0;
  return (lineTotal * orderTotal) / linesTotal;
}

/* ── Dépenses (Depense.status, statut du document) ───────────────────── */

/** Statuts possibles d'une dépense (miroir de Depense.status, statut du document). */
export type ExpenseDocStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

/** Statuts d'une dépense qui comptent en charge. */
export const CHARGE_EXPENSE_STATUSES: ExpenseDocStatus[] = ["APPROVED"];

/** Dépenses en attente de validation : affichées à part, jamais dans les charges. */
export const PENDING_EXPENSE_STATUSES: ExpenseDocStatus[] = ["PENDING"];

/** Dépenses qui ne comptent nulle part. */
export const VOID_EXPENSE_STATUSES: ExpenseDocStatus[] = ["REJECTED", "CANCELLED"];

/**
 * Montant « engagé » (vue du vendeur sur ses propres dépenses) : en attente + approuvé.
 * Ce n'est PAS une charge ; à n'utiliser que sous ce libellé.
 */
export const ENGAGED_EXPENSE_STATUSES: ExpenseDocStatus[] = [...PENDING_EXPENSE_STATUSES, ...CHARGE_EXPENSE_STATUSES];

/** Filtre Mongo des dépenses qui font une charge (statut du document, jamais des lignes). */
export function chargeExpenseMatch(): { status: { $in: ExpenseDocStatus[] } } {
  return { status: { $in: [...CHARGE_EXPENSE_STATUSES] } };
}

/** Filtre Mongo des dépenses en attente. */
export function pendingExpenseMatch(): { status: { $in: ExpenseDocStatus[] } } {
  return { status: { $in: [...PENDING_EXPENSE_STATUSES] } };
}

export function isChargeExpense(status: unknown): boolean {
  return typeof status === "string" && (CHARGE_EXPENSE_STATUSES as string[]).includes(status);
}

/* ── Trésorerie, fonds, créances, dettes ─────────────────────────────── */

/** Opérations de trésorerie (Liquidite) et de fonds (Fonds) prises en compte. */
export const VALID_CASH_STATUS = "VALIDE";

/** Montant signé d'une opération : entrée/apport en plus, sortie/retrait en moins. */
export function signedCashAmount(type: unknown, montant: number): number {
  if (!Number.isFinite(montant)) return 0;
  return type === "SORTIE" || type === "RETRAIT" ? -montant : montant;
}

/** Créances restant à encaisser. */
export const OPEN_RECEIVABLE_STATUSES: string[] = ["EN_COURS"];
/** Dettes restant à payer. */
export const OPEN_PAYABLE_STATUSES: string[] = ["EN_COURS"];

/* ── Montants et devises ─────────────────────────────────────────────── */

export type MoneyCurrency = "USD" | "CDF";

/** Décimales d'affichage et d'arrondi par devise. */
export const MONEY_DECIMALS: Record<MoneyCurrency, number> = { USD: 2, CDF: 0 };

/** Arrondi d'un montant dans sa devise (USD au centime, CDF à l'unité). Non fini → 0. */
export function roundMoney(amount: number, currency: string): number {
  if (!Number.isFinite(amount)) return 0;
  const decimals = currency === "USD" ? 2 : 0;
  const factor = 10 ** decimals;
  // Epsilon : 1.005 * 100 = 100.49999… en binaire ; on corrige avant d'arrondir.
  const rounded = Math.round((Math.abs(amount) * factor) * (1 + Number.EPSILON)) / factor;
  return amount < 0 ? -rounded : rounded;
}

/** Remise d'une promotion : pourcentage borné à [0, 100], arrondie dans la devise de la vente. */
export function promotionDiscount(subtotal: number, percent: number, currency: string): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0 || !Number.isFinite(percent)) return 0;
  const p = Math.min(100, Math.max(0, percent));
  return Math.min(roundMoney((subtotal * p) / 100, currency), roundMoney(subtotal, currency));
}

export interface MoneyLine {
  currency: string;
  amount: number;
}

/** Un total par devise connue (USD puis CDF), jamais de somme croisée, arrondi par devise. */
export function sumByCurrency(lines: readonly MoneyLine[]): Array<{ currency: MoneyCurrency; amount: number }> {
  const sums = new Map<MoneyCurrency, number>();
  for (const line of lines) {
    if (line.currency !== "USD" && line.currency !== "CDF") continue;
    const value = Number.isFinite(line.amount) ? line.amount : 0;
    sums.set(line.currency, (sums.get(line.currency) ?? 0) + value);
  }
  return (["USD", "CDF"] as MoneyCurrency[])
    .filter((c) => sums.has(c))
    .map((currency) => ({ currency, amount: roundMoney(sums.get(currency) as number, currency) }));
}

/** Résultat par devise : recettes − charges, une devise présente d'un seul côté compte 0 de l'autre. */
export function resultByCurrency(
  revenues: readonly MoneyLine[],
  charges: readonly MoneyLine[],
): Array<{ currency: MoneyCurrency; revenue: number; charges: number; result: number }> {
  const r = sumByCurrency(revenues);
  const c = sumByCurrency(charges);
  return (["USD", "CDF"] as MoneyCurrency[])
    .filter((cur) => r.some((x) => x.currency === cur) || c.some((x) => x.currency === cur))
    .map((currency) => {
      const revenue = r.find((x) => x.currency === currency)?.amount ?? 0;
      const charge = c.find((x) => x.currency === currency)?.amount ?? 0;
      return { currency, revenue, charges: charge, result: roundMoney(revenue - charge, currency) };
    });
}

/** Panier moyen : CA ÷ nombre de ventes comptées dans ce CA ; 0 sans vente. */
export function averageBasket(amount: number, count: number, currency: string): number {
  if (!(count > 0) || !Number.isFinite(amount)) return 0;
  return roundMoney(amount / count, currency);
}

/** Part en pourcentage (0–100 non borné) ; 0 si le total est nul ou invalide. */
export function percentOf(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) return 0;
  return (part / total) * 100;
}

/* ── Dates (heure de Kinshasa) ───────────────────────────────────────── */

/** Fuseau de l'activité (UTC+1, sans heure d'été). À passer aux `$dateToString`, `$month`… */
export const BUSINESS_TIMEZONE = "Africa/Kinshasa";
/** Décalage fixe de Kinshasa par rapport à UTC, en minutes. */
export const BUSINESS_UTC_OFFSET_MINUTES = 60;

const OFFSET_MS = BUSINESS_UTC_OFFSET_MINUTES * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Bornes UTC de la journée de Kinshasa qui contient `now` : [start, end] inclus. */
export function businessDayBounds(now: Date = new Date()): { start: Date; end: Date } {
  const local = now.getTime() + OFFSET_MS;
  const startLocal = Math.floor(local / DAY_MS) * DAY_MS;
  return { start: new Date(startLocal - OFFSET_MS), end: new Date(startLocal - OFFSET_MS + DAY_MS - 1) };
}

/** Année et mois (1–12) à Kinshasa. */
export function businessYearMonth(date: Date): { year: number; month: number } {
  const shifted = new Date(date.getTime() + OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
}

/* ── Immobilisations ─────────────────────────────────────────────────── */

const YEAR_MS = 365.25 * DAY_MS;

/**
 * Valeur nette comptable d'une immobilisation (amortissement linéaire).
 * - avant l'acquisition : valeur d'achat entière ;
 * - durée de vie nulle ou invalide, statut AMORTI ou CEDE : 0 ;
 * - jamais négative, jamais au-dessus de la valeur d'achat ; arrondie dans la devise.
 */
export function straightLineNetValue(input: {
  valeurAchat: number;
  dureeVieAns: number;
  dateAcquisition: Date;
  status?: string;
  currency: string;
  now?: Date;
}): number {
  const { valeurAchat, dureeVieAns, dateAcquisition, status, currency } = input;
  if (!Number.isFinite(valeurAchat) || valeurAchat <= 0) return 0;
  if (status === "AMORTI" || status === "CEDE") return 0;
  if (!Number.isFinite(dureeVieAns) || dureeVieAns <= 0) return 0;
  const now = input.now ?? new Date();
  const elapsedYears = Math.max(0, (now.getTime() - new Date(dateAcquisition).getTime()) / YEAR_MS);
  const depreciation = Math.min(valeurAchat, (valeurAchat / dureeVieAns) * elapsedYears);
  return roundMoney(valeurAchat - depreciation, currency);
}
