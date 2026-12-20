import type { ReactNode } from "react";
import AvatarStack from "@/components/platform/AvatarStack";
import { rise } from "@/components/platform/ui";

export interface PastelCardProps {
  tint: "warning" | "info" | "success" | "brand";
  dateLabel: string;
  title: string;
  percent: number;
  progressLabel: string;
  names?: string[];
  badge?: ReactNode;
  index?: number;
}

const TINT = {
  warning: { bg: "bg-[#FFF3D6] dark:bg-warning-500/10", bar: "bg-warning-500", track: "bg-warning-500/15" },
  info: { bg: "bg-[#DCEBFF] dark:bg-brand-400/10", bar: "bg-brand-400", track: "bg-brand-400/15" },
  success: { bg: "bg-[#DDF5E6] dark:bg-success-500/10", bar: "bg-success-500", track: "bg-success-500/15" },
  brand: { bg: "bg-brand-100 dark:bg-brand-500/15", bar: "bg-brand-500", track: "bg-brand-500/15" },
} as const;

/**
 * Carte pastel pleine (motif « Ongoing Projects » de modern.webp) : pilule de date cerclée,
 * titre, pilule de progression, barre épaisse, pile d'avatars et pilule d'état.
 */
export default function PastelCard({ tint, dateLabel, title, percent, progressLabel, names = [], badge, index = 0 }: PastelCardProps) {
  const t = TINT[tint];
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div style={rise(index)} className={`platform-rise group rounded-[22px] p-4 transition-transform duration-300 hover:-translate-y-1 ${t.bg}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-xl bg-white/70 px-3 py-1.5 text-xs text-gray-700 ring-1 ring-black/5 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10">{dateLabel}</span>
        <span className="num text-sm text-gray-600 dark:text-gray-300">{clamped}%</span>
      </div>
      <h3 className="mt-4 text-[17px] font-medium text-gray-900 dark:text-white">{title}</h3>
      <div className="mt-3 flex items-center justify-between text-sm text-gray-600 dark:text-gray-300">
        <span>{progressLabel}</span>
      </div>
      <div className={`mt-2 h-2 w-full overflow-hidden rounded-full ${t.track}`}>
        <div className={`h-full rounded-full ${t.bar} transition-[width] duration-700`} style={{ width: `${clamped}%` }} />
      </div>
      <div className="mt-4 flex items-center justify-between">
        {names.length > 0 ? <AvatarStack names={names} /> : <span />}
        {badge && <span className="rounded-xl bg-white/70 px-2.5 py-1 text-xs text-gray-700 ring-1 ring-black/5 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10">{badge}</span>}
      </div>
    </div>
  );
}
