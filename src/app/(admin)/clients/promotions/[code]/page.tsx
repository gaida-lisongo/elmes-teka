import type { Metadata } from "next";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { notFound, redirect } from "next/navigation";

import { getPromotionAudience } from "@/actions/promotions.actions";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getPromotionInsights } from "@/lib/tenant/clients-insights";
import PromotionAudienceClient from "./PromotionAudienceClient";

export const metadata: Metadata = { title: "Promotion | ELMES-TEKA" };

export default async function PromotionPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ page?: string; search?: string; cible?: string }> }) {
  await redirectIfNoSubscription();
  try { await requireTenantSession(); } catch { redirect("/"); }
  const [{ code }, query] = await Promise.all([params, searchParams]);
  const data = await getPromotionAudience(decodeURIComponent(code), Number(query.page) || 1, query.search ?? "", (query.cible ?? "").split(",").filter(Boolean));
  if (!data) notFound();
  // Utilisation mensuelle : promotion revérifiée côté serveur comme appartenant au tenant de la session.
  const insights = await getPromotionInsights(data.promotion.id);
  return <PromotionAudienceClient initialData={data} insights={insights} search={query.search ?? ""} />;
}
