"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import type { PlatformAnneeRow } from "@/lib/platform/tenant-detail";
import PaymentActions, { ProviderBadge } from "./PaymentActions";

const FILTERS = [
  { value: "", label: "Tous" },
  { value: "PENDING", label: "En attente" },
  { value: "FAILED", label: "Échoués" },
  { value: "PAID", label: "Payés" },
];

export default function PaiementsClient({
  rows, total, counts, page, perPage, status, search: initialSearch,
}: {
  rows: PlatformAnneeRow[]; total: number; counts: Record<string, number>; page: number; perPage: number; status: string; search: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const pages = Math.max(1, Math.ceil(total / perPage));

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
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par statut">
          {FILTERS.map((f) => {
            const active = status === f.value;
            const count = f.value ? counts[f.value] ?? 0 : Object.values(counts).reduce((a, b) => a + b, 0);
            return (
              <button
                key={f.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => go({ status: f.value, page: 1 })}
                className={`rounded-full border px-3.5 py-1.5 text-sm transition focus:outline-hidden focus:ring-2 focus:ring-brand-500 ${active ? "border-brand-500 bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400" : "border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/[0.03]"}`}
              >
                {f.label} <span className="ml-1 text-xs text-gray-400">{count}</span>
              </button>
            );
          })}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); go({ q: search, page: 1 }); }} className="flex gap-2" role="search">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Rechercher une entreprise ou un numéro de commande"
            placeholder="Entreprise ou n° de commande"
            className="h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-transparent px-4 text-sm shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 lg:w-72"
          />
          <button type="submit" className="h-11 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600 focus:outline-hidden focus:ring-2 focus:ring-brand-500 focus:ring-offset-1">
            Rechercher
          </button>
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                {["Entreprise", "Exercice", "Montant", "État", "Commande FlexPay", "Date", "Actions"].map((h) => (
                  <TableCell key={h} isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500">{h}</TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {rows.length === 0 && (
                <TableRow>
                  <TableCell className="px-4 py-12 text-center text-sm text-gray-500">
                    Aucun paiement ne correspond à ces critères.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.id} className="align-top hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                  <TableCell className="px-4 py-3">
                    <Link href={`/platform/tenants/${r.tenantId}`} className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">{r.tenantName}</Link>
                    <div className="text-xs text-gray-400">{r.tenantRef}</div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                    {r.label}
                    <div className="mt-0.5"><Badge color="light" size="sm">{r.plan}</Badge></div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                    {r.amount.toLocaleString("fr-FR")} {r.currency}
                    {r.discount && <div className="text-xs text-gray-400">Réduction {r.discount}</div>}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <ProviderBadge status={r.providerStatus} manual={!!r.manual} />
                    {r.message && <div className="mt-1 max-w-[220px] text-xs text-gray-400">{r.message}</div>}
                  </TableCell>
                  <TableCell className="px-4 py-3 font-mono text-xs text-gray-500">{r.orderNumber ?? "-"}</TableCell>
                  <TableCell className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                    {new Date(r.paidAt ?? r.createdAt).toLocaleDateString("fr-FR")}
                  </TableCell>
                  <TableCell className="px-4 py-3"><PaymentActions tenantId={r.tenantId} annee={r} tenantName={r.tenantName} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm text-gray-500">
          <span>Page {page} sur {pages} · {total} résultats</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => go({ page: page - 1 })} className="rounded-lg border border-gray-200 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700">Précédent</button>
            <button disabled={page >= pages} onClick={() => go({ page: page + 1 })} className="rounded-lg border border-gray-200 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700">Suivant</button>
          </div>
        </nav>
      )}
    </>
  );
}
