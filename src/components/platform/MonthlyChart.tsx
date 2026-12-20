"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useTheme } from "@/context/ThemeContext";
import { useCurrency } from "@/context/CurrencyContext";
import { Segmented } from "@/components/platform/ui";
import type { PlatformOverview } from "@/lib/platform/data";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

function monthLabel(key: string): string {
  return MONTHS[Number(key.slice(5, 7)) - 1] ?? key;
}

type Metric = "signups" | "USD" | "CDF";

/**
 * Histogramme 12 mois (motif abidBoard « Revenue Over Time ») : barres arrondies pâles,
 * mois courant en bleu confiance plein. Bascule Inscriptions / Abonnements ; les montants
 * respectent la monnaie de travail (jamais USD + CDF additionnés).
 */
export default function MonthlyChart({ monthly }: { monthly: PlatformOverview["monthly"] }) {
  const { theme } = useTheme();
  const { preference } = useCurrency();
  const currencies: Array<"USD" | "CDF"> = preference === "ALL" ? ["USD", "CDF"] : [preference];
  const [metric, setMetric] = useState<Metric>("signups");
  const active: Metric = metric === "signups" || currencies.includes(metric) ? metric : currencies[0];

  const data = monthly.map((m) => (active === "signups" ? m.signups : m.revenue[active]));
  const total = data.reduce((a, b) => a + b, 0);
  const last = data[data.length - 1] ?? 0;
  const prev = data[data.length - 2] ?? 0;
  const delta = prev > 0 ? Math.round(((last - prev) / prev) * 100) : null;
  const fmt = (v: number) => (active === "signups" ? String(v) : `${v.toLocaleString("fr-FR")} ${active}`);

  const dark = theme === "dark";
  const options: ApexOptions = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, background: "transparent", fontFamily: "inherit", animations: { speed: 600 } },
      plotOptions: { bar: { borderRadius: 10, borderRadiusApplication: "end", columnWidth: "58%", distributed: true } },
      colors: data.map((_, i) => (i === data.length - 1 ? "#124A99" : dark ? "rgba(255,255,255,0.10)" : "#E3EBF6")),
      states: { hover: { filter: { type: "darken" } } },
      dataLabels: { enabled: false },
      legend: { show: false },
      grid: { borderColor: dark ? "rgba(255,255,255,0.06)" : "#EEF2F7", strokeDashArray: 4, yaxis: { lines: { show: true } }, padding: { left: 4, right: 4 } },
      xaxis: {
        categories: monthly.map((m) => monthLabel(m.key)),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: dark ? "#98A2B3" : "#667085", fontSize: "12px" } },
      },
      yaxis: {
        labels: {
          style: { colors: dark ? "#98A2B3" : "#98A2B3", fontSize: "12px" },
          formatter: (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v))),
        },
      },
      tooltip: { theme: dark ? "dark" : "light", y: { formatter: (v: number) => fmt(v), title: { formatter: () => "" } } },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dark, active, monthly]
  );

  const tabs: Array<{ value: Metric; label: string }> = [
    { value: "signups", label: "Inscriptions" },
    ...currencies.map((c) => ({ value: c as Metric, label: `Abonnements ${c}` })),
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">{active === "signups" ? "Inscriptions" : "Abonnements encaissés"} sur 12 mois</h2>
          <div className="mt-2 flex items-baseline gap-3">
            <p className="num text-[34px] font-light leading-none text-gray-900 dark:text-white">{fmt(total)}</p>
            {delta !== null && (
              <span className={`text-xs font-medium ${delta >= 0 ? "text-success-600 dark:text-success-400" : "text-error-600 dark:text-error-400"}`}>
                {delta >= 0 ? "+" : ""}
                {delta}% vs mois précédent
              </span>
            )}
          </div>
        </div>
        <Segmented value={active} options={tabs} onChange={setMetric} />
      </div>
      <div className="-mx-2 mt-2 min-h-[260px] flex-1">
        <ReactApexChart key={`${active}-${dark}`} options={options} series={[{ name: active, data }]} type="bar" height={270} />
      </div>
    </div>
  );
}
