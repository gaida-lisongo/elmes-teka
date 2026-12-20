import { getTenants, getTenantStats } from "@/lib/platform/data";
import TenantsClient from "./TenantsClient";
import StatCard from "@/components/platform/StatCard";
import { PageHeader } from "@/components/platform/ui";
import { GroupIcon, CheckCircleIcon, AlertIcon, TimeIcon } from "@/icons";

export const dynamic = "force-dynamic";

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; status?: string; subscription?: string; plan?: string }>;
}) {
  const { page = "1", q = "", status = "", subscription = "", plan = "" } = await searchParams;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  const [{ rows, total, storeCounts }, stats] = await Promise.all([getTenants(pageNum, q, { status, subscription, plan }), getTenantStats()]);
  const activePercent = stats.total ? Math.round((stats.active / stats.total) * 100) : 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Supervision", href: "/platform" }, { label: "Comptes" }]}
        title="Entreprises inscrites"
        subtitle="Email, plan d'abonnement et accès de chaque entreprise cliente. Ouvrez une carte pour gérer le compte."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<GroupIcon />} iconColor="brand" label="Entreprises inscrites" value={String(stats.total)} hint="au total" />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Comptes actifs" value={String(stats.active)} hint={`${activePercent}% des comptes`} />
        <StatCard index={3} icon={<AlertIcon />} iconColor="error" label="Comptes suspendus" value={String(stats.suspended)} hint="connexion bloquée" />
        <StatCard index={4} icon={<TimeIcon />} iconColor="warning" label="En attente" value={String(stats.pending)} />
      </div>

      <TenantsClient
        key={`${pageNum}|${q}|${status}|${subscription}|${plan}`}
        rows={rows}
        total={total}
        page={pageNum}
        search={q}
        perPage={20}
        filters={{ status, subscription, plan }}
        storeCounts={storeCounts ?? {}}
      />
    </div>
  );
}
