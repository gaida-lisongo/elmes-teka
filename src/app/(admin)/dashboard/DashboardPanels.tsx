"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import Money from "@/components/common/Money";
import MoneyFigure from "@/components/console/MoneyFigure";
import { Avatar, Empty, Panel, ProgressLine, StatusPill, cx, list, searchInput } from "@/components/console/ui";
import { useCurrency } from "@/context/CurrencyContext";
import { AngleLeftIcon, AngleRightIcon, BoxIcon, FolderIcon, GroupIcon } from "@/icons";
import type { DashboardData, ExerciseOption, StoreMetric, TopClientItem } from "@/lib/dashboard/types";
import { isCurrency, matchesPreference } from "@/lib/utils/money";
import { exerciseLabel } from "./labels";

/* Navigation par paramètres d'adresse : le serveur recharge les agrégats (AGENTS.md § 4). */
function useQueryNav() {
  const router = useRouter();
  const query = useSearchParams();
  const [pending, startTransition] = useTransition();
  const navigate = (changes: Record<string, string>) => {
    const params = new URLSearchParams(query.toString());
    Object.entries(changes).forEach(([k, v]) => (v ? params.set(k, v) : params.delete(k)));
    startTransition(() => router.push(`/dashboard?${params.toString()}`, { scroll: false }));
  };
  return { navigate, pending };
}

const selectCls =
  "h-11 appearance-none rounded-full bg-white pl-4 pr-9 text-sm text-gray-700 ring-1 ring-gray-200/70 transition hover:bg-gray-50 focus:outline-none focus:ring-brand-400 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10";

function SelectChevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Exercice du bilan : pilote les cartes chiffrées et l'histogramme mensuel. */
export function ExerciseSelect({ exercises, selected }: { exercises: ExerciseOption[]; selected: string | null }) {
  const { navigate, pending } = useQueryNav();
  // Un seul exercice : il est déjà rappelé dans la barre haute.
  if (exercises.length < 2) return null;
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Exercice affiché</span>
      <select
        value={selected ?? ""}
        disabled={pending}
        onChange={(e) => navigate({ targetAnnee: e.target.value, chartAnnee: e.target.value })}
        className={selectCls}
      >
        {exercises.map((y) => (
          <option key={y.id} value={y.id}>
            {exerciseLabel(y.label)}
          </option>
        ))}
      </select>
      <SelectChevron />
    </label>
  );
}

/* ── Boutiques aujourd'hui (tenant) ───────────────────────────────────────── */

