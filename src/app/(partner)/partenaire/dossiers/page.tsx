import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Avatar, Empty, PageHeader, Panel, StatusPill, list } from "@/components/console/ui";
import { SHARE_STATUS_TONE, ScopePills, showDate } from "@/components/partner/share-ui";
import { FolderIcon } from "@/icons";
import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerShares } from "@/lib/partners/portal-data";
import { SHARE_STATUS_LABELS } from "@/lib/partners/sharing";

export const metadata: Metadata = { title: "Dossiers partagés | Espace partenaire" };
export const dynamic = "force-dynamic";

/** Dossiers acceptés (lecture seule, exercice par exercice). Les partages révoqués ou expirés restent visibles mais fermés. */
export default async function PartnerDossiersPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const shares = (await loadPartnerShares(session.partnerId)).filter((s) => s.status === "ACCEPTE" || s.status === "REVOQUE" || s.status === "EXPIRE");
  const open = shares.filter((s) => s.status === "ACCEPTE");
  const closed = shares.filter((s) => s.status !== "ACCEPTE");

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Dossiers partagés" }]}
        title="Dossiers partagés"
        subtitle="Lecture seule, exercice par exercice, limitée à ce que le commerçant a consenti. Chaque consultation est enregistrée."
      />
      <Panel index={1} title="Partages ouverts" subtitle={`${open.length} dossier${open.length > 1 ? "s" : ""}`}>
        {open.length === 0 ? (
          <Empty icon={<FolderIcon />} title="Aucun dossier partagé" hint="Acceptez une demande pour consulter le dossier de financement du commerçant." />
        ) : (
          <ul className={list.grid}>
            {open.map((s) => (
              <li key={s.id} className="flex flex-col rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={s.tenantName} seed={s.id} />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-gray-900 dark:text-white">{s.tenantName}</p>
                      <p className={list.sub}>Jusqu&apos;au {s.expiresAt ? showDate(s.expiresAt) : "—"}</p>
                    </div>
                  </div>
                  <StatusPill tone={SHARE_STATUS_TONE[s.status]}>{SHARE_STATUS_LABELS[s.status]}</StatusPill>
                </div>
                <div className="mt-3"><ScopePills scopes={s.scopes} /></div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {s.anneeIds.map((id, i) => (
                    <Link key={id} href={`/partenaire/dossiers/${s.id}/${id}`} className="inline-flex min-h-11 items-center rounded-full bg-brand-500 px-4 text-sm text-white transition hover:bg-brand-600">
                      {s.anneeLabels[i]}
                    </Link>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {closed.length > 0 && (
        <Panel index={2} title="Partages terminés" subtitle="Révoqués ou expirés : plus aucun accès.">
          <ul className={list.grid}>
            {closed.map((s) => (
              <li key={s.id} className="rounded-[20px] bg-gray-50 p-4 opacity-80 dark:bg-white/[0.03]">
                <div className="flex items-start justify-between gap-3">
                  <p className="truncate text-[15px] text-gray-900 dark:text-white">{s.tenantName}</p>
                  <StatusPill tone={SHARE_STATUS_TONE[s.status]}>{SHARE_STATUS_LABELS[s.status]}</StatusPill>
                </div>
                <p className={`${list.sub} mt-1`}>{s.anneeLabels.join(", ")}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
