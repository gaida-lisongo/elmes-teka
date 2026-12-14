"use client";

import React from "react";
import { useRouter } from "next/navigation";

import { useExercice } from "@/context/ExerciceContext";
import { ChevronDownIcon } from "@/icons";

/**
 * Exercice dans l'en-tête. Sur une page par exercice (Liquidités, Créances,
 * Dettes), choisir un exercice ouvre la même page pour cet exercice. Ailleurs,
 * l'exercice actif est seulement rappelé.
 */
export default function ExerciceSelector() {
  const router = useRouter();
  const { exercices, current, currentSlug, pathBase } = useExercice();

  if (exercices.length === 0) return null;

  const interactive = Boolean(pathBase) && exercices.length > 1;
  const label = current?.label ?? "Exercice";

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
        value={currentSlug ?? ""}
        onChange={(event) => router.push(`/${pathBase}/${event.target.value}`)}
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
