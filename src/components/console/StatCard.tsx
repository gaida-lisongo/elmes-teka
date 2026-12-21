import type { ReactNode } from "react";
import { ArrowLink, cx, rise } from "@/components/console/ui";

export interface StatCardProps {
  icon: ReactNode;
  iconColor?: "brand" | "success" | "warning" | "error";
  label: string;
  /** Texte ou noeud (ex. <MoneyFigure> pour un montant par devise). */
  value: ReactNode;
  hint?: string;
  trend?: { value: string; direction: "up" | "down" };
  /** Lien vers le module détaillé : affiche le bouton rond « ↗ ». */
  href?: string;
  /** Petite série réelle (ex. inscriptions par mois) : mini histogramme, dernière barre accentuée. */
  bars?: number[];
  index?: number;
}

const ICON_BG: Record<NonNullable<StatCardProps["iconColor"]>, string> = {
  brand: "bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300",
  success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  error: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
};

const BAR: Record<NonNullable<StatCardProps["iconColor"]>, string> = {
  brand: "bg-brand-500 dark:bg-brand-400",
  success: "bg-success-500",
  warning: "bg-warning-500",
  error: "bg-error-500",
};

/**
 * Carte KPI : libellé + icône cerclée, bouton « ↗ » vers le module, grand chiffre fin,
 * et à droite un mini histogramme dégradé (motif abidBoard / cognify).
 */
export default function StatCard({ icon, iconColor = "brand", label, value, hint, trend, href, bars, index = 0 }: StatCardProps) {
  const max = bars?.length ? Math.max(...bars, 1) : 1;

  return (
    <div
      style={rise(index)}
      className="platform-rise group relative flex min-h-[140px] sm:min-h-[168px] flex-col justify-between overflow-hidden rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] transition-shadow duration-300 hover:shadow-[0_18px_40px_-18px_rgba(16,43,80,0.25)] dark:bg-white/[0.04] dark:shadow-none"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full [&_svg]:h-5 [&_svg]:w-5", ICON_BG[iconColor])}>{icon}</span>
          <p className="text-[15px] leading-5 text-gray-800 dark:text-gray-200">{label}</p>
        </div>
        {href && <ArrowLink href={href} label={`Ouvrir : ${label}`} />}
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {/* Avec le mini-histogramme, le chiffre se réduit un peu pour ne jamais être rogné (ex. « 7 200 USD »). */}
          <div className={cx("num truncate font-light leading-none text-gray-900 dark:text-white", bars && bars.length > 0 ? "text-[28px] 2xl:text-[34px]" : "text-[34px]")}>{value}</div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {trend && (
              <span
                className={cx(
                  "inline-flex items-center gap-1 font-medium",
                  trend.direction === "up" ? "text-success-600 dark:text-success-400" : "text-error-600 dark:text-error-400"
                )}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={trend.direction === "down" ? "rotate-90" : ""}>
                  <path d="M2 8 8 2M8 2H3.5M8 2v4.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {trend.value}
              </span>
            )}
            {hint && <span className="text-gray-500 dark:text-gray-400">{hint}</span>}
          </div>
        </div>

        {bars && bars.length > 0 && (
          <div className="flex h-14 shrink-0 items-end gap-[3px]" aria-hidden="true">
            {bars.map((v, i) => {
              const last = i === bars.length - 1;
              return (
                <span
                  key={i}
                  className={cx("w-2 rounded-t-[4px] transition-all duration-500", last ? BAR[iconColor] : "bg-gradient-to-t from-gray-100 to-gray-200/80 dark:from-white/5 dark:to-white/15")}
                  style={{ height: `${Math.max(12, (v / max) * 100)}%` }}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
