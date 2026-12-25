"use client";

import { exerciceDays } from "@/lib/business/exercice";
import { type FormEvent, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import CustomerSearch, { type CustomerResult } from "@/components/auth/CustomerSearch";
import ProductSearch, { type ProductResult } from "@/components/auth/ProductSearch";
import { createSale, cancelSale, listSales } from "@/actions/workspace.actions";
import { getInvoiceData, type InvoiceData } from "@/actions/invoice.actions";
import Money from "@/components/common/Money";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, ProgressLine, StatusPill, cx, list, pillButton, rise, searchInput, type Tone } from "@/components/console/ui";
import { useCurrency } from "@/context/CurrencyContext";
import { CURRENCIES, formCurrency, isCurrency, type Currency } from "@/lib/utils/money";
import type { SalesInsights } from "@/lib/sales/insights";
import {
  AlertIcon,
  AngleLeftIcon,
  AngleRightIcon,
  BoxIcon,
  CheckCircleIcon,
  CloseLineIcon,
  DollarLineIcon,
  DownloadIcon,
  PieChartIcon,
  PlusIcon,
  TaskIcon,
  TrashBinIcon,
  UserIcon,
} from "@/icons";
import { printInvoice } from "./invoice-print";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */
interface SaleItem {
  id: string;
  reference: string;
  customerName: string;
  phone: string;
  totalAmount: number;
  currency: string;
  status: string;
  cancellationStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  cancellationReason: string;
  productCount: number;
  createdAt: string;
}

