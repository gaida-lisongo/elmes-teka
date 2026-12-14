"use client";

import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import Money from "@/components/common/Money";
import { useCurrency } from "@/context/CurrencyContext";
import { useTheme } from "@/context/ThemeContext";
import type {
  ExerciseBalance,
  ExerciseOption,
  ProductRankingItem,
} from "@/lib/dashboard/types";
import {
  CURRENCIES,
  formatAmount,
  matchesPreference,
  totalsByCurrency,
  type Currency,
} from "@/lib/utils/money";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

function truncate(str: string, max = 22) {
  return str.length > max ? str.slice(0, max) + "…" : str;
}

export default function MonthlyTarget({
  balances,
  exercises,
  selected,
  ranking,
  scope,
}: {
  balances: ExerciseBalance[];
  exercises: ExerciseOption[];
  selected: string | null;
  ranking: { items: ProductRankingItem[] };
  scope: "TENANT" | "SALER";
}) {
  const router = useRouter();
  const query = useSearchParams();
  const [pending, startTransition] = useTransition();
  const { preference } = useCurrency();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [reducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  /* ── Bilan : un total par devise, jamais de somme croisée ── */
  const balance =
    balances.find((item) => item.anneeId === selected) ?? balances[0];
  const lines = balance?.currencies ?? [];
  const revenueLines = lines.map((c) => ({ currency: c.currency, amount: c.revenue }));
  const expenseLines = lines.map((c) => ({ currency: c.currency, amount: c.expenses }));
  const resultLines = lines.map((c) => ({
    currency: c.currency,
    amount: c.revenue - c.expenses,
  }));

  /* ── Articles : classés par devise, dans la devise d'origine ── */
  const topByCurrency = CURRENCIES.map((currency) => ({
    currency,
    items: ranking.items
      .filter((p) => p.currency === currency && matchesPreference(currency, preference))
      .map((p) => ({ name: p.designation, value: p.revenue }))
      .slice(0, 10),
  })).filter((group) => group.items.length > 0);

  const barOptionsFor = (
    currency: Currency,
    topProducts: { name: string; value: number }[],
  ): ApexOptions => ({
    chart: {
      type: "bar",
      height: Math.max(220, topProducts.length * 44),
      toolbar: { show: false },
      background: "transparent",
      animations: { enabled: !reducedMotion, speed: 400 },
      fontFamily: "Fira Sans, Outfit, sans-serif",
    },
    plotOptions: {
      bar: {
        horizontal: true,
        borderRadius: 4,
        borderRadiusApplication: "end",
        barHeight: "58%",
        dataLabels: { position: "top" },
      },
    },
    colors: ["#124A99"],
    fill: { type: "solid", opacity: 1 },
    dataLabels: {
      enabled: true,
      offsetX: 6,
      style: {
        fontSize: "14px",
        fontWeight: "600",
        colors: [isDark ? "#d1d5db" : "#374151"],
      },
      formatter: (val: number) => formatAmount(val, currency),
    },
    stroke: { show: false },
    xaxis: {
      categories: topProducts.map((p) => truncate(p.name)),
      labels: { show: false },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        style: {
          fontSize: "14px",
          fontWeight: "500",
          colors: isDark ? "#9ca3af" : "#4b5563",
        },
      },
    },
    grid: {
      borderColor: isDark ? "#1f2937" : "#f3f4f6",
      xaxis: { lines: { show: true } },
      yaxis: { lines: { show: false } },
      padding: { left: 0, right: 80 },
    },
    tooltip: {
      theme: isDark ? "dark" : "light",
      style: { fontSize: "14px" },
      y: { formatter: (val: number) => formatAmount(val, currency) },
    },
    legend: { show: false },
  });

  const change = (value: string) => {
    const params = new URLSearchParams(query.toString());
    params.set("targetAnnee", value);
    startTransition(() => router.push(`/dashboard?${params.toString()}`));
  };

  const chartTitle =
    scope === "TENANT"
      ? "Articles qui rapportent le plus, toutes boutiques"
      : "Articles qui rapportent le plus, ma boutique";

  return (
    <section
      aria-labelledby="bilan-exercice"
      className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800 sm:px-6">
        <div>
          <h2
            id="bilan-exercice"
            className="text-value font-semibold text-gray-800 dark:text-white/90"
          >
            Bilan de l&apos;exercice
          </h2>
          <p className="mt-0.5 text-body text-gray-600 dark:text-gray-400">
            Recettes, charges et résultat, séparés par devise.
          </p>
          {pending && (
            <p className="mt-0.5 text-body text-brand-500" role="status">
              Chargement…
            </p>
          )}
        </div>
        <select
          aria-label="Exercice du bilan"
          value={selected ?? ""}
          onChange={(e) => change(e.target.value)}
          className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-700 dark:border-gray-700 dark:text-gray-300"
        >
          {exercises.map((year) => (
            <option key={year.id} value={year.id}>
              {year.label}
            </option>
          ))}
        </select>
      </div>

      <dl className="grid grid-cols-1 divide-y divide-gray-100 border-b border-gray-100 dark:divide-gray-800 dark:border-gray-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <BudgetCell label="Recettes">
          <MoneyTotals lines={revenueLines} />
        </BudgetCell>
        <BudgetCell label="Charges">
          <MoneyTotals lines={expenseLines} />
        </BudgetCell>
        <BudgetCell label="Résultat">
          <ResultTotals lines={resultLines} preference={preference} />
        </BudgetCell>
      </dl>
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <p className="mb-3 text-body font-semibold text-gray-800 dark:text-white/90">
          {chartTitle}
        </p>
        {topByCurrency.length === 0 ? (
          <p className="py-10 text-center text-body text-gray-600 dark:text-gray-400">
            Aucune vente enregistrée pour cet exercice.
          </p>
        ) : (
          topByCurrency.map((group) => (
            <div key={group.currency} className="w-full overflow-x-auto">
              {topByCurrency.length > 1 && (
                <p className="mt-2 text-body font-medium text-gray-600 dark:text-gray-400">
                  Ventes en {group.currency}
                </p>
              )}
              <ReactApexChart
                key={`${isDark}-${group.currency}-${group.items.length}`}
                options={barOptionsFor(group.currency, group.items)}
                series={[{ name: "Chiffre d'affaires", data: group.items.map((p) => p.value) }]}
                type="bar"
                height={Math.max(220, group.items.length * 44)}
              />
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function BudgetCell({
  label,
  color = "text-gray-800 dark:text-white/90",
  children,
}: {
  label: string;
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-2 py-4 text-center">
      <dt className="text-body text-gray-600 dark:text-gray-400">{label}</dt>
      <dd className={`mt-0.5 text-value font-semibold ${color}`}>{children}</dd>
    </div>
  );
}

/** Résultat par devise : bénéfice ou déficit, chacun dans sa devise. */
function ResultTotals({
  lines,
  preference,
}: {
  lines: { currency: string; amount: number }[];
  preference: "USD" | "CDF" | "ALL";
}) {
  const totals = totalsByCurrency(lines, preference);
  if (totals.length === 0) return <>Aucun montant</>;
  return (
    <span className="flex flex-col">
      {totals.map((t) => (
        <span
          key={t.currency}
          className={
            t.amount >= 0
              ? "text-success-700 dark:text-success-400"
              : "text-error-600 dark:text-error-400"
          }
        >
          {t.amount < 0 && "−"}
          <Money amount={Math.abs(t.amount)} currency={t.currency} />
          <span className="sr-only">{t.amount >= 0 ? " de bénéfice" : " de déficit"}</span>
        </span>
      ))}
    </span>
  );
}
