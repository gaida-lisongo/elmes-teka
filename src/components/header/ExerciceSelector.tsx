"use client";

import React, { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useExercice } from "@/context/ExerciceContext";
import { ChevronDownIcon } from "@/icons";

/** Pages qui lisent l'exercice dans `?exercice=slug` (adresse sans slug). */
const QUERY_PAGES = [
  "/fonds",
  "/immobilisations",
  "/comptabilite/journal",
  "/comptabilite/cloture",
];

/**
 * Exercice dans l'en-tête. Sur une page par exercice (Liquidités, Créances,
 * Dettes), choisir un exercice ouvre la même page pour cet exercice. Sur
 * Fonds, Immobilisations, Journal et Clôture, le choix est porté par
 * `?exercice=slug`. Ailleurs, l'exercice actif est seulement rappelé.
 */
export default function ExerciceSelector() {
  return (
    <Suspense fallback={null}>
      <ExerciceSelectorInner />
    </Suspense>
  );
}

function ExerciceSelectorInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { exercices, current, currentSlug, pathBase } = useExercice();

  if (exercices.length === 0) return null;

  const queryPage = QUERY_PAGES.includes(pathname);
  const querySlug = searchParams.get("exercice");
  const selectedSlug =
    queryPage && querySlug && exercices.some((e) => e.slug === querySlug)
      ? querySlug
      : currentSlug;
  const selected = exercices.find((e) => e.slug === selectedSlug) ?? current;

  const interactive = (Boolean(pathBase) || queryPage) && exercices.length > 1;
  const label = selected?.label ?? "Exercice";

  if (!interactive) {
    return (
      <span
        className="inline-flex h-11 items-center rounded-full border border-gray-200 bg-white px-4 text-body font-medium text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
        title="Exercice actif"
      >
        {label}
      </span>
    );
  }

  return (
    <div className="relative">
      <select
        aria-label="Exercice affiché"
        value={selectedSlug ?? ""}
        onChange={(event) =>
          router.push(
            queryPage
              ? `${pathname}?exercice=${encodeURIComponent(event.target.value)}`
              : `/${pathBase}/${event.target.value}`,
          )
        }
        className="h-11 appearance-none rounded-full border border-gray-200 bg-white pl-4 pr-10 text-body font-medium text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
      >
        {exercices.map((exercice) => (
          <option key={exercice.slug} value={exercice.slug}>
            {exercice.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
      />
    </div>
  );
}
