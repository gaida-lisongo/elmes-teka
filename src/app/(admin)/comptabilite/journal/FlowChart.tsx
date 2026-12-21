"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useTheme } from "@/context/ThemeContext";
import { Segmented } from "@/components/console/ui";
import { formatAmount, type Currency } from "@/lib/utils/money";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface FlowSeries {
  currency: Currency;
  revenue: number[];
  charges: number[];
}

/**
 * Variante locale de BarSeriesChart (kit console) : deux barres par mois, recettes en bleu
 * confiance et charges en orange, une devise à la fois (onglets) : jamais USD et CDF sur le même
 * axe. BarSeriesChart n'accepte qu'une série par onglet, d'où ce composant propre au Bilan.
 * Les séries viennent de `getExerciseSummary` (src/lib/bilan/summary.ts).
 */
export default function FlowChart({ months, series, height = 280, title }: { months: string[]; series: FlowSeries[]; height?: number; title?: React.ReactNode }) {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const [picked, setPicked] = useState<Currency | null>(null);
  const active = series.find((s) => s.currency === picked) ?? series[0];

  const options: ApexOptions = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, background: "transparent", fontFamily: "inherit", animations: { speed: 600 } },
      plotOptions: { bar: { borderRadius: 6, borderRadiusApplication: "end", columnWidth: "62%" } },
      colors: ["#124A99", "#F79009"],
      dataLabels: { enabled: false },
      stroke: { show: true, width: 3, colors: ["transparent"] },
      legend: { show: true, position: "top", horizontalAlign: "left", fontSize: "13px", labels: { colors: dark ? "#D0D5DD" : "#475467" }, markers: { size: 6, shape: "circle" } },
      grid: { borderColor: dark ? "rgba(255,255,255,0.06)" : "#EEF2F7", strokeDashArray: 4, padding: { left: 4, right: 4 } },
      xaxis: { categories: months, axisBorder: { show: false }, axisTicks: { show: false }, labels: { style: { colors: dark ? "#98A2B3" : "#667085", fontSize: "12px" } } },
      yaxis: {
        labels: {
          style: { colors: "#98A2B3", fontSize: "12px" },
          formatter: (v: number) => (v >= 1_000_000 ? `${Math.round(v / 100_000) / 10}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v))),
        },
      },
      tooltip: { theme: dark ? "dark" : "light", shared: true, intersect: false, y: { formatter: (v: number) => (active ? formatAmount(v, active.currency) : String(v)) } },
    }),
    [dark, months, active]
  );

  if (!active) return null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">{title}</div>
        {series.length > 1 && <Segmented value={active.currency} options={series.map((s) => ({ value: s.currency, label: s.currency }))} onChange={setPicked} />}
      </div>
      <div className="-mx-2 mt-2 flex-1" style={{ minHeight: height }}>
        <ReactApexChart
          key={`${active.currency}-${dark}`}
          options={options}
          series={[
            { name: "Recettes", data: active.revenue },
            { name: "Charges", data: active.charges },
          ]}
          type="bar"
          height={height}
        />
      </div>
    </div>
  );
}
