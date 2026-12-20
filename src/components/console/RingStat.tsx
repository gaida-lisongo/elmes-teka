export interface RingStatProps {
  /** 0 à 100 */
  percent: number;
  label: string;
  value: string;
  color?: string;
  size?: number;
}

/** Anneau de progression avec la valeur au centre (motif observé sur les références de design). */
export default function RingStat({ percent, label, value, color = "var(--color-brand-500)", size = 120 }: RingStatProps) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-gray-100)" strokeWidth={stroke} fill="none" className="dark:stroke-gray-800" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div>
        <p className="text-2xl font-bold text-gray-800 dark:text-white/90">{value}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}
