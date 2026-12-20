"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { adminUpdateTenantEmail, adminUpdateTenantPlan, adminUpdateTenantStatus } from "@/actions/platform.actions";
import type { TenantRow } from "@/lib/platform/data";
import { Avatar, Empty, Panel, ProgressLine, StatusPill, cx, pillButton, searchInput, type Tone } from "@/components/platform/ui";
import Drawer from "@/components/ui/drawer/Drawer";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { GroupIcon, HorizontaLDots } from "@/icons";

/*
 * Liste des comptes : logique de la version de production (filtres statut / abonnement / plan,
 * règles d'abonnement, nombre de boutiques, page « Gérer ») présentée en cartes compactes
 * (motif « Task summary ») avec menu « ··· » et formulaires en Drawer latéral.
 */

const PLANS = ["STARTER", "BUSINESS", "PREMIUM"] as const;
const PLAN_TONE: Record<string, Tone> = { STARTER: "neutral", BUSINESS: "info", PREMIUM: "brand" };
const STATUS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actif", tone: "success" },
  SUSPENDED: { label: "Suspendu", tone: "error" },
  PENDING: { label: "En attente", tone: "warning" },
  INACTIVE: { label: "Inactif", tone: "neutral" },
};

const FILTERS = [
  { key: "status", label: "Statut du compte", options: [["", "Tous"], ["ACTIVE", "Actif"], ["SUSPENDED", "Suspendu"], ["PENDING", "En attente"], ["INACTIVE", "Inactif"]] },
  { key: "subscription", label: "Abonnement", options: [["", "Tous"], ["PAID", "Payé"], ["FREE", "Offert"], ["PENDING", "En attente de paiement"], ["NONE", "Aucun"]] },
  { key: "plan", label: "Plan", options: [["", "Tous"], ["STARTER", "Starter"], ["BUSINESS", "Business"], ["PREMIUM", "Premium"]] },
] as const satisfies ReadonlyArray<{ key: "status" | "subscription" | "plan"; label: string; options: ReadonlyArray<readonly [string, string]> }>;

const TZ = "Africa/Kinshasa";
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });

/** Ligne courte et avancement de l'exercice actif (temps écoulé entre début et fin). */
function exerciseProgress(t: TenantRow): { line: string; left: string; percent: number } {
  const a = t.activeAnnee;
  const sub =
    t.subscription === "PAID" ? "payé" : t.subscription === "FREE" ? "offert" : t.subscription === "PENDING" ? "paiement en attente" : "aucun abonnement";
  if (!a) return { line: `Inscrite le ${fmtDate(t.createdAt)}`, left: "Aucun exercice actif", percent: 0 };
  const start = new Date(a.debut).getTime();
  const end = new Date(a.fin).getTime();
  const now = Date.now();
  const percent = end > start ? Math.round(Math.max(0, Math.min(1, (now - start) / (end - start))) * 100) : 0;
  const days = Math.max(0, Math.ceil((end - now) / 86_400_000));
  const year = new Date(a.debut).toLocaleDateString("fr-FR", { year: "numeric", timeZone: TZ });
  return {
    line: `Exercice ${year} · ${sub}`,
    left: days > 0 ? `${days} jour${days > 1 ? "s" : ""} restant${days > 1 ? "s" : ""}` : "Exercice terminé",
    percent,
  };
}

type Modal =
  | { kind: "email"; tenant: TenantRow }
  | { kind: "plan"; tenant: TenantRow }
  | { kind: "status"; tenant: TenantRow; next: "ACTIVE" | "SUSPENDED" }
  | null;

