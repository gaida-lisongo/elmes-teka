"use client";

/*
 * Briques locales communes aux cinq pages « Argent » (Liquidités, Créances, Dettes,
 * Fonds, Immobilisations). Dossier privé `_argent` : ignoré par le routage.
 * Elles assemblent le kit partagé (`@/components/console/*`) sans le copier.
 */

import { useMemo, useState, type ReactNode } from "react";

import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import { Empty, Panel, ProgressLine, cx, pillButton, rise, searchInput } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { AngleLeftIcon, AngleRightIcon, PieChartIcon, TrashBinIcon } from "@/icons";
import type { ChartData } from "@/lib/argent/aggregate";
import type { CurrencyLine } from "@/lib/utils/money";

export const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Champs de formulaire : même rendu que les champs TailAdmin, en pilule douce. */
export const fieldClass =
  "h-11 w-full rounded-xl border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
export const textareaClass =
  "w-full rounded-xl border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/* ── Carte héros en dégradé (une par page) ─────────────────────────────── */

export function HeroCard({
  index,
  eyebrow,
  title,
  lines,
  emptyLabel,
  children,
  footer,
  className,
}: {
  index: number;
  eyebrow: string;
  title?: string;
  lines: readonly CurrencyLine[];
  emptyLabel: string;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section
      style={rise(index)}
      className={cx(
        "platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)]",
        className,
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
      <div className="relative flex h-full flex-col">
        <p className="text-sm text-white/75">{eyebrow}</p>
        {title && <p className="mt-0.5 text-sm text-white/60">{title}</p>}
        <div className="num mt-3 text-[38px] font-light leading-none">
          {/* Pas de `signed` sur le dégradé bleu : vert et rouge y sont illisibles (piège du skill). */}
          <MoneyFigure lines={lines} emptyLabel={emptyLabel} secondaryClassName="text-lg" />
        </div>
        {children && <div className="mt-6">{children}</div>}
        {footer && <div className="mt-auto pt-6 text-sm text-white/75">{footer}</div>}
      </div>
    </section>
  );
}

export function HeroTiles({ tiles }: { tiles: Array<{ label: string; lines?: readonly CurrencyLine[]; value?: ReactNode; emptyLabel?: string }> }) {
  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {tiles.map((t) => (
        <div key={t.label} className="min-w-0 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
          <dt className="text-xs text-white/70">{t.label}</dt>
          <dd className="num mt-1 text-[20px] font-light">
            {t.lines ? <MoneyFigure lines={t.lines} emptyLabel={t.emptyLabel ?? "Aucun montant"} secondaryClassName="text-sm" /> : t.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Barre de progression blanche sur le dégradé. */
export function HeroProgress({ percent, left, right }: { percent: number; left: string; right: string }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-sm text-white/80">
        <span>{left}</span>
        <span className="num">{right}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

/* ── Graphique ApexCharts (agrégation serveur) ou état vide ────────────── */

export function ChartPanel({
  index,
  title,
  subtitle,
  chart,
  emptyTitle,
  emptyHint,
  outsideNote,
  className,
}: {
  index: number;
  title: string;
  subtitle: string;
  chart: ChartData | null;
  emptyTitle: string;
  emptyHint: string;
  /** Phrase affichée quand des montants tombent hors de la période (ex. « 2 opérations hors période »). */
  outsideNote?: (n: number) => string;
  className?: string;
}) {
  const has = chart && chart.series.length > 0 && chart.categories.length > 0;
  /* Barre en bleu : le mois en cours s'il a un montant, sinon la plus haute barre de la première série. */
  const currentHasData = chart?.current !== undefined && chart.series.some((s) => s.data[chart.current!] !== 0);
  const first = chart?.series[0]?.data ?? [];
  const highlight = currentHasData ? chart!.current! : first.length ? first.indexOf(Math.max(...first)) : -1;
  const heading = (
    <>
      <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">{title}</h2>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
        {subtitle}
        {has && currentHasData && " · mois en cours en bleu"}
      </p>
    </>
  );
  return (
    <Panel index={index} className={className}>
      {has ? (
        <BarSeriesChart categories={chart.categories} series={chart.series} highlight={highlight} title={heading} />
      ) : (
        <>
          <div className="mb-4">{heading}</div>
          <Empty icon={<PieChartIcon />} title={emptyTitle} hint={emptyHint} />
        </>
      )}
      {chart && chart.outside > 0 && outsideNote && <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">{outsideNote(chart.outside)}</p>}
    </Panel>
  );
}

/* ── Recherche + pagination locale en pilules ──────────────────────────── */

export function SearchField({ id, value, onChange, placeholder, label }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div role="search" className="relative w-full sm:max-w-xs">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
        <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
        <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={searchInput} />
    </div>
  );
}

const PAGE_SIZE = 12;

/** Découpe une liste filtrée en pages ; revient à la page 1 quand la liste change de taille. */
export function usePaged<T>(items: T[], resetKey: string) {
  const [state, setState] = useState({ page: 1, key: resetKey });
  const page = state.key === resetKey ? state.page : 1;
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const slice = useMemo(() => items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), [items, current]);
  return { slice, page: current, totalPages, setPage: (p: number) => setState({ page: p, key: resetKey }) };
}

const roundBtn =
  "flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300";

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <span className="text-xs text-gray-500 dark:text-gray-400">
        Page {page} sur {totalPages}
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Page précédente" className={roundBtn}>
          <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Page suivante" className={roundBtn}>
          <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ── Formulaires en étapes (AGENTS.md § 5) ─────────────────────────────── */

export function Steps({ current, total, title, hint }: { current: number; total: number; title: string; hint: string }) {
  return (
    <div className="mb-5">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Étape {current} sur {total}
      </p>
      <p className="mt-0.5 text-[15px] text-gray-900 dark:text-white">{title}</p>
      <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">{hint}</p>
      <ProgressLine percent={(current / total) * 100} />
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-error-600 dark:text-error-400">
      {message}
    </p>
  );
}

export function StepButtons({ onBack, onNext, nextLabel, loading, loadingLabel = "Enregistrement…" }: { onBack?: () => void; onNext: () => void; nextLabel: string; loading?: boolean; loadingLabel?: string }) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
      {onBack && (
        <button type="button" onClick={onBack} disabled={loading} className={cx(pillButton.ghost, "flex-1 justify-center")}>
          Retour
        </button>
      )}
      <button type="button" onClick={onNext} disabled={loading} aria-busy={loading} className={cx(pillButton.primary, "flex-1 justify-center px-5")}>
        {loading ? loadingLabel : nextLabel}
      </button>
    </div>
  );
}

/** Choix en grandes pastilles (ex. Entrée / Sortie). */
export function ChoiceCards<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: Array<{ value: T; label: string; hint: string }>; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              "min-h-11 rounded-2xl p-3 text-left transition",
              active ? "bg-brand-25 ring-2 ring-inset ring-brand-400 dark:bg-brand-500/15" : "bg-gray-50 ring-1 ring-inset ring-gray-200 hover:bg-gray-100 dark:bg-white/[0.03] dark:ring-white/10",
            )}
          >
            <span className="block text-sm text-gray-900 dark:text-white">{o.label}</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">{o.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ── Fiche détail : lignes « libellé / valeur » ────────────────────────── */

export function DetailList({ rows }: { rows: Array<{ label: string; value: ReactNode; mono?: boolean; hidden?: boolean }> }) {
  return (
    <dl className="grid grid-cols-1 gap-2">
      {rows
        .filter((r) => !r.hidden)
        .map((r) => (
          <div key={r.label} className="rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/[0.03]">
            <dt className="text-xs text-gray-500 dark:text-gray-400">{r.label}</dt>
            <dd className={cx("mt-0.5 break-words text-sm text-gray-900 dark:text-white", r.mono && "font-mono text-[13px]")}>{r.value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function DetailFigure({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="rounded-[20px] bg-brand-25 p-4 dark:bg-white/[0.04]">
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      <p className="num mt-1 text-[34px] font-light leading-none text-gray-900 dark:text-white">{children}</p>
      {note && <div className="mt-2 flex flex-wrap gap-1.5">{note}</div>}
    </div>
  );
}

/* ── Confirmation dans un Drawer (jamais `confirm()` ni modal centré) ──── */

export function ConfirmDrawer({
  isOpen,
  title,
  description,
  confirmLabel,
  tone = "danger",
  icon = <TrashBinIcon />,
  error,
  loading,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "danger" | "brand";
  icon?: ReactNode;
  error?: string;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const danger = tone === "danger";
  return (
    <Drawer isOpen={isOpen} onClose={onCancel} loading={loading} title={title}>
      <div className={cx("flex items-start gap-4 rounded-2xl p-4", danger ? "bg-error-50 dark:bg-error-500/10" : "bg-brand-25 dark:bg-brand-500/10")}>
        <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5", danger ? "text-error-500" : "text-brand-500 dark:text-brand-300")}>{icon}</span>
        <p className={cx("text-sm leading-relaxed", danger ? "text-error-700 dark:text-error-300" : "text-gray-700 dark:text-gray-200")}>{description}</p>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-error-500">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={loading} className={cx(pillButton.ghost, "justify-center")}>
          Annuler
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={cx(
            "inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-medium text-white transition disabled:opacity-50",
            danger ? "bg-error-500 hover:bg-error-600" : "bg-brand-500 hover:bg-brand-600",
          )}
        >
          {loading ? "En cours…" : confirmLabel}
        </button>
      </div>
    </Drawer>
  );
}

/** Bloc d'erreur de chargement (l'action serveur n'a rien renvoyé) : on n'affiche pas de faux zéros. */
export function LoadError({ icon, what }: { icon: ReactNode; what: string }) {
  return <Empty icon={icon} title={`Impossible de charger ${what}`} hint="Rechargez la page. Si le problème persiste, vérifiez votre accès à cet exercice." />;
}
