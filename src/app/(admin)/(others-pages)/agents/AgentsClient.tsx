"use client";

import { useState, useCallback, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { PaginatedSalers, SalerListItem, SalerMetrics } from "@/actions/agents.actions";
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
import ActionMenu from "@/components/console/ActionMenu";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, list, pillButton, searchInput, type Tone } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import type { SalersOverview } from "@/lib/tenant/organisation";
import { AlertIcon, AngleLeftIcon, AngleRightIcon, CheckCircleIcon, FolderIcon, GroupIcon, LockIcon, PlusIcon, TrashBinIcon, UserIcon } from "@/icons";

/*
 * Vendeurs : chiffres réels (getSalerMetrics + getSalersOverview), répartition par point de vente,
 * accès actifs, puis la liste en cartes compactes. Création (2 étapes), fiche, édition, affectation
 * et confirmations passent toutes par le Drawer latéral (plus aucun Modal centré).
 */

interface AgentsClientProps {
  initialData: PaginatedSalers | null;
  initialMetrics: SalerMetrics | null;
  overview: SalersOverview;
  stores: Array<{ id: string; designation: string }>;
  /** Faux sans plan payé : l'affectation à un point de vente est désactivée. */
  canAssign?: boolean;
  currentPage: number;
  currentLimit: number;
  currentSearch: string;
  currentStatus: string;
}

const STATUS_LABELS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actif", tone: "success" },
  INACTIVE: { label: "Inactif", tone: "neutral" },
  SUSPENDED: { label: "Suspendu", tone: "error" },
  PENDING: { label: "En attente", tone: "warning" },
};

type StatusFilter = "" | "ACTIVE" | "SUSPENDED" | "INACTIVE";

const btn = {
  primary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50",
  ghost: cx(pillButton.ghost, "justify-center disabled:opacity-50"),
  danger: "inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50",
};

/** Action à confirmer avant exécution : suspension, retrait d'affectation ou suppression. */
type PendingConfirm = { kind: "suspend" | "remove" | "delete"; id: string; pseudo: string };

function Feedback({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-error-600 dark:text-error-400">
      {message}
    </p>
  );
}

