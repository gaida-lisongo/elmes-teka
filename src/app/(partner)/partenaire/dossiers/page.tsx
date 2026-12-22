import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Avatar, Empty, InlineStat, PageHeader, Panel, StatusPill, list, pillButton } from "@/components/console/ui";
import SharedDossierCard from "@/components/partner/SharedDossierCard";
import { SHARE_STATUS_TONE } from "@/components/partner/share-ui";
import { CheckCircleIcon, FolderIcon } from "@/icons";
import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerLastViews, loadPartnerShares } from "@/lib/partners/portal-data";
import { SHARE_STATUS_LABELS } from "@/lib/partners/sharing";

export const metadata: Metadata = { title: "Dossiers partagés | Espace partenaire" };
export const dynamic = "force-dynamic";

/** Dossiers acceptés (lecture seule, exercice par exercice). Les partages révoqués ou expirés restent visibles mais fermés. */
export default async function PartnerDossiersPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const [all, lastViews] = await Promise.all([loadPartnerShares(session.partnerId), loadPartnerLastViews(session.partnerId)]);
  const open = all
    .filter((s) => s.status === "ACCEPTE")
    .sort((a, b) => Number(!!lastViews[a.id]) - Number(!!lastViews[b.id]) || (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""));
  const closed = all.filter((s) => s.status === "REVOQUE" || s.status === "EXPIRE");
  const unread = open.filter((s) => !lastViews[s.id]).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Dossiers partagés" }]}
        title="Dossiers partagés"
        subtitle="Lecture seule, exercice par exercice, limitée à ce que le commerçant a consenti."
        aside={
          <>
            <InlineStat icon={<FolderIcon aria-hidden="true" />} label="Ouverts" value={open.length} />
            <InlineStat icon={<CheckCircleIcon aria-hidden="true" />} label="Jamais consultés" value={unread} />
          </>
        }
      />
      <Panel index={1} title="Partages ouverts" subtitle="Les dossiers jamais ouverts en premier.">
        {open.length === 0 ? (
          <Empty
            icon={<FolderIcon aria-hidden="true" />}
            title="Aucun dossier partagé"
            hint="Acceptez une demande pour consulter le dossier de financement du commerçant."
            action={<Link href="/partenaire/demandes" className={`${pillButton.primary} !pl-5`}>Voir les demandes</Link>}
          />
        ) : (
          <ul className={list.grid}>
            {open.map((s) => <SharedDossierCard key={s.id} share={s} lastViewedAt={lastViews[s.id]} />)}
          </ul>
        )}
      </Panel>
      {closed.length > 0 && (
        <Panel index={2} title="Partages terminés" subtitle="Révoqués ou expirés : plus aucun accès.">
          <ul className={list.grid}>
            {closed.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="opacity-60"><Avatar name={s.tenantName} seed={s.id} /></span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] text-gray-600 dark:text-gray-300">{s.tenantName}</p>
                    <p className={list.sub}>{s.anneeLabels.join(", ")}</p>
                  </div>
                </div>
                <StatusPill tone={SHARE_STATUS_TONE[s.status]}>{SHARE_STATUS_LABELS[s.status]}</StatusPill>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
