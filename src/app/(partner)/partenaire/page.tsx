import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, list, rise } from "@/components/console/ui";
import SharedDossierCard from "@/components/partner/SharedDossierCard";
import { showDate, showDateTime } from "@/components/partner/share-ui";
import { BellIcon, CheckCircleIcon, FolderIcon, TimeIcon } from "@/icons";
import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerActivity, loadPartnerLastViews, loadPartnerShares } from "@/lib/partners/portal-data";

export const metadata: Metadata = { title: "Espace partenaire | ELMES-TEKA" };
export const dynamic = "force-dynamic";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export default async function PartnerDashboardPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const [shares, activity, lastViews] = await Promise.all([
    loadPartnerShares(session.partnerId),
    loadPartnerActivity(session.partnerId),
    loadPartnerLastViews(session.partnerId),
  ]);
  const pending = shares.filter((s) => s.status === "EN_ATTENTE");
  // Jamais ouverts d'abord, puis ceux dont le partage se termine le plus tôt.
  const open = shares
    .filter((s) => s.status === "ACCEPTE")
    .sort((a, b) => Number(!!lastViews[a.id]) - Number(!!lastViews[b.id]) || (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""));
  const unread = open.filter((s) => !lastViews[s.id]);
  const next = unread[0];
  const openIds = new Set(open.map((s) => s.id));

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader eyebrow="Espace partenaire" title={session.institutionName} subtitle="Les dossiers de financement que des commerçants partagent avec vous." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <section
          style={rise(1)}
          className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] sm:col-span-2 sm:p-7 lg:col-span-6"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-white/10" />
          <div className="relative">
            <p className="text-base text-white/80">{unread.length > 1 ? "Dossiers à consulter" : "Dossier à consulter"}</p>
            <p className="num mt-2 text-[56px] font-light leading-none">{unread.length}</p>
            <p className="mt-3 max-w-md text-sm text-white/85">
              {unread.length > 0
                ? "Partagés avec votre institution et pas encore ouverts."
                : open.length > 0
                  ? "Vous avez déjà ouvert tous les dossiers partagés."
                  : "Aucun dossier partagé pour le moment."}
              {pending.length > 0 && ` ${plural(pending.length, "demande")} ${pending.length > 1 ? "attendent" : "attend"} votre réponse.`}
            </p>
            {(next || pending.length > 0) && (
              <div className="mt-5 flex flex-wrap gap-2">
                {next && (
                  <Link href={`/partenaire/dossiers/${next.id}/${next.anneeIds[0]}`} className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-brand-800 transition hover:bg-brand-25">
                    Ouvrir le prochain dossier
                  </Link>
                )}
                {pending.length > 0 && (
                  <Link href="/partenaire/demandes" className="inline-flex min-h-11 items-center rounded-full bg-white/15 px-5 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/25">
                    Répondre aux demandes
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
        <div className="grid lg:col-span-3">
          <StatCard index={2} icon={<BellIcon aria-hidden="true" />} iconColor="warning" label="Demandes en attente" value={String(pending.length)} hint={`${plural(shares.length, "demande")} au total`} href="/partenaire/demandes" />
        </div>
        <div className="grid lg:col-span-3">
          <StatCard index={3} icon={<CheckCircleIcon aria-hidden="true" />} iconColor="success" label="Partages ouverts" value={String(open.length)} hint="consultables aujourd'hui" href="/partenaire/dossiers" />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <Panel index={4} className="lg:col-span-8" title="Dossiers partagés avec vous" subtitle="Les dossiers jamais ouverts en premier.">
          {open.length === 0 ? (
            <Empty icon={<FolderIcon aria-hidden="true" />} title="Aucun dossier consultable" hint="Acceptez une demande : le dossier du commerçant apparaît ici, en lecture seule." />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {open.slice(0, 6).map((s) => <SharedDossierCard key={s.id} share={s} lastViewedAt={lastViews[s.id]} />)}
            </ul>
          )}
        </Panel>

        <div className="space-y-4 lg:col-span-4">
          <Panel index={5} title="Demandes à traiter" subtitle={pending.length > 0 ? plural(pending.length, "demande") : undefined}>
            {pending.length === 0 ? (
              <Empty icon={<BellIcon aria-hidden="true" />} title="Rien à traiter" hint="Vous serez prévenu dès qu'un commerçant vous envoie une demande." />
            ) : (
              <ul className="space-y-2">
                {pending.slice(0, 4).map((s) => (
                  <li key={s.id} className={list.card}>
                    <div className="flex items-center gap-3">
                      <Avatar name={s.tenantName} seed={s.id} />
                      <div className="min-w-0">
                        <Link href={`/partenaire/demandes?demande=${s.id}`} className={`block ${list.title} ${list.stretched}`}>{s.tenantName}</Link>
                        <p className={list.sub}>Reçue le {showDate(s.requestedAt)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel index={6} title="Vos dernières consultations" subtitle="Chacune est enregistrée et visible du commerçant.">
            {activity.length === 0 ? (
              <Empty icon={<TimeIcon aria-hidden="true" />} title="Aucune consultation" hint="Vous n'avez pas encore ouvert de dossier." />
            ) : (
              <ul className="space-y-2">
                {activity.slice(0, 5).map((a) => (
                  <li key={a.id} className={list.card}>
                    {openIds.has(a.shareId) ? (
                      <Link href={`/partenaire/dossiers/${a.shareId}/${a.anneeId}`} className={`block ${list.title} ${list.stretched}`}>{a.tenantName}</Link>
                    ) : (
                      <p className="truncate text-[15px] text-gray-900 dark:text-white">{a.tenantName}</p>
                    )}
                    <p className={list.meta}>{a.action === "EXPORT_PDF" ? "Export PDF" : "Consultation"} · {showDateTime(a.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
