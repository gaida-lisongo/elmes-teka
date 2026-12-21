"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/console/ui";
import { useAdminShell } from "@/context/AdminShellContext";
import { useExercice } from "@/context/ExerciceContext";
import { useSidebar } from "@/context/SidebarContext";
import {
  BoltIcon,
  BoxCubeIcon,
  BoxIcon,
  CalenderIcon,
  ChatIcon,
  ChevronDownIcon,
  DollarLineIcon,
  FolderIcon,
  GridIcon,
  GroupIcon,
  ListIcon,
  LockIcon,
  PageIcon,
  PieChartIcon,
  PlugInIcon,
  TableIcon,
  TaskIcon,
  UserCircleIcon,
} from "@/icons";

export type MenuIconName =
  | "bolt"
  | "box"
  | "boxCube"
  | "calendar"
  | "chat"
  | "dollar"
  | "folder"
  | "grid"
  | "group"
  | "list"
  | "page"
  | "pie"
  | "plugin"
  | "table"
  | "task"
  | "user";

export type NavItem = {
  name: string;
  icon: MenuIconName;
  path?: string;
  /** Petit badge discret après le nom (ex. « Business » : fonction d'un plan supérieur). */
  badge?: string;
  /** Le lien reste actif sur les sous-adresses (ex. « /clients » pour « /clients/ABC »). */
  activePrefix?: string;
  /**
   * Page par exercice (« /liquidites »). Le lien pointe vers
   * `${exerciceBase}/${slug de l'exercice courant}` ; `path` sert de repli.
   */
  exerciceBase?: string;
  /** Entrée verrouillée (aucun plan payé) : affichée désactivée avec un cadenas. */
  locked?: boolean;
  /** Destination d'une entrée verrouillée (page de choix du plan). */
  lockedHref?: string;
  subItems?: { name: string; path: string; pro?: boolean; new?: boolean }[];
};

export type MenuAppSection = {
  menuType: string;
  navItems: NavItem[];
  /** Titre de groupe discret (menu gestionnaire). Conservé pour compatibilité. */
  plainTitle?: boolean;
};

const ICONS: Record<MenuIconName, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  bolt: BoltIcon,
  box: BoxIcon,
  boxCube: BoxCubeIcon,
  calendar: CalenderIcon,
  chat: ChatIcon,
  dollar: DollarLineIcon,
  folder: FolderIcon,
  grid: GridIcon,
  group: GroupIcon,
  list: ListIcon,
  page: PageIcon,
  pie: PieChartIcon,
  plugin: PlugInIcon,
  table: TableIcon,
  task: TaskIcon,
  user: UserCircleIcon,
};

const itemBase = "group flex min-h-11 w-full items-center gap-3 rounded-full py-1 text-[15px] transition-all duration-200";
const itemActive = "bg-brand-500 text-white shadow-[0_8px_18px_-8px_rgba(18,74,153,0.7)]";
const itemIdle = "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.06] dark:hover:text-white";

