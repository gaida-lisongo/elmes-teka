"use client";

import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useTheme } from "@/context/ThemeContext";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface CommuneRow {
  commune: string;
  demandes: number;
  presents: number;
}

/**
 * Barres horizontales par commune (ApexCharts) : demandes reçues et présents côte à côte.
 * Un clic sur une commune la passe en filtre de la liste des demandes.
 */
export default function CommuneChart({ rows, active, onSelect }: { rows: CommuneRow[]; active: string; onSelect: (commune: string) => void }) {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const muted = dark ? "#98A2B3" : "#667085";

  const options: ApexOptions = {
    chart: {
      type: "bar",
      toolbar: { show: false },
      background: "transparent",
      fontFamily: "inherit",
      animations: { speed: 600 },
      events: {
        dataPointSelection: (_e, _ctx, cfg) => {
          const c = rows[cfg.dataPointIndex]?.commune;
          if (c) onSelect(c);
        },
        xAxisLabelClick: (_e, _ctx, cfg) => {
          const c = rows[cfg.labelIndex]?.commune;
          if (c) onSelect(c);
        },
      },
    },
    plotOptions: { bar: { horizontal: true, borderRadius: 6, borderRadiusApplication: "end", barHeight: "70%" } },
    colors: ["#124A99", "#22C55E"],
    dataLabels: { enabled: false },
    legend: { position: "top", horizontalAlign: "left", labels: { colors: muted }, markers: { size: 6 }, itemMargin: { horizontal: 12 } },
    grid: { borderColor: dark ? "rgba(255,255,255,0.06)" : "#EEF2F7", strokeDashArray: 4, xaxis: { lines: { show: true } }, yaxis: { lines: { show: false } } },
    xaxis: {
      categories: rows.map((r) => r.commune),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: muted, fontSize: "12px" }, formatter: (v: string) => String(Math.round(Number(v))) },
    },
    yaxis: {
      labels: {
        style: { colors: rows.map((r) => (active && r.commune === active ? "#3988FF" : muted)), fontSize: "13px" },
        maxWidth: 140,
      },
    },
    states: { hover: { filter: { type: "darken" } } },
    tooltip: { theme: dark ? "dark" : "light", shared: true, intersect: false },
  };

  const series = [
    { name: "Demandes", data: rows.map((r) => r.demandes) },
    { name: "Présents", data: rows.map((r) => r.presents) },
  ];

  return <ReactApexChart key={`${dark}-${active}`} options={options} series={series} type="bar" height={Math.max(220, rows.length * 30 + 70)} />;
}
