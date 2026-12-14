"use client";

import { useState, useCallback } from "react";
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
import CardActionMenu from "@/components/common/CardActionMenu";
import EmptyState from "@/components/common/EmptyState";
import ListToolbar from "@/components/common/ListToolbar";
import Money from "@/components/common/Money";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Pagination from "@/components/tables/Pagination";
import { Drawer } from "@/components/ui/drawer";
import Badge from "@/components/ui/badge/Badge";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { isCurrency, type Currency } from "@/lib/utils/money";
import { PencilIcon, TrashBinIcon, EyeIcon } from "@/icons";

interface StoresClientProps {
  initialData: PaginatedStores | null;
  initialMetrics: StoreMetrics | null;
  currentPage: number;
  currentLimit: number;
  currentSearch: string;
  currentStatus: string;
}

const STATUS_LABELS: Record<string, { label: string; color: "success" | "light" | "warning" }> = {
  ACTIVE: { label: "Actif", color: "success" },
  INACTIVE: { label: "Inactif", color: "light" },
  ARCHIVED: { label: "Archivé", color: "warning" },
};

const STATUS_OPTIONS = [
  { value: "", label: "Tous les statuts" },
  { value: "ACTIVE", label: "Actifs" },
  { value: "INACTIVE", label: "Inactifs" },
];

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-5 py-2 text-body font-medium text-white hover:bg-brand-600 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-5 py-2 text-body font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.05]";
const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-body text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const textareaClass =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-body text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

type MoneyLine = { currency: string; amount: number };

/** Une ligne par devise d'origine : ventes, dépenses et résultat ne se mélangent jamais entre devises. */
function resultByCurrency(ventes: MoneyLine[] = [], depenses: MoneyLine[] = []) {
  const currencies = Array.from(
    new Set([...ventes, ...depenses].map((line) => line.currency)),
  ).filter(isCurrency) as Currency[];
  return currencies.map((currency) => {
    const sales = ventes.find((l) => l.currency === currency)?.amount ?? 0;
    const spent = depenses.find((l) => l.currency === currency)?.amount ?? 0;
    return { currency, sales, spent, result: sales - spent };
  });
}

function StoreFigures({ store }: { store: Pick<StoreListItem, "ventesParDevise" | "depensesParDevise"> }) {
  const lines = resultByCurrency(store.ventesParDevise, store.depensesParDevise);
  if (lines.length === 0) {
    return (
      <p className="text-body text-gray-500 dark:text-gray-400">
        Aucune vente ni dépense enregistrée.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {lines.map((line) => (
        <dl key={line.currency} className="space-y-1 text-body">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-gray-500 dark:text-gray-400">Ventes</dt>
            <dd><Money amount={line.sales} currency={line.currency} nativeOnly className="font-medium text-gray-800 dark:text-white/90" /></dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-gray-500 dark:text-gray-400">Dépenses</dt>
            <dd><Money amount={line.spent} currency={line.currency} nativeOnly className="font-medium text-gray-800 dark:text-white/90" /></dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-gray-500 dark:text-gray-400">Résultat</dt>
            <dd>
              <Money
                amount={line.result}
                currency={line.currency}
                nativeOnly
                className={`font-semibold ${line.result >= 0 ? "text-success-600 dark:text-success-500" : "text-error-600 dark:text-error-500"}`}
              />
            </dd>
          </div>
        </dl>
      ))}
    </div>
  );
}

function StoreCard({
  store,
  onView,
  onEdit,
  onArchive,
  onAssociate,
  onCapitals,
}: {
  store: StoreListItem;
  onView: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onAssociate: () => void;
  onCapitals: () => void;
}) {
  const status = STATUS_LABELS[store.status] ?? { label: store.status, color: "light" as const };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="min-w-0">
        <h3 className="break-words text-value font-semibold text-brand-800 dark:text-white/90">
          {store.designation}
        </h3>
        <p className="mt-0.5 text-body text-gray-500 dark:text-gray-400">{store.reference}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge color={status.color}>{status.label}</Badge>
          <span className="text-body text-gray-500 dark:text-gray-400">
            <span className="tabular-nums">{store.nbAgents}</span> agent{store.nbAgents > 1 ? "s" : ""} ·{" "}
            <span className="tabular-nums">{store.nbProducts}</span> article{store.nbProducts > 1 ? "s" : ""}
          </span>
        </div>
      </div>
      <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
        <StoreFigures store={store} />
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        <button
          type="button"
          onClick={onView}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          <EyeIcon className="h-4 w-4" aria-hidden="true" /> Voir le détail
        </button>
        <CardActionMenu
          label={`Plus d'actions pour le point de vente ${store.designation}`}
          items={[
            { label: "Modifier", onClick: onEdit },
            { label: "Associer des articles", onClick: onAssociate },
            { label: "Gérer les capitaux", onClick: onCapitals },
            { label: "Archiver", onClick: onArchive, disabled: store.status === "ARCHIVED" },
          ]}
        />
      </div>
    </div>
  );
}

