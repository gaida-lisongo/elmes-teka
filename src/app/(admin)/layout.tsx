import { redirect } from "next/navigation";
import { Outfit } from "next/font/google";
import type { Types } from "mongoose";

import { AdminShellProvider } from "@/context/AdminShellContext";
import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import { CurrencyProvider } from "@/context/CurrencyContext";
import AdminLayoutClient from "@/layout/AdminLayoutClient";
import type { MenuAppSection, NavItem } from "@/layout/AppSidebar";
import type { Plan } from "@/lib/payments/plans";
import { getSubscriptionState } from "@/lib/payments/subscription-access";
import { getPreferredCurrency } from "@/lib/utils/currency-server";

function formatAnneeLabel(debut: Date, fin: Date): string {
  const from = debut.getFullYear();
  const to = fin.getFullYear();
  return from === to ? `Exercice ${from}` : `${from} - ${to}`;
}

/** Libellé de l'en-tête : « Exercice 2026 », jamais « 2026 - 2026 ». */
function exerciceLabel(debut: Date, fin: Date): string {
  const from = debut.getFullYear();
  const to = fin.getFullYear();
  return from === to ? `Exercice ${from}` : `Exercice ${from}-${to}`;
}

/*
 * Police géométrique Outfit (fallback officiel de DESIGN-SYSTEM.md), comme la console admin :
 * ses graisses fines (300/400) donnent les grands chiffres légers du kit console.
 * La classe `platform-console` apporte le fond, les chiffres tabulaires et la cible des Drawers.
 */
