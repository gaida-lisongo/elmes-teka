import Link from "next/link";
import { AlertIcon } from "@/icons";
import type { DashboardAlert } from "@/lib/dashboard/types";

function alertText(alert: DashboardAlert) {
  const many = alert.count > 1;
  if (alert.type === "pending_orders") {
    return `${alert.count} ${many ? "commandes en attente" : "commande en attente"} depuis plus de 24 h`;
  }
  return `${alert.count} ${many ? "demandes d'approvisionnement à valider" : "demande d'approvisionnement à valider"}`;
}

/** Ce qui demande une décision, affiché avant tous les chiffres. */
export function DashboardAlerts({
  alerts,
  supplyHref,
}: {
  alerts: DashboardAlert[];
  /** Page de validation des approvisionnements (exercice actif), si elle existe. */
  supplyHref?: string | null;
}) {
  if (!alerts.length) return null;
  return (
    <section
      aria-labelledby="a-traiter"
      className="rounded-xl border border-warning-200 bg-warning-50 dark:border-warning-500/30 dark:bg-warning-500/10"
    >
      <h2
        id="a-traiter"
        className="px-4 pt-4 text-value font-semibold text-gray-800 dark:text-white/90 sm:px-5"
      >
        À traiter
      </h2>
      <ul className="divide-y divide-warning-200 dark:divide-warning-500/20">
        {alerts.map((alert) => (
          <li
            key={alert.type}
            className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <p className="flex items-center gap-3 text-body font-medium text-gray-800 dark:text-white/90">
              <AlertIcon
                aria-hidden="true"
                className="size-5 shrink-0 text-warning-600 dark:text-warning-400"
              />
              {alertText(alert)}
            </p>
            {alert.type === "supply_requests" && supplyHref && (
              <Link
                href={supplyHref}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-5 text-body font-medium text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              >
                Valider les demandes
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
