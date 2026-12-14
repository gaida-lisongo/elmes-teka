import Money from "@/components/common/Money";
import type { StoreMetric } from "@/lib/dashboard/types";
import type { Currency } from "@/lib/utils/money";
import { sumTotals } from "./sumTotals";

export function StoreSupervision({
  stores,
  preferred,
  rate,
}: {
  stores: StoreMetric[];
  preferred: Currency;
  rate: number;
}) {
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
              const sum = sumTotals(store.todayRevenue, preferred, rate);
              return (
                <tr key={store.storeId}>
                  <td className="min-h-11 px-5 py-3 font-medium text-gray-800 dark:text-white/90 sm:px-6">
                    {store.designation}
                  </td>
                  <td className="px-5 py-3 font-semibold text-gray-800 dark:text-white/90 sm:px-6">
                    {store.todayRevenue.length === 0 ? (
                      <span className="font-normal text-gray-500">Aucune vente</span>
                    ) : (
                      <>
                        <Money amount={sum.total} currency={preferred} />
                        {sum.unconverted.map((u) => (
                          <span key={u.currency} className="ml-2 font-normal">
                            + <Money amount={u.amount} currency={u.currency} nativeOnly />
                          </span>
                        ))}
                      </>
                    )}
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
