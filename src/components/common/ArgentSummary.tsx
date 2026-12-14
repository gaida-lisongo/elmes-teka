"use client";

import React, { useMemo } from "react";

import Money from "@/components/common/Money";
import { useCurrency } from "@/context/CurrencyContext";
import {
  convertMoney,
  formatAmount,
  isCurrency,
  isValidRate,
  type Currency,
} from "@/lib/utils/money";

export interface AmountLine {
  /** Montant signé : une sortie s'écrit en négatif. */
  amount: number;
  /** Devise d'origine de la ligne. */
  currency: string;
}

/**
 * Total de lignes en devises mixtes. Chaque ligne est convertie vers la devise
 * préférée avant d'être additionnée. Sans taux utilisable, les devises ne sont
 * jamais mélangées : un total par devise est affiché.
 */
export function MoneyTotal({
  lines,
  rate,
  className = "",
}: {
  lines: AmountLine[];
  /** Taux (CDF pour 1 USD) de l'exercice ; à défaut, celui du layout. */
  rate?: number | null;
  className?: string;
}) {
  const { currency: preferred, rate: layoutRate } = useCurrency();
  const effectiveRate = isValidRate(rate) ? rate : layoutRate;

  const result = useMemo(() => {
    const known = lines.filter((line) => isCurrency(line.currency));
    const ignored = lines.length - known.length;
    const needsRate = known.some((line) => line.currency !== preferred);

    if (!needsRate || isValidRate(effectiveRate)) {
      let total = 0;
      for (const line of known) {
        total += convertMoney(
          line.amount,
          line.currency as Currency,
          preferred,
          effectiveRate,
        ) ?? 0;
      }
      return { kind: "single" as const, total, converted: needsRate, ignored };
    }

    const byCurrency: Partial<Record<Currency, number>> = {};
    for (const line of known) {
      const currency = line.currency as Currency;
      byCurrency[currency] = (byCurrency[currency] ?? 0) + line.amount;
    }
    return { kind: "split" as const, byCurrency, ignored };
  }, [lines, preferred, effectiveRate]);

  return (
    <span className={`tabular-nums ${className}`}>
      {result.kind === "single" ? (
        <span
          title={
            result.converted
              ? `Montants convertis au taux 1 USD = ${formatAmount(effectiveRate, "CDF")}.`
              : undefined
          }
        >
          {result.converted && <span aria-hidden="true">≈ </span>}
          {result.converted && <span className="sr-only">Environ </span>}
          <Money amount={result.total} currency={preferred} />
        </span>
      ) : (
        <span className="flex flex-col">
          {(Object.keys(result.byCurrency) as Currency[]).map((currency) => (
            <Money
              key={currency}
              amount={result.byCurrency[currency] ?? 0}
              currency={currency}
              nativeOnly
            />
          ))}
          <span className="mt-1 block text-body font-normal text-gray-500 dark:text-gray-400">
            Aucun taux de change n&apos;est défini pour cet exercice : les
            devises sont totalisées séparément.
          </span>
        </span>
      )}
      {result.ignored > 0 && (
        <span className="mt-1 block text-body font-normal text-gray-500 dark:text-gray-400">
          {result.ignored} ligne{result.ignored > 1 ? "s" : ""} dans une autre
          devise non comptée{result.ignored > 1 ? "s" : ""}.
        </span>
      )}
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
