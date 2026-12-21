"use client";

import { type FormEvent, useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import type { PaginatedProducts, ProductListItem, ProductMetrics } from "@/actions/products.actions";
import { createProduct, updateProduct, archiveProduct, deleteProduct, getProducts, getProductMetrics } from "@/actions/products.actions";
import { exportProductSales } from "@/actions/exports.actions";
import ConfirmDeleteModal from "@/app/(platform)/platform/(secure)/evenements/ConfirmDeleteModal";
import Money from "@/components/common/Money";
import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, Segmented, StatusPill, cx, list, pillButton, searchInput, type Tone } from "@/components/console/ui";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { AngleLeftIcon, AngleRightIcon, BoxIcon, CheckCircleIcon, DownloadIcon, FolderIcon, PencilIcon, PieChartIcon, PlusIcon, ShootingStarIcon } from "@/icons";
import { formCurrency, isCurrency, matchesPreference, type Currency } from "@/lib/utils/money";
import { PriceFields, PurchasePriceField, StepHeader, btn, textareaClass, validatePrices, type ProductFormData } from "./ProductForms";

export interface CatalogOverview {
  byStatus: { ACTIVE: number; INACTIVE: number; ARCHIVED: number };
  categories: Array<{ label: string; count: number }>;
}

interface ProductsClientProps {
  initialData: PaginatedProducts | null;
  initialMetrics: ProductMetrics | null;
  overview: CatalogOverview | null;
  currentPage: number;
  currentLimit: number;
  currentSearch: string;
  currentStatus: string;
}

const STATUS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actif", tone: "success" },
  INACTIVE: { label: "Inactif", tone: "neutral" },
  ARCHIVED: { label: "Archivé", tone: "warning" },
};

const emptyForm = (currency: Currency): ProductFormData => ({
  designation: "",
  categorie: "",
  code: "",
  price: [{ amount: 0, currency }],
  purchasePrice: [],
  photos: [],
  description: [],
});

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

/* ── Prix d'un article selon la devise choisie (jamais de conversion) ─────── */
function PriceFigure({ prices }: { prices: ProductListItem["price"] }) {
  const { preference } = useCurrency();
  const shown = prices.filter((p) => isCurrency(p.currency) && matchesPreference(p.currency, preference));
  if (shown.length === 0) {
    return <span className="text-sm text-gray-500 dark:text-gray-400">{preference === "ALL" ? "Sans prix" : `Pas de prix en ${preference}`}</span>;
  }
  return <MoneyFigure lines={shown} secondaryClassName="text-sm" />;
}

function ProductThumb({ product }: { product: ProductListItem }) {
  const photo = product.photos?.[0]?.url;
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />;
  }
  return <Avatar name={product.designation} seed={product.id} />;
}

