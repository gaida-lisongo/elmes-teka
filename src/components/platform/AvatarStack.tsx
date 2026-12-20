const COLORS = [
  "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400",
  "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500",
  "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
  "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15 dark:text-blue-light-500",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** Pile d'avatars en initiales, qui se chevauchent — motif observé sur les references (equipes, participants). */
export default function AvatarStack({ names, max = 4 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;

  return (
    <div className="flex items-center -space-x-2">
      {shown.map((name, i) => (
        <span
          key={`${name}-${i}`}
          className={`flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold ring-2 ring-white dark:ring-gray-900 ${COLORS[i % COLORS.length]}`}
          title={name}
        >
          {initials(name)}
        </span>
      ))}
      {extra > 0 && (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-[11px] font-semibold text-gray-500 ring-2 ring-white dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-900">
          +{extra}
        </span>
      )}
    </div>
  );
}
