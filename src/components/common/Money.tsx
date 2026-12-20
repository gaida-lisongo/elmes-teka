import React from "react";

import { formatAmount, type Currency } from "@/lib/utils/money";

interface MoneyProps {
  amount: number;
  /** Devise d'origine du montant stocké : c'est celle qui est affichée. */
  currency: Currency;
  className?: string;
}

/**
 * Seul composant d'affichage d'un montant : devise d'origine, format fr-FR,
 * `tabular-nums`, symbole après le nombre. Jamais de conversion.
 */
export default function Money({ amount, currency, className = "" }: MoneyProps) {
  return (
    <span className={`tabular-nums whitespace-nowrap ${className}`}>
      {/* Séparateur de milliers : espace insécable normale. La fine (U+202F) d'Intl disparaît avec
          l'interlettrage serré des chiffres du kit console (.num). */}
      {formatAmount(amount, currency).replace(/\u202f/g, "\u00a0")}
    </span>
  );
}
