"use client";

import { useState, useCallback, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { PaginatedStores, StoreMetrics, StoreListItem } from "@/actions/stores.actions";
import {
  createStoreStep1,
  initiateStorePayment,
  verifyStorePayment,
  updateStore,
  archiveStore,
  addStoreCapital,
  updateStoreCapital,
  deleteStoreCapital,
  removeProductFromStore,
  updateStoreProductQuantity,
  associateProductsWithStore,
  getStoreProducts,
  getTenantProductsForSelect,
  getTenantAnneesForSelect,
} from "@/actions/stores.actions";
import ActionMenu from "@/components/console/ActionMenu";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, list, pillButton, searchInput, type Tone } from "@/components/console/ui";
import Money from "@/components/common/Money";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { useCurrency } from "@/context/CurrencyContext";
import { PLANS } from "@/lib/payments/plans";
import type { StoresOverview } from "@/lib/tenant/organisation";
import { isCurrency, matchesPreference, type Currency } from "@/lib/utils/money";
import { AngleLeftIcon, AngleRightIcon, BoxIcon, DollarLineIcon, FolderIcon, GroupIcon, ListIcon, PencilIcon, PlusIcon, TrashBinIcon } from "@/icons";

/*
 * Points de vente : en-tête, chiffres réels (getStoresOverview, toutes boutiques), formule et
 * résultat par devise, puis la liste en cartes compactes. Détail, édition, articles et capitaux
 * s'ouvrent en Drawer latéral ; toutes les Server Actions existantes restent branchées.
 */

interface StoresClientProps {
  initialData: PaginatedStores | null;
  initialMetrics: StoreMetrics | null;
  overview: StoresOverview;
  currentPage: number;
  currentLimit: number;
  currentSearch: string;
  currentStatus: string;
}

type StoreProduct = Extract<Awaited<ReturnType<typeof getStoreProducts>>, { success: true }>["data"][number];

const STATUS_LABELS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actif", tone: "success" },
  INACTIVE: { label: "Inactif", tone: "neutral" },
  ARCHIVED: { label: "Archivé", tone: "warning" },
};

const CAPITAL_STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "En attente", tone: "warning" },
  ACTIVE: { label: "Actif", tone: "success" },
  CLOSED: { label: "Clôturé", tone: "neutral" },
  CANCELLED: { label: "Annulé", tone: "error" },
};

type StatusFilter = "" | "ACTIVE" | "INACTIVE";

const btn = {
  primary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50",
  ghost: cx(pillButton.ghost, "justify-center disabled:opacity-50"),
};
const fieldCls =
  "w-full rounded-xl border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const selectClass = cx(fieldCls, "h-11");
const textareaClass = cx(fieldCls, "py-2.5");

const EMPTY_INFO = { designation: "", description: "", coordonnes: [{ title: "Adresse", content: "" }], phone: "" };

type MoneyLine = { currency: string; amount: number };

/** Une ligne par devise d'origine : ventes, dépenses et résultat ne se mélangent jamais entre devises. */
function resultByCurrency(ventes: MoneyLine[] = [], depenses: MoneyLine[] = []) {
  const currencies = Array.from(new Set([...ventes, ...depenses].map((line) => line.currency))).filter(isCurrency) as Currency[];
  return currencies.map((currency) => {
    const sales = ventes.find((l) => l.currency === currency)?.amount ?? 0;
    const spent = depenses.find((l) => l.currency === currency)?.amount ?? 0;
    return { currency, sales, spent, result: sales - spent };
  });
}

