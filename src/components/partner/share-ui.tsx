import type { Tone } from "@/components/console/ui";
import { SHARE_SCOPE_LABELS, type ShareDisplayStatus, type ShareScope } from "@/lib/partners/sharing";

/* Libellés et formats communs aux écrans de partage (tenant et partenaire). Aucun hook : utilisable côté serveur. */

export const SHARE_STATUS_TONE: Record<ShareDisplayStatus, Tone> = {
  EN_ATTENTE: "warning",
  ACCEPTE: "success",
  REFUSE: "error",
  REVOQUE: "neutral",
  EXPIRE: "neutral",
};

export const showDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });

export const showDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Jours restants avant la fin d'un partage (0 le dernier jour). */
export function daysLeft(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) - 1);
}

export function expiryText(iso: string | null): string {
  if (!iso) return "Sans date de fin";
  const d = daysLeft(iso);
  return `Jusqu'au ${showDate(iso)}${d <= 14 ? ` · ${d === 0 ? "dernier jour" : `plus que ${d} j`}` : ""}`;
}

export function ScopePills({ scopes }: { scopes: ShareScope[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {scopes.map((s) => (
        <li key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] text-brand-700 dark:bg-brand-400/15 dark:text-brand-200">
          {SHARE_SCOPE_LABELS[s].label.split(",")[0]}
        </li>
      ))}
    </ul>
  );
}
