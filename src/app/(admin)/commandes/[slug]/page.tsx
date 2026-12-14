import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getExchangeRate } from "@/lib/utils/exchange-rate";
import {
  getWorkspaceHeader,
  listSales,
} from "@/actions/workspace.actions";
import SalesClient from "./SalesClient";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const [header, sales] = await Promise.all([
    getWorkspaceHeader(slug),
    listSales(slug, Number(sp.page) || 1, sp.search ?? "", sp.status ?? ""),
  ]);
  if (!header.success) redirect("/");
  const taux = Number(process.env.TAUX) || 0;
  const session = await getSession();
  const exchange = await getExchangeRate(session?.tenantId, header.data.annee.id);
  return (
    <SalesClient
      slug={slug}
      header={header.data}
      initialSales={sales.success ? sales.data : null}
      taux={taux}
      exchange={exchange}
    />
  );
}
