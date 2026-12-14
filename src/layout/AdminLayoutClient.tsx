"use client";

import { ExerciceProvider, type ExerciceOption } from "@/context/ExerciceContext";
import { useSidebar } from "@/context/SidebarContext";
import AppHeader from "@/layout/AppHeader";
import AppSidebar, { type MenuAppSection } from "@/layout/AppSidebar";
import Backdrop from "@/layout/Backdrop";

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
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  const mainContentMargin = isMobileOpen
    ? "ml-0"
    : isExpanded || isHovered
    ? "lg:ml-[290px]"
    : "lg:ml-[90px]";

  return (
    <ExerciceProvider exercices={exercices} activeSlug={activeSlug}>
    <div className="min-h-screen xl:flex">
      <AppSidebar menuApp={menuApp} />
      <Backdrop />
      <div
        className={`min-w-0 flex-1 transition-all duration-300 ease-in-out ${mainContentMargin}`}
      >
        <AppHeader />
        <div className="p-4 mx-auto max-w-(--breakpoint-2xl) md:p-6">
          {children}
        </div>
      </div>
    </div>
    </ExerciceProvider>
  );
}
