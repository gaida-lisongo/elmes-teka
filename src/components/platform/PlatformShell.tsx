"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalenderIcon, CloseIcon, DollarLineIcon, GridIcon, GroupIcon, ListIcon, ShootingStarIcon } from "@/icons";

const NAV = [
  { href: "/platform", label: "Vue d'ensemble", Icon: GridIcon, exact: true },
  { href: "/platform/tenants", label: "Comptes", Icon: GroupIcon },
  { href: "/platform/paiements", label: "Paiements", Icon: DollarLineIcon },
  { href: "/platform/evenements", label: "Événements", Icon: CalenderIcon },
  { href: "/platform/promos", label: "Codes promo", Icon: ShootingStarIcon },
] as const;

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const section = NAV.find((n) => !("exact" in n) && isActive(pathname, n.href));
  const isDetail = section ? pathname !== section.href : false;
  return (
    <nav aria-label="Fil d'Ariane" className="flex min-w-0 items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
      <Link href="/platform" className="shrink-0 rounded hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:text-white">
        Plateforme
      </Link>
      {section && (
        <>
          <span aria-hidden="true">/</span>
          {isDetail ? (
            <Link href={section.href} className="truncate rounded hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:text-white">
              {section.label}
            </Link>
          ) : (
            <span aria-current="page" className="truncate font-medium text-gray-800 dark:text-white/90">{section.label}</span>
          )}
        </>
      )}
      {isDetail && (
        <>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="truncate font-medium text-gray-800 dark:text-white/90">Détail</span>
        </>
      )}
    </nav>
  );
}

export default function PlatformShell({
  email,
  logoutAction,
  children,
}: {
  email: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // Le menu mobile se ferme tout seul à chaque changement de page.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const setOpen = (v: boolean) => setOpenFor(v ? pathname : null);

  const links = (
    <ul className="space-y-1">
      {NAV.map(({ href, label, Icon, ...rest }) => {
        const active = isActive(pathname, href, "exact" in rest ? rest.exact : false);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand-500 ${
                active
                  ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                  : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0 fill-current" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="lg:flex">
      {/* Navigation latérale (ordinateur) */}
      <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col dark:border-gray-800 dark:bg-gray-900">
        <div className="border-b border-gray-200 px-5 py-5 dark:border-gray-800">
          <p className="text-base font-semibold text-gray-800 dark:text-white/90">ELMES-TEKA</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Administration de la plateforme</p>
        </div>
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto p-3">{links}</nav>
        <div className="border-t border-gray-200 p-4 dark:border-gray-800">
          <p className="truncate text-xs text-gray-500 dark:text-gray-400" title={email}>{email}</p>
          <form action={logoutAction} className="mt-2">
            <button type="submit" className="w-full rounded-lg px-3 py-2 text-sm text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5">
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-gray-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6 dark:border-gray-800 dark:bg-gray-900/90">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Ouvrir le menu"
            aria-expanded={open}
            className="rounded-lg p-2 text-gray-600 ring-1 ring-gray-200 focus-visible:outline-2 focus-visible:outline-brand-500 lg:hidden dark:text-gray-300 dark:ring-gray-700"
          >
            <ListIcon className="h-5 w-5 fill-current" />
          </button>
          <Breadcrumbs pathname={pathname} />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
      </div>

      {/* Menu mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fermer le menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-72 max-w-[85%] flex-col bg-white shadow-xl dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-800">
              <p className="text-base font-semibold text-gray-800 dark:text-white/90">ELMES-TEKA</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer le menu" className="rounded-lg p-2 text-gray-500 focus-visible:outline-2 focus-visible:outline-brand-500">
                <CloseIcon className="h-5 w-5 fill-current" />
              </button>
            </div>
            <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto p-3">{links}</nav>
            <div className="border-t border-gray-200 p-4 dark:border-gray-800">
              <p className="truncate text-xs text-gray-500 dark:text-gray-400">{email}</p>
              <form action={logoutAction} className="mt-2">
                <button type="submit" className="w-full rounded-lg px-3 py-2.5 text-sm text-gray-700 ring-1 ring-gray-200 dark:text-gray-300 dark:ring-gray-700">
                  Se déconnecter
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
