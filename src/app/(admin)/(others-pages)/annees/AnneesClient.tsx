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
import ResourcePageShell from "@/components/common/ResourcePageShell";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import Alert from "@/components/ui/alert/Alert";
import Spinner, { ProgressBar } from "@/components/ui/spinner/Spinner";
import Pagination from "@/components/tables/Pagination";
import { Drawer } from "@/components/ui/drawer";
import { Modal } from "@/components/ui/modal";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { PlusIcon, PencilIcon, TrashBinIcon, DownloadIcon, FolderIcon } from "@/icons";

interface AnneesClientProps {
  initialPlan: Plan;
  initialData: PaginatedAnnees | null;
  initialMetrics: AnneeMetrics | null;
  currentPage: number;
  currentLimit: number;
  activeAnneeId: string | null;
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <FolderIcon className="mb-4 h-16 w-16 text-gray-300 dark:text-gray-600" />
      <h3 className="mb-2 text-lg font-semibold text-gray-800 dark:text-white/90">
        Aucun exercice defini
      </h3>
      <p className="mb-6 max-w-md text-center text-sm text-gray-500 dark:text-gray-400">
        Créez un exercice pour organiser vos recettes et dépenses par période.
      </p>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-2 rounded-lg bg-brand-500 min-h-11 px-5 py-2.5 text-body font-medium text-white hover:bg-brand-600"
      >
        <PlusIcon /> Créer un exercice
      </button>
    </div>
  );
}

const EMPTY_FORM = {
  debut: "",
  fin: "",
  phone: "",
  currency: "USD" as "USD" | "CDF",
  /** Taux de change facultatif, saisi en texte (CDF pour 1 USD). */
  exchangeRate: "",
};

/** Texte saisi -> nombre, ou null si vide (pas de taux propre à l'exercice). */
function parseRateInput(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  return trimmed === "" ? null : Number(trimmed);
}

