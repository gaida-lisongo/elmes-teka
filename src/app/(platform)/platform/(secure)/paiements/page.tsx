import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import { getPlatformAnneePayments, PAYMENTS_PER_PAGE } from "@/lib/platform/tenant-detail";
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Paiements des exercices</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Suivez chaque abonnement, vérifiez-le auprès de FlexPay ou validez-le à la main si le service est indisponible.
        </p>
      </div>
      <PaiementsClient rows={data.rows} total={data.total} counts={data.counts} page={pageNum} perPage={PAYMENTS_PER_PAGE} status={status} search={q} />
    </div>
  );
}