export default function TenantsClient({
  rows: initialRows,
  total,
  page,
  search: initialSearch,
  perPage,
  filters,
  storeCounts,
}: {
  rows: TenantRow[];
  total: number;
  page: number;
  search: string;
  perPage: number;
  filters: { status: string; subscription: string; plan: string };
  storeCounts: Record<string, number>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState(initialSearch);
  const [modal, setModal] = useState<Modal>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [emailInput, setEmailInput] = useState("");
  const [planInput, setPlanInput] = useState<(typeof PLANS)[number]>("STARTER");

  const pages = Math.ceil(total / perPage);
  const filtered = Boolean(filters.status || filters.subscription || filters.plan || initialSearch);

  function navigate(p: number, q: string, f = filters) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (f.status) params.set("status", f.status);
    if (f.subscription) params.set("subscription", f.subscription);
    if (f.plan) params.set("plan", f.plan);
    if (p > 1) params.set("page", String(p));
    router.push(`${pathname}?${params.toString()}`);
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(1, search);
  }

  const planBlocked = (t: TenantRow) => !t.activeAnnee || (t.subscription !== "PAID" && t.subscription !== "FREE");

  function openEmail(t: TenantRow) {
    setEmailInput(t.email);
    setFeedback(null);
    setModal({ kind: "email", tenant: t });
  }

  function openPlan(t: TenantRow) {
    const current = (PLANS as readonly string[]).includes(t.plan) ? t.plan : (PLANS as readonly string[]).includes(t.preferredPlan) ? t.preferredPlan : "STARTER";
    setPlanInput(current as (typeof PLANS)[number]);
    setFeedback(null);
    setModal({ kind: "plan", tenant: t });
  }

  function openStatus(t: TenantRow) {
    setFeedback(null);
    setModal({ kind: "status", tenant: t, next: t.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" });
  }

  function closeModal() {
    if (!isPending) setModal(null);
  }

  function applyUpdate(id: string, patch: Partial<TenantRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function submitEmail() {
    if (!modal || modal.kind !== "email") return;
    const { tenant } = modal;
    startTransition(async () => {
      const res = await adminUpdateTenantEmail(tenant.id, emailInput);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        applyUpdate(tenant.id, { email: emailInput.trim().toLowerCase() });
        setTimeout(() => setModal(null), 1200);
      }
    });
  }

  function submitPlan() {
    if (!modal || modal.kind !== "plan") return;
    const { tenant } = modal;
    if (!tenant.activeAnnee) {
      setFeedback({ ok: false, msg: "Aucun exercice actif trouvé pour ce tenant." });
      return;
    }
    if (tenant.subscription !== "PAID" && tenant.subscription !== "FREE") {
      setFeedback({ ok: false, msg: "Impossible de changer le plan : l'exercice n'est pas payé." });
      return;
    }
    startTransition(async () => {
      const res = await adminUpdateTenantPlan(tenant.id, tenant.activeAnnee!.id, planInput);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        applyUpdate(tenant.id, {
          plan: planInput,
          preferredPlan: planInput,
          activeAnnee: tenant.activeAnnee ? { ...tenant.activeAnnee, plan: planInput } : null,
        });
        setTimeout(() => setModal(null), 1200);
      }
    });
  }

  function submitStatus() {
    if (!modal || modal.kind !== "status") return;
    const { tenant, next } = modal;
    startTransition(async () => {
      const res = await adminUpdateTenantStatus(tenant.id, next);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        applyUpdate(tenant.id, { status: next });
        setTimeout(() => setModal(null), 1200);
      }
    });
  }

  function rowMenu(t: TenantRow) {
    const blocked = planBlocked(t);
    const item = "block w-full rounded-xl px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-200 dark:hover:bg-white/[0.05]";
    return (
      <div className="relative inline-block">
        <button
          onClick={() => setOpenMenuId(openMenuId === t.id ? null : t.id)}
          aria-label={`Actions pour ${t.designation}`}
          className="dropdown-toggle flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
          <HorizontaLDots className="h-5 w-5" />
        </button>
        <Dropdown isOpen={openMenuId === t.id} onClose={() => setOpenMenuId(null)} className="w-56 rounded-2xl p-1.5">
          <Link href={`/platform/tenants/${t.id}`} className={item}>
            Gérer le compte
          </Link>
          <button onClick={() => { setOpenMenuId(null); openEmail(t); }} className={item}>
            Modifier l&apos;email
          </button>
          <button
            onClick={() => { setOpenMenuId(null); openPlan(t); }}
            disabled={blocked}
            title={!t.activeAnnee ? "Aucun exercice actif" : blocked ? "L'exercice n'est pas payé" : undefined}
            className={item}
          >
            Changer le plan
          </button>
          <button
            onClick={() => { setOpenMenuId(null); openStatus(t); }}
            className={cx(
              "block w-full rounded-xl px-3 py-2 text-left text-sm",
              t.status === "ACTIVE" ? "text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10" : "text-success-600 hover:bg-success-50 dark:text-success-400"
            )}
          >
            {t.status === "ACTIVE" ? "Suspendre" : "Réactiver"}
          </button>
        </Dropdown>
      </div>
    );
  }

  function subscriptionPill(t: TenantRow) {
    if (t.subscription === "PAID" || t.subscription === "FREE") {
      return (
        <StatusPill tone={PLAN_TONE[t.plan] ?? "neutral"} dot={false}>
          {t.plan} · {t.subscription === "FREE" ? "offert" : "payé"}
        </StatusPill>
      );
    }
    if (t.subscription === "PENDING") return <StatusPill tone="warning">Paiement en attente</StatusPill>;
    return <StatusPill tone="neutral" dot={false}>Aucun abonnement</StatusPill>;
  }

  const filterSelect =
    "h-11 w-full rounded-full border-0 bg-gray-50 px-4 text-sm text-gray-700 outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand-400 dark:bg-white/[0.05] dark:text-gray-200";

  return (
    <>
      <Panel
        index={5}
        title="Toutes les entreprises"
        subtitle={`${total} résultat${total > 1 ? "s" : ""}${filtered ? " correspondant aux filtres" : ""}`}
        action={
          filtered ? (
            <button
              type="button"
              onClick={() => { setSearch(""); navigate(1, "", { status: "", subscription: "", plan: "" }); }}
              className={cx(pillButton.ghost, "h-9 px-4")}
            >
              Effacer les filtres
            </button>
          ) : undefined
        }
      >
        <form onSubmit={handleSearch} role="search" className="mb-5 grid grid-cols-1 gap-2 md:grid-cols-4">
          <div className="relative md:col-span-1">
            <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
              <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, email ou référence…" aria-label="Rechercher un compte" className={searchInput} />
          </div>
          {FILTERS.map((f) => (
            <select
              key={f.key}
              aria-label={f.label}
              value={filters[f.key]}
              onChange={(e) => navigate(1, search, { ...filters, [f.key]: e.target.value })}
              className={filterSelect}
            >
              {f.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {v ? l : `${f.label} : tous`}
                </option>
              ))}
            </select>
          ))}
        </form>

        {rows.length === 0 ? (
          <Empty icon={<GroupIcon />} title="Aucun compte ne correspond" hint="Essayez un autre nom, une autre référence ou d'autres filtres." />
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((t) => {
              const ex = exerciseProgress(t);
              const stores = storeCounts[t.id] ?? 0;
              return (
                <li key={t.id} className="group relative rounded-[20px] bg-gray-50 p-4 transition hover:-translate-y-0.5 hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={t.designation} seed={t.id} />
                      <div className="min-w-0">
                        <Link
                          href={`/platform/tenants/${t.id}`}
                          className="block truncate text-[15px] text-gray-900 after:absolute after:inset-0 after:rounded-[20px] after:content-[''] group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300"
                        >
                          {t.designation}
                        </Link>
                        <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                          {ex.line} · {stores} boutique{stores > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">{rowMenu(t)}</div>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>{ex.left}</span>
                      <span className="num text-gray-900 dark:text-white">{ex.percent}%</span>
                    </div>
                    <ProgressLine percent={ex.percent} tone={t.status === "ACTIVE" ? "brand" : "neutral"} />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    <StatusPill tone={STATUS[t.status]?.tone ?? "neutral"}>{STATUS[t.status]?.label ?? t.status}</StatusPill>
                    {subscriptionPill(t)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {pages > 1 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500 dark:text-gray-400">
            <span>
              Page {page} / {pages}
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => navigate(page - 1, search)} className={cx(pillButton.ghost, "h-10 disabled:opacity-40")}>
                Précédent
              </button>
              <button disabled={page >= pages} onClick={() => navigate(page + 1, search)} className={cx(pillButton.ghost, "h-10 disabled:opacity-40")}>
                Suivant
              </button>
            </div>
          </div>
        )}
      </Panel>

      {/* Drawer — Modifier l'email */}
      <Drawer isOpen={modal?.kind === "email"} onClose={closeModal} title="Modifier l'email" description={modal?.kind === "email" ? modal.tenant.designation : undefined} loading={isPending}>
        {modal?.kind === "email" && (
          <>
            <input
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              type="email"
              aria-label="Nouvel email"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-brand-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />
            {feedback && <p role="alert" className={`mt-2 text-sm ${feedback.ok ? "text-success-600" : "text-error-500"}`}>{feedback.msg}</p>}
            <div className="mt-5 flex gap-2">
              <button onClick={closeModal} className={cx(pillButton.ghost, "flex-1 justify-center")}>Annuler</button>
              <button onClick={submitEmail} disabled={isPending} className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50">
                {isPending ? "…" : "Mettre à jour"}
              </button>
            </div>
          </>
        )}
      </Drawer>

      {/* Drawer — Changer le plan */}
      <Drawer isOpen={modal?.kind === "plan"} onClose={closeModal} title="Changer le plan" description={modal?.kind === "plan" ? modal.tenant.designation : undefined} loading={isPending}>
        {modal?.kind === "plan" && (
          <>
            <div className="space-y-2">
              {PLANS.map((p) => (
                <label key={p} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition ${planInput === p ? "border-brand-400 bg-brand-50 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-700"}`}>
                  <input type="radio" name="plan" value={p} checked={planInput === p} onChange={() => setPlanInput(p)} className="accent-brand-500" />
                  <span className="text-sm font-medium text-gray-800 dark:text-white">{p}</span>
                </label>
              ))}
            </div>
            {feedback && <p role="alert" className={`mt-3 text-sm ${feedback.ok ? "text-success-600" : "text-error-500"}`}>{feedback.msg}</p>}
            <div className="mt-5 flex gap-2">
              <button onClick={closeModal} className={cx(pillButton.ghost, "flex-1 justify-center")}>Annuler</button>
              <button onClick={submitPlan} disabled={isPending} className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50">
                {isPending ? "…" : "Appliquer"}
              </button>
            </div>
          </>
        )}
      </Drawer>

      {/* Drawer — Suspendre / Réactiver */}
      <Drawer
        isOpen={modal?.kind === "status"}
        onClose={closeModal}
        title={modal?.kind === "status" ? (modal.next === "SUSPENDED" ? "Suspendre le compte" : "Réactiver le compte") : ""}
        loading={isPending}
      >
        {modal?.kind === "status" && (
          <>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {modal.next === "SUSPENDED" ? `${modal.tenant.designation} ne pourra plus se connecter.` : `${modal.tenant.designation} pourra se connecter à nouveau.`}
            </p>
            {feedback && <p className={`mt-3 text-sm ${feedback.ok ? "text-success-600" : "text-error-500"}`}>{feedback.msg}</p>}
            <div className="mt-5 flex gap-2">
              <button onClick={closeModal} className={cx(pillButton.ghost, "flex-1 justify-center")}>Annuler</button>
              <button
                onClick={submitStatus}
                disabled={isPending}
                className={`inline-flex h-11 flex-1 items-center justify-center rounded-full text-sm font-medium text-white transition disabled:opacity-50 ${modal.next === "SUSPENDED" ? "bg-error-500 hover:bg-error-600" : "bg-success-500 hover:bg-success-600"}`}
              >
                {isPending ? "…" : modal.next === "SUSPENDED" ? "Suspendre" : "Réactiver"}
              </button>
            </div>
          </>
        )}
      </Drawer>
    </>
  );
}