interface SalesData {
  summary: {
    confirmedCount: number;
    cancelledCount: number;
    byCurrency: Array<{ currency: string; count: number; amount: number; average: number }>;
  };
  items: SaleItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface Header {
  store: { id: string; designation: string; reference: string };
  annee: { id: string; slug: string; debut: string; fin: string };
}

interface Query {
  page: number;
  search: string;
  status: string;
}

interface Props {
  slug: string;
  header: Header;
  initialSales: SalesData | null;
  insights: SalesInsights | null;
  initialQuery: Query;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */
const STATUS: Record<string, { label: string; tone: Tone }> = {
  CONFIRMED: { label: "Confirmée", tone: "success" },
  PAID: { label: "Payée", tone: "success" },
  DELIVERED: { label: "Livrée", tone: "success" },
  CANCELLED: { label: "Annulée", tone: "error" },
  PENDING: { label: "En attente", tone: "warning" },
};

const STATUS_FILTERS = [
  { value: "", label: "Tous les statuts" },
  { value: "CONFIRMED", label: "Confirmées" },
  { value: "PAID", label: "Payées" },
  { value: "DELIVERED", label: "Livrées" },
  { value: "PENDING", label: "En attente" },
  { value: "CANCELLED", label: "Annulées" },
];

const selectCls =
  "h-11 w-full appearance-none rounded-full bg-gray-50 pl-4 pr-9 text-sm text-gray-700 outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand-400 dark:bg-white/[0.05] dark:text-gray-200 sm:w-auto";

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** Les actions renvoient parfois un code technique (« SALER_SESSION_REQUIRED ») : jamais affiché tel quel. */
const readable = (msg: string | undefined, fallback: string) => (!msg || /^[A-Z_]+$/.test(msg) ? fallback : msg);
const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

function StepIndicator({ step, steps }: { step: number; steps: Array<{ label: string; hint: string }> }) {
  const current = steps[step - 1];
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>
          Étape {step} sur {steps.length}
        </span>
        <span className="num">{Math.round((step / steps.length) * 100)}%</span>
      </div>
      <div className="mt-2">
        <ProgressLine percent={(step / steps.length) * 100} />
      </div>
      <ol className="mt-4 flex flex-wrap gap-2">
        {steps.map((s, i) => (
          <li
            key={s.label}
            className={cx(
              "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs",
              i + 1 === step
                ? "bg-brand-500 text-white"
                : i + 1 < step
                  ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
                  : "bg-gray-100 text-gray-500 dark:bg-white/[0.05] dark:text-gray-400",
            )}
          >
            <span className="num">{i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>
      <h3 className="mt-4 text-[17px] font-normal text-gray-900 dark:text-white">{current.label}</h3>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{current.hint}</p>
    </div>
  );
}

const SALE_STEPS = [
  { label: "Client", hint: "Recherchez le client ou créez-le s'il n'existe pas encore." },
  { label: "Articles", hint: "Choisissez la devise puis ajoutez les articles vendus." },
  { label: "Validation", hint: "Vérifiez le récapitulatif avant d'enregistrer la vente." },
];

const roundBtn =
  "flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300";

/* ------------------------------------------------------------------ */
/*  Main component                                                    */
/* ------------------------------------------------------------------ */
export default function SalesClient({ slug, header, initialSales, insights, initialQuery }: Props) {
  const router = useRouter();
  const { preference } = useCurrency();

  // Data (la page serveur relit le cookie de devise après router.refresh())
  const [data, setData] = useState<SalesData | null>(initialSales);
  const [seen, setSeen] = useState(initialSales);
  if (seen !== initialSales) {
    setSeen(initialSales);
    setData(initialSales);
  }

  // Filtres de la liste (rechargés par l'action listSales, périmètre vérifié côté serveur)
  const [query, setQuery] = useState<Query>(initialQuery);
  const [searchInputValue, setSearchInputValue] = useState(initialQuery.search);
  const [listLoading, setListLoading] = useState(false);

  // Devise de la vente : présélectionnée selon la préférence, modifiable par vente
  const [saleCurrency, setSaleCurrency] = useState<Currency>(formCurrency(preference));

  // Drawer nouvelle vente
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [customer, setCustomer] = useState<CustomerResult | null>(null);
  const [lines, setLines] = useState<
    Array<{ productId: string; designation: string; code: string; quantity: number; max: number; price: number; currency: string }>
  >([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Détail d'une vente (Drawer) : lignes chargées par getInvoiceData
  const [detail, setDetail] = useState<SaleItem | null>(null);
  const [detailData, setDetailData] = useState<InvoiceData | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);

  // Demande d'annulation (validée par le patron)
  const [cancelTarget, setCancelTarget] = useState<SaleItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [notice, setNotice] = useState("");

  // Facture
  const [downloadingInvoice, setDownloadingInvoice] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState("");

  /* ---- refresh data ---- */
  const load = useCallback(
    async (q: Query) => {
      setListLoading(true);
      const r = await listSales(slug, q.page, q.search, q.status);
      setListLoading(false);
      if (r.success) setData(r.data);
    },
    [slug],
  );

  const refreshData = useCallback(async () => {
    await load(query);
    // Agrégations (graphique, chiffres du jour) recalculées côté serveur.
    router.refresh();
  }, [load, query, router]);

  const applyQuery = (changes: Partial<Query>) => {
    const next = { ...query, ...changes };
    setQuery(next);
    load(next);
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    applyQuery({ search: searchInputValue.trim(), page: 1 });
  };

  /* ---- nouvelle vente ---- */
  const addProduct = useCallback(
    (p: ProductResult) => {
      const price = p.price?.find((x) => x.currency === saleCurrency);
      if (!price || p.quantity < 1) return;
      setLines((prev) =>
        prev.some((l) => l.productId === p.id)
          ? prev
          : [...prev, { productId: p.id, designation: p.designation, code: p.code, quantity: 1, max: p.quantity, price: price.amount, currency: price.currency }],
      );
    },
    [saleCurrency],
  );

  const changeSaleCurrency = (c: Currency) => {
    if (c === saleCurrency) return;
    setSaleCurrency(c);
    // Les prix sont propres à chaque devise : le panier repart de zéro, sans conversion.
    setLines([]);
    setMessage("");
  };

  const updateQty = useCallback((index: number, qty: number) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, quantity: Math.max(1, Math.min(qty, l.max)) } : l)));
  }, []);

