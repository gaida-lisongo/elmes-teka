import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowUpIcon } from "@/icons";

/*
 * Briques visuelles de la console admin, tirées des références style-graphique :
 * panneaux blancs sans bordure posés sur la carte flottante teintée, titres en graisse
 * normale, grands chiffres fins, bouton rond « ↗ », pilules de statut, tableaux à
 * bandeau d'en-tête gris clair. Utilisables côté serveur comme côté client.
 */

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Délai d'entrée décalé pour l'animation `platform-rise`. */
export function rise(i: number): CSSProperties {
  return { ["--i" as string]: i } as CSSProperties;
}

/* ── Panneau ─────────────────────────────────────────────────────────────── */

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
  index = 0,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  index?: number;
}) {
  return (
    <section
      style={rise(index)}
      className={cx(
        "platform-rise flex flex-col rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] dark:bg-white/[0.04] dark:shadow-none sm:p-6",
        className
      )}
    >
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-[17px] font-normal leading-6 text-gray-900 dark:text-white">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cx("min-w-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ── Bouton rond « ↗ » ───────────────────────────────────────────────────── */

export function ArrowLink({ href, label, tone = "light" }: { href: string; label: string; tone?: "light" | "glass" }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={cx(
        "group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-200 hover:scale-105",
        tone === "glass"
          ? "bg-white/15 text-white ring-1 ring-white/25 hover:bg-white/25"
          : "bg-gray-100 text-gray-700 hover:bg-brand-500 hover:text-white dark:bg-white/[0.06] dark:text-gray-200"
      )}
    >
      <ArrowUpIcon className="h-4 w-4 rotate-45 transition-transform duration-200 group-hover:rotate-90" />
    </Link>
  );
}

/* ── Fil d'Ariane ─────────────────────────────────────────────────────────
   Le PageBreadCrumb de TailAdmin est figé sur un seul niveau vers /dashboard et rend
   son propre titre : la console a besoin de plusieurs niveaux, d'où ce composant. */

export type Crumb = { label: string; href?: string };

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Fil d'Ariane" className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
              {c.href && !last ? (
                <Link href={c.href} className="truncate rounded-full px-2 py-0.5 text-gray-500 transition hover:bg-white hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white">
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={cx("truncate px-2 py-0.5", last ? "rounded-full bg-white text-gray-900 shadow-[0_1px_2px_rgba(16,43,80,0.06)] dark:bg-white/10 dark:text-white" : "text-gray-500")}>
                  {c.label}
                </span>
              )}
              {!last && (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 text-gray-400">
                  <path d="m6 12 4-4-4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ── En-tête de page ─────────────────────────────────────────────────────── */

export function PageHeader({
  crumbs,
  eyebrow,
  title,
  subtitle,
  actions,
  aside,
}: {
  crumbs?: Crumb[];
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Bandeau de chiffres en ligne, à droite du titre sur grand écran (motif crewix / talentIQ). */
  aside?: ReactNode;
}) {
  return (
    <div className="platform-rise flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
      <div className="min-w-0">
        {crumbs && (
          <div className="-ml-2 mb-3">
            <Breadcrumb items={crumbs} />
          </div>
        )}
        {eyebrow && <p className="text-sm text-gray-500 dark:text-gray-400">{eyebrow}</p>}
        <h1 className="mt-1 text-[28px] font-light leading-tight tracking-tight text-gray-900 dark:text-white sm:text-[36px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-gray-500 dark:text-gray-400 sm:text-[15px]">{subtitle}</p>}
      </div>
      {(actions || aside) && (
        <div className="flex flex-wrap items-center gap-3">
          {aside}
          {actions}
        </div>
      )}
    </div>
  );
}

/* ── Chiffre en ligne (bandeau d'en-tête) ────────────────────────────────── */

export function InlineStat({ icon, label, value, note }: { icon: ReactNode; label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-full bg-white/70 py-2 pl-2 pr-5 ring-1 ring-white dark:bg-white/[0.04] dark:ring-white/5">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-500 shadow-[0_2px_8px_-2px_rgba(16,43,80,0.12)] dark:bg-white/10 dark:text-brand-300 [&_svg]:h-5 [&_svg]:w-5">
        {icon}
      </span>
      <div className="leading-tight">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="num text-xl font-normal text-gray-900 dark:text-white">
          {value}
          {note && <span className="ml-2 align-middle text-xs font-normal">{note}</span>}
        </p>
      </div>
    </div>
  );
}

/* ── Pilule de statut ────────────────────────────────────────────────────── */

export type Tone = "success" | "warning" | "error" | "info" | "brand" | "neutral";

const PILL: Record<Tone, string> = {
  success: "bg-success-50 text-success-700 ring-success-200 dark:bg-success-500/10 dark:text-success-400 dark:ring-success-500/20",
  warning: "bg-warning-50 text-warning-700 ring-warning-200 dark:bg-warning-500/10 dark:text-warning-400 dark:ring-warning-500/20",
  error: "bg-error-50 text-error-700 ring-error-200 dark:bg-error-500/10 dark:text-error-400 dark:ring-error-500/20",
  info: "bg-blue-light-50 text-blue-light-700 ring-blue-light-200 dark:bg-blue-light-500/10 dark:text-blue-light-400 dark:ring-blue-light-500/20",
  brand: "bg-brand-50 text-brand-600 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:ring-brand-400/20",
  neutral: "bg-gray-50 text-gray-600 ring-gray-200 dark:bg-white/[0.05] dark:text-gray-300 dark:ring-white/10",
};

const DOT: Record<Tone, string> = {
  success: "bg-success-500",
  warning: "bg-warning-500",
  error: "bg-error-500",
  info: "bg-blue-light-500",
  brand: "bg-brand-400",
  neutral: "bg-gray-400",
};

export function StatusPill({ tone, children, dot = true }: { tone: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset", PILL[tone])}>
      {dot && <span className={cx("h-1.5 w-1.5 rounded-full", DOT[tone])} />}
      {children}
    </span>
  );
}

/* ── Barre de progression fine ───────────────────────────────────────────── */

export function ProgressLine({ percent, tone = "brand" }: { percent: number; tone?: Tone }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
      <div className={cx("h-full rounded-full transition-[width] duration-700", tone === "brand" ? "bg-brand-500 dark:bg-brand-400" : DOT[tone])} style={{ width: `${p}%` }} />
    </div>
  );
}

/* ── Avatar en initiales ─────────────────────────────────────────────────── */

const AVATAR = [
  "bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300",
  "bg-[#DCEBFF] text-[#1F5FC4] dark:bg-brand-400/20 dark:text-brand-200",
  "bg-success-100 text-success-700 dark:bg-success-500/15 dark:text-success-400",
  "bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400",
  "bg-blue-light-100 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-400",
];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

export function Avatar({ name, seed, size = "md" }: { name: string; seed?: string; size?: "sm" | "md" | "lg" }) {
  const dim = size === "lg" ? "h-12 w-12 text-sm" : size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs";
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full font-semibold", dim, AVATAR[hash(seed ?? name) % AVATAR.length])} title={name}>
      {initials(name)}
    </span>
  );
}

