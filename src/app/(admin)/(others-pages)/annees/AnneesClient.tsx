"use client";

import { PLANS, hasPlanFeature, type Plan } from "@/lib/payments/plans";
import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";

import type { PaginatedAnnees, AnneeMetrics, AnneeListItem } from "@/actions/annees.actions";
import {
  previewUpgradePrice,
  upgradeSubscription,
  verifyUpgradePayment,
  completeAnnee,
  createAnnee,
  previewSubscriptionPrice,
  deleteAnnee,
  initiateAnneePayment,
  updateAnnee,
  verifyAnneePayment,
  setActiveAnnee,
} from "@/actions/annees.actions";
import { exportAnneeJournal } from "@/actions/exports.actions";
import ActionMenu, { type ActionItem } from "@/components/console/ActionMenu";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, StatusPill, cx, list, pillButton, rise, type Tone } from "@/components/console/ui";
import Money from "@/components/common/Money";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import Alert from "@/components/ui/alert/Alert";
import Spinner, { ProgressBar } from "@/components/ui/spinner/Spinner";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import type { AnneesOverview } from "@/lib/tenant/organisation";
import { AngleLeftIcon, AngleRightIcon, CalenderIcon, CloseIcon, DollarLineIcon, ListIcon, PlusIcon, ShootingStarIcon, TrashBinIcon } from "@/icons";

/*
 * Exercices : chaque exercice en carte (formule, paiement, période), détail au clic dans un Drawer.
 * Le flux de paiement (création, relance, vérification, changement de formule) est strictement
 * celui d'avant : mêmes Server Actions, mêmes champs, mêmes messages. Seule la présentation change
 * (création en 3 étapes, Drawer à la place des Modal).
 */

interface AnneesClientProps {
  initialPlan: Plan;
  /** Ouvre directement la création d'exercice (arrivée depuis le choix du plan : /annees?plan=X). */
  openCreate?: boolean;
  initialData: PaginatedAnnees | null;
  initialMetrics: AnneeMetrics | null;
  overview: AnneesOverview;
  currentPage: number;
  currentLimit: number;
  activeAnneeId: string | null;
}

const EMPTY_FORM = {
  debut: "",
  fin: "",
  phone: "",
  currency: "USD" as "USD" | "CDF",
};

const STATUS: Record<AnneeListItem["status"], { label: string; tone: Tone }> = {
  PENDING: { label: "En attente", tone: "warning" },
  ACTIVE: { label: "Ouvert", tone: "success" },
  COMPLETED: { label: "Clôturé", tone: "neutral" },
};
const PAYMENT: Record<AnneeListItem["provider"]["status"], { label: string; tone: Tone }> = {
  PAID: { label: "Payé", tone: "success" },
  PENDING: { label: "Paiement en attente", tone: "warning" },
  FAILED: { label: "Paiement échoué", tone: "error" },
};
const PLAN_TONE: Record<Plan, Tone> = { STARTER: "neutral", BUSINESS: "info", PREMIUM: "brand" };

const btn = {
  primary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50",
  ghost: cx(pillButton.ghost, "justify-center disabled:opacity-50"),
};
const selectClass =
  "h-11 w-full rounded-xl border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const fmtDate = (iso: string, month: "short" | "long" = "short") => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month, year: "numeric" });
const planOf = (a: AnneeListItem): Plan => (a.plan in PLANS ? a.plan : "STARTER");

function yearLabel(a: AnneeListItem) {
  const start = new Date(a.debut).getFullYear();
  const end = new Date(a.fin).getFullYear();
  return start === end ? `Exercice ${start}` : `Exercice ${start} – ${end}`;
}

/** Avancement de la période (temps écoulé entre début et fin) et ligne courte. */
function periodProgress(a: AnneeListItem): { percent: number; left: string } {
  const start = new Date(a.debut).getTime();
  const end = new Date(a.fin).getTime();
  const now = Date.now();
  if (now < start) {
    const days = Math.ceil((start - now) / 86_400_000);
    return { percent: 0, left: `Commence dans ${days} jour${days > 1 ? "s" : ""}` };
  }
  if (now >= end || a.status === "COMPLETED") return { percent: 100, left: a.status === "COMPLETED" ? "Exercice clôturé" : "Période terminée" };
  const days = Math.max(0, Math.ceil((end - now) / 86_400_000));
  return { percent: Math.round(((now - start) / (end - start)) * 100), left: `${days} jour${days > 1 ? "s" : ""} restant${days > 1 ? "s" : ""}` };
}

const recettes = (a: AnneeListItem) => [
  { currency: "USD", amount: a.totalRecettesUSD },
  { currency: "CDF", amount: a.totalRecettesCDF },
];
const depenses = (a: AnneeListItem) => [
  { currency: "USD", amount: a.totalDepensesUSD },
  { currency: "CDF", amount: a.totalDepensesCDF },
];
const solde = (a: AnneeListItem) => [
  { currency: "USD", amount: a.totalRecettesUSD - a.totalDepensesUSD },
  { currency: "CDF", amount: a.totalRecettesCDF - a.totalDepensesCDF },
];
/** Lignes d'une devise ayant du mouvement (sinon « 0 USD / 0 CDF » sans intérêt). */
const moving = (lines: Array<{ currency: string; amount: number }>, others: Array<{ currency: string; amount: number }> = []) =>
  lines.filter((l) => l.amount !== 0 || others.some((o) => o.currency === l.currency && o.amount !== 0));