  const removeLine = useCallback((index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const submit = async () => {
    if (!customer) return;
    setLoading(true);
    const r = await createSale(slug, {
      customerId: customer.id,
      currency: saleCurrency,
      lines: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
    });
    setLoading(false);
    setMessage(r.message);
    if (r.success) {
      setOpen(false);
      setNotice(r.message);
      refreshData();
    }
  };

  const resetDrawer = () => {
    setSaleCurrency(formCurrency(preference));
    setStep(1);
    setCustomer(null);
    setLines([]);
    setMessage("");
  };

  const openNewSale = () => {
    resetDrawer();
    setOpen(true);
  };

  /* ---- détail ---- */
  const openDetail = async (sale: SaleItem) => {
    setDetail(sale);
    setDetailData(null);
    setDetailError("");
    setDetailLoading(true);
    const r = await getInvoiceData(sale.id);
    setDetailLoading(false);
    if (r.success && r.data) setDetailData(r.data);
    else setDetailError(readable(r.message, "Détail indisponible pour le moment. Réessayez ou reconnectez-vous."));
  };

  /* ---- annulation ---- */
  const openCancel = (sale: SaleItem) => {
    setDetail(null);
    setCancelReason("");
    setCancelError("");
    setCancelTarget(sale);
  };

  const submitCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    const r = await cancelSale(slug, cancelTarget.id, cancelReason);
    setCancelLoading(false);
    if (!r.success) return setCancelError(r.message);
    setCancelTarget(null);
    setNotice(r.message);
    refreshData();
  };

  /* ---- facture (impression / PDF) ---- */
  const handleDownloadInvoice = async (saleId: string) => {
    setInvoiceError("");
    setDownloadingInvoice(saleId);
    const r = await getInvoiceData(saleId);
    setDownloadingInvoice(null);
    if (!r.success || !r.data) return setInvoiceError(readable(r.message, "Facture indisponible pour le moment. Réessayez ou reconnectez-vous."));
    printInvoice(r.data);
  };

  /* ---- computed ---- */
  const items: SaleItem[] = data?.items ?? [];
  const summary = data?.summary;
  // Synthèse calculée côté serveur sur la monnaie de travail : un total par devise.
  const revenueLines = (summary?.byCurrency ?? []).map((x) => ({ amount: x.amount, currency: x.currency }));
  const basketLines = (summary?.byCurrency ?? [])
    .filter((x) => x.count > 0)
    // Panier moyen calculé et arrondi côté serveur dans la devise (USD au centime), jamais à l'unité ici.
    .map((x) => ({ amount: x.average, currency: x.currency }));
  const linesTotal = lines.reduce((s, l) => s + l.quantity * l.price, 0);

  const monthEnd = insights ? (insights.currentMonth >= 0 ? insights.currentMonth : insights.months.length - 1) : -1;
  const lastSix = <T,>(arr: T[]) => arr.slice(Math.max(0, monthEnd - 5), monthEnd + 1);
  const countBars = insights && insights.monthlyCount.some((v) => v > 0) ? lastSix(insights.monthlyCount) : undefined;
  const series = (insights?.monthly ?? []).map((s) => ({ id: s.currency, label: `Ventes ${s.currency}`, data: s.data, currency: s.currency }));
  const chartHasData = series.some((s) => s.data.some((v) => v > 0));
  const revenueBars = series.length === 1 && chartHasData ? lastSix(series[0].data) : undefined;
  const pending = insights?.pendingCancellations ?? 0;
  const filtered = Boolean(query.search || query.status);

  const saleMenu = (x: SaleItem) => {
    const cancelled = x.status === "CANCELLED";
    return (
      <ActionMenu
        label={`Actions pour la vente ${x.reference}`}
        items={[
          { label: "Voir le détail", onClick: () => openDetail(x) },
          { label: downloadingInvoice === x.id ? "Préparation de la facture…" : "Télécharger la facture", onClick: () => handleDownloadInvoice(x.id), disabled: downloadingInvoice === x.id },
          {
            label: x.cancellationStatus === "REJECTED" ? "Annulation refusée, redemander" : "Demander l'annulation",
            onClick: () => openCancel(x),
            danger: true,
            hidden: cancelled || x.cancellationStatus === "PENDING",
            title: x.cancellationStatus === "REJECTED" ? "Le patron a refusé la dernière demande" : undefined,
          },
        ]}
      />
    );
  };

  /* ---- render ---- */
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <DashboardRealtimeUpdater resource="commandes" event="commande.created" onEvent={refreshData} />

      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Ventes" }, { label: `Exercice ${header.annee.slug}` }]}
        eyebrow={header.store.designation}
        title="Ventes"
        subtitle={`Exercice du ${exerciceDays(header.annee.debut, header.annee.fin, "long").debut} au ${exerciceDays(header.annee.debut, header.annee.fin, "long").fin}.`}
        actions={
          <button type="button" onClick={openNewSale} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouvelle vente
          </button>
        }
      />

      {(notice || invoiceError) && (
        <div
          role="status"
          className={cx(
            "platform-rise flex items-start justify-between gap-3 rounded-[20px] px-4 py-3 text-sm",
            invoiceError ? "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400" : "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400",
          )}
        >
          <span>{invoiceError || notice}</span>
          <button
            type="button"
            aria-label="Fermer le message"
            onClick={() => {
              setNotice("");
              setInvoiceError("");
            }}
            className="-my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white/60 dark:hover:bg-white/10"
          >
            <CloseLineIcon className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Chiffres de l'exercice (monnaie de travail) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<TaskIcon />} label="Ventes enregistrées" value={(summary?.confirmedCount ?? 0).toLocaleString("fr-FR")} hint="Confirmées, payées ou livrées" bars={countBars} />
        <StatCard index={2} icon={<DollarLineIcon />} iconColor="success" label="Chiffre d'affaires" value={<MoneyFigure lines={revenueLines} emptyLabel="Aucune vente" />} hint="Ventes confirmées, payées ou livrées" bars={revenueBars} />
        <StatCard index={3} icon={<PieChartIcon />} label="Panier moyen" value={<MoneyFigure lines={basketLines} emptyLabel="Aucune vente" />} hint="Par vente, dans sa devise" />
        <StatCard
          index={4}
          icon={<CloseLineIcon />}
          iconColor="error"
          label="Ventes annulées"
          value={(summary?.cancelledCount ?? 0).toLocaleString("fr-FR")}
          hint={pending > 0 ? `${pending} ${plural(pending, "demande en attente du patron", "demandes en attente du patron")}` : undefined}
        />
      </div>

      {/* Bento : histogramme + carte héros du jour */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8">
          {chartHasData && insights ? (
            <BarSeriesChart
              categories={insights.months}
              series={series}
              highlight={insights.currentMonth}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Chiffre d&apos;affaires par mois</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    Exercice {header.annee.slug}
                    {insights.currentMonth >= 0 ? " · mois en cours en bleu" : ""}
                  </p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Chiffre d&apos;affaires par mois</h2>
              <Empty
                icon={<BoxIcon />}
                title="Aucune vente sur cet exercice"
                hint="L'histogramme se remplit à chaque vente enregistrée dans votre boutique."
                action={
                  <button type="button" onClick={openNewSale} className="text-sm text-brand-600 hover:underline dark:text-brand-300">
                    Enregistrer une vente
                  </button>
                }
              />
            </>
          )}
        </Panel>

        <section
          style={rise(6)}
          className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <p className="text-sm text-white/75">Aujourd&apos;hui · {header.store.designation}</p>
            <h2 className="mt-1 text-[17px] font-normal">Ventes du jour</h2>
            <div className="num mt-5 text-[40px] font-light leading-none">
              <MoneyFigure lines={insights?.today.revenue ?? []} emptyLabel="Aucune vente" secondaryClassName="text-xl" />
            </div>
            <p className="mt-3 text-sm text-white/75">
              {(insights?.today.count ?? 0) === 0
                ? "Aucune vente enregistrée pour le moment."
                : `${insights!.today.count} ${plural(insights!.today.count, "vente enregistrée", "ventes enregistrées")}`}
            </p>
            <div className="mt-auto pt-6">
              {insights && (
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <div className="flex items-center justify-between text-xs text-white/75">
                  <span>Exercice {header.annee.slug}</span>
                  <span className="num">{insights.progress}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
                  <div className="h-full rounded-full bg-white" style={{ width: `${insights.progress}%` }} />
                </div>
                <p className="mt-2 text-[11px] text-white/70">
                  {insights.daysLeft} {plural(insights.daysLeft, "jour restant", "jours restants")} · fin le {exerciceDays(header.annee.debut, header.annee.fin, "long").fin}
                </p>
              </div>
              )}
              <button
                type="button"
                onClick={openNewSale}
                className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-medium text-brand-600 transition hover:bg-white/90"
              >
                <PlusIcon aria-hidden="true" className="h-4 w-4" />
                Nouvelle vente
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Liste des ventes + articles les plus vendus */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel
          index={7}
          className="lg:col-span-8"
          title="Ventes de la boutique"
          subtitle={`${data?.total ?? 0} ${plural(data?.total ?? 0, "vente", "ventes")}${filtered ? " correspondant aux filtres" : ""}`}
        >
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <form onSubmit={submitSearch} role="search" className="relative flex-1">
              <label htmlFor="ventes-recherche" className="sr-only">
                Rechercher une vente par référence
              </label>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <input id="ventes-recherche" value={searchInputValue} onChange={(e) => setSearchInputValue(e.target.value)} placeholder="Référence de la vente" className={searchInput} />
            </form>
            <label className="relative inline-flex">
              <span className="sr-only">Statut des ventes</span>
              <select value={query.status} onChange={(e) => applyQuery({ status: e.target.value, page: 1 })} className={selectCls}>
                {STATUS_FILTERS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </label>
          </div>

          {items.length === 0 ? (
            <Empty
              icon={<TaskIcon />}
              title={filtered ? "Aucune vente ne correspond" : preference === "ALL" ? "Aucune vente" : `Aucune vente en ${preference}`}
              hint={
                filtered
                  ? "Essayez une autre référence ou un autre statut."
                  : preference === "ALL"
                    ? "Enregistrez votre première vente pour suivre vos recettes."
                    : `Aucune vente en ${preference} pour cette boutique. Changez de monnaie dans l'en-tête ou enregistrez une vente.`
              }
              action={
                filtered ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInputValue("");
                      applyQuery({ search: "", status: "", page: 1 });
                    }}
                    className="text-sm text-brand-600 hover:underline dark:text-brand-300"
                  >
                    Effacer les filtres
                  </button>
                ) : (
                  <button type="button" onClick={openNewSale} className={cx(pillButton.primary, "pl-5")}>
                    Nouvelle vente
                  </button>
                )
              }
            />
          ) : (
            <ul className={cx("grid grid-cols-1 gap-3 md:grid-cols-2", listLoading && "opacity-60")}>
              {items.map((x) => {
                const st = STATUS[x.status] ?? { label: x.status, tone: "neutral" as Tone };
                return (
                  <li key={x.id} className={cx(list.card, "hover:z-20 focus-within:z-20")}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={x.customerName || x.reference} seed={x.id} />
                        <div className="min-w-0">
                          <button type="button" onClick={() => openDetail(x)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                            {x.customerName || "Client sans nom"}
                          </button>
                          <p className={list.sub}>
                            {x.reference} · {x.productCount} {plural(x.productCount, "article", "articles")}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-10 -mr-1 -mt-1">{saleMenu(x)}</div>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <p className={cx(list.amount, x.status === "CANCELLED" && "text-gray-400 line-through dark:text-gray-500")}>
                        {isCurrency(x.currency) ? <Money amount={x.totalAmount} currency={x.currency} /> : x.totalAmount}
                      </p>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {x.status !== "CANCELLED" && x.cancellationStatus === "PENDING" && <StatusPill tone="warning">Annulation demandée</StatusPill>}
                        {x.status !== "CANCELLED" && x.cancellationStatus === "REJECTED" && <StatusPill tone="neutral">Annulation refusée</StatusPill>}
                        <StatusPill tone={st.tone}>{st.label}</StatusPill>
                      </div>
                    </div>
                    <p className={cx(list.meta, "mt-2")}>{fmtDateTime(x.createdAt)}</p>
                  </li>
                );
              })}
            </ul>
          )}

          {data && data.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                Page {data.page} sur {data.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" disabled={data.page <= 1 || listLoading} onClick={() => applyQuery({ page: data.page - 1 })} aria-label="Page précédente" className={roundBtn}>
                  <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
                </button>
                <button type="button" disabled={data.page >= data.totalPages || listLoading} onClick={() => applyQuery({ page: data.page + 1 })} aria-label="Page suivante" className={roundBtn}>
                  <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </Panel>

        <Panel index={8} className="lg:col-span-4" title="Articles les plus vendus" subtitle="Sur l'exercice, par quantité.">
          {!insights || insights.topProducts.length === 0 ? (
            <Empty icon={<BoxIcon />} title="Aucun article vendu" hint="Le classement apparaît dès la première vente de l'exercice." />
          ) : (
            <ol className="flex flex-col gap-2">
              {insights.topProducts.map((p, i) => (
                <li key={`${p.productId}-${p.currency}`} className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <span className="w-4 shrink-0 text-center text-xs tabular-nums text-gray-400">{i + 1}</span>
                  <Avatar name={p.designation} seed={p.productId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-gray-900 dark:text-white">{p.designation}</p>
                    <p className={list.meta}>
                      {p.quantity.toLocaleString("fr-FR")} {plural(p.quantity, "vendu", "vendus")}
                      {p.code ? ` · ${p.code}` : ""}
                    </p>
                  </div>
                  <p className="num shrink-0 text-sm text-gray-900 dark:text-white">
                    <Money amount={p.revenue} currency={p.currency} />
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      {/* ================================================================ */}
      {/*  Drawer — Détail d'une vente                                     */}
      {/* ================================================================ */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail ? `Vente ${detail.reference}` : "Vente"} description={detail ? fmtDateTime(detail.createdAt) : undefined} size="xl">
        {detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={(STATUS[detail.status] ?? { tone: "neutral" as Tone }).tone}>{STATUS[detail.status]?.label ?? detail.status}</StatusPill>
              {detail.status !== "CANCELLED" && detail.cancellationStatus === "PENDING" && <StatusPill tone="warning">Annulation demandée</StatusPill>}
              {detail.status !== "CANCELLED" && detail.cancellationStatus === "REJECTED" && <StatusPill tone="neutral">Annulation refusée</StatusPill>}
            </div>

            <div className="rounded-[20px] bg-brand-25 p-4 dark:bg-white/[0.04]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total de la vente</p>
              <p className="num mt-1 text-[34px] font-light leading-none text-gray-900 dark:text-white">
                {isCurrency(detail.currency) ? <Money amount={detail.totalAmount} currency={detail.currency} /> : detail.totalAmount}
              </p>
            </div>

            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <li className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300 [&_svg]:h-4 [&_svg]:w-4">
                  <UserIcon />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Client</p>
                  <p className="truncate text-sm text-gray-900 dark:text-white">{detail.customerName || "—"}</p>
                  {detail.phone && <p className="truncate text-xs text-gray-500 dark:text-gray-400">{detail.phone}</p>}
                </div>
              </li>
              <li className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300 [&_svg]:h-4 [&_svg]:w-4">
                  <TaskIcon />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Vendeur</p>
                  <p className="truncate text-sm text-gray-900 dark:text-white">{detailData ? `${detailData.salerPseudo} (${detailData.salerMatricule})` : detailLoading ? "Chargement…" : "—"}</p>
                </div>
              </li>
            </ul>

            {detail.cancellationReason && detail.cancellationStatus && (
              <div className="rounded-2xl bg-warning-50 p-4 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
                <p className="font-medium">Motif de la demande d&apos;annulation</p>
                <p className="mt-1">{detail.cancellationReason}</p>
              </div>
            )}

            <div>
              <p className="mb-2 text-sm text-gray-700 dark:text-gray-300">Articles</p>
              {detailLoading ? (
                <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">Chargement des articles…</p>
              ) : detailError ? (
                <p className="rounded-2xl bg-error-50 p-4 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">{detailError}</p>
              ) : detailData ? (
                <>
                  <ul className="flex flex-col gap-2">
                    {detailData.lines.map((l, i) => (
                      <li key={`${l.designation}-${i}`} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                        <Avatar name={l.designation} seed={l.code || l.designation} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-gray-900 dark:text-white">{l.designation}</p>
                          <p className={list.meta}>
                            {l.qte} × {isCurrency(l.currency) ? <Money amount={l.unitPrice} currency={l.currency} /> : l.unitPrice}
                            {l.reduction > 0 ? ` · réduction ${l.reduction}%` : ""}
                          </p>
                        </div>
                        <p className="num shrink-0 text-sm text-gray-900 dark:text-white">{isCurrency(l.currency) ? <Money amount={l.total} currency={l.currency} /> : l.total}</p>
                      </li>
                    ))}
                  </ul>
                  {isCurrency(detailData.currency) && (
                    <dl className="mt-3 space-y-1 rounded-2xl bg-gray-50 p-4 text-sm dark:bg-white/[0.03]">
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <dt>Sous-total</dt>
                        <dd className="num">
                          <Money amount={detailData.subtotal} currency={detailData.currency} />
                        </dd>
                      </div>
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <dt>Réduction</dt>
                        <dd className="num">
                          −<Money amount={detailData.discountAmount} currency={detailData.currency} />
                        </dd>
                      </div>
                      <div className="flex justify-between border-t border-gray-200 pt-2 text-gray-900 dark:border-white/10 dark:text-white">
                        <dt>Total</dt>
                        <dd className="num">
                          <Money amount={detailData.totalAmount} currency={detailData.currency} />
                        </dd>
                      </div>
                    </dl>
                  )}
                </>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {detail.status !== "CANCELLED" && detail.cancellationStatus !== "PENDING" && (
                <button type="button" onClick={() => openCancel(detail)} className={cx(pillButton.ghost, "justify-center text-error-600 dark:text-error-400")}>
                  {detail.cancellationStatus === "REJECTED" ? "Redemander l'annulation" : "Demander l'annulation"}
                </button>
              )}
              <button
                type="button"
                onClick={() => (detailData ? printInvoice(detailData) : handleDownloadInvoice(detail.id))}
                disabled={downloadingInvoice === detail.id}
                className={cx(pillButton.primary, "justify-center")}
              >
                <span className={pillButton.primaryIcon}>
                  <DownloadIcon aria-hidden="true" />
                </span>
                Télécharger la facture
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ================================================================ */}
      {/*  Drawer — Nouvelle vente (3 étapes)                              */}
      {/* ================================================================ */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Nouvelle vente" description={header.store.designation} size="xl">
        <StepIndicator step={step} steps={SALE_STEPS} />

        {/* ---------- Étape 1 : Client ---------- */}
        {step === 1 && (
          <div className="space-y-4">
            <CustomerSearch
              selectedCustomer={customer}
              onSelect={(c) => {
                setCustomer(c);
                setStep(2);
              }}
              onClear={() => setCustomer(null)}
            />
            <div className="flex justify-end">
              <button type="button" disabled={!customer} onClick={() => setStep(2)} className={cx(pillButton.primary, "pl-5")}>
                Continuer
              </button>
            </div>
          </div>
        )}

        {/* ---------- Étape 2 : Articles ---------- */}
        {step === 2 && (
          <div className="space-y-5">
            {customer && (
              <div className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                <Avatar name={customer.name} seed={customer.id} />
                <div className="min-w-0">
                  <p className="truncate text-sm text-gray-900 dark:text-white">{customer.name}</p>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {customer.phone}
                    {customer.email ? ` — ${customer.email}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomer(null);
                    setStep(1);
                  }}
                  className="ml-auto min-h-11 rounded-full px-3 text-sm text-brand-600 hover:bg-white dark:text-brand-300 dark:hover:bg-white/10"
                >
                  Modifier
                </button>
              </div>
            )}

            <div>
              <p id="sale-currency-label" className="mb-1.5 text-sm text-gray-700 dark:text-gray-300">
                Devise de la vente
              </p>
              <div role="radiogroup" aria-labelledby="sale-currency-label" className="inline-flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/[0.05]">
                {CURRENCIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={saleCurrency === c}
                    onClick={() => changeSaleCurrency(c)}
                    className={cx(
                      "h-10 min-w-20 rounded-full px-5 text-sm transition",
                      saleCurrency === c ? "bg-brand-500 text-white" : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">Seuls les prix en {saleCurrency} sont utilisés. Changer de devise vide le panier.</p>
            </div>

            <ProductSearch slug={slug} selectedIds={lines.map((l) => l.productId)} onAdd={addProduct} currency={saleCurrency} />

            {lines.length > 0 && (
              <div className="space-y-2">
                <Label>Articles sélectionnés ({lines.length})</Label>
                <ul className="flex flex-col gap-2">
                  {lines.map((l, i) => (
                    <li key={l.productId} className="flex flex-wrap items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-gray-900 dark:text-white">{l.designation}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {l.code} — <Money amount={l.price} currency={l.currency as Currency} /> / unité · {l.max} en stock
                        </p>
                      </div>
                      <Input
                        ariaLabel={`Quantité de ${l.designation}`}
                        type="number"
                        min="1"
                        max={String(l.max)}
                        value={l.quantity}
                        onChange={(e) => updateQty(i, Number(e.target.value))}
                        className="w-20 text-center"
                      />
                      <p className="num min-w-24 text-right text-sm text-gray-900 dark:text-white">
                        <Money amount={l.quantity * l.price} currency={l.currency as Currency} />
                      </p>
                      <button
                        type="button"
                        aria-label={`Retirer ${l.designation}`}
                        onClick={() => removeLine(i)}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-gray-400 transition hover:bg-white hover:text-error-500 dark:hover:bg-white/10"
                      >
                        <TrashBinIcon className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(1)} className={pillButton.ghost}>
                Retour
              </button>
              <button type="button" disabled={!lines.length} onClick={() => setStep(3)} className={cx(pillButton.primary, "pl-5")}>
                Voir le résumé
              </button>
            </div>
          </div>
        )}

        {/* ---------- Étape 3 : Validation ---------- */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
              <Avatar name={customer?.name ?? "?"} seed={customer?.id} />
              <div className="min-w-0">
                <p className="truncate text-sm text-gray-900 dark:text-white">{customer?.name}</p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {customer?.phone}
                  {customer?.email ? ` — ${customer.email}` : ""}
                </p>
              </div>
            </div>

            <ul className="flex flex-col gap-2">
              {lines.map((l) => (
                <li key={l.productId} className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-gray-900 dark:text-white">{l.designation}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {l.quantity} × <Money amount={l.price} currency={l.currency as Currency} />
                      {l.code ? ` · ${l.code}` : ""}
                    </p>
                  </div>
                  <p className="num shrink-0 text-sm text-gray-900 dark:text-white">
                    <Money amount={l.quantity * l.price} currency={l.currency as Currency} />
                  </p>
                </li>
              ))}
            </ul>

            <div className="rounded-[20px] bg-brand-25 p-4 dark:bg-white/[0.04]">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-300">Total</span>
                <span className="num text-[28px] font-light text-gray-900 dark:text-white">
                  <Money amount={linesTotal} currency={saleCurrency} />
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Le serveur recalcule le prix final et les promotions applicables, puis met à jour le stock.</p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(2)} className={pillButton.ghost}>
                Modifier les articles
              </button>
              <button type="button" disabled={loading} onClick={submit} className={pillButton.primary}>
                <span className={pillButton.primaryIcon}>
                  <CheckCircleIcon aria-hidden="true" />
                </span>
                {loading ? "Enregistrement…" : "Valider la vente"}
              </button>
            </div>

            {message && (
              <div role="alert" className="flex items-center gap-2 rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
                <CloseLineIcon className="h-4 w-4 shrink-0" />
                {message}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* ================================================================ */}
      {/*  Drawer — Demande d'annulation (validée par le patron)          */}
      {/* ================================================================ */}
      <Drawer isOpen={cancelTarget !== null} onClose={() => setCancelTarget(null)} loading={cancelLoading} title="Demander l'annulation" description={cancelTarget ? `Vente ${cancelTarget.reference}` : undefined}>
        <div className="flex items-start gap-4 rounded-2xl bg-warning-50 p-4 dark:bg-warning-500/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-warning-600 dark:bg-white/10 dark:text-warning-400 [&_svg]:h-5 [&_svg]:w-5">
            <AlertIcon />
          </span>
          <p className="text-sm leading-relaxed text-warning-700 dark:text-warning-300">
            Le patron recevra votre demande : la vente reste valable et le stock n&apos;est rendu qu&apos;après sa validation.
          </p>
        </div>
        <div className="mt-5">
          <Label htmlFor="cancel-reason">Motif *</Label>
          <Input id="cancel-reason" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Ex. erreur de quantité, client a rendu l'article" />
        </div>
        {cancelError && (
          <p role="alert" className="mt-3 text-sm text-error-500">
            {cancelError}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setCancelTarget(null)} disabled={cancelLoading} className={cx(pillButton.ghost, "justify-center")}>
            Fermer
          </button>
          <button
            type="button"
            onClick={submitCancel}
            disabled={cancelLoading}
            className="inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50"
          >
            {cancelLoading ? "Envoi…" : "Envoyer au patron"}
          </button>
        </div>
      </Drawer>
    </div>
  );
}
