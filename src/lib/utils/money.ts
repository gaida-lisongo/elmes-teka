/**
 * Montants et devises : fonctions pures, utilisables côté serveur, côté client
 * et dans les exports (PDF, Excel). Le composant d'affichage est
 * `src/components/common/Money.tsx`.
 *
 * Règle : JAMAIS de conversion entre devises. Chaque montant garde sa devise
 * d'origine ; la préférence (USD | CDF | ALL) ne fait que filtrer.
 */

export type Currency = "USD" | "CDF";

export const CURRENCIES: readonly Currency[] = ["USD", "CDF"];

/** Nom du cookie de préférence d'affichage (lisible par le serveur). */
export const CURRENCY_COOKIE = "elmes-currency";

/** Devise par défaut d'un formulaire de saisie (jamais une préférence d'affichage). */
export const DEFAULT_CURRENCY: Currency = "USD";

/** Monnaie de travail : une devise, ou « ALL » (toutes, séparées par devise). */
export type CurrencyPreference = Currency | "ALL";

export const CURRENCY_PREFERENCES: readonly CurrencyPreference[] = ["USD", "CDF", "ALL"];

/** Préférence tant que l'utilisateur n'a rien choisi. */
export const DEFAULT_PREFERENCE: CurrencyPreference = "ALL";

export function isCurrencyPreference(value: unknown): value is CurrencyPreference {
  return value === "USD" || value === "CDF" || value === "ALL";
}

/** Valide une valeur externe (cookie, client) ; « ALL » si invalide. */
export function parsePreference(value: unknown): CurrencyPreference {
  return isCurrencyPreference(value) ? value : DEFAULT_PREFERENCE;
}

/** Devises couvertes par la préférence : ["USD"], ["CDF"] ou ["USD","CDF"]. */
export function currenciesFor(pref: CurrencyPreference): Currency[] {
  return pref === "ALL" ? ["USD", "CDF"] : [pref];
}

/** Filtre Mongo à fusionner dans un `$match` : `{}` ou `{ currency: "USD" }`. */
export function currencyMatch(pref: CurrencyPreference): { currency?: Currency } {
  return pref === "ALL" ? {} : { currency: pref };
}

/** Vrai si une ligne de cette devise doit être comptée pour la préférence. */
export function matchesPreference(currency: unknown, pref: CurrencyPreference): boolean {
  return isCurrency(currency) && (pref === "ALL" || currency === pref);
}

export function isCurrency(value: unknown): value is Currency {
  return value === "USD" || value === "CDF";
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

/** Texte « 2 300 USD » pour les exports et contextes sans JSX. Aucune conversion. */
export function formatMoneyText(input: { amount: number; currency: Currency }): string {
  return formatAmount(input.amount, input.currency);
}

export interface CurrencyLine {
  /** Montant signé : une sortie s'écrit en négatif. */
  amount: number;
  currency: string;
}

/**
 * Un total par devise (jamais de somme croisée). Les lignes d'une devise
 * inconnue sont ignorées ; si `pref` est USD ou CDF, seules les lignes de cette
 * devise comptent. Retourne les devises présentes dans l'ordre USD, CDF.
 */
export function totalsByCurrency(
  lines: readonly CurrencyLine[],
  pref: CurrencyPreference = "ALL",
): { currency: Currency; amount: number }[] {
  const sums: Partial<Record<Currency, number>> = {};
  for (const line of lines) {
    if (!matchesPreference(line.currency, pref)) continue;
    const c = line.currency as Currency;
    sums[c] = (sums[c] ?? 0) + (Number.isFinite(line.amount) ? line.amount : 0);
  }
  return CURRENCIES.filter((c) => sums[c] !== undefined).map((c) => ({
    currency: c,
    amount: sums[c] as number,
  }));
}

/** Devise à présélectionner dans un formulaire de saisie : la préférence, sinon USD. */
export function formCurrency(pref: CurrencyPreference): Currency {
  return pref === "ALL" ? DEFAULT_CURRENCY : pref;
}
