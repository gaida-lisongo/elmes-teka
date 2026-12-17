import Link from "next/link";
import { PLANS, type Plan } from "@/lib/payments/plans";

const planKeys = Object.keys(PLANS) as Plan[];

/** Bloc du tableau de bord sans abonnement : présente les plans et renvoie vers /annees (flux de paiement existant). */
export default function PlanChoiceBanner() {
  return (
    <section
      aria-labelledby="plan-choice-title"
      className="rounded-xl border border-brand-200 bg-brand-50 p-5 dark:border-brand-500/30 dark:bg-brand-500/10 md:p-6"
    >
      <h2 id="plan-choice-title" className="text-value font-semibold text-gray-800 dark:text-white/90">
        Choisissez votre plan pour activer ventes, stock, clients et bilans
      </h2>
      <p className="mt-1 max-w-2xl text-body text-gray-600 dark:text-gray-400">
        Les boutiques, le stock, les ventes, les clients et les bilans s’ouvrent avec un plan. Le personnel et les articles que vous avez déjà saisis sont conservés. Le nombre de boutiques dépend du plan que vous choisissez.
      </p>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {planKeys.map((key) => (
          <div
            key={key}
            className="flex flex-col rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <h3 className="text-body font-semibold text-gray-800 dark:text-white/90">{PLANS[key].name}</h3>
            <p className="mt-1 text-value font-bold text-brand-600 dark:text-brand-400">
              {PLANS[key].annualUsd} USD <span className="text-body font-normal text-gray-600 dark:text-gray-400">par an</span>
            </p>
            <p className="text-body text-gray-600 dark:text-gray-400">soit environ {Math.round(PLANS[key].annualUsd / 12)} USD par mois</p>
            <ul className="mt-3 flex-1 space-y-1 text-body text-gray-600 dark:text-gray-400">
              {PLANS[key].features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link
              href={`/annees?plan=${key}`}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-5 py-3 text-body font-medium text-white shadow-theme-xs transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              Choisir {PLANS[key].name}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
