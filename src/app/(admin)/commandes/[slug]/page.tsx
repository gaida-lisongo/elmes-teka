import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import {
  getWorkspaceHeader,
  listSales,
} from "@/actions/workspace.actions";
import { getSalerSalesInsights } from "@/lib/sales/insights";
import type { Metadata } from "next";
import SalesClient from "./SalesClient";

export const metadata: Metadata = { title: "Ventes | ELMES-TEKA" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  await redirectIfNoSubscription();
  const { slug } = await params;
  const sp = await searchParams;
  // Boutique, exercice et tenant sont tous recalculés depuis la session vendeur.
  const [header, sales, insights] = await Promise.all([
    getWorkspaceHeader(slug),
    listSales(slug, Number(sp.page) || 1, sp.search ?? "", sp.status ?? ""),
    getSalerSalesInsights(slug),
  ]);
  if (!header.success) redirect("/");
  return (
    <SalesClient
      slug={slug}
      header={header.data}
      initialSales={sales.success ? sales.data : null}
      insights={insights}
      initialQuery={{ page: Number(sp.page) || 1, search: sp.search ?? "", status: sp.status ?? "" }}
    />
  );
}