/* ── Carte compacte d'un article ──────────────────────────────────────────── */
function ProductCard({
  product,
  onOpen,
  onEdit,
  onArchive,
  onDelete,
  onExport,
}: {
  product: ProductListItem;
  onOpen: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const status = STATUS[product.status] ?? { label: product.status, tone: "neutral" as Tone };
  return (
    // focus-within / hover : le menu « ··· » ouvert passe au-dessus des cartes suivantes (chaque carte translatée crée un contexte d'empilement).
    <li className={cx(list.card, "hover:z-20 focus-within:z-20")}>
      <div className="flex items-start gap-3">
        <ProductThumb product={product} />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className={cx(list.title, list.stretched, "block w-full text-left")}>
            {product.designation}
          </button>
          <p className={list.sub}>{[product.code, product.categorie].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="relative z-10 -mr-1 -mt-1">
          <ActionMenu
            label={`Actions pour l'article ${product.designation}`}
            items={[
              { label: "Voir la fiche", onClick: onOpen },
              { label: "Modifier", onClick: onEdit },
              { label: "Exporter les ventes (Excel)", onClick: onExport },
              { label: "Archiver", onClick: onArchive, hidden: product.status === "ARCHIVED" },
              { label: "Supprimer", onClick: onDelete, danger: true },
            ]}
          />
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className={list.amount}>
          <PriceFigure prices={product.price} />
        </div>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>
      <p className={cx(list.meta, "mt-2")}>
        <span className="tabular-nums">{product.totalVendu.toLocaleString("fr-FR")}</span> {plural(product.totalVendu, "vendu", "vendus")} ·{" "}
        <span className="tabular-nums">{product.nbStocks}</span> {plural(product.nbStocks, "stock", "stocks")}
      </p>
    </li>
  );
}

export default function ProductsClient({ initialData, initialMetrics, overview, currentPage, currentLimit, currentSearch, currentStatus }: ProductsClientProps) {
  const router = useRouter();
  const { preference: preferred } = useCurrency();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);
  // Après router.refresh() (changement de page, de filtre ou de devise), on reprend les données du serveur.
  const [seen, setSeen] = useState(initialData);
  if (seen !== initialData) {
    setSeen(initialData);
    setData(initialData);
    setMetrics(initialMetrics);
  }

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [detail, setDetail] = useState<ProductListItem | null>(null);

  /* Formulaires */
  const [createStep, setCreateStep] = useState(1);
  const [formData, setFormData] = useState<ProductFormData>(emptyForm(formCurrency(preferred)));
  const [editId, setEditId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  /* Suppression */
  const [productToDelete, setProductToDelete] = useState<{ id: string; designation: string } | null>(null);

  /* Recherche */
  const [searchQuery, setSearchQuery] = useState(currentSearch);

  const navigateWithParams = useCallback(
    (params: Record<string, string>) => {
      const sp = new URLSearchParams();
      sp.set("page", params.page || "1");
      sp.set("limit", params.limit || String(currentLimit));
      if (params.search) sp.set("search", params.search);
      if (params.status) sp.set("status", params.status);
      router.push(`/products?${sp.toString()}`, { scroll: false });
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

  const openEdit = (p: ProductListItem) => {
    setDetail(null);
    setEditId(p.id);
    setFormData({ designation: p.designation, categorie: p.categorie, code: p.code, price: p.price, purchasePrice: p.purchasePrice ?? [], photos: p.photos, description: p.description });
    setFormErrors({});
    setActionMessage("");
    setEditDrawerOpen(true);
  };

  const askDelete = (p: ProductListItem) => {
    setDetail(null);
    setActionMessage("");
    setProductToDelete({ id: p.id, designation: p.designation });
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

  /* ─── Rafraîchissement sans rechargement complet ─── */
  const refreshData = async () => {
    const [newMetrics, newData] = await Promise.all([getProductMetrics(), getProducts(currentPage, currentLimit, currentSearch, currentStatus)]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newData.success) setData(newData.data);
    router.refresh();
  };

  /* ─── Création ─── */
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

  /* ─── Modification ─── */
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

  /* ─── Archivage ─── */
  const handleArchive = async (id: string) => {
    setDetail(null);
    setActionLoading(true);
    setActionMessage("");
    const res = await archiveProduct(id);
    setActionLoading(false);
    if (res.success) await refreshData();
    else setActionMessage(res.message);
  };

  /* ─── Suppression ─── */
  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await deleteProduct(productToDelete.id);
    setActionLoading(false);
    if (res.success) {
      setProductToDelete(null);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Export Excel des ventes d'un article ─── */
  const handleExport = async (productId: string) => {
    setActionLoading(true);
    setActionMessage("");
    const res = await exportProductSales(productId);
    setActionLoading(false);
    if (res.success && res.data) {
      const blob = new Blob([new Uint8Array(res.data.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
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

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    navigateWithParams({ search: searchQuery.trim(), status: currentStatus, page: "1" });
  };

  const items = data?.items ?? [];
  const hasFilter = currentSearch !== "" || currentStatus !== "";
  const byStatus = overview?.byStatus ?? { ACTIVE: metrics?.actifs ?? 0, INACTIVE: metrics?.inactifs ?? 0, ARCHIVED: 0 };
  const total = metrics?.total ?? byStatus.ACTIVE + byStatus.INACTIVE + byStatus.ARCHIVED;
  const activePct = total > 0 ? Math.round((byStatus.ACTIVE / total) * 100) : 0;
  const categories = overview?.categories ?? [];
  const top = metrics?.plusVendu ?? null;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Catalogue" }, { label: "Articles" }]}
        title="Articles"
        subtitle="Les produits et services que vous vendez, avec leurs prix et leurs ventes."
        actions={
          <button type="button" onClick={openCreate} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouvel article
          </button>
        }
      />

      {actionMessage && !createDrawerOpen && !editDrawerOpen && !productToDelete && (
        <p role="alert" className="rounded-2xl bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          {actionMessage}
        </p>
      )}

      {/* Chiffres du catalogue */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<BoxIcon />} label="Articles" value={total.toLocaleString("fr-FR")} hint="Dans le catalogue" />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Actifs" value={byStatus.ACTIVE.toLocaleString("fr-FR")} hint="Proposés à la vente" />
        <StatCard
          index={3}
          icon={<FolderIcon />}
          iconColor="warning"
          label="Inactifs ou archivés"
          value={(byStatus.INACTIVE + byStatus.ARCHIVED).toLocaleString("fr-FR")}
          hint={`${byStatus.INACTIVE} ${plural(byStatus.INACTIVE, "inactif", "inactifs")} · ${byStatus.ARCHIVED} ${plural(byStatus.ARCHIVED, "archivé", "archivés")}`}
        />
        <StatCard
          index={4}
          icon={<ShootingStarIcon />}
          label="Le plus vendu"
          value={top ? top.total.toLocaleString("fr-FR") : "–"}
          hint={top ? `${plural(top.total, "unité", "unités")} · ${top.designation}` : "Aucune vente pour le moment"}
        />
      </div>

      {/* Bento : répartition par catégorie + part d'articles actifs */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8">
          {categories.length > 0 ? (
            <BarSeriesChart
              categories={categories.map((c) => c.label)}
              series={[{ id: "articles", label: "Articles", data: categories.map((c) => c.count) }]}
              highlight={0}
              height={260}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Articles par catégorie</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Articles actifs et inactifs · la catégorie la plus fournie en bleu</p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Articles par catégorie</h2>
              <Empty icon={<PieChartIcon />} title="Aucune catégorie" hint="La répartition apparaît dès que vous ajoutez vos premiers articles." action={<button type="button" onClick={openCreate} className={cx(pillButton.primary, "pl-5")}>Ajouter un article</button>} />
            </>
          )}
        </Panel>

        <Panel index={6} title="Articles proposés à la vente" subtitle="Part des articles actifs dans le catalogue" className="lg:col-span-4">
          {total === 0 ? (
            <Empty icon={<BoxIcon />} title="Catalogue vide" hint="Ajoutez un article pour suivre sa disponibilité." />
          ) : (
            <>
              <div className="flex justify-center">
                <RadialStat percent={activePct} label="actifs" gauge size={210} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2">
                {(["ACTIVE", "INACTIVE", "ARCHIVED"] as const).map((s) => (
                  <div key={s} className="rounded-2xl bg-gray-50 p-3 text-center dark:bg-white/[0.03]">
                    <dt className="text-[11px] text-gray-500 dark:text-gray-400">{STATUS[s].label}s</dt>
                    <dd className="num mt-1 text-xl font-light text-gray-900 dark:text-white">{byStatus[s]}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Panel>
      </div>

      {/* Catalogue : recherche, filtre par statut, cartes compactes */}
      <Panel index={7} title="Catalogue" subtitle={data ? `${data.items.length} article${data.items.length > 1 ? "s" : ""} sur cette page` : undefined}>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={submitSearch} className="relative w-full lg:max-w-sm" role="search">
            <label htmlFor="articles-recherche" className="sr-only">
              Rechercher un article
            </label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input id="articles-recherche" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Nom, code ou catégorie" className={searchInput} />
          </form>
          <Segmented
            value={currentStatus || "ALL"}
            onChange={(v) => navigateWithParams({ search: currentSearch, status: v === "ALL" ? "" : v, page: "1" })}
            options={[
              { value: "ALL", label: "Tous", count: total },
              { value: "ACTIVE", label: "Actifs", count: byStatus.ACTIVE },
              { value: "INACTIVE", label: "Inactifs", count: byStatus.INACTIVE },
              { value: "ARCHIVED", label: "Archivés", count: byStatus.ARCHIVED },
            ]}
          />
        </div>

        {items.length === 0 ? (
          hasFilter ? (
            <Empty
              icon={<BoxIcon />}
              title="Aucun article trouvé"
              hint="Aucun article ne correspond à votre recherche ou à ce statut."
              action={
                <button type="button" onClick={() => { setSearchQuery(""); navigateWithParams({ page: "1" }); }} className={pillButton.ghost}>
                  Afficher tous les articles
                </button>
              }
            />
          ) : (
            <Empty icon={<BoxIcon />} title="Aucun article" hint="Ajoutez votre premier article pour pouvoir le vendre." action={<button type="button" onClick={openCreate} className={cx(pillButton.primary, "pl-5")}>Ajouter un article</button>} />
          )
        ) : (
          <ul className={list.grid}>
            {items.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onOpen={() => setDetail(p)}
                onEdit={() => openEdit(p)}
                onArchive={() => handleArchive(p.id)}
                onDelete={() => askDelete(p)}
                onExport={() => handleExport(p.id)}
              />
            ))}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between gap-3">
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

      {/* Fiche d'un article (au clic sur la carte) */}
      <Drawer isOpen={!!detail} onClose={() => setDetail(null)} loading={actionLoading} title={detail?.designation ?? "Article"} description={detail ? [detail.code, detail.categorie].filter(Boolean).join(" · ") : undefined}>
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              {detail.photos?.[0]?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={detail.photos[0].url} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
              ) : (
                <Avatar name={detail.designation} seed={detail.id} size="lg" />
              )}
              <div className="min-w-0">
                <StatusPill tone={(STATUS[detail.status] ?? STATUS.INACTIVE).tone}>{(STATUS[detail.status] ?? { label: detail.status }).label}</StatusPill>
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Ajouté le {new Date(detail.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="col-span-2 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Prix de vente</dt>
                <dd className="num mt-1.5 flex flex-col gap-1 text-[22px] font-light text-gray-900 dark:text-white">
                  {detail.price.filter((p) => isCurrency(p.currency)).length === 0 ? (
                    <span className="text-sm">Aucun prix</span>
                  ) : (
                    detail.price.map((p) => (isCurrency(p.currency) ? <Money key={p.currency} amount={p.amount} currency={p.currency} /> : null))
                  )}
                </dd>
              </div>
              <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Unités vendues</dt>
                <dd className="num mt-1.5 text-[22px] font-light text-gray-900 dark:text-white">{detail.totalVendu.toLocaleString("fr-FR")}</dd>
              </div>
              <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Présent dans</dt>
                <dd className="num mt-1.5 text-[22px] font-light text-gray-900 dark:text-white">
                  {detail.nbStocks} <span className="text-sm text-gray-500 dark:text-gray-400">{plural(detail.nbStocks, "stock", "stocks")}</span>
                </dd>
              </div>
            </dl>

            {detail.description?.length > 0 && (
              <div className="space-y-3">
                {detail.description.map((d, i) => (
                  <div key={`${d.title}-${i}`}>
                    {d.title && <p className="text-sm text-gray-900 dark:text-white">{d.title}</p>}
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-300">{d.content}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => openEdit(detail)} className={cx(btn.primary, "gap-2")}>
                <PencilIcon className="h-4 w-4" aria-hidden="true" /> Modifier
              </button>
              <button type="button" onClick={() => handleExport(detail.id)} disabled={actionLoading} className={cx(btn.ghost, "gap-2")}>
                <DownloadIcon className="h-4 w-4" aria-hidden="true" /> Exporter les ventes
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Création : trois étapes */}
      <Drawer loading={actionLoading} isOpen={createDrawerOpen} onClose={() => setCreateDrawerOpen(false)} title="Ajouter un article" description="Trois étapes : informations, prix, présentation.">
        {createStep === 1 && (
          <div className="space-y-4">
            <StepHeader step={1} total={3} title="Informations" hint="Le nom et la catégorie que vous verrez dans la liste." />
            <div>
              <Label htmlFor="article-designation">Nom de l&apos;article *</Label>
              <Input id="article-designation" value={formData.designation} required onChange={(e) => setFormData({ ...formData, designation: e.target.value })} error={!!formErrors.designation} hint={formErrors.designation} />
            </div>
            <div>
              <Label htmlFor="article-categorie">Catégorie *</Label>
              <Input id="article-categorie" value={formData.categorie} required onChange={(e) => setFormData({ ...formData, categorie: e.target.value })} error={!!formErrors.categorie} hint={formErrors.categorie} />
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => validateInfo() && setCreateStep(2)} className={btn.primary}>
                Suivant : prix
              </button>
            </div>
          </div>
        )}
        {createStep === 2 && (
          <div className="space-y-4">
            <StepHeader step={2} total={3} title="Prix" hint="Le prix de vente doit être supérieur à 0. Le prix d'achat est facultatif." />
            <PriceFields idPrefix="article-creation" prices={formData.price} onChange={(price) => setFormData({ ...formData, price })} error={formErrors.price} />
            <PurchasePriceField idPrefix="article-creation" price={formData.price} purchase={formData.purchasePrice} onChange={(purchasePrice) => setFormData({ ...formData, purchasePrice })} error={formErrors.purchasePrice} />
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => setCreateStep(1)} className={btn.ghost}>
                Retour
              </button>
              <button type="button" onClick={() => validatePrice() && setCreateStep(3)} className={btn.primary}>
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
                onChange={(e) => setFormData({ ...formData, description: [{ title: "Description", content: e.target.value }] })}
                rows={4}
                className={textareaClass}
              />
            </div>
            {actionMessage && (
              <p role="alert" className="text-sm text-error-600 dark:text-error-500">
                {actionMessage}
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={() => setCreateStep(2)} className={btn.ghost}>
                Retour
              </button>
              <button type="button" onClick={handleCreate} disabled={actionLoading} className={btn.primary}>
                {actionLoading ? "Création…" : "Créer l'article"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Modification */}
      {editDrawerOpen && (
        <Drawer loading={actionLoading} isOpen={editDrawerOpen} onClose={() => setEditDrawerOpen(false)} title="Modifier l'article" description={formData.designation}>
          <div className="space-y-4">
            <div>
              <Label htmlFor="article-edit-designation">Nom de l&apos;article *</Label>
              <Input id="article-edit-designation" value={formData.designation} required onChange={(e) => setFormData({ ...formData, designation: e.target.value })} error={!!formErrors.designation} hint={formErrors.designation} />
            </div>
            <div>
              <Label htmlFor="article-edit-categorie">Catégorie *</Label>
              <Input id="article-edit-categorie" value={formData.categorie} required onChange={(e) => setFormData({ ...formData, categorie: e.target.value })} error={!!formErrors.categorie} hint={formErrors.categorie} />
            </div>
            <div>
              <Label htmlFor="article-edit-description">Description</Label>
              <textarea
                id="article-edit-description"
                value={formData.description?.[0]?.content ?? ""}
                onChange={(e) => setFormData({ ...formData, description: [{ title: "Description", content: e.target.value }] })}
                rows={5}
                className={textareaClass}
              />
            </div>
            <PriceFields idPrefix="article-edit" prices={formData.price} onChange={(price) => setFormData({ ...formData, price })} error={formErrors.price} />
            <PurchasePriceField idPrefix="article-edit" price={formData.price} purchase={formData.purchasePrice} onChange={(purchasePrice) => setFormData({ ...formData, purchasePrice })} error={formErrors.purchasePrice} />
            {actionMessage && (
              <p role="alert" className="text-sm text-error-600 dark:text-error-500">
                {actionMessage}
              </p>
            )}
            <button type="button" onClick={handleEdit} disabled={actionLoading} className={btn.primary}>
              {actionLoading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </Drawer>
      )}

      {/* Suppression : confirmation dans le Drawer (plus de modal centré) */}
      <ConfirmDeleteModal
        isOpen={!!productToDelete}
        title={`Supprimer l'article ${productToDelete?.designation ?? ""}`}
        description="Cette action est définitive. Pour garder l'historique des ventes, archivez plutôt l'article."
        error={productToDelete ? actionMessage : undefined}
        loading={actionLoading}
        onCancel={() => setProductToDelete(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
