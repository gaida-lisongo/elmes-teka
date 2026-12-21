import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import { getWorkspaceHeader, listExpenses } from "@/actions/workspace.actions";
import { getExpensesOverview } from "@/lib/workspace/expenses-overview";
import type { Metadata } from "next";
import ExpensesClient from "./ExpensesClient";

export const metadata: Metadata = { title: "Dépenses | ELMES-TEKA" };

/*
 * Dépenses d'un exercice : espace vendeur (requireSubscribedSalerSession dans
 * getWorkspaceHeader / listExpenses / getExpensesOverview). Un gestionnaire (tenant)
 * n'a pas de boutique assignée : getWorkspaceHeader échoue et il est renvoyé à l'accueil.
 */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  await redirectIfNoSubscription();
  const { slug } = await params;
  const sp = await searchParams;
  const [h, d, overview] = await Promise.all([
    getWorkspaceHeader(slug),
    listExpenses(slug, Number(sp.page) || 1),
    getExpensesOverview(slug),
  ]);
  if (!h.success) redirect("/");
  return (
    <ExpensesClient
      slug={slug}
      header={h.data}
      initialData={d.success ? d.data : null}
      overview={overview}
    />
  );
}
