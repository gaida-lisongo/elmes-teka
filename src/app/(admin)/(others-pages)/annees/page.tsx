import { Tenant } from "@/lib/models/User";
import { isPlan } from "@/lib/payments/plans";
import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/auth/require-tenant";
import { getAnnees, getAnneeMetrics } from "@/actions/annees.actions";
import { getAnneesOverview } from "@/lib/tenant/organisation";
import AnneesClient from "./AnneesClient";

export const metadata = {
  title: "Exercices | ELMES-TEKA",
  description: "Gestion des exercices comptables",
};

export default async function AnneesPage(props: {
  searchParams?: Promise<{ page?: string; limit?: string; plan?: string }>;
}) {
  const session = await getTenantSession();
  if (!session) redirect("/signin");

  const sp = await props.searchParams;
  const page = parseInt(sp?.page ?? "1", 10) || 1;
  const limit = parseInt(sp?.limit ?? "12", 10) || 12;

  const [metricsResult, anneesResult, overview] = await Promise.all([
    getAnneeMetrics(),
    getAnnees(page, limit),
    // tenantId issu de la session, jamais du client.
    getAnneesOverview(session.tenantId),
  ]);

  const tenant = await Tenant.findById(session.tenantId).select("preferredPlan activeAnneeId").lean();
  const initialPlan = isPlan(sp?.plan) ? sp.plan : tenant?.preferredPlan ?? "STARTER";
  const activeAnneeId = tenant?.activeAnneeId?.toString() ?? null;

  return (
    <AnneesClient
      initialPlan={initialPlan}
      openCreate={isPlan(sp?.plan)}
      initialData={anneesResult.success ? anneesResult.data : null}
      initialMetrics={metricsResult.success ? metricsResult.data : null}
      overview={overview}
      currentPage={page}
      currentLimit={limit}
      activeAnneeId={activeAnneeId}
    />
  );
}
