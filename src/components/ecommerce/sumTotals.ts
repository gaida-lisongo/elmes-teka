import {
  convertMoney,
  isCurrency,
  type Currency,
} from "@/lib/utils/money";

export interface RawTotal {
  currency: string;
  amount: number;
}

export interface SummedTotals {
  /** Somme convertie dans la devise préférée. */
  total: number;
  /** Montants qui n'ont pas pu être convertis (taux absent) : jamais additionnés. */
  unconverted: { currency: Currency; amount: number }[];
}

/**
 * Convertit chaque ligne vers la devise préférée avant de les additionner.
 * Une ligne sans taux disponible est renvoyée à part, dans sa devise d'origine.
 */
export function sumTotals(
  totals: RawTotal[],
  preferred: Currency,
  rate: number,
): SummedTotals {
  let total = 0;
  const unconverted: SummedTotals["unconverted"] = [];
  for (const line of totals) {
    if (!isCurrency(line.currency)) continue;
    const value = convertMoney(line.amount, line.currency, preferred, rate);
    if (value === null) unconverted.push({ currency: line.currency, amount: line.amount });
    else total += value;
  }
  return { total, unconverted };
}
