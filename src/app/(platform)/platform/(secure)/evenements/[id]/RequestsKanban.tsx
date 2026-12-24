"use client";

import Link from "next/link";
import { useState, type DragEvent, type ReactNode } from "react";
import { setRequestNote, setRequestStatus } from "@/actions/events.actions";
import { Avatar, StatusPill, cx, pillButton, type Tone } from "@/components/console/ui";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { ChatIcon, CheckCircleIcon, CopyIcon, EyeIcon, PaperPlaneIcon, TrashBinIcon } from "@/icons";
import { PLACE_LABELS, REQUEST_STATUS_LABELS, TZ, whatsappLink } from "@/lib/events/constants";
import type { AdminRequestRow } from "@/lib/events/data";
import { PLACES, REQUEST_STATUSES, type Place, type RequestStatus } from "@/lib/events/enums";

const TONE: Record<RequestStatus, Tone> = {
  REQUESTED: "neutral",
  QUALIFIED: "info",
  INVITED: "brand",
  CONFIRMED: "success",
  ATTENDED: "success",
  CUSTOMER: "warning",
  DECLINED: "error",
};
const DOT: Record<RequestStatus, string> = {
  REQUESTED: "bg-gray-400",
  QUALIFIED: "bg-blue-light-500",
  INVITED: "bg-brand-500",
  CONFIRMED: "bg-success-500",
  ATTENDED: "bg-success-600",
  CUSTOMER: "bg-warning-500",
  DECLINED: "bg-error-500",
};
const showDate = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const showPhone = (phone: string) => `+${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6, 9)} ${phone.slice(9)}`;

type Run = (key: string, action: () => Promise<{ success: boolean; message: string }>) => Promise<{ success: boolean }>;

