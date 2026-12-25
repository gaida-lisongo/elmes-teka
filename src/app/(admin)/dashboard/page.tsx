import { currentExercise } from "@/lib/business/exercice";
import type { Metadata } from "next";
import Link from "next/link";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, cx, pillButton, rise } from "@/components/console/ui";
import Annee from "@/lib/models/Annee";
import { getTenantSession } from "@/lib/auth/require-tenant";
import { getSession } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/dashboard/data";
import { PLANS, type Plan } from "@/lib/payments/plans";
import { getSubscriptionState } from "@/lib/payments/subscription-access";
import { isCurrency } from "@/lib/utils/money";
import { AlertIcon, BoxCubeIcon, CalenderIcon, DollarLineIcon, FolderIcon, ListIcon, PieChartIcon, PlusIcon, TaskIcon } from "@/icons";
import { exerciseLabel } from "./labels";
import { businessYearMonth } from "@/lib/business/rules";
import { ExerciseSelect, StoresPanel, TopProductsPanel } from "./DashboardPanels";

export const metadata: Metadata = {
  title: "Tableau de bord | ELMES-TEKA",
  description: "Supervision commerciale ELMES-TEKA",
};

const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

function plural(n: number, one: string, many: string) {
  return n > 1 ? many : one;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    chartAnnee?: string;
    targetAnnee?: string;
    rankingAnnee?: string;
    productsPage?: string;
    productSearch?: string;
  }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData({
    chartAnnee: params.chartAnnee,
    targetAnnee: params.targetAnnee,
    rankingAnnee: params.rankingAnnee,
    productsPage: Number(params.productsPage) || 1,
    productSearch: params.productSearch,
  });
  const tenantSession = data.scope === "TENANT" ? await getTenantSession() : null;
  const session = await getSession();
  const tenantId = session?.tenantId;
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const isTenant = data.scope === "TENANT";
  // Sans exercice payé et en cours, le gestionnaire ne voit que la configuration et le choix du plan.
  const noPlan = tenantSession ? !(await getSubscriptionState(tenantSession.tenantId)).active : false;
  const activeExercise = currentExercise(data.exercises) ?? null;
  const supplyHref = activeExercise ? `/stocks/${activeExercise.slug}` : null;
  // État de démarrage : ce qui manque pour pouvoir vendre, dans l'ordre du parcours.
  const missingStore = isTenant && data.stores.length === 0;
  const missingExercise = isTenant && data.exercises.length === 0;
  const starting = missingStore || missingExercise;
  // Un exercice créé à l'onboarding reste « en attente » tant que le paiement n'est pas validé.
  const pendingExercise = missingExercise && tenantId ? Boolean(await Annee.exists({ tenantId, status: "PENDING" })) : false;

  /* ── Bilan de l'exercice choisi : une ligne par devise, jamais de somme croisée ── */
  const balance = data.balances.find((b) => b.anneeId === data.selectedTargetExercise) ?? data.balances[0];
  const lines = (balance?.currencies ?? []).filter((c) => isCurrency(c.currency));
  const asLines = (pick: (c: (typeof lines)[number]) => number) => lines.map((c) => ({ currency: c.currency, amount: pick(c) }));
  const selectedExercise = data.exercises.find((y) => y.id === data.selectedTargetExercise) ?? activeExercise;

  /* ── Histogramme mensuel (agrégation serveur getDashboardData.chart) ── */
  const chartExercise = data.exercises.find((y) => y.id === data.selectedChartExercise);
  const now = new Date();
  const inExercise = chartExercise && now >= new Date(chartExercise.startDate) && now <= new Date(chartExercise.endDate);
  // Mois courant à l'heure de Kinshasa (le serveur tourne en UTC).
  // L'exercice peut commencer n'importe quel mois : le graphique part du mois de début.
  const firstMonth = chartExercise ? businessYearMonth(new Date(chartExercise.startDate)).month - 1 : 0;
  const fromStart = <T,>(months: T[]): T[] => [...months.slice(firstMonth), ...months.slice(0, firstMonth)];
  const highlight = inExercise ? (businessYearMonth(now).month - 1 - firstMonth + 12) % 12 : -1;
  const series = data.chart
    .filter((s) => isCurrency(s.currency))
    .map((s) => ({ id: s.currency, label: `Ventes ${s.currency}`, data: fromStart(s.data), currency: s.currency as "USD" | "CDF" }));
  const chartHasData = series.some((s) => s.data.some((v) => v > 0));
  // Mini-histogramme de la carte Recettes : seulement s'il n'y a qu'une devise affichée.
  const revenueBars = series.length === 1 && chartHasData ? series[0].data.slice(Math.max(0, (highlight >= 0 ? highlight : 11) - 5), (highlight >= 0 ? highlight : 11) + 1) : undefined;

  /* ── Aujourd'hui ── */
  const net = [...data.today.revenue.totals, ...data.today.expenses.totals.map((l) => ({ ...l, amount: -l.amount }))].filter((l) => isCurrency(l.currency));
  const todayRevenue = data.today.revenue.totals.filter((l) => isCurrency(l.currency));
  const todayExpenses = data.today.expenses.totals.filter((l) => isCurrency(l.currency));
  const salesCount = data.today.revenue.transactionCount;
  const expenseCount = data.today.expenses.expenseCount;

  const slug = selectedExercise?.slug ?? activeExercise?.slug;
  const primaryAction = noPlan || starting
    ? null
    : isTenant
      ? supplyHref && { href: supplyHref, label: "Approvisionner" }
      : activeExercise && { href: `/commandes/${activeExercise.slug}`, label: "Nouvelle vente" };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <DashboardRealtimeUpdater />

      <PageHeader
        crumbs={[{ label: isTenant ? "Espace entrepreneur" : "Espace vendeur" }, { label: "Tableau de bord" }]}
        eyebrow={<span className="first-letter:uppercase">{today}</span>}
        title="Tableau de bord"
        subtitle={isTenant ? "Vos ventes, vos charges et vos boutiques en un coup d'œil." : "Les ventes et les dépenses de votre boutique."}
        aside={!noPlan && !starting ? <ExerciseSelect exercises={data.exercises} selected={data.selectedTargetExercise} /> : undefined}
        actions={
          primaryAction ? (
            <Link href={primaryAction.href} className={pillButton.primary}>
              <span className={pillButton.primaryIcon}>
                <PlusIcon aria-hidden="true" />
              </span>
              {primaryAction.label}
            </Link>
          ) : undefined
        }
      />

      {noPlan && <PlanChoice />}

      {!noPlan && data.alerts.length > 0 && (
        <section aria-labelledby="a-traiter" style={rise(1)} className="platform-rise flex flex-col gap-3 rounded-[26px] bg-warning-50 p-4 ring-1 ring-inset ring-warning-200 dark:bg-warning-500/10 dark:ring-warning-500/20 sm:flex-row sm:items-center sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-warning-600 dark:bg-white/10 dark:text-warning-400 [&_svg]:h-5 [&_svg]:w-5">
            <AlertIcon aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="a-traiter" className="text-[15px] text-gray-900 dark:text-white">
              À traiter
            </h2>
            <ul className="mt-0.5 flex flex-col gap-0.5 text-sm text-gray-600 dark:text-gray-300">
              {data.alerts.map((a) => (
                <li key={a.type}>
                  {a.type === "pending_orders"
                    ? `${a.count} ${plural(a.count, "commande en attente", "commandes en attente")} depuis plus de 24 h`
                    : `${a.count} ${plural(a.count, "demande d'approvisionnement à valider", "demandes d'approvisionnement à valider")}`}
                </li>
              ))}
            </ul>
          </div>
          {data.alerts.some((a) => a.type === "supply_requests") && supplyHref && (
            <Link href={supplyHref} className={pillButton.ghost}>
              Valider les demandes
            </Link>
          )}
        </section>
      )}

      {!noPlan && starting && (
        <Panel index={1}>
          {missingStore ? (
            <Empty icon={<FolderIcon />} title="Vous n'avez pas encore de boutique" hint="Créez votre première boutique : c'est là que vos vendeurs enregistreront les ventes." action={<Link href="/stores" className={pillButton.primary + " pl-5"}>Créer ma boutique</Link>} />
          ) : pendingExercise ? (
            <Empty icon={<CalenderIcon />} title="Votre exercice attend son paiement" hint="Il s'ouvrira dès que le paiement sera validé. Vous pouvez suivre ou relancer le paiement depuis la page Exercices." action={<Link href="/annees" className={pillButton.primary + " pl-5"}>Suivre le paiement</Link>} />
          ) : (
            <Empty icon={<CalenderIcon />} title="Aucun exercice ouvert" hint="Ouvrez votre exercice de gestion pour pouvoir enregistrer les ventes, les dépenses et le stock." action={<Link href="/annees" className={pillButton.primary + " pl-5"}>Ouvrir mon exercice</Link>} />
          )}
        </Panel>
      )}

      {!noPlan && !starting && (
        <>
          {/* Chiffres de l'exercice choisi */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              index={1}
              icon={<DollarLineIcon />}
              label="Recettes"
              value={<MoneyFigure lines={asLines((c) => c.revenue)} />}
              hint={selectedExercise ? exerciseLabel(selectedExercise.label) : undefined}
              bars={revenueBars}
              href={slug ? (isTenant ? `/liquidites/${slug}` : `/commandes/${slug}`) : undefined}
            />
            <StatCard
              index={2}
              icon={<ListIcon />}
              iconColor="warning"
              label="Charges"
              value={<MoneyFigure lines={asLines((c) => c.expenses)} />}
              hint={balance ? `${balance.expenseCount} ${plural(balance.expenseCount, "dépense validée", "dépenses validées")}` : undefined}
              href={!isTenant && slug ? `/depenses/${slug}` : undefined}
            />
            <StatCard
              index={3}
              icon={<PieChartIcon />}
              iconColor="success"
              label="Résultat"
              value={<MoneyFigure lines={asLines((c) => c.revenue - c.expenses)} signed />}
              hint="Recettes moins charges"
              href={isTenant ? "/comptabilite/journal" : undefined}
            />
            <StatCard
              index={4}
              icon={<TaskIcon />}
              label="Ventes enregistrées"
              value={(balance?.transactionCount ?? 0).toLocaleString("fr-FR")}
              hint="Confirmées, payées ou livrées"
            />
          </div>

          {/* Bento : histogramme + carte héros du jour */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <Panel index={5} className="lg:col-span-8">
              {chartHasData ? (
                <BarSeriesChart
                  categories={fromStart(MONTHS)}
                  series={series}
                  highlight={highlight}
                  title={
                    <>
                      <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Ventes par mois</h2>
                      <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{chartExercise ? exerciseLabel(chartExercise.label) : "Exercice actif"}{highlight >= 0 ? " · mois en cours en bleu" : ""}</p>
                    </>
                  }
                />
              ) : (
                <>
                  <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Ventes par mois</h2>
                  <Empty icon={<BoxCubeIcon />} title="Aucune vente sur cet exercice" hint="L'histogramme se remplit à chaque vente confirmée, payée ou livrée." />
                </>
              )}
            </Panel>

            {/* Carte héros : aujourd'hui */}
            <section style={rise(6)} className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4">
              <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
              <div className="relative flex h-full flex-col">
                <p className="text-sm text-white/75">Aujourd&apos;hui</p>
                <h2 className="mt-1 text-[17px] font-normal">Ventes du jour</h2>
                <div className="num mt-5 text-[40px] font-light leading-none">
                  <MoneyFigure lines={todayRevenue} emptyLabel="Aucune vente" secondaryClassName="text-xl" />
                </div>
                <p className="mt-3 text-sm text-white/75">
                  {salesCount === 0 ? "Aucune vente enregistrée pour le moment." : `${salesCount} ${plural(salesCount, "vente enregistrée", "ventes enregistrées")}`}
                </p>
                <dl className="mt-auto grid grid-cols-2 gap-3 pt-6">
                  <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                    <dt className="text-xs text-white/70">Dépenses du jour</dt>
                    <dd className="num mt-1 text-[17px] font-light">
                      <MoneyFigure lines={todayExpenses} emptyLabel="Aucune" secondaryClassName="text-xs" />
                    </dd>
                    <dd className="mt-0.5 text-[11px] text-white/60">
                      {expenseCount} {plural(expenseCount, "dépense", "dépenses")}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                    <dt className="text-xs text-white/70">Résultat du jour</dt>
                    <dd className="num mt-1 text-[17px] font-light">
                      <MoneyFigure lines={net} emptyLabel="Aucun" secondaryClassName="text-xs" />
                    </dd>
                    <dd className="mt-0.5 text-[11px] text-white/60">Recettes moins charges</dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>

          {isTenant && <StoresPanel stores={data.stores} index={7} />}

          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <TopProductsPanel ranking={data.ranking} exercises={data.exercises} selected={data.selectedRankingExercise} scope={data.scope} index={8} className="lg:col-span-12" />
          </div>
        </>
      )}
    </div>
  );
}

