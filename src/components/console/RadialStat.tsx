"use client";

import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useTheme } from "@/context/ThemeContext";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface RadialStatProps {
  percent: number;
  label: string;
  /** Couleur hex du segment rempli. */
  color?: string;
  size?: number;
  /** Demi-cercle (jauge, motif hrGrow / talentIQ) plutôt qu'un anneau complet. */
  gauge?: boolean;
}

/** Anneau ou jauge ApexCharts (radialBar) avec la valeur au centre, en graisse fine. */
export default function RadialStat({ percent, label, color = "#124A99", size = 220, gauge = false }: RadialStatProps) {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const value = Math.max(0, Math.min(100, percent));

  const options: ApexOptions = {
    chart: { type: "radialBar", background: "transparent", fontFamily: "inherit", animations: { speed: 700 }, sparkline: { enabled: gauge } },
    colors: [color],
    fill: {
      type: "gradient",
      gradient: { shade: "light", type: "horizontal", gradientToColors: ["#3988FF"], stops: [0, 100] },
    },
    plotOptions: {
      radialBar: {
        startAngle: gauge ? -110 : 0,
        endAngle: gauge ? 110 : 360,
        hollow: { size: gauge ? "62%" : "68%" },
        track: { background: dark ? "rgba(255,255,255,0.08)" : "#EAF0F8", strokeWidth: "100%" },
        dataLabels: {
          name: { show: true, offsetY: gauge ? 26 : 22, color: dark ? "#98A2B3" : "#667085", fontSize: "13px", fontWeight: 400 },
          value: {
            offsetY: gauge ? -14 : -12,
            fontSize: "34px",
            fontWeight: 300,
            color: dark ? "#fff" : "#101828",
            formatter: (val: number) => `${Math.round(val)}%`,
          },
        },
      },
    },
    stroke: { lineCap: "round" },
    labels: [label],
  };

  return <ReactApexChart key={String(dark)} options={options} series={[value]} type="radialBar" height={size} />;
}
