"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { deleteEvent } from "@/actions/events.actions";
import StatCard from "@/components/platform/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, StatusPill, pillButton, rise, type Tone } from "@/components/platform/ui";
import { BellIcon, CalenderIcon, CheckCircleIcon, GroupIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { EVENT_FORMAT_LABELS, EVENT_STATUS_LABELS, PACK_LABELS, TZ, eventLocationLabel } from "@/lib/events/constants";
import type { AdminEventRow } from "@/lib/events/data";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import EventFormDrawer from "./EventFormDrawer";

export const statusColor: Record<AdminEventRow["status"], "success" | "warning" | "error" | "light" | "info" | "primary"> = {
  DRAFT: "light",
  OPEN: "success",
  SCHEDULED: "info",
  DONE: "primary",
  POSTPONED: "warning",
  CANCELLED: "error",
};

const STATUS_TONE: Record<AdminEventRow["status"], Tone> = {
  DRAFT: "neutral",
  OPEN: "success",
  SCHEDULED: "info",
  DONE: "brand",
  POSTPONED: "warning",
  CANCELLED: "error",
};


/** Texte de confirmation : prévient que les demandes partent avec l'événement. */
export function deleteEventText(e: AdminEventRow) {
  const base = `« ${e.title} » sera retire du site.`;
  if (!e.requests.total) return `${base} Cette action est irreversible.`;
  return `${base} Ses ${e.requests.total} demande(s) d'invitation seront aussi supprimees et les codes d'invitation ne marcheront plus. Pour un evenement deja annonce, preferez le statut « Annule ». Cette action est irreversible.`;
}

export default function EventsClient({ events }: { events: AdminEventRow[] }) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const router = useRouter();
  const [toDelete, setToDelete] = useState<AdminEventRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");

  const stats = useMemo(() => {
    let active = 0;
    let pending = 0;
    let confirmed = 0;
    let clients = 0;
    for (const e of events) {
      if (e.status === "OPEN" || e.status === "SCHEDULED") active += 1;
      pending += e.requests.REQUESTED + e.requests.QUALIFIED;
      confirmed += e.requests.CONFIRMED + e.requests.ATTENDED + e.requests.CUSTOMER;
      clients += e.requests.CUSTOMER;
    }
    return { total: events.length, active, pending, confirmed, clients };
  }, [events]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError("");
    const res = await deleteEvent(toDelete.id);
    setDeleting(false);
    if (!res.success) return setDeleteError(res.message);
    setToDelete(null);
    setNotice(res.message);
    router.refresh();
  };

  const openCreate = () => {
    setFormKey((k) => k + 1);
    setOpen(true);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Supervision", href: "/platform" }, { label: "Événements" }]}
        title="TEKA-Talk"
        subtitle="Chaque événement est publié sur /evenements comme un article. Les demandes d'invitation arrivent ici."
        actions={
          <button type="button" onClick={openCreate} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon />
            </span>
            Nouvel événement
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<CalenderIcon />} label="Événements" value={String(stats.total)} hint={`${stats.active} ouvert(s) ou programmé(s)`} />
        <StatCard index={2} icon={<BellIcon />} iconColor="warning" label="Demandes en attente" value={String(stats.pending)} hint="à qualifier ou inviter" />
        <StatCard index={3} icon={<CheckCircleIcon />} iconColor="success" label="Places confirmées" value={String(stats.confirmed)} hint="invités, présents et clients" />
        <StatCard index={4} icon={<GroupIcon />} iconColor="success" label="Clients convertis" value={String(stats.clients)} hint="commerçants devenus clients" />
      </div>

      {notice && <p className="rounded-2xl bg-success-50 px-4 py-3 text-sm text-success-700 dark:bg-success-500/10 dark:text-success-400">{notice}</p>}

      <Panel index={5} title="Tous les événements" subtitle={`${stats.total} événement${stats.total > 1 ? "s" : ""}`}>
        {events.length === 0 ? (
          <Empty
            icon={<CalenderIcon />}
            title="Aucun événement"
            hint="Créez votre premier TEKA-Talk : il sera publié sur le site et recevra les demandes d'invitation."
            action={
              <button type="button" onClick={openCreate} className={pillButton.primary}>
                <span className={pillButton.primaryIcon}>
                  <PlusIcon />
                </span>
                Nouvel événement
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {events.map((e, i) => {
              const d = new Date(e.startsAt);
              const day = d.toLocaleDateString("fr-FR", { timeZone: TZ, day: "2-digit" });
              const month = d.toLocaleDateString("fr-FR", { timeZone: TZ, month: "short" }).replace(".", "");
              const time = d.toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
              const invited = e.requests.INVITED + e.requests.CONFIRMED + e.requests.ATTENDED + e.requests.CUSTOMER;
              const confirmed = e.requests.CONFIRMED + e.requests.ATTENDED + e.requests.CUSTOMER;
              const present = e.requests.ATTENDED + e.requests.CUSTOMER;
              // Taux de présence : présents rapportés aux demandes reçues.
              const attendance = e.requests.total ? Math.round((present / e.requests.total) * 100) : 0;
              return (
                <article key={e.id} style={rise(6 + i)} className="platform-rise group relative flex flex-col rounded-[22px] bg-gray-50 p-4 transition hover:-translate-y-0.5 hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                  <div className="flex items-start gap-3">
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-white text-brand-600 shadow-[0_2px_8px_-2px_rgba(16,43,80,0.12)] dark:bg-white/10 dark:text-brand-200">
                      <span className="num text-xl font-light leading-none">{day}</span>
                      <span className="mt-0.5 text-[11px] uppercase tracking-wide">{month}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link href={`/platform/evenements/${e.id}`} className="line-clamp-2 text-[15px] leading-snug text-gray-900 after:absolute after:inset-0 after:content-[''] hover:text-brand-600 dark:text-white dark:hover:text-brand-300">
                        {e.title}
                      </Link>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {time} · {eventLocationLabel(e)}
                        {e.edition ? ` · ${e.edition}` : ""}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setDeleteError("");
                        setToDelete(e);
                      }}
                      className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-error-50 hover:text-error-500 dark:hover:bg-error-500/10"
                      title="Supprimer l'événement"
                      aria-label={`Supprimer ${e.title}`}
                    >
                      <TrashBinIcon className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <StatusPill tone={STATUS_TONE[e.status]}>{EVENT_STATUS_LABELS[e.status]}</StatusPill>
                    <StatusPill tone="brand" dot={false}>
                      Pack {PACK_LABELS[e.pack]}
                    </StatusPill>
                    <StatusPill tone={e.format === "WEBINAIRE" ? "info" : "neutral"} dot={false}>
                      {EVENT_FORMAT_LABELS[e.format]}
                    </StatusPill>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>
                        Présents{" "}
                        <span className="num text-gray-900 dark:text-white">
                          {present}
                          <span className="text-gray-400">/{e.requests.total}</span>
                        </span>{" "}
                        demandes
                      </span>
                      <span className="num text-gray-900 dark:text-white">{attendance}%</span>
                    </div>
                    <ProgressLine percent={attendance} tone={attendance > 0 ? "success" : "brand"} />
                  </div>

                  <dl className="mt-4 grid grid-cols-4 gap-1.5">
                    {[
                      ["Demandes", e.requests.total],
                      ["Invités", invited],
                      ["Confirmés", confirmed],
                      ["Clients", e.requests.CUSTOMER],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded-xl bg-white px-2 py-2 text-center dark:bg-white/[0.05]">
                        <dt className="truncate text-[11px] text-gray-500 dark:text-gray-400">{label}</dt>
                        <dd className="num text-base font-light text-gray-900 dark:text-white">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              );
            })}
          </div>
        )}
      </Panel>

      <EventFormDrawer key={formKey} open={open} onClose={() => setOpen(false)} />

      <ConfirmDeleteModal
        isOpen={toDelete !== null}
        title="Supprimer cet evenement ?"
        description={toDelete ? deleteEventText(toDelete) : ""}
        error={deleteError}
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
