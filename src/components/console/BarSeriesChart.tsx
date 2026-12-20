"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useTheme } from "@/context/ThemeContext";
import { Segmented } from "@/components/console/ui";
import { formatAmount, type Currency } from "@/lib/utils/money";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface BarSeries {
  /** Identifiant stable (ex. « USD », « qte »). */
  id: string;
  /** Libellé de l'onglet quand il y a plusieurs séries. */
  label: string;
  data: number[];
  /** Montants : formatés dans cette devise. Sans devise : nombre simple. */
  currency?: Currency;
}

/**
 * Histogramme du kit console (motif abidBoard) : barres arrondies pâles, barre mise en
 * avant (`highlight`, par défaut la dernière) en bleu confiance plein. Plusieurs séries =
 * onglets en pilules, une seule affichée à la fois : jamais USD et CDF sur le même axe.
 * Les données viennent toujours d'une agrégation serveur réelle.
 */
export default function BarSeriesChart({
  categories,
  series,
  highlight,
  height = 270,
  title,
}: {
  categories: string[];
  series: BarSeries[];
  /** Index de la barre accentuée ; -1 pour aucune. */
  highlight?: number;
  height?: number;
  title?: React.ReactNode;
}) {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const [picked, setPicked] = useState<string | null>(null);
  const active = series.find((s) => s.id === picked) ?? series[0];
  const data = active?.data ?? [];
  const hi = highlight ?? data.length - 1;
  const fmt = (v: number) => (active?.currency ? formatAmount(v, active.currency) : v.toLocaleString("fr-FR"));

  const options: ApexOptions = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, background: "transparent", fontFamily: "inherit", animations: { speed: 600 } },
      plotOptions: { bar: { borderRadius: 10, borderRadiusApplication: "end", columnWidth: "58%", distributed: true } },
      colors: data.map((_, i) => (i === hi ? "#124A99" : dark ? "rgba(255,255,255,0.10)" : "#E3EBF6")),
      states: { hover: { filter: { type: "darken" } } },
      dataLabels: { enabled: false },
      legend: { show: false },
      grid: { borderColor: dark ? "rgba(255,255,255,0.06)" : "#EEF2F7", strokeDashArray: 4, yaxis: { lines: { show: true } }, padding: { left: 4, right: 4 } },
      xaxis: {
        categories,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: dark ? "#98A2B3" : "#667085", fontSize: "12px" } },
      },
      yaxis: {
        labels: {
          style: { colors: "#98A2B3", fontSize: "12px" },
          formatter: (v: number) => (v >= 1_000_000 ? `${Math.round(v / 100_000) / 10}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v))),
        },
      },
      tooltip: { theme: dark ? "dark" : "light", y: { formatter: (v: number) => fmt(v), title: { formatter: () => "" } } },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dark, active?.id, categories, data, hi]
  );

  return (
    <div className="flex h-full flex-col">
      {(title || series.length > 1) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">{title}</div>
          {series.length > 1 && active && (
            <Segmented value={active.id} options={series.map((s) => ({ value: s.id, label: s.label }))} onChange={setPicked} />
          )}
        </div>
      )}
      <div className="-mx-2 mt-2 flex-1" style={{ minHeight: height }}>
        <ReactApexChart key={`${active?.id}-${dark}`} options={options} series={[{ name: active?.label ?? "", data }]} type="bar" height={height} />
      </div>
    </div>
  );
}
