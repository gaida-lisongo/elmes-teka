import { MoneyTotals } from "@/components/common/ArgentSummary";
import type { StoreMetric } from "@/lib/dashboard/types";

export function StoreSupervision({ stores }: { stores: StoreMetric[] }) {
  if (!stores.length) return null;
  return (
    <section
      aria-labelledby="boutiques-du-jour"
      className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
    >
      <div className="border-b border-gray-100 px-5 py-4 dark:border-gray-800 sm:px-6">
        <h2
          id="boutiques-du-jour"
          className="text-value font-semibold text-gray-800 dark:text-white/90"
        >
          Boutiques aujourd&apos;hui
        </h2>
        <p className="mt-0.5 text-body text-gray-600 dark:text-gray-400">
          Ventes et vendeurs actifs de chaque point de vente.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-body">
          <thead className="border-b border-gray-100 dark:border-gray-800">
            <tr>
              {["Boutique", "Ventes du jour", "Nombre de ventes", "Vendeurs"].map(
                (h) => (
                  <th
                    key={h}
                    scope="col"
                    className="whitespace-nowrap px-5 py-3 text-left text-body font-medium text-gray-600 dark:text-gray-400 sm:px-6"
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {stores.map((store) => {
              return (
                <tr key={store.storeId}>
                  <td className="min-h-11 px-5 py-3 font-medium text-gray-800 dark:text-white/90 sm:px-6">
                    {store.designation}
                  </td>
                  <td className="px-5 py-3 font-semibold text-gray-800 dark:text-white/90 sm:px-6">
                    <MoneyTotals lines={store.todayRevenue} emptyLabel="Aucune vente" />
                  </td>
                  <td className="px-5 py-3 tabular-nums text-gray-700 dark:text-gray-300 sm:px-6">
                    {store.todayOrderCount}
                  </td>
                  <td className="px-5 py-3 sm:px-6">
                    {store.activeSalersToday > 0 ? (
                      <span className="font-medium tabular-nums text-success-700 dark:text-success-400">
                        {store.activeSalersToday}{" "}
                        {store.activeSalersToday > 1 ? "actifs" : "actif"}
                      </span>
                    ) : (
                      <span className="text-gray-500 dark:text-gray-400">
                        Aucun actif
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
