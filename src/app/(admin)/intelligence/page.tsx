import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import { cached, tenantCacheKey } from "@/lib/cache/redis";
import { Tenant } from "@/lib/models/User";
import Annee from "@/lib/models/Annee";
import connectToDb from "@/lib/utils/db";
import { getProductVelocity, forecastNextWeek } from "@/lib/mining/product-analysis";
import { computeRFM, compareSegments } from "@/lib/mining/customer-rfm";
import { benchmarkStores } from "@/lib/mining/store-benchmark";
import { detectRisks } from "@/lib/mining/risk-detector";
import { computeSolvabilityScore } from "@/lib/mining/financial-solver";
import Money from "@/components/common/Money";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, ProgressLine, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import type { Currency } from "@/lib/utils/money";
import { AlertIcon, ArrowDownIcon, ArrowUpIcon, BoxCubeIcon, CalenderIcon, CheckCircleIcon, FolderIcon, GroupIcon, LockIcon, PieChartIcon, ShootingStarIcon } from "@/icons";

export const metadata: Metadata = {
  title: "Analyses | ELMES-TEKA",
  description: "Vos ventes, vos clients et vos points de vente, expliqués",
};

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

function exerciseName(debut: Date, fin: Date) {
  const a = new Date(debut).getFullYear();
  const b = new Date(fin).getFullYear();
  return a === b ? `Exercice ${a}` : `Exercice ${a}-${b}`;
}

const BASE_CRUMBS = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Analyses", href: "/intelligence" }];

export default async function IntelligencePage() {
  await redirectIfNoSubscription();
  const shell = await getAdminShellAccount();
  if (!shell) redirect("/signin");
  if (shell.account.type !== "TENANT") redirect("/dashboard");

  await connectToDb();

  if (!shell.account.tenantId) redirect("/dashboard");
  const tenantId: string = shell.account.tenantId;

  // Résoudre l'exercice actif
  const tenantDoc = await Tenant.findById(tenantId).select("activeAnneeId").lean();

  type AnneeSlim = { _id: Types.ObjectId; plan: string; debut: Date; fin: Date };
  let anneeDoc: AnneeSlim | null = null;
  if (tenantDoc?.activeAnneeId) {
    anneeDoc = (await Annee.findById(tenantDoc.activeAnneeId).select("_id plan debut fin").lean()) as AnneeSlim | null;
  }
  if (!anneeDoc) {
    anneeDoc = (await Annee.findOne({
      tenantId: new Types.ObjectId(tenantId),
      status: "ACTIVE",
      "provider.status": "PAID",
    })
      .select("_id plan debut fin")
      .sort({ fin: -1 })
      .lean()) as AnneeSlim | null;
  }

  if (!anneeDoc) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={BASE_CRUMBS} title="Analyses" subtitle="Ce que disent vos ventes, et ce que vous pouvez en faire." />
        <Panel index={1}>
          <Empty icon={<CalenderIcon />} title="Aucun exercice actif" hint="Créez et payez un exercice pour accéder aux analyses." action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Voir les exercices</Link>} />
        </Panel>
      </div>
    );
  }

  // Restriction de plan conservée : Business ou Premium.
  if (anneeDoc.plan === "STARTER") {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={[...BASE_CRUMBS, { label: exerciseName(anneeDoc.debut, anneeDoc.fin) }]} title="Analyses" subtitle="Ce que disent vos ventes, et ce que vous pouvez en faire." />
        <Panel index={1}>
          <Empty
            icon={<LockIcon />}
            title="Pack Business ou Premium requis"
            hint="Cette fonctionnalité nécessite le pack Business ou Premium. Mettez à niveau votre exercice depuis la page Exercices."
            action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Voir les exercices</Link>}
          />
        </Panel>
      </div>
    );
  }

  const anneeId: string = anneeDoc._id.toString();

  // Une série d'analyses par devise : jamais de conversion ni de somme croisée. En « Toutes », une
  // section par devise. Cache Redis de 5 minutes propre au tenant, à l'exercice et à la devise, vidé à chaque
  // vente, dépense ou mouvement de stock publié (publishTenantEvent). Un calcul en échec n'est jamais mis en cache.
  const { currencies } = await getCurrencyScope();
  const blocks = await Promise.all(
    currencies.map(async (currency) => {
      const { analyses } = await cached(
        tenantCacheKey(tenantId, "intelligence", anneeId, currency),
        300,
        async () => {
          let failed = false;
          const guard = <T,>(promise: Promise<T>, fallback: T) =>
            promise.catch(() => {
              failed = true;
              return fallback;
            });
          const analyses = await Promise.all([
            guard(getProductVelocity(tenantId, anneeId, currency), []),
            guard(computeRFM(tenantId, anneeId, currency), []),
            guard(benchmarkStores(tenantId, anneeId, currency), []),
            guard(detectRisks(tenantId, anneeId, currency), []),
            guard(computeSolvabilityScore(tenantId, anneeId, currency), null),
          ]);
          return { analyses, failed };
        },
        (result) => !result.failed,
      );
      return { currency, analyses };
    }),
  );

  const name = exerciseName(anneeDoc.debut, anneeDoc.fin);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[...BASE_CRUMBS, { label: name }]}
        title="Analyses"
        subtitle={`Ce que disent vos ventes de l'${name.charAt(0).toLowerCase()}${name.slice(1)}, et ce que vous pouvez en faire.${
          currencies.length > 1 ? " Les ventes en USD et en CDF sont analysées séparément, sans conversion." : ` Seules les ventes en ${currencies[0]} sont prises en compte.`
        }`}
        actions={
          <Link href="/clients" className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <GroupIcon aria-hidden="true" />
            </span>
            Voir mes clients
          </Link>
        }
      />
      {blocks.map(({ currency, analyses }, i) => (
        <AnalysisBlock key={currency} currency={currency} analyses={analyses} showTitle={blocks.length > 1} offset={i * 12} />
      ))}
    </div>
  );
}

