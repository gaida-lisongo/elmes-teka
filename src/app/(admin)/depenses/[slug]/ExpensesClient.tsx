"use client";

import { exerciceDays } from "@/lib/business/exercice";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Money from "@/components/common/Money";
import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, list, pillButton, rise, type Tone } from "@/components/console/ui";
import { useCurrency } from "@/context/CurrencyContext";
import { CURRENCIES, formCurrency, isCurrency, matchesPreference, type Currency } from "@/lib/utils/money";
import type { ExpenseCategory, ExpensesOverview } from "@/lib/workspace/expenses-overview";
import {
  AngleLeftIcon,
  AngleRightIcon,
  CheckCircleIcon,
  CloseLineIcon,
  DollarLineIcon,
  ListIcon,
  PieChartIcon,
  PlusIcon,
  TaskIcon,
  TimeIcon,
  TrashBinIcon,
} from "@/icons";
import { cancelExpense, createExpense, getPurchaseProducts, listExpenses } from "@/actions/workspace.actions";

/* ── Types ───────────────────────────────────────────────────────────────── */

interface ExpenseLine {
  category?: string;
  nature?: string;
  libelle: string;
  amount: number;
  observation?: string;
  /** Achat de marchandises : article et quantité (facultatifs). */
  productId?: string;
  qte?: number;
}

interface ExpenseItem {
  id: string;
  reference: string;
  lines: ExpenseLine[];
  totalAmount: number;
  currency: string;
  status: string;
  createdAt: string;
  canEdit: boolean;
}

interface ExpensesData {
  summary: {
    pendingCount: number;
    approvedCount: number;
    byCurrency: Array<{ currency: string; amount: number }>;
  };
  items: ExpenseItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface Props {
  slug: string;
  header: { store: { designation: string }; annee: { slug: string; debut?: string; fin?: string } };
  initialData: ExpensesData | null;
  overview: ExpensesOverview | null;
}

type StatusFilter = "" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

/* ── Libellés ────────────────────────────────────────────────────────────── */

const STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "En attente", tone: "warning" },
  APPROVED: { label: "Approuvée", tone: "success" },
  REJECTED: { label: "Rejetée", tone: "error" },
  CANCELLED: { label: "Annulée", tone: "neutral" },
};

const CATEGORY: Record<ExpenseCategory, string> = {
  RENT: "Loyer",
  SALARY: "Salaires",
  UTILITIES: "Eau, électricité et internet",
  TRANSPORT: "Transport",
  TAX: "Taxes",
  PURCHASE: "Achat de marchandises",
  OTHER: "Autres",
};

const NATURE: Record<string, string> = { FIXED: "Charge fixe", VARIABLE: "Charge variable" };

const emptyLine = (): ExpenseLine => ({ category: "OTHER", nature: "VARIABLE", libelle: "", amount: 0, observation: "" });

const lineValid = (l: ExpenseLine) => l.libelle.trim().length >= 2 && Number.isFinite(l.amount) && l.amount > 0;

function plural(n: number, one: string, many: string) {
  return n > 1 ? many : one;
}

function formatDate(iso: string, withTime = true) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

const selectCls =
  "h-11 w-full appearance-none rounded-lg border border-gray-300 bg-white px-3.5 text-sm text-gray-800 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const ghostRound =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200 transition hover:bg-gray-50 disabled:opacity-40 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10";

/* ── Page ────────────────────────────────────────────────────────────────── */

