"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutPlatformAdmin } from "@/actions/platform.actions";
import { CurrencyToggleButton } from "@/components/common/CurrencyToggleButton";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { cx } from "@/components/platform/ui";
import { CalenderIcon, ChatIcon, DollarLineIcon, GridIcon, GroupIcon, PlugInIcon } from "@/icons";

const ITEMS = [
  { href: "/platform", label: "Supervision", icon: GridIcon },
  { href: "/platform/tenants", label: "Comptes", icon: GroupIcon },
  { href: "/platform/paiements", label: "Paiements", icon: DollarLineIcon },
  { href: "/platform/tickets", label: "Tickets", icon: ChatIcon },
  { href: "/platform/partenaires", label: "Partenaires", icon: PlugInIcon },
  { href: "/platform/evenements", label: "Événements", icon: CalenderIcon },
];

function isActive(pathname: string | null, href: string): boolean {
  return href === "/platform" ? pathname === href : !!pathname?.startsWith(href);
}

function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 4h2a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-2M10 8l-4 4 4 4M6 12h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Barre supérieure de la console : logo à gauche, navigation en pilules au centre
 * (plateau blanc, pilule active pleine), contrôles ronds et menu du compte à droite.
 * Sous 1024 px : bouton hamburger qui déroule un panneau (navigation, devise, déconnexion).
 */
export default function PlatformNav({ email }: { email: string }) {
  const pathname = usePathname();
  // Chaque menu retient la page où il a été ouvert : il se referme de lui-même au changement de page.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [accountOn, setAccountOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === pathname;
  const account = accountOn !== null && accountOn === pathname;
  const setOpen = (v: boolean | ((prev: boolean) => boolean)) => setOpenOn((typeof v === "function" ? v(open) : v) ? pathname : null);
  const setAccount = (v: boolean | ((prev: boolean) => boolean)) => setAccountOn((typeof v === "function" ? v(account) : v) ? pathname : null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!account) return;
    const onDown = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOn(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAccountOn(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [account]);

  const letter = (email[0] ?? "A").toUpperCase();

  return (
    <div className="relative grid grid-cols-[1fr_auto] items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
      {/* Logo */}
      <Link href="/platform" className="flex w-fit shrink-0 items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_1px_2px_rgba(16,43,80,0.06)] dark:bg-white/[0.06]">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-25 dark:bg-white/10">
          <Image src="/images/logo/symbole-couleur.svg" alt="" width={26} height={26} priority />
        </span>
        <span className="leading-tight">
          <span className="block text-[15px] font-medium text-gray-900 dark:text-white">ELMES-TEKA</span>
          <span className="block text-[11px] text-gray-500 dark:text-gray-400">Console plateforme</span>
        </span>
      </Link>

      {/* Navigation bureau */}
      <nav aria-label="Modules" className="hidden lg:block">
        <ul className="flex items-center gap-1 rounded-full bg-white/80 p-1.5 shadow-[0_1px_2px_rgba(16,43,80,0.06)] backdrop-blur dark:bg-white/[0.06]">
          {ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex h-10 items-center rounded-full px-4 text-[15px] transition-all duration-200 xl:px-5",
                    active
                      ? "bg-brand-500 text-white shadow-[0_8px_18px_-8px_rgba(18,74,153,0.7)]"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white"
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Contrôles droite */}
      <div className="flex items-center justify-end gap-2">
        <div className="hidden xl:block">
          <CurrencyToggleButton />
        </div>
        <div className="hidden sm:block">
          <ThemeToggleButton />
        </div>

        {/* Compte (bureau) */}
        <div ref={accountRef} className="relative hidden lg:block">
          <button
            type="button"
            onClick={() => setAccount((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={account}
            aria-label="Menu du compte"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-800 text-[15px] font-medium text-white ring-4 ring-white transition hover:scale-105 dark:ring-white/10"
          >
            {letter}
          </button>
          {account && (
            <div role="menu" className="absolute right-0 top-[calc(100%+10px)] z-50 w-72 overflow-hidden rounded-3xl bg-white p-2 shadow-[0_24px_60px_-20px_rgba(16,43,80,0.35)] ring-1 ring-gray-100 dark:bg-gray-900 dark:ring-white/10">
              <div className="flex items-center gap-3 rounded-2xl bg-brand-25 p-3 dark:bg-white/[0.04]">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-800 text-white">{letter}</span>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Administrateur plateforme</p>
                  <p className="truncate text-sm text-gray-900 dark:text-white">{email}</p>
                </div>
              </div>
              <div className="p-2 xl:hidden">
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">Monnaie de travail</p>
                <CurrencyToggleButton />
              </div>
              <form action={logoutPlatformAdmin} className="mt-1">
                <button type="submit" role="menuitem" className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-sm text-error-600 transition hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10">
                  <LogoutIcon />
                  Déconnexion
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Hamburger (mobile / tablette) */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={open}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-800 shadow-[0_1px_2px_rgba(16,43,80,0.08)] dark:bg-white/[0.08] dark:text-white lg:hidden"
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
          <div className="fixed inset-0 z-40 bg-brand-950/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)} />
          <div className="platform-rise absolute inset-x-0 top-[calc(100%+12px)] z-50 overflow-hidden rounded-[28px] bg-white p-2 shadow-[0_30px_70px_-20px_rgba(16,43,80,0.45)] dark:bg-gray-900 dark:ring-1 dark:ring-white/10 lg:hidden">
            <nav aria-label="Modules">
              {ITEMS.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[15px] transition",
                      active ? "bg-brand-500 text-white" : "text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-white/[0.05]"
                    )}
                  >
                    <span className={cx("flex h-9 w-9 items-center justify-center rounded-full [&_svg]:h-[18px] [&_svg]:w-[18px]", active ? "bg-white/15" : "bg-gray-100 text-gray-500 dark:bg-white/[0.06] dark:text-gray-300")}>
                      <Icon />
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
              <CurrencyToggleButton />
              <div className="sm:hidden">
                <ThemeToggleButton />
              </div>
            </div>
            <div className="mt-2 flex items-center gap-3 px-3 py-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-800 text-sm text-white">{letter}</span>
              <p className="min-w-0 flex-1 truncate text-sm text-gray-600 dark:text-gray-300">{email}</p>
            </div>
            <form action={logoutPlatformAdmin}>
              <button type="submit" className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] text-error-600 transition hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-error-50 dark:bg-error-500/10">
                  <LogoutIcon />
                </span>
                Déconnexion
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
