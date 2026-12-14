"use client";

import React, { useMemo } from "react";

import Money from "@/components/common/Money";
import { useCurrency } from "@/context/CurrencyContext";
import { totalsByCurrency, type CurrencyLine } from "@/lib/utils/money";

export type AmountLine = CurrencyLine;

/**
 * Un total PAR DEVISE présente dans les lignes, jamais une somme croisée.
 * Si la préférence est USD ou CDF, seules les lignes de cette devise comptent
 * (et un 0 est affiché si aucune ligne). En « Toutes », un total par devise
 * présente, l'un sous l'autre.
 */
export function MoneyTotals({
  lines,
  className = "",
  emptyLabel = "Aucun montant",
}: {
  lines: readonly AmountLine[];
  className?: string;
  emptyLabel?: string;
}) {
  const { preference } = useCurrency();
  const totals = useMemo(() => totalsByCurrency(lines, preference), [lines, preference]);

  if (totals.length === 0) {
    return preference === "ALL" ? (
      <span className={className}>{emptyLabel}</span>
    ) : (
      <Money amount={0} currency={preference} className={className} />
    );
  }

  return (
    <span className={`flex flex-col ${className}`}>
      {totals.map((total) => (
        <Money key={total.currency} amount={total.amount} currency={total.currency} />
      ))}
    </span>
  );
}

export interface SummaryDetail {
  label: string;
  value: React.ReactNode;
}

/**
 * Bandeau de synthèse d'une page Argent : un chiffre principal, les autres
 * chiffres en retrait.
 */
export default function ArgentSummary({
  label,
  main,
  tone = "neutral",
  details,
}: {
  label: string;
  main: React.ReactNode;
  tone?: "neutral" | "positive" | "negative";
  details: SummaryDetail[];
}) {
  const toneClass =
    tone === "positive"
      ? "text-success-600 dark:text-success-400"
      : tone === "negative"
        ? "text-error-600 dark:text-error-400"
        : "text-brand-800 dark:text-white/90";

  return (
    <section
      aria-label={label}
      className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
    >
      <p className="text-body font-medium text-gray-600 dark:text-gray-400">
        {label}
      </p>
      <div className={`mt-1 text-page font-semibold ${toneClass}`}>{main}</div>
      {details.length > 0 && (
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          {details.map((detail) => (
            <div key={detail.label}>
              <dt className="text-body text-gray-600 dark:text-gray-400">
                {detail.label}
              </dt>
              <dd className="text-value font-semibold text-gray-800 dark:text-white/90">
                {detail.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