export default function ExpensesClient({ slug, header, initialData, overview }: Props) {
  const router = useRouter();
  const { preference } = useCurrency();
  const [data, setData] = useState<ExpensesData | null>(initialData);
  const [status, setStatus] = useState<StatusFilter>("");
  const [listLoading, startList] = useTransition();
  // La page serveur relit le cookie de devise après router.refresh() : on repart de ses données.
  const [seen, setSeen] = useState(initialData);
  if (seen !== initialData) {
    setSeen(initialData);
    setData(initialData);
    setStatus("");
  }

  /* Création (Drawer en deux étapes) */
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [lines, setLines] = useState<ExpenseLine[]>([emptyLine()]);
  const [currency, setCurrency] = useState<Currency>(formCurrency(preference));
  const [message, setMessage] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [loading, setLoading] = useState(false);
  /* Articles proposés pour un achat de marchandises (chargés à la première ligne « Achat »). */
  const [products, setProducts] = useState<Array<{ id: string; designation: string; code: string }> | null>(null);
  const needsProducts = open && lines.some((l) => l.category === "PURCHASE");
  useEffect(() => {
    if (!needsProducts || products !== null) return;
    let alive = true;
    getPurchaseProducts(slug).then((r) => {
      if (alive) setProducts(r.success ? r.data : []);
    });
    return () => {
      alive = false;
    };
  }, [needsProducts, products, slug]);

  /* Détail et annulation */
  const [detail, setDetail] = useState<ExpenseItem | null>(null);
  const [toCancel, setToCancel] = useState<ExpenseItem | null>(null);
  const [cancelError, setCancelError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(
    (page: number, s: StatusFilter) => {
      startList(async () => {
        const r = await listExpenses(slug, page, "", s);
        if (r.success) setData(r.data);
      });
    },
    [slug]
  );

  const openCreate = () => {
    setOpen(true);
    setStep(1);
    setMessage("");
    setShowErrors(false);
    setLines([emptyLine()]);
    setCurrency(formCurrency(preference));
  };

  const submit = async () => {
    setLoading(true);
    const r = await createExpense(slug, { currency, lines });
    setLoading(false);
    setMessage(r.message);
    if (r.success) {
      setOpen(false);
      setLines([emptyLine()]);
      setCurrency(formCurrency(preference));
      load(1, status);
      router.refresh();
    }
  };

  const confirmCancel = async () => {
    if (!toCancel) return;
    setCancelling(true);
    setCancelError("");
    const r = await cancelExpense(slug, toCancel.id);
    setCancelling(false);
    if (!r.success) {
      setCancelError(r.message);
      return;
    }
    setToCancel(null);
    setDetail(null);
    load(data?.page ?? 1, status);
    router.refresh();
  };

  /* ── Chiffres ── */
  const items: ExpenseItem[] = data?.items ?? [];
  const totalsLines = (data?.summary.byCurrency ?? []).map((x) => ({ amount: x.amount, currency: x.currency }));
  const counts = overview?.statusCounts ?? { PENDING: data?.summary.pendingCount ?? 0, APPROVED: data?.summary.approvedCount ?? 0, REJECTED: 0, CANCELLED: 0 };
  const allCount = counts.PENDING + counts.APPROVED + counts.REJECTED + counts.CANCELLED;
  const decided = counts.APPROVED + counts.REJECTED;
  const approvalRate = decided > 0 ? Math.round((counts.APPROVED / decided) * 100) : 0;
  const byStatus = (s: string) => (overview?.statusTotals ?? []).filter((t) => t.status === s).map((t) => ({ currency: t.currency, amount: t.amount }));

  const series = useMemo(
    () =>
      (overview?.monthly ?? [])
        .filter((s) => matchesPreference(s.currency, preference))
        .map((s) => ({ id: s.currency, label: `Dépenses ${s.currency}`, data: s.data, currency: s.currency })),
    [overview, preference]
  );
  const chartHasData = series.some((s) => s.data.some((v) => v > 0));

  const categoryCurrencies = useMemo(
    () => CURRENCIES.filter((c) => matchesPreference(c, preference) && (overview?.byCategory ?? []).some((r) => r.currency === c && r.amount > 0)),
    [overview, preference]
  );
  const [catPicked, setCatPicked] = useState<Currency | null>(null);
  const catCurrency = categoryCurrencies.find((c) => c === catPicked) ?? categoryCurrencies[0];
  const categories = useMemo(() => {
    const sums = new Map<ExpenseCategory, number>();
    for (const r of overview?.byCategory ?? []) if (r.currency === catCurrency) sums.set(r.category, (sums.get(r.category) ?? 0) + r.amount);
    const rows = [...sums.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const total = rows.reduce((s, [, v]) => s + v, 0);
    return rows.map(([category, amount]) => ({ category, amount, percent: total > 0 ? (amount / total) * 100 : 0 }));
  }, [overview, catCurrency]);

  const exerciseDates =
    overview?.exercise ?? (header.annee.debut && header.annee.fin ? { debut: header.annee.debut, fin: header.annee.fin } : null);

  const drawerTotal = lines.reduce((s, l) => s + (l.amount || 0), 0);
  const step1Valid = lines.length > 0 && lines.every(lineValid);
  const updateLine = (i: number, patch: Partial<ExpenseLine>) => setLines((a) => a.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  const filterOptions: Array<{ value: StatusFilter; label: string; count?: number }> = [
    { value: "", label: "Toutes", count: allCount },
    { value: "PENDING", label: "En attente", count: counts.PENDING },
    { value: "APPROVED", label: "Approuvées", count: counts.APPROVED },
    { value: "REJECTED", label: "Rejetées", count: counts.REJECTED },
    { value: "CANCELLED", label: "Annulées", count: counts.CANCELLED },
  ];

  const newButton = (
    <button type="button" onClick={openCreate} className={pillButton.primary}>
      <span className={pillButton.primaryIcon}>
        <PlusIcon aria-hidden="true" />
      </span>
      Nouvelle dépense
    </button>
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Dépenses" }, { label: `Exercice ${header.annee.slug}` }]}
        eyebrow={header.store.designation}
        title="Dépenses"
        subtitle="Les sorties de caisse de votre boutique, envoyées au gestionnaire pour validation."
        actions={newButton}
      />

      {/* Chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<ListIcon />} label="Dépenses enregistrées" value={allCount.toLocaleString("fr-FR")} hint={`Exercice ${header.annee.slug}`} />
        <StatCard
          index={2}
          icon={<DollarLineIcon />}
          iconColor="warning"
          label="Montant engagé"
          value={<MoneyFigure lines={totalsLines} emptyLabel="Aucun" secondaryClassName="text-base" />}
          hint="En attente et approuvées"
        />
        <StatCard
          index={3}
          icon={<TimeIcon />}
          iconColor="warning"
          label="En attente"
          value={counts.PENDING.toLocaleString("fr-FR")}
          hint={overview && overview.myPending > 0 ? `dont ${overview.myPending} ${plural(overview.myPending, "créée", "créées")} par vous` : "À valider par le gestionnaire"}
        />
        <StatCard index={4} icon={<CheckCircleIcon />} iconColor="success" label="Approuvées" value={counts.APPROVED.toLocaleString("fr-FR")} hint={counts.REJECTED > 0 ? `${counts.REJECTED} ${plural(counts.REJECTED, "rejetée", "rejetées")}` : undefined} />
      </div>

      {/* Bento : héros + histogramme */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <section style={rise(5)} className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <p className="text-sm text-white/75">Exercice {header.annee.slug}</p>
            <h2 className="mt-1 text-[17px] font-normal">Dépenses approuvées</h2>
            <div className="num mt-5 text-[40px] font-light leading-none">
              <MoneyFigure lines={byStatus("APPROVED")} emptyLabel="Aucune" secondaryClassName="text-xl" />
            </div>
            <p className="mt-3 text-sm text-white/75">
              {exerciseDates ? `Du ${exerciceDays(exerciseDates.debut, exerciseDates.fin).debut} au ${exerciceDays(exerciseDates.debut, exerciseDates.fin).fin}` : header.store.designation}
            </p>
            <dl className="mt-auto grid grid-cols-2 gap-3 pt-6">
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <dt className="text-xs text-white/70">En attente</dt>
                <dd className="num mt-1 text-[17px] font-light">
                  <MoneyFigure lines={byStatus("PENDING")} emptyLabel="Aucune" secondaryClassName="text-xs" />
                </dd>
                <dd className="mt-0.5 text-[11px] text-white/60">
                  {counts.PENDING} {plural(counts.PENDING, "dépense", "dépenses")}
                </dd>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <dt className="text-xs text-white/70">Rejetées</dt>
                <dd className="num mt-1 text-[17px] font-light">
                  <MoneyFigure lines={byStatus("REJECTED")} emptyLabel="Aucune" secondaryClassName="text-xs" />
                </dd>
                <dd className="mt-0.5 text-[11px] text-white/60">
                  {counts.REJECTED} {plural(counts.REJECTED, "dépense", "dépenses")}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <Panel index={6} className="lg:col-span-8">
          {chartHasData && overview ? (
            <BarSeriesChart
              categories={overview.months}
              series={series}
              highlight={overview.currentMonth}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Dépenses par mois</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    En attente et approuvées{overview.currentMonth >= 0 ? " · mois en cours en bleu" : ""}
                  </p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Dépenses par mois</h2>
              <Empty
                icon={<PieChartIcon />}
                title={preference === "ALL" ? "Aucune dépense sur cet exercice" : `Aucune dépense en ${preference} sur cet exercice`}
                hint="L'histogramme se remplit à chaque dépense enregistrée."
                action={newButton}
              />
            </>
          )}
        </Panel>
      </div>

      {/* Répartition + taux d'approbation */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel
          index={7}
          className="lg:col-span-8"
          title="Répartition par catégorie"
          subtitle="Lignes en attente et approuvées."
          action={
            categoryCurrencies.length > 1 && catCurrency ? (
              <Segmented value={catCurrency} options={categoryCurrencies.map((c) => ({ value: c, label: c }))} onChange={(v) => setCatPicked(v)} />
            ) : undefined
          }
        >
          {categories.length === 0 || !catCurrency ? (
            <Empty icon={<TaskIcon />} title="Aucune charge à répartir" hint="Choisissez une catégorie (loyer, transport, taxes…) pour chaque ligne : la répartition s'affiche ici." />
          ) : (
            <ul className="flex flex-col gap-4">
              {categories.map((c) => (
                <li key={c.category}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-gray-700 dark:text-gray-200">{CATEGORY[c.category]}</span>
                    <span className="shrink-0 text-gray-900 dark:text-white">
                      <Money amount={c.amount} currency={catCurrency} />
                      <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">{Math.round(c.percent)} %</span>
                    </span>
                  </div>
                  <ProgressLine percent={c.percent} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel index={8} className="lg:col-span-4" title="Taux d'approbation" subtitle="Parmi les dépenses déjà traitées.">
          {decided === 0 ? (
            <Empty icon={<CheckCircleIcon />} title="Rien de traité pour l'instant" hint="Le taux apparaît dès que le gestionnaire approuve ou rejette une dépense." />
          ) : (
            <div className="flex flex-col items-center">
              <RadialStat percent={approvalRate} label="Approuvées" gauge size={240} />
              <p className="-mt-2 text-center text-sm text-gray-500 dark:text-gray-400">
                {counts.APPROVED} {plural(counts.APPROVED, "approuvée", "approuvées")} · {counts.REJECTED} {plural(counts.REJECTED, "rejetée", "rejetées")}
              </p>
            </div>
          )}
        </Panel>
      </div>

      {/* Liste en cartes */}
      <Panel
        index={9}
        title="Toutes les dépenses"
        subtitle={data ? `${data.total} ${plural(data.total, "dépense", "dépenses")}${status ? ` · ${STATUS[status].label.toLowerCase()}` : ""}` : undefined}
      >
        <div className="mb-4">
          <Segmented
            value={status}
            options={filterOptions}
            onChange={(v) => {
              setStatus(v);
              load(1, v);
            }}
          />
        </div>

        <div className={cx("transition-opacity", listLoading && "opacity-60")}>
          {items.length === 0 ? (
            <Empty
              icon={<ListIcon />}
              title={status ? `Aucune dépense ${STATUS[status].label.toLowerCase()}` : preference === "ALL" ? "Aucune dépense" : `Aucune dépense en ${preference}`}
              hint={
                status
                  ? "Changez de filtre pour voir les autres dépenses."
                  : preference === "ALL"
                    ? "Enregistrez une dépense pour garder une vue fiable sur les sorties de caisse."
                    : `Aucune dépense en ${preference} pour cette boutique. Changez de monnaie dans l'en-tête ou enregistrez une dépense.`
              }
              action={status ? undefined : newButton}
            />
          ) : (
            <ul className={list.grid}>
              {items.map((x) => {
                const cfg = STATUS[x.status] ?? STATUS.PENDING;
                const canCancel = x.canEdit && x.status === "PENDING";
                const first = x.lines[0];
                return (
                  <li key={x.id} className={cx(list.card, x.status === "CANCELLED" && "opacity-70")}>
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400 [&_svg]:h-4 [&_svg]:w-4">
                        <DollarLineIcon aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => setDetail(x)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                          {x.reference}
                        </button>
                        <p className={list.sub}>
                          {first ? first.libelle : "Sans libellé"}
                          {x.lines.length > 1 ? ` · +${x.lines.length - 1} ${plural(x.lines.length - 1, "ligne", "lignes")}` : ""}
                        </p>
                      </div>
                      <div className="relative z-10 -mr-1 -mt-1">
                        <ActionMenu
                          label={`Actions pour ${x.reference}`}
                          items={[
                            { label: "Voir le détail", onClick: () => setDetail(x) },
                            {
                              label: "Annuler la dépense",
                              danger: true,
                              hidden: !canCancel,
                              onClick: () => {
                                setCancelError("");
                                setToCancel(x);
                              },
                            },
                          ]}
                        />
                      </div>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div className={list.amount}>{isCurrency(x.currency) ? <Money amount={x.totalAmount} currency={x.currency} /> : x.totalAmount}</div>
                      <StatusPill tone={cfg.tone}>{cfg.label}</StatusPill>
                    </div>
                    <p className={cx(list.meta, "mt-2")}>
                      {formatDate(x.createdAt)}
                      {first?.category ? ` · ${CATEGORY[first.category as ExpenseCategory] ?? "Autres"}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}

          {data && data.totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between gap-3">
              <button type="button" disabled={data.page <= 1 || listLoading} onClick={() => load(data.page - 1, status)} className={ghostRound} aria-label="Page précédente">
                <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">Précédente</span>
              </button>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                Page {data.page} sur {data.totalPages}
              </span>
              <button type="button" disabled={data.page >= data.totalPages || listLoading} onClick={() => load(data.page + 1, status)} className={ghostRound} aria-label="Page suivante">
                <span className="hidden sm:inline">Suivante</span>
                <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </Panel>

      {/* ── Détail d'une dépense ── */}
      <Drawer isOpen={!!detail && !toCancel} onClose={() => setDetail(null)} title={detail ? detail.reference : "Dépense"} description={detail ? `Enregistrée le ${formatDate(detail.createdAt)}` : undefined}>
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Montant total</p>
                <p className="num mt-1 text-[28px] font-light leading-none text-gray-900 dark:text-white">
                  {isCurrency(detail.currency) ? <Money amount={detail.totalAmount} currency={detail.currency} /> : detail.totalAmount}
                </p>
              </div>
              <StatusPill tone={(STATUS[detail.status] ?? STATUS.PENDING).tone}>{(STATUS[detail.status] ?? STATUS.PENDING).label}</StatusPill>
            </div>

            <div>
              <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                {detail.lines.length} {plural(detail.lines.length, "ligne", "lignes")}
              </p>
              <ul className="flex flex-col gap-2">
                {detail.lines.map((l, i) => (
                  <li key={i} className="rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-[15px] text-gray-900 dark:text-white">{l.libelle}</p>
                      <p className="shrink-0 text-sm text-gray-900 dark:text-white">{isCurrency(detail.currency) ? <Money amount={l.amount} currency={detail.currency} /> : l.amount}</p>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusPill tone="brand" dot={false}>
                        {CATEGORY[(l.category ?? "OTHER") as ExpenseCategory] ?? "Autres"}
                      </StatusPill>
                      <StatusPill tone="neutral" dot={false}>
                        {NATURE[l.nature ?? "VARIABLE"] ?? "Charge variable"}
                      </StatusPill>
                    </div>
                    {l.observation && <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{l.observation}</p>}
                  </li>
                ))}
              </ul>
            </div>

            {detail.canEdit && detail.status === "PENDING" && (
              <button
                type="button"
                onClick={() => {
                  setCancelError("");
                  setToCancel(detail);
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-sm text-error-600 ring-1 ring-error-200 transition hover:bg-error-50 dark:bg-white/[0.04] dark:text-error-400 dark:ring-error-500/30"
              >
                <TrashBinIcon aria-hidden="true" className="h-4 w-4" />
                Annuler la dépense
              </button>
            )}
          </div>
        )}
      </Drawer>

      {/* ── Confirmation d'annulation ── */}
      <Drawer isOpen={!!toCancel} onClose={() => setToCancel(null)} loading={cancelling} title="Annuler la dépense ?">
        <div className="flex items-start gap-4 rounded-2xl bg-error-50 p-4 dark:bg-error-500/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-error-500 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
            <TrashBinIcon aria-hidden="true" />
          </span>
          <p className="text-sm leading-relaxed text-error-700 dark:text-error-300">
            La dépense {toCancel?.reference} ne sera plus envoyée au gestionnaire. Elle restera visible comme « Annulée » et ne pourra pas être rétablie.
          </p>
        </div>
        {cancelError && <p className="mt-4 text-sm text-error-500">{cancelError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setToCancel(null)} disabled={cancelling} className={ghostRound}>
            Garder la dépense
          </button>
          <button
            type="button"
            onClick={confirmCancel}
            disabled={cancelling}
            className="inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50"
          >
            {cancelling ? "Annulation…" : "Annuler définitivement"}
          </button>
        </div>
      </Drawer>

      {/* ── Nouvelle dépense : 1. lignes, 2. vérification ── */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Nouvelle dépense" description={header.store.designation} size="lg">
        <div className="space-y-5">
          <div>
            <div className="flex flex-col gap-0.5 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-gray-900 dark:text-white">{step === 1 ? "Étape 1 sur 2 · Lignes de dépense" : "Étape 2 sur 2 · Vérification"}</p>
              <p className="text-gray-500 dark:text-gray-400">{step === 1 ? "Catégories et montants" : "Relisez avant d'envoyer"}</p>
            </div>
            <div className="mt-2">
              <ProgressLine percent={step === 1 ? 50 : 100} />
            </div>
          </div>

          {step === 1 ? (
            <>
              <div>
                <p id="expense-currency-label" className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">
                  Devise de la dépense
                </p>
                <div role="radiogroup" aria-labelledby="expense-currency-label" className="inline-flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/[0.05]">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={currency === c}
                      onClick={() => setCurrency(c)}
                      className={cx(
                        "h-10 min-w-20 rounded-full px-5 text-sm transition",
                        currency === c ? "bg-brand-500 text-white shadow-sm" : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {lines.map((l, i) => {
                  const invalid = showErrors && !lineValid(l);
                  return (
                    <div key={i} className={cx("space-y-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]", invalid && "ring-1 ring-error-300 dark:ring-error-500/40")}>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-700 dark:text-gray-300">Ligne {i + 1}</span>
                        {lines.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Supprimer la ligne ${i + 1}`}
                            onClick={() => setLines((a) => a.filter((_, j) => j !== i))}
                            className="flex h-10 w-10 items-center justify-center rounded-full text-gray-400 transition hover:bg-white hover:text-error-500 dark:hover:bg-white/10"
                          >
                            <TrashBinIcon aria-hidden="true" className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <Label htmlFor={`expense-category-${i}`}>Catégorie de charge</Label>
                          <select id={`expense-category-${i}`} value={l.category ?? "OTHER"} onChange={(e) => updateLine(i, e.target.value === "PURCHASE" ? { category: e.target.value } : { category: e.target.value, productId: undefined, qte: undefined })} className={selectCls}>
                            {(Object.keys(CATEGORY) as ExpenseCategory[]).map((k) => (
                              <option key={k} value={k}>
                                {CATEGORY[k]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <Label htmlFor={`expense-nature-${i}`}>Nature de la charge</Label>
                          <select id={`expense-nature-${i}`} value={l.nature ?? "VARIABLE"} onChange={(e) => updateLine(i, { nature: e.target.value })} className={selectCls}>
                            <option value="FIXED">Charge fixe</option>
                            <option value="VARIABLE">Charge variable</option>
                          </select>
                        </div>
                      </div>
                      {l.category === "PURCHASE" && (
                        <div className="grid grid-cols-1 gap-3 rounded-2xl bg-brand-25 p-3 sm:grid-cols-3 dark:bg-white/[0.04]">
                          <div className="sm:col-span-2">
                            <Label htmlFor={`expense-product-${i}`}>Article acheté (facultatif)</Label>
                            <select
                              id={`expense-product-${i}`}
                              value={l.productId ?? ""}
                              onChange={(e) => updateLine(i, { productId: e.target.value || undefined })}
                              className={selectCls}
                            >
                              <option value="">{products === null ? "Chargement…" : "Choisir un article"}</option>
                              {(products ?? []).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.designation}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <Label htmlFor={`expense-qte-${i}`}>Quantité (facultatif)</Label>
                            <Input id={`expense-qte-${i}`} type="number" min="0" placeholder="0" value={l.qte || ""} onChange={(e) => updateLine(i, { qte: Number(e.target.value) || undefined })} />
                          </div>
                          <p className="text-xs text-gray-500 sm:col-span-3 dark:text-gray-400">Indiquer l&apos;article et la quantité permet de calculer le coût d&apos;achat réel de chaque article pour le dossier de financement.</p>
                        </div>
                      )}
                      <div>
                        <Label htmlFor={`expense-label-${i}`}>Libellé</Label>
                        <Input id={`expense-label-${i}`} placeholder="Ex. Transport, fournitures" value={l.libelle} onChange={(e) => updateLine(i, { libelle: e.target.value })} />
                        {showErrors && l.libelle.trim().length < 2 && <p className="mt-1 text-xs text-error-500">Indiquez un libellé d&apos;au moins 2 caractères.</p>}
                      </div>
                      <div>
                        <Label htmlFor={`expense-amount-${i}`}>{`Montant (${currency})`}</Label>
                        <Input id={`expense-amount-${i}`} type="number" placeholder="Montant" value={l.amount || ""} onChange={(e) => updateLine(i, { amount: Number(e.target.value) })} />
                        {showErrors && !(l.amount > 0) && <p className="mt-1 text-xs text-error-500">Le montant doit être supérieur à 0.</p>}
                      </div>
                      <div>
                        <Label htmlFor={`expense-note-${i}`}>Observation (facultatif)</Label>
                        <Input id={`expense-note-${i}`} placeholder="Précision utile" value={l.observation} onChange={(e) => updateLine(i, { observation: e.target.value })} />
                      </div>
                    </div>
                  );
                })}
                <button type="button" onClick={() => setLines((a) => a.concat(emptyLine()))} className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm text-brand-600 transition hover:bg-brand-25 dark:text-brand-300 dark:hover:bg-white/[0.06]">
                  <PlusIcon aria-hidden="true" className="h-4 w-4" />
                  Ajouter une ligne
                </button>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-brand-25 p-4 dark:bg-white/[0.04]">
                <span className="text-sm text-gray-600 dark:text-gray-300">Total</span>
                <span className="num text-xl font-light text-gray-900 dark:text-white">
                  <Money amount={drawerTotal} currency={currency} />
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!step1Valid) {
                    setShowErrors(true);
                    return;
                  }
                  setShowErrors(false);
                  setMessage("");
                  setStep(2);
                }}
                className={cx(pillButton.primary, "w-full justify-center pl-5")}
              >
                Continuer
              </button>
            </>
          ) : (
            <>
              <ul className="flex flex-col gap-2">
                {lines.map((l, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-gray-900 dark:text-white">{l.libelle}</p>
                      <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                        {CATEGORY[(l.category ?? "OTHER") as ExpenseCategory]} · {NATURE[l.nature ?? "VARIABLE"]}
                        {l.category === "PURCHASE" && l.productId ? ` · ${products?.find((p) => p.id === l.productId)?.designation ?? "Article"}${l.qte ? ` × ${l.qte}` : ""}` : ""}
                        {l.observation ? ` · ${l.observation}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm text-gray-900 dark:text-white">
                      <Money amount={l.amount} currency={currency} />
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between rounded-2xl bg-brand-25 p-4 dark:bg-white/[0.04]">
                <span className="text-sm text-gray-600 dark:text-gray-300">Total à valider par le gestionnaire</span>
                <span className="num text-xl font-light text-gray-900 dark:text-white">
                  <Money amount={drawerTotal} currency={currency} />
                </span>
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button type="button" onClick={() => setStep(1)} disabled={loading} className={cx(ghostRound, "sm:flex-1")}>
                  <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
                  Modifier
                </button>
                <button type="button" disabled={loading || !step1Valid} onClick={submit} className={cx(pillButton.primary, "justify-center pl-5 sm:flex-1")}>
                  {loading ? "Enregistrement…" : "Enregistrer la dépense"}
                </button>
              </div>
            </>
          )}

          {message && (
            <div className="flex items-center gap-2 rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
              <CloseLineIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {message}
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}
