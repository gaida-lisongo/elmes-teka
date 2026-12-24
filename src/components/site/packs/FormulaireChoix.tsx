"use client";

import type { ReactNode } from "react";

/** Rien n'est envoyé : le conseil s'affiche avec les styles seuls (`:has()` dans packs.css), donc aussi sans JavaScript. */
export default function FormulaireChoix({ children }: { children: ReactNode }) {
  return (
    <form
      className="pk-choix"
      onSubmit={(e) => e.preventDefault()}
      // Le bouton « Recommencer » disparaît avec le conseil : on rend la main à la première question.
      onReset={(e) => e.currentTarget.querySelector<HTMLInputElement>("input")?.focus()}
    >
      {children}
    </form>
  );
}
