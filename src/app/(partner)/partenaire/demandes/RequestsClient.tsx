"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { respondToShare } from "@/actions/partner-portal.actions";
import type { PartnerShareRow } from "@/lib/partners/portal-data";
import TextArea from "@/components/form/input/TextArea";
import { Avatar, Empty, InlineStat, PageHeader, Panel, Segmented, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import { SHARE_STATUS_TONE, showDate } from "@/components/partner/share-ui";
import { Drawer } from "@/components/ui/drawer";
import { BellIcon, CheckCircleIcon } from "@/icons";
import { SHARE_SCOPES, SHARE_SCOPE_LABELS, SHARE_STATUS_LABELS } from "@/lib/partners/sharing";

type Filter = "EN_ATTENTE" | "TOUTES";
const noSubscribe = () => () => {};

/** Boîte des demandes d'accompagnement : accepter ou refuser. Rien du dossier n'est visible avant l'acceptation. */
export default function RequestsClient({ shares, initialSelectedId = null }: { shares: PartnerShareRow[]; initialSelectedId?: string | null }) {
  const router = useRouter();
  // Sans demande à traiter, on montre directement l'historique plutôt qu'un écran vide.
  const [filter, setFilter] = useState<Filter>(() => (shares.some((s) => s.status === "EN_ATTENTE") ? "EN_ATTENTE" : "TOUTES"));
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [note, setNote] = useState("");
  const [confirmRefuse, setConfirmRefuse] = useState(false);
  const [busy, setBusy] = useState(false);
  // La fiche passe par un portail : ouverte depuis l'adresse, elle doit attendre la fin de l'hydratation.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [error, setError] = useState("");

  const pendingCount = shares.filter((s) => s.status === "EN_ATTENTE").length;
  const shown = filter === "EN_ATTENTE" ? shares.filter((s) => s.status === "EN_ATTENTE") : shares;
  const selected = shares.find((s) => s.id === selectedId) ?? null;

  function close() {
    setSelectedId(null);
    setNote("");
    setConfirmRefuse(false);
    setError("");
  }

  async function answer(decision: "ACCEPTE" | "REFUSE") {
    if (!selected) return;
    setBusy(true);
    setError("");
    const res = await respondToShare(selected.id, decision, note);
    setBusy(false);
    if (!res.success) return setError(res.message);
    close();
    router.refresh();
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Demandes" }]}
        title="Demandes d'accompagnement"
        subtitle="Un commerçant vous demande d'examiner son dossier de financement. Acceptez pour le consulter en lecture seule, ou refusez."
        aside={
          <>
            <InlineStat icon={<BellIcon aria-hidden="true" />} label="En attente" value={pendingCount} />
            <InlineStat icon={<CheckCircleIcon aria-hidden="true" />} label="Partages ouverts" value={shares.filter((s) => s.status === "ACCEPTE").length} />
          </>
        }
      />

      <Panel index={1} title="Boîte de réception" subtitle="Ouvrez une demande pour voir ce qui serait partagé avec vous.">
        <div className="mb-4">
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "EN_ATTENTE", label: "En attente", count: pendingCount },
              { value: "TOUTES", label: "Toutes", count: shares.length },
            ]}
          />
        </div>
        {shown.length === 0 ? (
          <Empty icon={<BellIcon />} title={filter === "EN_ATTENTE" ? "Aucune demande en attente" : "Aucune demande"} hint="Vous serez prévenu dès qu'un commerçant vous envoie une demande." />
        ) : (
          <ul className={list.grid}>
            {shown.map((s) => (
              <li key={s.id} className={cx(list.card, s.status === "EN_ATTENTE" && "!bg-brand-800 text-white hover:!bg-brand-700")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={s.tenantName} seed={s.id} />
                    <div className="min-w-0">
                      <button type="button" onClick={() => setSelectedId(s.id)} className={cx("block max-w-full truncate text-left text-[15px]", s.status === "EN_ATTENTE" ? "text-white" : "text-gray-900 dark:text-white", list.stretched)}>{s.tenantName}</button>
                      <p className={cx("truncate text-xs", s.status === "EN_ATTENTE" ? "text-white/70" : "text-gray-500 dark:text-gray-400")}>{s.anneeLabels.join(", ")}</p>
                    </div>
                  </div>
                  <StatusPill tone={SHARE_STATUS_TONE[s.status]}>{SHARE_STATUS_LABELS[s.status]}</StatusPill>
                </div>
                {s.message && <p className={cx("mt-3 line-clamp-2 text-sm", s.status === "EN_ATTENTE" ? "text-white/90" : "text-gray-700 dark:text-gray-300")}>« {s.message} »</p>}
                <p className={cx("mt-auto pt-3 text-[11px]", s.status === "EN_ATTENTE" ? "text-white/70" : "text-gray-500 dark:text-gray-400")}>
                  Reçue le {showDate(s.requestedAt)} · partage de {s.durationMonths} mois · {s.scopes.length} sections sur {SHARE_SCOPES.length}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Drawer isOpen={mounted && selected !== null} onClose={close} loading={busy} title={selected?.tenantName ?? "Demande"} description="Demande d'accompagnement financier">
        {selected && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Exercices concernés</p>
              <p className="text-sm text-gray-900 dark:text-white">{selected.anneeLabels.join(", ")}</p>
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Durée du partage, à partir de votre acceptation</p>
              <p className="text-sm text-gray-900 dark:text-white">{selected.durationMonths} mois</p>
              {selected.message && (<><p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Message du commerçant</p><p className="text-sm text-gray-900 dark:text-white">{selected.message}</p></>)}
            </div>
            <div>
              <p className="mb-2 text-sm text-gray-900 dark:text-white">Ce que le commerçant accepte de partager</p>
              <ul className="space-y-2">
                {selected.scopes.map((sc) => (
                  <li key={sc} className="rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/[0.03]">
                    <p className="text-sm text-gray-900 dark:text-white">{SHARE_SCOPE_LABELS[sc].label}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{SHARE_SCOPE_LABELS[sc].hint}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Les données personnelles des clients du commerçant ne sont jamais partagées. Le commerçant peut révoquer le partage à tout moment, et chacune de vos consultations lui est signalée.</p>
            </div>
            {selected.status !== "EN_ATTENTE" && (
              <div className="flex items-center gap-2"><StatusPill tone={SHARE_STATUS_TONE[selected.status]}>{SHARE_STATUS_LABELS[selected.status]}</StatusPill>{selected.expiresAt && selected.status === "ACCEPTE" && <span className="text-xs text-gray-500">jusqu&apos;au {showDate(selected.expiresAt)}</span>}</div>
            )}
            {selected.status === "ACCEPTE" && (
              <div className="flex flex-wrap gap-2">
                {selected.anneeIds.map((id, i) => (
                  <Link key={id} href={`/partenaire/dossiers/${selected.id}/${id}`} className={cx(pillButton.primary, "!pl-5")}>Ouvrir : {selected.anneeLabels[i]}</Link>
                ))}
              </div>
            )}
            {selected.status === "EN_ATTENTE" && !confirmRefuse && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" htmlFor="response-note">Note au commerçant (facultatif)</label>
                  <TextArea rows={3} value={note} onChange={setNote} placeholder="Ex. : nous revenons vers vous sous 48 h." />
                </div>
                {error && <p role="alert" className="text-sm text-error-500">{error}</p>}
                <div className="flex flex-wrap justify-end gap-3">
                  <button type="button" disabled={busy} onClick={() => setConfirmRefuse(true)} className={pillButton.ghost}>Refuser</button>
                  <button type="button" disabled={busy} onClick={() => answer("ACCEPTE")} className={pillButton.primary}>{busy ? "Enregistrement…" : "Accepter la demande"}</button>
                </div>
              </>
            )}
            {selected.status === "EN_ATTENTE" && confirmRefuse && (
              <div className="space-y-3 rounded-2xl bg-error-50 p-4 dark:bg-error-500/10">
                <p className="text-sm text-error-700 dark:text-error-300">Refuser cette demande ? Le commerçant en sera informé et vous n&apos;aurez aucun accès à son dossier.</p>
                {error && <p role="alert" className="text-sm text-error-600">{error}</p>}
                <div className="flex flex-wrap justify-end gap-3">
                  <button type="button" disabled={busy} onClick={() => setConfirmRefuse(false)} className={pillButton.ghost}>Annuler</button>
                  <button type="button" disabled={busy} onClick={() => answer("REFUSE")} className="inline-flex h-11 items-center justify-center rounded-full bg-error-600 px-5 text-sm text-white transition hover:bg-error-700 disabled:opacity-60">Refuser définitivement</button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
