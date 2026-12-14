import { cookies } from "next/headers";

import {
  CURRENCY_COOKIE,
  currenciesFor,
  currencyMatch,
  parsePreference,
  type Currency,
  type CurrencyPreference,
} from "@/lib/utils/money";

export { currencyMatch };

/**
 * Lit la monnaie de travail (cookie `elmes-currency`) : "USD" | "CDF" | "ALL".
 * Valeur absente ou invalide : "ALL". Pages et layouts serveur.
 */
export async function getPreferredCurrency(): Promise<CurrencyPreference> {
  const store = await cookies();
  return parsePreference(store.get(CURRENCY_COOKIE)?.value);
}

export interface CurrencyScope {
  preference: CurrencyPreference;
  /** Devises à présenter : ["USD"], ["CDF"] ou ["USD", "CDF"]. */
  currencies: Currency[];
  /** À fusionner dans tout `find`/`$match` financier : `{}` ou `{ currency: "USD" }`. */
  match: { currency?: Currency };
}

/**
 * Périmètre de devise de la requête, validé côté serveur (jamais une devise
 * reçue du client sans passer par ici).
 *
 *   const { match } = await getCurrencyScope();
 *   Transaction.find({ tenantId, anneeId, ...match })
 *   Model.aggregate([{ $match: { tenantId, ...match } }, { $group: { _id: "$currency", total: { $sum: "$montant" } } }])
 */
export async function getCurrencyScope(): Promise<CurrencyScope> {
  const preference = await getPreferredCurrency();
  return { preference, currencies: currenciesFor(preference), match: currencyMatch(preference) };
}