/** Ventes, dépenses et résultat d'une boutique (ou de toutes), une carte par devise. */
function FiguresByCurrency({ ventes, depenses, compact = false }: { ventes: MoneyLine[]; depenses: MoneyLine[]; compact?: boolean }) {
  const { preference } = useCurrency();
  const lines = resultByCurrency(ventes, depenses).filter((l) => matchesPreference(l.currency, preference));
  if (lines.length === 0) {
    return <Empty icon={<DollarLineIcon />} title="Aucune vente ni dépense" hint="Les montants apparaissent dès la première vente ou dépense enregistrée dans une boutique." />;
  }
  return (
    <div className={cx("grid grid-cols-1 gap-3", !compact && lines.length > 1 && "md:grid-cols-2")}>
      {lines.map((line) => {
        const ratio = line.sales > 0 ? Math.round((line.spent / line.sales) * 100) : line.spent > 0 ? 100 : 0;
        return (
          <div key={line.currency} className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-gray-500 dark:text-gray-400">Résultat en {line.currency}</p>
              <StatusPill tone={line.result >= 0 ? "success" : "error"}>{line.result >= 0 ? "Bénéfice" : "Déficit"}</StatusPill>
            </div>
            <p className={cx("num mt-3 text-[28px] font-light leading-none", line.result >= 0 ? "text-success-600 dark:text-success-400" : "text-error-600 dark:text-error-400")}>
              {line.result < 0 && "−"}
              <Money amount={Math.abs(line.result)} currency={line.currency} />
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className={list.meta}>Ventes</dt>
                <dd className="num mt-0.5 text-gray-900 dark:text-white"><Money amount={line.sales} currency={line.currency} /></dd>
              </div>
              <div>
                <dt className={list.meta}>Dépenses</dt>
                <dd className="num mt-0.5 text-gray-900 dark:text-white"><Money amount={line.spent} currency={line.currency} /></dd>
              </div>
            </dl>
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                <span>Part des ventes absorbée par les dépenses</span>
                <span className="num text-gray-900 dark:text-white">{Math.min(ratio, 999)} %</span>
              </div>
              <ProgressLine percent={ratio} tone={ratio >= 100 ? "error" : ratio > 70 ? "warning" : "brand"} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[15px] text-gray-900 dark:text-white">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Feedback({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-error-600 dark:text-error-400">
      {message}
    </p>
  );
}

export default function StoresClient({ initialData, initialMetrics, overview, currentPage, currentLimit, currentSearch, currentStatus }: StoresClientProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [viewDrawerOpen, setViewDrawerOpen] = useState(false);
  const [associateDrawerOpen, setAssociateDrawerOpen] = useState(false);
  const [capitalDrawerOpen, setCapitalDrawerOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<StoreListItem | null>(null);

  /* Create form - Step 1: Info */
  const [createStep, setCreateStep] = useState(1);
  const [createInfo, setCreateInfo] = useState(EMPTY_INFO);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [storeRef] = useState<string>("");

  /* Create - Step 2: Payment (flux de paiement d'une boutique, conservé tel quel) */
  const [paymentCurrency, setPaymentCurrency] = useState<"USD" | "CDF">("USD");
  const [orderNumber, setOrderNumber] = useState<string>("");
  const [paymentAmount, setPaymentAmount] = useState(50);

  /* Create - Step 3: Verify */
  const [paymentStatus, setPaymentStatus] = useState<string>("");
  const [verificationLoading, setVerificationLoading] = useState(false);

  /* Edit */
  const [editId, setEditId] = useState<string | null>(null);
  const [editData, setEditData] = useState({ designation: "", description: "" });

  /* View detail */
  const [viewStore, setViewStore] = useState<StoreListItem | null>(null);
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [stockQuantities, setStockQuantities] = useState<Record<string, number>>({});

  /* Associate */
  const [associateStoreId, setAssociateStoreId] = useState<string>("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [availableProducts, setAvailableProducts] = useState<Array<{ id: string; designation: string; code: string }>>([]);
  const [availableAnnees, setAvailableAnnees] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedAnneeId, setSelectedAnneeId] = useState("");

  /* Capitals */
  const [capitalStore, setCapitalStore] = useState<StoreListItem | null>(null);
  const [capitalId, setCapitalId] = useState<string | null>(null);
  const [capitalForm, setCapitalForm] = useState({
    anneeId: "",
    amount: 0,
    currency: "CDF" as "USD" | "CDF",
    status: "ACTIVE" as "PENDING" | "ACTIVE" | "CLOSED" | "CANCELLED",
  });

  /* General */
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  /* Search */
  const [searchQuery, setSearchQuery] = useState(currentSearch);
  const statusFilter: StatusFilter = currentStatus === "ACTIVE" || currentStatus === "INACTIVE" ? currentStatus : "";

  const navigateWithParams = useCallback(
    (params: Record<string, string>) => {
      const sp = new URLSearchParams();
      sp.set("page", params.page || "1");
      sp.set("limit", params.limit || String(currentLimit));
      if (params.search) sp.set("search", params.search);
      if (params.status) sp.set("status", params.status);
      router.push(`/stores?${sp.toString()}`);
    },
    [router, currentLimit]
  );

  /* ─── SPA refresh ─── */
  const refreshData = async () => {
    const { getStores, getStoreMetrics } = await import("@/actions/stores.actions");
    const [newMetrics, newData] = await Promise.all([getStoreMetrics(), getStores(currentPage, currentLimit, currentSearch, currentStatus)]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newData.success) setData(newData.data);
    router.refresh();
  };

  /* ─── Step 1: Create store info ─── */
  const handleCreateStep1 = async () => {
    setActionLoading(true);
    setFormErrors({});
    const res = await createStoreStep1(createInfo);
    setActionLoading(false);
    if (res.success && res.data) {
      setCreateDrawerOpen(false);
      setCreateInfo(EMPTY_INFO);
      setActionMessage("");
      await refreshData();
    } else {
      if (res.errors) setFormErrors(res.errors);
      setActionMessage(res.message);
    }
  };

  /* ─── Step 2: Initiate payment ─── */
  const handleInitiatePayment = async () => {
    if (!storeId) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await initiateStorePayment({ storeId, currency: paymentCurrency, phone: createInfo.phone });
    setActionLoading(false);
    if (res.success && res.data) {
      setOrderNumber(res.data.orderNumber);
      setPaymentAmount(res.data.amount);
      setCreateStep(3);
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Step 3: Verify payment ─── */
  const handleVerifyPayment = async () => {
    if (!storeId) return;
    setVerificationLoading(true);
    setActionMessage("");
    const res = await verifyStorePayment(storeId);
    setVerificationLoading(false);
    if (res.success) {
      setPaymentStatus(res.data.status);
      if (res.data.paid) {
        setActionMessage("Boutique activée avec succès.");
        setTimeout(async () => {
          setCreateDrawerOpen(false);
          setCreateStep(1);
          setStoreId(null);
          setOrderNumber("");
          setPaymentStatus("");
          setCreateInfo(EMPTY_INFO);
          await refreshData();
        }, 1500);
      } else if (res.data.status === "FAILED") {
        setActionMessage("Le paiement a échoué. Vous pouvez réessayer.");
      } else {
        setActionMessage("Paiement en attente. Vérifiez à nouveau dans quelques instants.");
      }
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Edit ─── */
  const handleEdit = async () => {
    if (!editId) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await updateStore(editId, editData);
    setActionLoading(false);
    if (res.success) {
      setEditDrawerOpen(false);
      setEditId(null);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Archive (désormais confirmé dans un Drawer) ─── */
  const handleArchive = async (id: string) => {
    setActionLoading(true);
    setActionMessage("");
    const res = await archiveStore(id);
    setActionLoading(false);
    if (res.success) {
      setArchiveTarget(null);
      await refreshData();
    } else setActionMessage(res.message);
  };

  /* ─── View detail ─── */
  const handleView = async (store: StoreListItem) => {
    setViewStore(store);
    setStoreProducts([]);
    setViewDrawerOpen(true);
    setActionMessage("");
    setProductsLoading(true);
    const [res, anneesRes] = await Promise.all([getStoreProducts(store.id), getTenantAnneesForSelect()]);
    setProductsLoading(false);
    if (res.success) {
      setStoreProducts(res.data);
      setStockQuantities(Object.fromEntries(res.data.map((item) => [`${item.productId}-${item.anneeId}`, item.qte])));
    }
    if (anneesRes.success) setAvailableAnnees(anneesRes.data);
  };

  const handleUpdateStockQuantity = async (productId: string, anneeId: string) => {
    if (!viewStore) return;
    const key = `${productId}-${anneeId}`;
    const quantity = stockQuantities[key];
    setActionLoading(true);
    setActionMessage("");
    const res = await updateStoreProductQuantity(viewStore.id, productId, anneeId, quantity);
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setStoreProducts((current) => current.map((item) => (item.productId === productId && item.anneeId === anneeId ? { ...item, qte: res.data.quantity } : item)));
      await refreshData();
    }
  };

  const handleRemoveStoreProduct = async (productId: string, anneeId: string) => {
    if (!viewStore) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await removeProductFromStore(viewStore.id, productId, anneeId);
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setStoreProducts((current) => current.filter((item) => item.productId !== productId || item.anneeId !== anneeId));
      await refreshData();
    }
  };

  /* ─── Associate products ─── */
  const handleOpenAssociate = async (id: string) => {
    setAssociateStoreId(id);
    setSelectedProductIds([]);
    setSelectedAnneeId("");
    setActionMessage("");
    const [productsRes, anneesRes] = await Promise.all([getTenantProductsForSelect(), getTenantAnneesForSelect()]);
    if (productsRes.success) setAvailableProducts(productsRes.data);
    if (anneesRes.success) setAvailableAnnees(anneesRes.data);
    setAssociateDrawerOpen(true);
  };

  const handleAssociate = async () => {
    if (!associateStoreId || !selectedAnneeId || selectedProductIds.length === 0) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await associateProductsWithStore(associateStoreId, selectedProductIds, selectedAnneeId);
    setActionLoading(false);
    if (res.success) {
      setAssociateDrawerOpen(false);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  const resetCapitalForm = () => {
    setCapitalId(null);
    setCapitalForm({ anneeId: "", amount: 0, currency: "CDF", status: "ACTIVE" });
  };

  const handleOpenCapitals = async (store: StoreListItem) => {
    setCapitalStore(store);
    resetCapitalForm();
    setActionMessage("");
    const anneesRes = await getTenantAnneesForSelect();
    if (anneesRes.success) setAvailableAnnees(anneesRes.data);
    setCapitalDrawerOpen(true);
  };

  const handleSaveCapital = async () => {
    if (!capitalStore || !capitalForm.anneeId) return;
    setActionLoading(true);
    setActionMessage("");
    const res = capitalId ? await updateStoreCapital(capitalStore.id, capitalId, capitalForm) : await addStoreCapital(capitalStore.id, capitalForm);
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setCapitalDrawerOpen(false);
      resetCapitalForm();
      await refreshData();
    }
  };

  const handleDeleteCapital = async (id: string) => {
    if (!capitalStore) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await deleteStoreCapital(capitalStore.id, id);
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setCapitalDrawerOpen(false);
      await refreshData();
    }
  };

  const openCreate = () => {
    setCreateStep(1);
    setCreateInfo(EMPTY_INFO);
    setStoreId(null);
    setOrderNumber("");
    setPaymentStatus("");
    setFormErrors({});
    setActionMessage("");
    setCreateDrawerOpen(true);
  };

  const openEdit = (s: StoreListItem) => {
    setEditId(s.id);
    setEditData({ designation: s.designation, description: s.description });
    setActionMessage("");
    setEditDrawerOpen(true);
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    navigateWithParams({ search: searchQuery, status: statusFilter, page: "1" });
  };

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;
  const filtered = currentSearch !== "" || currentStatus !== "";

  /* Formule : la limite de boutiques reste appliquée côté serveur (createStoreWithinPlan). */
  const planName = overview.plan ? PLANS[overview.plan].name : "Starter";
  const limitReached = overview.storeLimit !== null && overview.storesUsed >= overview.storeLimit;
  const usage = overview.storeLimit ? Math.round((overview.storesUsed / overview.storeLimit) * 100) : 0;
  const busy = actionLoading || verificationLoading;
  const blockedTitle = limitReached
    ? overview.plan === "STARTER" || !overview.plan
      ? "Starter ne comprend qu'une boutique : passez à Business pour en ouvrir d'autres."
      : `${planName} permet jusqu'à ${overview.storeLimit} boutiques.`
    : undefined;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Organisation" }, { label: "Points de vente" }]}
        title="Points de vente"
        subtitle="Vos boutiques, leur équipe et leur résultat, une devise à la fois."
        actions={
          <button type="button" onClick={openCreate} disabled={limitReached} title={blockedTitle} className={cx(pillButton.primary, "disabled:cursor-not-allowed")}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouveau point de vente
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<FolderIcon />}
          label="Points de vente"
          value={overview.storeLimit === null ? overview.storesUsed.toLocaleString("fr-FR") : `${overview.storesUsed} / ${overview.storeLimit}`}
          hint={overview.storeLimit === null ? `Illimité avec ${planName}` : `Places de la formule ${planName}`}
        />
        <StatCard
          index={2}
          icon={<GroupIcon />}
          label="Vendeurs affectés"
          value={(metrics?.totalAgents ?? 0).toLocaleString("fr-FR")}
          hint={overview.storesWithoutSaler > 0 ? `${overview.storesWithoutSaler} boutique${overview.storesWithoutSaler > 1 ? "s" : ""} sans vendeur` : "Chaque boutique a son vendeur"}
          href="/agents"
        />
        <StatCard index={3} icon={<DollarLineIcon />} iconColor="success" label="Ventes" value={<MoneyFigure lines={overview.ventes} />} hint="Toutes boutiques, tous exercices" />
        <StatCard index={4} icon={<ListIcon />} iconColor="warning" label="Dépenses" value={<MoneyFigure lines={overview.depenses} />} hint="Toutes boutiques, tous exercices" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8" title="Résultat de vos boutiques" subtitle="Ventes moins dépenses validées, calculé séparément dans chaque devise.">
          <FiguresByCurrency ventes={overview.ventes} depenses={overview.depenses} />
        </Panel>

        <Panel index={6} className="lg:col-span-4" title="Votre formule" subtitle="Le nombre de boutiques dépend du plan de l'exercice en cours.">
          <div className="rounded-[20px] bg-brand-25 p-4 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-400/20">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[15px] text-gray-900 dark:text-white">{planName}</p>
              <StatusPill tone={limitReached ? "warning" : "success"}>{limitReached ? "Limite atteinte" : "Places disponibles"}</StatusPill>
            </div>
            <p className="num mt-3 text-[34px] font-light leading-none text-gray-900 dark:text-white">
              {overview.storesUsed}
              <span className="ml-1 text-sm font-normal text-gray-500 dark:text-gray-400">
                {overview.storeLimit === null ? `boutique${overview.storesUsed > 1 ? "s" : ""}, sans limite` : `sur ${overview.storeLimit} boutique${overview.storeLimit > 1 ? "s" : ""}`}
              </span>
            </p>
            {overview.storeLimit !== null && (
              <div className="mt-4">
                <ProgressLine percent={usage} tone={limitReached ? "warning" : "brand"} />
              </div>
            )}
          </div>
          <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300">
            {limitReached && (
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warning-500" />
                {blockedTitle}
              </li>
            )}
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
              Une boutique archivée libère sa place{overview.archived > 0 ? ` (${overview.archived} archivée${overview.archived > 1 ? "s" : ""})` : ""}.
            </li>
          </ul>
          {limitReached && overview.plan !== "PREMIUM" && (
            <Link href="/annees" className={cx(btn.ghost, "mt-5 w-full")}>
              Gérer la formule
            </Link>
          )}
        </Panel>
      </div>

      <Panel
        index={7}
        title="Tous les points de vente"
        subtitle={`${data?.total ?? 0} point${(data?.total ?? 0) > 1 ? "s" : ""} de vente · ${metrics?.actives ?? 0} actif${(metrics?.actives ?? 0) > 1 ? "s" : ""}`}
      >
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <form onSubmit={handleSearch} role="search" className="relative w-full md:max-w-sm">
            <label htmlFor="pdv-recherche" className="sr-only">
              Rechercher un point de vente
            </label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input id="pdv-recherche" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Nom ou référence" className={searchInput} />
          </form>
          <Segmented<StatusFilter>
            value={statusFilter}
            onChange={(value) => navigateWithParams({ search: searchQuery, status: value, page: "1" })}
            options={[
              { value: "", label: "Tous" },
              { value: "ACTIVE", label: "Actifs" },
              { value: "INACTIVE", label: "Inactifs" },
            ]}
          />
        </div>

        {isEmpty ? (
          filtered ? (
            <Empty
              icon={<FolderIcon />}
              title="Aucun point de vente trouvé"
              hint="Aucun point de vente ne correspond à votre recherche."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    navigateWithParams({ page: "1" });
                  }}
                  className="text-sm text-brand-600 hover:underline dark:text-brand-300"
                >
                  Afficher tous les points de vente
                </button>
              }
            />
          ) : (
            <Empty
              icon={<FolderIcon />}
              title="Aucun point de vente"
              hint="Créez votre première boutique pour suivre ses ventes et son équipe."
              action={
                <button type="button" onClick={openCreate} className={btn.primary}>
                  Créer un point de vente
                </button>
              }
            />
          )
        ) : (
          <ul className={list.grid}>
            {items.map((s) => {
              const status = STATUS_LABELS[s.status] ?? { label: s.status, tone: "neutral" as Tone };
              return (
                <li key={s.id} className={list.card}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={s.designation} seed={s.id} />
                      <div className="min-w-0">
                        <button type="button" onClick={() => handleView(s)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                          {s.designation}
                        </button>
                        <p className={list.sub}>
                          {s.nbAgents} vendeur{s.nbAgents > 1 ? "s" : ""} · {s.nbProducts} article{s.nbProducts > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">
                      <ActionMenu
                        label={`Actions pour ${s.designation}`}
                        items={[
                          { label: "Voir le détail", onClick: () => handleView(s) },
                          { label: "Modifier", onClick: () => openEdit(s) },
                          { label: "Associer des articles", onClick: () => handleOpenAssociate(s.id) },
                          { label: "Gérer les capitaux", onClick: () => handleOpenCapitals(s) },
                          {
                            label: "Archiver",
                            danger: true,
                            disabled: s.status === "ARCHIVED",
                            onClick: () => {
                              setActionMessage("");
                              setArchiveTarget(s);
                            },
                          },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className={cx(list.meta, "mb-1")}>Ventes</p>
                      <div className={list.amount}>
                        <MoneyFigure lines={s.ventesParDevise} emptyLabel="Aucune vente" secondaryClassName="text-sm" />
                      </div>
                    </div>
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  </div>
                  <p className={cx(list.meta, "mt-3 truncate")}>Réf. {s.reference}</p>
                </li>
              );
            })}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Page {data.page} sur {data.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={data.page <= 1} onClick={() => navigateWithParams({ search: currentSearch, status: currentStatus, page: String(data.page - 1) })} aria-label="Page précédente" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
                <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="button" disabled={data.page >= data.totalPages} onClick={() => navigateWithParams({ search: currentSearch, status: currentStatus, page: String(data.page + 1) })} aria-label="Page suivante" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
                <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Panel>

      {/* ─── Création (étape 1 ; les étapes 2 et 3 de paiement restent en place) ─── */}
      <Drawer loading={busy} isOpen={createDrawerOpen} onClose={() => setCreateDrawerOpen(false)} title="Créer un point de vente" description="Renseignez les informations du point de vente.">
        {createStep === 1 && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="pdv-designation">Nom du point de vente *</Label>
              <Input id="pdv-designation" required value={createInfo.designation} onChange={(e) => setCreateInfo({ ...createInfo, designation: e.target.value })} error={!!formErrors.designation} hint={formErrors.designation} />
            </div>
            <div>
              <Label htmlFor="pdv-description">Description *</Label>
              <textarea id="pdv-description" required value={createInfo.description} onChange={(e) => setCreateInfo({ ...createInfo, description: e.target.value })} rows={3} className={textareaClass} />
              {formErrors.description && <p className="mt-1.5 text-sm text-error-600 dark:text-error-500">{formErrors.description}</p>}
            </div>
            <div>
              <Label htmlFor="pdv-adresse">Adresse</Label>
              <Input id="pdv-adresse" autoComplete="street-address" value={createInfo.coordonnes[0]?.content ?? ""} onChange={(e) => setCreateInfo({ ...createInfo, coordonnes: [{ title: "Adresse", content: e.target.value }] })} />
            </div>
            <Feedback message={actionMessage} />
            <button type="button" onClick={handleCreateStep1} disabled={actionLoading} className={cx(btn.primary, "w-full")}>
              {actionLoading ? "Création…" : "Créer le point de vente"}
            </button>
          </div>
        )}

        {createStep === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">Étape 2 sur 3 · Paiement</p>
            <ProgressLine percent={66} />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              La création d&apos;un point de vente coûte <strong>50 USD</strong>.
            </p>
            <div>
              <Label htmlFor="pdv-devise-paiement">Devise de paiement</Label>
              <select id="pdv-devise-paiement" value={paymentCurrency} onChange={(e) => setPaymentCurrency(e.target.value as "USD" | "CDF")} className={selectClass}>
                <option value="USD">USD (50 USD)</option>
                <option value="CDF">CDF (paiement en francs congolais)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="pdv-telephone">Téléphone Mobile Money *</Label>
              <Input id="pdv-telephone" type="tel" autoComplete="tel" required value={createInfo.phone} onChange={(e) => setCreateInfo({ ...createInfo, phone: e.target.value })} placeholder="+243XXXXXXXXX" />
            </div>
            <p className="text-sm text-gray-500">Référence : {storeRef}</p>
            <Feedback message={actionMessage} />
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => setCreateStep(1)} className={btn.ghost}>
                Retour
              </button>
              <button type="button" onClick={handleInitiatePayment} disabled={actionLoading} className={btn.primary}>
                {actionLoading ? "Paiement en cours…" : "Payer maintenant"}
              </button>
            </div>
          </div>
        )}

        {createStep === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">Étape 3 sur 3 · Vérification</p>
            <ProgressLine percent={100} />
            <p className="text-sm text-gray-500">
              Numéro de commande : <strong>{orderNumber}</strong>
            </p>
            <p className="text-sm text-gray-500">
              Montant : <strong>{paymentAmount} {paymentCurrency}</strong>
            </p>
            {paymentStatus && (
              <StatusPill tone={paymentStatus === "PAID" ? "success" : paymentStatus === "FAILED" ? "error" : "warning"}>
                Statut : {paymentStatus === "PAID" ? "Payé" : paymentStatus === "FAILED" ? "Échoué" : "En attente"}
              </StatusPill>
            )}
            <Feedback message={actionMessage} />
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => setCreateStep(2)} className={btn.ghost}>
                Retour
              </button>
              <button type="button" onClick={handleVerifyPayment} disabled={verificationLoading} className={btn.primary}>
                {verificationLoading ? "Vérification…" : "Vérifier le paiement"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Modifier ─── */}
      <Drawer loading={busy} isOpen={editDrawerOpen} onClose={() => setEditDrawerOpen(false)} title="Modifier le point de vente">
        <div className="space-y-4">
          <div>
            <Label htmlFor="pdv-edit-designation">Nom du point de vente</Label>
            <Input id="pdv-edit-designation" value={editData.designation} onChange={(e) => setEditData({ ...editData, designation: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="pdv-edit-description">Description</Label>
            <textarea id="pdv-edit-description" value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} rows={3} className={textareaClass} />
          </div>
          <Feedback message={actionMessage} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditDrawerOpen(false)} className={cx(btn.ghost, "flex-1")}>
              Annuler
            </button>
            <button type="button" onClick={handleEdit} disabled={actionLoading} className={cx(btn.primary, "flex-1")}>
              {actionLoading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </div>
      </Drawer>

      {/* ─── Fiche du point de vente ─── */}
      <Drawer loading={busy} isOpen={viewDrawerOpen} onClose={() => setViewDrawerOpen(false)} title="Fiche du point de vente" description={viewStore?.designation ?? ""} size="xl">
        {viewStore && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar name={viewStore.designation} seed={viewStore.id} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] text-gray-900 dark:text-white">{viewStore.designation}</p>
                <p className={list.sub}>Réf. {viewStore.reference}</p>
              </div>
              <StatusPill tone={STATUS_LABELS[viewStore.status]?.tone ?? "neutral"}>{STATUS_LABELS[viewStore.status]?.label ?? viewStore.status}</StatusPill>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <dt className={list.meta}>Vendeurs</dt>
                <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{viewStore.nbAgents}</dd>
              </div>
              <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <dt className={list.meta}>Articles</dt>
                <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{viewStore.nbProducts}</dd>
              </div>
            </dl>

            <FiguresByCurrency ventes={viewStore.ventesParDevise} depenses={viewStore.depensesParDevise} compact />

            <Section title="Description" action={<button type="button" onClick={() => { setViewDrawerOpen(false); openEdit(viewStore); }} className="text-sm text-brand-600 hover:underline dark:text-brand-300">Modifier</button>}>
              <p className="whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-300">{viewStore.description || "Aucune description."}</p>
              {viewStore.coordonnes?.length > 0 && (
                <dl className="mt-3 space-y-2 border-t border-gray-200/70 pt-3 dark:border-white/10">
                  {viewStore.coordonnes.map((c, i) => (
                    <div key={i}>
                      <dt className={list.meta}>{c.title}</dt>
                      <dd className="whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-300">{c.content || "—"}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Section>

            <Section
              title={`Articles associés (${storeProducts.length})`}
              action={
                <button type="button" onClick={() => { setViewDrawerOpen(false); handleOpenAssociate(viewStore.id); }} className="text-sm text-brand-600 hover:underline dark:text-brand-300">
                  Associer
                </button>
              }
            >
              {productsLoading ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">Chargement des articles…</p>
              ) : storeProducts.length === 0 ? (
                <Empty icon={<BoxIcon />} title="Aucun article associé" hint="Associez des articles du catalogue à ce point de vente pour un exercice." />
              ) : (
                <ul className="space-y-2">
                  {storeProducts.map((sp) => {
                    const key = `${sp.productId}-${sp.anneeId}`;
                    return (
                      <li key={key}>
                        <details className="group rounded-2xl bg-white ring-1 ring-gray-200/70 dark:bg-white/[0.03] dark:ring-white/10">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5">
                            <span className="min-w-0">
                              <span className="block truncate text-sm text-gray-900 dark:text-white">{sp.designation}</span>
                              <span className={list.meta}>{sp.anneeLabel}</span>
                            </span>
                            <StatusPill tone={sp.qte > 0 ? "brand" : "neutral"} dot={false}>
                              {sp.qte} en stock
                            </StatusPill>
                          </summary>
                          <div className="flex flex-wrap items-end gap-3 border-t border-gray-100 px-4 py-3 dark:border-white/10">
                            <div className="min-w-32 flex-1">
                              <Label htmlFor={`pdv-qte-${key}`}>Quantité en stock</Label>
                              <Input
                                id={`pdv-qte-${key}`}
                                type="number"
                                min="0"
                                step={1}
                                value={stockQuantities[key] ?? sp.qte}
                                onChange={(e) => setStockQuantities((current) => ({ ...current, [key]: Number(e.target.value) }))}
                              />
                            </div>
                            <button type="button" onClick={() => handleUpdateStockQuantity(sp.productId, sp.anneeId)} disabled={actionLoading} className={btn.primary}>
                              Enregistrer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveStoreProduct(sp.productId, sp.anneeId)}
                              disabled={actionLoading || sp.qte > 0}
                              className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm text-error-600 transition hover:bg-error-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-error-400 dark:hover:bg-error-500/10"
                              title={sp.qte > 0 ? "Ramenez la quantité à zéro avant le retrait" : "Retirer cet article"}
                            >
                              <TrashBinIcon className="h-4 w-4" aria-hidden="true" /> Retirer
                            </button>
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
            <Feedback message={actionMessage} />
          </div>
        )}
      </Drawer>

      {/* ─── Capitaux ─── */}
      <Drawer loading={busy} isOpen={capitalDrawerOpen} onClose={() => setCapitalDrawerOpen(false)} title="Capitaux du point de vente" description={capitalStore?.designation ?? ""}>
        <div className="space-y-5">
          {capitalStore && capitalStore.capitals.length > 0 ? (
            <ul className="space-y-2">
              {capitalStore.capitals.map((capital) => (
                <li key={capital.id} className="flex items-center justify-between gap-3 rounded-[20px] bg-gray-50 p-3 pl-4 dark:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="num text-[17px] font-light text-gray-900 dark:text-white">
                      {isCurrency(capital.currency) ? <Money amount={capital.amount} currency={capital.currency} /> : capital.amount}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={list.meta}>{availableAnnees.find((annee) => annee.id === capital.anneeId)?.label ?? "Exercice"}</span>
                      <StatusPill tone={CAPITAL_STATUS[capital.status]?.tone ?? "neutral"}>{CAPITAL_STATUS[capital.status]?.label ?? capital.status}</StatusPill>
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCapitalId(capital.id);
                        setCapitalForm({ anneeId: capital.anneeId, amount: capital.amount, currency: capital.currency as "USD" | "CDF", status: capital.status as typeof capitalForm.status });
                        setActionMessage("");
                      }}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-500 transition hover:bg-white dark:hover:bg-white/[0.08]"
                      aria-label="Modifier le capital"
                    >
                      <PencilIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCapital(capital.id)}
                      disabled={actionLoading}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-error-600 transition hover:bg-error-50 disabled:opacity-50 dark:hover:bg-error-500/10"
                      aria-label="Supprimer le capital"
                    >
                      <TrashBinIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={<DollarLineIcon />} title="Aucun capital enregistré" hint="Indiquez le capital de départ de ce point de vente pour un exercice." />
          )}

          <Section title={capitalId ? "Modifier le capital" : "Ajouter un capital"}>
            <div className="space-y-4">
              <div>
                <Label htmlFor="pdv-capital-exercice">Exercice *</Label>
                <select id="pdv-capital-exercice" value={capitalForm.anneeId} onChange={(e) => setCapitalForm({ ...capitalForm, anneeId: e.target.value })} className={selectClass}>
                  <option value="">Sélectionner un exercice actif</option>
                  {availableAnnees.map((annee) => (
                    <option key={annee.id} value={annee.id}>
                      {annee.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="pdv-capital-montant">Montant *</Label>
                  <Input id="pdv-capital-montant" type="number" min="0" value={capitalForm.amount} onChange={(e) => setCapitalForm({ ...capitalForm, amount: Number(e.target.value) })} />
                </div>
                <div>
                  <Label htmlFor="pdv-capital-devise">Devise *</Label>
                  <select id="pdv-capital-devise" value={capitalForm.currency} onChange={(e) => setCapitalForm({ ...capitalForm, currency: e.target.value as "USD" | "CDF" })} className={selectClass}>
                    <option value="CDF">CDF</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              <div>
                <Label htmlFor="pdv-capital-statut">Statut *</Label>
                <select id="pdv-capital-statut" value={capitalForm.status} onChange={(e) => setCapitalForm({ ...capitalForm, status: e.target.value as typeof capitalForm.status })} className={selectClass}>
                  <option value="PENDING">En attente</option>
                  <option value="ACTIVE">Actif</option>
                  <option value="CLOSED">Clôturé</option>
                  <option value="CANCELLED">Annulé</option>
                </select>
              </div>
              <Feedback message={actionMessage} />
              <div className="flex flex-wrap gap-2">
                {capitalId && (
                  <button type="button" onClick={resetCapitalForm} className={btn.ghost}>
                    Annuler
                  </button>
                )}
                <button type="button" onClick={handleSaveCapital} disabled={actionLoading || !capitalForm.anneeId} className={btn.primary}>
                  {actionLoading ? "Enregistrement…" : capitalId ? "Modifier" : "Ajouter"}
                </button>
              </div>
            </div>
          </Section>
        </div>
      </Drawer>

      {/* ─── Associer des articles ─── */}
      <Drawer loading={busy} isOpen={associateDrawerOpen} onClose={() => setAssociateDrawerOpen(false)} title="Associer des articles" description="Choisissez l'exercice, puis les articles à associer à ce point de vente.">
        <div className="space-y-4">
          <div>
            <Label htmlFor="pdv-associer-exercice">Exercice *</Label>
            <select id="pdv-associer-exercice" value={selectedAnneeId} onChange={(e) => setSelectedAnneeId(e.target.value)} className={selectClass}>
              <option value="">Sélectionner un exercice</option>
              {availableAnnees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400" id="pdv-associer-articles">
              Articles * {selectedProductIds.length > 0 && <span className="font-normal text-gray-500">({selectedProductIds.length} sélectionné{selectedProductIds.length > 1 ? "s" : ""})</span>}
            </p>
            {availableProducts.length === 0 ? (
              <Empty icon={<BoxIcon />} title="Aucun article disponible" hint="Créez d'abord un article dans le catalogue." action={<Link href="/products" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Ouvrir le catalogue</Link>} />
            ) : (
              <div role="group" aria-labelledby="pdv-associer-articles" className="max-h-72 space-y-1.5 overflow-y-auto">
                {availableProducts.map((p) => {
                  const checked = selectedProductIds.includes(p.id);
                  return (
                    <label key={p.id} className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2 text-sm transition", checked ? "bg-brand-25 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-400/30" : "bg-gray-50 hover:bg-brand-25 dark:bg-white/[0.03]")}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedProductIds([...selectedProductIds, p.id]);
                          else setSelectedProductIds(selectedProductIds.filter((id) => id !== p.id));
                        }}
                        className="h-5 w-5 rounded border-gray-300 accent-brand-500"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-gray-900 dark:text-white/90">{p.designation}</span>
                        <span className={list.meta}>{p.code}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          <Feedback message={actionMessage} />
          <button type="button" onClick={handleAssociate} disabled={actionLoading || !selectedAnneeId || selectedProductIds.length === 0} className={cx(btn.primary, "w-full")}>
            {actionLoading ? "Association…" : "Associer les articles"}
          </button>
        </div>
      </Drawer>

      {/* ─── Confirmation d'archivage ─── */}
      <Drawer loading={actionLoading} isOpen={!!archiveTarget} onClose={() => setArchiveTarget(null)} title="Archiver le point de vente" description={archiveTarget?.designation}>
        <div className="flex items-start gap-4 rounded-2xl bg-warning-50 p-4 dark:bg-warning-500/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-warning-600 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
            <FolderIcon />
          </span>
          <p className="text-sm leading-relaxed text-warning-800 dark:text-warning-300">
            La boutique n&apos;apparaîtra plus parmi les points de vente actifs et libérera sa place dans votre formule. Son historique de ventes et de dépenses est conservé.
          </p>
        </div>
        <div className="mt-4">
          <Feedback message={actionMessage} />
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setArchiveTarget(null)} disabled={actionLoading} className={btn.ghost}>
            Annuler
          </button>
          <button type="button" onClick={() => archiveTarget && handleArchive(archiveTarget.id)} disabled={actionLoading} className="inline-flex h-11 items-center justify-center rounded-full bg-warning-500 px-5 text-sm font-medium text-white transition hover:bg-warning-600 disabled:opacity-50">
            {actionLoading ? "Archivage…" : "Archiver le point de vente"}
          </button>
        </div>
      </Drawer>
    </div>
  );
}
