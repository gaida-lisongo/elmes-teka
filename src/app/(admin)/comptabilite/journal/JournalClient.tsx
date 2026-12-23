"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import Money from "@/components/common/Money";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, list, pillButton, searchInput } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { AlertIcon, ArrowDownIcon, ArrowUpIcon, CalenderIcon, DollarLineIcon, DownloadIcon, ListIcon, PieChartIcon, TimeIcon } from "@/icons";
import type { Currency } from "@/lib/utils/money";
import type { ExerciseSummary } from "@/lib/bilan/summary";
import { exportDossierFinancement } from "@/actions/exports.actions";
import FlowChart from "./FlowChart";
import StatementsDrawer from "./StatementsDrawer";
import { DIRECTION_LABEL, OPERATION_TYPES, TYPE_LABEL, TYPE_PLURAL, moduleHref, statusLabel, type Direction, type OperationType } from "./labels";

export interface JournalItem {
  id: string;
  date: string;
  type: OperationType;
  libelle: string;
  montant: number;
  currency: Currency | null;
  rawCurrency: string;
  reference: string;
  shop: string | null;
  direction: Direction;
  status: string | null;
}

interface JournalData {
  items: JournalItem[];
  total: number;
  all: number;
  page: number;
  totalPages: number;
  typeCounts: Record<OperationType, number>;
  sensCounts: Record<Direction, number>;
}

interface Exercice {
  id: string;
  slug: string;
  label: string;
  debut: string;
  fin: string;
}

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const DATE_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;
}

