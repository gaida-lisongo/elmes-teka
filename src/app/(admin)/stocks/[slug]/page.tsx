import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import { getWorkspaceHeader, listSupplyRequests } from "@/actions/workspace.actions";
import { getSession } from "@/lib/auth/session";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requireActiveAnnee, requireSubscribedSalerSession } from "@/lib/auth/require-saler";
import { getSalerExerciseStock, getTenantExerciseStock } from "@/lib/stocks/data";
import StocksClient from "./StocksClient";
import TenantExerciseClient from "./TenantExerciseClient";

export const metadata = {
  title: "Stock de l'exercice | ELMES-TEKA",
  description: "Stock et demandes d'approvisionnement d'un exercice",
};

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
  const session = await getSession();

  /* ── Patron : toutes ses boutiques pour cet exercice, validation des demandes ── */
  if (session?.accountType === "TENANT") {
    let tenantId: string;
    try {
      tenantId = (await requireTenantSession()).tenantId;
    } catch {
      redirect("/");
    }
    const data = await getTenantExerciseStock(tenantId, slug);
    if (!data) redirect("/stocks");
    return <TenantExerciseClient data={data} />;
  }

  /* ── Vendeur : sa boutique uniquement, exercice actif et payé (contrôles existants) ── */
  const page = Math.max(1, Number(sp.page) || 1);
  const [h, d] = await Promise.all([getWorkspaceHeader(slug), listSupplyRequests(slug, page)]);
  if (!h.success) redirect("/");
  let stock: Awaited<ReturnType<typeof getSalerExerciseStock>> = { lines: [], counts: { PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 } };
  try {
    const context = await requireSubscribedSalerSession();
    const annee = await requireActiveAnnee(context, slug);
    stock = await getSalerExerciseStock(context, annee.id);
  } catch {
    redirect("/");
  }
  return <StocksClient slug={slug} header={h.data} initialData={d.success ? d.data : null} lines={stock.lines} counts={stock.counts} />;
}
