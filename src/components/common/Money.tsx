"use client";

import React from "react";

import { useCurrency } from "@/context/CurrencyContext";
import { formatMoney, type Currency } from "@/lib/utils/money";

interface MoneyProps {
  amount: number;
  /** Devise d'origine du montant stocké. */
  currency: Currency;
  /**
   * Taux (CDF pour 1 USD) propre à l'exercice affiché. Par défaut : taux du
   * tenant fourni par le layout. Passer 0 ou ne rien fournir sans taux global
   * affiche simplement la devise d'origine.
   */
  rate?: number | null;
  /** Si converti, affiche aussi le montant d'origine à côté, en plus petit. */
  showOriginal?: boolean;
  /** Journal, clôture, exports : jamais de conversion. */
  nativeOnly?: boolean;
  className?: string;
}

/**
 * Seul composant d'affichage d'un montant. Applique la préférence USD/CDF,
 * le format fr-FR, `tabular-nums` et le symbole après le nombre.
 */
export default function Money({
  amount,
  currency,
  rate,
  showOriginal = false,
  nativeOnly = false,
  className = "",
}: MoneyProps) {
  const { currency: preferred, rate: defaultRate } = useCurrency();
  const result = formatMoney({
    amount,
    currency,
    preferred,
    rate: rate ?? defaultRate,
    nativeOnly,
  });

  return (
    <span
      className={`tabular-nums whitespace-nowrap ${className}`}
      title={result.tooltip ?? undefined}
    >
      {result.text}
      {result.converted && showOriginal && (
        <span className="ml-1.5 text-caption font-normal text-gray-500 dark:text-gray-400">
          ({result.original})
        </span>
      )}
      {result.converted && result.tooltip && (
        <span className="sr-only"> {result.tooltip}</span>
      )}
    </span>
  );
}