/** Sans abonnement : les trois formules, renvoi vers /annees (flux de paiement existant). */
function PlanChoice() {
  const keys = Object.keys(PLANS) as Plan[];
  return (
    <Panel index={1} title="Choisissez votre plan pour activer ventes, stock, clients et bilans" subtitle="Le personnel et les articles déjà saisis sont conservés. Le nombre de boutiques dépend du plan choisi.">
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {keys.map((key, i) => (
          <li key={key} className={cx("flex flex-col rounded-[20px] p-5", i === 0 ? "bg-brand-25 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-400/20" : "bg-gray-50 dark:bg-white/[0.03]")}>
            <p className="text-[15px] text-gray-900 dark:text-white">{PLANS[key].name}</p>
            <p className="num mt-2 text-[34px] font-light leading-none text-gray-900 dark:text-white">
              {PLANS[key].annualUsd} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">USD par an</span>
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">soit environ {Math.round(PLANS[key].annualUsd / 12)} USD par mois</p>
            <ul className="mt-4 flex-1 space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
              {PLANS[key].features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                  {f}
                </li>
              ))}
            </ul>
            <Link href={`/annees?plan=${key}`} className={cx(pillButton.primary, "mt-5 justify-center pl-5")}>
              Choisir {PLANS[key].name}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
