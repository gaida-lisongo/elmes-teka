import { AngleLeftIcon, AngleRightIcon } from "@/icons";

/* Petites briques partagées par les pages Clients et Promotions (recherche, pagination ronde). */

const roundBtn =
  "flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300";

export const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Pager({ page, totalPages, disabled, onPage }: { page: number; totalPages: number; disabled: boolean; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <span className="text-xs text-gray-500 dark:text-gray-400">
        Page {page} sur {totalPages}
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={page <= 1 || disabled} onClick={() => onPage(page - 1)} aria-label="Page précédente" className={roundBtn}>
          <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" disabled={page >= totalPages || disabled} onClick={() => onPage(page + 1)} aria-label="Page suivante" className={roundBtn}>
          <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
