"use client";

import { useState, useTransition, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  adminUpdateTenantEmail,
  adminUpdateTenantPlan,
  adminUpdateTenantStatus,
} from "@/actions/platform.actions";
import type { TenantRow } from "@/lib/platform/data";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import Link from "next/link";

const PLAN_COLOR = { STARTER: "light", BUSINESS: "info", PREMIUM: "warning" } as const;
const STATUS_COLOR = { ACTIVE: "success", SUSPENDED: "error", PENDING: "warning", INACTIVE: "light" } as const;

const STATUS_LABEL: Record<string, string> = { ACTIVE: "Actif", SUSPENDED: "Suspendu", PENDING: "En attente", INACTIVE: "Inactif" };

const FILTERS = [
  { key: "status", label: "Statut du compte", options: [["", "Tous"], ["ACTIVE", "Actif"], ["SUSPENDED", "Suspendu"], ["PENDING", "En attente"], ["INACTIVE", "Inactif"]] },
  { key: "subscription", label: "Abonnement", options: [["", "Tous"], ["PAID", "Payé"], ["FREE", "Offert"], ["PENDING", "En attente de paiement"], ["NONE", "Aucun"]] },
  { key: "plan", label: "Plan", options: [["", "Tous"], ["STARTER", "Starter"], ["BUSINESS", "Business"], ["PREMIUM", "Premium"]] },
] as const satisfies ReadonlyArray<{ key: "status" | "subscription" | "plan"; label: string; options: ReadonlyArray<readonly [string, string]> }>;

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
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Email form state
  const [emailInput, setEmailInput] = useState("");
  // Plan form state
  const [planInput, setPlanInput] = useState<"STARTER" | "BUSINESS" | "PREMIUM">("STARTER");

  const pages = Math.ceil(total / perPage);

  function navigate(p: number, q: string, f = filters) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (f.status) params.set("status", f.status);
    if (f.subscription) params.set("subscription", f.subscription);
    if (f.plan) params.set("plan", f.plan);
    if (p > 1) params.set("page", String(p));
    router.push(`${pathname}?${params.toString()}`);
  }

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    navigate(1, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filters]);

  function openEmail(t: TenantRow) {
    setEmailInput(t.email);
    setFeedback(null);
    setModal({ kind: "email", tenant: t });
  }

  function openPlan(t: TenantRow) {
    const current = t.plan in PLAN_COLOR ? t.plan : t.preferredPlan in PLAN_COLOR ? t.preferredPlan : "STARTER";
    setPlanInput(current as "STARTER" | "BUSINESS" | "PREMIUM");
    setFeedback(null);
    setModal({ kind: "plan", tenant: t });
  }

  function openStatus(t: TenantRow) {
    setFeedback(null);
    setModal({ kind: "status", tenant: t, next: t.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" });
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

  const actionCls = "cursor-pointer rounded-lg border border-gray-200 px-3 py-2.5 text-xs md:px-2.5 md:py-1.5 text-gray-600 transition hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-40 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/5";

  function subscriptionBadge(t: TenantRow) {
    if (t.subscription === "PAID" || t.subscription === "FREE") {
      return (
        <div className="flex items-center gap-1.5">
          <Badge color={PLAN_COLOR[t.plan as keyof typeof PLAN_COLOR] ?? "light"} size="sm">{t.plan}</Badge>
          <span className="text-xs text-gray-500 dark:text-gray-400">{t.subscription === "FREE" ? "Offert" : "Payé"}</span>
        </div>
      );
    }
    if (t.subscription === "PENDING") return <Badge color="warning" size="sm">En attente de paiement</Badge>;
    return <Badge color="light" size="sm">Aucun abonnement</Badge>;
  }

  function rowActions(t: TenantRow) {
    const planBlocked = !t.activeAnnee || (t.subscription !== "PAID" && t.subscription !== "FREE");
    return (
      <>
        <Link href={`/platform/tenants/${t.id}`} className="rounded-lg bg-brand-500 px-3 py-2.5 text-xs md:px-2.5 md:py-1.5 font-medium text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-brand-500">
          Gérer
        </Link>
        <button type="button" onClick={() => openEmail(t)} className={actionCls}>Email</button>
        <button
          type="button"
          onClick={() => openPlan(t)}
          disabled={planBlocked}
          className={actionCls}
          title={!t.activeAnnee ? "Aucun exercice actif" : planBlocked ? "L'exercice n'est pas payé" : undefined}
        >
          Plan
        </button>
        <button
          type="button"
          onClick={() => openStatus(t)}
          className={`cursor-pointer rounded-lg border px-3 py-2.5 text-xs transition md:px-2.5 md:py-1.5 focus-visible:outline-2 focus-visible:outline-brand-500 ${
            t.status === "ACTIVE"
              ? "border-error-200 text-error-600 hover:bg-error-50 dark:border-error-800 dark:text-error-400"
              : "border-success-200 text-success-600 hover:bg-success-50 dark:border-success-800 dark:text-success-400"
          }`}
        >
          {t.status === "ACTIVE" ? "Suspendre" : "Réactiver"}
        </button>
      </>
    );
  }

  return (
    <>
      {/* Recherche et filtres */}
      <form onSubmit={handleSearch} role="search" className="space-y-3">
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, email ou référence"
            aria-label="Rechercher un compte"
            className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-400 focus-visible:ring-2 focus-visible:ring-brand-200 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          />
          <Button type="submit" size="sm" className="!py-2.5">Rechercher</Button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {FILTERS.map((f) => (
            <label key={f.key} className="text-xs text-gray-500 dark:text-gray-400">
              <span className="mb-1 block">{f.label}</span>
              <select
                value={filters[f.key]}
                onChange={(e) => navigate(1, search, { ...filters, [f.key]: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              >
                {f.options.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {(filters.status || filters.subscription || filters.plan || initialSearch) && (
          <button type="button" onClick={() => { setSearch(""); navigate(1, "", { status: "", subscription: "", plan: "" }); }} className="text-sm text-brand-600 hover:underline dark:text-brand-400">
            Effacer les filtres
          </button>
        )}
      </form>

      {rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-white/[0.03] dark:text-gray-400">
          Aucun compte ne correspond à cette recherche.
        </div>
      )}

      {/* Cartes (mobile) */}
      <ul className="space-y-3 md:hidden">
        {rows.map((t) => (
          <li key={t.id} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/platform/tenants/${t.id}`} className="block truncate text-sm font-semibold text-gray-800 hover:underline dark:text-white/90">{t.designation}</Link>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{t.email}</p>
                <p className="text-xs text-gray-400">{t.nRef} · {storeCounts[t.id] ?? 0} boutique{(storeCounts[t.id] ?? 0) > 1 ? "s" : ""}</p>
              </div>
              <Badge color={STATUS_COLOR[t.status as keyof typeof STATUS_COLOR] ?? "light"} size="sm">{STATUS_LABEL[t.status] ?? t.status}</Badge>
            </div>
            <div className="mt-3">{subscriptionBadge(t)}</div>
            <div className="mt-3 flex flex-wrap gap-2">{rowActions(t)}</div>
          </li>
        ))}
      </ul>

      {/* Tableau (ordinateur) */}
      {rows.length > 0 && (
        <div className="hidden overflow-hidden rounded-2xl border border-gray-200 bg-white md:block dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                <TableRow>
                  {["Entreprise", "Contact", "Boutiques", "Abonnement", "Statut", "Actions"].map((h) => (
                    <TableCell key={h} isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500">{h}</TableCell>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {rows.map((t) => (
                  <TableRow key={t.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                    <TableCell className="px-4 py-3">
                      <Link href={`/platform/tenants/${t.id}`} className="text-sm font-medium text-gray-800 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-white/90">{t.designation}</Link>
                      <div className="text-xs text-gray-400">{t.nRef} · {t.matricule}</div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      <div>{t.email}</div>
                      <div className="text-xs text-gray-400">{t.telephone}</div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{storeCounts[t.id] ?? 0}</TableCell>
                    <TableCell className="px-4 py-3">{subscriptionBadge(t)}</TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge color={STATUS_COLOR[t.status as keyof typeof STATUS_COLOR] ?? "light"} size="sm">{STATUS_LABEL[t.status] ?? t.status}</Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">{rowActions(t)}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>Page {page} / {pages} · {total} résultats</span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => navigate(page - 1, search)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700"
            >
              Précédent
            </button>
            <button
              disabled={page >= pages}
              onClick={() => navigate(page + 1, search)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700"
            >
              Suivant
            </button>
          </div>
        </div>
      )}

      {/* Modales */}
      {modal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">

            {/* Modale Email */}
            {modal.kind === "email" && (
              <>
                <h3 className="mb-1 text-base font-bold text-gray-800 dark:text-white">Modifier l&apos;email</h3>
                <p className="mb-4 text-sm text-gray-500">{modal.tenant.designation}</p>
                <input
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  type="email"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-brand-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
                {feedback && (
                  <p role="alert" className={`mt-2 text-sm ${feedback.ok ? "text-success-600" : "text-error-500"}`}>{feedback.msg}</p>
                )}
                <div className="mt-4 flex gap-2">
                  <button onClick={() => setModal(null)} className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm text-gray-600 dark:border-gray-700">Annuler</button>
                  <button onClick={submitEmail} disabled={isPending} className="flex-1 rounded-xl bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
                    {isPending ? "…" : "Mettre à jour"}
                  </button>
                </div>
              </>
            )}

            {/* Modale Plan */}
            {modal.kind === "plan" && (
              <>
                <h3 className="mb-1 text-base font-bold text-gray-800 dark:text-white">Changer le plan</h3>
                <p className="mb-4 text-sm text-gray-500">{modal.tenant.designation}</p>
                <div className="space-y-2">
                  {(["STARTER", "BUSINESS", "PREMIUM"] as const).map((p) => (
                    <label key={p} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${planInput === p ? "border-brand-400 bg-brand-50 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-700"}`}>
                      <input type="radio" name="plan" value={p} checked={planInput === p} onChange={() => setPlanInput(p)} className="accent-brand-500" />
                      <span className="text-sm font-medium text-gray-800 dark:text-white">{p}</span>
                    </label>
                  ))}
                </div>
                {!modal.tenant.activeAnnee && (
                  <p className="mt-2 text-xs text-warning-600">Aucun exercice actif — le plan sera stocké mais sans exercice associé.</p>
                )}
                {feedback && (
                  <p role="alert" className={`mt-2 text-sm ${feedback.ok ? "text-success-600" : "text-error-500"}`}>{feedback.msg}</p>
                )}
                <div className="mt-4 flex gap-2">
                  <button onClick={() => setModal(null)} className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm text-gray-600 dark:border-gray-700">Annuler</button>
                  <button onClick={submitPlan} disabled={isPending} className="flex-1 rounded-xl bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
                    {isPending ? "…" : "Appliquer"}
                  </button>
                </div>
              </>
            )}

            {/* Modale Statut */}
            {modal.kind === "status" && (
              <>
                <h3 className="mb-1 text-base font-bold text-gray-800 dark:text-white">
                  {modal.next === "SUSPENDED" ? "Suspendre le compte" : "Réactiver le compte"}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {modal.next === "SUSPENDED"
                    ? `${modal.tenant.designation} ne pourra plus se connecter.`
                    : `${modal.tenant.designation} pourra se connecter à nouveau.`}
                </p>
                {feedback && (
                  <p className={`mt-3 text-sm ${feedback.ok ? "text-success-600" : "text-error-500"}`}>{feedback.msg}</p>
                )}
                <div className="mt-4 flex gap-2">
                  <button onClick={() => setModal(null)} className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm text-gray-600 dark:border-gray-700">Annuler</button>
                  <button
                    onClick={submitStatus}
                    disabled={isPending}
                    className={`flex-1 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-50 transition ${modal.next === "SUSPENDED" ? "bg-error-500 hover:bg-error-600" : "bg-success-500 hover:bg-success-600"}`}
                  >
                    {isPending ? "…" : modal.next === "SUSPENDED" ? "Suspendre" : "Réactiver"}
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      )}
    </>
  );
}