function AnneeCard({
  annee,
  onUpgrade,
  onEdit,
  onDelete,
  onExport,
  onVerify,
  onComplete,
  onRetryPayment,
  onSetActive,
  isActive = false,
  busy = false,
}: {
  busy?: boolean;
  isActive?: boolean;
  annee: AnneeListItem;
  onUpgrade: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onExport: () => void;
  onVerify: () => void;
  onComplete: () => void;
  onRetryPayment: () => void;
  onSetActive: () => void;
}) {
  const resultatClass = annee.resultat >= 0 ? "text-success-500" : "text-error-500";
  const statusClasses: Record<string, string> = {
    PENDING: "bg-warning-500/10 text-warning-500",
    ACTIVE: "bg-success-500/10 text-success-500",
    COMPLETED: "bg-gray-500/10 text-gray-500",
  };
  const statusLabels: Record<string, string> = {
    PENDING: "En attente",
    ACTIVE: "Actif",
    COMPLETED: "Clôture",
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-base font-semibold text-gray-800 dark:text-white/90">
            {new Date(annee.debut).getFullYear()} - {new Date(annee.fin).getFullYear()}
          </h4>
          <p className="mt-1 text-body text-gray-500 dark:text-gray-400">
            {new Date(annee.debut).toLocaleDateString("fr-FR")} au{" "}
            {new Date(annee.fin).toLocaleDateString("fr-FR")}
          </p>
          <p className="mt-1 text-body text-gray-500 dark:text-gray-400">
            Adresse : <span className="break-all">{annee.slug}</span>
          </p>
        </div>
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-body font-medium ${statusClasses[annee.status]}`}>
          {statusLabels[annee.status]}
        </span>
      </div>

      <div className="mt-3 rounded-lg bg-gray-50 p-3 text-body text-gray-500 dark:bg-gray-800">
        <p>Formule : {PLANS[(annee.plan ?? "STARTER") as Plan].name}</p>
        <p>Paiement: {annee.provider.status}</p>
        <p>Montant: {annee.provider.amount} {annee.provider.currency}</p>
        {annee.provider.orderNumber && <p>Commande: {annee.provider.orderNumber}</p>}
        {annee.provider.message && <p className="mt-1">{annee.provider.message}</p>}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div>
          <p className="text-body text-gray-500">Recettes</p>
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
            {annee.totalRecettesUSD} USD<br />{annee.totalRecettesCDF} CDF
          </p>
        </div>
        <div>
          <p className="text-body text-gray-500">Dépenses</p>
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
            {annee.totalDepensesUSD} USD<br />{annee.totalDepensesCDF} CDF
          </p>
        </div>
        <div>
          <p className="text-body text-gray-500">Solde enregistré</p>
          <p className={`text-sm font-semibold ${resultatClass}`}>
            {annee.totalRecettesUSD - annee.totalDepensesUSD} USD<br />
            {annee.totalRecettesCDF - annee.totalDepensesCDF} CDF
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        {annee.status === "ACTIVE" && annee.provider.status === "PAID" && (
          isActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-success-50 min-h-11 px-3 py-2 text-body font-medium text-success-700 dark:bg-success-500/10 dark:text-success-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success-500" />
              Exercice actif
            </span>
          ) : (
            <button
              onClick={onSetActive}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 min-h-11 px-3 py-2 text-body font-medium text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {busy ? <Spinner className="h-3.5 w-3.5" label="..." /> : "Travailler sur cet exercice"}
            </button>
          )
        )}
        {annee.status === "PENDING" && annee.provider.orderNumber && (
          <button onClick={onVerify} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg min-h-11 px-3 py-2 text-body font-medium text-brand-500 hover:bg-brand-500/10 disabled:opacity-60">
            {busy ? <Spinner className="h-3.5 w-3.5" label="Vérification..." /> : "Vérifier le paiement"}
          </button>
        )}
        {annee.status === "PENDING" && annee.provider.status === "FAILED" && (
          <button onClick={onRetryPayment} className="inline-flex items-center rounded-lg min-h-11 px-3 py-2 text-body font-medium text-warning-500 hover:bg-warning-500/10">
            Relancer le paiement
          </button>
        )}
        {annee.status === "ACTIVE" && (
          <button onClick={onComplete} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg min-h-11 px-3 py-2 text-body font-medium text-warning-500 hover:bg-warning-500/10 disabled:opacity-60">
            {busy ? <Spinner className="h-3.5 w-3.5" label="Clôture..." /> : "Clôturer"}
          </button>
        )}
        {annee.status === "ACTIVE" && annee.plan !== "PREMIUM" && <button onClick={onUpgrade} className="rounded-lg min-h-11 px-3 py-2 text-body font-medium text-brand-500">Gérer la formule</button>}
        <button onClick={onEdit} className="inline-flex items-center gap-1 rounded-lg min-h-11 px-3 py-2 text-body font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-400">
          <PencilIcon className="h-4 w-4" /> Modifier
        </button>
        <button onClick={onExport} disabled={!hasPlanFeature(annee.plan, "advancedReports")} title={!hasPlanFeature(annee.plan, "advancedReports") ? "Disponible avec Business ou Premium" : undefined} className="inline-flex items-center gap-1 rounded-lg min-h-11 px-3 py-2 text-body font-medium text-brand-500 hover:bg-brand-500/10">
          <DownloadIcon className="h-4 w-4" /> Exporter le journal
        </button>
        <button onClick={onDelete} className="inline-flex items-center gap-1 rounded-lg min-h-11 px-3 py-2 text-body font-medium text-error-500 hover:bg-error-500/10">
          <TrashBinIcon className="h-4 w-4" /> Supprimer
        </button>
      </div>
    </div>
  );
}

export default function AnneesClient({
  initialPlan,
  initialData,
  initialMetrics,
  currentPage,
  currentLimit,
  activeAnneeId: initialActiveAnneeId,
}: AnneesClientProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);
  const [activeAnneeId, setActiveAnneeId] = useState<string | null>(initialActiveAnneeId);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);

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
    return () => { cancelled = true; clearTimeout(timer); };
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
      exchangeRate: parseRateInput(formData.exchangeRate),
      promoCode,
      plan,
    });
    setActionLoading(false);
    if (res.success) {
      setNotice({
        variant: res.data.paymentInitiated || res.message.includes("offert") ? "success" : "warning",
        title: res.data.paymentInitiated ? "Paiement envoye sur votre telephone" : "Exercice cree",
        message: res.data.paymentInitiated
          ? "Validez le message de paiement sur votre telephone. L'exercice s'activera automatiquement des la confirmation."
          : res.message,
      });
      setPromoCode("");
      setCreateDrawerOpen(false);
      setFormData({ ...EMPTY_FORM });
      await refreshData();
    } else {
      if (res.errors) setFormErrors(res.errors);
      setActionMessage(res.message);
    }
  };

  /* ─── Edit ─── */
  const handleEdit = async () => {
    if (!editId) return;
    setActionLoading(true);
    setFormErrors({});
    setActionMessage("");
    const res = await updateAnnee(editId, {
      debut: formData.debut,
      fin: formData.fin,
      exchangeRate: parseRateInput(formData.exchangeRate),
    });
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
    const res = await initiateAnneePayment({
      anneeId: paymentAnneeId,
      phone: formData.phone,
      currency: formData.currency,
    });
    setActionLoading(false);
    setActionMessage(res.message);
    if (res.success) {
      setNotice({ variant: "success", title: "Paiement envoye sur votre telephone", message: "Validez le message de paiement. L'exercice s'activera automatiquement." });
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
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── SPA refresh ─── */
  const refreshData = async () => {
    const { getAnnees, getAnneeMetrics } = await import("@/actions/annees.actions");
    const [newMetrics, newData] = await Promise.all([
      getAnneeMetrics(),
      getAnnees(currentPage, currentLimit),
    ]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newData.success) setData(newData.data);
    router.refresh();
  };

  /* ─── Export ─── */
  const handleExport = async (anneeId: string) => {
    setExportLoading(true);
    const res = await exportAnneeJournal(anneeId);
    setExportLoading(false);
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

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;

  return (
    <>
      <DashboardRealtimeUpdater
        resource="paiements"
        event="payment.updated"
        onEvent={async () => {
          await refreshData();
          setNotice({ variant: "success", title: "Paiement mis a jour", message: "Le statut de votre exercice vient d'etre actualise." });
        }}
      />
      {(busyId || exportLoading) && <ProgressBar className="fixed left-0 top-0 z-[100000]" />}
      {notice && (
        <div className="mb-4" onClick={() => setNotice(null)} role="button" title="Fermer">
          <Alert variant={notice.variant} title={notice.title} message={notice.message} />
        </div>
      )}
      <ResourcePageShell
        title="Exercices"
        description="Gérer les exercices comptables de votre entreprise"
        metrics={
          metrics ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <MetricCard label="Total exercices" value={metrics.total} />
              <MetricCard label="Exercice courant" value={metrics.courant ?? "Aucun"} />
              <MetricCard label="Recettes USD" value={metrics.totalRecettesUSD} />
              <MetricCard label="Dépenses USD" value={metrics.totalDepensesUSD} />
            </div>
          ) : null
        }
        toolbar={
          <div className="flex items-center justify-end">
            <button
              onClick={() => {
                setFormData({ ...EMPTY_FORM });
                setFormErrors({});
                setActionMessage("");
                setCreateDrawerOpen(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 min-h-11 px-4 py-2.5 text-body font-medium text-white hover:bg-brand-600 sm:w-auto"
            >
              <PlusIcon /> Nouvel exercice
            </button>
          </div>
        }
        content={
          isEmpty ? null : (
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((a) => (
                <AnneeCard
                  key={a.id}
                  annee={a}
                  isActive={activeAnneeId === a.id}
                  onSetActive={() => handleSetActive(a.id)}
                  onUpgrade={() => { setUpgradeId(a.id); setUpgradeTarget(a.plan === "BUSINESS" ? "PREMIUM" : "BUSINESS"); setUpgradeQuote(null); setUpgradeOrderNumber(""); setActionMessage(""); }}
                  onEdit={() => {
                    setEditId(a.id);
                    setFormData({
                      debut: new Date(a.debut).toISOString().split("T")[0],
                      fin: new Date(a.fin).toISOString().split("T")[0],
                      phone: "",
                      currency: a.provider.currency,
                      exchangeRate: a.exchangeRate != null ? String(a.exchangeRate) : "",
                    });
                    setEditLocked(a.status !== "PENDING" || a.provider.status === "PAID" || Boolean(a.provider.orderNumber));
                    setFormErrors({});
                    setActionMessage("");
                    setEditDrawerOpen(true);
                  }}
                  onDelete={() => {
                    setAnneeToDelete(a.id);
                    setActionMessage("");
                    setDeleteModalOpen(true);
                  }}
                  onExport={() => handleExport(a.id)}
                  busy={busyId === a.id}
                  onVerify={() => handleVerifyPayment(a.id)}
                  onComplete={() => handleComplete(a.id)}
                  onRetryPayment={() => {
                    setPaymentAnneeId(a.id);
                    setFormData((current) => ({
                      ...current,
                      phone: "",
                      currency: a.provider.currency,
                    }));
                    setActionMessage("");
                    setPaymentDrawerOpen(true);
                  }}
                />
              ))}
            </div>
          )
        }
        emptyState={
          isEmpty ? (
            <EmptyState
              onCreate={() => {
                setFormData({ ...EMPTY_FORM });
                setCreateDrawerOpen(true);
              }}
            />
          ) : undefined
        }
        pagination={
          data && data.totalPages > 1 ? (
            <Pagination
              currentPage={data.page}
              totalPages={data.totalPages}
              onPageChange={(p) => navigateWithParams({ page: String(p) })}
            />
          ) : null
        }
      />

      {/* Create Drawer */}
      <Drawer loading={actionLoading}
        isOpen={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        title="Créer un exercice"
        description="Définissez la période de l'exercice comptable."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="create-debut">Date de début *</Label>
            <Input
              id="create-debut"
              type="date"
              value={formData.debut}
              onChange={(e) => setFormData({ ...formData, debut: e.target.value })}
              error={!!formErrors.debut}
              hint={formErrors.debut}
            />
          </div>
          <div>
            <Label htmlFor="create-fin">Date de fin *</Label>
            <Input
              id="create-fin"
              type="date"
              value={formData.fin}
              onChange={(e) => setFormData({ ...formData, fin: e.target.value })}
              error={!!formErrors.fin}
              hint={formErrors.fin}
            />
          </div>
          <div>
            <Label htmlFor="create-exchange-rate">Taux de change (CDF pour 1 USD)</Label>
            <Input
              id="create-exchange-rate"
              type="number"
              step={0.01}
              min="0"
              value={formData.exchangeRate}
              onChange={(e) => setFormData({ ...formData, exchangeRate: e.target.value })}
              placeholder="Facultatif, par exemple 2800"
              error={!!formErrors.exchangeRate}
              hint={formErrors.exchangeRate || "Facultatif. Sert à convertir les montants entre USD et CDF. Sans taux, le taux général de la plateforme s'applique."}
            />
          </div>
          <div>
            <Label>Devise de paiement *</Label>
            <select
              value={formData.currency}
              onChange={(e) => setFormData({ ...formData, currency: e.target.value as "USD" | "CDF" })}
              className="h-11 w-full rounded-lg border border-gray-300 px-4 text-sm dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="USD">Dollar (USD)</option>
              <option value="CDF">Franc congolais (CDF)</option>
            </select>
          </div>
          <div>
            <Label>Téléphone Mobile Money *</Label>
            <Input
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+243XXXXXXXXX"
              error={!!formErrors.phone}
              hint={formErrors.phone}
            />
          </div>
          <div>
            <Label>Code promo</Label>
            <Input
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Optionnel"
              error={!!formErrors.promoCode}
              hint={formErrors.promoCode}
            />
          </div>
          <div>
            <Label>Pack pour cet exercice calendaire</Label>
            <select value={plan} onChange={event => setPlan(event.target.value as Plan)} className="w-full rounded-lg border border-gray-300 p-3 dark:bg-gray-900">
              {Object.entries(PLANS).map(([id, value]) => <option key={id} value={id}>{value.name} — {value.annualUsd} USD/an</option>)}
            </select>
            <p className="mt-2 text-sm text-gray-500">{PLANS[plan].features.join(" · ")}</p>
            <p className="mt-2 text-sm text-gray-500">Le pack est valable pour l’exercice sélectionné, jusqu’au 31 décembre, même si vous souscrivez en cours d’année. Il ne couvre pas douze mois glissants.</p>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
            <span className="text-gray-500 dark:text-gray-400">Abonnement annuel</span>
            {priceLoading || !price ? (
              <Spinner className="h-4 w-4 text-brand-500" />
            ) : (
              <span className="text-right">
                {price.amount !== price.baseAmount && (
                  <span className="mr-2 text-gray-400 line-through">{price.baseAmount} {price.currency}</span>
                )}
                <span className="font-semibold text-gray-800 dark:text-white/90">{price.amount} {price.currency}</span>
                {price.label && <span className="block text-body text-success-600">{price.label}</span>}
              </span>
            )}
          </div>
          {actionMessage && <p className="text-sm text-error-500">{actionMessage}</p>}
          <Button className="w-full" onClick={handleCreate} loading={actionLoading} disabled={priceLoading}>
            {actionLoading ? "Envoi de la demande de paiement..." : price?.amount === 0 ? "Activer l'exercice offert" : "Créer et payer"}
          </Button>
        </div>
      </Drawer>

      <Drawer loading={actionLoading}
        isOpen={paymentDrawerOpen}
        onClose={() => setPaymentDrawerOpen(false)}
        title="Relancer le paiement"
        description="Initiez une nouvelle tentative pour cet exercice."
      >
        <div className="space-y-4">
          <div>
            <Label>Devise de paiement *</Label>
            <select
              value={formData.currency}
              onChange={(e) => setFormData({ ...formData, currency: e.target.value as "USD" | "CDF" })}
              className="h-11 w-full rounded-lg border border-gray-300 px-4 text-sm dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="USD">Dollar (USD)</option>
              <option value="CDF">Franc congolais (CDF)</option>
            </select>
          </div>
          <div>
            <Label>Téléphone Mobile Money *</Label>
            <Input
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+243XXXXXXXXX"
            />
          </div>
          {actionMessage && <p className="text-sm text-error-500">{actionMessage}</p>}
          <Button className="w-full" onClick={handleRetryPayment} loading={actionLoading}>
            {actionLoading ? "Envoi de la demande de paiement..." : "Relancer le paiement"}
          </Button>
        </div>
      </Drawer>

      {/* Edit Drawer */}
      <Drawer loading={actionLoading}
        isOpen={editDrawerOpen}
        onClose={() => setEditDrawerOpen(false)}
        title="Modifier l'exercice"
        description={editLocked ? "Les dates de cet exercice sont verrouillées. Vous pouvez encore régler le taux de change." : "Modifiez les dates et le taux de change de l'exercice."}
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="edit-debut">Date de début *</Label>
            <Input
              id="edit-debut"
              type="date"
              disabled={editLocked}
              value={formData.debut}
              onChange={(e) => setFormData({ ...formData, debut: e.target.value })}
              error={!!formErrors.debut}
              hint={formErrors.debut}
            />
          </div>
          <div>
            <Label htmlFor="edit-fin">Date de fin *</Label>
            <Input
              id="edit-fin"
              type="date"
              disabled={editLocked}
              value={formData.fin}
              onChange={(e) => setFormData({ ...formData, fin: e.target.value })}
              error={!!formErrors.fin}
              hint={formErrors.fin}
            />
          </div>
          <div>
            <Label htmlFor="edit-exchange-rate">Taux de change (CDF pour 1 USD)</Label>
            <Input
              id="edit-exchange-rate"
              type="number"
              step={0.01}
              min="0"
              value={formData.exchangeRate}
              onChange={(e) => setFormData({ ...formData, exchangeRate: e.target.value })}
              placeholder="Facultatif, par exemple 2800"
              error={!!formErrors.exchangeRate}
              hint={formErrors.exchangeRate || "Facultatif. Sert à convertir les montants entre USD et CDF. Sans taux, le taux général de la plateforme s'applique."}
            />
          </div>
          {actionMessage && <p className="text-sm text-error-500">{actionMessage}</p>}
          <button
            onClick={handleEdit}
            disabled={actionLoading}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {actionLoading ? "Modification..." : "Enregistrer"}
          </button>
        </div>
      </Drawer>

      {/* Delete Modal */}
      <Modal isOpen={Boolean(upgradeId)} onClose={() => setUpgradeId(null)} className="max-w-lg p-6">
        <h3 className="mb-4 text-xl font-semibold">Changer de formule</h3>
        <p className="mb-4 text-sm text-gray-500">Le montant correspond à la différence des tarifs annuels × la fraction de l’exercice restante. Paiement en USD, échéance conservée. Les codes promo restent disponibles à la souscription initiale.</p>
        <Label>Formule souhaitée</Label>
        <select value={upgradeTarget} onChange={e => { setUpgradeTarget(e.target.value as Plan); setUpgradeQuote(null); }} className="mb-4 w-full rounded-lg border p-3 dark:bg-gray-900">
          <option value="BUSINESS">Business — 120 USD/an</option><option value="PREMIUM">Premium — 200 USD/an</option>
        </select>
        <p className="my-3 text-sm font-semibold">{upgradeQuote ? `Montant à payer : ${upgradeQuote.amount} USD (devis valable 10 minutes)` : quoteError || "Calcul du devis…"}</p>
        <Label>Téléphone Mobile Money</Label>
        <Input value={upgradePhone} onChange={e => setUpgradePhone(e.target.value)} />
        <Label>Numéro de transaction reçu (si vérification nécessaire)</Label>
        <Input value={upgradeOrderNumber} onChange={e => setUpgradeOrderNumber(e.target.value)} />
        <p className="my-4 text-sm" role="status">{actionMessage}</p>
        <div className="flex flex-wrap gap-3">
          <Button disabled={actionLoading || !upgradeQuote} onClick={async () => {
            if (!upgradeId || !upgradeQuote) return;
            setActionLoading(true);
            const result = await upgradeSubscription({ anneeId: upgradeId, target: upgradeTarget, phone: upgradePhone, quoteToken: upgradeQuote.token });
            setActionMessage(result.message); setActionLoading(false); await refreshData();
          }}>Payer la différence</Button>
          <Button disabled={actionLoading} onClick={async () => {
            if (!upgradeId) return;
            setActionLoading(true);
            const result = await verifyUpgradePayment(upgradeId, upgradeOrderNumber);
            setActionMessage(result.message); setActionLoading(false); await refreshData();
          }}>Vérifier le paiement</Button>
        </div>
      </Modal>
      <Modal loading={actionLoading} isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)}>
        <div className="p-6 text-center">
          <h3 className="mb-2 text-lg font-semibold">Confirmer la suppression</h3>
          <p className="mb-6 text-sm text-gray-500">
            Êtes-vous sûr de vouloir supprimer cet exercice ?
          </p>
          {actionMessage && <p className="mb-4 text-sm text-error-500">{actionMessage}</p>}
          <div className="flex justify-center gap-3">
            <button
              onClick={() => setDeleteModalOpen(false)}
              className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-body font-medium hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              onClick={handleDeleteConfirm}
              disabled={actionLoading}
              className="min-h-11 rounded-lg bg-error-500 px-4 py-2 text-body font-medium text-white hover:bg-error-600 disabled:opacity-50"
            >
              {actionLoading ? "Suppression..." : "Supprimer"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function MetricCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-800 dark:text-white/90">
        {typeof value === "number" ? value.toLocaleString("fr-FR") : value}
      </p>
    </div>
  );
}
