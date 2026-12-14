import { cookies } from "next/headers";

import {
  CURRENCY_COOKIE,
  DEFAULT_CURRENCY,
  isCurrency,
  type Currency,
} from "@/lib/utils/money";

/**
 * Lit la devise d'affichage préférée dans les cookies de la requête.
 * À utiliser dans les pages et layouts serveur ; retourne la devise par
 * défaut si le cookie est absent ou invalide.
 */
export async function getPreferredCurrency(): Promise<Currency> {
  const store = await cookies();
  const value = store.get(CURRENCY_COOKIE)?.value;
  return isCurrency(value) ? value : DEFAULT_CURRENCY;
}
