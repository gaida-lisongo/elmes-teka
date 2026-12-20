"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PlatformAnneeRow } from "@/lib/platform/tenant-detail";
import { Avatar, Empty, Panel, Segmented, cx, list, pillButton, searchInput } from "@/components/platform/ui";
import { DollarLineIcon } from "@/icons";
import PaymentActions, { ProviderBadge } from "./PaymentActions";

const FILTERS = [
  { value: "ALL", label: "Tous" },
  { value: "PENDING", label: "En attente" },
  { value: "FAILED", label: "Échoués" },
  { value: "PAID", label: "Payés" },
];

const TZ = "Africa/Kinshasa";

/**
 * Paiements des exercices en cartes compactes (même motif que « Derniers paiements » du tableau de bord) :
 * entreprise, exercice, montant, état, date ; actions dans le menu « ··· » ; la carte ouvre la fiche du compte.
 */
export default function PaiementsClient({
  rows, total, counts, page, perPage, status, search: initialSearch,
}: {
  rows: PlatformAnneeRow[]; total: number; counts: Record<string, number>; page: number; perPage: number; status: string; search: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  function go(next: { status?: string; q?: string; page?: number }) {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    const q = next.q ?? search;
    if (s) params.set("status", s);
    if (q.trim()) params.set("q", q.trim());
    if ((next.page ?? 1) > 1) params.set("page", String(next.page));
    const qs = params.toString();
    router.push(qs ? `/platform/paiements?${qs}` : "/platform/paiements");
  }

  return (
    <Panel
      index={5}
      title="Tous les paiements"
      subtitle={`${total} résultat${total > 1 ? "s" : ""} · ouvrez une carte pour voir le compte`}
      action={
        <span className="hidden md:block">
          <Segmented
            value={status || "ALL"}
            onChange={(v) => go({ status: v === "ALL" ? "" : v, page: 1 })}
            options={FILTERS.map((f) => ({ value: f.value, label: f.label, count: f.value === "ALL" ? all : counts[f.value] ?? 0 }))}
          />
        </span>
      }
    >
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:hidden">
          <Segmented
            value={status || "ALL"}
            onChange={(v) => go({ status: v === "ALL" ? "" : v, page: 1 })}
            options={FILTERS.map((f) => ({ value: f.value, label: f.label, count: f.value === "ALL" ? all : counts[f.value] ?? 0 }))}
          />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); go({ q: search, page: 1 }); }} className="relative w-full md:max-w-sm" role="search">
          <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher une entreprise ou un numéro de commande" placeholder="Entreprise ou n° de commande…" className={searchInput} />
        </form>
      </div>

      {rows.length === 0 ? (
        <Empty icon={<DollarLineIcon />} title="Aucun paiement ne correspond" hint="Changez de filtre ou de recherche." />
      ) : (
        <ul className={list.grid}>
          {rows.map((r) => (
            <li key={r.id} className={list.card}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={r.tenantName} seed={r.tenantId} />
                  <div className="min-w-0">
                    <Link href={`/platform/tenants/${r.tenantId}`} className={cx("block", list.title, list.stretched)}>
                      {r.tenantName}
                    </Link>
                    <p className={list.sub}>
                      Exercice {r.label}
                      {r.plan ? ` · ${r.plan}` : ""}
                    </p>
                  </div>
                </div>
                <div className="relative z-10 -mr-1 -mt-1">
                  <PaymentActions tenantId={r.tenantId} annee={r} tenantName={r.tenantName} />
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className={list.amount}>
                    {r.amount.toLocaleString("fr-FR")} <span className="text-xs text-gray-500">{r.currency}</span>
                  </p>
                  {r.discount && <p className={cx(list.meta, "mt-1.5")}>Réduction {r.discount}</p>}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <ProviderBadge status={r.providerStatus} manual={!!r.manual} />
                  <span className={list.meta}>{new Date(r.paidAt ?? r.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: TZ })}</span>
                </div>
              </div>
              {r.message && r.providerStatus !== "PAID" && <p className={cx(list.meta, "mt-3 line-clamp-2")}>{r.message}</p>}
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500 dark:text-gray-400">
          <span>
            Page {page} sur {pages}
          </span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => go({ page: page - 1 })} className={cx(pillButton.ghost, "h-10 disabled:opacity-40")}>Précédent</button>
            <button disabled={page >= pages} onClick={() => go({ page: page + 1 })} className={cx(pillButton.ghost, "h-10 disabled:opacity-40")}>Suivant</button>
          </div>
        </nav>
      )}
    </Panel>
  );
}
