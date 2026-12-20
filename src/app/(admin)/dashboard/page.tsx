import type { Metadata } from "next";
import { EcommerceMetrics } from "@/components/ecommerce/EcommerceMetrics";
import MonthlyTarget from "@/components/ecommerce/MonthlyTarget";
import RecentOrders from "@/components/ecommerce/RecentOrders";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import { DashboardAlerts } from "@/components/ecommerce/DashboardAlerts";
import { StoreSupervision } from "@/components/ecommerce/StoreSupervision";
import { TopClients } from "@/components/ecommerce/TopClients";
import ReferralCard from "@/components/ecommerce/ReferralCard";
import Annee from "@/lib/models/Annee";
import { getTenantSession } from "@/lib/auth/require-tenant";
import { getSession } from "@/lib/auth/session";
import EmptyState from "@/components/common/EmptyState";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { getDashboardData } from "@/lib/dashboard/data";
import { getReferralSummary } from "@/lib/payments/pricing";
import { appOrigin } from "@/lib/utils/app-url";
import PlanChoiceBanner from "@/components/ecommerce/PlanChoiceBanner";
import { getSubscriptionState } from "@/lib/payments/subscription-access";

export const metadata: Metadata = {
  title: "Tableau de bord | ELMES-TEKA",
  description: "Supervision commerciale ELMES-TEKA",
};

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
  const referral = tenantSession
    ? await getReferralSummary(tenantSession.tenantId, await appOrigin())
    : null;
  const session = await getSession();
  const tenantId = session?.tenantId;
  const preferred = await getPreferredCurrency();
  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const isTenant = data.scope === "TENANT";
  // Sans exercice payé et en cours, le gestionnaire ne voit que la configuration et le choix du plan.
  const noPlan = tenantSession ? !(await getSubscriptionState(tenantSession.tenantId)).active : false;
  const activeExercise =
    data.exercises.find((year) => year.status === "ACTIVE") ??
    data.exercises[0] ??
    null;
  const supplyHref = activeExercise ? `/stocks/${activeExercise.slug}` : null;
  // État de démarrage : ce qui manque pour pouvoir vendre, dans l'ordre du parcours.
  const missingStore = isTenant && data.stores.length === 0;
  const missingExercise = isTenant && data.exercises.length === 0;
  const starting = missingStore || missingExercise;
  // Un exercice créé à l'onboarding reste « en attente » tant que le paiement n'est pas validé.
  const pendingExercise =
    missingExercise && tenantId
      ? Boolean(await Annee.exists({ tenantId, status: "PENDING" }))
      : false;

  return (
    <div className="grid grid-cols-12 gap-4 md:gap-6">
      <DashboardRealtimeUpdater />

      <div className="col-span-12">
        <h1 className="text-page font-bold text-brand-800 dark:text-white">
          Tableau de bord
        </h1>
        <p className="mt-1 text-body text-gray-600 dark:text-gray-400">
          {today}
        </p>
      </div>

      {noPlan && (
        <div className="col-span-12">
          <PlanChoiceBanner />
        </div>
      )}

      {!noPlan && data.alerts.length > 0 && (
        <div className="col-span-12">
          <DashboardAlerts alerts={data.alerts} supplyHref={supplyHref} />
        </div>
      )}

      {noPlan ? null : starting ? (
        <div className="col-span-12 rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          {missingStore ? (
            <EmptyState
              title="Vous n'avez pas encore de boutique"
              description="Créez votre première boutique : c'est là que vos vendeurs enregistreront les ventes."
              action={{ label: "Créer ma boutique", href: "/stores" }}
            />
          ) : pendingExercise ? (
            <EmptyState
              title="Votre exercice attend son paiement"
              description="Il s'ouvrira dès que le paiement sera validé. Vous pouvez suivre ou relancer le paiement depuis la page Exercices."
              action={{ label: "Suivre le paiement", href: "/annees" }}
            />
          ) : (
            <EmptyState
              title="Aucun exercice ouvert"
              description="Ouvrez votre exercice de gestion pour pouvoir enregistrer les ventes, les dépenses et le stock."
              action={{ label: "Ouvrir mon exercice", href: "/annees" }}
            />
          )}
        </div>
      ) : (
        <div className="col-span-12">
          <EcommerceMetrics today={data.today} preference={preferred} />
        </div>
      )}

      {isTenant && !noPlan && data.stores.length > 0 && (
        <div className="col-span-12">
          <StoreSupervision stores={data.stores} />
        </div>
      )}

      {!noPlan && !starting && (
        <>
          <div className="col-span-12">
            <MonthlyTarget
              balances={data.balances}
              exercises={data.exercises}
              selected={data.selectedTargetExercise}
              ranking={data.ranking}
              scope={data.scope}
            />
          </div>

          <div
            className={
              data.topClients.length > 0
                ? "col-span-12 xl:col-span-8"
                : "col-span-12"
            }
          >
            <RecentOrders
              ranking={data.ranking}
              exercises={data.exercises}
              selected={data.selectedRankingExercise}
            />
          </div>

          {data.topClients.length > 0 && (
            <div className="col-span-12 xl:col-span-4">
              <TopClients clients={data.topClients} />
            </div>
          )}
        </>
      )}

      {referral && (
        <div className="col-span-12">
          <ReferralCard referral={referral} />
        </div>
      )}
    </div>
  );
}