/* ── Tableau : bandeau d'en-tête gris clair arrondi, lignes aérées ───────── */

export const table = {
  wrap: "-mx-1 overflow-x-auto px-1",
  table: "w-full min-w-[640px] border-separate border-spacing-0 text-left",
  th: "bg-gray-50 px-4 py-3 text-xs font-normal text-gray-500 first:rounded-l-2xl last:rounded-r-2xl dark:bg-white/[0.04] dark:text-gray-400",
  td: "border-b border-gray-100 px-4 py-3.5 text-sm text-gray-700 dark:border-white/[0.06] dark:text-gray-300",
  tr: "transition-colors hover:bg-brand-25/70 dark:hover:bg-white/[0.02] [&:last-child>td]:border-b-0",
};

/* ── Bouton pilule (actions d'en-tête) ───────────────────────────────────── */

export const pillButton = {
  primary:
    "inline-flex h-11 items-center gap-2 rounded-full bg-brand-500 pl-2 pr-5 text-sm font-medium text-white shadow-[0_8px_20px_-8px_rgba(18,74,153,0.6)] transition hover:bg-brand-600 disabled:opacity-50",
  primaryIcon: "flex h-7 w-7 items-center justify-center rounded-full bg-white/20 [&_svg]:h-4 [&_svg]:w-4",
  ghost:
    "inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200/70 transition hover:bg-gray-50 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10 dark:hover:bg-white/[0.08]",
};

/* ── Champ de recherche arrondi ──────────────────────────────────────────── */

export const searchInput =
  "h-11 w-full rounded-full border-0 bg-gray-50 pl-11 pr-4 text-sm text-gray-800 outline-none ring-1 ring-transparent transition placeholder:text-gray-400 focus:bg-white focus:ring-brand-400 dark:bg-white/[0.05] dark:text-white dark:focus:bg-white/[0.08]";

/* ── Onglets en pilules (filtres) ────────────────────────────────────────── */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string; count?: number }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-gray-100 p-1 dark:bg-white/[0.05]">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cx(
              "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm transition-all",
              active ? "bg-white text-gray-900 shadow-[0_1px_3px_rgba(16,43,80,0.12)] dark:bg-white/15 dark:text-white" : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={cx("rounded-full px-1.5 text-[11px]", active ? "bg-brand-50 text-brand-600 dark:bg-brand-400/20 dark:text-brand-200" : "bg-white/70 text-gray-500 dark:bg-white/10")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ── État vide ───────────────────────────────────────────────────────────── */

export function Empty({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-gray-50/70 px-6 py-12 text-center dark:bg-white/[0.02]">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand-500 shadow-[0_4px_14px_-4px_rgba(16,43,80,0.18)] dark:bg-white/10 dark:text-brand-300 [&_svg]:h-6 [&_svg]:w-6">
        {icon}
      </span>
      <p className="mt-4 text-[15px] text-gray-800 dark:text-white/90">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ── Listes en cartes compactes (remplacent les tableaux) ────────────────
   Toute liste de la console : grille de cartes, une ligne courte par carte,
   le détail complet au clic, les actions dans le menu « ··· » (ActionMenu). */

export const list = {
  grid: "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3",
  card: "group relative flex flex-col rounded-[20px] bg-gray-50 p-4 transition hover:z-20 focus-within:z-20 hover:-translate-y-0.5 hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]",
  /** Lien qui rend toute la carte cliquable (le menu « ··· » doit avoir `relative z-10`). */
  stretched: "after:absolute after:inset-0 after:rounded-[20px] after:content-['']",
  title: "truncate text-[15px] text-gray-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300",
  sub: "truncate text-xs text-gray-500 dark:text-gray-400",
  amount: "num text-[22px] font-light leading-none text-gray-900 dark:text-white",
  meta: "text-[11px] text-gray-500 dark:text-gray-400",
};
