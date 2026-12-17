import { getTenants } from "@/lib/platform/data";
import TenantsClient from "./TenantsClient";

export const dynamic = "force-dynamic";

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; status?: string; subscription?: string; plan?: string }>;
}) {
  const { page = "1", q = "", status = "", subscription = "", plan = "" } = await searchParams;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  const { rows, total, storeCounts } = await getTenants(pageNum, q, { status, subscription, plan });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Comptes</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {total} entreprise{total !== 1 ? "s" : ""} {q || status || subscription || plan ? "correspondant aux filtres" : `inscrite${total !== 1 ? "s" : ""}`}
        </p>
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
