import type { Metadata } from "next";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";

import { getTenantPromotionWorkspace } from "@/actions/promotions.actions";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getClientsInsights, getCustomerRanking } from "@/lib/tenant/clients-insights";
import { getPromotionRecommendationsFor } from "@/lib/promotions/recommendations.server";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import ClientsClient from "./ClientsClient";

export const metadata: Metadata = { title: "Clients | ELMES-TEKA" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ rank?: string; cpage?: string; csearch?: string }> }) {
  await redirectIfNoSubscription();
  try { await requireTenantSession(); } catch { redirect("/"); }
  const params = await searchParams;
  // Tenant, devise du classement et filtres revalidés côté serveur (session + cookie de devise).
  const { tenantId } = await requireTenantSession();
  const { currencies } = await getCurrencyScope();
  const [workspace, insights, ranking, recos] = await Promise.all([
    getTenantPromotionWorkspace(1, ""),
    getClientsInsights(),
    getCustomerRanking({ currency: params.rank, page: Number(params.cpage) || 1, search: params.csearch ?? "" }),
    getPromotionRecommendationsFor(tenantId, currencies).catch(() => []),
  ]);
  const recoCount = recos.reduce((n, r) => n + r.recommendations.length, 0);
  return <ClientsClient metrics={workspace.metrics} insights={insights} ranking={ranking} recoCount={recoCount} />;
}
