import Money from "@/components/common/Money";
import type { DashboardData } from "@/lib/dashboard/types";
import type { Currency } from "@/lib/utils/money";
import { sumTotals, type SummedTotals } from "./sumTotals";

function plural(count: number, one: string, many: string) {
  return count > 1 ? many : one;
}

function Unconverted({ items }: { items: SummedTotals["unconverted"] }) {
  if (!items.length) return null;
  return (
    <p className="mt-1 text-body text-gray-500 dark:text-gray-400">
      Non converti, taux de change manquant :{" "}
      {items.map((item, i) => (
        <span key={item.currency}>
          {i > 0 && " + "}
          <Money amount={item.amount} currency={item.currency} nativeOnly />
        </span>
      ))}
    </p>
  );
}

/** Chiffre du jour : les ventes dominent, dépenses et résultat restent en retrait. */
export function EcommerceMetrics({
  today,
  preferred,
  rate,
}: {
  today: DashboardData["today"];
  preferred: Currency;
  rate: number;
}) {
  const revenue = sumTotals(today.revenue.totals, preferred, rate);
  const expenses = sumTotals(today.expenses.totals, preferred, rate);
  const net = revenue.total - expenses.total;
  const salesCount = today.revenue.transactionCount;
  const expenseCount = today.expenses.expenseCount;

  return (
    <section
      aria-labelledby="ventes-du-jour"
      className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2
            id="ventes-du-jour"
            className="text-value font-medium text-gray-600 dark:text-gray-400"
          >
            Ventes du jour
          </h2>
          <p className="mt-2 text-page font-bold leading-tight text-brand-800 dark:text-white">
            <Money amount={revenue.total} currency={preferred} />
          </p>
          <p className="mt-1 text-body tabular-nums text-gray-600 dark:text-gray-400">
            {salesCount === 0
              ? "Aucune vente enregistrée pour le moment."
              : `${salesCount} ${plural(salesCount, "vente enregistrée", "ventes enregistrées")} aujourd'hui`}
          </p>
          <Unconverted items={revenue.unconverted} />
        </div>

        <dl className="grid grid-cols-1 gap-6 border-t border-gray-100 pt-5 dark:border-gray-800 sm:grid-cols-2 lg:gap-10 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <div>
            <dt className="text-body text-gray-600 dark:text-gray-400">
              Dépenses du jour
            </dt>
            <dd className="mt-1 text-value font-semibold text-gray-800 dark:text-white/90">
              <Money amount={expenses.total} currency={preferred} />
            </dd>
            <dd className="text-body tabular-nums text-gray-600 dark:text-gray-400">
              {expenseCount} {plural(expenseCount, "dépense", "dépenses")}
            </dd>
            <Unconverted items={expenses.unconverted} />
          </div>
          <div>
            <dt className="text-body text-gray-600 dark:text-gray-400">
              Résultat du jour
            </dt>
            <dd
              className={`mt-1 text-value font-semibold ${
                net >= 0
                  ? "text-success-700 dark:text-success-400"
                  : "text-error-600 dark:text-error-400"
              }`}
            >
              {net < 0 && "−"}
              <Money amount={Math.abs(net)} currency={preferred} />
            </dd>
            <dd className="text-body text-gray-600 dark:text-gray-400">
              {net >= 0 ? "Bénéfice" : "Déficit"}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
