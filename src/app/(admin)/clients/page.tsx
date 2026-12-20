import type { Metadata } from "next";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";

import { getTenantPromotionWorkspace } from "@/actions/promotions.actions";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getClientsInsights, getCustomerRanking } from "@/lib/tenant/clients-insights";
import ClientsClient from "./ClientsClient";

export const metadata: Metadata = { title: "Clients | ELMES-TEKA" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ rank?: string; cpage?: string; csearch?: string }> }) {
  await redirectIfNoSubscription();
  try { await requireTenantSession(); } catch { redirect("/"); }
  const params = await searchParams;
  // Tenant, devise du classement et filtres revalidés côté serveur (session + cookie de devise).
  const [workspace, insights, ranking] = await Promise.all([
    getTenantPromotionWorkspace(1, ""),
    getClientsInsights(),
    getCustomerRanking({ currency: params.rank, page: Number(params.cpage) || 1, search: params.csearch ?? "" }),
  ]);
  return <ClientsClient metrics={workspace.metrics} insights={insights} ranking={ranking} />;
}
