import Money from "@/components/common/Money";
import { isCurrency } from "@/lib/utils/money";
import type { TopClientItem } from "@/lib/dashboard/types";

export function TopClients({ clients }: { clients: TopClientItem[] }) {
  return (
    <section
      aria-labelledby="top-clients"
      className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
    >
      <div className="border-b border-gray-100 px-5 py-4 dark:border-gray-800 sm:px-6">
        <h2
          id="top-clients"
          className="text-value font-semibold text-gray-800 dark:text-white/90"
        >
          Meilleurs clients
        </h2>
        <p className="mt-0.5 text-body text-gray-600 dark:text-gray-400">
          Les 5 qui ont le plus acheté.
        </p>
      </div>
      {!clients.length ? (
        <p className="px-5 py-10 text-center text-body text-gray-600 dark:text-gray-400">
          Aucune vente à un client enregistré pour le moment.
        </p>
      ) : (
        <ol className="divide-y divide-gray-100 dark:divide-gray-800">
          {clients.map((client, i) => (
            <li
              key={`${client.clientId}-${i}`}
              className="flex min-h-11 items-center gap-3 px-5 py-3 sm:px-6"
            >
              <span className="w-5 shrink-0 text-body tabular-nums text-gray-500">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium text-gray-800 dark:text-white/90">
                  {client.name}
                </p>
                <p className="text-body text-gray-600 dark:text-gray-400">
                  {client.phone || "Sans téléphone"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-body font-semibold text-gray-800 dark:text-white/90">
                  {isCurrency(client.currency) ? (
                    <Money amount={client.totalRevenue} currency={client.currency} />
                  ) : (
                    `${client.totalRevenue} ${client.currency}`
                  )}
                </p>
                <p className="text-body tabular-nums text-gray-600 dark:text-gray-400">
                  {client.orderCount} commande{client.orderCount !== 1 ? "s" : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
