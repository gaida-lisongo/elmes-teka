"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";

import type { PaginatedSalers, SalerMetrics } from "@/actions/agents.actions";
import {
  createSalerFromUser,
  createSalerWithUser,
  assignSalerToStore,
  removeSalerFromStore,
  updateSalerStatus,
  updateSalerUser,
  deleteSaler,
} from "@/actions/agents.actions";
import { searchUsers } from "@/actions/auth.actions";
import CardActionMenu from "@/components/common/CardActionMenu";
import EmptyState from "@/components/common/EmptyState";
import ListToolbar from "@/components/common/ListToolbar";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Pagination from "@/components/tables/Pagination";
import { Drawer } from "@/components/ui/drawer";
import { Modal } from "@/components/ui/modal";
import Badge from "@/components/ui/badge/Badge";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { PlusIcon, UserCircleIcon } from "@/icons";

interface AgentsClientProps {
  initialData: PaginatedSalers | null;
  initialMetrics: SalerMetrics | null;
  stores: Array<{ id: string; designation: string }>;
  /** Faux sans plan payé : l'affectation à un point de vente est désactivée. */
  canAssign?: boolean;
  currentPage: number;
  currentLimit: number;
  currentSearch: string;
  currentStatus: string;
}

const STATUS_LABELS: Record<string, { label: string; color: "success" | "light" | "error" | "warning" }> = {
  ACTIVE: { label: "Actif", color: "success" },
  INACTIVE: { label: "Inactif", color: "light" },
  SUSPENDED: { label: "Suspendu", color: "error" },
  PENDING: { label: "En attente", color: "warning" },
};

const STATUS_OPTIONS = [
  { value: "", label: "Tous les statuts" },
  { value: "ACTIVE", label: "Actifs" },
  { value: "SUSPENDED", label: "Suspendus" },
  { value: "INACTIVE", label: "Inactifs" },
];

const primaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-5 py-2 text-body font-medium text-white hover:bg-brand-600 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-5 py-2 text-body font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.05]";
const dangerBtn =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-error-500 px-5 py-2 text-body font-medium text-white hover:bg-error-600 disabled:opacity-50";
const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-body text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Action à confirmer avant exécution : suspension, retrait d'affectation ou suppression. */
type PendingConfirm = { kind: "suspend" | "remove" | "delete"; id: string; pseudo: string };

