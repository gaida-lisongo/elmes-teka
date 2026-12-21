import type { Metadata } from "next";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";

import { getTenantPromotionWorkspace } from "@/actions/promotions.actions";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getClientsInsights } from "@/lib/tenant/clients-insights";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { getPromotionRecommendationsFor } from "@/lib/promotions/recommendations.server";
import PromotionsClient from "./PromotionsClient";

export const metadata: Metadata = { title: "Promotions | ELMES-TEKA" };

export default async function PromotionsPage({ searchParams }: { searchParams: Promise<{ page?: string; search?: string; nouvelle?: string }> }) {
  await redirectIfNoSubscription();
  try { await requireTenantSession(); } catch { redirect("/"); }
  const params = await searchParams;
  const { tenantId } = await requireTenantSession();
  const { currencies } = await getCurrencyScope();
  const [data, insights, recommendations] = await Promise.all([
    getTenantPromotionWorkspace(Number(params.page) || 1, params.search ?? ""),
    getClientsInsights(),
    getPromotionRecommendationsFor(tenantId, currencies).catch(() => []),
  ]);
  return <PromotionsClient initialData={data} insights={insights} recommendations={recommendations} search={params.search ?? ""} openNew={params.nouvelle === "1"} />;
}