const DIR_STYLE: Record<Direction, { circle: string; amount: string; sign: string }> = {
  IN: { circle: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400", amount: "text-success-700 dark:text-success-400", sign: "+" },
  OUT: { circle: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400", amount: "text-error-700 dark:text-error-400", sign: "−" },
  NONE: { circle: "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-300", amount: "", sign: "" },
};

function DirIcon({ d }: { d: Direction }) {
  return d === "IN" ? <ArrowDownIcon aria-hidden="true" /> : d === "OUT" ? <ArrowUpIcon aria-hidden="true" /> : <TimeIcon aria-hidden="true" />;
}

function Amount({ item, className }: { item: JournalItem; className?: string }) {
  const s = DIR_STYLE[item.direction];
  return (
    <span className={cx(s.amount, className)}>
      {s.sign}
      {item.currency ? <Money amount={item.montant} currency={item.currency} /> : `${item.montant.toLocaleString("fr-FR")} ${item.rawCurrency}`}
    </span>
  );
}

export default function JournalClient({
  data,
  summary,
  loadError,
  canExportDossier,
  filters,
  exercice,
}: {
  data: JournalData | null;
  summary: ExerciseSummary | null;
  loadError: boolean;
  /** Dossier de financement : Business et Premium seulement. */
  canExportDossier: boolean;
  filters: { type: OperationType | ""; sens: Direction | ""; q: string };
  exercice: Exercice | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(filters.q);
  const [open, setOpen] = useState<JournalItem | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [statementsOpen, setStatementsOpen] = useState(false);

  const navigate = (next: Partial<{ type: string; sens: string; q: string; page: number }>) => {
    const v = { type: filters.type as string, sens: filters.sens as string, q: filters.q, page: 1, ...next };
    const params = new URLSearchParams();
    if (exercice) params.set("exercice", exercice.slug);
    if (v.type) params.set("type", v.type);
    if (v.sens) params.set("sens", v.sens);
    if (v.q) params.set("q", v.q);
    if (v.page > 1) params.set("page", String(v.page));
    startTransition(() => router.push(`/comptabilite/journal?${params.toString()}`, { scroll: false }));
  };

  const handlePdfExport = async () => {
    if (!exercice) return;
    setPdfLoading(true);
    setPdfError(null);
    try {
      const result = await exportDossierFinancement(exercice.id);
      if (!result.success) {
        setPdfError(result.message);
        return;
      }
      const blob = new Blob([new Uint8Array(result.data.buffer)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setPdfError("Le dossier PDF n'a pas pu être généré. Réessayez dans un instant.");
    } finally {
      setPdfLoading(false);
    }
  };

  const crumbs = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Journal", href: "/comptabilite/journal" }, ...(exercice ? [{ label: exercice.label }] : [])];

  const header = (
    <PageHeader
      crumbs={crumbs}
      title="Journal"
      subtitle="Toutes les opérations de l'exercice, des plus récentes aux plus anciennes. Chaque montant reste dans la devise où il a été saisi, sans conversion."
      actions={
        <>
          <button type="button" onClick={() => setStatementsOpen(true)} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <DownloadIcon aria-hidden="true" />
            </span>
            États financiers
          </button>
          {exercice && canExportDossier && (
            <button type="button" onClick={handlePdfExport} disabled={pdfLoading} className={cx(pillButton.ghost, "disabled:opacity-50")}>
              {pdfLoading ? "Génération du PDF…" : "Dossier PDF"}
            </button>
          )}
        </>
      }
    />
  );

  const statements = <StatementsDrawer isOpen={statementsOpen} onClose={() => setStatementsOpen(false)} />;

  if (!exercice) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        {header}
        {statements}
        <Panel index={1}>
          <Empty
            icon={<CalenderIcon />}
            title="Aucun exercice à afficher"
            hint="Le journal suit un exercice de gestion. Ouvrez votre exercice pour commencer à enregistrer vos opérations."
            action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Voir les exercices</Link>}
          />
        </Panel>
      </div>
    );
  }

  const typeTotal = data?.all ?? 0;
  const monthsWithData = summary?.monthly.filter((s) => s.revenue.some((v) => v > 0) || s.charges.some((v) => v > 0)) ?? [];
  const now = new Date();
  const inExercise = now >= new Date(exercice.debut) && now <= new Date(exercice.fin);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {header}
      {statements}

      {pdfError && (
        <p role="alert" className="platform-rise flex items-center gap-3 rounded-[20px] bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300 [&_svg]:h-5 [&_svg]:w-5">
          <AlertIcon aria-hidden="true" />
          {pdfError}
        </p>
      )}

      {/* 1. Résumé : chiffres clés (règles de src/lib/business/rules.ts) */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard index={1} icon={<DollarLineIcon />} iconColor="success" label="Recettes" value={<MoneyFigure lines={summary.revenue} />} hint={plural(summary.revenueCount, "vente confirmée, payée ou livrée", "ventes confirmées, payées ou livrées")} />
          <StatCard index={2} icon={<ListIcon />} iconColor="warning" label="Charges" value={<MoneyFigure lines={summary.charges} />} hint={plural(summary.chargeCount, "dépense approuvée", "dépenses approuvées")} />
          <StatCard index={3} icon={<PieChartIcon />} label="Résultat" value={<MoneyFigure lines={summary.result} signed />} hint="Recettes moins charges" href={`/comptabilite/cloture?exercice=${exercice.slug}`} />
          <StatCard
            index={4}
            icon={<TimeIcon />}
            iconColor="warning"
            label="Ventes en attente"
            value={<MoneyFigure lines={summary.pendingRevenue} emptyLabel="Aucune" />}
            hint={`Hors totaux · ${plural(summary.pendingExpenseCount, "dépense", "dépenses")} en attente aussi`}
          />
        </div>
      )}

      {/* 2. Graphique + répartition */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8">
          {summary && monthsWithData.length > 0 ? (
            <FlowChart
              months={summary.months}
              series={monthsWithData}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Recettes et charges par mois</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    {exercice.label} · une devise à la fois{inExercise ? "" : " · exercice terminé ou à venir"}
                  </p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Recettes et charges par mois</h2>
              <Empty icon={<PieChartIcon />} title="Rien à tracer pour l'instant" hint="Le graphique se remplit avec les ventes confirmées, payées ou livrées et les dépenses approuvées de l'exercice." />
            </>
          )}
        </Panel>

        <Panel index={6} className="lg:col-span-4" title="Écritures par type" subtitle={plural(typeTotal, "écriture dans l'exercice", "écritures dans l'exercice")}>
          {typeTotal === 0 ? (
            <Empty icon={<ListIcon />} title="Aucune écriture" hint="Chaque vente, dépense ou mouvement d'argent apparaîtra ici." />
          ) : (
            <ul className="flex flex-col gap-1">
              {OPERATION_TYPES.map((t) => {
                const n = data?.typeCounts[t] ?? 0;
                const active = filters.type === t;
                return (
                  <li key={t}>
                    <button
                      type="button"
                      onClick={() => navigate({ type: active ? "" : t })}
                      aria-pressed={active}
                      className={cx("w-full rounded-2xl px-3 py-2.5 text-left transition hover:bg-gray-50 dark:hover:bg-white/[0.04]", active && "bg-brand-25 dark:bg-white/[0.06]")}
                    >
                      <span className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-gray-800 dark:text-gray-200">{TYPE_PLURAL[t]}</span>
                        <span className="num text-gray-500 dark:text-gray-400">{n.toLocaleString("fr-FR")}</span>
                      </span>
                      <span className="mt-1.5 block">
                        <ProgressLine percent={(n / typeTotal) * 100} tone={active ? "brand" : "info"} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      {/* 3. Liste détaillée en cartes */}
      <Panel index={7} title="Écritures" subtitle={data ? plural(data.total, "écriture affichée", "écritures affichées") : undefined}>
        <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <form
            role="search"
            className="relative w-full xl:max-w-xs"
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ q: search.trim() });
            }}
          >
            <label htmlFor="journal-recherche" className="sr-only">
              Rechercher une écriture
            </label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input id="journal-recherche" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Libellé, référence ou boutique" className={searchInput} />
          </form>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Segmented<string>
              value={filters.type}
              onChange={(v) => navigate({ type: v })}
              options={[{ value: "", label: "Tout", count: typeTotal }, ...OPERATION_TYPES.filter((t) => (data?.typeCounts[t] ?? 0) > 0).map((t) => ({ value: t, label: TYPE_PLURAL[t], count: data?.typeCounts[t] }))]}
            />
            <Segmented<string>
              value={filters.sens}
              onChange={(v) => navigate({ sens: v })}
              options={[
                { value: "", label: "Tous sens" },
                { value: "IN", label: "Entrées", count: data?.sensCounts.IN },
                { value: "OUT", label: "Sorties", count: data?.sensCounts.OUT },
                { value: "NONE", label: "À régler", count: data?.sensCounts.NONE },
              ]}
            />
          </div>
        </div>

        <div className={cx("transition-opacity", pending && "opacity-60")}>
          {loadError ? (
            <Empty icon={<AlertIcon />} title="Le journal n'a pas pu être chargé" hint="Réessayez dans un instant. Si le problème continue, vérifiez que votre exercice est bien payé." action={<button type="button" onClick={() => router.refresh()} className={pillButton.ghost}>Réessayer</button>} />
          ) : !data || data.items.length === 0 ? (
            filters.type || filters.sens || filters.q ? (
              <Empty icon={<ListIcon />} title="Aucune écriture ne correspond" hint="Changez de filtre ou effacez la recherche pour revoir toutes les écritures." action={<button type="button" onClick={() => { setSearch(""); navigate({ type: "", sens: "", q: "" }); }} className={pillButton.ghost}>Tout afficher</button>} />
            ) : (
              <Empty icon={<ListIcon />} title="Le journal est vide" hint="Les ventes, dépenses et opérations d'argent de cet exercice apparaîtront ici dès qu'elles seront enregistrées." action={<Link href={`/liquidites/${exercice.slug}`} className={pillButton.ghost}>Aller aux liquidités</Link>} />
            )
          ) : (
            <ul className={list.grid}>
              {data.items.map((item) => {
                const st = statusLabel(item.status ?? undefined);
                return (
                  <li key={item.id} className={list.card}>
                    <div className="flex items-start gap-3">
                      <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-4 [&_svg]:w-4", DIR_STYLE[item.direction].circle)}>
                        <DirIcon d={item.direction} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => setOpen(item)} className={cx(list.title, list.stretched, "block w-full text-left")}>
                          {item.libelle}
                        </button>
                        <p className={list.sub}>{[item.shop, item.libelle.includes(item.reference) ? null : item.reference].filter(Boolean).join(" · ") || "Boutique non renseignée"}</p>
                      </div>
                    </div>
                    <p className={cx(list.amount, "mt-4 text-[20px]")}>
                      <Amount item={item} />
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <StatusPill tone="neutral" dot={false}>{TYPE_LABEL[item.type]}</StatusPill>
                      {st && st.tone !== "success" && <StatusPill tone={st.tone}>{st.label}</StatusPill>}
                      <span className={cx(list.meta, "ml-auto")}>{DATE.format(new Date(item.date))}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {data && data.totalPages > 1 && (
          <nav aria-label="Pagination du journal" className="mt-6 flex items-center justify-center gap-3">
            <button type="button" disabled={data.page <= 1} onClick={() => navigate({ page: data.page - 1 })} className={cx(pillButton.ghost, "disabled:opacity-40")}>
              Précédent
            </button>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Page {data.page} sur {data.totalPages}
            </span>
            <button type="button" disabled={data.page >= data.totalPages} onClick={() => navigate({ page: data.page + 1 })} className={cx(pillButton.ghost, "disabled:opacity-40")}>
              Suivant
            </button>
          </nav>
        )}
      </Panel>

      <Drawer isOpen={open !== null} onClose={() => setOpen(null)} title={open?.libelle ?? "Écriture"} description={open ? `${TYPE_LABEL[open.type]} · ${open.reference}` : undefined}>
        {open && <EntryDetail item={open} slug={exercice.slug} />}
      </Drawer>
    </div>
  );
}

function EntryDetail({ item, slug }: { item: JournalItem; slug: string }) {
  const st = statusLabel(item.status ?? undefined);
  const href = moduleHref(item.type, slug);
  const rows: Array<[string, React.ReactNode]> = [
    ["Date", <span key="d" className="first-letter:uppercase">{DATE_LONG.format(new Date(item.date))}</span>],
    ["Type", TYPE_LABEL[item.type]],
    ["Sens", DIRECTION_LABEL[item.direction]],
    ["Référence", item.reference],
    ["Boutique", item.shop ?? "Non renseignée"],
    ["Devise", item.rawCurrency],
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-[22px] bg-gray-50 p-5 dark:bg-white/[0.04]">
        <p className="text-sm text-gray-500 dark:text-gray-400">Montant</p>
        <p className="num mt-1 text-[34px] font-light leading-none text-gray-900 dark:text-white">
          <Amount item={item} />
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <StatusPill tone={item.direction === "IN" ? "success" : item.direction === "OUT" ? "error" : "neutral"}>{DIRECTION_LABEL[item.direction]}</StatusPill>
          {st && <StatusPill tone={st.tone}>{st.label}</StatusPill>}
        </div>
      </div>

      {item.status === "PENDING" && (
        <p className="rounded-2xl bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">
          {item.type === "COMMANDE" ? "Cette vente est en attente : elle n'est pas encore comptée dans les recettes." : "Cette dépense est en attente de validation : elle n'est pas encore comptée dans les charges."}
        </p>
      )}

      <dl className="divide-y divide-gray-100 dark:divide-white/[0.06]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 py-3 text-sm">
            <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
            <dd className="min-w-0 text-right text-gray-900 dark:text-white">{v}</dd>
          </div>
        ))}
      </dl>

      {href && (
        <Link href={href} className={cx(pillButton.ghost, "justify-center")}>
          Ouvrir le module {TYPE_PLURAL[item.type].toLowerCase()}
        </Link>
      )}
    </div>
  );
}