/* ───── Agent Card ───── */
function AgentCard({
  agent,
  onView,
  onEdit,
  onAssign,
  onRemoveStore,
  onToggleStatus,
  onDelete,
  canAssign,
}: {
  canAssign: boolean;
  agent: any;
  onView: () => void;
  onEdit: () => void;
  onAssign: () => void;
  onRemoveStore: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}) {
  const status = STATUS_LABELS[agent.status] ?? { label: agent.status, color: "light" as const };
  const hasStore = !!agent.storeDesignation;

  return (
    <div className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
          {agent.photo ? (
            <img src={agent.photo} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <UserCircleIcon aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-value font-semibold text-brand-800 dark:text-white/90">
            {agent.pseudo}
          </h3>
          <p className="mt-0.5 text-body text-gray-500 dark:text-gray-400">{agent.matricule}</p>
          <p className="mt-1 break-all text-body text-gray-500 dark:text-gray-400">{agent.telephone}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge color={status.color}>{status.label}</Badge>
            <span className="text-body text-gray-700 dark:text-gray-300">
              {hasStore ? agent.storeDesignation : "Pas de point de vente"}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        {hasStore ? (
          <button type="button" onClick={onView} className={`${primaryBtn} flex-1`}>
            Voir la fiche
          </button>
        ) : (
          <button
            type="button"
            onClick={onAssign}
            disabled={!canAssign}
            className={`${primaryBtn} flex-1 disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {canAssign ? "Affecter à un point de vente" : "Disponible avec un plan"}
          </button>
        )}
        <CardActionMenu
          label={`Plus d'actions pour l'agent ${agent.pseudo}`}
          items={[
            ...(hasStore ? [] : [{ label: "Voir la fiche", onClick: onView }]),
            { label: "Modifier", onClick: onEdit },
            ...(hasStore && canAssign ? [{ label: "Retirer du point de vente", onClick: onRemoveStore }] : []),
            {
              label: agent.status === "ACTIVE" ? "Suspendre" : "Réactiver",
              onClick: onToggleStatus,
            },
            { label: "Supprimer", onClick: onDelete, danger: true },
          ]}
        />
      </div>
    </div>
  );
}

/* ───── Main Client Component ───── */
export default function AgentsClient({
  initialData,
  initialMetrics,
  stores,
  canAssign = true,
  currentPage,
  currentLimit,
  currentSearch,
  currentStatus,
}: AgentsClientProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [assignDrawerOpen, setAssignDrawerOpen] = useState(false);
  const [viewDrawerOpen, setViewDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);

  /* Selected agent */
  const [selectedAgent, setSelectedAgent] = useState<any>(null);

  /* Create form */
  const [createStep, setCreateStep] = useState<"search" | "user-form" | "confirm">("search");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [newUserForm, setNewUserForm] = useState({ pseudo: "", telephone: "", email: "", password: "", photo: "" });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  /* Assign form */
  const [assignStoreId, setAssignStoreId] = useState("");

  /* Confirmation (suspension, retrait, suppression) */
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  /* Search state */
  const [searchQuery, setSearchQuery] = useState(currentSearch);
  const [statusFilter, setStatusFilter] = useState(currentStatus);

  /* ─── Navigation ─── */
  const navigateWithParams = useCallback(
    (params: Record<string, string>) => {
      const sp = new URLSearchParams();
      sp.set("page", params.page || "1");
      sp.set("limit", params.limit || String(currentLimit));
      if (params.search) sp.set("search", params.search);
      if (params.status) sp.set("status", params.status);
      router.push(`/agents?${sp.toString()}`);
    },
    [router, currentLimit]
  );

  /* ─── Create flow ─── */
  const handleSearchUser = async (userId: string) => {
    setSelectedUserId(userId);
    setActionLoading(true);
    setActionMessage("");
    const res = await createSalerFromUser(userId);
    setActionLoading(false);
    if (res.success) {
      setCreateDrawerOpen(false);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  const handleCreateNewUser = async () => {
    const errors: Record<string, string> = {};
    if (newUserForm.pseudo.trim().length < 2) errors.pseudo = "Indiquez un pseudo (2 caractères au moins).";
    if (newUserForm.telephone.trim().length < 8) errors.telephone = "Indiquez un numéro de téléphone valide.";
    if (!/^\S+@\S+\.\S+$/.test(newUserForm.email.trim())) errors.email = "Indiquez une adresse e-mail valide.";
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(newUserForm.password)) {
      errors.password = "8 caractères minimum, avec une majuscule, une minuscule et un chiffre.";
    }
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setActionLoading(true);
    setFormErrors({});
    setActionMessage("");
    const res = await createSalerWithUser(newUserForm);
    setActionLoading(false);
    if (res.success) {
      setCreateDrawerOpen(false);
      setCreateStep("search");
      setNewUserForm({ pseudo: "", telephone: "", email: "", password: "", photo: "" });
      await refreshData();
    } else {
      if (res.errors) setFormErrors(res.errors);
      setActionMessage(res.message);
    }
  };

  /* ─── Assign ─── */
  const handleAssign = async () => {
    if (!selectedAgent || !assignStoreId) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await assignSalerToStore(selectedAgent.id, assignStoreId);
    setActionLoading(false);
    if (res.success) {
      setAssignDrawerOpen(false);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Toggle status ─── */
  const handleReactivate = async (salerId: string) => {
    setActionLoading(true);
    setActionMessage("");
    const res = await updateSalerStatus(salerId, "ACTIVE");
    setActionLoading(false);
    if (res.success) await refreshData();
    else setActionMessage(res.message);
  };

  /* ─── Edit agent info ─── */
  const [editForm, setEditForm] = useState({ pseudo: "", telephone: "", email: "" });
  const handleEditSave = async () => {
    if (!selectedAgent) return;
    setActionLoading(true);
    setActionMessage("");
    const res = await updateSalerUser(selectedAgent.id, selectedAgent.userId, editForm);
    setActionLoading(false);
    if (res.success) {
      setEditDrawerOpen(false);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── Confirmation ─── */
  const handleConfirm = async () => {
    if (!pendingConfirm) return;
    setActionLoading(true);
    setActionMessage("");
    const res =
      pendingConfirm.kind === "delete"
        ? await deleteSaler(pendingConfirm.id)
        : pendingConfirm.kind === "remove"
          ? await removeSalerFromStore(pendingConfirm.id)
          : await updateSalerStatus(pendingConfirm.id, "SUSPENDED");
    setActionLoading(false);
    if (res.success) {
      setPendingConfirm(null);
      await refreshData();
    } else {
      setActionMessage(res.message);
    }
  };

  /* ─── SPA refresh: re-fetch data without full page reload ─── */
  const refreshData = async () => {
    // Re-fetch metrics and list from server
    const { getSalerMetrics, getSalers } = await import("@/actions/agents.actions");
    const [newMetrics, newSalers] = await Promise.all([
      getSalerMetrics(),
      getSalers(currentPage, currentLimit, currentSearch, currentStatus),
    ]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newSalers.success) setData(newSalers.data);
    router.refresh();
  };

  const openCreate = () => {
    setCreateStep("search");
    setSelectedUserId(null);
    setFormErrors({});
    setActionMessage("");
    setCreateDrawerOpen(true);
  };

  /* ─── Search ─── */
  const handleSearch = () => {
    navigateWithParams({ search: searchQuery, status: statusFilter, page: "1" });
  };

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;

  return (
    <>
      {actionMessage && !createDrawerOpen && !editDrawerOpen && !assignDrawerOpen && !pendingConfirm && (
        <p role="alert" className="mb-4 text-body text-error-600 dark:text-error-500">{actionMessage}</p>
      )}
      <ResourcePageShell
        title="Agents"
        description="Les vendeurs de votre entreprise et le point de vente où chacun travaille."
        metrics={
          metrics ? (
            <p className="text-body text-gray-600 dark:text-gray-400">
              <span className="tabular-nums font-semibold text-brand-800 dark:text-white/90">{metrics.total}</span>{" "}
              agent{metrics.total > 1 ? "s" : ""} ·{" "}
              <span className="tabular-nums">{metrics.actifs}</span> actif{metrics.actifs > 1 ? "s" : ""} ·{" "}
              <span className="tabular-nums">{metrics.affectes}</span> affecté{metrics.affectes > 1 ? "s" : ""} ·{" "}
              <span className="tabular-nums">{metrics.nonAffectes}</span> sans point de vente
            </p>
          ) : null
        }
        toolbar={
          <ListToolbar
            idPrefix="agents"
            searchLabel="Rechercher un agent"
            searchPlaceholder="Rechercher un agent"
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
            actionLabel="Nouvel agent"
            onAction={openCreate}
          />
        }
        content={
          isEmpty ? null : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((agent) => (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  canAssign={canAssign}
                  onView={() => {
                    setSelectedAgent(agent);
                    setViewDrawerOpen(true);
                  }}
                  onEdit={() => {
                    setSelectedAgent(agent);
                    setEditForm({ pseudo: agent.pseudo, telephone: agent.telephone, email: agent.email });
                    setActionMessage("");
                    setEditDrawerOpen(true);
                  }}
                  onAssign={() => {
                    setSelectedAgent(agent);
                    setAssignStoreId("");
                    setActionMessage("");
                    setAssignDrawerOpen(true);
                  }}
                  onRemoveStore={() => {
                    setActionMessage("");
                    setPendingConfirm({ kind: "remove", id: agent.id, pseudo: agent.pseudo });
                  }}
                  onToggleStatus={() => {
                    setActionMessage("");
                    if (agent.status === "ACTIVE") {
                      setPendingConfirm({ kind: "suspend", id: agent.id, pseudo: agent.pseudo });
                    } else {
                      handleReactivate(agent.id);
                    }
                  }}
                  onDelete={() => {
                    setActionMessage("");
                    setPendingConfirm({ kind: "delete", id: agent.id, pseudo: agent.pseudo });
                  }}
                />
              ))}
            </div>
          )
        }
        emptyState={
          isEmpty ? (
            currentSearch !== "" || currentStatus !== "" ? (
              <EmptyState
                title="Aucun agent trouvé"
                description="Aucun agent ne correspond à votre recherche."
                action={{
                  label: "Afficher tous les agents",
                  onClick: () => {
                    setSearchQuery("");
                    setStatusFilter("");
                    navigateWithParams({ page: "1" });
                  },
                }}
              />
            ) : (
              <EmptyState
                title="Aucun agent"
                description="Créez un compte vendeur, puis affectez-le à un point de vente."
                action={{ label: "Créer un agent", onClick: openCreate }}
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

      {/* ─── Create Drawer ─── */}
      <Drawer loading={actionLoading}
        isOpen={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        title="Créer un agent"
        description="Choisissez un compte existant ou créez-en un nouveau."
      >
        {createStep === "search" && (
          <div className="space-y-4">
            <p className="text-body text-gray-500 dark:text-gray-400">Recherchez un utilisateur par pseudo, téléphone ou e-mail.</p>
            <UserSearchInline
              onSelect={(userId, textValue) => {
                if (userId) {
                  handleSearchUser(userId);
                }
              }}
            />
            <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
              <p className="mb-2 text-body text-gray-500 dark:text-gray-400">Ou créez un nouveau compte :</p>
              <button
                onClick={() => setCreateStep("user-form")}
                className={`${secondaryBtn} gap-2`}
              >
                <PlusIcon aria-hidden="true" /> Créer un nouvel utilisateur
              </button>
            </div>
            {actionMessage && (
              <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>
            )}
          </div>
        )}

        {createStep === "user-form" && (
          <div className="space-y-4">
            <h4 className="text-value font-semibold text-brand-800 dark:text-white/90">Informations du nouvel agent</h4>
            <div>
              <Label htmlFor="agent-pseudo">Pseudo *</Label>
              <Input
                id="agent-pseudo"
                required
                autoComplete="off"
                value={newUserForm.pseudo}
                onChange={(e) => setNewUserForm({ ...newUserForm, pseudo: e.target.value })}
                error={!!formErrors.pseudo}
                hint={formErrors.pseudo}
              />
            </div>
            <div>
              <Label htmlFor="agent-telephone">Téléphone *</Label>
              <Input
                id="agent-telephone"
                type="tel"
                required
                autoComplete="off"
                value={newUserForm.telephone}
                onChange={(e) => setNewUserForm({ ...newUserForm, telephone: e.target.value })}
                error={!!formErrors.telephone}
                hint={formErrors.telephone}
              />
            </div>
            <div>
              <Label htmlFor="agent-email">Adresse e-mail *</Label>
              <Input
                id="agent-email"
                type="email"
                required
                autoComplete="off"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                error={!!formErrors.email}
                hint={formErrors.email}
              />
            </div>
            <div>
              <Label htmlFor="agent-motdepasse">Mot de passe *</Label>
              <Input
                id="agent-motdepasse"
                type="password"
                required
                autoComplete="new-password"
                value={newUserForm.password}
                onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                error={!!formErrors.password}
                hint={formErrors.password || "8 caractères minimum, avec une majuscule, une minuscule et un chiffre."}
              />
            </div>
            {actionMessage && (
              <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => setCreateStep("search")}
                className={secondaryBtn}
              >
                Retour
              </button>
              <button
                onClick={handleCreateNewUser}
                disabled={actionLoading}
                className={primaryBtn}
              >
                {actionLoading ? "Création…" : "Créer l'agent"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Edit Drawer ─── */}
      <Drawer loading={actionLoading}
        isOpen={editDrawerOpen}
        onClose={() => setEditDrawerOpen(false)}
        title="Modifier l'agent"
        description={selectedAgent?.pseudo ?? ""}
      >
        {selectedAgent && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="agent-edit-pseudo">Pseudo</Label>
              <Input
                id="agent-edit-pseudo"
                value={editForm.pseudo}
                onChange={(e) => setEditForm({ ...editForm, pseudo: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="agent-edit-telephone">Téléphone</Label>
              <Input
                id="agent-edit-telephone"
                type="tel"
                value={editForm.telephone}
                onChange={(e) => setEditForm({ ...editForm, telephone: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="agent-edit-email">Adresse e-mail</Label>
              <Input
                id="agent-edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            {actionMessage && (
              <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>
            )}
            <button
              onClick={handleEditSave}
              disabled={actionLoading}
              className={primaryBtn}
            >
              {actionLoading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        )}
      </Drawer>

      {/* ─── Assign Drawer ─── */}
      <Drawer loading={actionLoading}
        isOpen={assignDrawerOpen}
        onClose={() => setAssignDrawerOpen(false)}
        title="Affecter à un point de vente"
        description={selectedAgent?.pseudo ? `Choisissez le point de vente de ${selectedAgent.pseudo}.` : ""}
      >
        <div className="space-y-4">
          <Label htmlFor="agent-affectation">Point de vente *</Label>
          <select
            id="agent-affectation"
            value={assignStoreId}
            onChange={(e) => setAssignStoreId(e.target.value)}
            className={selectClass}
          >
            <option value="">Sélectionner un point de vente</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.designation}
              </option>
            ))}
          </select>
          {actionMessage && (
            <p role="alert" className="text-body text-error-600 dark:text-error-500">{actionMessage}</p>
          )}
          <button
            onClick={handleAssign}
            disabled={actionLoading || !assignStoreId}
            className={primaryBtn}
          >
            {actionLoading ? "Affectation…" : "Affecter"}
          </button>
        </div>
      </Drawer>

      {/* ─── View Drawer ─── */}
      <Drawer loading={actionLoading}
        isOpen={viewDrawerOpen}
        onClose={() => setViewDrawerOpen(false)}
        title="Fiche de l'agent"
        description={selectedAgent?.pseudo ?? ""}
      >
        {selectedAgent && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
                <UserCircleIcon />
              </div>
              <div>
                <h4 className="text-value font-semibold">{selectedAgent.pseudo}</h4>
                <p className="text-body text-gray-500">{selectedAgent.matricule}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-body text-gray-500 dark:text-gray-400">Téléphone</p>
                <p className="break-all text-body">{selectedAgent.telephone}</p>
              </div>
              <div>
                <p className="text-body text-gray-500 dark:text-gray-400">Adresse e-mail</p>
                <p className="break-all text-body">{selectedAgent.email}</p>
              </div>
              <div>
                <p className="text-body text-gray-500 dark:text-gray-400">Statut</p>
                <p className="text-body">{STATUS_LABELS[selectedAgent.status]?.label ?? selectedAgent.status}</p>
              </div>
              <div>
                <p className="text-body text-gray-500 dark:text-gray-400">Point de vente</p>
                <p className="text-body">{selectedAgent.storeDesignation || "Pas de point de vente"}</p>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Confirmation Modal ─── */}
      <Modal loading={actionLoading} isOpen={!!pendingConfirm} onClose={() => setPendingConfirm(null)}>
        <div className="p-6 text-center">
          <h3 className="mb-2 break-words text-value font-semibold text-brand-800 dark:text-white/90">
            {pendingConfirm?.kind === "delete" && `Supprimer l'agent ${pendingConfirm.pseudo}`}
            {pendingConfirm?.kind === "suspend" && `Suspendre l'agent ${pendingConfirm.pseudo}`}
            {pendingConfirm?.kind === "remove" && `Retirer ${pendingConfirm.pseudo} de son point de vente`}
          </h3>
          <p className="mb-6 text-body text-gray-500 dark:text-gray-400">
            {pendingConfirm?.kind === "delete" && "Cette action est définitive. Le compte de l'agent ne pourra pas être récupéré."}
            {pendingConfirm?.kind === "suspend" && "L'agent ne pourra plus se connecter ni enregistrer de ventes. Vous pourrez le réactiver à tout moment."}
            {pendingConfirm?.kind === "remove" && "L'agent n'aura plus accès à ce point de vente tant que vous ne l'aurez pas affecté à nouveau."}
          </p>
          {actionMessage && <p role="alert" className="mb-4 text-body text-error-600 dark:text-error-500">{actionMessage}</p>}
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={() => setPendingConfirm(null)} className={secondaryBtn}>
              Annuler
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={actionLoading}
              className={pendingConfirm?.kind === "delete" ? dangerBtn : primaryBtn}
            >
              {actionLoading
                ? "En cours…"
                : pendingConfirm?.kind === "delete"
                  ? "Supprimer l'agent"
                  : pendingConfirm?.kind === "suspend"
                    ? "Suspendre l'agent"
                    : "Retirer du point de vente"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

/* ───── Inline User Search ───── */
function UserSearchInline({ onSelect }: { onSelect: (userId: string | null, text: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSearch = async (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      setMessage("");
      return;
    }
    setIsLoading(true);
    const res = await searchUsers(value);
    setIsLoading(false);
    if (res.success) {
      setResults(res.data);
      setMessage(res.data.length ? "" : "Aucun utilisateur trouvé.");
    } else {
      setMessage(res.message);
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="agent-recherche-utilisateur" className="sr-only">Rechercher un utilisateur</Label>
      <Input
        id="agent-recherche-utilisateur"
        placeholder="Pseudo, téléphone ou e-mail"
        value={query}
        onChange={(e) => handleSearch(e.target.value)}
      />
      {isLoading && <p className="text-body text-gray-500">Recherche…</p>}
      {message && <p className="text-body text-gray-500">{message}</p>}
      {results.length > 0 && (
        <ul className="rounded-lg border border-gray-200 dark:border-gray-700">
          {results.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => onSelect(user.id, user.pseudo)}
                className="min-h-11 w-full px-4 py-3 text-left text-body hover:bg-gray-50 dark:hover:bg-white/[0.05]"
              >
                <span className="block font-medium">{user.pseudo}</span>
                <span className="block text-body text-gray-500">
                  {user.email} · {user.telephone} · {user.accountType || "Aucun profil"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}