function Feedback({ message, tone = "error" }: { message: string; tone?: "error" | "info" }) {
  if (!message) return null;
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cx("text-sm", tone === "error" ? "text-error-600 dark:text-error-400" : "text-gray-600 dark:text-gray-300")}>
      {message}
    </p>
  );
}

function Steps({ current, total, title, hint }: { current: number; total: number; title: string; hint: string }) {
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

/** Bouton pilule avec indicateur de chargement (remplace le Button TailAdmin, même comportement : désactivé pendant l'envoi). */
function LoadingButton({ children, onClick, loading = false, disabled = false, variant = "primary", className }: { children: React.ReactNode; onClick: () => void; loading?: boolean; disabled?: boolean; variant?: "primary" | "ghost"; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled || loading} aria-busy={loading} className={cx(variant === "primary" ? btn.primary : btn.ghost, className)}>
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

function Pills({ annee, isActive }: { annee: AnneeListItem; isActive: boolean }) {
  const plan = planOf(annee);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusPill tone={PLAN_TONE[plan]} dot={false}>
        {PLANS[plan].name}
      </StatusPill>
      <StatusPill tone={PAYMENT[annee.provider.status]?.tone ?? "neutral"}>{PAYMENT[annee.provider.status]?.label ?? annee.provider.status}</StatusPill>
      <StatusPill tone={STATUS[annee.status]?.tone ?? "neutral"} dot={false}>
        {STATUS[annee.status]?.label ?? annee.status}
      </StatusPill>
      {isActive && <StatusPill tone="brand">Exercice de travail</StatusPill>}
    </div>
  );
}

export default function AnneesClient({ initialPlan, openCreate = false, initialData, initialMetrics, overview, currentPage, currentLimit, activeAnneeId: initialActiveAnneeId }: AnneesClientProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);
  const [activeAnneeId, setActiveAnneeId] = useState<string | null>(initialActiveAnneeId);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(openCreate);
  // Arrivée depuis le choix du plan : la formule est déjà choisie, on passe à la période.
  const [createStep, setCreateStep] = useState(openCreate ? 2 : 1);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
  const [detail, setDetail] = useState<AnneeListItem | null>(null);
  const [completeTarget, setCompleteTarget] = useState<AnneeListItem | null>(null);

  /* Form */
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [editLocked, setEditLocked] = useState(false);
  const [paymentAnneeId, setPaymentAnneeId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ variant: "success" | "error" | "warning" | "info"; title: string; message: string } | null>(null);

  /* Prix de l'abonnement (réductions calculées côté serveur) */
  const [upgradeId, setUpgradeId] = useState<string | null>(null);
  const [upgradeTarget, setUpgradeTarget] = useState<Plan>("BUSINESS");
  const [upgradeQuote, setUpgradeQuote] = useState<{ amount: number; token: string; expiresAt: number } | null>(null);
  const [upgradeOrderNumber, setUpgradeOrderNumber] = useState("");
  const [quoteError, setQuoteError] = useState("");
  const [upgradePhone, setUpgradePhone] = useState("");
  const [plan, setPlan] = useState<Plan>(initialPlan);
  const [promoCode, setPromoCode] = useState("");
  const [price, setPrice] = useState<{ amount: number; baseAmount: number; currency: string; label: string | null } | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);

  useEffect(() => {
    if (!upgradeId) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const response = await previewUpgradePrice(upgradeId, upgradeTarget);
      if (cancelled) return;
      setUpgradeQuote(response.success ? response.data : null);
      setQuoteError(response.success ? "" : response.message);
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [upgradeId, upgradeTarget]);

  useEffect(() => {
    if (!createDrawerOpen) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setPriceLoading(true);
      const res = await previewSubscriptionPrice({ plan, currency: formData.currency, promoCode });
      if (cancelled) return;
      setPriceLoading(false);
      if (res.success) {
        setPrice(res.data);
        setFormErrors((current) => ({ ...current, promoCode: "" }));
      } else {
        setFormErrors((current) => ({ ...current, promoCode: res.message }));
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [createDrawerOpen, formData.currency, promoCode, plan]);

  /* Delete */
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [anneeToDelete, setAnneeToDelete] = useState<string | null>(null);

  /* Export */
  const [exportLoading, setExportLoading] = useState(false);

  const navigateWithParams = useCallback(
    (params: Record<string, string>) => {
      const sp = new URLSearchParams();
      sp.set("page", params.page || "1");
      sp.set("limit", params.limit || String(currentLimit));
      router.push(`/annees?${sp.toString()}`);
    },
    [router, currentLimit]
  );

  /* ─── SPA refresh ─── */
  const refreshData = async () => {
    const { getAnnees, getAnneeMetrics } = await import("@/actions/annees.actions");
    const [newMetrics, newData] = await Promise.all([getAnneeMetrics(), getAnnees(currentPage, currentLimit)]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newData.success) {
      setData(newData.data);
      // La fiche ouverte suit les données rafraîchies.
      setDetail((current) => (current ? newData.data.items.find((i) => i.id === current.id) ?? null : null));
    }
    router.refresh();
  };

  /* ─── Create ─── */
  const handleCreate = async () => {
    setActionLoading(true);
    setFormErrors({});
    setActionMessage("");
    const res = await createAnnee({
      debut: formData.debut,
      fin: formData.fin,
      phone: formData.phone,
      currency: formData.currency,
      promoCode,
      plan,
    });
    setActionLoading(false);
    if (res.success) {
      setNotice({
        variant: res.data.paymentInitiated || res.message.includes("offert") ? "success" : "warning",
        title: res.data.paymentInitiated ? "Paiement envoyé sur votre téléphone" : "Exercice créé",
        message: res.data.paymentInitiated ? "Validez le message de paiement sur votre téléphone. L'exercice s'activera automatiquement dès la confirmation." : res.message,
      });
      setPromoCode("");
      setCreateDrawerOpen(false);
      setFormData({ ...EMPTY_FORM });
      await refreshData();
    } else {
      if (res.errors) {
        setFormErrors(res.errors);
        // Une erreur sur la période ramène à l'étape des dates.
        if (res.errors.debut || res.errors.fin) setCreateStep(2);
      }
      setActionMessage(res.message);
    }
  };

  /* ─── Edit ─── */
  const handleEdit = async () => {
    if (!editId) return;
    setActionLoading(true);
    setFormErrors({});
    setActionMessage("");
    const res = await updateAnnee(editId, { debut: formData.debut, fin: formData.fin });
    setActionLoading(false);
    if (res.success) {
      setEditDrawerOpen(false);
      setEditId(null);
      setFormData({ ...EMPTY_FORM });
      await refreshData();
    } else {
      if (res.errors) setFormErrors(res.errors);
      setActionMessage(res.message);
    }
  };

  const handleVerifyPayment = async (anneeId: string) => {
    setBusyId(anneeId);
    const res = await verifyAnneePayment(anneeId);
    await refreshData();
    setBusyId(null);
    const active = res.success && res.data.status === "ACTIVE";
    setNotice({
      variant: active ? "success" : res.success ? "info" : "error",
      title: active ? "Paiement confirmé" : res.success ? "Paiement en cours" : "Vérification impossible",
      message: res.message,
    });
  };

  const handleComplete = async (anneeId: string) => {
    setBusyId(anneeId);
    const res = await completeAnnee(anneeId);
    if (res.success) await refreshData();
    setBusyId(null);
    setCompleteTarget(null);
    setNotice({ variant: res.success ? "success" : "error", title: res.success ? "Exercice clôturé" : "Clôture impossible", message: res.message });
  };

  const handleSetActive = async (anneeId: string) => {
    setBusyId(anneeId);
    const res = await setActiveAnnee(anneeId);
    setBusyId(null);
    if (res.success) setActiveAnneeId(anneeId);
    setNotice({ variant: res.success ? "success" : "error", title: res.success ? "Exercice actif" : "Erreur", message: res.message });
  };

  const handleRetryPayment = async () => {
    if (!paymentAnneeId) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await initiateAnneePayment({ anneeId: paymentAnneeId, phone: formData.phone, currency: formData.currency });
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setNotice({ variant: "success", title: "Paiement envoyé sur votre téléphone", message: "Validez le message de paiement. L'exercice s'activera automatiquement." });
      setPaymentDrawerOpen(false);
      setPaymentAnneeId(null);
      await refreshData();
    }
  };

  /* ─── Delete ─── */
  const handleDeleteConfirm = async () => {
    if (!anneeToDelete) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await deleteAnnee(anneeToDelete);
    setActionLoading(false);
    if (res.success) {
      setDeleteModalOpen(false);
      setAnneeToDelete(null);
      setDetail(null);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Changement de formule (inchangé : devis, paiement de la différence, vérification) ─── */
  const handleUpgradePay = async () => {
    if (!upgradeId || !upgradeQuote) return;
    setActionLoading(true);
    const result = await upgradeSubscription({ anneeId: upgradeId, target: upgradeTarget, phone: upgradePhone, quoteToken: upgradeQuote.token });
    setActionMessage(result.message);
    setActionLoading(false);
    await refreshData();
  };
  const handleUpgradeVerify = async () => {
    if (!upgradeId) return;
    setActionLoading(true);
    const result = await verifyUpgradePayment(upgradeId, upgradeOrderNumber);
    setActionMessage(result.message);
    setActionLoading(false);
    await refreshData();
  };

  /* ─── Export ─── */
  const handleExport = async (anneeId: string) => {
    setExportLoading(true);
    const res = await exportAnneeJournal(anneeId);
    setExportLoading(false);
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
      setNotice({ variant: "error", title: "Export impossible", message: res.message });
    }
  };

  /* ─── Ouverture des formulaires (mêmes initialisations qu'avant) ─── */
  const openCreateDrawer = () => {
    setFormData({ ...EMPTY_FORM });
    setFormErrors({});
    setActionMessage("");
    setCreateStep(1);
    setCreateDrawerOpen(true);
  };
  const openUpgrade = (a: AnneeListItem) => {
    setDetail(null);
    setUpgradeId(a.id);
    setUpgradeTarget(a.plan === "BUSINESS" ? "PREMIUM" : "BUSINESS");
    setUpgradeQuote(null);
    setUpgradeOrderNumber("");
    setActionMessage("");
  };
  const openEdit = (a: AnneeListItem) => {
    setDetail(null);
    setEditId(a.id);
    setFormData({
      debut: new Date(a.debut).toISOString().split("T")[0],
      fin: new Date(a.fin).toISOString().split("T")[0],
      phone: "",
      currency: a.provider.currency,
    });
    setEditLocked(a.status !== "PENDING" || a.provider.status === "PAID" || Boolean(a.provider.orderNumber));
    setFormErrors({});
    setActionMessage("");
    setEditDrawerOpen(true);
  };
  const openDelete = (a: AnneeListItem) => {
    setDetail(null);
    setAnneeToDelete(a.id);
    setActionMessage("");
    setDeleteModalOpen(true);
  };
  const openRetry = (a: AnneeListItem) => {
    setDetail(null);
    setPaymentAnneeId(a.id);
    setFormData((current) => ({ ...current, phone: "", currency: a.provider.currency }));
    setActionMessage("");
    setPaymentDrawerOpen(true);
  };

  /** Actions d'un exercice : mêmes conditions d'affichage que les anciens boutons. */
  const actionsFor = (a: AnneeListItem): ActionItem[] => {
    const canExport = hasPlanFeature(a.plan, "advancedReports");
    const busy = busyId === a.id;
    return [
      { label: "Voir le détail", onClick: () => setDetail(a) },
      { label: "Travailler sur cet exercice", onClick: () => handleSetActive(a.id), hidden: !(a.status === "ACTIVE" && a.provider.status === "PAID" && activeAnneeId !== a.id), disabled: busy },
      { label: "Vérifier le paiement", onClick: () => handleVerifyPayment(a.id), hidden: !(a.status === "PENDING" && a.provider.orderNumber), disabled: busy },
      { label: "Relancer le paiement", onClick: () => openRetry(a), hidden: !(a.status === "PENDING" && a.provider.status === "FAILED") },
      { label: "Gérer la formule", onClick: () => openUpgrade(a), hidden: !(a.status === "ACTIVE" && a.plan !== "PREMIUM") },
      { label: "Modifier", onClick: () => openEdit(a) },
      { label: "Exporter le journal", onClick: () => handleExport(a.id), disabled: !canExport, title: canExport ? undefined : "Disponible avec Business ou Premium" },
      { label: "Clôturer", onClick: () => { setDetail(null); setCompleteTarget(a); }, hidden: a.status !== "ACTIVE", disabled: busy },
      { label: "Supprimer", onClick: () => openDelete(a), danger: true },
    ];
  };

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;
  const working = items.find((a) => a.id === activeAnneeId) ?? items.find((a) => a.id === overview.subscriptionAnneeId) ?? null;
  const metricRecettes = moving([
    { currency: "USD", amount: metrics?.totalRecettesUSD ?? 0 },
    { currency: "CDF", amount: metrics?.totalRecettesCDF ?? 0 },
  ]);
  const metricDepenses = moving([
    { currency: "USD", amount: metrics?.totalDepensesUSD ?? 0 },
    { currency: "CDF", amount: metrics?.totalDepensesCDF ?? 0 },
  ]);
  const planKeys = Object.keys(PLANS) as Plan[];

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <DashboardRealtimeUpdater
        resource="paiements"
        event="payment.updated"
        onEvent={async () => {
          await refreshData();
          setNotice({ variant: "success", title: "Paiement mis à jour", message: "Le statut de votre exercice vient d'être actualisé." });
        }}
      />
      {(busyId || exportLoading) && <ProgressBar className="fixed left-0 top-0 z-[100000]" />}

      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Organisation" }, { label: "Exercices" }]}
        title="Exercices"
        subtitle="Vos exercices de gestion, leur formule et leur paiement."
        actions={
          <button type="button" onClick={openCreateDrawer} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouvel exercice
          </button>
        }
      />

      {notice && (
        <div className="relative">
          <Alert variant={notice.variant} title={notice.title} message={notice.message} />
          <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-white/60 dark:hover:bg-white/10">
            <CloseIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<CalenderIcon />}
          label="Exercices"
          value={(metrics?.total ?? 0).toLocaleString("fr-FR")}
          hint={`${overview.byStatus.ACTIVE} ouvert${overview.byStatus.ACTIVE > 1 ? "s" : ""} · ${overview.byStatus.PENDING} en attente · ${overview.byStatus.COMPLETED} clôturé${overview.byStatus.COMPLETED > 1 ? "s" : ""}`}
        />
        <StatCard
          index={2}
          icon={<ShootingStarIcon />}
          label="Formule en cours"
          value={overview.plan ? PLANS[overview.plan].name : "Aucune"}
          hint={overview.subscriptionEnd ? `Jusqu'au ${fmtDate(overview.subscriptionEnd, "long")}` : "Aucun exercice payé en cours"}
        />
        <StatCard index={3} icon={<DollarLineIcon />} iconColor="success" label="Recettes" value={<MoneyFigure lines={metricRecettes} />} hint="Tous exercices confondus" />
        <StatCard index={4} icon={<ListIcon />} iconColor="warning" label="Dépenses" value={<MoneyFigure lines={metricDepenses} />} hint="Tous exercices confondus" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Carte héros : l'exercice de travail */}
        {working ? (
          <section style={rise(5)} className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-8">
            <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
            <div className="relative flex h-full flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-white/75">{working.id === activeAnneeId ? "Exercice de travail" : "Exercice payé en cours"}</p>
                  <h2 className="mt-1 text-[28px] font-light leading-tight">{yearLabel(working)}</h2>
                  <p className="mt-1 text-sm text-white/75">
                    Du {fmtDate(working.debut, "long")} au {fmtDate(working.fin, "long")}
                  </p>
                </div>
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm ring-1 ring-white/25">Formule {PLANS[planOf(working)].name}</span>
              </div>
              {(() => {
                const p = periodProgress(working);
                return (
                  <div className="mt-6">
                    <div className="mb-2 flex items-center justify-between text-sm text-white/80">
                      <span>{p.left}</span>
                      <span className="num">{p.percent} %</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                      <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${p.percent}%` }} />
                    </div>
                  </div>
                );
              })()}
              <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { label: "Recettes", lines: moving(recettes(working), depenses(working)), signed: false },
                  { label: "Dépenses", lines: moving(depenses(working), recettes(working)), signed: false },
                  { label: "Solde enregistré", lines: moving(solde(working), [...recettes(working), ...depenses(working)]), signed: false },
                ].map((b) => (
                  <div key={b.label} className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                    <dt className="text-xs text-white/70">{b.label}</dt>
                    <dd className="num mt-1 text-[20px] font-light">
                      <MoneyFigure lines={b.lines} signed={b.signed} emptyLabel="Aucun mouvement" secondaryClassName="text-sm" />
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
                <p className="text-sm text-white/75">
                  {working.nbCommandes} commande{working.nbCommandes > 1 ? "s" : ""} · {working.nbDepenses} dépense{working.nbDepenses > 1 ? "s" : ""} enregistrée{working.nbDepenses > 1 ? "s" : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  {working.id !== activeAnneeId && working.status === "ACTIVE" && working.provider.status === "PAID" && (
                    <button type="button" onClick={() => handleSetActive(working.id)} disabled={busyId === working.id} className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-medium text-brand-600 transition hover:bg-brand-25 disabled:opacity-60">
                      {busyId === working.id ? <Spinner className="h-4 w-4" label="…" /> : "Travailler sur cet exercice"}
                    </button>
                  )}
                  <button type="button" onClick={() => setDetail(working)} className="inline-flex h-11 items-center justify-center rounded-full bg-white/15 px-5 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/25">
                    Voir le détail
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <Panel index={5} className="lg:col-span-8" title="Exercice de travail">
            <Empty icon={<CalenderIcon />} title="Aucun exercice en cours" hint="Ouvrez un exercice et réglez sa formule pour enregistrer ventes, dépenses et stock." action={<button type="button" onClick={openCreateDrawer} className={btn.primary}>Créer un exercice</button>} />
          </Panel>
        )}

        <Panel index={6} className="lg:col-span-4" title="Formules" subtitle="Valables jusqu'au 31 décembre de l'exercice choisi.">
          <ul className="space-y-2">
            {planKeys.map((key) => {
              const current = overview.plan === key;
              return (
                <li key={key} className={cx("rounded-[20px] p-4", current ? "bg-brand-25 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-400/20" : "bg-gray-50 dark:bg-white/[0.03]")}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[15px] text-gray-900 dark:text-white">{PLANS[key].name}</p>
                    {current ? <StatusPill tone="brand">Votre formule</StatusPill> : <span className="num text-sm text-gray-500 dark:text-gray-400">{PLANS[key].annualUsd} USD / an</span>}
                  </div>
                  <p className={cx(list.meta, "mt-1")}>{PLANS[key].features.join(" · ")}</p>
                </li>
              );
            })}
          </ul>
          {overview.paid.length > 0 && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-gray-100 pt-4 text-sm dark:border-white/[0.06]">
              <span className="text-gray-500 dark:text-gray-400">Abonnements réglés</span>
              <span className="num text-right text-gray-900 dark:text-white">
                <MoneyFigure lines={overview.paid} secondaryClassName="text-xs" />
              </span>
            </div>
          )}
        </Panel>
      </div>

      <Panel index={7} title="Tous les exercices" subtitle={`${data?.total ?? 0} exercice${(data?.total ?? 0) > 1 ? "s" : ""}, du plus récent au plus ancien`}>
        {isEmpty ? (
          <Empty icon={<CalenderIcon />} title="Aucun exercice défini" hint="Créez un exercice pour organiser vos recettes et dépenses par période." action={<button type="button" onClick={openCreateDrawer} className={btn.primary}>Créer un exercice</button>} />
        ) : (
          <ul className={list.grid}>
            {items.map((a) => {
              const p = periodProgress(a);
              const isActive = activeAnneeId === a.id;
              return (
                <li key={a.id} className={cx(list.card, isActive && "ring-1 ring-inset ring-brand-200 dark:ring-brand-400/30")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-500 dark:bg-white/10 dark:text-brand-300 [&_svg]:h-5 [&_svg]:w-5">
                        {busyId === a.id ? <Spinner className="h-4 w-4" /> : <CalenderIcon aria-hidden="true" />}
                      </span>
                      <div className="min-w-0">
                        <button type="button" onClick={() => setDetail(a)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                          {yearLabel(a)}
                        </button>
                        <p className={list.sub}>
                          {fmtDate(a.debut)} → {fmtDate(a.fin)}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">
                      <ActionMenu label={`Actions pour ${yearLabel(a)}`} items={actionsFor(a)} />
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>{p.left}</span>
                      <span className="num text-gray-900 dark:text-white">{p.percent} %</span>
                    </div>
                    <ProgressLine percent={p.percent} tone={a.status === "ACTIVE" ? "brand" : a.status === "PENDING" ? "warning" : "neutral"} />
                  </div>

                  <div className="mt-4">
                    <Pills annee={a} isActive={isActive} />
                  </div>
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
              <button type="button" disabled={data.page <= 1} onClick={() => navigateWithParams({ page: String(data.page - 1) })} aria-label="Page précédente" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
                <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="button" disabled={data.page >= data.totalPages} onClick={() => navigateWithParams({ page: String(data.page + 1) })} aria-label="Page suivante" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
                <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Panel>

      {/* ─── Fiche d'un exercice ─── */}
      <Drawer isOpen={!!detail} onClose={() => setDetail(null)} title={detail ? yearLabel(detail) : "Exercice"} description={detail ? `Du ${fmtDate(detail.debut, "long")} au ${fmtDate(detail.fin, "long")}` : undefined} size="xl" loading={!!detail && busyId === detail.id}>
        {detail && (
          <div className="space-y-4">
            <Pills annee={detail} isActive={activeAnneeId === detail.id} />
            {(() => {
              const p = periodProgress(detail);
              return (
                <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <div className="mb-1.5 flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                    <span>{p.left}</span>
                    <span className="num text-gray-900 dark:text-white">{p.percent} %</span>
                  </div>
                  <ProgressLine percent={p.percent} />
                  <p className={cx(list.meta, "mt-3 break-all")}>Adresse : {detail.slug}</p>
                </div>
              );
            })()}

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: "Recettes", lines: moving(recettes(detail), depenses(detail)), signed: false, note: `${detail.nbCommandes} commande${detail.nbCommandes > 1 ? "s" : ""}` },
                { label: "Dépenses", lines: moving(depenses(detail), recettes(detail)), signed: false, note: `${detail.nbDepenses} dépense${detail.nbDepenses > 1 ? "s" : ""}` },
                { label: "Solde enregistré", lines: moving(solde(detail), [...recettes(detail), ...depenses(detail)]), signed: true, note: "Recettes moins dépenses" },
              ].map((b) => (
                <div key={b.label} className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <dt className={list.meta}>{b.label}</dt>
                  <dd className="num mt-1 text-[20px] font-light text-gray-900 dark:text-white">
                    <MoneyFigure lines={b.lines} signed={b.signed} emptyLabel="Aucun mouvement" secondaryClassName="text-sm" />
                  </dd>
                  <dd className={cx(list.meta, "mt-1")}>{b.note}</dd>
                </div>
              ))}
            </dl>

            <section className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <h3 className="mb-3 text-[15px] text-gray-900 dark:text-white">Formule et paiement</h3>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className={list.meta}>Formule</dt>
                  <dd className="text-gray-900 dark:text-white">{PLANS[planOf(detail)].name}</dd>
                </div>
                <div>
                  <dt className={list.meta}>Paiement</dt>
                  <dd className="text-gray-900 dark:text-white">{PAYMENT[detail.provider.status]?.label ?? detail.provider.status}</dd>
                </div>
                <div>
                  <dt className={list.meta}>Montant</dt>
                  <dd className="num text-gray-900 dark:text-white">
                    <Money amount={detail.provider.amount} currency={detail.provider.currency} />
                  </dd>
                </div>
                <div>
                  <dt className={list.meta}>Payé le</dt>
                  <dd className="text-gray-900 dark:text-white">{detail.provider.paidAt ? fmtDate(detail.provider.paidAt, "long") : "—"}</dd>
                </div>
                {detail.provider.orderNumber && (
                  <div className="sm:col-span-2">
                    <dt className={list.meta}>Commande</dt>
                    <dd className="break-all text-gray-900 dark:text-white">{detail.provider.orderNumber}</dd>
                  </div>
                )}
                {detail.provider.message && (
                  <div className="sm:col-span-2">
                    <dt className={list.meta}>Message</dt>
                    <dd className="text-gray-700 dark:text-gray-300">{detail.provider.message}</dd>
                  </div>
                )}
              </dl>
              <p className={cx(list.meta, "mt-3")}>{PLANS[planOf(detail)].features.join(" · ")}</p>
            </section>

            <div className="flex flex-wrap gap-2 pt-1">
              {actionsFor(detail)
                .filter((i) => !i.hidden && i.label !== "Voir le détail")
                .map((i) => (
                  <button
                    key={i.label}
                    type="button"
                    onClick={i.onClick}
                    disabled={i.disabled}
                    title={i.title}
                    className={cx(
                      i.danger ? "inline-flex h-11 items-center justify-center rounded-full px-4 text-sm text-error-600 transition hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10" : btn.ghost,
                      "disabled:cursor-not-allowed disabled:opacity-40"
                    )}
                  >
                    {i.label}
                  </button>
                ))}
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Création : formule, période, paiement ─── */}
      <Drawer loading={actionLoading} isOpen={createDrawerOpen} onClose={() => setCreateDrawerOpen(false)} title="Créer un exercice" description="Choisissez la formule, la période, puis réglez l'abonnement.">
        {createStep === 1 && (
          <div className="space-y-4">
            <Steps current={1} total={3} title="Formule" hint="Le pack est valable pour l'exercice choisi, jusqu'au 31 décembre." />
            <fieldset>
              <legend className="sr-only">Pack pour cet exercice calendaire</legend>
              <div className="space-y-2">
                {planKeys.map((id) => (
                  <label key={id} className={cx("flex cursor-pointer items-start gap-3 rounded-[20px] p-4 transition", plan === id ? "bg-brand-25 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-400/30" : "bg-gray-50 hover:bg-brand-25 dark:bg-white/[0.03]")}>
                    <input type="radio" name="annee-plan" value={id} checked={plan === id} onChange={() => setPlan(id)} className="mt-1 accent-brand-500" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="text-[15px] text-gray-900 dark:text-white">{PLANS[id].name}</span>
                        <span className="num text-sm text-gray-700 dark:text-gray-200">{PLANS[id].annualUsd} USD/an</span>
                      </span>
                      <span className={cx(list.meta, "mt-1 block")}>{PLANS[id].features.join(" · ")}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-sm text-gray-500 dark:text-gray-400">Le pack est valable pour l&apos;exercice sélectionné, jusqu&apos;au 31 décembre, même si vous souscrivez en cours d&apos;année. Il ne couvre pas douze mois glissants.</p>
            <button type="button" onClick={() => setCreateStep(2)} className={cx(btn.primary, "w-full")}>
              Continuer
            </button>
          </div>
        )}

        {createStep === 2 && (
          <div className="space-y-4">
            <Steps current={2} total={3} title="Période" hint={`Formule ${PLANS[plan].name} · définissez le début et la fin de l'exercice.`} />
            <div>
              <Label htmlFor="create-debut">Date de début *</Label>
              <Input id="create-debut" type="date" value={formData.debut} onChange={(e) => setFormData({ ...formData, debut: e.target.value })} error={!!formErrors.debut} hint={formErrors.debut} />
            </div>
            <div>
              <Label htmlFor="create-fin">Date de fin *</Label>
              <Input id="create-fin" type="date" value={formData.fin} onChange={(e) => setFormData({ ...formData, fin: e.target.value })} error={!!formErrors.fin} hint={formErrors.fin} />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setCreateStep(1)} className={cx(btn.ghost, "flex-1")}>
                Retour
              </button>
              <button
                type="button"
                onClick={() => {
                  const errors: Record<string, string> = {};
                  if (!formData.debut) errors.debut = "Indiquez la date de début.";
                  if (!formData.fin) errors.fin = "Indiquez la date de fin.";
                  if (Object.keys(errors).length) return setFormErrors((current) => ({ ...current, ...errors }));
                  setFormErrors((current) => ({ ...current, debut: "", fin: "" }));
                  setCreateStep(3);
                }}
                className={cx(btn.primary, "flex-1")}
              >
                Continuer
              </button>
            </div>
          </div>
        )}

        {createStep === 3 && (
          <div className="space-y-4">
            <Steps current={3} total={3} title="Paiement" hint="La demande de paiement Mobile Money arrive sur ce téléphone." />
            <div>
              <Label htmlFor="create-devise">Devise de paiement *</Label>
              <select id="create-devise" value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value as "USD" | "CDF" })} className={selectClass}>
                <option value="USD">Dollar (USD)</option>
                <option value="CDF">Franc congolais (CDF)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="create-phone">Téléphone Mobile Money *</Label>
              <Input id="create-phone" type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+243XXXXXXXXX" error={!!formErrors.phone} hint={formErrors.phone} />
            </div>
            <div>
              <Label htmlFor="create-promo">Code promo</Label>
              <Input id="create-promo" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="Optionnel" error={!!formErrors.promoCode} hint={formErrors.promoCode} />
            </div>
            <div className="flex items-center justify-between rounded-[20px] bg-brand-25 px-4 py-3 text-sm ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-400/20">
              <span className="text-gray-600 dark:text-gray-300">Abonnement annuel · {PLANS[plan].name}</span>
              {priceLoading || !price ? (
                <Spinner className="h-4 w-4 text-brand-500" />
              ) : (
                <span className="text-right">
                  {price.amount !== price.baseAmount && (
                    <span className="mr-2 text-gray-400 line-through">
                      {price.baseAmount} {price.currency}
                    </span>
                  )}
                  <span className="num text-[17px] text-gray-900 dark:text-white">
                    {price.amount} {price.currency}
                  </span>
                  {price.label && <span className="block text-xs text-success-600">{price.label}</span>}
                </span>
              )}
            </div>
            <Feedback message={actionMessage} />
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setCreateStep(2)} disabled={actionLoading} className={cx(btn.ghost, "flex-1")}>
                Retour
              </button>
              <LoadingButton className="flex-1" onClick={handleCreate} loading={actionLoading} disabled={priceLoading}>
                {actionLoading ? "Envoi de la demande…" : price?.amount === 0 ? "Activer l'exercice offert" : "Créer et payer"}
              </LoadingButton>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Relancer le paiement ─── */}
      <Drawer loading={actionLoading} isOpen={paymentDrawerOpen} onClose={() => setPaymentDrawerOpen(false)} title="Relancer le paiement" description="Initiez une nouvelle tentative pour cet exercice.">
        <div className="space-y-4">
          <div>
            <Label htmlFor="retry-devise">Devise de paiement *</Label>
            <select id="retry-devise" value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value as "USD" | "CDF" })} className={selectClass}>
              <option value="USD">Dollar (USD)</option>
              <option value="CDF">Franc congolais (CDF)</option>
            </select>
          </div>
          <div>
            <Label htmlFor="retry-phone">Téléphone Mobile Money *</Label>
            <Input id="retry-phone" type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+243XXXXXXXXX" />
          </div>
          <Feedback message={actionMessage} />
          <LoadingButton className="w-full" onClick={handleRetryPayment} loading={actionLoading}>
            {actionLoading ? "Envoi de la demande…" : "Relancer le paiement"}
          </LoadingButton>
        </div>
      </Drawer>

      {/* ─── Modifier ─── */}
      <Drawer loading={actionLoading} isOpen={editDrawerOpen} onClose={() => setEditDrawerOpen(false)} title="Modifier l'exercice" description={editLocked ? "Les dates de cet exercice sont verrouillées." : "Modifiez les dates de l'exercice."}>
        <div className="space-y-4">
          <div>
            <Label htmlFor="edit-debut">Date de début *</Label>
            <Input id="edit-debut" type="date" disabled={editLocked} value={formData.debut} onChange={(e) => setFormData({ ...formData, debut: e.target.value })} error={!!formErrors.debut} hint={formErrors.debut} />
          </div>
          <div>
            <Label htmlFor="edit-fin">Date de fin *</Label>
            <Input id="edit-fin" type="date" disabled={editLocked} value={formData.fin} onChange={(e) => setFormData({ ...formData, fin: e.target.value })} error={!!formErrors.fin} hint={formErrors.fin} />
          </div>
          <Feedback message={actionMessage} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditDrawerOpen(false)} className={cx(btn.ghost, "flex-1")}>
              Annuler
            </button>
            <button type="button" onClick={handleEdit} disabled={actionLoading} className={cx(btn.primary, "flex-1")}>
              {actionLoading ? "Modification…" : "Enregistrer"}
            </button>
          </div>
        </div>
      </Drawer>

      {/* ─── Changer de formule (ancien Modal) ─── */}
      <Drawer isOpen={Boolean(upgradeId)} onClose={() => setUpgradeId(null)} loading={actionLoading} title="Changer de formule" description="Payez la différence pour le reste de l'exercice.">
        <div className="space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">Le montant correspond à la différence des tarifs annuels × la fraction de l&apos;exercice restante. Paiement en USD, échéance conservée. Les codes promo restent disponibles à la souscription initiale.</p>
          <div>
            <Label htmlFor="upgrade-target">Formule souhaitée</Label>
            <select
              id="upgrade-target"
              value={upgradeTarget}
              onChange={(e) => {
                setUpgradeTarget(e.target.value as Plan);
                setUpgradeQuote(null);
              }}
              className={selectClass}
            >
              <option value="BUSINESS">Business — {PLANS.BUSINESS.annualUsd} USD/an</option>
              <option value="PREMIUM">Premium — {PLANS.PREMIUM.annualUsd} USD/an</option>
            </select>
          </div>
          <div className="rounded-[20px] bg-brand-25 px-4 py-3 text-sm ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-400/20">
            {upgradeQuote ? (
              <p className="text-gray-900 dark:text-white">
                Montant à payer : <span className="num text-[17px]">{upgradeQuote.amount} USD</span> <span className="text-gray-500 dark:text-gray-400">(devis valable 10 minutes)</span>
              </p>
            ) : (
              <p className="text-gray-600 dark:text-gray-300">{quoteError || "Calcul du devis…"}</p>
            )}
          </div>
          <div>
            <Label htmlFor="upgrade-phone">Téléphone Mobile Money</Label>
            <Input id="upgrade-phone" type="tel" value={upgradePhone} onChange={(e) => setUpgradePhone(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="upgrade-order">Numéro de transaction reçu (si vérification nécessaire)</Label>
            <Input id="upgrade-order" value={upgradeOrderNumber} onChange={(e) => setUpgradeOrderNumber(e.target.value)} />
          </div>
          <Feedback message={actionMessage} tone="info" />
          <div className="flex flex-wrap gap-2">
            <LoadingButton disabled={actionLoading || !upgradeQuote} onClick={handleUpgradePay}>
              Payer la différence
            </LoadingButton>
            <LoadingButton variant="ghost" disabled={actionLoading} onClick={handleUpgradeVerify}>
              Vérifier le paiement
            </LoadingButton>
          </div>
        </div>
      </Drawer>

      {/* ─── Clôture (confirmée) ─── */}
      <Drawer isOpen={!!completeTarget} onClose={() => setCompleteTarget(null)} loading={!!completeTarget && busyId === completeTarget.id} title="Clôturer l'exercice" description={completeTarget ? yearLabel(completeTarget) : undefined}>
        <div className="flex items-start gap-4 rounded-2xl bg-warning-50 p-4 dark:bg-warning-500/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-warning-600 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
            <CalenderIcon />
          </span>
          <p className="text-sm leading-relaxed text-warning-800 dark:text-warning-300">L&apos;exercice passera à l&apos;état « Clôturé » et ne pourra plus être rouvert depuis cette page. Ses chiffres restent consultables.</p>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setCompleteTarget(null)} className={btn.ghost}>
            Annuler
          </button>
          <button type="button" onClick={() => completeTarget && handleComplete(completeTarget.id)} disabled={!!busyId} className="inline-flex h-11 items-center justify-center rounded-full bg-warning-500 px-5 text-sm font-medium text-white transition hover:bg-warning-600 disabled:opacity-50">
            Clôturer l&apos;exercice
          </button>
        </div>
      </Drawer>

      {/* ─── Suppression (ancien Modal) ─── */}
      <Drawer loading={actionLoading} isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Supprimer l'exercice">
        <div className="flex items-start gap-4 rounded-2xl bg-error-50 p-4 dark:bg-error-500/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-error-500 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
            <TrashBinIcon />
          </span>
          <p className="text-sm leading-relaxed text-error-700 dark:text-error-300">Êtes-vous sûr de vouloir supprimer cet exercice ? Cette action est définitive.</p>
        </div>
        <div className="mt-4">
          <Feedback message={actionMessage} />
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setDeleteModalOpen(false)} disabled={actionLoading} className={btn.ghost}>
            Annuler
          </button>
          <button type="button" onClick={handleDeleteConfirm} disabled={actionLoading} className="inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50">
            {actionLoading ? "Suppression…" : "Supprimer définitivement"}
          </button>
        </div>
      </Drawer>
    </div>
  );
}
