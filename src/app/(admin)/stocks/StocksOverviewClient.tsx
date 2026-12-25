"use client";

import { exerciceDays } from "@/lib/business/exercice";
import Link from "next/link";
import { useMemo } from "react";
import BarSeriesChart, { type BarSeries } from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import { useCurrency } from "@/context/CurrencyContext";
import { AlertIcon, BoxCubeIcon, CalenderIcon, DollarLineIcon, FolderIcon, ListIcon } from "@/icons";
import { CURRENCIES, matchesPreference } from "@/lib/utils/money";
import { exerciseTitle, stockLevel, type ExerciseInfo, type StockLine } from "@/lib/stocks/types";
import { StockLinesPanel, hasPriceIn, lineValue, plural, shortLabel } from "./stock-ui";

interface Props {
  annee: ExerciseInfo | null;
  exercises: ExerciseInfo[];
  lines: StockLine[];
  pendingRequests: number;
}

const EXERCISE_STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" | "error" }> = {
  ACTIVE: { label: "Actif", tone: "success" },
  PENDING: { label: "Paiement en attente", tone: "warning" },
  COMPLETED: { label: "Terminé", tone: "neutral" },
};

export default function StocksOverviewClient({ annee, exercises, lines, pendingRequests }: Props) {
  const { preference } = useCurrency();

  const stats = useMemo(() => {
    const levels = lines.map((l) => stockLevel(l.qte, l.seuilCritique));
    const critical = levels.filter((l) => l === "critical").length;
    const warning = levels.filter((l) => l === "warning").length;
    const units = lines.reduce((n, l) => n + l.qte, 0);
    const value = lines.flatMap((l) => lineValue(l, l.qte, preference));
    const unpriced = lines.filter((l) => !hasPriceIn(l, preference)).length;
    const stores = new Set(lines.map((l) => l.storeId)).size;
    const products = new Set(lines.map((l) => l.productId)).size;
    return { critical, warning, ok: lines.length - critical - warning, units, value, unpriced, stores, products };
  }, [lines, preference]);

  // Valeur par point de vente : une série par devise (onglets), jamais USD et CDF sur le même axe.
  const chart = useMemo(() => {
    const stores = [...new Map(lines.map((l) => [l.storeId, l.storeDesignation])).entries()];
    const series: BarSeries[] = CURRENCIES.filter((c) => matchesPreference(c, preference))
      .map((c) => ({
        id: c,
        label: `Valeur ${c}`,
        currency: c,
        data: stores.map(([id]) => lines.filter((l) => l.storeId === id).reduce((s, l) => s + l.qte * (l.prices.find((p) => p.currency === c)?.amount ?? 0), 0)),
      }))
      .filter((s) => s.data.some((v) => v > 0));
    // Barre accentuée : le point de vente au stock le plus élevé dans la première devise affichée.
    const first = series[0]?.data ?? [];
    const top = first.length ? first.indexOf(Math.max(...first)) : -1;
    return { categories: stores.map(([, name]) => shortLabel(name, 18)), series, top };
  }, [lines, preference]);

  const okPct = lines.length > 0 ? Math.round((stats.ok / lines.length) * 100) : 0;
  const exerciseHref = annee ? `/stocks/${annee.slug}` : null;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <DashboardRealtimeUpdater resource="stocks" event="stock.updated" />
      <DashboardRealtimeUpdater resource="stocks" event="stock.requested" />

      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Catalogue" }, { label: "Stocks" }]}
        title="Stocks"
        subtitle={annee ? `Quantités en stock de vos points de vente · ${exerciseTitle(annee.label)}.` : "Quantités en stock de vos points de vente."}
        actions={
          exerciseHref ? (
            <Link href={exerciseHref} className={pillButton.primary}>
              <span className={pillButton.primaryIcon}>
                <ListIcon aria-hidden="true" />
              </span>
              {pendingRequests > 0 ? `Valider ${pendingRequests} ${plural(pendingRequests, "demande", "demandes")}` : "Approvisionnements"}
            </Link>
          ) : undefined
        }
      />

      {!annee ? (
        <Panel index={1}>
          <Empty icon={<CalenderIcon />} title="Aucun exercice actif" hint="Ouvrez un exercice pour suivre les stocks de vos points de vente." action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Voir les exercices</Link>} />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              index={1}
              icon={<DollarLineIcon />}
              label="Valeur du stock"
              value={<MoneyFigure lines={stats.value} emptyLabel="Aucune valeur" />}
              hint={stats.unpriced > 0 ? `${stats.unpriced} ${plural(stats.unpriced, "ligne sans prix, non comptée", "lignes sans prix, non comptées")}` : "Quantité × prix de vente"}
            />
            <StatCard
              index={2}
              icon={<BoxCubeIcon />}
              label="Unités en stock"
              value={stats.units.toLocaleString("fr-FR")}
              hint={`${stats.products} ${plural(stats.products, "article", "articles")} · ${stats.stores} ${plural(stats.stores, "point de vente", "points de vente")}`}
            />
            <StatCard index={3} icon={<AlertIcon />} iconColor="error" label="Ruptures ou critiques" value={stats.critical.toLocaleString("fr-FR")} hint="Sous le seuil critique ou à zéro" />
            <StatCard index={4} icon={<ListIcon />} iconColor="warning" label="Stocks faibles" value={stats.warning.toLocaleString("fr-FR")} hint="À réapprovisionner bientôt" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <Panel index={5} className="lg:col-span-8">
              {chart.series.length > 0 ? (
                <BarSeriesChart
                  categories={chart.categories}
                  series={chart.series}
                  highlight={chart.top}
                  height={260}
                  title={
                    <>
                      <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Valeur du stock par point de vente</h2>
                      <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Quantités × prix de vente, dans chaque devise</p>
                    </>
                  }
                />
              ) : (
                <>
                  <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Valeur du stock par point de vente</h2>
                  <Empty
                    icon={<DollarLineIcon />}
                    title={lines.length === 0 ? "Aucun stock sur cet exercice" : `Aucun prix en ${preference === "ALL" ? "USD ou CDF" : preference}`}
                    hint={lines.length === 0 ? "Associez des articles à un point de vente pour voir la valeur de son stock." : "Complétez les prix de vos articles pour calculer la valeur du stock."}
                    action={<Link href={lines.length === 0 ? "/stores" : "/products"} className="text-sm text-brand-600 hover:underline dark:text-brand-300">{lines.length === 0 ? "Voir les points de vente" : "Compléter les prix"}</Link>}
                  />
                </>
              )}
            </Panel>

            <Panel index={6} title="État du stock" subtitle="Part des lignes à niveau suffisant" className="lg:col-span-4">
              {lines.length === 0 ? (
                <Empty icon={<BoxCubeIcon />} title="Aucune ligne de stock" hint="L'état apparaît dès qu'un article est en stock." />
              ) : (
                <>
                  <div className="flex justify-center">
                    <RadialStat percent={okPct} label="suffisant" gauge size={210} color={okPct >= 70 ? "#124A99" : "#F79009"} />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2">
                    {[
                      ["Critiques", stats.critical, "text-error-600 dark:text-error-400"],
                      ["Faibles", stats.warning, "text-warning-600 dark:text-warning-400"],
                      ["Suffisants", stats.ok, "text-gray-900 dark:text-white"],
                    ].map(([label, n, cls]) => (
                      <div key={String(label)} className="rounded-2xl bg-gray-50 p-3 text-center dark:bg-white/[0.03]">
                        <dt className="text-[11px] text-gray-500 dark:text-gray-400">{label}</dt>
                        <dd className={cx("num mt-1 text-xl font-light", String(cls))}>{n}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </Panel>
          </div>

          <StockLinesPanel
            index={7}
            lines={lines}
            subtitle="Ruptures et stocks faibles en premier. Cliquez sur un article pour sa fiche."
            productHref={(l) => `/products?search=${encodeURIComponent(l.code)}`}
            empty={<Empty icon={<FolderIcon />} title="Aucun stock" hint="Associez des articles à un point de vente pour suivre leurs quantités." action={<Link href="/stores" className={cx(pillButton.primary, "pl-5")}>Voir les points de vente</Link>} />}
          />
        </>
      )}

      <Panel index={8} title="Exercices" subtitle="Le stock et les approvisionnements de chaque exercice">
        {exercises.length === 0 ? (
          <Empty icon={<CalenderIcon />} title="Aucun exercice" hint="Créez votre premier exercice pour commencer à suivre le stock." action={<Link href="/annees" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Créer un exercice</Link>} />
        ) : (
          <ul className={list.grid}>
            {exercises.map((e) => {
              const st = EXERCISE_STATUS[e.status] ?? { label: e.status, tone: "neutral" as const };
              return (
                <li key={e.id} className={list.card}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300 [&_svg]:h-5 [&_svg]:w-5">
                      <CalenderIcon aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/stocks/${e.slug}`} className={cx(list.title, list.stretched, "block")}>
                        {exerciseTitle(e.label)}
                      </Link>
                      <p className={list.sub}>
                        Du {exerciceDays(e.debut, e.fin, "2-digit").debut} au {exerciceDays(e.debut, e.fin, "2-digit").fin}
                      </p>
                    </div>
                    <StatusPill tone={st.tone}>{st.label}</StatusPill>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
