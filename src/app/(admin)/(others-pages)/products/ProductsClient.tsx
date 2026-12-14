"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";

import type { PaginatedProducts, ProductMetrics } from "@/actions/products.actions";
import { createProduct, updateProduct, archiveProduct, deleteProduct } from "@/actions/products.actions";
import { exportProductSales } from "@/actions/exports.actions";
import CardActionMenu from "@/components/common/CardActionMenu";
import EmptyState from "@/components/common/EmptyState";
import ListToolbar from "@/components/common/ListToolbar";
import Money from "@/components/common/Money";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Pagination from "@/components/tables/Pagination";
import { Drawer } from "@/components/ui/drawer";
import { Modal } from "@/components/ui/modal";
import Badge from "@/components/ui/badge/Badge";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import { useCurrency } from "@/context/CurrencyContext";
import { formCurrency, isCurrency, type Currency } from "@/lib/utils/money";
import { PencilIcon, BoxIcon } from "@/icons";

interface ProductsClientProps {
  initialData: PaginatedProducts | null;
  initialMetrics: ProductMetrics | null;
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
  { value: "ARCHIVED", label: "Archivés" },
];

type ProductFormData = {
  designation: string;
  categorie: string;
  code: string;
  price: Array<{ amount: number; currency: string }>;
  photos: Array<{ title: string; url: string }>;
  description: Array<{ title: string; content: string }>;
};

const emptyForm = (currency: Currency): ProductFormData => ({
  designation: "",
  categorie: "",
  code: "",
  price: [{ amount: 0, currency }],
  photos: [],
  description: [],
});

/** Vérifie les prix côté client avec les mêmes règles que l'action serveur. */
function validatePrices(prices: Array<{ amount: number; currency: string }>): string {
  if (prices.length === 0) return "Ajoutez au moins un prix.";
  if (prices.some((p) => !Number.isFinite(p.amount) || p.amount <= 0)) {
    return "Le prix doit être supérieur à 0.";
  }
  return "";
}