export default function StoresClient({
  initialData,
  initialMetrics,
  currentPage,
  currentLimit,
  currentSearch,
  currentStatus,
}: StoresClientProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [viewDrawerOpen, setViewDrawerOpen] = useState(false);
  const [associateDrawerOpen, setAssociateDrawerOpen] = useState(false);
  const [capitalDrawerOpen, setCapitalDrawerOpen] = useState(false);

  /* Create form - Step 1: Info */
  const [createStep, setCreateStep] = useState(1);
  const [createInfo, setCreateInfo] = useState({
    designation: "",
    description: "",
    coordonnes: [{ title: "Adresse", content: "" }],
    phone: "",
  });
  const [storeId, setStoreId] = useState<string | null>(null);
  const [storeRef, setStoreRef] = useState<string>("");

  /* Create - Step 2: Payment */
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
  const [viewStore, setViewStore] = useState<any>(null);
  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [stockQuantities, setStockQuantities] = useState<Record<string, number>>({});

  /* Associate */
  const [associateStoreId, setAssociateStoreId] = useState<string>("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [availableProducts, setAvailableProducts] = useState<Array<{ id: string; designation: string; code: string }>>([]);
  const [availableAnnees, setAvailableAnnees] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedAnneeId, setSelectedAnneeId] = useState("");

  /* Capitals */
  const [capitalStore, setCapitalStore] = useState<any>(null);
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
  const [statusFilter, setStatusFilter] = useState(currentStatus);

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

  /* ─── Step 1: Create store info ─── */
  const handleCreateStep1 = async () => {
    setActionLoading(true);
    setFormErrors({});
    const res = await createStoreStep1(createInfo);
    setActionLoading(false);
    if (res.success && res.data) {
      setCreateDrawerOpen(false);
      setCreateInfo({ designation: "", description: "", coordonnes: [{ title: "Adresse", content: "" }], phone: "" });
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
    const res = await initiateStorePayment({
      storeId,
      currency: paymentCurrency,
      phone: createInfo.phone,
    });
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
          setCreateInfo({ designation: "", description: "", coordonnes: [{ title: "Adresse", content: "" }], phone: "" });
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

  /* ─── Archive ─── */
  const handleArchive = async (id: string) => {
    setActionLoading(true);
    setActionMessage("");
    const res = await archiveStore(id);
    setActionLoading(false);
    if (res.success) await refreshData();
    else setActionMessage(res.message);
  };

  /* ─── SPA refresh ─── */
  const refreshData = async () => {
    const { getStores, getStoreMetrics } = await import("@/actions/stores.actions");
    const [newMetrics, newData] = await Promise.all([
      getStoreMetrics(),
      getStores(currentPage, currentLimit, currentSearch, currentStatus),
    ]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newData.success) setData(newData.data);
    router.refresh();
  };

  /* ─── View detail ─── */
  const handleView = async (store: any) => {
    setViewStore(store);
    setViewDrawerOpen(true);
    setActionMessage("");
    const [res, anneesRes] = await Promise.all([
      getStoreProducts(store.id),
      getTenantAnneesForSelect(),
    ]);
    if (res.success) {
      setStoreProducts(res.data);
      setStockQuantities(
        Object.fromEntries(
          res.data.map((item) => [
            `${item.productId}-${item.anneeId}`,
            item.qte,
          ])
        )
      );
    }
    if (anneesRes.success) setAvailableAnnees(anneesRes.data);
  };

  const handleUpdateStockQuantity = async (
    productId: string,
    anneeId: string
  ) => {
    if (!viewStore) return;
    const key = `${productId}-${anneeId}`;
    const quantity = stockQuantities[key];
    setActionLoading(true);
    setActionMessage("");
    const res = await updateStoreProductQuantity(
      viewStore.id,
      productId,
      anneeId,
      quantity
    );
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setStoreProducts((current) =>
        current.map((item) =>
          item.productId === productId && item.anneeId === anneeId
            ? { ...item, qte: res.data.quantity }
            : item
        )
      );
      await refreshData();
    }
  };

  const handleRemoveStoreProduct = async (
    productId: string,
    anneeId: string
  ) => {
    if (!viewStore) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await removeProductFromStore(viewStore.id, productId, anneeId);
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setStoreProducts((current) =>
        current.filter(
          (item) => item.productId !== productId || item.anneeId !== anneeId
        )
      );
      await refreshData();
    }
  };

  /* ─── Associate products ─── */
  const handleOpenAssociate = async (storeId: string) => {
    setAssociateStoreId(storeId);
    setSelectedProductIds([]);
    setSelectedAnneeId("");
    setActionMessage("");
    const [productsRes, anneesRes] = await Promise.all([
      getTenantProductsForSelect(),
      getTenantAnneesForSelect(),
    ]);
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

  const handleOpenCapitals = async (store: any) => {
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
    const res = capitalId
      ? await updateStoreCapital(capitalStore.id, capitalId, capitalForm)
      : await addStoreCapital(capitalStore.id, capitalForm);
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
    setCreateInfo({ designation: "", description: "", coordonnes: [{ title: "Adresse", content: "" }], phone: "" });
    setStoreId(null);
    setOrderNumber("");
    setPaymentStatus("");
    setFormErrors({});
    setActionMessage("");
    setCreateDrawerOpen(true);
  };

  const handleSearch = () => {
    navigateWithParams({ search: searchQuery, status: statusFilter, page: "1" });
  };

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;

  return (
    <>
      <ResourcePageShell
        title="Points de vente"
        description="Vos boutiques, avec leurs ventes, dépenses et résultat par devise."
        metrics={
          metrics ? (
            <p className="text-body text-gray-600 dark:text-gray-400">
              <span className="tabular-nums font-semibold text-brand-800 dark:text-white/90">{metrics.total}</span>{" "}
              point{metrics.total > 1 ? "s" : ""} de vente ·{" "}
              <span className="tabular-nums">{metrics.actives}</span> actif{metrics.actives > 1 ? "s" : ""} ·{" "}
              <span className="tabular-nums">{metrics.totalAgents}</span> agent{metrics.totalAgents > 1 ? "s" : ""}
            </p>
          ) : null
        }
        toolbar={
          <ListToolbar
            idPrefix="pdv"
            searchLabel="Rechercher un point de vente"
            searchPlaceholder="Rechercher un point de vente"
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            onSearch={handleSearch}
            statusLabel="Filtrer par statut"
            statusValue={statusFilter}
            statusOptions={STATUS_OPTIONS}
            onStatusChange={(value) => {
              setStatusFilter(value);
              navigateWithParams({ search: searchQuery, status: value, page: "1" });
            }}
            actionLabel="Nouveau point de vente"
            onAction={openCreate}
          />
        }
        content={
          isEmpty ? null : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((s) => (
                <StoreCard
                  key={s.id}
                  store={s}
                  onView={() => handleView(s)}
                  onEdit={() => {
                    setEditId(s.id);
                    setEditData({ designation: s.designation, description: s.description });
                    setActionMessage("");
                    setEditDrawerOpen(true);
                  }}
                  onArchive={() => handleArchive(s.id)}
                  onAssociate={() => handleOpenAssociate(s.id)}
                  onCapitals={() => handleOpenCapitals(s)}
                />
              ))}
            </div>
          )
        }
        emptyState={
          isEmpty ? (
            currentSearch !== "" || currentStatus !== "" ? (
              <EmptyState
                title="Aucun point de vente trouvé"
                description="Aucun point de vente ne correspond à votre recherche."
                action={{
                  label: "Afficher tous les points de vente",
                  onClick: () => {
                    setSearchQuery("");
                    setStatusFilter("");
                    navigateWithParams({ page: "1" });
                  },
                }}
              />
            ) : (
              <EmptyState
                title="Aucun point de vente"
                description="Créez votre première boutique pour suivre ses ventes et son équipe."
                action={{ label: "Créer un point de vente", onClick: openCreate }}
              />
            )
          ) : undefined
        }
        pagination={
          data && data.totalPages > 1 ? (
            <Pagination
              currentPage={data.page}
              totalPages={data.totalPages}
              onPageChange={(p) => navigateWithParams({ search: currentSearch, status: currentStatus, page: String(p) })}
            />
          ) : null
        }
      />

      {/* ─── Create Drawer (3 steps) ─── */}
      <Drawer
        loading={actionLoading || verificationLoading}
        isOpen={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        title="Créer un point de vente"
        description="Renseignez les informations du point de vente."
      >
        {createStep === 1 && (
          <div className="space-y-4">
            <h4 className="text-value font-semibold text-brand-800 dark:text-white/90">Informations</h4>
            <div>
              <Label htmlFor="pdv-designation">Nom du point de vente *</Label>
              <Input
                id="pdv-designation"
                required
                value={createInfo.designation}
                onChange={(e) => setCreateInfo({ ...createInfo, designation: e.target.value })}
                error={!!formErrors.designation}
                hint={formErrors.designation}
              />
            </div>
            <div>
              <Label htmlFor="pdv-description">Description *</Label>
              <textarea
                id="pdv-description"
                required
                value={createInfo.description}
                onChange={(e) => setCreateInfo({ ...createInfo, description: e.target.value })}
                rows={3}
                className={textareaClass}
              />
              {formErrors.description && <p className="mt-1.5 text-body text-error-600 dark:text-error-500">{formErrors.description}</p>}
            </div>
            <div>
              <Label htmlFor="pdv-adresse">Adresse</Label>
              <Input
                id="pdv-adresse"
                autoComplete="street-address"
                value={createInfo.coordonnes[0]?.content ?? ""}
                onChange={(e) => setCreateInfo({ ...createInfo, coordonnes: [{ title: "Adresse", content: e.target.value }] })}
              />
            </div>
            {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
            <button
              type="button"
              onClick={handleCreateStep1}
              disabled={actionLoading}
              className={primaryBtn}
            >
              {actionLoading ? "Création…" : "Créer le point de vente"}
            </button>
          </div>
        )}

        {createStep === 2 && (
          <div className="space-y-4">
            <p className="text-body text-gray-500 dark:text-gray-400">Étape 2 sur 3</p>
            <h4 className="text-value font-semibold text-brand-800 dark:text-white/90">Paiement</h4>
            <p className="text-sm text-gray-500">
              La création d&apos;un point de vente coûte <strong>50 USD</strong>.
            </p>
            <div>
              <Label htmlFor="pdv-devise-paiement">Devise de paiement</Label>
              <select
                id="pdv-devise-paiement"
                value={paymentCurrency}
                onChange={(e) => setPaymentCurrency(e.target.value as "USD" | "CDF")}
                className={selectClass}
              >
                <option value="USD">USD (50 USD)</option>
                <option value="CDF">CDF (50 USD au taux du jour)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="pdv-telephone">Téléphone Mobile Money *</Label>
              <Input
                id="pdv-telephone"
                type="tel"
                autoComplete="tel"
                required
                value={createInfo.phone}
                onChange={(e) => setCreateInfo({ ...createInfo, phone: e.target.value })}
                placeholder="+243XXXXXXXXX"
              />
            </div>
            <p className="text-body text-gray-500">
              Référence : {storeRef}
            </p>
            {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => setCreateStep(1)}
                className={secondaryBtn}
              >
                Retour
              </button>
              <button
                onClick={handleInitiatePayment}
                disabled={actionLoading}
                className={primaryBtn}
              >
                {actionLoading ? "Paiement en cours..." : "Payer maintenant"}
              </button>
            </div>
          </div>
        )}

        {createStep === 3 && (
          <div className="space-y-4">
            <p className="text-body text-gray-500 dark:text-gray-400">Étape 3 sur 3</p>
            <h4 className="text-value font-semibold text-brand-800 dark:text-white/90">Vérification</h4>
            <p className="text-sm text-gray-500">
              Numéro de commande : <strong>{orderNumber}</strong>
            </p>
            <p className="text-sm text-gray-500">
              Montant : <strong>{paymentAmount} {paymentCurrency}</strong>
            </p>
            {paymentStatus && (
              <div className={`rounded-lg p-3 text-sm ${
                paymentStatus === "PAID" ? "bg-success-500/10 text-success-500" :
                paymentStatus === "FAILED" ? "bg-error-500/10 text-error-500" :
                "bg-warning-500/10 text-warning-500"
              }`}>
                Statut : {paymentStatus === "PAID" ? "Payé" : paymentStatus === "FAILED" ? "Échoué" : "En attente"}
              </div>
            )}
            {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => setCreateStep(2)}
                className={secondaryBtn}
              >
                Retour
              </button>
              <button
                onClick={handleVerifyPayment}
                disabled={verificationLoading}
                className={primaryBtn}
              >
                {verificationLoading ? "Vérification..." : "Vérifier le paiement"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Edit Drawer ─── */}
      <Drawer
        loading={actionLoading || verificationLoading}
        isOpen={editDrawerOpen}
        onClose={() => setEditDrawerOpen(false)}
        title="Modifier le point de vente"
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="pdv-edit-designation">Nom du point de vente</Label>
            <Input
              id="pdv-edit-designation"
              value={editData.designation}
              onChange={(e) => setEditData({ ...editData, designation: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="pdv-edit-description">Description</Label>
            <textarea
              id="pdv-edit-description"
              value={editData.description}
              onChange={(e) => setEditData({ ...editData, description: e.target.value })}
              rows={3}
              className={textareaClass}
            />
          </div>
          {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
          <button
            onClick={handleEdit}
            disabled={actionLoading}
            className={primaryBtn}
          >
            {actionLoading ? "Modification..." : "Enregistrer"}
          </button>
        </div>
      </Drawer>

      {/* ─── View Drawer ─── */}
      <Drawer
        loading={actionLoading || verificationLoading}
        isOpen={viewDrawerOpen}
        onClose={() => setViewDrawerOpen(false)}
        title="Détail du point de vente"
        description={viewStore?.designation ?? ""}
      >
        {viewStore && (
          <div className="space-y-4">
            <details open className="group rounded-xl border border-gray-200 dark:border-gray-700">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
                Informations générales
              </summary>
              <div className="grid grid-cols-1 gap-4 border-t sm:grid-cols-2 border-gray-100 p-4 dark:border-gray-800">
                <div><p className="text-body text-gray-500 dark:text-gray-400">Référence</p><p className="text-sm">{viewStore.reference}</p></div>
                <div><p className="text-body text-gray-500 dark:text-gray-400">Statut</p><p className="text-body">{(STATUS_LABELS[viewStore.status]?.label) ?? viewStore.status}</p></div>
                <div className="sm:col-span-2">
                  <p className="text-body text-gray-500 dark:text-gray-400">Description</p>
                  <p className="whitespace-pre-wrap break-words text-sm">{viewStore.description}</p>
                </div>
                <div><p className="text-body text-gray-500 dark:text-gray-400">Agents</p><p className="text-sm">{viewStore.nbAgents}</p></div>
                <div><p className="text-body text-gray-500 dark:text-gray-400">Articles</p><p className="text-body">{viewStore.nbProducts}</p></div>
                <div className="sm:col-span-2">
                  <p className="mb-2 text-body text-gray-500 dark:text-gray-400">Ventes, dépenses et résultat</p>
                  <StoreFigures store={viewStore} />
                </div>
              </div>
            </details>

            {viewStore.coordonnes?.length > 0 && (
              <details className="group rounded-xl border border-gray-200 dark:border-gray-700">
                <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
                  Coordonnées ({viewStore.coordonnes.length})
                </summary>
                <div className="space-y-3 border-t border-gray-100 p-4 dark:border-gray-800">
                  {viewStore.coordonnes.map((c: any, i: number) => (
                    <div key={i}>
                      <p className="text-body font-medium text-gray-600 dark:text-gray-400">{c.title}</p>
                      <p className="whitespace-pre-wrap break-words text-sm text-gray-500">{c.content}</p>
                    </div>
                  ))}
                </div>
              </details>
            )}

            <details className="group rounded-xl border border-gray-200 dark:border-gray-700">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
                Articles associés ({storeProducts.length})
              </summary>
              <div className="space-y-2 border-t border-gray-100 p-4 dark:border-gray-800">
                {storeProducts.length === 0 ? (
                  <p className="text-sm text-gray-500">Aucun article associé à ce point de vente.</p>
                ) : storeProducts.map((sp) => (
                  <details key={`${sp.productId}-${sp.anneeId}`} className="rounded-lg border border-gray-200 dark:border-gray-700">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 py-2 text-body font-medium">
                      <span>{sp.designation}</span>
                      <span className="text-body text-gray-500">Quantité : {sp.qte}</span>
                    </summary>
                    <div className="space-y-3 border-t border-gray-100 px-3 py-3 dark:border-gray-800">
                      <p className="text-body text-gray-500">{sp.anneeLabel}</p>
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="min-w-32 flex-1">
                          <Label htmlFor={`pdv-qte-${sp.productId}-${sp.anneeId}`}>Quantité en stock</Label>
                          <Input
                            id={`pdv-qte-${sp.productId}-${sp.anneeId}`}
                            type="number"
                            min="0"
                            step={1}
                            value={stockQuantities[`${sp.productId}-${sp.anneeId}`] ?? sp.qte}
                            onChange={(e) =>
                              setStockQuantities((current) => ({
                                ...current,
                                [`${sp.productId}-${sp.anneeId}`]: Number(e.target.value),
                              }))
                            }
                          />
                        </div>
                        <button
                          onClick={() => handleUpdateStockQuantity(sp.productId, sp.anneeId)}
                          disabled={actionLoading}
                          className={primaryBtn}
                        >
                          Enregistrer
                        </button>
                        <button
                          onClick={() => handleRemoveStoreProduct(sp.productId, sp.anneeId)}
                          disabled={actionLoading || sp.qte > 0}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-body font-medium text-error-600 hover:bg-error-50 disabled:cursor-not-allowed disabled:opacity-50"
                          title={sp.qte > 0 ? "Ramenez la quantité à zéro avant le retrait" : "Retirer cet article"}
                        >
                          <TrashBinIcon className="h-4 w-4" aria-hidden="true" /> Retirer
                        </button>
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            </details>
            {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
          </div>
        )}
      </Drawer>

      <Drawer
        loading={actionLoading || verificationLoading}
        isOpen={capitalDrawerOpen}
        onClose={() => setCapitalDrawerOpen(false)}
        title="Capitaux du point de vente"
        description={capitalStore?.designation ?? ""}
      >
        <div className="space-y-5">
          {capitalStore?.capitals?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-value font-semibold text-brand-800 dark:text-white/90">Capitaux enregistrés</h4>
              {capitalStore.capitals.map((capital: any) => (
                <div key={capital.id} className="flex items-center justify-between rounded-lg border border-gray-200 p-3 dark:border-gray-700">
                  <div>
                    <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                      <Money amount={capital.amount} currency={capital.currency} nativeOnly />
                    </p>
                    <p className="text-body text-gray-500">
                      {availableAnnees.find((annee) => annee.id === capital.anneeId)?.label ?? "Exercice"} - {capital.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setCapitalId(capital.id);
                        setCapitalForm({
                          anneeId: capital.anneeId,
                          amount: capital.amount,
                          currency: capital.currency,
                          status: capital.status,
                        });
                        setActionMessage("");
                      }}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                      aria-label="Modifier le capital"
                    >
                      <PencilIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      onClick={() => handleDeleteCapital(capital.id)}
                      disabled={actionLoading}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-error-600 hover:bg-error-50 disabled:opacity-50"
                      aria-label="Supprimer le capital"
                    >
                      <TrashBinIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
            <h4 className="mb-4 text-sm font-medium text-gray-800 dark:text-white/90">
              {capitalId ? "Modifier le capital" : "Ajouter un capital"}
            </h4>
            <div className="space-y-4">
              <div>
                <Label htmlFor="pdv-capital-exercice">Exercice *</Label>
                <select
                  id="pdv-capital-exercice"
                  value={capitalForm.anneeId}
                  onChange={(e) => setCapitalForm({ ...capitalForm, anneeId: e.target.value })}
                  className={selectClass}
                >
                  <option value="">Sélectionner un exercice actif</option>
                  {availableAnnees.map((annee) => (
                    <option key={annee.id} value={annee.id}>{annee.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="pdv-capital-montant">Montant *</Label>
                  <Input
                    id="pdv-capital-montant"
                    type="number"
                    min="0"
                    value={capitalForm.amount}
                    onChange={(e) => setCapitalForm({ ...capitalForm, amount: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label htmlFor="pdv-capital-devise">Devise *</Label>
                  <select
                    id="pdv-capital-devise"
                    value={capitalForm.currency}
                    onChange={(e) => setCapitalForm({ ...capitalForm, currency: e.target.value as "USD" | "CDF" })}
                    className={selectClass}
                  >
                    <option value="CDF">CDF</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              <div>
                <Label htmlFor="pdv-capital-statut">Statut *</Label>
                <select
                  id="pdv-capital-statut"
                  value={capitalForm.status}
                  onChange={(e) => setCapitalForm({ ...capitalForm, status: e.target.value as typeof capitalForm.status })}
                  className={selectClass}
                >
                  <option value="PENDING">En attente</option>
                  <option value="ACTIVE">Actif</option>
                  <option value="CLOSED">Clôturé</option>
                  <option value="CANCELLED">Annulé</option>
                </select>
              </div>
              {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
              <div className="flex flex-wrap gap-3">
                {capitalId && (
                  <button
                    onClick={resetCapitalForm}
                    className={secondaryBtn}
                  >
                    Annuler
                  </button>
                )}
                <button
                  onClick={handleSaveCapital}
                  disabled={actionLoading || !capitalForm.anneeId}
                  className={primaryBtn}
                >
                  {actionLoading ? "Enregistrement..." : capitalId ? "Modifier" : "Ajouter"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Drawer>

      {/* ─── Associate Products Drawer ─── */}
      <Drawer
        loading={actionLoading || verificationLoading}
        isOpen={associateDrawerOpen}
        onClose={() => setAssociateDrawerOpen(false)}
        title="Associer des articles"
        description="Choisissez l'exercice, puis les articles à associer à ce point de vente."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="pdv-associer-exercice">Exercice *</Label>
            <select
              id="pdv-associer-exercice"
              value={selectedAnneeId}
              onChange={(e) => setSelectedAnneeId(e.target.value)}
              className={selectClass}
            >
              <option value="">Sélectionner un exercice</option>
              {availableAnnees.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>
          <div>
            <p className="mb-1.5 text-body font-medium text-gray-700 dark:text-gray-400" id="pdv-associer-articles">Articles *</p>
            {availableProducts.length === 0 ? (
              <p className="text-body text-gray-500 dark:text-gray-400">
                Aucun article disponible. Créez d&apos;abord un article dans le catalogue.
              </p>
            ) : (
              <div
                role="group"
                aria-labelledby="pdv-associer-articles"
                className="max-h-72 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700"
              >
                {availableProducts.map((p) => (
                  <label
                    key={p.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-gray-100 px-4 py-2 text-body last:border-b-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.05]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedProductIds.includes(p.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedProductIds([...selectedProductIds, p.id]);
                        } else {
                          setSelectedProductIds(selectedProductIds.filter((id) => id !== p.id));
                        }
                      }}
                      className="h-5 w-5 rounded border-gray-300"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-gray-800 dark:text-white/90">{p.designation}</span>
                      <span className="block text-body text-gray-500">{p.code}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
          {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
          <button
            onClick={handleAssociate}
            disabled={actionLoading || !selectedAnneeId || selectedProductIds.length === 0}
            className={primaryBtn}
          >
            {actionLoading ? "Association…" : "Associer les articles"}
          </button>
        </div>
      </Drawer>
    </>
  );
}