/** Demandes d'invitation : une colonne par statut. Glisser une carte change son statut, un clic ouvre le détail. */
export default function RequestsKanban({
  requests,
  online,
  busy,
  notice,
  run,
  onOpen,
  onWhatsapp,
  onSms,
  onCopy,
  onDelete,
}: {
  requests: AdminRequestRow[];
  /** Webinaire : pas de place dans une salle. */
  online: boolean;
  busy: string | null;
  notice: { ok: boolean; text: string } | null;
  run: Run;
  onOpen: () => void;
  onWhatsapp: (request: AdminRequestRow, place?: Place) => void;
  onSms: (request: AdminRequestRow) => void;
  onCopy: (request: AdminRequestRow) => void;
  onDelete: (request: AdminRequestRow) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<RequestStatus | null>(null);
  const opened = requests.find((r) => r.id === openId) ?? null;

  const drop = (event: DragEvent, status: RequestStatus) => {
    event.preventDefault();
    const request = requests.find((r) => r.id === dragged);
    setDragged(null);
    setOver(null);
    if (request && request.status !== status && !busy) void run(request.id, () => setRequestStatus(request.id, status));
  };

  return (
    <>
      <div className="custom-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-5 sm:snap-none sm:px-6" tabIndex={0} role="group" aria-label="Demandes par statut">
        {REQUEST_STATUSES.map((status) => {
          const cards = requests.filter((r) => r.status === status);
          return (
            <section
              key={status}
              aria-label={REQUEST_STATUS_LABELS[status]}
              onDragOver={(e) => {
                if (!dragged) return;
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => drop(e, status)}
              className={cx(
                "flex w-[82vw] max-w-[300px] shrink-0 snap-center flex-col rounded-[20px] p-2.5 transition-colors sm:w-[264px]",
                over === status ? "bg-brand-50 ring-2 ring-brand-400 dark:bg-brand-500/15" : "bg-gray-50 dark:bg-white/[0.03]"
              )}
            >
              <h3 className="flex items-center gap-2 px-1.5 pb-2.5 pt-1 text-sm text-gray-700 dark:text-gray-200">
                <span className={cx("h-2 w-2 rounded-full", DOT[status])} aria-hidden />
                {REQUEST_STATUS_LABELS[status]}
                <span className="num ml-auto rounded-full bg-white px-2 py-0.5 text-xs text-gray-600 dark:bg-white/10 dark:text-gray-300">{cards.length}</span>
              </h3>
              <div className="custom-scrollbar flex max-h-[60vh] min-h-24 flex-col gap-2 overflow-y-auto p-0.5">
                {cards.length === 0 && <p className="px-2 py-6 text-center text-xs text-gray-500 dark:text-gray-400">Aucune demande</p>}
                {cards.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    draggable={!busy}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", r.id);
                      setDragged(r.id);
                    }}
                    onDragEnd={() => {
                      setDragged(null);
                      setOver(null);
                    }}
                    onClick={() => {
                      onOpen();
                      setOpenId(r.id);
                    }}
                    aria-label={`Ouvrir la demande de ${r.fullName}`}
                    className={cx(
                      "w-full shrink-0 rounded-2xl bg-white p-3 text-left shadow-[0_1px_2px_rgba(16,43,80,0.06)] transition hover:shadow-theme-md focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-gray-900",
                      (dragged === r.id || busy === r.id) && "opacity-50"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Avatar name={r.fullName} seed={r.id} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-gray-900 dark:text-white">{r.fullName}</span>
                        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{r.metier}</span>
                      </span>
                    </span>
                    <span className="mt-2.5 flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="truncate">{r.commune}</span>
                      <span className="shrink-0">{showDate(r.createdAt)}</span>
                    </span>
                    {r.timing && <span className="mt-2 inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">{r.timing}</span>}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <Drawer isOpen={opened !== null} onClose={() => setOpenId(null)} title={opened?.fullName ?? ""} description={opened ? `${opened.metier}, ${opened.commune}` : undefined} loading={opened !== null && busy === opened.id}>
        {opened && (
          <RequestDetail
            key={opened.id}
            request={opened}
            online={online}
            notice={notice}
            run={run}
            onWhatsapp={onWhatsapp}
            onSms={onSms}
            onCopy={onCopy}
            onDelete={() => {
              setOpenId(null);
              onDelete(opened);
            }}
          />
        )}
      </Drawer>
    </>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="shrink-0 text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="min-w-0 break-words text-right text-gray-900 dark:text-white">{children}</dd>
    </div>
  );
}

function RequestDetail({
  request: r,
  online,
  notice,
  run,
  onWhatsapp,
  onSms,
  onCopy,
  onDelete,
}: {
  request: AdminRequestRow;
  online: boolean;
  notice: { ok: boolean; text: string } | null;
  run: Run;
  onWhatsapp: (request: AdminRequestRow, place?: Place) => void;
  onSms: (request: AdminRequestRow) => void;
  onCopy: (request: AdminRequestRow) => void;
  onDelete: () => void;
}) {
  const [note, setNote] = useState(r.note);
  const refused = r.status === "DECLINED";
  const list = "divide-y divide-gray-100 dark:divide-white/[0.06]";
  const title = "text-[15px] text-gray-900 dark:text-white";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <StatusPill tone={TONE[r.status]}>{REQUEST_STATUS_LABELS[r.status]}</StatusPill>
        <label className="ml-auto flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          Statut
          <select
            value={r.status}
            onChange={(e) => {
              const status = e.target.value as RequestStatus;
              void run(r.id, () => setRequestStatus(r.id, status));
            }}
            className="h-11 rounded-full border border-gray-300 bg-transparent px-4 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          >
            {REQUEST_STATUSES.map((s) => (
              <option key={s} value={s}>{REQUEST_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
      </div>

      {notice && <p role="status" className={cx("rounded-2xl px-4 py-3 text-sm", notice.ok ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400" : "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400")}>{notice.text}</p>}

      <section>
        <h3 className={title}>Qualification</h3>
        {r.timing ? (
          <dl className={list}>
            <Line label="Note ses ventes">{r.salesTracking}</Line>
            <Line label="Veut commencer">{r.timing}</Line>
          </dl>
        ) : (
          <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">Pas de réponse aux deux questions.</p>
        )}
      </section>

      <section>
        <h3 className={title}>Contact et commerce</h3>
        <dl className={list}>
          <Line label="WhatsApp">
            <a href={whatsappLink(r.phone, `Bonjour ${r.fullName.split(" ")[0]}, `)} target="_blank" rel="noopener noreferrer" className="text-brand-500 hover:underline dark:text-brand-400">{showPhone(r.phone)}</a>
          </Line>
          <Line label="Lieu">{r.commune === r.province ? r.commune : `${r.commune}, ${r.province}`}</Line>
          <Line label="Activité">{r.metier}</Line>
          {r.sellers && <Line label="Vendeurs">{r.sellers}</Line>}
          {r.stores && <Line label="Boutiques">{r.stores}</Line>}
        </dl>
      </section>

      <section>
        <h3 className={title}>Suivi</h3>
        <dl className={list}>
          <Line label="Demande reçue">{showDate(r.createdAt)}</Line>
          <Line label="Origine">{r.angle ? `${r.source}, ${r.angle}` : r.source}</Line>
          {r.invitedAt && <Line label="Invitation préparée">{showDate(r.invitedAt)}</Line>}
          {r.checkedInAt && <Line label="Présence">{showDate(r.checkedInAt)}</Line>}
          {r.inviteCode && <Line label="Code">{r.inviteCode}</Line>}
        </dl>
      </section>

      {!online && (
        <section>
          <h3 className={title}>Place</h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Choisir une place confirme la demande et ouvre WhatsApp avec le QR.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {PLACES.map((p) => (
              <button key={p} type="button" aria-pressed={r.place === p} disabled={refused} onClick={() => onWhatsapp(r, p)} className={r.place === p ? pillButton.primary : pillButton.ghost}>
                {r.place === p && <CheckCircleIcon className="h-4 w-4" />} {PLACE_LABELS[p]}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <Label>Note interne</Label>
        <TextArea rows={3} value={note} onChange={setNote} placeholder="Ex. rappeler lundi matin" />
        <button type="button" disabled={note.trim() === r.note} onClick={() => void run(r.id, () => setRequestNote(r.id, note))} className={cx(pillButton.ghost, "mt-2 disabled:opacity-40")}>
          Enregistrer la note
        </button>
      </section>

      <section className="flex flex-wrap gap-2 border-t border-gray-100 pt-5 dark:border-white/[0.06]">
        <button type="button" disabled={refused} onClick={() => onWhatsapp(r)} className={cx(pillButton.primary, "disabled:opacity-40")}>
          <ChatIcon className="h-4 w-4" /> Inviter sur WhatsApp
        </button>
        <button type="button" disabled={refused} onClick={() => onSms(r)} className={cx(pillButton.ghost, "disabled:opacity-40")}>
          <PaperPlaneIcon className="h-4 w-4" /> Envoyer par SMS
        </button>
        <button type="button" disabled={refused} onClick={() => onCopy(r)} className={cx(pillButton.ghost, "disabled:opacity-40")}>
          <CopyIcon className="h-4 w-4" /> Copier le message
        </button>
        {r.inviteCode && (
          <Link href={`/evenements/invitation/${r.inviteCode}`} target="_blank" className={pillButton.ghost}>
            <EyeIcon className="h-4 w-4" /> Voir l&apos;invitation
          </Link>
        )}
        <button type="button" onClick={onDelete} className={cx(pillButton.ghost, "text-error-600 dark:text-error-400")}>
          <TrashBinIcon className="h-4 w-4" /> Supprimer
        </button>
      </section>
    </div>
  );
}
