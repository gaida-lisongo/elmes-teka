"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Pusher from "pusher-js";

import { logoutUser } from "@/actions/auth.actions";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { Avatar, cx } from "@/components/console/ui";
import { BellIcon } from "@/icons";
import { SidebarNav, type MenuAppSection } from "@/layout/AppSidebar";
import { useSidebar } from "@/context/SidebarContext";

/*
 * Coque de l'espace Partenaire (IF/IMF) : même langage que l'espace Tenant (rail clair,
 * barre haute sur fond teinté), mais sans rien du tenant : aucun exercice, aucune devise
 * globale, aucun accès aux pages commerçant. Le canal privé `private-partner-{id}` apporte
 * les notifications en direct (nouvelle demande, révocation).
 */

const roundBtn =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-gray-700 shadow-[0_1px_2px_rgba(16,43,80,0.08)] transition hover:text-brand-600 dark:bg-white/[0.08] dark:text-white";

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/partenaire" className="flex w-fit shrink-0 items-center gap-2.5 rounded-full py-1 pl-1 pr-3" aria-label="ELMES-TEKA, espace partenaire">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-25 dark:bg-white/10">
        <Image src="/images/logo/symbole-couleur.svg" alt="" width={26} height={26} priority />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-medium text-gray-900 dark:text-white">ELMES-TEKA</span>
          <span className="block text-[11px] text-gray-500 dark:text-gray-400">Espace partenaire</span>
        </span>
      )}
    </Link>
  );
}

