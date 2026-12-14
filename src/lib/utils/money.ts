/**
 * Montants et devises : fonctions pures, utilisables côté serveur, côté client
 * et dans les exports (PDF, Excel). Le composant d'affichage est
 * `src/components/common/Money.tsx`.
 *
 * Convention du taux : nombre de CDF pour 1 USD. Un taux absent, nul ou
 * invalide signifie « pas de conversion possible ».
 */

export type Currency = "USD" | "CDF";

export const CURRENCIES: readonly Currency[] = ["USD", "CDF"];

/** Nom du cookie de préférence d'affichage (lisible par le serveur). */
export const CURRENCY_COOKIE = "elmes-currency";

/** Devise d'affichage tant que l'utilisateur n'a rien choisi. */
export const DEFAULT_CURRENCY: Currency = "USD";

export function isCurrency(value: unknown): value is Currency {
  return value === "USD" || value === "CDF";
}

/** Un taux est utilisable s'il s'agit d'un nombre fini strictement positif. */
export function isValidRate(rate: unknown): rate is number {
  return typeof rate === "number" && Number.isFinite(rate) && rate > 0;
}

function numberFormat(currency: Currency): Intl.NumberFormat {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === "USD" ? 2 : 0,
  });
}

const formats: Record<Currency, Intl.NumberFormat> = {
  USD: numberFormat("USD"),
  CDF: numberFormat("CDF"),
};

/** « 2 300 USD », « 7 600 000 CDF » : nombre fr-FR, espace insécable, symbole après. */
export function formatAmount(amount: number, currency: Currency): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${formats[currency].format(safe)} ${currency}`;
}

/**
 * Convertit un montant d'une devise à l'autre.
 * Retourne `null` si les devises diffèrent et que le taux est absent ou invalide.
 */
export function convertMoney(
  amount: number,
  from: Currency,
  to: Currency,
  rate?: number | null,
): number | null {
  if (!Number.isFinite(amount)) return null;
  if (from === to) return amount;
  if (!isValidRate(rate)) return null;
  return from === "USD" ? amount * rate : amount / rate;
}

export interface FormatMoneyInput {
  amount: number;
  /** Devise d'origine du montant stocké. */
  currency: Currency;
  /** Devise d'affichage choisie par l'utilisateur. */
  preferred: Currency;
  rate?: number | null;
  /** Journal, clôture, exports : jamais de conversion. */
  nativeOnly?: boolean;
}

export interface FormattedMoney {
  /** Texte à afficher, par exemple « ≈ 7 600 000 CDF » ou « 2 300 USD ». */
  text: string;
  /** Montant d'origine formaté, toujours disponible. */
  original: string;
  /** Vrai si le texte affiché est une conversion (précédée de « ≈ »). */
  converted: boolean;
  /** Phrase d'info-bulle (taux et montant d'origine) si converti, sinon null. */
  tooltip: string | null;
}

export function formatMoney(input: FormatMoneyInput): FormattedMoney {
  const { amount, currency, preferred, rate, nativeOnly } = input;
  const original = formatAmount(amount, currency);

  if (nativeOnly || currency === preferred) {
    return { text: original, original, converted: false, tooltip: null };
  }

  const value = convertMoney(amount, currency, preferred, rate);
  if (value === null || !isValidRate(rate)) {
    // Taux absent : on garde la devise d'origine, sans planter.
    return { text: original, original, converted: false, tooltip: null };
  }

  return {
    text: `≈ ${formatAmount(value, preferred)}`,
    original,
    converted: true,
    tooltip: `Montant d'origine : ${original}. Taux : 1 USD = ${formatAmount(rate, "CDF")}.`,
  };
}

/** Texte seul, pour les exports et les contextes sans JSX. */
export function formatMoneyText(input: FormatMoneyInput): string {
  return formatMoney(input).text;
}