export function StoresPanel({ stores, index }: { stores: StoreMetric[]; index: number }) {
  return (
    <Panel title="Boutiques aujourd'hui" subtitle="Ventes et vendeurs actifs de chaque point de vente." index={index}>
      {stores.length === 0 ? (
        <Empty icon={<FolderIcon />} title="Aucune boutique active" hint="Créez un point de vente pour que vos vendeurs puissent enregistrer les ventes." action={<Link href="/stores" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Gérer les points de vente</Link>} />
      ) : (
        <ul className={list.grid}>
          {stores.map((s) => (
            <li key={s.storeId} className={list.card}>
              <div className="flex items-center gap-3">
                <Avatar name={s.designation} seed={s.storeId} />
                <div className="min-w-0 flex-1">
                  <Link href="/stores" className={cx(list.title, list.stretched, "block")}>
                    {s.designation}
                  </Link>
                  <p className={list.sub}>
                    {s.todayOrderCount} vente{s.todayOrderCount > 1 ? "s" : ""} aujourd&apos;hui
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div className={list.amount}>
                  <MoneyFigure lines={s.todayRevenue} emptyLabel="Aucune vente" secondaryClassName="text-sm" />
                </div>
                {s.activeSalersToday > 0 ? (
                  <StatusPill tone="success">
                    {s.activeSalersToday} vendeur{s.activeSalersToday > 1 ? "s" : ""} actif{s.activeSalersToday > 1 ? "s" : ""}
                  </StatusPill>
                ) : (
                  <StatusPill tone="neutral">Aucun vendeur actif</StatusPill>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ── Meilleurs clients ───────────────────────────────────────────────────── */

export function TopClientsPanel({ clients, index, className }: { clients: TopClientItem[]; index: number; className?: string }) {
  const { preference } = useCurrency();
  const shown = clients.filter((c) => matchesPreference(c.currency, preference));
  return (
    <Panel title="Meilleurs clients" subtitle="Les 5 qui ont le plus acheté sur l'exercice actif." index={index} className={className} action={<Link href="/clients" className="rounded-full px-3 py-1.5 text-sm text-brand-600 transition hover:bg-brand-25 dark:text-brand-300 dark:hover:bg-white/[0.06]">Tous</Link>}>
      {shown.length === 0 ? (
        <Empty icon={<GroupIcon />} title="Pas encore de client fidèle" hint="Associez un client à vos ventes pour voir ici ceux qui achètent le plus." />
      ) : (
        <ol className="flex flex-col gap-2">
          {shown.map((c, i) => (
            <li key={`${c.clientId}-${c.currency}`} className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
              <span className="w-4 shrink-0 text-center text-xs tabular-nums text-gray-400">{i + 1}</span>
              <Avatar name={c.name} seed={c.clientId} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-gray-900 dark:text-white">{c.name}</p>
                <p className={list.meta}>
                  {c.orderCount} commande{c.orderCount > 1 ? "s" : ""}
                </p>
              </div>
              <p className="num shrink-0 text-sm text-gray-900 dark:text-white">
                {isCurrency(c.currency) ? <Money amount={c.totalRevenue} currency={c.currency} /> : c.totalRevenue}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/* ── Articles les plus vendus : cartes compactes, recherche, période, pages ── */

export function TopProductsPanel({
  ranking,
  exercises,
  selected,
  scope,
  index,
  className,
}: {
  ranking: DashboardData["ranking"];
  exercises: ExerciseOption[];
  selected: string | null;
  scope: "TENANT" | "SALER";
  index: number;
  className?: string;
}) {
  const { navigate, pending } = useQueryNav();
  const [search, setSearch] = useState(ranking.search);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate({ productSearch: search, productsPage: "1" });
  };
  // Barre relative au meilleur article de la même devise (jamais de comparaison croisée).
  const maxBy = new Map<string, number>();
  ranking.items.forEach((p) => maxBy.set(p.currency, Math.max(maxBy.get(p.currency) ?? 0, p.revenue)));

  return (
    <Panel
      title="Articles qui rapportent le plus"
      subtitle={scope === "TENANT" ? "Toutes boutiques, classés par chiffre d'affaires." : "Ma boutique, classés par chiffre d'affaires."}
      index={index}
      className={className}
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <form onSubmit={submit} className="relative flex-1" role="search">
          <label htmlFor="classement-recherche" className="sr-only">
            Rechercher un article
          </label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
            <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
            <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input id="classement-recherche" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Article ou code" className={searchInput} />
        </form>
        <label className="relative inline-flex">
          <span className="sr-only">Période du classement</span>
          <select value={selected ?? "all"} onChange={(e) => navigate({ rankingAnnee: e.target.value, productsPage: "1" })} className={cx(selectCls, "w-full sm:w-auto")}>
            <option value="all">Toutes les périodes</option>
            {exercises.map((y) => (
              <option key={y.id} value={y.id}>
                {exerciseLabel(y.label)}
              </option>
            ))}
          </select>
          <SelectChevron />
        </label>
      </div>

      {ranking.items.length === 0 ? (
        <Empty
          icon={<BoxIcon />}
          title={ranking.search ? "Aucun article ne correspond" : "Aucun article vendu sur cette période"}
          hint={ranking.search ? "Essayez un autre nom ou un autre code." : "Les articles apparaîtront ici dès les premières ventes."}
          action={
            ranking.search ? (
              <button type="button" onClick={() => { setSearch(""); navigate({ productSearch: "", productsPage: "1" }); }} className="text-sm text-brand-600 hover:underline dark:text-brand-300">
                Effacer la recherche
              </button>
            ) : (
              <Link href="/products" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Voir le catalogue</Link>
            )
          }
        />
      ) : (
        <ul className={cx("grid grid-cols-1 gap-3 md:grid-cols-2", pending && "opacity-60")}>
          {ranking.items.map((p) => (
            <li key={`${p.productId}-${p.currency}`} className={list.card}>
              <div className="flex items-center gap-3">
                <span className="relative shrink-0">
                  {p.photo ? (
                    <Image width={40} height={40} src={p.photo} alt="" className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <Avatar name={p.designation} seed={p.productId} />
                  )}
                  <span className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-800 px-1 text-[10px] tabular-nums text-white ring-2 ring-gray-50 dark:ring-gray-900">{p.rank}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className={list.title}>{p.designation}</p>
                  <p className={list.sub}>{[p.code, p.category].filter(Boolean).join(" · ") || "Sans code"}</p>
                </div>
                <p className="num shrink-0 text-[17px] font-light text-gray-900 dark:text-white">
                  {isCurrency(p.currency) ? <Money amount={p.revenue} currency={p.currency} /> : p.revenue}
                </p>
              </div>
              <div className="mt-3">
                <ProgressLine percent={((p.revenue || 0) / (maxBy.get(p.currency) || 1)) * 100} />
              </div>
              <p className={cx(list.meta, "mt-2")}>
                {p.quantitySold.toLocaleString("fr-FR")} vendu{p.quantitySold > 1 ? "s" : ""} · {p.orderCount.toLocaleString("fr-FR")} commande{p.orderCount > 1 ? "s" : ""}
              </p>
            </li>
          ))}
        </ul>
      )}

      {ranking.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Page {ranking.page} sur {ranking.totalPages} · <span className="tabular-nums">{ranking.totalItems}</span> article{ranking.totalItems > 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={ranking.page <= 1 || pending} onClick={() => navigate({ productsPage: String(ranking.page - 1) })} aria-label="Page précédente" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
              <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
            </button>
            <button type="button" disabled={ranking.page >= ranking.totalPages || pending} onClick={() => navigate({ productsPage: String(ranking.page + 1) })} aria-label="Page suivante" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
              <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </Panel>
  );
}
