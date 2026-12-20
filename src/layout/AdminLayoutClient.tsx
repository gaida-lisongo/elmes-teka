"use client";

import { ExerciceProvider, type ExerciceOption } from "@/context/ExerciceContext";
import AppHeader from "@/layout/AppHeader";
import AppSidebar, { type MenuAppSection } from "@/layout/AppSidebar";

/*
 * Coque de l'espace Tenant / Vendeur, bord à bord (même langage que la console admin) :
 * fond teinté plein écran, rail latéral clair collé à gauche, aucune marge extérieure
 * ni largeur maximale ; les panneaux blancs des pages se détachent sur le fond.
 */
export default function AdminLayoutClient({
  children,
  menuApp,
  exercices = [],
  activeSlug = null,
}: {
  children: React.ReactNode;
  menuApp: MenuAppSection[];
  exercices?: ExerciceOption[];
  activeSlug?: string | null;
}) {
  return (
    <ExerciceProvider exercices={exercices} activeSlug={activeSlug}>
      <div className="flex min-h-screen bg-[#F3F6FB]/80 dark:bg-[#0A1526]/85">
        <AppSidebar menuApp={menuApp} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader menuApp={menuApp} />
          <main className="flex-1 px-3 pb-6 pt-2 sm:px-6 sm:pb-8 lg:px-8">{children}</main>
        </div>
      </div>
    </ExerciceProvider>
  );
}
