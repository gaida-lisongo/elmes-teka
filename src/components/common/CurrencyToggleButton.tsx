"use client";

import React from "react";

import { useCurrency } from "@/context/CurrencyContext";
import { DollarLineIcon } from "@/icons";

/** Bascule la devise d'affichage USD / CDF (cookie `elmes-currency`). */
export const CurrencyToggleButton: React.FC = () => {
  const { currency, toggleCurrency } = useCurrency();
  const next = currency === "USD" ? "CDF" : "USD";

  return (
    <button
      type="button"
      onClick={toggleCurrency}
      aria-label={`Montants affichés en ${currency}. Passer en ${next}`}
      title={`Afficher les montants en ${next}`}
      className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 text-body font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
    >
      <DollarLineIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">{currency}</span>
    </button>
  );
};
