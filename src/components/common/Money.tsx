import React from "react";

import { formatAmount, type Currency } from "@/lib/utils/money";

interface MoneyProps {
  amount: number;
  /** Devise d'origine du montant stocké : c'est celle qui est affichée. */
  currency: Currency;
  /** Accepté pour compatibilité, sans effet (aucune conversion n'existe). */
  nativeOnly?: boolean;
  /** Accepté pour compatibilité, sans effet. */
  rate?: unknown;
  /** Accepté pour compatibilité, sans effet. */
  showOriginal?: boolean;
  className?: string;
}

/**
 * Seul composant d'affichage d'un montant : devise d'origine, format fr-FR,
 * `tabular-nums`, symbole après le nombre. Jamais de conversion.
 */
export default function Money({ amount, currency, className = "" }: MoneyProps) {
  return (
    <span className={`tabular-nums whitespace-nowrap ${className}`}>
      {formatAmount(amount, currency)}
    </span>
  );
}