const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600"], display: "swap" });

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const shell = await getAdminShellAccount();

  if (!shell) {
    redirect("/signin");
  }

  const annees = shell.account.tenantId
    ? await Annee.find({
        tenantId: shell.account.tenantId,
        status: "ACTIVE",
      })
        .select("_id debut fin slug")
        .sort({ debut: -1 })
        .lean()
    : [];

  // Résoudre l'exercice actif pour les menus conditionnels (tenant uniquement)
  let activePlan: Plan | null = null;
  let activeAnneeIdForShell: string | null = null;
  if (shell.account.type === "TENANT" && shell.account.tenantId) {
    const tenantDoc = await Tenant.findById(shell.account.tenantId)
      .select("activeAnneeId")
      .lean();

    let activeAnneeId: Types.ObjectId | null =
      (tenantDoc?.activeAnneeId as Types.ObjectId | null | undefined) ?? null;

    activeAnneeIdForShell = activeAnneeId?.toString() ?? null;

    // Fallback : dernier exercice ACTIVE+PAID si activeAnneeId non défini
    if (!activeAnneeId) {
      const fallback = await Annee.findOne({
        tenantId: shell.account.tenantId,
        status: "ACTIVE",
        "provider.status": "PAID",
      })
        .select("_id plan")
        .sort({ fin: -1 })
        .lean();
      activeAnneeId = fallback?._id ?? null;
      activeAnneeIdForShell = activeAnneeId?.toString() ?? null;
      if (fallback) activePlan = fallback.plan as Plan;
    } else {
      const activeAnnee = await Annee.findById(activeAnneeId)
        .select("plan")
        .lean();
      if (activeAnnee) activePlan = activeAnnee.plan as Plan;
    }
  }

  // État d'abonnement calculé une seule fois : sans exercice payé et en cours, seule la configuration reste ouverte.
  const subscribed = shell.account.tenantId
    ? (await getSubscriptionState(shell.account.tenantId)).active
    : false;
  const locked = !subscribed;

  const exercices = annees.map((annee) => ({
    slug: annee.slug,
    label: exerciceLabel(annee.debut, annee.fin),
  }));
  const activeSlug =
    annees.find((annee) => annee._id.toString() === activeAnneeIdForShell)
      ?.slug ??
    annees[0]?.slug ??
    null;

  // Menu gestionnaire : 6 groupes. Les pages par exercice pointent vers
  // l'exercice actif ; la barre latérale les redirige vers l'exercice courant.
  const argentItems: NavItem[] = [];
  if (activeSlug || locked) {
    argentItems.push(
      {
        icon: "dollar",
        name: "Liquidités",
        path: `/liquidites/${activeSlug ?? ""}`,
        exerciceBase: "/liquidites",
        activePrefix: "/liquidites",
      },
      {
        icon: "list",
        name: "Créances",
        path: `/creances/${activeSlug ?? ""}`,
        exerciceBase: "/creances",
        activePrefix: "/creances",
      },
      {
        icon: "table",
        name: "Dettes",
        path: `/dettes/${activeSlug ?? ""}`,
        exerciceBase: "/dettes",
        activePrefix: "/dettes",
      },
    );
  }
  argentItems.push(
    { icon: "pie", name: "Fonds", path: "/fonds", activePrefix: "/fonds" },
    {
      icon: "box",
      name: "Immobilisations",
      path: "/immobilisations",
      activePrefix: "/immobilisations",
    },
  );

  const bilanItems: NavItem[] = [
    {
      icon: "calendar",
      name: "Journal",
      path: "/comptabilite/journal",
      activePrefix: "/comptabilite/journal",
    },
    {
      icon: "task",
      name: "Clôture",
      path: "/comptabilite/cloture",
      activePrefix: "/comptabilite/cloture",
    },
  ];
  if (activePlan === "BUSINESS" || activePlan === "PREMIUM") {
    bilanItems.push({
      icon: "bolt",
      name: "Analyses",
      path: "/intelligence",
      activePrefix: "/intelligence",
    });
  }

  const tenantMenuSections: MenuAppSection[] = [
    {
      menuType: "Aujourd’hui",
      plainTitle: true,
      navItems: [
        { icon: "grid", name: "Tableau de bord", path: "/dashboard", activePrefix: "/dashboard" },
      ],
    },
    {
      menuType: "Catalogue",
      plainTitle: true,
      navItems: [
        { icon: "page", name: "Articles", path: "/products", activePrefix: "/products" },
        { icon: "boxCube", name: "Stocks", path: "/stocks", activePrefix: "/stocks" },
      ],
    },
    {
      menuType: "Équipe",
      plainTitle: true,
      navItems: [
        { icon: "folder", name: "Points de vente", path: "/stores", activePrefix: "/stores" },
        { icon: "user", name: "Agents", path: "/agents", activePrefix: "/agents" },
      ],
    },
    {
      menuType: "Clients",
      plainTitle: true,
      navItems: [
        { icon: "group", name: "Clients", path: "/clients", activePrefix: "/clients" },
      ],
    },
    { menuType: "Argent", plainTitle: true, navItems: argentItems },
    { menuType: "Bilan", plainTitle: true, navItems: bilanItems },
    {
      menuType: "Compte",
      plainTitle: true,
      navItems: [
        { icon: "calendar", name: "Exercices et plan", path: "/annees", activePrefix: "/annees" },
        { icon: "user", name: "Profil", path: "/profile", activePrefix: "/profile" },
      ],
    },
  ];

  // Entrées dépendant d'un exercice payé : désactivées (cadenas) et renvoyées vers le choix du plan.
  const lockedMenuTypes = new Set(["Clients", "Argent", "Bilan"]);
  const lockNav = (nav: NavItem, href: string): NavItem => ({ ...nav, locked: true, lockedHref: href });
  const lockedTenantMenu: MenuAppSection[] = locked
    ? tenantMenuSections.map((section) => ({
        ...section,
        navItems: section.navItems.map((nav) =>
          lockedMenuTypes.has(section.menuType) || nav.path === "/stocks" || nav.path === "/stores" ? lockNav(nav, "/annees") : nav,
        ),
      }))
    : tenantMenuSections;

  const salerMenu: MenuAppSection = {
    menuType: "VENDEUR",
    navItems: [
      {
        icon: "grid",
        name: "Espace de travail",
        path: "/dashboard",
      },
      {
        icon: "dollar",
        name: "Ventes",
        subItems: annees.map((annee) => ({
          name: formatAnneeLabel(annee.debut, annee.fin),
          path: `/commandes/${annee.slug}`,
        })),
      },
      {
        icon: "dollar",
        name: "Dépenses",
        subItems: annees.map((annee) => ({
          name: formatAnneeLabel(annee.debut, annee.fin),
          path: `/depenses/${annee.slug}`,
        })),
      },
      {
        icon: "box",
        name: "Stocks",
        subItems: annees.map((annee) => ({
          name: formatAnneeLabel(annee.debut, annee.fin),
          path: `/stocks/${annee.slug}`,
        })),
      },
    ],
  };

  const salerComptaMenu: MenuAppSection = {
    menuType: "COMPTABILITÉ",
    navItems: [
      {
        icon: "dollar",
        name: "Liquidités",
        subItems: annees.map((annee) => ({
          name: formatAnneeLabel(annee.debut, annee.fin),
          path: `/liquidites/${annee.slug}`,
        })),
      },
      {
        icon: "list",
        name: "Créances",
        subItems: annees.map((annee) => ({
          name: formatAnneeLabel(annee.debut, annee.fin),
          path: `/creances/${annee.slug}`,
        })),
      },
      {
        icon: "table",
        name: "Dettes",
        subItems: annees.map((annee) => ({
          name: formatAnneeLabel(annee.debut, annee.fin),
          path: `/dettes/${annee.slug}`,
        })),
      },
    ],
  };

  const lockedSalerMenu: MenuAppSection[] = [salerMenu, salerComptaMenu].map((section) => ({
    ...section,
    navItems: section.navItems.map((nav) =>
      nav.path === "/dashboard"
        ? nav
        : lockNav({ ...nav, path: "/dashboard", subItems: undefined }, "/dashboard"),
    ),
  }));

  const menuApp: MenuAppSection[] =
    shell.account.type === "TENANT"
      ? lockedTenantMenu
      : locked
        ? lockedSalerMenu
        : [salerMenu, salerComptaMenu];

  const preferredCurrency = await getPreferredCurrency();

  return (
    <AdminShellProvider value={shell}>
      <CurrencyProvider initialPreference={preferredCurrency}>
        <div className={`${outfit.className} platform-console min-h-screen`}>
          <AdminLayoutClient
            menuApp={menuApp}
            exercices={shell.account.type === "TENANT" ? exercices : []}
            activeSlug={shell.account.type === "TENANT" ? activeSlug : null}
          >
            {children}
          </AdminLayoutClient>
        </div>
      </CurrencyProvider>
    </AdminShellProvider>
  );
}
