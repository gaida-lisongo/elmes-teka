import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, StatusPill, list, pillButton } from "@/components/console/ui";
import { SHARE_STATUS_TONE, showDate, showDateTime } from "@/components/partner/share-ui";
import { BellIcon, CheckCircleIcon, FolderIcon, TimeIcon } from "@/icons";
import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerActivity, loadPartnerShares } from "@/lib/partners/portal-data";
import { SHARE_STATUS_LABELS } from "@/lib/partners/sharing";

export const metadata: Metadata = { title: "Espace partenaire | ELMES-TEKA" };
export const dynamic = "force-dynamic";

export default async function PartnerDashboardPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const [shares, activity] = await Promise.all([loadPartnerShares(session.partnerId), loadPartnerActivity(session.partnerId)]);
  const pending = shares.filter((s) => s.status === "EN_ATTENTE");
  const active = shares.filter((s) => s.status === "ACCEPTE");

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Espace partenaire"
        title={session.institutionName}
        subtitle="Les commerçants qui vous demandent un accompagnement, et les dossiers qu'ils ont accepté de partager avec vous."
        actions={<Link href="/partenaire/demandes" className={pillButton.primary}>Voir les demandes</Link>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard index={1} icon={<BellIcon />} iconColor="warning" label="Demandes en attente" value={String(pending.length)} href="/partenaire/demandes" />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Dossiers partagés" value={String(active.length)} href="/partenaire/dossiers" />
        <StatCard index={3} icon={<FolderIcon />} iconColor="brand" label="Demandes reçues" value={String(shares.length)} hint="depuis votre inscription" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel index={4} className="lg:col-span-7" title="Dernières demandes" subtitle="Les plus récentes en premier">
          {shares.length === 0 ? (
            <Empty icon={<BellIcon />} title="Aucune demande pour le moment" hint="Quand un commerçant Business ou Premium vous choisit dans sa vitrine, sa demande apparaît ici et vous êtes prévenu." />
          ) : (
            <ul className={list.grid.replace("md:grid-cols-2 xl:grid-cols-3", "md:grid-cols-1")}>
              {shares.slice(0, 5).map((s) => (
                <li key={s.id} className={list.card}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={s.tenantName} seed={s.id} />
                      <div className="min-w-0">
                        <Link href={s.status === "EN_ATTENTE" ? "/partenaire/demandes" : "/partenaire/dossiers"} className={`${list.title} ${list.stretched}`}>{s.tenantName}</Link>
                        <p className={list.sub}>{s.anneeLabels.join(", ")}</p>
                      </div>
                    </div>
                    <StatusPill tone={SHARE_STATUS_TONE[s.status]}>{SHARE_STATUS_LABELS[s.status]}</StatusPill>
                  </div>
                  <p className={`${list.meta} mt-3`}>Reçue le {showDate(s.requestedAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel index={5} className="lg:col-span-5" title="Vos dernières consultations" subtitle="Chaque ouverture de dossier est enregistrée et visible du commerçant.">
          {activity.length === 0 ? (
            <Empty icon={<TimeIcon />} title="Aucune consultation" hint="Vous n'avez pas encore ouvert de dossier." />
          ) : (
            <ul className="space-y-2">
              {activity.map((a) => (
                <li key={a.id} className="rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/[0.03]">
                  <p className="text-sm text-gray-900 dark:text-white">{a.tenantName}</p>
                  <p className={list.meta}>{a.action === "EXPORT_PDF" ? "Export PDF" : "Consultation"} · {showDateTime(a.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