function AgentAvatar({ agent, size = "md" }: { agent: SalerListItem; size?: "md" | "lg" }) {
  if (agent.photo) {
    const dim = size === "lg" ? "h-12 w-12" : "h-10 w-10";
    // eslint-disable-next-line @next/next/no-img-element -- photo de profil hébergée hors domaine configuré
    return <img src={agent.photo} alt="" className={cx(dim, "shrink-0 rounded-full object-cover")} />;
  }
  return <Avatar name={agent.pseudo} seed={agent.id} size={size} />;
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

export default function AgentsClient({ initialData, initialMetrics, overview, stores, canAssign = true, currentPage, currentLimit, currentSearch, currentStatus }: AgentsClientProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [metrics, setMetrics] = useState(initialMetrics);

  /* Drawers */
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [assignDrawerOpen, setAssignDrawerOpen] = useState(false);
  const [viewDrawerOpen, setViewDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);

  /* Selected agent */
  const [selectedAgent, setSelectedAgent] = useState<SalerListItem | null>(null);

  /* Create form */
  const [createStep, setCreateStep] = useState<"search" | "user-form">("search");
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
  const statusFilter: StatusFilter = (["ACTIVE", "SUSPENDED", "INACTIVE"] as const).find((s) => s === currentStatus) ?? "";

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

  /* ─── SPA refresh: re-fetch data without full page reload ─── */
  const refreshData = async () => {
    const { getSalerMetrics, getSalers } = await import("@/actions/agents.actions");
    const [newMetrics, newSalers] = await Promise.all([getSalerMetrics(), getSalers(currentPage, currentLimit, currentSearch, currentStatus)]);
    if (newMetrics.success) setMetrics(newMetrics.data);
    if (newSalers.success) setData(newSalers.data);
    router.refresh();
  };

  /* ─── Create flow ─── */
  const handleSearchUser = async (userId: string) => {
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

  const openCreate = () => {
    setCreateStep("search");
    setFormErrors({});
    setActionMessage("");
    setCreateDrawerOpen(true);
  };

  const openView = (agent: SalerListItem) => {
    setSelectedAgent(agent);
    setActionMessage("");
    setViewDrawerOpen(true);
  };
  const openEdit = (agent: SalerListItem) => {
    setSelectedAgent(agent);
    setEditForm({ pseudo: agent.pseudo, telephone: agent.telephone, email: agent.email });
    setActionMessage("");
    setViewDrawerOpen(false);
    setEditDrawerOpen(true);
  };
  const openAssign = (agent: SalerListItem) => {
    setSelectedAgent(agent);
    setAssignStoreId("");
    setActionMessage("");
    setViewDrawerOpen(false);
    setAssignDrawerOpen(true);
  };
  const askConfirm = (kind: PendingConfirm["kind"], agent: SalerListItem) => {
    setActionMessage("");
    setViewDrawerOpen(false);
    setPendingConfirm({ kind, id: agent.id, pseudo: agent.pseudo });
  };
  const toggleStatus = (agent: SalerListItem) => {
    if (agent.status === "ACTIVE") askConfirm("suspend", agent);
    else {
      setActionMessage("");
      handleReactivate(agent.id);
    }
  };

  /* ─── Search ─── */
  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    navigateWithParams({ search: searchQuery, status: statusFilter, page: "1" });
  };

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;
  const total = metrics?.total ?? 0;
  const actifs = metrics?.actifs ?? 0;
  const maxPerStore = Math.max(1, ...overview.byStore.map((s) => s.count));
  const menuItems = (agent: SalerListItem) => {
    const hasStore = !!agent.storeDesignation;
    return [
      { label: "Voir la fiche", onClick: () => openView(agent) },
      { label: "Modifier", onClick: () => openEdit(agent) },
      { label: "Affecter à un point de vente", onClick: () => openAssign(agent), hidden: hasStore, disabled: !canAssign, title: canAssign ? undefined : "Disponible avec un plan" },
      { label: "Retirer du point de vente", onClick: () => askConfirm("remove", agent), hidden: !(hasStore && canAssign) },
      { label: agent.status === "ACTIVE" ? "Suspendre" : "Réactiver", onClick: () => toggleStatus(agent) },
      { label: "Supprimer", onClick: () => askConfirm("delete", agent), danger: true },
    ];
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Organisation" }, { label: "Agents" }]}
        title="Agents"
        subtitle="Les vendeurs de votre entreprise et le point de vente où chacun travaille."
        actions={
          <button type="button" onClick={openCreate} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouvel agent
          </button>
        }
      />

      {actionMessage && !createDrawerOpen && !editDrawerOpen && !assignDrawerOpen && !viewDrawerOpen && !pendingConfirm && (
        <p role="alert" className="rounded-2xl bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">
          {actionMessage}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<GroupIcon />} label="Vendeurs" value={total.toLocaleString("fr-FR")} hint="Comptes rattachés à votre entreprise" />
        <StatCard
          index={2}
          icon={<CheckCircleIcon />}
          iconColor="success"
          label="Actifs"
          value={actifs.toLocaleString("fr-FR")}
          hint={overview.suspended > 0 ? `${overview.suspended} suspendu${overview.suspended > 1 ? "s" : ""}` : "Aucun compte suspendu"}
        />
        <StatCard index={3} icon={<FolderIcon />} label="Affectés" value={(metrics?.affectes ?? 0).toLocaleString("fr-FR")} hint="Travaillent dans un point de vente" href="/stores" />
        <StatCard
          index={4}
          icon={<AlertIcon />}
          iconColor="warning"
          label="Sans point de vente"
          value={(metrics?.nonAffectes ?? 0).toLocaleString("fr-FR")}
          hint={(metrics?.nonAffectes ?? 0) > 0 ? "Ne peuvent pas encore vendre" : "Tout le monde est affecté"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8" title="Répartition par point de vente" subtitle="Nombre de vendeurs affectés à chaque boutique.">
          {overview.byStore.length === 0 ? (
            <Empty icon={<FolderIcon />} title="Aucun point de vente" hint="Créez une boutique pour pouvoir y affecter vos vendeurs." action={<Link href="/stores" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Gérer les points de vente</Link>} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {overview.byStore.map((s) => (
                <li key={s.storeId} className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <div className="flex items-center gap-3">
                    <Avatar name={s.designation} seed={s.storeId} size="sm" />
                    <p className="min-w-0 flex-1 truncate text-sm text-gray-900 dark:text-white">{s.designation}</p>
                    {s.count === 0 ? (
                      <StatusPill tone="warning">Aucun vendeur</StatusPill>
                    ) : (
                      <span className="num text-[22px] font-light leading-none text-gray-900 dark:text-white">{s.count}</span>
                    )}
                  </div>
                  <div className="mt-3">
                    <ProgressLine percent={(s.count / maxPerStore) * 100} tone={s.count === 0 ? "neutral" : "brand"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel index={6} className="lg:col-span-4" title="Accès ouverts" subtitle="Part des vendeurs qui peuvent se connecter et vendre.">
          {total === 0 ? (
            <Empty icon={<UserIcon />} title="Aucun vendeur" hint="Créez un compte vendeur pour lui ouvrir l'accès à sa boutique." />
          ) : (
            <div className="flex flex-col items-center">
              <RadialStat gauge percent={Math.round((actifs / total) * 100)} label="Actifs" size={240} />
              <p className="-mt-2 text-sm text-gray-500 dark:text-gray-400">
                {actifs} sur {total} vendeur{total > 1 ? "s" : ""}
              </p>
            </div>
          )}
        </Panel>
      </div>

      <Panel index={7} title="Tous les vendeurs" subtitle={`${data?.total ?? 0} vendeur${(data?.total ?? 0) > 1 ? "s" : ""}`}>
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <form onSubmit={handleSearch} role="search" className="relative w-full md:max-w-sm">
            <label htmlFor="agents-recherche" className="sr-only">
              Rechercher un vendeur
            </label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input id="agents-recherche" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Pseudo, téléphone ou e-mail" className={searchInput} />
          </form>
          <Segmented<StatusFilter>
            value={statusFilter}
            onChange={(value) => navigateWithParams({ search: searchQuery, status: value, page: "1" })}
            options={[
              { value: "", label: "Tous" },
              { value: "ACTIVE", label: "Actifs" },
              { value: "SUSPENDED", label: "Suspendus" },
              { value: "INACTIVE", label: "Inactifs" },
            ]}
          />
        </div>

        {isEmpty ? (
          currentSearch !== "" || currentStatus !== "" ? (
            <Empty
              icon={<GroupIcon />}
              title="Aucun vendeur trouvé"
              hint="Aucun vendeur ne correspond à votre recherche."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    navigateWithParams({ page: "1" });
                  }}
                  className="text-sm text-brand-600 hover:underline dark:text-brand-300"
                >
                  Afficher tous les vendeurs
                </button>
              }
            />
          ) : (
            <Empty
              icon={<GroupIcon />}
              title="Aucun vendeur"
              hint="Créez un compte vendeur, puis affectez-le à un point de vente."
              action={
                <button type="button" onClick={openCreate} className={btn.primary}>
                  Créer un vendeur
                </button>
              }
            />
          )
        ) : (
          <ul className={list.grid}>
            {items.map((agent) => {
              const status = STATUS_LABELS[agent.status] ?? { label: agent.status, tone: "neutral" as Tone };
              const hasStore = !!agent.storeDesignation;
              return (
                <li key={agent.id} className={list.card}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <AgentAvatar agent={agent} />
                      <div className="min-w-0">
                        <button type="button" onClick={() => openView(agent)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                          {agent.pseudo}
                        </button>
                        <p className={list.sub}>{agent.matricule || "Sans matricule"}</p>
                      </div>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">
                      <ActionMenu label={`Actions pour ${agent.pseudo}`} items={menuItems(agent)} />
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <p className={cx("flex min-w-0 items-center gap-2 text-sm", hasStore ? "text-gray-700 dark:text-gray-300" : "text-gray-500 dark:text-gray-400")}>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-brand-500 dark:bg-white/10 dark:text-brand-300 [&_svg]:h-3.5 [&_svg]:w-3.5">
                        <FolderIcon aria-hidden="true" />
                      </span>
                      <span className="truncate">{hasStore ? agent.storeDesignation : "Sans point de vente"}</span>
                    </p>
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  </div>
                  {!hasStore &&
                    (canAssign ? (
                      <button type="button" onClick={() => openAssign(agent)} className="relative z-10 mt-3 inline-flex h-10 items-center justify-center self-start rounded-full bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600">
                        Affecter à un point de vente
                      </button>
                    ) : (
                      <p className={cx(list.meta, "mt-3")}>Affectation disponible avec un plan</p>
                    ))}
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

      {/* ─── Création (2 étapes) ─── */}
      <Drawer loading={actionLoading} isOpen={createDrawerOpen} onClose={() => setCreateDrawerOpen(false)} title="Créer un vendeur" description="Choisissez un compte existant ou créez-en un nouveau.">
        {createStep === "search" && (
          <div className="space-y-4">
            <Steps current={1} total={2} title="Trouver un compte" hint="Recherchez un utilisateur par pseudo, téléphone ou e-mail." />
            <UserSearchInline onSelect={(userId) => userId && handleSearchUser(userId)} />
            <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">La personne n&apos;a pas encore de compte ?</p>
              <button type="button" onClick={() => setCreateStep("user-form")} className={btn.ghost}>
                <PlusIcon aria-hidden="true" className="h-4 w-4" /> Créer un nouvel utilisateur
              </button>
            </div>
            <Feedback message={actionMessage} />
          </div>
        )}

        {createStep === "user-form" && (
          <div className="space-y-4">
            <Steps current={2} total={2} title="Informations du nouveau vendeur" hint="Il se connectera avec son matricule et ce mot de passe." />
            <div>
              <Label htmlFor="agent-pseudo">Pseudo *</Label>
              <Input id="agent-pseudo" required autoComplete="off" value={newUserForm.pseudo} onChange={(e) => setNewUserForm({ ...newUserForm, pseudo: e.target.value })} error={!!formErrors.pseudo} hint={formErrors.pseudo} />
            </div>
            <div>
              <Label htmlFor="agent-telephone">Téléphone *</Label>
              <Input id="agent-telephone" type="tel" required autoComplete="off" value={newUserForm.telephone} onChange={(e) => setNewUserForm({ ...newUserForm, telephone: e.target.value })} error={!!formErrors.telephone} hint={formErrors.telephone} />
            </div>
            <div>
              <Label htmlFor="agent-email">Adresse e-mail *</Label>
              <Input id="agent-email" type="email" required autoComplete="off" value={newUserForm.email} onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })} error={!!formErrors.email} hint={formErrors.email} />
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
            <Feedback message={actionMessage} />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setCreateStep("search")} className={cx(btn.ghost, "flex-1")}>
                Retour
              </button>
              <button type="button" onClick={handleCreateNewUser} disabled={actionLoading} className={cx(btn.primary, "flex-1")}>
                {actionLoading ? "Création…" : "Créer le vendeur"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Modifier ─── */}
      <Drawer loading={actionLoading} isOpen={editDrawerOpen} onClose={() => setEditDrawerOpen(false)} title="Modifier le vendeur" description={selectedAgent?.pseudo ?? ""}>
        {selectedAgent && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="agent-edit-pseudo">Pseudo</Label>
              <Input id="agent-edit-pseudo" value={editForm.pseudo} onChange={(e) => setEditForm({ ...editForm, pseudo: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="agent-edit-telephone">Téléphone</Label>
              <Input id="agent-edit-telephone" type="tel" value={editForm.telephone} onChange={(e) => setEditForm({ ...editForm, telephone: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="agent-edit-email">Adresse e-mail</Label>
              <Input id="agent-edit-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
            </div>
            <Feedback message={actionMessage} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditDrawerOpen(false)} className={cx(btn.ghost, "flex-1")}>
                Annuler
              </button>
              <button type="button" onClick={handleEditSave} disabled={actionLoading} className={cx(btn.primary, "flex-1")}>
                {actionLoading ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Affecter ─── */}
      <Drawer loading={actionLoading} isOpen={assignDrawerOpen} onClose={() => setAssignDrawerOpen(false)} title="Affecter à un point de vente" description={selectedAgent?.pseudo ? `Choisissez le point de vente de ${selectedAgent.pseudo}.` : ""}>
        {stores.length === 0 ? (
          <Empty icon={<FolderIcon />} title="Aucun point de vente actif" hint="Créez ou réactivez une boutique avant d'y affecter un vendeur." action={<Link href="/stores" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Gérer les points de vente</Link>} />
        ) : (
          <div className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">Point de vente *</legend>
              <div className="space-y-1.5">
                {stores.map((s) => (
                  <label key={s.id} className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2.5 text-sm transition", assignStoreId === s.id ? "bg-brand-25 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-400/30" : "bg-gray-50 hover:bg-brand-25 dark:bg-white/[0.03]")}>
                    <input type="radio" name="agent-affectation" value={s.id} checked={assignStoreId === s.id} onChange={() => setAssignStoreId(s.id)} className="accent-brand-500" />
                    <Avatar name={s.designation} seed={s.id} size="sm" />
                    <span className="truncate text-gray-900 dark:text-white">{s.designation}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Feedback message={actionMessage} />
            <button type="button" onClick={handleAssign} disabled={actionLoading || !assignStoreId} className={cx(btn.primary, "w-full")}>
              {actionLoading ? "Affectation…" : "Affecter"}
            </button>
          </div>
        )}
      </Drawer>

      {/* ─── Fiche ─── */}
      <Drawer loading={actionLoading} isOpen={viewDrawerOpen} onClose={() => setViewDrawerOpen(false)} title="Fiche du vendeur" description={selectedAgent?.pseudo ?? ""}>
        {selectedAgent && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <AgentAvatar agent={selectedAgent} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] text-gray-900 dark:text-white">{selectedAgent.pseudo}</p>
                <p className={list.sub}>{selectedAgent.matricule}</p>
              </div>
              <StatusPill tone={STATUS_LABELS[selectedAgent.status]?.tone ?? "neutral"}>{STATUS_LABELS[selectedAgent.status]?.label ?? selectedAgent.status}</StatusPill>
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                ["Téléphone", selectedAgent.telephone],
                ["Adresse e-mail", selectedAgent.email],
                ["Point de vente", selectedAgent.storeDesignation || "Sans point de vente"],
                ["Compte créé le", new Date(selectedAgent.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })],
              ].map(([label, value]) => (
                <div key={label} className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <dt className={list.meta}>{label}</dt>
                  <dd className="mt-1 break-all text-sm text-gray-900 dark:text-white">{value || "—"}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" onClick={() => openEdit(selectedAgent)} className={btn.ghost}>
                Modifier
              </button>
              {!selectedAgent.storeDesignation && (
                <button type="button" onClick={() => openAssign(selectedAgent)} disabled={!canAssign} title={canAssign ? undefined : "Disponible avec un plan"} className={btn.primary}>
                  Affecter à un point de vente
                </button>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* ─── Confirmation (Drawer, plus de Modal centré) ─── */}
      <Drawer
        loading={actionLoading}
        isOpen={!!pendingConfirm}
        onClose={() => setPendingConfirm(null)}
        title={
          pendingConfirm?.kind === "delete"
            ? "Supprimer le vendeur"
            : pendingConfirm?.kind === "suspend"
              ? "Suspendre le vendeur"
              : "Retirer du point de vente"
        }
        description={pendingConfirm?.pseudo}
      >
        <div className={cx("flex items-start gap-4 rounded-2xl p-4", pendingConfirm?.kind === "delete" ? "bg-error-50 dark:bg-error-500/10" : "bg-warning-50 dark:bg-warning-500/10")}>
          <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5", pendingConfirm?.kind === "delete" ? "text-error-500" : "text-warning-600")}>
            {pendingConfirm?.kind === "delete" ? <TrashBinIcon /> : <LockIcon />}
          </span>
          <p className={cx("text-sm leading-relaxed", pendingConfirm?.kind === "delete" ? "text-error-700 dark:text-error-300" : "text-warning-800 dark:text-warning-300")}>
            {pendingConfirm?.kind === "delete" && "Cette action est définitive. Le compte du vendeur ne pourra pas être récupéré."}
            {pendingConfirm?.kind === "suspend" && "Le vendeur ne pourra plus se connecter ni enregistrer de ventes. Vous pourrez le réactiver à tout moment."}
            {pendingConfirm?.kind === "remove" && "Le vendeur n'aura plus accès à ce point de vente tant que vous ne l'aurez pas affecté à nouveau."}
          </p>
        </div>
        <div className="mt-4">
          <Feedback message={actionMessage} />
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setPendingConfirm(null)} disabled={actionLoading} className={btn.ghost}>
            Annuler
          </button>
          <button type="button" onClick={handleConfirm} disabled={actionLoading} className={pendingConfirm?.kind === "delete" ? btn.danger : btn.primary}>
            {actionLoading
              ? "En cours…"
              : pendingConfirm?.kind === "delete"
                ? "Supprimer définitivement"
                : pendingConfirm?.kind === "suspend"
                  ? "Suspendre le vendeur"
                  : "Retirer du point de vente"}
          </button>
        </div>
      </Drawer>
    </div>
  );
}

/* ───── Recherche d'un utilisateur existant ───── */
type FoundUser = { id: string; pseudo: string; email?: string; telephone?: string; accountType?: string | null };

function UserSearchInline({ onSelect }: { onSelect: (userId: string | null, text: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoundUser[]>([]);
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
      setResults(res.data as FoundUser[]);
      setMessage(res.data.length ? "" : "Aucun utilisateur trouvé.");
    } else {
      setMessage(res.message);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor="agent-recherche-utilisateur" className="sr-only">
        Rechercher un utilisateur
      </label>
      <div className="relative">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
          <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <input id="agent-recherche-utilisateur" placeholder="Pseudo, téléphone ou e-mail" value={query} onChange={(e) => handleSearch(e.target.value)} className={searchInput} autoComplete="off" />
      </div>
      {isLoading && <p className="text-sm text-gray-500">Recherche…</p>}
      {message && <p className="text-sm text-gray-500">{message}</p>}
      {results.length > 0 && (
        <ul className="space-y-1.5">
          {results.map((user) => (
            <li key={user.id}>
              <button type="button" onClick={() => onSelect(user.id, user.pseudo)} className="flex min-h-11 w-full items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 text-left transition hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                <Avatar name={user.pseudo} seed={user.id} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-gray-900 dark:text-white">{user.pseudo}</span>
                  <span className={cx(list.meta, "block truncate")}>{[user.email, user.telephone, user.accountType || "Aucun profil"].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
