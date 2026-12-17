"use client";
import React, { useEffect, useRef, useState,useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSidebar } from "../context/SidebarContext";
import { useExercice } from "../context/ExerciceContext";
import {
  BoxIcon,
  BoxCubeIcon,
  BoltIcon,
  CalenderIcon,
  ChatIcon,
  ChevronDownIcon,
  DollarLineIcon,
  FolderIcon,
  GridIcon,
  GroupIcon,
  HorizontaLDots,
  ListIcon,
  LockIcon,
  PageIcon,
  PieChartIcon,
  PlugInIcon,
  TableIcon,
  TaskIcon,
  UserCircleIcon,
} from "../icons/index";
import SidebarWidget from "./SidebarWidget";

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
  /** Titre de groupe en 14 px, sans majuscules, éléments plus serrés (menu gestionnaire). */
  plainTitle?: boolean;
};

const defaultMenuApp: MenuAppSection[] = [
  {
    menuType: "Menu",
    navItems: [
      {
        icon: "grid",
        name: "Dashboard",
        path: "/",
      },
      {
        icon: "calendar",
        name: "Calendar",
        path: "/calendar",
      },
      {
        icon: "user",
        name: "User Profile",
        path: "/profile",
      },
      {
        name: "Forms",
        icon: "list",
        subItems: [{ name: "Form Elements", path: "/form-elements", pro: false }],
      },
      {
        name: "Tables",
        icon: "table",
        subItems: [{ name: "Basic Tables", path: "/basic-tables", pro: false }],
      },
      {
        name: "Pages",
        icon: "page",
        subItems: [
          { name: "Blank Page", path: "/blank", pro: false },
          { name: "404 Error", path: "/error-404", pro: false },
        ],
      },
    ],
  },
  {
    menuType: "Others",
    navItems: [
      {
        icon: "pie",
        name: "Charts",
        subItems: [
          { name: "Line Chart", path: "/line-chart", pro: false },
          { name: "Bar Chart", path: "/bar-chart", pro: false },
        ],
      },
      {
        icon: "boxCube",
        name: "UI Elements",
        subItems: [
          { name: "Alerts", path: "/alerts", pro: false },
          { name: "Avatar", path: "/avatars", pro: false },
          { name: "Badge", path: "/badge", pro: false },
          { name: "Buttons", path: "/buttons", pro: false },
          { name: "Images", path: "/images", pro: false },
          { name: "Videos", path: "/videos", pro: false },
        ],
      },
      {
        icon: "plugin",
        name: "Authentication",
        subItems: [
          { name: "Sign In", path: "/signin", pro: false },
          { name: "Sign Up", path: "/signup", pro: false },
        ],
      },
    ],
  },
];

const menuIcons: Record<MenuIconName, React.ReactNode> = {
  bolt: <BoltIcon />,
  box: <BoxIcon />,
  boxCube: <BoxCubeIcon />,
  calendar: <CalenderIcon />,
  chat: <ChatIcon />,
  dollar: <DollarLineIcon />,
  folder: <FolderIcon />,
  grid: <GridIcon />,
  group: <GroupIcon />,
  list: <ListIcon />,
  page: <PageIcon />,
  pie: <PieChartIcon />,
  plugin: <PlugInIcon />,
  table: <TableIcon />,
  task: <TaskIcon />,
  user: <UserCircleIcon />,
};

