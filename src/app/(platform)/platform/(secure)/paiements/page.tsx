import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import { getPlatformAnneePayments, PAYMENTS_PER_PAGE } from "@/lib/platform/tenant-detail";
import StatCard from "@/components/platform/StatCard";
import { PageHeader } from "@/components/platform/ui";
import { AlertIcon, CheckCircleIcon, DollarLineIcon, TimeIcon } from "@/icons";
import PaiementsClient from "./PaiementsClient";

export const dynamic = "force-dynamic";

export default async function PaiementsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  await requirePlatformAdmin();
  const { status = "", q = "", page = "1" } = await searchParams;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const data = await getPlatformAnneePayments({ status, q, page: pageNum });
  const all = Object.values(data.counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Supervision", href: "/platform" }, { label: "Paiements" }]}
        title="Paiements des exercices"
        subtitle="Suivez chaque abonnement, vérifiez-le auprès de FlexPay ou validez-le à la main si le service est indisponible."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<DollarLineIcon />} label="Tous les paiements" value={String(all)} />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Payés" value={String(data.counts.PAID ?? 0)} />
        <StatCard index={3} icon={<TimeIcon />} iconColor="warning" label="En attente" value={String(data.counts.PENDING ?? 0)} />
        <StatCard index={4} icon={<AlertIcon />} iconColor="error" label="Échoués" value={String(data.counts.FAILED ?? 0)} />
      </div>
      <PaiementsClient rows={data.rows} total={data.total} counts={data.counts} page={pageNum} perPage={PAYMENTS_PER_PAGE} status={status} search={q} />
    </div>
  );
}
