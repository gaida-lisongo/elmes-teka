"use client";

import Pusher from "pusher-js";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { revokePartnerShare, type ShareableAnnee, type ShowcasePartner, type TenantAccessLogRow, type TenantShareRow } from "@/actions/partner-sharing.actions";
import Money from "@/components/common/Money";
import { Avatar, Empty, Panel, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import { SHARE_STATUS_TONE, ScopePills, showDate, showDateTime } from "@/components/partner/share-ui";
import { Drawer } from "@/components/ui/drawer";
import { EyeIcon, GroupIcon, PlugInIcon, PlusIcon } from "@/icons";
import { PARTNER_TYPE_LABELS } from "@/lib/partners/constants";
import { MEETING_MODE_LABELS, STAGE_STATE_LABELS, formatMeeting } from "@/lib/partners/missions";
import { SHARE_STATUS_LABELS } from "@/lib/partners/sharing";
import PartnerShareDrawer from "./PartnerShareDrawer";

/*
 * Demande de soutien à un partenaire (Business et Premium) : vitrine des institutions actives,
 * suivi des demandes, révocation, journal d'accès. Ajoutée sous le dossier de financement.
 */
export default function PartnersSection({
  tenantId, partners, annees, shares, log,
}: {
  tenantId: string;
  partners: ShowcasePartner[];
  annees: ShareableAnnee[];
  shares: TenantShareRow[];
  log: TenantAccessLogRow[];
}) {
  const router = useRouter();
  const [showcase, setShowcase] = useState(false);
  const [drawer, setDrawer] = useState<{ partnerId: string | null } | null>(null);
  const [revoking, setRevoking] = useState<TenantShareRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Réponse d'un partenaire en direct (canal privé du tenant, autorisé par le préfixe tenant dans la route d'auth).
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;
    const pusher = new Pusher(key, { cluster, channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" } });
    const channel = pusher.subscribe(`private-tenant-${tenantId}-partenaires`);
    channel.bind("share-responded", (d: { decision?: string; partnerName?: string }) => {
      setNotice(d.decision === "ACCEPTE" ? `${d.partnerName ?? "L'institution"} a accepté votre demande.` : `${d.partnerName ?? "L'institution"} a refusé votre demande.`);
      router.refresh();
    });
    channel.bind("share-updated", (d: { partnerName?: string }) => {
      setNotice(`${d.partnerName ?? "L'institution"} a mis à jour le suivi de votre demande.`);
      router.refresh();
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`private-tenant-${tenantId}-partenaires`);
      pusher.disconnect();
    };
  }, [tenantId, router]);

  async function confirmRevoke() {
    if (!revoking) return;
    setBusy(true);
    setError("");
    const res = await revokePartnerShare(revoking.id);
    setBusy(false);
    if (!res.success) return setError(res.message);
    setRevoking(null);
    setNotice(res.message);
    router.refresh();
  }

  const openStatuses = new Set(["EN_ATTENTE", "ACCEPTE"]);
  const blocked = new Set(shares.filter((s) => openStatuses.has(s.status)).map((s) => s.partnerId));

  return (
    <div className="space-y-5" id="partenaires">
      {notice && <p role="status" className="rounded-2xl bg-brand-25 p-3 text-sm text-brand-700 dark:bg-brand-400/10 dark:text-brand-200">{notice}</p>}

      <Panel
        index={1}
        title="Vos demandes"
        subtitle="Suivi des partages et révocation."
        action={<button type="button" onClick={() => setShowcase(true)} className={pillButton.primary}><span className={pillButton.primaryIcon}><PlusIcon aria-hidden="true" /></span>Nouvelle demande</button>}
      >
        {shares.length === 0 ? (
          <Empty icon={<GroupIcon aria-hidden="true" />} title="Aucune demande" hint="Cliquez sur « Nouvelle demande » pour choisir une institution partenaire." />
        ) : (
          <ul className={list.grid}>
            {shares.map((s) => (
              <li key={s.id} className="flex flex-col rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={s.partnerName} seed={s.partnerId} />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-gray-900 dark:text-white">{s.partnerName}</p>
                      <p className={list.sub}>{s.anneeLabels.join(", ")}</p>
                    </div>
                  </div>
                  <StatusPill tone={SHARE_STATUS_TONE[s.status]}>{SHARE_STATUS_LABELS[s.status]}</StatusPill>
                </div>
                {(s.status === "ACCEPTE" || s.status === "EXPIRE") && (
                  <dl className="mt-3 space-y-2 rounded-2xl bg-white p-3 text-sm text-gray-900 dark:bg-white/[0.05] dark:text-white">
                    <div>
                      <dt className={list.meta}>Étape actuelle</dt>
                      <dd>{STAGE_STATE_LABELS[s.stage]}</dd>
                    </div>
                    {s.stage !== "CLOS" && s.rendezVous && (
                      <div>
                        <dt className={list.meta}>Rendez-vous (heure de Kinshasa)</dt>
                        <dd>{formatMeeting(s.rendezVous.at)}</dd>
                        <dd className="break-words text-xs text-gray-600 dark:text-gray-300">{MEETING_MODE_LABELS[s.rendezVous.mode]} · {s.rendezVous.place}</dd>
                      </div>
                    )}
                    {s.agent && s.stage !== "CLOS" && (
                      <div>
                        <dt className={list.meta}>Agent superviseur</dt>
                        <dd>{s.agent.fullName}</dd>
                        {s.agent.phone && <dd className="text-xs"><a href={`tel:${s.agent.phone.replace(/\s/g, "")}`} className="text-brand-600 dark:text-brand-300">{s.agent.phone}</a></dd>}
                      </div>
                    )}
                    {s.stage === "VALIDE" && s.approval && (
                      <div>
                        <dt className={list.meta}>Montant accordé</dt>
                        <dd className={list.amount}><Money amount={s.approval.amount} currency={s.approval.currency} /></dd>
                        <dd className="text-xs text-gray-600 dark:text-gray-300">sur {s.approval.durationMonths} mois</dd>
                      </div>
                    )}
                  </dl>
                )}
                <div className="mt-3"><ScopePills scopes={s.scopes} /></div>
                <p className={`${list.meta} mt-3`}>
                  Demandée le {showDate(s.requestedAt)} · {s.durationMonths} mois
                  {s.status === "ACCEPTE" && s.expiresAt ? ` · accès jusqu'au ${showDate(s.expiresAt)}` : ""}
                  {s.status === "REVOQUE" && s.revokedAt ? ` · révoquée le ${showDate(s.revokedAt)}` : ""}
                </p>
                {s.responseNote && <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">Réponse : {s.responseNote}</p>}
                {(s.status === "EN_ATTENTE" || s.status === "ACCEPTE") && (
                  <button type="button" onClick={() => { setError(""); setRevoking(s); }} className={cx(pillButton.ghost, "mt-4")}>
                    {s.status === "EN_ATTENTE" ? "Annuler la demande" : "Révoquer le partage"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel index={2} title="Journal d'accès" subtitle="Qui a consulté votre dossier, et quand.">
        {log.length === 0 ? (
          <Empty icon={<EyeIcon aria-hidden="true" />} title="Aucune consultation" hint="Chaque fois qu'une institution ouvre votre dossier, une ligne apparaît ici." />
        ) : (
          <ul className="space-y-2">
            {log.map((l) => (
              <li key={l.id} className="rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/[0.03]">
                <p className="text-sm text-gray-900 dark:text-white">{l.partnerName} a {l.action === "EXPORT_PDF" ? "exporté en PDF" : "consulté"} votre dossier</p>
                <p className={list.meta}>{l.anneeLabel} · {showDateTime(l.at)}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Drawer isOpen={showcase} onClose={() => setShowcase(false)} size="xl" title="Nouvelle demande" description="Choisissez une institution partenaire. Rien n'est visible sans votre consentement, et vous pouvez le retirer à tout moment.">
        {partners.length === 0 ? (
            <Empty icon={<PlugInIcon aria-hidden="true" />} title="Aucun partenaire disponible pour le moment" hint="Les institutions financières partenaires apparaîtront ici dès leur activation par ELMES-TEKA." />
          ) : (
            <ul className="grid grid-cols-1 gap-3">
              {partners.map((p) => (
                <li key={p.id} className="flex flex-col rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <div className="flex items-center gap-3">
                    <Avatar name={p.institutionName} seed={p.id} />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-gray-900 dark:text-white">{p.institutionName}</p>
                      <p className={list.sub}>{PARTNER_TYPE_LABELS[p.type]}{p.headOffice ? ` · ${p.headOffice}` : ""}</p>
                    </div>
                  </div>
                  {p.mission && <p className="mt-3 line-clamp-3 text-sm text-gray-600 dark:text-gray-300">{p.mission}</p>}
                  {p.products && <p className="mt-2 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">Produits : {p.products}</p>}
                  <div className="mt-4 flex-1" />
                  <button type="button" disabled={blocked.has(p.id) || annees.length === 0} onClick={() => { setShowcase(false); setDrawer({ partnerId: p.id }); }} className={cx(pillButton.primary, "disabled:opacity-50")}>
                    {blocked.has(p.id) ? "Demande en cours" : "Demander un partage"}
                  </button>
                </li>
              ))}
            </ul>
          )}
      </Drawer>

      {drawer && (
        <PartnerShareDrawer
          partners={partners}
          annees={annees}
          initialPartnerId={drawer.partnerId}
          onClose={() => setDrawer(null)}
          onDone={(m) => { setDrawer(null); setNotice(m); router.refresh(); }}
        />
      )}

      <Drawer isOpen={revoking !== null} onClose={() => setRevoking(null)} loading={busy} title={revoking?.status === "EN_ATTENTE" ? "Annuler la demande" : "Révoquer le partage"} description={revoking ? revoking.partnerName : undefined}>
        {revoking && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-error-50 p-4 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">
              {revoking.status === "ACCEPTE"
                ? `${revoking.partnerName} perdra immédiatement l'accès à votre dossier. Vous pourrez faire une nouvelle demande plus tard.`
                : `La demande adressée à ${revoking.partnerName} sera annulée.`}
            </div>
            {error && <p role="alert" className="text-sm text-error-500">{error}</p>}
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" disabled={busy} onClick={() => setRevoking(null)} className={pillButton.ghost}>Annuler</button>
              <button type="button" disabled={busy} onClick={confirmRevoke} className="inline-flex h-11 items-center justify-center rounded-full bg-error-600 px-5 text-sm text-white transition hover:bg-error-700 disabled:opacity-60">
                {busy ? "Traitement…" : revoking.status === "ACCEPTE" ? "Révoquer maintenant" : "Annuler la demande"}
              </button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
