import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getSubscriptionState } from "@/lib/payments/subscription-access";
import { hasPlanFeature } from "@/lib/payments/plans";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { buildTenantDossier, parseRate } from "@/lib/credit/dossier";
import { resolveExercice } from "@/lib/utils/exercice-param";
import FinancementClient from "./FinancementClient";
import FinancementInvite from "./FinancementInvite";
import PartnersSection from "./PartnersSection";
import { listShowcasePartners, listTenantShares } from "@/actions/partner-sharing.actions";

export const metadata: Metadata = { title: "Financement | ELMES-TEKA" };

/*
 * Dossier de financement : le tenant vient de la session, jamais de l'adresse. Seuls le taux
 * de change (?rate=) et la devise d'analyse (préférence, USD si « Toutes ») sont réglables.
 */
export default async function FinancementPage({ searchParams }: { searchParams: Promise<{ rate?: string | string[] }> }) {
  let tenantId: string;
  try {
    ({ tenantId } = await requireTenantSession());
  } catch {
    redirect("/");
  }
  const sp = await searchParams;
  const preference = await getPreferredCurrency();
  const currency = preference === "CDF" ? "CDF" : "USD";
  const usdCdfRate = parseRate(Array.isArray(sp.rate) ? sp.rate[0] : sp.rate);

  // Business et Premium seulement : aucun calcul n'est lancé pour un Starter.
  const subscription = await getSubscriptionState(tenantId);
  if (!hasPlanFeature(subscription.plan, "advancedReports")) return <FinancementInvite />;

  const [{ dossier, household }, annee, showcase, tenantShares] = await Promise.all([
    buildTenantDossier(tenantId, { currency, usdCdfRate }),
    resolveExercice(tenantId),
    listShowcasePartners(),
    listTenantShares(),
  ]);

  return (
    <>
      <FinancementClient
        dossier={dossier}
        household={household}
        canExport
        anneeId={annee?._id.toString() ?? null}
        demandes={
          showcase.success && tenantShares.success ? (
            <PartnersSection
              tenantId={tenantId}
              partners={showcase.data.partners}
              annees={showcase.data.annees}
              shares={tenantShares.data.shares}
              log={tenantShares.data.log}
            />
          ) : null
        }
      />
    </>
  );
}