function IconBubble({ name, active }: { name: MenuIconName; active: boolean }) {
  const Icon = ICONS[name];
  return (
    <span
      className={cx(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors [&_svg]:h-[18px] [&_svg]:w-[18px]",
        active ? "bg-white/15 text-white" : "bg-gray-100/80 text-gray-500 group-hover:bg-white group-hover:text-brand-500 dark:bg-white/[0.06] dark:text-gray-300"
      )}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

/**
 * Navigation groupée de l'espace Tenant / Vendeur : titres de groupe discrets,
 * rubrique active en pilule pleine bleu confiance (même langage que la console admin).
 * Sert au rail latéral (bureau) et au panneau du hamburger (mobile).
 */
export function SidebarNav({ menuApp, collapsed = false }: { menuApp: MenuAppSection[]; collapsed?: boolean }) {
  const pathname = usePathname();
  const { currentSlug } = useExercice();
  // Sous-menus (exercices du vendeur) : ouverts d'office quand une de leurs pages est affichée.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const hrefOf = (nav: NavItem) => (nav.exerciceBase && currentSlug ? `${nav.exerciceBase}/${currentSlug}` : nav.path);
  const isNavActive = (nav: NavItem) =>
    Boolean(
      nav.path &&
        (pathname === nav.path || (nav.activePrefix && (pathname === nav.activePrefix || pathname.startsWith(`${nav.activePrefix}/`))))
    );

  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-5">
      {menuApp.map((section, si) => (
        <div key={`${section.menuType}-${si}`}>
          {collapsed ? (
            si > 0 && <div className="mx-auto mb-3 h-px w-8 bg-gray-200 dark:bg-white/10" aria-hidden="true" />
          ) : (
            <h2 className="mb-1.5 px-3 text-xs text-gray-400 dark:text-gray-500">{section.menuType}</h2>
          )}
          <ul className="flex flex-col gap-0.5">
            {section.navItems.map((nav) => {
              const key = `${si}-${nav.name}`;
              const pad = collapsed ? "justify-center px-1" : "pl-1 pr-3";

              if (nav.locked) {
                return (
                  <li key={key}>
                    <Link
                      href={nav.lockedHref ?? "/annees"}
                      aria-disabled="true"
                      title="Choisissez un plan pour débloquer cette page"
                      className={cx(itemBase, itemIdle, pad, "opacity-55")}
                    >
                      <IconBubble name={nav.icon} active={false} />
                      {!collapsed && (
                        <>
                          <span className="truncate">
                            {nav.name}
                            <span className="sr-only"> (verrouillé, choisissez un plan)</span>
                          </span>
                          <LockIcon aria-hidden="true" className="ml-auto h-4 w-4 shrink-0" />
                        </>
                      )}
                    </Link>
                  </li>
                );
              }

              if (nav.subItems) {
                const childActive = nav.subItems.some((s) => s.path === pathname);
                const open = toggled[key] ?? childActive;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => setToggled((t) => ({ ...t, [key]: !open }))}
                      aria-expanded={open}
                      title={collapsed ? nav.name : undefined}
                    aria-label={collapsed ? nav.name : undefined}
                      className={cx(itemBase, pad, childActive && !open ? itemActive : itemIdle)}
                    >
                      <IconBubble name={nav.icon} active={childActive && !open} />
                      {!collapsed && (
                        <>
                          <span className="truncate">{nav.name}</span>
                          <ChevronDownIcon aria-hidden="true" className={cx("ml-auto h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
                        </>
                      )}
                    </button>
                    {open && !collapsed && (
                      <ul className="mb-1 ml-[22px] mt-1 flex flex-col gap-0.5 border-l border-gray-200 pl-3 dark:border-white/10">
                        {nav.subItems.length === 0 && <li className="px-3 py-2 text-xs text-gray-400">Aucun exercice actif</li>}
                        {nav.subItems.map((sub) => {
                          const active = sub.path === pathname;
                          return (
                            <li key={sub.path}>
                              <Link
                                href={sub.path}
                                aria-current={active ? "page" : undefined}
                                className={cx(
                                  "flex min-h-10 items-center rounded-full px-3 text-sm transition",
                                  active ? "bg-brand-50 text-brand-600 dark:bg-brand-400/15 dark:text-brand-200" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                                )}
                              >
                                {sub.name}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              }

              if (!nav.path) return null;
              const active = isNavActive(nav);
              return (
                <li key={key}>
                  <Link
                    href={hrefOf(nav) ?? nav.path}
                    prefetch={nav.path === "/" ? false : undefined}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? nav.name : undefined}
                    aria-label={collapsed ? nav.name : undefined}
                    className={cx(itemBase, pad, active ? itemActive : itemIdle)}
                  >
                    <IconBubble name={nav.icon} active={active} />
                    {!collapsed && <span className="truncate">{nav.name}</span>}
                    {!collapsed && nav.badge && (
                      <span className={cx("ml-auto shrink-0 rounded-full px-2 py-0.5 pr-2 text-[10px] font-medium", active ? "bg-white/20 text-white" : "bg-brand-50 text-brand-600 dark:bg-brand-400/15 dark:text-brand-300")}>{nav.badge}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Logo en pilule (symbole + nom + espace), commun au rail et à la barre mobile. */
export function ShellLogo({ compact = false }: { compact?: boolean }) {
  const { account } = useAdminShell();
  return (
    <Link href="/dashboard" className="flex w-fit shrink-0 items-center gap-2.5 rounded-full py-1 pl-1 pr-3" aria-label="ELMES-TEKA, tableau de bord">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-25 dark:bg-white/10">
        <Image src="/images/logo/symbole-couleur.svg" alt="" width={26} height={26} priority />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-medium text-gray-900 dark:text-white">ELMES-TEKA</span>
          <span className="block text-[11px] text-gray-500 dark:text-gray-400">{account.type === "TENANT" ? "Espace entrepreneur" : "Espace vendeur"}</span>
        </span>
      )}
    </Link>
  );
}

/**
 * Rail latéral clair (bureau, à partir de 1024 px) : collé au bord gauche, pleine hauteur,
 * repliable en icônes seules depuis la barre haute. Sous 1024 px, la navigation passe
 * dans le panneau du hamburger (AppHeader).
 */
const AppSidebar: React.FC<{ menuApp: MenuAppSection[] }> = ({ menuApp }) => {
  const { isExpanded } = useSidebar();
  const collapsed = !isExpanded;

  return (
    <aside
      className={cx(
        "sticky top-0 z-30 hidden h-screen shrink-0 flex-col bg-white/85 shadow-[1px_0_0_rgba(16,43,80,0.05),8px_0_30px_-20px_rgba(16,43,80,0.12)] backdrop-blur transition-[width] duration-300 dark:bg-white/[0.03] dark:shadow-[1px_0_0_rgba(255,255,255,0.05)] lg:flex",
        collapsed ? "w-[84px]" : "w-[264px]"
      )}
    >
      <div className={cx("flex h-[76px] shrink-0 items-center", collapsed ? "justify-center px-2" : "px-4")}>
        <ShellLogo compact={collapsed} />
      </div>
      <div className={cx("no-scrollbar flex-1 overflow-y-auto pb-6 pt-2", collapsed ? "px-3" : "px-4")}>
        <SidebarNav menuApp={menuApp} collapsed={collapsed} />
      </div>
    </aside>
  );
};

export default AppSidebar;
