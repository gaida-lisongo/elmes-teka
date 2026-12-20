"use client";

import React, { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { logoutUser } from "@/actions/auth.actions";
import { CurrencyToggleButton } from "@/components/common/CurrencyToggleButton";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { cx } from "@/components/console/ui";
import ExerciceSelector from "@/components/header/ExerciceSelector";
import NotificationDropdown from "@/components/header/NotificationDropdown";
import SupportTicketButton from "@/components/header/SupportTicketButton";
import UserDropdown from "@/components/header/UserDropdown";
import { useAdminShell } from "@/context/AdminShellContext";
import { useSidebar } from "@/context/SidebarContext";
import { ShellLogo, SidebarNav, type MenuAppSection } from "@/layout/AppSidebar";

function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 4h2a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-2M10 8l-4 4 4 4M6 12h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const roundBtn =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-gray-700 shadow-[0_1px_2px_rgba(16,43,80,0.08)] transition hover:text-brand-600 dark:bg-white/[0.08] dark:text-white";

/**
 * Barre haute de l'espace Tenant / Vendeur, posée sur le fond teinté (pas de bordure).
 * Bureau : bouton de repli du rail à gauche, contrôles ronds à droite (exercice, devise,
 * thème, support, notifications, compte). Sous 1024 px : logo + hamburger, qui déroule
 * un panneau avec la navigation, l'exercice, la devise, le thème et la déconnexion.
 */
export default function AppHeader({ menuApp }: { menuApp: MenuAppSection[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const { toggleSidebar, isExpanded } = useSidebar();
  const { account, user } = useAdminShell();
  const isTenant = account.type === "TENANT";
  // Le panneau retient la page où il a été ouvert : il se referme de lui-même au changement de page.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === pathname;
  const [isPending, startTransition] = useTransition();

  function handleLogout() {
    startTransition(async () => {
      await logoutUser();
      router.push("/signin");
      router.refresh();
    });
  }

  const subtitle = isTenant ? account.designation || "Entrepreneur" : account.storeDesignation || "Vendeur";

  return (
    <header className="sticky top-0 z-40 bg-[#F3F6FB]/75 backdrop-blur-md dark:bg-[#0A1526]/75">
      <div className="relative flex h-[76px] items-center gap-3 px-3 sm:px-6 lg:px-8">
        {/* Bureau : repli du rail */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isExpanded ? "Replier le menu" : "Déplier le menu"}
          className={cx(roundBtn, "hidden lg:flex")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7h16M4 12h10M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>

        {/* Mobile : logo */}
        <div className="lg:hidden">
          <ShellLogo />
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            {isTenant && <ExerciceSelector />}
            <div className="hidden xl:block">
              <CurrencyToggleButton />
            </div>
            <ThemeToggleButton />
            <SupportTicketButton />
          </div>
          <NotificationDropdown />
          <div className="hidden lg:block">
            <UserDropdown />
          </div>

          {/* Hamburger (mobile / tablette) */}
          <button
            type="button"
            onClick={() => setOpenOn(open ? null : pathname)}
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            className={cx(roundBtn, "lg:hidden")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {open ? (
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>

        {open && (
          <>
            <div className="fixed inset-0 top-[76px] z-40 bg-brand-950/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpenOn(null)} />
            <div className="platform-rise absolute inset-x-3 top-[calc(100%+4px)] z-50 max-h-[calc(100dvh-92px)] overflow-y-auto rounded-[28px] bg-white p-3 shadow-[0_30px_70px_-20px_rgba(16,43,80,0.45)] dark:bg-gray-900 dark:ring-1 dark:ring-white/10 sm:inset-x-6 lg:hidden">
              <div className="mb-3 flex items-center gap-3 rounded-2xl bg-brand-25 p-3 dark:bg-white/[0.04]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-800 text-sm text-white">
                  {user.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (user.pseudo?.[0] ?? "?").toUpperCase()
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm text-gray-900 dark:text-white">{user.pseudo}</p>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
                </div>
              </div>

              <SidebarNav menuApp={menuApp} />

              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                {isTenant && <ExerciceSelector />}
                <CurrencyToggleButton />
                <ThemeToggleButton />
                <SupportTicketButton />
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isPending}
                className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] text-error-600 transition hover:bg-error-50 disabled:opacity-60 dark:text-error-400 dark:hover:bg-error-500/10"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-error-50 dark:bg-error-500/10">
                  <LogoutIcon />
                </span>
                {isPending ? "Déconnexion…" : "Déconnexion"}
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
