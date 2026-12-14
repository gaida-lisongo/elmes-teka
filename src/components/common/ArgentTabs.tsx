"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { useExercice } from "@/context/ExerciceContext";

interface Tab {
  label: string;
  /** Segment d'adresse (« liquidites »). */
  base: string;
  /** Vrai si l'adresse porte le slug de l'exercice. */
  byExercice: boolean;
}

const TABS: Tab[] = [
  { label: "Liquidités", base: "liquidites", byExercice: true },
  { label: "Créances", base: "creances", byExercice: true },
  { label: "Dettes", base: "dettes", byExercice: true },
  { label: "Fonds", base: "fonds", byExercice: false },
  { label: "Immobilisations", base: "immobilisations", byExercice: false },
];

/**
 * Barre d'onglets commune aux cinq pages Argent. L'onglet actif vient de
 * l'adresse ; le slug de l'exercice courant est conservé d'un onglet à l'autre.
 */
export default function ArgentTabs({ slug }: { slug?: string | null }) {
  return (
    <Suspense fallback={null}>
      <ArgentTabsInner slug={slug} />
    </Suspense>
  );
}

function ArgentTabsInner({ slug }: { slug?: string | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { currentSlug, exercices } = useExercice();
  // Fonds et Immobilisations lisent l'exercice dans `?exercice=` : on le garde d'un onglet à l'autre.
  const querySlug = searchParams.get("exercice");
  const chosenSlug =
    querySlug && exercices.some((e) => e.slug === querySlug) ? querySlug : null;
  const exerciceSlug = slug ?? chosenSlug ?? currentSlug;

  return (
    <nav aria-label="Argent" className="mb-4 overflow-x-auto no-scrollbar">
      <ul className="flex min-w-max gap-1 border-b border-gray-200 dark:border-gray-800">
        {TABS.map((tab) => {
          const href = tab.byExercice
            ? exerciceSlug
              ? `/${tab.base}/${exerciceSlug}`
              : null
            : exerciceSlug
              ? `/${tab.base}?exercice=${encodeURIComponent(exerciceSlug)}`
              : `/${tab.base}`;
          const active =
            pathname === `/${tab.base}` || pathname.startsWith(`/${tab.base}/`);
          const classes = `-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-body font-medium whitespace-nowrap transition-colors ${
            active
              ? "border-brand-500 text-brand-500 dark:border-brand-400 dark:text-brand-400"
              : "border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          }`;
          return (
            <li key={tab.base}>
              {href ? (
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={classes}
                >
                  {tab.label}
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  title="Créez d'abord un exercice"
                  className={`${classes} cursor-not-allowed opacity-50`}
                >
                  {tab.label}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
