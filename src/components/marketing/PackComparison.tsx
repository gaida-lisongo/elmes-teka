"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckLineIcon, ChevronDownIcon } from "@/icons";
import {
  COMPARISON_GROUPS,
  COMPARISON_NOTES,
  COMPARISON_PLANS,
  countIncluded,
  isIncluded,
  type ComparisonNote,
} from "@/lib/marketing/pack-comparison";
import { PLANS, type Plan } from "@/lib/payments/plans";

const NOTE_KEYS = Object.keys(COMPARISON_NOTES) as ComparisonNote[];
const noteNumber = (key: string) => NOTE_KEYS.indexOf(key as ComparisonNote) + 1;

/* Colonne Business légèrement teintée, comme la carte mise en avant au-dessus. */
const tint = (plan: Plan) => (plan === "BUSINESS" ? "bg-brand-25" : "bg-white");

const signupStyle: Record<Plan, string> = {
  STARTER: "border border-brand-500 text-brand-500 hover:bg-brand-50",
  BUSINESS: "bg-brand-500 text-white hover:bg-brand-600",
  PREMIUM: "bg-brand-800 text-white hover:bg-brand-900",
};

function Mark({ included }: { included: boolean }) {
  return (
    <span role="img" aria-label={included ? "Inclus" : "Non inclus"} className="inline-flex h-6 w-6 items-center justify-center">
      {included ? (
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-white">
          <CheckLineIcon aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      ) : (
        <span aria-hidden="true" className="h-0.5 w-3 rounded-full bg-gray-400" />
      )}
    </span>
  );
}

export default function PackComparison() {
  const [closed, setClosed] = useState<readonly string[]>([]);
  const toggle = (id: string) =>
    setClosed((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  return (
    <div className="-mx-3 rounded-2xl bg-white px-1 pb-4 sm:mx-0 sm:px-4">
      {/* Pas d'overflow sur les parents : l'en-tête des packs reste collé sous le menu pendant le défilement. */}
      <table className="w-full table-fixed border-separate border-spacing-0 text-left">
        <caption className="sr-only">Fonctionnalités incluses dans les packs Starter, Business et Premium</caption>
        <colgroup>
          <col />
          {COMPARISON_PLANS.map((plan) => (
            <col key={plan} className="w-[3.75rem] sm:w-32 lg:w-44" />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="sticky top-[5.25rem] z-10 rounded-tl-2xl border-b-2 border-brand-100 bg-white px-2 py-3 align-bottom text-sm font-bold text-brand-800 sm:px-3">
              Fonctionnalité
            </th>
            {COMPARISON_PLANS.map((plan) => (
              <th key={plan} scope="col" className={`sticky top-[5.25rem] z-10 border-b-2 border-brand-100 px-1 py-3 text-center align-bottom last:rounded-tr-2xl sm:px-2 ${tint(plan)}`}>
                <span className="block text-xs font-bold text-brand-800 sm:text-base">{PLANS[plan].name}</span>
                <span className="mt-1 block whitespace-nowrap text-base font-bold text-brand-500 sm:text-2xl">{PLANS[plan].annualUsd} $</span>
                <span className="block text-xs font-normal text-gray-600">par an</span>
                <Link
                  href={`/signup?plan=${plan}`}
                  aria-label={`Choisir le pack ${PLANS[plan].name}`}
                  className={`mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-full px-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 sm:text-sm ${signupStyle[plan]}`}
                >
                  Choisir
                </Link>
              </th>
            ))}
          </tr>
        </thead>

        {COMPARISON_GROUPS.map((group) => {
          const open = !closed.includes(group.id);
          return (
            <tbody key={group.id}>
              <tr>
                <th scope="rowgroup" className="border-b border-brand-100 bg-brand-50 p-0">
                  <button
                    type="button"
                    onClick={() => toggle(group.id)}
                    aria-expanded={open}
                    className="flex min-h-11 w-full items-center gap-2 px-2 py-2 text-left text-sm font-bold text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 sm:px-3"
                  >
                    <ChevronDownIcon aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "" : "-rotate-90"}`} />
                    <span className="min-w-0 break-words">{group.title}</span>
                  </button>
                </th>
                {COMPARISON_PLANS.map((plan) => (
                  <td key={plan} className="border-b border-brand-100 bg-brand-50 text-center text-xs font-bold text-brand-800">
                    {countIncluded(plan, group.features)}
                    <span className="sr-only"> fonctionnalités en {PLANS[plan].name}</span>
                  </td>
                ))}
              </tr>
              {group.features.map((feature) => (
                <tr key={feature.label} hidden={!open}>
                  <th scope="row" className="break-words border-b border-gray-100 px-2 py-3 text-sm font-normal leading-5 text-gray-800 sm:px-3">
                    {feature.label}
                    {feature.note && (
                      <sup className="ml-0.5 text-brand-500">
                        <span className="sr-only">, voir la note </span>
                        {noteNumber(feature.note)}
                      </sup>
                    )}
                  </th>
                  {COMPARISON_PLANS.map((plan) => (
                    <td key={plan} className={`border-b border-gray-100 px-1 py-3 text-center ${tint(plan)}`}>
                      {feature.values ? (
                        <span className="text-xs font-bold text-brand-800 sm:text-sm">{feature.values[plan]}</span>
                      ) : (
                        <Mark included={isIncluded(feature, plan)} />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          );
        })}

        <tfoot>
          <tr>
            <th scope="row" className="px-2 py-4 text-sm font-bold text-brand-800 sm:px-3">
              Total des fonctionnalités
            </th>
            {COMPARISON_PLANS.map((plan) => (
              <td key={plan} className={`py-4 text-center text-lg font-bold text-brand-500 ${tint(plan)}`}>
                {countIncluded(plan)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>

      <ol className="mt-2 list-decimal space-y-1 pl-7 pr-3 text-xs leading-5 text-gray-600">
        {NOTE_KEYS.map((key) => (
          <li key={key}>{COMPARISON_NOTES[key]}</li>
        ))}
      </ol>
    </div>
  );
}
