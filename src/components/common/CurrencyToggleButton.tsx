"use client";

import React from "react";

import { useCurrency } from "@/context/CurrencyContext";
import { DollarLineIcon } from "@/icons";
import type { CurrencyPreference } from "@/lib/utils/money";

const OPTIONS: { value: CurrencyPreference; label: string }[] = [
  { value: "USD", label: "USD" },
  { value: "CDF", label: "CDF" },
  { value: "ALL", label: "Toutes" },
];

/** Sélecteur de la monnaie de travail : USD, CDF ou Toutes (cookie `elmes-currency`). */
export const CurrencyToggleButton: React.FC = () => {
  const { preference, setPreference } = useCurrency();

  return (
    <div
      role="radiogroup"
      aria-label="Monnaie de travail"
      className="inline-flex h-11 items-center gap-1 rounded-full border border-gray-200 bg-white pl-3 pr-1 dark:border-gray-800 dark:bg-gray-900"
    >
      <DollarLineIcon className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
      {OPTIONS.map((option) => {
        const active = option.value === preference;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => !active && setPreference(option.value)}
            className={`inline-flex h-9 min-w-11 items-center justify-center rounded-full px-2.5 text-body font-medium transition-colors ${
              active
                ? "bg-brand-500 text-white"
                : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};