function ProductCard({
  product,
  onEdit,
  onArchive,
  onDelete,
  onExport,
}: {
  product: any;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const { preference: preferred } = useCurrency();
  const status = STATUS_LABELS[product.status] ?? { label: product.status, color: "light" as const };
  const mainPhoto = product.photos?.[0]?.url;
  const prices: Array<{ amount: number; currency: string }> = product.price ?? [];
  const shownPrices = preferred === "ALL" ? prices : prices.filter((p) => p.currency === preferred);

  return (
    <div className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800">
          {mainPhoto ? (
            <img src={mainPhoto} alt="" className="h-14 w-14 rounded-lg object-cover" />
          ) : (
            <BoxIcon aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-value font-semibold text-brand-800 dark:text-white/90">
            {product.designation}
          </h3>
          <p className="mt-0.5 text-body text-gray-500 dark:text-gray-400">
            {product.code} · {product.categorie}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge color={status.color}>{status.label}</Badge>
            {shownPrices.map(
              (price) =>
                isCurrency(price.currency) && (
                  <Money
                    key={price.currency}
                    amount={price.amount}
                    currency={price.currency}
                    className="text-value font-semibold text-gray-800 dark:text-white/90"
                  />
                ),
            )}
            {shownPrices.length === 0 && preferred !== "ALL" && (
              <span className="text-body text-gray-500 dark:text-gray-400">Pas de prix en {preferred}</span>
            )}
          </div>
          <p className="mt-2 text-body text-gray-500 dark:text-gray-400">
            Vendus : <span className="tabular-nums">{product.totalVendu}</span> · Stocks :{" "}
            <span className="tabular-nums">{product.nbStocks}</span>
          </p>
        </div>
      </div>
      {product.description?.length > 0 && (
        <details className="mt-4 rounded-lg border border-gray-100 dark:border-gray-800">
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-body font-medium text-gray-700 dark:text-gray-300">
            Description
          </summary>
          <div className="space-y-3 border-t border-gray-100 px-3 py-3 dark:border-gray-800">
            {product.description.map((item: { title: string; content: string }, index: number) => (
              <div key={`${item.title}-${index}`}>
                {item.title && <p className="text-body font-medium text-gray-600 dark:text-gray-400">{item.title}</p>}
                <p className="whitespace-pre-wrap break-words text-body text-gray-500">{item.content}</p>
              </div>
            ))}
          </div>
        </details>
      )}
      <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          <PencilIcon className="h-4 w-4" aria-hidden="true" /> Modifier
        </button>
        <CardActionMenu
          label={`Plus d'actions pour l'article ${product.designation}`}
          items={[
            { label: "Exporter les ventes", onClick: onExport },
            { label: "Archiver", onClick: onArchive, disabled: product.status === "ARCHIVED" },
            { label: "Supprimer", onClick: onDelete, danger: true },
          ]}
        />
      </div>
    </div>
  );
}

function StepHeader({ step, total, title, hint }: { step: number; total: number; title: string; hint: string }) {
  return (
    <div>
      <p className="text-body text-gray-500 dark:text-gray-400">
        Étape {step} sur {total}
      </p>
      <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"}`} />
        ))}
      </div>
      <h4 className="mt-3 text-value font-semibold text-brand-800 dark:text-white/90">{title}</h4>
      <p className="mt-0.5 text-body text-gray-500 dark:text-gray-400">{hint}</p>
    </div>
  );
}

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-5 py-2 text-body font-medium text-white hover:bg-brand-600 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-5 py-2 text-body font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.05]";
const textareaClass =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-body text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Lignes de prix : montant et devise, avec libellés associés. */
function PriceFields({
  prices,
  onChange,
  error,
  idPrefix,
}: {
  prices: Array<{ amount: number; currency: string }>;
  onChange: (prices: Array<{ amount: number; currency: string }>) => void;
  error?: string;
  idPrefix: string;
}) {
  return (
    <div className="space-y-3">
      {prices.map((p, i) => (
        <div key={i} className="flex flex-wrap gap-3">
          <div className="flex-1">
            <Label htmlFor={`${idPrefix}-montant-${i}`}>Prix *</Label>
            <Input
              id={`${idPrefix}-montant-${i}`}
              type="number"
              min="0"
              step={0.01}
              value={p.amount || ""}
              placeholder="0"
              required
              error={!!error}
              onChange={(e) => {
                const next = [...prices];
                next[i] = { ...next[i], amount: Number(e.target.value) };
                onChange(next);
              }}
            />
          </div>
          <div className="w-28">
            <Label htmlFor={`${idPrefix}-devise-${i}`}>Devise</Label>
            <Select
              id={`${idPrefix}-devise-${i}`}
              options={[
                { value: "USD", label: "USD" },
                { value: "CDF", label: "CDF" },
              ]}
              defaultValue={p.currency}
              onChange={(value) => {
                const next = [...prices];
                next[i] = { ...next[i], currency: value };
                onChange(next);
              }}
            />
          </div>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-body text-error-600 dark:text-error-500">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ProductsClient({
  initialData,
  initialMetrics,
  currentPage,
  currentLimit,
  currentSearch,
  currentStatus,
}: ProductsClientProps) {
  const router = useRouter();
  const { preference: preferred } = useCurrency();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);

  /* Create form */
  const [createStep, setCreateStep] = useState(1);
  const [formData, setFormData] = useState<ProductFormData>(emptyForm(formCurrency(preferred)));
  const [editId, setEditId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  /* Delete */
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<{ id: string; designation: string } | null>(null);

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
      router.push(`/products?${sp.toString()}`);
    },
    [router, currentLimit]
  );

  const openCreate = () => {
    setCreateStep(1);
    setFormData(emptyForm(formCurrency(preferred)));
    setFormErrors({});
    setActionMessage("");
    setCreateDrawerOpen(true);
  };

  /* ─── Validation par étape ─── */
  const validateInfo = (): boolean => {
    const errors: Record<string, string> = {};
    if (formData.designation.trim().length < 2) errors.designation = "Indiquez le nom de l'article (2 caractères au moins).";
    if (formData.categorie.trim().length < 2) errors.categorie = "Indiquez une catégorie (2 caractères au moins).";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validatePrice = (): boolean => {
    const message = validatePrices(formData.price);
    setFormErrors(message ? { price: message } : {});
    return !message;
  };

  /* ─── Create ─── */
  const handleCreate = async () => {
    if (!validateInfo() || !validatePrice()) return;
    setActionLoading(true);
    setFormErrors({});
    setActionMessage("");
    const res = await createProduct(formData);
    setActionLoading(false);
    if (res.success) {
      setCreateDrawerOpen(false);
      setCreateStep(1);
      setFormData(emptyForm(formCurrency(preferred)));
      await refreshData();
    } else {
      if (res.errors) {
        setFormErrors(res.errors);
        if (res.errors.designation || res.errors.categorie) setCreateStep(1);
        else if (res.errors.price) setCreateStep(2);
      }
      setActionMessage(res.message);
    }
  };

  /* ─── Edit ─── */
  const handleEdit = async () => {
    if (!editId) return;
    const errors: Record<string, string> = {};
    if (formData.designation.trim().length < 2) errors.designation = "Indiquez le nom de l'article (2 caractères au moins).";
    if (formData.categorie.trim().length < 2) errors.categorie = "Indiquez une catégorie (2 caractères au moins).";
    const priceMessage = validatePrices(formData.price);
    if (priceMessage) errors.price = priceMessage;
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await updateProduct(editId, formData);
    setActionLoading(false);
    if (res.success) {
      setEditDrawerOpen(false);
      setEditId(null);
      await refreshData();
    } else {
      if (res.errors) setFormErrors(res.errors);
      setActionMessage(res.message);
    }
  };

  /* ─── Archive ─── */
  const handleArchive = async (id: string) => {
    setActionLoading(true);
    setActionMessage("");
    const res = await archiveProduct(id);
    setActionLoading(false);
    if (res.success) await refreshData();
    else setActionMessage(res.message);
  };

  /* ─── Delete ─── */
  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await deleteProduct(productToDelete.id);
    setActionLoading(false);
    if (res.success) {
      setDeleteModalOpen(false);
      setProductToDelete(null);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── SPA refresh ─── */
  const refreshData = async () => {
    const { getProducts, getProductMetrics } = await import("@/actions/products.actions");
    const [newMetrics, newData] = await Promise.all([
      getProductMetrics(),
      getProducts(currentPage, currentLimit, currentSearch, currentStatus),
    ]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newData.success) setData(newData.data);
    router.refresh();
  };

  /* ─── Export ─── */
  const handleExport = async (productId: string) => {
    setActionLoading(true);
    const res = await exportProductSales(productId);
    setActionLoading(false);
    if (res.success && res.data) {
      const blob = new Blob([new Uint8Array(res.data.buffer)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Search ─── */
  const handleSearch = () => {
    navigateWithParams({ search: searchQuery, status: statusFilter, page: "1" });
  };

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;
  const hasFilter = currentSearch !== "" || currentStatus !== "";

  return (
    <>
      <ResourcePageShell
        title="Articles"
        description="Les produits et services que vous vendez."
        metrics={
          metrics ? (
            <p className="text-body text-gray-600 dark:text-gray-400">
              <span className="tabular-nums font-semibold text-brand-800 dark:text-white/90">{metrics.total}</span>{" "}
              article{metrics.total > 1 ? "s" : ""} ·{" "}
              <span className="tabular-nums">{metrics.actifs}</span> actif{metrics.actifs > 1 ? "s" : ""} ·{" "}
              <span className="tabular-nums">{metrics.inactifs}</span> inactif{metrics.inactifs > 1 ? "s" : ""}
              {metrics.plusVendu?.designation ? <> · le plus vendu : {metrics.plusVendu.designation}</> : null}
            </p>
          ) : null
        }
        toolbar={
          <ListToolbar
            idPrefix="articles"
            searchLabel="Rechercher un article"
            searchPlaceholder="Rechercher un article"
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
            actionLabel="Nouvel article"
            onAction={openCreate}
          />
        }
        content={
          isEmpty ? null : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onEdit={() => {
                    setEditId(p.id);
                    setFormData({
                      designation: p.designation,
                      categorie: p.categorie,
                      code: p.code,
                      price: p.price,
                      photos: p.photos,
                      description: p.description,
                    });
                    setFormErrors({});
                    setActionMessage("");
                    setEditDrawerOpen(true);
                  }}
                  onArchive={() => handleArchive(p.id)}
                  onDelete={() => {
                    setProductToDelete({ id: p.id, designation: p.designation });
                    setActionMessage("");
                    setDeleteModalOpen(true);
                  }}
                  onExport={() => handleExport(p.id)}
                />
              ))}
            </div>
          )
        }
        emptyState={
          isEmpty ? (
            hasFilter ? (
              <EmptyState
                title="Aucun article trouvé"
                description="Aucun article ne correspond à votre recherche. Essayez un autre mot ou affichez tous les articles."
                action={{
                  label: "Afficher tous les articles",
                  onClick: () => {
                    setSearchQuery("");
                    setStatusFilter("");
                    navigateWithParams({ page: "1" });
                  },
                }}
              />
            ) : (
              <EmptyState
                title="Aucun article"
                description="Ajoutez votre premier article pour pouvoir le vendre."
                action={{ label: "Ajouter un article", onClick: openCreate }}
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

      {actionMessage && !createDrawerOpen && !editDrawerOpen && !deleteModalOpen && (
        <p role="alert" className="mt-4 text-body text-error-600 dark:text-error-500">
          {actionMessage}
        </p>
      )}

      {/* Create Drawer */}
      <Drawer loading={actionLoading}
        isOpen={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        title="Ajouter un article"
        description="Trois étapes : informations, prix, présentation."
      >
        {createStep === 1 && (
          <div className="space-y-4">
            <StepHeader step={1} total={3} title="Informations" hint="Le nom et la catégorie que vous verrez dans la liste." />
            <div>
              <Label htmlFor="article-designation">Nom de l&apos;article *</Label>
              <Input
                id="article-designation"
                value={formData.designation}
                required
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                error={!!formErrors.designation}
                hint={formErrors.designation}
              />
            </div>
            <div>
              <Label htmlFor="article-categorie">Catégorie *</Label>
              <Input
                id="article-categorie"
                value={formData.categorie}
                required
                onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                error={!!formErrors.categorie}
                hint={formErrors.categorie}
              />
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => validateInfo() && setCreateStep(2)} className={primaryBtn}>
                Suivant : prix
              </button>
            </div>
          </div>
        )}
        {createStep === 2 && (
          <div className="space-y-4">
            <StepHeader step={2} total={3} title="Prix" hint="Le prix de vente doit être supérieur à 0." />
            <PriceFields
              idPrefix="article-creation"
              prices={formData.price}
              onChange={(price) => setFormData({ ...formData, price })}
              error={formErrors.price}
            />
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => setCreateStep(1)} className={secondaryBtn}>
                Retour
              </button>
              <button type="button" onClick={() => validatePrice() && setCreateStep(3)} className={primaryBtn}>
                Suivant : présentation
              </button>
            </div>
          </div>
        )}
        {createStep === 3 && (
          <div className="space-y-4">
            <StepHeader step={3} total={3} title="Présentation" hint="Facultatif : quelques mots pour décrire l'article." />
            <div>
              <Label htmlFor="article-description">Description</Label>
              <textarea
                id="article-description"
                value={formData.description?.[0]?.content ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    description: [{ title: "Description", content: e.target.value }],
                  })
                }
                rows={4}
                className={textareaClass}
              />
            </div>
            {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => setCreateStep(2)} className={secondaryBtn}>
                Retour
              </button>
              <button type="button" onClick={handleCreate} disabled={actionLoading} className={primaryBtn}>
                {actionLoading ? "Création…" : "Créer l'article"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Edit Drawer */}
      {editDrawerOpen && (
        <Drawer loading={actionLoading}
          isOpen={editDrawerOpen}
          onClose={() => setEditDrawerOpen(false)}
          title="Modifier l'article"
          description={formData.designation}
        >
          <div className="space-y-4">
            <div>
              <Label htmlFor="article-edit-designation">Nom de l&apos;article *</Label>
              <Input
                id="article-edit-designation"
                value={formData.designation}
                required
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                error={!!formErrors.designation}
                hint={formErrors.designation}
              />
            </div>
            <div>
              <Label htmlFor="article-edit-categorie">Catégorie *</Label>
              <Input
                id="article-edit-categorie"
                value={formData.categorie}
                required
                onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                error={!!formErrors.categorie}
                hint={formErrors.categorie}
              />
            </div>
            <div>
              <Label htmlFor="article-edit-description">Description</Label>
              <textarea
                id="article-edit-description"
                value={formData.description?.[0]?.content ?? ""}
                onChange={(e) => setFormData({
                  ...formData,
                  description: [{ title: "Description", content: e.target.value }],
                })}
                rows={5}
                className={textareaClass}
              />
            </div>
            <PriceFields
              idPrefix="article-edit"
              prices={formData.price}
              onChange={(price) => setFormData({ ...formData, price })}
              error={formErrors.price}
            />
            {actionMessage && <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
            <button type="button" onClick={handleEdit} disabled={actionLoading} className={primaryBtn}>
              {actionLoading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </Drawer>
      )}

      {/* Delete Modal */}
      <Modal loading={actionLoading} isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)}>
        <div className="p-6 text-center">
          <h3 className="mb-2 break-words text-value font-semibold text-brand-800 dark:text-white/90">
            Supprimer l&apos;article {productToDelete?.designation}
          </h3>
          <p className="mb-6 text-body text-gray-500 dark:text-gray-400">
            Cette action est définitive. Pour garder l&apos;historique des ventes, archivez plutôt l&apos;article.
          </p>
          {actionMessage && <p role="alert" className="mb-4 text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={() => setDeleteModalOpen(false)} className={secondaryBtn}>
              Annuler
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              disabled={actionLoading}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-error-500 px-5 py-2 text-body font-medium text-white hover:bg-error-600 disabled:opacity-50"
            >
              {actionLoading ? "Suppression…" : "Supprimer l'article"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