export default function PartnerShell({
  partnerId,
  institutionName,
  email,
  pendingCount,
  children,
}: {
  partnerId: string;
  institutionName: string;
  email: string;
  pendingCount: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isExpanded, toggleSidebar } = useSidebar();
  const collapsed = !isExpanded;
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === pathname;
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const menu: MenuAppSection[] = [
    {
      menuType: "Aujourd’hui",
      plainTitle: true,
      navItems: [
        { icon: "grid", name: "Tableau de bord", path: "/partenaire" },
        { icon: "chat", name: "Demandes", path: "/partenaire/demandes", activePrefix: "/partenaire/demandes", badge: pendingCount > 0 ? String(pendingCount) : undefined },
      ],
    },
    {
      menuType: "Dossiers",
      plainTitle: true,
      navItems: [
        { icon: "folder", name: "Dossiers partagés", path: "/partenaire/dossiers", activePrefix: "/partenaire/dossiers" },
        { icon: "task", name: "Missions", path: "/partenaire/missions", activePrefix: "/partenaire/missions" },
        { icon: "group", name: "Agents superviseurs", path: "/partenaire/agents", activePrefix: "/partenaire/agents" },
      ],
    },
  ];

  // Notifications en direct : une nouvelle demande ou une révocation rafraîchit la page et affiche un message.
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;
    const pusher = new Pusher(key, { cluster, channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" } });
    const channel = pusher.subscribe(`private-partner-${partnerId}`);
    channel.bind("share-requested", (data: { tenantName?: string }) => {
      setToast(`Nouvelle demande d'accompagnement${data.tenantName ? ` de ${data.tenantName}` : ""}.`);
      router.refresh();
    });
    channel.bind("share-revoked", () => {
      setToast("Un commerçant a révoqué le partage de son dossier.");
      router.refresh();
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`private-partner-${partnerId}`);
      pusher.disconnect();
    };
  }, [partnerId, router]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [toast]);

  function handleLogout() {
    startTransition(async () => {
      await logoutUser();
      router.push("/signin");
      router.refresh();
    });
  }

  return (
    <div className="flex min-h-screen bg-[#F3F6FB]/80 dark:bg-[#0A1526]/85">
      <aside
        className={cx(
          "sticky top-0 z-30 hidden h-screen shrink-0 flex-col bg-white/85 shadow-[1px_0_0_rgba(16,43,80,0.05),8px_0_30px_-20px_rgba(16,43,80,0.12)] backdrop-blur transition-[width] duration-300 dark:bg-white/[0.03] dark:shadow-[1px_0_0_rgba(255,255,255,0.05)] lg:flex",
          collapsed ? "w-[84px]" : "w-[264px]",
        )}
      >
        <div className={cx("flex h-[76px] shrink-0 items-center", collapsed ? "justify-center px-2" : "px-4")}>
          <Logo compact={collapsed} />
        </div>
        <div className={cx("no-scrollbar flex-1 overflow-y-auto pb-6 pt-2", collapsed ? "px-3" : "px-4")}>
          <SidebarNav menuApp={menu} collapsed={collapsed} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 bg-[#F3F6FB]/75 backdrop-blur-md dark:bg-[#0A1526]/75">
          <div className="relative flex h-[76px] items-center gap-3 px-3 sm:px-6 lg:px-8">
            <button type="button" onClick={toggleSidebar} aria-label={isExpanded ? "Replier le menu" : "Déplier le menu"} className={cx(roundBtn, "hidden lg:flex")}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M4 12h10M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
            <div className="lg:hidden"><Logo /></div>

            <div className="ml-auto flex items-center gap-2">
              <Link href="/partenaire/demandes" aria-label={pendingCount > 0 ? `${pendingCount} demande(s) en attente` : "Demandes"} className={cx(roundBtn, "relative")}>
                <BellIcon aria-hidden="true" className="h-5 w-5" />
                {pendingCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] text-white">{pendingCount}</span>}
              </Link>
              <ThemeToggleButton />
              <div className="hidden items-center gap-3 rounded-full bg-white py-1 pl-1 pr-4 shadow-[0_1px_2px_rgba(16,43,80,0.08)] dark:bg-white/[0.08] lg:flex">
                <Avatar name={institutionName} seed={partnerId} size="sm" />
                <div className="max-w-[180px] leading-tight">
                  <p className="truncate text-sm text-gray-900 dark:text-white">{institutionName}</p>
                  <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">{email}</p>
                </div>
              </div>
              <button type="button" onClick={handleLogout} disabled={isPending} aria-label="Déconnexion" className={cx(roundBtn, "hidden text-error-600 lg:flex")}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 4h2a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-2M10 8l-4 4 4 4M6 12h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <button type="button" onClick={() => setOpenOn(open ? null : pathname)} aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} className={cx(roundBtn, "lg:hidden")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  {open ? <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
                </svg>
              </button>
            </div>

            {open && (
              <>
                <div className="fixed inset-0 top-[76px] z-40 bg-brand-950/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpenOn(null)} />
                <div className="platform-rise absolute inset-x-3 top-[calc(100%+4px)] z-50 max-h-[calc(100dvh-92px)] overflow-y-auto rounded-[28px] bg-white p-3 shadow-[0_30px_70px_-20px_rgba(16,43,80,0.45)] dark:bg-gray-900 dark:ring-1 dark:ring-white/10 sm:inset-x-6 lg:hidden">
                  <div className="mb-3 flex items-center gap-3 rounded-2xl bg-brand-25 p-3 dark:bg-white/[0.04]">
                    <Avatar name={institutionName} seed={partnerId} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm text-gray-900 dark:text-white">{institutionName}</p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">{email}</p>
                    </div>
                  </div>
                  <SidebarNav menuApp={menu} />
                  <button type="button" onClick={handleLogout} disabled={isPending} className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] text-error-600 transition hover:bg-error-50 disabled:opacity-60 dark:text-error-400 dark:hover:bg-error-500/10">
                    {isPending ? "Déconnexion…" : "Déconnexion"}
                  </button>
                </div>
              </>
            )}
          </div>
        </header>
        <main className="flex-1 px-3 pb-6 pt-2 sm:px-6 sm:pb-8 lg:px-8">{children}</main>
      </div>

      {toast && (
        <div role="status" className="platform-rise fixed bottom-5 right-5 z-[99998] max-w-sm rounded-2xl bg-brand-800 px-5 py-4 text-sm text-white shadow-[0_20px_50px_-15px_rgba(16,43,80,0.6)]">
          {toast}
        </div>
      )}
    </div>
  );
}
