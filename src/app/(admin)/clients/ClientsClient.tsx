"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import Money from "@/components/common/Money";
import { Avatar, Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, list, pillButton, searchInput } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { CalenderIcon, DollarLineIcon, EnvelopeIcon, GroupIcon, LockIcon, PlusIcon, ShootingStarIcon, UserIcon } from "@/icons";
import type { ClientsInsights, CustomerRanking, RankedCustomer } from "@/lib/tenant/clients-insights";
import { Pager, SearchIcon, fmtDate, plural } from "./list-controls";

interface ClientMetrics {
  customers: number;
  buyingCustomers: number;
  inactiveCustomers: number;
  orders: number;
  revenue: Array<{ currency: string; amount: number }>;
}

export default function ClientsClient({ metrics, insights, ranking, recoCount }: { metrics: ClientMetrics; insights: ClientsInsights; ranking: CustomerRanking; recoCount: number }) {
  const router = useRouter();
  const urlParams = useSearchParams();
  const [customerQuery, setCustomerQuery] = useState(ranking.search);
  const [customer, setCustomer] = useState<RankedCustomer | null>(null);
  const [pendingNav, startTransition] = useTransition();

  /* Filtres dans l'adresse : le serveur recharge classement et promotions (AGENTS.md § 4). */
  const setParams = (changes: Record<string, string>) => {
    const params = new URLSearchParams(urlParams.toString());
    Object.entries(changes).forEach(([k, v]) => (!v || ((k === "page" || k === "cpage") && v === "1") ? params.delete(k) : params.set(k, v)));
    startTransition(() => router.push(`/clients${params.size ? `?${params.toString()}` : ""}`, { scroll: false }));
  };
  const navigateRanking = (changes: { cpage?: number; csearch?: string; rank?: string }) =>
    setParams({
      cpage: String(changes.cpage ?? 1),
      ...(changes.csearch !== undefined ? { csearch: changes.csearch } : {}),
      ...(changes.rank !== undefined ? { rank: changes.rank } : {}),
    });

  const activeRate = metrics.customers > 0 ? Math.round((metrics.buyingCustomers / metrics.customers) * 100) : 0;
  const customersBars = insights.newCustomers.some((v) => v > 0) ? insights.newCustomers.slice(-6) : undefined;
  const chartHasData = insights.newCustomers.some((v) => v > 0);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Clients" }]}
        title="Clients"
        subtitle="Vos clients classés du meilleur au moins bon, selon ce qu'ils achètent réellement."
        actions={
          <>
            <Link href="/clients/promotions" className={pillButton.ghost}>
              Promotions
            </Link>
            <Link href="/clients/promotions?nouvelle=1" className={pillButton.primary}>
              <span className={pillButton.primaryIcon}>
                <PlusIcon aria-hidden="true" />
              </span>
              Lancer une promotion
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<GroupIcon />}
          label="Clients enregistrés"
          value={metrics.customers.toLocaleString("fr-FR")}
          hint={insights.newThisMonth > 0 ? `+${insights.newThisMonth} ce mois-ci` : `dont ${metrics.buyingCustomers.toLocaleString("fr-FR")} acheteurs`}
          bars={customersBars}
        />
        <StatCard
          index={2}
          icon={<UserIcon />}
          iconColor="warning"
          label="Clients à relancer"
          value={metrics.inactiveCustomers.toLocaleString("fr-FR")}
          hint={metrics.inactiveCustomers > 0 ? "Encore aucun achat" : "Tous ont déjà acheté"}
        />
        <StatCard
          index={3}
          icon={<DollarLineIcon />}
          iconColor="success"
          label="Ventes cumulées"
          value={<MoneyFigure lines={metrics.revenue} emptyLabel="Aucune vente" />}
          hint={`Sur ${metrics.orders.toLocaleString("fr-FR")} ${plural(metrics.orders, "commande", "commandes")}`}
        />
        <StatCard
          index={4}
          icon={<ShootingStarIcon />}
          label="Meilleur client"
          value={ranking.best ? <Money amount={ranking.best.revenue} currency={ranking.currency} /> : "—"}
          hint={ranking.best ? `${ranking.best.name} · ${ranking.best.orders} ${plural(ranking.best.orders, "commande", "commandes")}` : `Aucune vente en ${ranking.currency}`}
        />
      </div>

      {recoCount > 0 && (
        <Link href="/clients/promotions#recommandations" className="platform-rise flex items-center justify-between gap-3 rounded-[20px] bg-brand-25 px-5 py-4 text-sm text-gray-700 hover:bg-brand-50 dark:bg-white/[0.04] dark:text-gray-200">
          <span>
            {recoCount} {plural(recoCount, "promotion recommandée", "promotions recommandées")} pour vos clients, d&apos;après leurs achats.
          </span>
          <span className="text-brand-600 dark:text-brand-300">Voir</span>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8">
          {chartHasData ? (
            <BarSeriesChart
              categories={insights.months}
              series={[{ id: "clients", label: "Nouveaux clients", data: insights.newCustomers }]}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Nouveaux clients par mois</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">12 derniers mois · mois en cours en bleu</p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Nouveaux clients par mois</h2>
              <Empty icon={<GroupIcon />} title="Aucun nouveau client sur 12 mois" hint="Vos vendeurs créent les clients au moment de la vente : ils apparaîtront ici mois par mois." />
            </>
          )}
        </Panel>

        <Panel index={6} className="lg:col-span-4" title="Clients acheteurs" subtitle="Part des clients qui ont déjà acheté.">
          {metrics.customers === 0 ? (
            <Empty icon={<UserIcon />} title="Aucun client enregistré" hint="Le taux s'affiche dès que vos vendeurs enregistrent des clients." />
          ) : (
            <>
              <div className="-mt-2 flex justify-center">
                <RadialStat percent={activeRate} label="ont déjà acheté" gauge size={240} />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <dt className="text-xs text-gray-500 dark:text-gray-400">Acheteurs</dt>
                  <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{metrics.buyingCustomers.toLocaleString("fr-FR")}</dd>
                </div>
                <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <dt className="text-xs text-gray-500 dark:text-gray-400">Sans achat</dt>
                  <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{metrics.inactiveCustomers.toLocaleString("fr-FR")}</dd>
                </div>
              </dl>
            </>
          )}
        </Panel>
      </div>

      {/* Classement de tous les clients, du meilleur au moins bon (une devise à la fois) */}
      <Panel
        index={7}
        title="Classement des clients"
        subtitle={`Du meilleur au moins bon, par chiffre d'affaires en ${ranking.currency} (ventes confirmées, payées ou livrées).`}
        action={
          ranking.currencies.length > 1 ? (
            <Segmented value={ranking.currency} options={ranking.currencies.map((c) => ({ value: c, label: c }))} onChange={(c) => navigateRanking({ rank: c })} />
          ) : undefined
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateRanking({ csearch: customerQuery.trim() });
          }}
          role="search"
          className="relative mb-5 max-w-md"
        >
          <label htmlFor="clients-recherche" className="sr-only">
            Rechercher un client
          </label>
          <SearchIcon />
          <input id="clients-recherche" value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} placeholder="Nom, téléphone ou matricule" className={searchInput} />
        </form>

        {ranking.items.length === 0 ? (
          <Empty
            icon={<GroupIcon />}
            title={ranking.search ? "Aucun client ne correspond" : "Aucun client enregistré"}
            hint={ranking.search ? "Essayez un autre nom, téléphone ou matricule." : "Vos vendeurs créent les clients au moment de la vente : le classement apparaîtra ici."}
            action={
              ranking.search ? (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerQuery("");
                    navigateRanking({ csearch: "" });
                  }}
                  className="text-sm text-brand-600 hover:underline dark:text-brand-300"
                >
                  Effacer la recherche
                </button>
              ) : undefined
            }
          />
        ) : (
          <ol className={cx(list.grid, pendingNav && "opacity-60")}>
            {ranking.items.map((c) => (
              <li key={c.id} className={cx(list.card, "hover:z-20 focus-within:z-20")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative shrink-0">
                      <Avatar name={c.name} seed={c.id} />
                      <span className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-800 px-1 text-[10px] tabular-nums text-white ring-2 ring-gray-50 dark:ring-gray-900">{c.rank}</span>
                    </span>
                    <div className="min-w-0">
                      <button type="button" onClick={() => setCustomer(c)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                        {c.name}
                      </button>
                      <p className={list.sub}>
                        {c.orders} {plural(c.orders, "commande", "commandes")} · {c.products} {plural(c.products, "article", "articles")}
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 -mr-1 -mt-1">
                    <ActionMenu
                      label={`Actions pour ${c.name}`}
                      items={[
                        { label: "Voir la fiche", onClick: () => setCustomer(c) },
                        { label: "Appeler", href: `tel:${c.phone}`, hidden: !c.phone },
                        { label: "Écrire un e-mail", href: `mailto:${c.email}`, hidden: !c.email },
                      ]}
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <p className={list.amount}>
                    <Money amount={c.revenue} currency={ranking.currency} />
                  </p>
                  {c.promotions > 0 ? <StatusPill tone="brand">{c.promotions} {plural(c.promotions, "promotion", "promotions")}</StatusPill> : null}
                </div>
                <div className="mt-3">
                  <ProgressLine percent={ranking.topRevenue > 0 ? (c.revenue / ranking.topRevenue) * 100 : 0} />
                </div>
                <p className={cx(list.meta, "mt-2")}>{c.lastOrder ? `Dernière commande le ${fmtDate(c.lastOrder)}` : `Aucun achat en ${ranking.currency}`}</p>
              </li>
            ))}
          </ol>
        )}
        <Pager page={ranking.page} totalPages={ranking.totalPages} disabled={pendingNav} onPage={(p) => navigateRanking({ cpage: p })} />
      </Panel>

      {/* Fiche client (au clic sur une carte du classement) */}
      <Drawer isOpen={customer !== null} onClose={() => setCustomer(null)} title={customer?.name ?? "Client"} description={customer ? `Rang ${customer.rank} sur ${ranking.total} en ${ranking.currency}` : undefined}>
        {customer && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={customer.name} seed={customer.id} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-lg text-gray-900 dark:text-white">{customer.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Client depuis le {fmtDate(customer.createdAt)}</p>
              </div>
            </div>
            <div className="rounded-[20px] bg-brand-25 p-4 dark:bg-white/[0.04]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Chiffre d&apos;affaires en {ranking.currency}</p>
              <p className="num mt-1 text-[34px] font-light leading-none text-gray-900 dark:text-white">
                <Money amount={customer.revenue} currency={ranking.currency} />
              </p>
              <div className="mt-3">
                <ProgressLine percent={ranking.topRevenue > 0 ? (customer.revenue / ranking.topRevenue) * 100 : 0} />
              </div>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Par rapport au meilleur client en {ranking.currency}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Commandes</dt>
                <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{customer.orders}</dd>
              </div>
              <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Articles achetés</dt>
                <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{customer.products}</dd>
              </div>
            </dl>
            <ul className="grid grid-cols-1 gap-2">
              {[
                { icon: <UserIcon />, label: "Téléphone", value: customer.phone || "—" },
                { icon: <EnvelopeIcon />, label: "Email", value: customer.email || "—" },
                { icon: <LockIcon />, label: "Matricule", value: customer.matricule || "—", mono: true },
                { icon: <CalenderIcon />, label: "Dernière commande", value: customer.lastOrder ? fmtDate(customer.lastOrder) : `Aucun achat en ${ranking.currency}` },
                { icon: <ShootingStarIcon />, label: "Promotions reçues", value: String(customer.promotions) },
              ].map((r) => (
                <li key={r.label} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300 [&_svg]:h-4 [&_svg]:w-4">{r.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{r.label}</p>
                    <p className={cx("truncate text-sm text-gray-900 dark:text-white", r.mono && "font-mono text-[13px]")}>{r.value}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Drawer>

    </div>
  );
}
