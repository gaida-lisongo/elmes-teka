"use client";

import { createContext, useContext, useMemo } from "react";
import { usePathname } from "next/navigation";

export interface ExerciceOption {
  slug: string;
  /** « Exercice 2026 » */
  label: string;
}

/** Pages dont l'adresse porte le slug de l'exercice : `/liquidites/[slug]`, etc. */
export const EXERCICE_PAGE_BASES = ["liquidites", "creances", "dettes", "commandes", "depenses", "stocks"] as const;

interface ExerciceContextValue {
  exercices: ExerciceOption[];
  /** Slug de l'exercice actif du commerce (repli quand l'adresse n'en porte pas). */
  activeSlug: string | null;
}

const ExerciceContext = createContext<ExerciceContextValue>({
  exercices: [],
  activeSlug: null,
});

export function ExerciceProvider({
  exercices,
  activeSlug,
  children,
}: ExerciceContextValue & { children: React.ReactNode }) {
  const value = useMemo(() => ({ exercices, activeSlug }), [exercices, activeSlug]);
  return (
    <ExerciceContext.Provider value={value}>{children}</ExerciceContext.Provider>
  );
}

/**
 * Exercice courant : celui de l'adresse (`/liquidites/2026`) si elle en porte
 * un, sinon l'exercice actif du commerce, sinon le plus récent.
 */
export function useExercice() {
  const { exercices, activeSlug } = useContext(ExerciceContext);
  const pathname = usePathname();

  const [first, second] = pathname.split("/").filter(Boolean);
  const pathBase =
    first && (EXERCICE_PAGE_BASES as readonly string[]).includes(first)
      ? first
      : null;
  const pathSlug = pathBase && second ? second : null;

  const currentSlug =
    pathSlug ?? activeSlug ?? exercices[0]?.slug ?? null;
  const current = exercices.find((e) => e.slug === currentSlug) ?? null;

  return {
    exercices,
    currentSlug,
    current,
    /** Vrai si l'adresse courante est une page par exercice (le sélecteur peut naviguer). */
    pathBase: pathSlug ? pathBase : null,
  };
}