type Analyses = [
  Awaited<ReturnType<typeof getProductVelocity>>,
  Awaited<ReturnType<typeof computeRFM>>,
  Awaited<ReturnType<typeof benchmarkStores>>,
  Awaited<ReturnType<typeof detectRisks>>,
  Awaited<ReturnType<typeof computeSolvabilityScore>> | null,
];

const SEVERITY = {
  HIGH: { label: "Urgent", tone: "error" as const },
  MEDIUM: { label: "À surveiller", tone: "warning" as const },
  LOW: { label: "Pour information", tone: "neutral" as const },
};

const COMPONENT_LABEL: Record<string, string> = {
  regularite: "Régularité",
  croissance: "Croissance",
  diversification: "Diversification",
  marge: "Marge",
};

function pValue(p: number) {
  return p < 0.0001 ? "< 0,0001" : p.toFixed(4).replace(".", ",");
}

function AnalysisBlock({ currency, analyses, showTitle, offset }: { currency: Currency; analyses: Analyses; showTitle: boolean; offset: number }) {
  const [velocities, rfmData, stores, risks, solvabilityScore] = analyses;
  const segmentAnalysis = compareSegments(rfmData);

  // Présentation seulement : produits triés par ventes des 8 dernières semaines (mêmes séries, aucun nouveau calcul).
  const totalOf = (series: number[]) => series.reduce((sum, value) => sum + value, 0);
  const topProducts = [...velocities].sort((a, b) => totalOf(b.weeklySeries) - totalOf(a.weeklySeries)).slice(0, 6);
  const bestProduct = topProducts[0] ?? null;
  const forecast = bestProduct ? forecastNextWeek(bestProduct.weeklySeries) : null;
  const toRelaunch = rfmData
    .filter((entry) => entry.segment === "À risque")
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, 6);
  const atRiskCount = rfmData.filter((entry) => entry.segment === "À risque").length;
  const urgent = risks.filter((r) => r.severity === "HIGH").length;
  const short = (s: string) => (s.length > 16 ? `${s.slice(0, 15)}…` : s);

  const posthoc = segmentAnalysis.anova?.posthoc.length ? segmentAnalysis.anova.posthoc : segmentAnalysis.kruskalWallis?.posthoc ?? [];
  const posthocLabel =
    segmentAnalysis.anova?.posthocMethod === "bonferroni-t" ? "Bonferroni-t" : segmentAnalysis.anova?.posthocMethod === "games-howell" ? "Games-Howell" : "Dunn-Bonferroni";

  return (
    <section className="flex flex-col gap-5 sm:gap-6" aria-label={`Analyses des ventes en ${currency}`}>
      {showTitle && <h2 className="platform-rise text-[22px] font-light text-gray-900 dark:text-white">Ventes en {currency}</h2>}

      {/* 1. Chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={offset + 1} icon={<PieChartIcon />} label="Santé de l'activité" value={solvabilityScore ? `${solvabilityScore.score}/100` : "—"} hint={solvabilityScore ? "Note indicative" : "Pas encore assez de données"} />
        <StatCard index={offset + 2} icon={<BoxCubeIcon />} iconColor="success" label="Produits vendus" value={velocities.length.toLocaleString("fr-FR")} hint="Sur les 8 dernières semaines" />
        <StatCard index={offset + 3} icon={<GroupIcon />} label="Clients acheteurs" value={rfmData.length.toLocaleString("fr-FR")} hint={atRiskCount ? `${atRiskCount} à relancer` : "Aucun à relancer"} href="/clients" />
        <StatCard index={offset + 4} icon={<AlertIcon />} iconColor={urgent ? "error" : "warning"} label="Points d'attention" value={risks.length.toLocaleString("fr-FR")} hint={urgent ? `${urgent} urgent${urgent > 1 ? "s" : ""}` : "Aucun urgent"} />
      </div>

      {/* 2. Graphiques */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={offset + 5} className="lg:col-span-8">
          {bestProduct ? (
            <BarSeriesChart
              categories={topProducts.map((p) => short(p.name))}
              series={[{ id: currency, label: `Ventes ${currency}`, data: topProducts.map((p) => totalOf(p.weeklySeries)), currency }]}
              highlight={0}
              title={
                <>
                  <h3 className="text-[17px] font-normal text-gray-900 dark:text-white">Vos produits qui se vendent le mieux</h3>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    Ventes des 8 dernières semaines{velocities.length > topProducts.length ? ` · ${velocities.length} produits vendus au total` : ""}
                  </p>
                </>
              }
            />
          ) : (
            <>
              <h3 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Vos produits qui se vendent le mieux</h3>
              <Empty icon={<BoxCubeIcon />} title="Aucune vente sur les 8 dernières semaines" hint="Dès que vous vendez, vos meilleurs produits apparaissent ici." />
            </>
          )}
        </Panel>

        <Panel index={offset + 6} className="lg:col-span-4" title="Santé de votre activité" subtitle="Une note sur 100, calculée à partir de vos chiffres.">
          {!solvabilityScore ? (
            <Empty icon={<PieChartIcon />} title="Pas encore de note" hint="Elle apparaît après quelques semaines de ventes." />
          ) : (
            <div className="flex flex-col">
              <div className="flex justify-center">
                <RadialStat gauge percent={solvabilityScore.score} label="Note globale" size={240} />
              </div>
              <p className="-mt-2 text-center text-sm text-gray-600 dark:text-gray-300">{solvabilityScore.interpretation}</p>
              <ul className="mt-5 flex flex-col gap-3">
                {(Object.entries(solvabilityScore.components) as [string, number][]).map(([key, val]) => (
                  <li key={key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-700 dark:text-gray-200">{COMPONENT_LABEL[key] ?? key}</span>
                      <span className="num text-gray-500 dark:text-gray-400">{val}/100</span>
                    </div>
                    <div className="mt-1.5">
                      <ProgressLine percent={val} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">Travaillez d&apos;abord le critère le plus bas. Cette note est indicative, elle ne remplace pas l&apos;avis d&apos;un banquier.</p>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={offset + 7} className="lg:col-span-8">
          {stores.length ? (
            <BarSeriesChart
              categories={stores.map((s) => short(s.designation))}
              series={[{ id: currency, label: `Ventes ${currency}`, data: stores.map((s) => s.caTotal), currency }]}
              highlight={stores.reduce((best, s, i) => (s.caTotal > stores[best].caTotal ? i : best), 0)}
              height={240}
              title={
                <>
                  <h3 className="text-[17px] font-normal text-gray-900 dark:text-white">Ventes par point de vente</h3>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Sur l&apos;exercice · le premier en bleu</p>
                </>
              }
            />
          ) : (
            <>
              <h3 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Ventes par point de vente</h3>
              <Empty icon={<FolderIcon />} title="Aucun point de vente avec des ventes" hint="Le graphique se remplit à chaque vente confirmée, payée ou livrée." />
            </>
          )}
        </Panel>

        <Panel index={offset + 8} className="lg:col-span-4" title="Vente prévue la semaine prochaine" subtitle={bestProduct ? bestProduct.name : "Votre meilleur produit"}>
          {forecast && bestProduct ? (
            <div className="flex h-full flex-col">
              <p className="num text-[34px] font-light leading-none text-gray-900 dark:text-white">
                <Money amount={forecast.forecast} currency={currency} />
              </p>
              <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                Entre <Money amount={forecast.low} currency={currency} /> et <Money amount={forecast.high} currency={currency} />.
              </p>
              <p className="mt-auto rounded-2xl bg-brand-25 p-4 pt-4 text-sm text-gray-700 dark:bg-white/[0.04] dark:text-gray-200">
                À faire : préparez assez de stock pour couvrir le haut de cette fourchette, et mettez ce produit en avant en boutique.
              </p>
            </div>
          ) : (
            <Empty icon={<ShootingStarIcon />} title="Pas encore de prévision" hint="Elle apparaît dès qu'un produit a été vendu ces 8 dernières semaines." />
          )}
        </Panel>
      </div>

      {/* 3. Listes détaillées en cartes */}
      <Panel index={offset + 9} title="Ce qui demande votre attention" subtitle="Problèmes repérés dans vos ventes, votre stock et votre trésorerie.">
        {!risks.length ? (
          <Empty icon={<CheckCircleIcon />} title="Rien à signaler sur cet exercice" hint="Les alertes apparaissent ici dès qu'un risque est repéré." />
        ) : (
          <ul className={list.grid}>
            {risks.map((risk, i) => (
              <li key={i} className={cx(list.card, risk.severity === "HIGH" && "bg-error-50/70 dark:bg-error-500/[0.07]")}>
                <div className="flex items-start gap-3">
                  <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-4 [&_svg]:w-4", risk.severity === "HIGH" ? "bg-white text-error-500 dark:bg-white/10" : "bg-white text-warning-600 dark:bg-white/10")}>
                    <AlertIcon aria-hidden="true" />
                  </span>
                  <p className="min-w-0 flex-1 text-sm text-gray-800 dark:text-white/90">{risk.message}</p>
                </div>
                {risk.affectedItems.length > 0 && <p className={cx(list.sub, "mt-3 whitespace-normal")}>{risk.affectedItems.join(", ")}</p>}
                <div className="mt-3">
                  <StatusPill tone={SEVERITY[risk.severity].tone}>{SEVERITY[risk.severity].label}</StatusPill>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel
          index={offset + 10}
          className="lg:col-span-7"
          title="Clients à relancer"
          subtitle="Ils achetaient chez vous et ne sont pas revenus depuis longtemps."
          action={toRelaunch.length ? <Link href="/clients/promotions" className={pillButton.ghost}>Lancer une promotion</Link> : undefined}
        >
          {!segmentAnalysis.segments.length ? (
            <Empty icon={<GroupIcon />} title="Aucun achat client enregistré" hint="Les clients à relancer apparaissent après les premières ventes." />
          ) : !toRelaunch.length ? (
            <Empty icon={<CheckCircleIcon />} title="Aucun client à relancer" hint="Vos clients reviennent régulièrement. Continuez ainsi." />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {toRelaunch.map((entry) => (
                <li key={entry.clientId} className={list.card}>
                  <div className="flex items-center gap-3">
                    <Avatar name={entry.name} seed={entry.clientId} />
                    <div className="min-w-0">
                      <p className={list.title}>{entry.name}</p>
                      <p className={list.sub}>
                        {entry.orderCount} achat{entry.orderCount > 1 ? "s" : ""} · dernier le {DATE.format(new Date(entry.lastOrderDate))}
                      </p>
                    </div>
                  </div>
                  <p className={cx(list.amount, "mt-4 text-[20px]")}>
                    <Money amount={entry.totalRevenue} currency={currency} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel index={offset + 11} className="lg:col-span-5" title="Vos groupes de clients" subtitle="Selon la date, la fréquence et le montant de leurs achats.">
          {!segmentAnalysis.segments.length ? (
            <Empty icon={<GroupIcon />} title="Pas encore de groupes" hint="Ils apparaissent après les premières ventes à des clients enregistrés." />
          ) : (
            <>
              <ul className="flex flex-col gap-2">
                {segmentAnalysis.segments.map((seg) => (
                  <li key={seg.name} className="flex items-center justify-between gap-3 rounded-[18px] bg-gray-50 px-4 py-3 dark:bg-white/[0.03]">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-gray-900 dark:text-white">{seg.name}</p>
                      <p className={list.sub}>
                        {seg.count} client{seg.count > 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="num text-[17px] font-light text-gray-900 dark:text-white">
                        <Money amount={seg.avgRevenue} currency={currency} />
                      </p>
                      <p className={list.meta}>par client, en moyenne</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
                {segmentAnalysis.hasDifference ? "Les groupes se distinguent nettement. " : ""}Récompensez les « Champions » et les « Loyaux », relancez les clients « À risque ».
              </p>
            </>
          )}
        </Panel>
      </div>

      <Panel index={offset + 12} title="Vos points de vente" subtitle="Quel point de vente vend le plus, et dans quel sens il évolue.">
        {!stores.length ? (
          <Empty icon={<FolderIcon />} title="Aucun point de vente avec des ventes" hint="Ils apparaîtront ici dès leurs premières ventes." action={<Link href="/stores" className={pillButton.ghost}>Voir les points de vente</Link>} />
        ) : (
          <>
            <ul className={list.grid}>
              {stores.map((s) => (
                <li key={s.storeId} className={list.card}>
                  <div className="flex items-center gap-3">
                    <Avatar name={s.designation} seed={s.storeId} />
                    <div className="min-w-0">
                      <p className={list.title}>{s.designation}</p>
                      <p className={list.sub}>
                        <Money amount={s.caMoyenJour} currency={currency} /> par jour en moyenne
                      </p>
                    </div>
                  </div>
                  <p className={cx(list.amount, "mt-4 text-[20px]")}>
                    <Money amount={s.caTotal} currency={currency} />
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <StatusPill tone={s.tendance >= 0 ? "success" : "error"} dot={false}>
                      <span className="inline-flex items-center gap-1 [&_svg]:h-3 [&_svg]:w-3">
                        {s.tendance >= 0 ? <ArrowUpIcon aria-hidden="true" /> : <ArrowDownIcon aria-hidden="true" />}
                        <span className="sr-only">{s.tendance >= 0 ? "Hausse de " : "Baisse de "}</span>
                        <Money amount={Math.abs(s.tendance)} currency={currency} />
                      </span>
                    </StatusPill>
                    <span className={list.meta}>par semaine</span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
              À faire : regardez ce que fait le point de vente qui progresse et appliquez-le aux autres ; allez voir celui qui recule.
            </p>
          </>
        )}
      </Panel>

      {/* Détails techniques (repliés) */}
      <details className="platform-rise group rounded-[26px] bg-white shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] dark:bg-white/[0.04] dark:shadow-none">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-6 py-4 text-[17px] font-normal text-gray-900 dark:text-white">
          Détails techniques
          <span className="text-sm text-gray-500 group-open:hidden dark:text-gray-400">Afficher</span>
          <span className="hidden text-sm text-gray-500 group-open:inline dark:text-gray-400">Masquer</span>
        </summary>
        <div className="flex flex-col gap-5 px-6 pb-6">
          <p className="text-sm text-gray-500 dark:text-gray-400">Pour les personnes qui veulent vérifier les calculs. Vous n&apos;en avez pas besoin pour utiliser les résultats ci-dessus.</p>

          {forecast && bestProduct && (
            <div>
              <h3 className="mb-2 text-[15px] text-gray-900 dark:text-white">Prévision des ventes : régression OLS sur 8 semaines glissantes</h3>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TechItem label="Produit analysé" value={bestProduct.name} />
                <TechItem label="R²" value={`${(forecast.r2 * 100).toFixed(1).replace(".", ",")} % (${forecast.r2 >= 0.3 ? "modèle OLS retenu" : "moyenne mobile pondérée retenue"})`} />
                <TechItem label="Erreur résiduelle (S)" value={<Money amount={forecast.rmse} currency={currency} />} />
              </dl>
            </div>
          )}

          {segmentAnalysis.segments.length > 0 && (
            <div className="flex flex-col gap-3">
              <h3 className="text-[15px] text-gray-900 dark:text-white">Segmentation RFM (Récence, Fréquence, Montant)</h3>
              <dl className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[
                  { name: "Normalité des résidus", test: "Jarque-Bera", r: segmentAnalysis.normality, extra: !segmentAnalysis.normality.reliable ? " (moins de 20 clients)" : "" },
                  { name: "Homoscédasticité", test: "Levene-BF", r: segmentAnalysis.homoscedasticity, extra: "" },
                ].map((t) => (
                  <div key={t.name} className="rounded-[18px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                    <dt className="flex items-center justify-between gap-2 text-sm text-gray-700 dark:text-gray-200">
                      {t.name}
                      {t.r.method === "skipped" ? <StatusPill tone="neutral">Non testé</StatusPill> : t.r.reject ? <StatusPill tone="error">Rejetée</StatusPill> : <StatusPill tone="success">Non rejetée</StatusPill>}
                    </dt>
                    <dd className="mt-2 font-mono text-xs text-gray-500 dark:text-gray-400">
                      {t.test} = {t.r.statistic.toFixed(2)} · p = {t.r.method === "skipped" ? "—" : pValue(t.r.pValue)}
                      {t.r.method !== "skipped" && t.extra}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                <span className="text-gray-700 dark:text-gray-200">Méthode :</span> {segmentAnalysis.methodReason}
              </p>
              {segmentAnalysis.selectedMethod === "anova" && segmentAnalysis.anova && (
                <p className={cx("text-sm", segmentAnalysis.anova.significant ? "text-success-600 dark:text-success-400" : "text-gray-500")}>
                  ANOVA : F({segmentAnalysis.anova.dfBetween}, {segmentAnalysis.anova.dfWithin}) = {segmentAnalysis.anova.fStat}, p = {pValue(segmentAnalysis.anova.pValue)}
                  {segmentAnalysis.anova.significant ? ", différence significative à α = 5 %." : ", pas de différence significative à α = 5 %."}
                </p>
              )}
              {segmentAnalysis.selectedMethod === "kruskal-wallis" && segmentAnalysis.kruskalWallis && (
                <p className={cx("text-sm", segmentAnalysis.kruskalWallis.significant ? "text-success-600 dark:text-success-400" : "text-gray-500")}>
                  Kruskal-Wallis : H({segmentAnalysis.kruskalWallis.df}) = {segmentAnalysis.kruskalWallis.statistic}, p = {pValue(segmentAnalysis.kruskalWallis.pValue)}
                  {segmentAnalysis.kruskalWallis.significant ? ", différence significative à α = 5 %." : ", pas de différence significative à α = 5 %."}
                </p>
              )}
              {posthoc.length > 0 && (
                <div>
                  <p className="mb-2 text-xs uppercase tracking-wider text-gray-400">Comparaisons deux à deux ({posthocLabel})</p>
                  <ul className={list.grid}>
                    {posthoc.map((p) => (
                      <li key={p.pair.join("-")} className="rounded-[18px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                        <p className="flex items-center justify-between gap-2 text-sm text-gray-800 dark:text-gray-200">
                          {p.pair[0]} / {p.pair[1]}
                          {p.significant ? <StatusPill tone="success">Différence</StatusPill> : <StatusPill tone="neutral">Pas de différence</StatusPill>}
                        </p>
                        <p className="mt-2 font-mono text-xs text-gray-500 dark:text-gray-400">
                          {p.statLabel} = {p.stat} · p ajusté = {pValue(p.pAdjusted)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="rounded-2xl bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">
                Analyse exploratoire : la dimension monétaire (M) du segment est construite à partir du chiffre d&apos;affaires, qui est aussi la variable comparée. Ces résultats ne constituent pas une preuve prédictive sans séparation temporelle t0/t1.
              </p>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {segmentAnalysis.segments.map((seg) => (
                  <TechItem key={seg.name} label={`Écart-type du chiffre d'affaires · ${seg.name}`} value={<Money amount={seg.stdDevRevenue} currency={currency} />} />
                ))}
              </dl>
            </div>
          )}
          {solvabilityScore && <p className="text-xs italic text-gray-500 dark:text-gray-400">{solvabilityScore.disclaimer}</p>}
        </div>
      </details>
    </section>
  );
}

function TechItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-gray-50 p-4 dark:bg-white/[0.03]">
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900 dark:text-white">{value}</dd>
    </div>
  );
}