const AppSidebar: React.FC<{ menuApp?: MenuAppSection[] }> = ({
  menuApp = defaultMenuApp,
}) => {
  const {
    isExpanded,
    isMobileOpen,
    isHovered,
    setIsHovered,
    toggleMobileSidebar,
  } = useSidebar();
  const pathname = usePathname();
  const { currentSlug } = useExercice();

  const hrefOf = (nav: NavItem): string | undefined =>
    nav.exerciceBase && currentSlug
      ? `${nav.exerciceBase}/${currentSlug}`
      : nav.path;

  const isNavActive = (nav: NavItem): boolean =>
    Boolean(
      nav.path &&
        (pathname === nav.path ||
          (nav.activePrefix &&
            (pathname === nav.activePrefix ||
              pathname.startsWith(`${nav.activePrefix}/`))))
    );

  const renderMenuItems = (
    navItems: NavItem[],
    menuType: string,
    dense = false
  ) => (
    <ul className={`flex flex-col ${dense ? "gap-1" : "gap-4"}`}>
      {navItems.map((nav, index) => (
        <li key={nav.name}>
          {nav.locked ? (
            <Link
              href={nav.lockedHref ?? "/annees"}
              aria-disabled="true"
              title="Choisissez un plan pour débloquer cette page"
              className={`menu-item group menu-item-inactive opacity-60 ${
                !isExpanded && !isHovered ? "lg:justify-center" : "lg:justify-start"
              }`}
            >
              <span className="menu-item-icon-inactive">{menuIcons[nav.icon]}</span>
              {(isExpanded || isHovered || isMobileOpen) && (
                <>
                  <span className="menu-item-text">{nav.name}<span className="sr-only"> (verrouillé, choisissez un plan)</span></span>
                  <LockIcon aria-hidden="true" className="ml-auto h-4 w-4" />
                </>
              )}
            </Link>
          ) : nav.subItems ? (
            <button
              onClick={() => handleSubmenuToggle(index, menuType)}
              className={`menu-item group  ${
                openSubmenu?.type === menuType && openSubmenu?.index === index
                  ? "menu-item-active"
                  : "menu-item-inactive"
              } cursor-pointer ${
                !isExpanded && !isHovered
                  ? "lg:justify-center"
                  : "lg:justify-start"
              }`}
            >
              <span
                className={` ${
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? "menu-item-icon-active"
                    : "menu-item-icon-inactive"
                }`}
              >
                {menuIcons[nav.icon]}
              </span>
              {(isExpanded || isHovered || isMobileOpen) && (
                <span className={`menu-item-text`}>{nav.name}</span>
              )}
              {(isExpanded || isHovered || isMobileOpen) && (
                <ChevronDownIcon
                  className={`ml-auto w-5 h-5 transition-transform duration-200  ${
                    openSubmenu?.type === menuType &&
                    openSubmenu?.index === index
                      ? "rotate-180 text-brand-500"
                      : ""
                  }`}
                />
              )}
            </button>
          ) : (
            nav.path && (
              <Link
                href={hrefOf(nav) ?? nav.path}
                prefetch={nav.path === "/" ? false : undefined}
                aria-current={isNavActive(nav) ? "page" : undefined}
                title={!isExpanded && !isHovered ? nav.name : undefined}
                className={`menu-item group ${
                  isNavActive(nav) ? "menu-item-active" : "menu-item-inactive"
                }`}
              >
                <span
                  className={`${
                    isNavActive(nav)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {menuIcons[nav.icon]}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className={`menu-item-text`}>{nav.name}</span>
                )}
              </Link>
            )
          )}
          {nav.subItems && (isExpanded || isHovered || isMobileOpen) && (
            <div
              ref={(el) => {
                subMenuRefs.current[`${menuType}-${index}`] = el;
              }}
              className="overflow-hidden transition-all duration-300"
              style={{
                height:
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? `${subMenuHeight[`${menuType}-${index}`]}px`
                    : "0px",
              }}
            >
              <ul className="mt-2 space-y-1 ml-9">
                {nav.subItems.map((subItem) => (
                  <li key={subItem.name}>
                    <Link
                      href={subItem.path}
                      className={`menu-dropdown-item ${
                        isActive(subItem.path)
                          ? "menu-dropdown-item-active"
                          : "menu-dropdown-item-inactive"
                      }`}
                    >
                      {subItem.name}
                      <span className="flex items-center gap-1 ml-auto">
                        {subItem.new && (
                          <span
                            className={`ml-auto ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            } menu-dropdown-badge `}
                          >
                            new
                          </span>
                        )}
                        {subItem.pro && (
                          <span
                            className={`ml-auto ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            } menu-dropdown-badge `}
                          >
                            pro
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: string;
    index: number;
  } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {}
  );
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // const isActive = (path: string) => path === pathname;
   const isActive = useCallback((path: string) => path === pathname, [pathname]);

  // Tiroir mobile : se referme après un changement de page.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      if (isMobileOpen) toggleMobileSidebar();
    }
  }, [pathname, isMobileOpen, toggleMobileSidebar]);

  useEffect(() => {
    // Check if the current path matches any submenu item
    let submenuMatched = false;
    menuApp.forEach((section, sectionIndex) => {
      const menuType = `${section.menuType}-${sectionIndex}`;
      section.navItems.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              setOpenSubmenu({
                type: menuType,
                index,
              });
              submenuMatched = true;
            }
          });
        }
      });
    });

    // If no submenu item matches, close the open submenu
    if (!submenuMatched) {
      setOpenSubmenu(null);
    }
  }, [pathname,isActive, menuApp]);

  useEffect(() => {
    // Set the height of the submenu items when the submenu is opened
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (index: number, menuType: string) => {
    setOpenSubmenu((prevOpenSubmenu) => {
      if (
        prevOpenSubmenu &&
        prevOpenSubmenu.type === menuType &&
        prevOpenSubmenu.index === index
      ) {
        return null;
      }
      return { type: menuType, index };
    });
  };

  return (
    <aside
      className={`fixed mt-16 flex flex-col lg:mt-0 top-0 px-5 left-0 bg-white dark:bg-gray-900 dark:border-gray-800 text-gray-900 h-[calc(100dvh-4rem)] lg:h-screen transition-all duration-300 ease-in-out z-50 border-r border-gray-200 
        ${
          isExpanded || isMobileOpen
            ? "w-[290px]"
            : isHovered
            ? "w-[290px]"
            : "w-[90px]"
        }
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`py-8 flex  ${
          !isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
        }`}
      >
        <Link href="/" prefetch={false}>
          {isExpanded || isHovered || isMobileOpen ? (
            <>
              <Image
                className="dark:hidden"
                src="/images/logo/logo.svg"
                alt="Logo"
                width={150}
                height={40}
              />
              <Image
                className="hidden dark:block"
                src="/images/logo/logo-dark.svg"
                alt="Logo"
                width={150}
                height={40}
              />
            </>
          ) : (
            <Image
              src="/images/logo/logo-icon.svg"
              alt="Logo"
              width={32}
              height={32}
            />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar">
        <nav className="mb-6" aria-label="Menu principal">
          <div className="flex flex-col gap-4">
            {menuApp.map((section, sectionIndex) => {
              const menuType = `${section.menuType}-${sectionIndex}`;
              const isDashboard = section?.menuType == 'APPLICATION'

              return (
                <div key={menuType}>
                  {
                    isDashboard ? renderMenuItems(section.navItems, menuType) : (<>
                    <h2
                      className={`${
                        section.plainTitle
                          ? "mb-2 text-theme-sm font-medium text-gray-500 dark:text-gray-400"
                          : "mb-4 text-body uppercase text-gray-400"
                      } flex leading-[20px] ${
                        !isExpanded && !isHovered
                          ? "lg:justify-center"
                          : "justify-start"
                      }`}
                    >
                      {isExpanded || isHovered || isMobileOpen ? (
                        section.menuType
                      ) : (
                        <HorizontaLDots />
                      )}
                    </h2>
                    {renderMenuItems(section.navItems, menuType, section.plainTitle)}
                    </>
                    )
                  }
                </div>
              );
            })}
          </div>
        </nav>
        {/* {isExpanded || isHovered || isMobileOpen ? <SidebarWidget /> : null} */}
      </div>
    </aside>
  );
};

export default AppSidebar;
