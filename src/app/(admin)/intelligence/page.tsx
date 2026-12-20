import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import type { Metadata } from "next";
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
import { getCurrencyScope } from "@/lib/utils/currency-server";
import type { Currency } from "@/lib/utils/money";
import { ArrowUpIcon, ArrowDownIcon } from "@/icons";

export const metadata: Metadata = {
  title: "Analyses | ELMES-TEKA",
  description: "Vos ventes, vos clients et vos points de vente, expliqués",
};


export default async function IntelligencePage() {
  await redirectIfNoSubscription();
  const shell = await getAdminShellAccount();
  if (!shell) redirect("/signin");
  if (shell.account.type !== "TENANT") redirect("/dashboard");

  await connectToDb();

  if (!shell.account.tenantId) redirect("/dashboard");
  const tenantId: string = shell.account.tenantId;

  // Résoudre l'exercice actif
  const tenantDoc = await Tenant.findById(tenantId)
    .select("activeAnneeId")
    .lean();

  type AnneeSlim = { _id: Types.ObjectId; plan: string; debut: Date; fin: Date };
  let anneeDoc: AnneeSlim | null = null;
  if (tenantDoc?.activeAnneeId) {
    anneeDoc = await Annee.findById(tenantDoc.activeAnneeId)
      .select("_id plan debut fin")
      .lean() as AnneeSlim | null;
  }
  if (!anneeDoc) {
    anneeDoc = await Annee.findOne({
      tenantId: new Types.ObjectId(tenantId),
      status: "ACTIVE",
      "provider.status": "PAID",
    })
      .select("_id plan debut fin")
      .sort({ fin: -1 })
      .lean() as AnneeSlim | null;
  }

  if (!anneeDoc) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-section font-bold text-brand-800 dark:text-white">Aucun exercice actif</h2>
        <p className="text-body text-gray-500">Créez et payez un exercice pour accéder aux analyses.</p>
      </div>
    );
  }

  if (anneeDoc.plan === "STARTER") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-section font-bold text-brand-800 dark:text-white">Pack Business ou Premium requis</h2>
        <p className="max-w-md text-body text-gray-500">
          Cette fonctionnalité nécessite le pack Business ou Premium. Mettez à niveau votre exercice
          depuis la page Exercices.
        </p>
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-page font-bold text-brand-800 dark:text-white">Analyses</h1>
        <p className="mt-1 text-body text-gray-500">
          Ce que disent vos ventes de l&apos;exercice {new Date(anneeDoc.debut).getFullYear()}–{new Date(anneeDoc.fin).getFullYear()}, et ce que vous pouvez en faire.
          {currencies.length > 1
            ? " Les ventes en USD et en CDF sont analysées séparément, sans conversion."
            : ` Seules les ventes en ${currencies[0]} sont prises en compte.`}
        </p>
      </div>
      {blocks.map(({ currency, analyses }) => (
        <AnalysisBlock key={currency} currency={currency} analyses={analyses} showTitle={blocks.length > 1} />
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

function AnalysisBlock({ currency, analyses, showTitle }: { currency: Currency; analyses: Analyses; showTitle: boolean }) {
  const [velocities, rfmData, stores, risks, solvabilityScore] = analyses;

  const segmentAnalysis = compareSegments(rfmData);



  // Présentation seulement : produits triés par ventes des 8 dernières semaines (mêmes séries, aucun nouveau calcul).
  const totalOf = (series: number[]) => series.reduce((sum, value) => sum + value, 0);
  const topProducts = [...velocities].sort((a, b) => totalOf(b.weeklySeries) - totalOf(a.weeklySeries)).slice(0, 5);
  const bestProduct = topProducts[0] ?? null;
  const forecast = bestProduct ? forecastNextWeek(bestProduct.weeklySeries) : null;
  const toRelaunch = rfmData
    .filter((entry) => entry.segment === "À risque")
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {showTitle && (
        <h2 className="text-page font-bold text-brand-800 dark:text-white">Ventes en {currency}</h2>
      )}
      <Section title="Vos produits qui se vendent le mieux" subtitle="Les ventes des 8 dernières semaines, produit par produit.">
        {!bestProduct ? (
          <Empty text="Aucune vente sur les 8 dernières semaines. Dès que vous vendez, vos meilleurs produits apparaissent ici." />
        ) : (
          <div className="space-y-5">
            <ol className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
              {topProducts.map((product, index) => (
                <li key={product.productId} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-body">
                  <span className="text-gray-800 dark:text-white/90">{index + 1}. {product.name}</span>
                  <span className="font-semibold tabular-nums text-brand-800 dark:text-white"><Money amount={totalOf(product.weeklySeries)} currency={currency} /></span>
                </li>
              ))}
            </ol>
            <p className="text-body text-gray-600 dark:text-gray-400">
              À faire : gardez ces produits en stock en priorité et mettez-les en avant dans vos boutiques.
              {velocities.length > topProducts.length && ` ${velocities.length} produits ont été vendus au total.`}
            </p>
            {forecast && (
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-700 dark:bg-white/[0.02]">
                <p className="text-body text-gray-500">Vente prévue la semaine prochaine pour {bestProduct.name}</p>
                <p className="mt-1 text-section font-bold tabular-nums text-brand-800 dark:text-white"><Money amount={forecast.forecast} currency={currency} /></p>
                <p className="mt-1 text-body text-gray-500">
                  Entre <Money amount={forecast.low} currency={currency} /> et <Money amount={forecast.high} currency={currency} />.
                  {" "}À faire : préparez assez de stock pour couvrir le haut de cette fourchette.
                </p>
              </div>
            )}
          </div>
        )}
      </Section>

      <Section
        title="Vos clients"
        subtitle="Les clients regroupés selon la date, la fréquence et le montant de leurs achats."
        badge={segmentAnalysis.hasDifference ? "Les groupes se distinguent nettement" : undefined}
      >
        {!segmentAnalysis.segments.length ? (
          <Empty text="Aucun achat client enregistré. Les groupes de clients apparaissent après les premières ventes." />
        ) : (
          <div className="space-y-5">
            <div>
              <h3 className="mb-2 text-value font-semibold text-gray-800 dark:text-white/90">Clients à relancer</h3>
              {!toRelaunch.length ? (
                <p className="text-body text-gray-600 dark:text-gray-400">Aucun client n&apos;est à relancer pour le moment.</p>
              ) : (
                <>
                  <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                    {toRelaunch.map((entry) => (
                      <li key={entry.clientId} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 px-4 py-2 text-body">
                        <span className="text-gray-800 dark:text-white/90">{entry.name}</span>
                        <span className="tabular-nums text-gray-500">
                          {entry.orderCount} achat(s), <Money amount={entry.totalRevenue} currency={currency} />, dernier achat le {new Date(entry.lastOrderDate).toLocaleDateString("fr-FR")}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-body text-gray-600 dark:text-gray-400">
                    À faire : ces clients achetaient chez vous et ne sont pas revenus depuis longtemps. Envoyez-leur une promotion depuis la page Clients.
                  </p>
                </>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-value font-semibold text-gray-800 dark:text-white/90">Ce que rapporte chaque groupe de clients</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-body">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-gray-600 dark:border-gray-800 dark:text-gray-400">
                      <th scope="col" className="px-4 py-2 font-medium">Groupe</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Clients</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Achats par client (moyenne)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {segmentAnalysis.segments.map((seg) => (
                      <tr key={seg.name}>
                        <td className="px-4 py-2.5 font-medium text-gray-800 dark:text-white/90">{seg.name}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-gray-600 dark:text-gray-400">{seg.count}</td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-brand-800 dark:text-white"><Money amount={seg.avgRevenue} currency={currency} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-body text-gray-600 dark:text-gray-400">
                À faire : récompensez les « Champions » et les « Loyaux », relancez les clients « À risque ».
              </p>
            </div>
          </div>
        )}
      </Section>

      <Section title="Vos points de vente" subtitle="Quel point de vente vend le plus, et dans quel sens il évolue.">
        {!stores.length ? (
          <Empty text="Aucun point de vente avec des ventes pour l'instant." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-gray-600 dark:border-gray-800 dark:text-gray-400">
                    {["Point de vente", "Ventes de l'exercice", "Ventes par jour (moyenne)", "Évolution par semaine"].map((h, i) => (
                      <th key={h} scope="col" className={`px-4 py-2 font-medium ${i > 0 ? "text-right" : ""}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {stores.map((s) => (
                    <tr key={s.storeId}>
                      <td className="px-4 py-2.5 font-medium text-gray-800 dark:text-white/90">{s.designation}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-brand-800 dark:text-white"><Money amount={s.caTotal} currency={currency} /></td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-gray-600 dark:text-gray-400"><Money amount={s.caMoyenJour} currency={currency} /></td>
                      <td className="px-4 py-2.5 text-right">
                        <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${s.tendance >= 0 ? "text-success-600 dark:text-success-400" : "text-error-600 dark:text-error-400"}`}>
                          {s.tendance >= 0 ? <ArrowUpIcon className="size-3.5" aria-hidden /> : <ArrowDownIcon className="size-3.5" aria-hidden />}
                          <span className="sr-only">{s.tendance >= 0 ? "Hausse de " : "Baisse de "}</span>
                          <Money amount={Math.abs(s.tendance)} currency={currency} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-body text-gray-600 dark:text-gray-400">
              À faire : regardez ce que fait le point de vente qui progresse et appliquez-le aux autres ; allez voir celui qui recule.
            </p>
          </>
        )}
      </Section>

      <Section title="Ce qui demande votre attention" subtitle="Problèmes repérés dans vos ventes, votre stock et votre trésorerie.">
        {!risks.length ? (
          <div className="flex items-center gap-2 text-body text-success-600 dark:text-success-400">
            <span className="h-2 w-2 rounded-full bg-success-500" aria-hidden />
            Rien à signaler sur cet exercice.
          </div>
        ) : (
          <div className="space-y-3">
            {risks.map((risk, i) => (
              <div
                key={i}
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  risk.severity === "HIGH"
                    ? "border-error-200 bg-error-50 dark:border-error-800 dark:bg-error-500/5"
                    : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-white/[0.02]"
                }`}
              >
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-body font-semibold ${
                    risk.severity === "HIGH"
                      ? "bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400"
                      : "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200"
                  }`}
                >
                  {risk.severity === "HIGH" ? "Urgent" : risk.severity === "MEDIUM" ? "À surveiller" : "Pour information"}
                </span>
                <div>
                  <p className="text-body font-medium text-gray-800 dark:text-white/90">{risk.message}</p>
                  {risk.affectedItems.length > 0 && (
                    <p className="mt-0.5 text-body text-gray-500">{risk.affectedItems.join(", ")}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Santé de votre activité" subtitle="Une note sur 100, calculée à partir de vos chiffres.">
        {!solvabilityScore ? (
          <Empty text="Pas assez de données pour calculer la note. Elle apparaît après quelques semaines de ventes." />
        ) : (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-body font-medium text-gray-600 dark:text-gray-400">Note globale</span>
                <span className="text-section font-bold tabular-nums text-brand-800 dark:text-white">{solvabilityScore.score}/100</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800" role="img" aria-label={`Note globale : ${solvabilityScore.score} sur 100`}>
                <div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: `${solvabilityScore.score}%` }} />
              </div>
              <p className="mt-2 text-body text-gray-600 dark:text-gray-400">{solvabilityScore.interpretation}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.entries(solvabilityScore.components) as [string, number][]).map(([key, val]) => (
                <div key={key} className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <p className="text-body capitalize text-gray-500">{key}</p>
                  <p className="mt-1 text-value font-bold tabular-nums text-gray-800 dark:text-white">{val}</p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${val}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-body text-gray-600 dark:text-gray-400">
              À faire : travaillez d&apos;abord sur le critère le plus bas. Cette note est indicative, elle ne remplace pas l&apos;avis d&apos;un banquier.
            </p>
            <p className="text-body italic text-gray-500">{solvabilityScore.disclaimer}</p>
          </div>
        )}
      </Section>

      <details className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <summary className="flex min-h-11 cursor-pointer items-center px-6 py-3 text-value font-semibold text-gray-800 dark:text-white/90">
          Détails techniques
        </summary>
        <div className="space-y-4 border-t border-gray-100 p-6 dark:border-gray-800">
          <p className="text-body text-gray-600 dark:text-gray-400">
            Pour les personnes qui veulent vérifier les calculs. Vous n&apos;en avez pas besoin pour utiliser les résultats ci-dessus.
          </p>
          {forecast && bestProduct && (
            <div>
              <h3 className="mb-2 text-value font-semibold text-gray-800 dark:text-white/90">Prévision des ventes : régression OLS sur 8 semaines glissantes</h3>
              <ul className="space-y-1 text-body text-gray-600 dark:text-gray-400">
                <li>Produit analysé : {bestProduct.name}</li>
                <li className="tabular-nums">R² : {(forecast.r2 * 100).toFixed(1)} % ({forecast.r2 >= 0.3 ? "modèle OLS retenu" : "moyenne mobile pondérée retenue"})</li>
                <li>Erreur résiduelle (S) : <Money amount={forecast.rmse} currency={currency} /></li>
              </ul>
            </div>
          )}
          {segmentAnalysis.segments.length > 0 && (
            <div>
              <h3 className="mb-2 text-value font-semibold text-gray-800 dark:text-white/90">Segmentation RFM (Récence, Fréquence, Montant)</h3>
            {/* ── Vérification des hypothèses ── */}
            <div className="mb-3 overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-800">
              <table className="w-full text-body">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
                    {["Vérification", "Test", "Valeur", "p", "Résultat"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium uppercase tracking-wider text-gray-400">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  <tr>
                    <td className="px-3 py-2 text-gray-600 dark:text-gray-400">Normalité des résidus</td>
                    <td className="px-3 py-2 text-gray-500">Jarque-Bera</td>
                    <td className="px-3 py-2 font-mono">{segmentAnalysis.normality.statistic.toFixed(2)}</td>
                    <td className="px-3 py-2 font-mono">
                      {segmentAnalysis.normality.method === "skipped"
                        ? "—"
                        : segmentAnalysis.normality.pValue < 0.0001
                          ? "< 0,0001"
                          : segmentAnalysis.normality.pValue.toFixed(4)}
                    </td>
                    <td className="px-3 py-2">
                      {segmentAnalysis.normality.method === "skipped" ? (
                        <span className="text-gray-500">Non testé</span>
                      ) : segmentAnalysis.normality.reject ? (
                        <span className="font-medium text-error-600 dark:text-error-400">Rejetée</span>
                      ) : (
                        <span className="font-medium text-success-600 dark:text-success-400">Non rejetée</span>
                      )}
                      {!segmentAnalysis.normality.reliable && segmentAnalysis.normality.method !== "skipped" && (
                        <span className="ml-1 text-amber-600">(moins de 20 clients)</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600 dark:text-gray-400">Homoscédasticité</td>
                    <td className="px-3 py-2 text-gray-500">Levene-BF</td>
                    <td className="px-3 py-2 font-mono">{segmentAnalysis.homoscedasticity.statistic.toFixed(2)}</td>
                    <td className="px-3 py-2 font-mono">
                      {segmentAnalysis.homoscedasticity.method === "skipped"
                        ? "—"
                        : segmentAnalysis.homoscedasticity.pValue < 0.0001
                          ? "< 0,0001"
                          : segmentAnalysis.homoscedasticity.pValue.toFixed(4)}
                    </td>
                    <td className="px-3 py-2">
                      {segmentAnalysis.homoscedasticity.method === "skipped" ? (
                        <span className="text-gray-500">Non testé</span>
                      ) : segmentAnalysis.homoscedasticity.reject ? (
                        <span className="font-medium text-error-600 dark:text-error-400">Rejetée</span>
                      ) : (
                        <span className="font-medium text-success-600 dark:text-success-400">Non rejetée</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* ── Méthode retenue ── */}
            <p className="mb-2 text-body text-gray-500 dark:text-gray-400">
              <span className="font-medium text-gray-700 dark:text-gray-200">
                Méthode :
              </span>{" "}
              {segmentAnalysis.methodReason}
            </p>

            {/* ── Résultat du test principal ── */}
            {segmentAnalysis.selectedMethod === "anova" && segmentAnalysis.anova && (
              <p className={`mb-3 text-body font-medium ${segmentAnalysis.anova.significant ? "text-success-600 dark:text-success-400" : "text-gray-500"}`}>
                ANOVA — F({segmentAnalysis.anova.dfBetween}, {segmentAnalysis.anova.dfWithin}) = {segmentAnalysis.anova.fStat},
                {" "}p = {segmentAnalysis.anova.pValue < 0.0001 ? "< 0,0001" : segmentAnalysis.anova.pValue.toFixed(4)}
                {segmentAnalysis.anova.significant
                  ? " — différence significative à α = 5 %."
                  : " — pas de différence significative à α = 5 %."}
              </p>
            )}
            {segmentAnalysis.selectedMethod === "kruskal-wallis" && segmentAnalysis.kruskalWallis && (
              <p className={`mb-3 text-body font-medium ${segmentAnalysis.kruskalWallis.significant ? "text-success-600 dark:text-success-400" : "text-gray-500"}`}>
                Kruskal-Wallis — H({segmentAnalysis.kruskalWallis.df}) = {segmentAnalysis.kruskalWallis.statistic},
                {" "}p = {segmentAnalysis.kruskalWallis.pValue < 0.0001 ? "< 0,0001" : segmentAnalysis.kruskalWallis.pValue.toFixed(4)}
                {segmentAnalysis.kruskalWallis.significant
                  ? " — différence significative à α = 5 %."
                  : " — pas de différence significative à α = 5 %."}
              </p>
            )}

            {/* ── Post-hoc (si significatif) ── */}
            {(() => {
              const posthoc =
                segmentAnalysis.anova?.posthoc.length
                  ? segmentAnalysis.anova.posthoc
                  : segmentAnalysis.kruskalWallis?.posthoc ?? [];
              const posthocLabel =
                segmentAnalysis.anova?.posthocMethod === "bonferroni-t"
                  ? "Bonferroni-t"
                  : segmentAnalysis.anova?.posthocMethod === "games-howell"
                    ? "Games-Howell"
                    : "Dunn-Bonferroni";
              if (!posthoc.length) return null;
              return (
                <div className="mb-3">
                  <p className="mb-1 text-body font-medium uppercase tracking-wider text-gray-400">
                    Comparaisons deux à deux ({posthocLabel})
                  </p>
                  <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-800">
                    <table className="w-full text-body">
                      <thead>
                        <tr className="border-b border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
                          {["Paire de segments", "Valeur", "p ajusté", "Différence"].map((h) => (
                            <th key={h} className="px-3 py-2 text-left font-medium uppercase tracking-wider text-gray-400">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {posthoc.map((p) => (
                          <tr key={p.pair.join("-")} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                            <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                              {p.pair[0]} / {p.pair[1]}
                            </td>
                            <td className="px-3 py-2 font-mono text-gray-600 dark:text-gray-400">
                              {p.statLabel} = {p.stat}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {p.pAdjusted < 0.0001 ? "< 0,0001" : p.pAdjusted.toFixed(4)}
                            </td>
                            <td className="px-3 py-2">
                              {p.significant ? (
                                <span className="font-bold text-success-600 dark:text-success-400">oui</span>
                              ) : (
                                <span className="text-gray-500">non</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* ── Avertissement de circularité ── */}
            <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-body text-amber-700 dark:border-amber-700/40 dark:bg-amber-500/10 dark:text-amber-300">
              Analyse exploratoire : la dimension monétaire (M) du segment est construite à partir du CA,
              qui est aussi la variable comparée. Ces résultats ne constituent pas une preuve prédictive
              sans séparation temporelle t0/t1.
            </p>
              <div className="overflow-x-auto">
                <table className="w-full text-body">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-gray-600 dark:border-gray-800 dark:text-gray-400">
                      <th scope="col" className="px-4 py-2 font-medium">Segment</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Écart-type du chiffre d&apos;affaires</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {segmentAnalysis.segments.map((seg) => (
                      <tr key={seg.name}>
                        <td className="px-4 py-2.5 text-gray-800 dark:text-white/90">{seg.name}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-gray-600 dark:text-gray-400"><Money amount={seg.stdDevRevenue} currency={currency} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

/* ── Sub-components ───────────────────────────────────────── */

function Section({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="border-b border-gray-100 px-6 py-4 dark:border-gray-800">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-section font-semibold text-brand-800 dark:text-white/90">{title}</h2>
            {subtitle && <p className="mt-0.5 text-body text-gray-500">{subtitle}</p>}
          </div>
          {badge && (
            <span className="ml-auto rounded-full bg-success-50 px-2.5 py-0.5 text-body font-medium text-success-700 dark:bg-success-500/10 dark:text-success-400">
              {badge}
            </span>
          )}
        </div>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="py-6 text-center text-body text-gray-500">{text}</p>
  );
}
