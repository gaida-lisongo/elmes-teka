import Money from "@/components/common/Money";
import type { DashboardData } from "@/lib/dashboard/types";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import { totalsByCurrency, type CurrencyPreference } from "@/lib/utils/money";

function plural(count: number, one: string, many: string) {
  return count > 1 ? many : one;
}

/** Chiffre du jour : les ventes dominent, dépenses et résultat restent en retrait. */
export function EcommerceMetrics({
  today,
  preference,
}: {
  today: DashboardData["today"];
  preference: CurrencyPreference;
}) {
  // Résultat par devise présente (recettes moins charges), jamais une somme croisée.
  const net = totalsByCurrency(
    [
      ...today.revenue.totals,
      ...today.expenses.totals.map((line) => ({ ...line, amount: -line.amount })),
    ],
    preference,
  );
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
            <MoneyTotals lines={today.revenue.totals} />
          </p>
          <p className="mt-1 text-body tabular-nums text-gray-600 dark:text-gray-400">
            {salesCount === 0
              ? "Aucune vente enregistrée pour le moment."
              : `${salesCount} ${plural(salesCount, "vente enregistrée", "ventes enregistrées")} aujourd'hui`}
          </p>
        </div>

        <dl className="grid grid-cols-1 gap-6 border-t border-gray-100 pt-5 dark:border-gray-800 sm:grid-cols-2 lg:gap-10 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <div>
            <dt className="text-body text-gray-600 dark:text-gray-400">
              Dépenses du jour
            </dt>
            <dd className="mt-1 text-value font-semibold text-gray-800 dark:text-white/90">
              <MoneyTotals lines={today.expenses.totals} />
            </dd>
            <dd className="text-body tabular-nums text-gray-600 dark:text-gray-400">
              {expenseCount} {plural(expenseCount, "dépense", "dépenses")}
            </dd>
          </div>
          <div>
            <dt className="text-body text-gray-600 dark:text-gray-400">
              Résultat du jour
            </dt>
            <dd className="mt-1 flex flex-col text-value font-semibold">
              {net.length === 0 && (
                <span className="text-gray-800 dark:text-white/90">Aucun montant</span>
              )}
              {net.map((t) => (
                <span
                  key={t.currency}
                  className={
                    t.amount >= 0
                      ? "text-success-700 dark:text-success-400"
                      : "text-error-600 dark:text-error-400"
                  }
                >
                  {t.amount < 0 && "−"}
                  <Money amount={Math.abs(t.amount)} currency={t.currency} />
                  <span className="sr-only">{t.amount >= 0 ? " de bénéfice" : " de déficit"}</span>
                </span>
              ))}
            </dd>
            <dd className="text-body text-gray-600 dark:text-gray-400">
              Recettes moins charges
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
