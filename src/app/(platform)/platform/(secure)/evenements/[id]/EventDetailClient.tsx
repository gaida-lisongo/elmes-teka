"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  confirmRequestPlace,
  deleteEvent,
  deleteRequest,
  exportEventRequests,
  inviteRequest,
  inviteRequestBySms,
  setEventStatus,
  updateEventMemories,
} from "@/actions/events.actions";
import { uploadEventImage } from "@/actions/cloudinary.actions";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import { ChatIcon, DownloadIcon, EyeIcon, PencilIcon, TrashBinIcon } from "@/icons";
import { EVENT_FORMAT_LABELS, EVENT_STATUS_LABELS, PACK_LABELS, eventLocationLabel, TZ } from "@/lib/events/constants";
import type { AdminEventRow, AdminRequestRow } from "@/lib/events/data";
import { EVENT_STATUSES, PLACES, type EventStatus, type Place } from "@/lib/events/enums";
import ConfirmDeleteModal from "../ConfirmDeleteModal";
import EventFormDrawer from "../EventFormDrawer";
import RequestsKanban, { showPhone } from "./RequestsKanban";
import { Breadcrumb, Empty, Panel, StatusPill, cx, pillButton, rise, searchInput, type Tone } from "@/components/console/ui";
import CommuneChart from "@/components/platform/CommuneChart";
import RadialStat from "@/components/console/RadialStat";
import { deleteEventText } from "../EventsClient";

const EVENT_TONE: Record<EventStatus, Tone> = { DRAFT: "neutral", OPEN: "success", SCHEDULED: "info", DONE: "brand", POSTPONED: "warning", CANCELLED: "error" };
const FUNNEL_COLORS = ["bg-brand-200 dark:bg-brand-400/40", "bg-brand-300 dark:bg-brand-400/60", "bg-brand-400", "bg-brand-500", "bg-success-500"];
const PLACE_DOT: Record<Place, string> = { GOLD: "bg-amber-400", ARGENT: "bg-slate-300", BRONZE: "bg-orange-700" };
const PLACE_SHORT: Record<Place, string> = { GOLD: "Gold", ARGENT: "Argent", BRONZE: "Bronze" };
export default function EventDetailClient({ event, requests, hasWhatsapp }: { event: AdminEventRow; requests: AdminRequestRow[]; hasWhatsapp: boolean }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<EventStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState(event.statusMessage);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filterCommune, setFilterCommune] = useState("");
  const [search, setSearch] = useState("");
  // Suppression : l'événement entier ou une seule demande.
  const [toDelete, setToDelete] = useState<{ kind: "event" } | { kind: "request"; request: AdminRequestRow } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");


  const presentCount = event.requests.ATTENDED + event.requests.CUSTOMER;
  const attendanceRate = event.requests.total ? Math.round((presentCount / event.requests.total) * 100) : 0;
  const funnelRaw: Array<[string, number]> = [
    ["Demandes", event.requests.total],
    ["Invités", event.requests.INVITED + event.requests.CONFIRMED + event.requests.ATTENDED + event.requests.CUSTOMER],
    ["Confirmés", event.requests.CONFIRMED + event.requests.ATTENDED + event.requests.CUSTOMER],
    ["Présents", presentCount],
    ["Clients", event.requests.CUSTOMER],
  ];
  const funnel = funnelRaw.map(([label, value]) => ({ label, value, pct: event.requests.total ? Math.round((value / event.requests.total) * 100) : 0 }));

  // Répartition par commune : demandes et présents (ATTENDED ou CUSTOMER), triée par volume.
  const communeRows = useMemo(() => {
    const m = new Map<string, { demandes: number; presents: number }>();
    for (const r of requests) {
      const cur = m.get(r.commune) ?? { demandes: 0, presents: 0 };
      cur.demandes += 1;
      if (r.status === "ATTENDED" || r.status === "CUSTOMER") cur.presents += 1;
      m.set(r.commune, cur);
    }
    return [...m.entries()].map(([commune, v]) => ({ commune, ...v })).sort((x, y) => y.demandes - x.demandes);
  }, [requests]);

  const placeCounts = useMemo(() => {
    const c = { GOLD: 0, ARGENT: 0, BRONZE: 0 } as Record<Place, number>;
    for (const r of requests) if (r.place) c[r.place] += 1;
    return c;
  }, [requests]);

  const start = new Date(event.startsAt);
  const dateParts = {
    day: start.toLocaleDateString("fr-FR", { timeZone: TZ, day: "2-digit" }),
    month: start.toLocaleDateString("fr-FR", { timeZone: TZ, month: "short" }).replace(".", ""),
    weekday: start.toLocaleDateString("fr-FR", { timeZone: TZ, weekday: "long" }),
    time: start.toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }),
  };
  const [now] = useState(() => Date.now());
  // Écart en jours calendaires à Kinshasa (et non en tranches de 24 h).
  const dayKey = (t: number) => Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: TZ }));
  const daysLeft = Math.round((dayKey(start.getTime()) - dayKey(now)) / 86_400_000);
  const countdown =
    daysLeft > 1 ? { label: "Dans", value: `${daysLeft} jours` } : daysLeft === 1 ? { label: "C'est", value: "demain" } : daysLeft === 0 ? { label: "C'est", value: "aujourd'hui" } : { label: "Il y a", value: `${-daysLeft} jour${daysLeft < -1 ? "s" : ""}` };

  const visible = requests.filter(
    (r) =>
      (!filterCommune || r.commune === filterCommune) &&
      (!search || `${r.fullName} ${r.phone} ${r.metier}`.toLowerCase().includes(search.toLowerCase())),
  );

  const run = async <T,>(key: string, action: () => Promise<{ success: boolean; message: string; data?: T }>) => {
    setBusy(key);
    const res = await action();
    setBusy(null);
    setNotice({ ok: res.success, text: res.message });
    if (res.success) router.refresh();
    return res;
  };

  const changeStatus = async (status: EventStatus) => {
    if ((status === "POSTPONED" || status === "CANCELLED") && statusTarget !== status) {
      setStatusTarget(status);
      return;
    }
    const res = await run("event", () => setEventStatus(event.id, status, statusMessage));
    if (res.success) setStatusTarget(null);
  };

  const inviteWhatsapp = async (r: AdminRequestRow, place?: Place) => {
    // Fenêtre ouverte tout de suite (sinon bloquée par le navigateur), puis dirigée vers WhatsApp.
    const tab = window.open("", "_blank");
    const res = await run(r.id, () => (place ? confirmRequestPlace(r.id, place) : inviteRequest(r.id)));
    if (res.success && res.data && "whatsappUrl" in (res.data as object)) {
      const url = (res.data as { whatsappUrl: string }).whatsappUrl;
      if (tab) tab.location.assign(url);
      else window.location.assign(url);
    } else tab?.close();
  };

  const copyLink = async (r: AdminRequestRow) => {
    const res = await run(r.id, () => inviteRequest(r.id));
    if (res.success && res.data) {
      await navigator.clipboard.writeText((res.data as { message: string }).message);
      setNotice({ ok: true, text: "Message d'invitation copie (a coller dans WhatsApp)." });
    }
  };

  const downloadExcel = async () => {
    const res = await run("export", () => exportEventRequests(event.id));
    if (!res.success || !res.data) return;
    const file = res.data as { buffer: number[]; filename: string };
    const blob = new Blob([new Uint8Array(file.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const askDelete = (target: NonNullable<typeof toDelete>) => {
    setDeleteError("");
    setToDelete(target);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError("");
    const res = toDelete.kind === "event" ? await deleteEvent(event.id) : await deleteRequest(toDelete.request.id);
    setDeleting(false);
    if (!res.success) return setDeleteError(res.message);
    if (toDelete.kind === "event") return router.push("/platform/evenements");
    setToDelete(null);
    setNotice({ ok: true, text: res.message });
    router.refresh();
  };


  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ── En-tête : fil d'Ariane, titre, actions en pilules ─────────────── */}
      <div className="platform-rise flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <div className="-ml-2 mb-3">
            <Breadcrumb items={[{ label: "Supervision", href: "/platform" }, { label: "Événements", href: "/platform/evenements" }, { label: event.title }]} />
          </div>
          <h1 className="text-[28px] font-light leading-tight tracking-tight text-gray-900 dark:text-white sm:text-[36px]">{event.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <StatusPill tone={EVENT_TONE[event.status]}>{EVENT_STATUS_LABELS[event.status]}</StatusPill>
            <StatusPill tone="brand" dot={false}>
              Pack {PACK_LABELS[event.pack]}
            </StatusPill>
            <StatusPill tone={event.format === "WEBINAIRE" ? "info" : "neutral"} dot={false}>
              {EVENT_FORMAT_LABELS[event.format]}
            </StatusPill>
            <span>{[event.edition, event.promoCode ? `Code ${event.promoCode}` : "Aucun code promo"].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/evenements/${event.slug}`} target="_blank" className={pillButton.ghost}>
            <EyeIcon className="h-4 w-4" /> Page publique
          </Link>
          <button type="button" disabled={busy === "export"} onClick={downloadExcel} className={pillButton.ghost}>
            <DownloadIcon className="h-4 w-4" /> {busy === "export" ? "Export…" : "Exporter Excel"}
          </button>
          <button type="button" onClick={() => setEditOpen(true)} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PencilIcon />
            </span>
            Modifier
          </button>
          <button
            type="button"
            onClick={() => askDelete({ kind: "event" })}
            aria-label="Supprimer l'événement"
            title="Supprimer l'événement"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-500 ring-1 ring-gray-200/70 transition hover:bg-error-50 hover:text-error-600 dark:bg-white/[0.05] dark:text-gray-300 dark:ring-white/10 dark:hover:bg-error-500/10"
          >
            <TrashBinIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {notice && (
        <p className={cx("rounded-2xl px-4 py-3 text-sm", notice.ok ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400")}>
          {notice.text}
        </p>
      )}
      {!hasWhatsapp && (
        <p className="rounded-2xl bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
          NEXT_PUBLIC_ELMES_WHATSAPP n&apos;est pas configuré : le bouton « Confirmer sur WhatsApp » est masqué sur la page publique.
        </p>
      )}

      {/* ── Rangée 1 : carte héros (date) + entonnoir ─────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          style={rise(1)}
          className="platform-rise relative flex flex-col justify-between overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-400 p-6 text-white shadow-[0_20px_40px_-18px_rgba(18,74,153,0.75)] lg:col-span-4"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 h-48 w-48 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-12 h-40 w-40 rounded-full bg-white/[0.07]" />
          <div className="relative flex items-start gap-4">
            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-3xl bg-white/15 ring-1 ring-white/25">
              <span className="num text-[34px] font-light leading-none">{dateParts.day}</span>
              <span className="mt-1 text-xs uppercase tracking-wide text-white/80">{dateParts.month}</span>
            </div>
            <div className="min-w-0 pt-1">
              <p className="text-sm text-white/75">{dateParts.weekday}</p>
              <p className="num text-2xl font-light">{dateParts.time}</p>
              <p className="mt-1 truncate text-sm text-white/80">{eventLocationLabel(event)}</p>
            </div>
          </div>
          <div className="relative mt-6 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-white/70">{countdown.label}</p>
              <p className="num text-[34px] font-light leading-none">{countdown.value}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/70">Demandes reçues</p>
              <p className="num text-[34px] font-light leading-none">{event.requests.total}</p>
            </div>
          </div>
        </div>

        <Panel index={2} title="Parcours des inscrits" subtitle="De la demande au client converti" className="lg:col-span-8">
          <div className="grid grid-cols-5 items-end gap-2 sm:gap-3">
            {funnel.map((f, i) => (
              <div key={f.label} className="flex flex-col items-center">
                <p className="num text-xl font-light text-gray-900 dark:text-white sm:text-2xl">{f.value}</p>
                <p className="mb-2 text-[11px] text-gray-500 dark:text-gray-400">{f.pct}%</p>
                <div className="flex h-36 w-full items-end overflow-hidden rounded-2xl bg-gray-50 dark:bg-white/[0.04]">
                  <div
                    className={cx("w-full rounded-2xl transition-[height] duration-700", FUNNEL_COLORS[i])}
                    style={{ height: `${Math.max(f.value ? 8 : 0, f.pct)}%` }}
                  />
                </div>
                <p className="mt-2 truncate text-center text-xs text-gray-600 dark:text-gray-300">{f.label}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* ── Rangée 2 : graphique par commune + taux de présence ───────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel
          index={3}
          title="Demandes par commune ou territoire"
          subtitle={filterCommune ? `Filtre actif : ${filterCommune}` : "Cliquez sur une commune pour filtrer les demandes"}
          action={
            filterCommune ? (
              <button type="button" onClick={() => setFilterCommune("")} className={cx(pillButton.ghost, "h-9 px-4")}>
                Tout afficher
              </button>
            ) : undefined
          }
          className="lg:col-span-8"
        >
          {communeRows.length === 0 ? (
            <Empty icon={<ChatIcon />} title="Pas encore de demande" hint="La répartition par commune apparaîtra dès les premières demandes d'invitation." />
          ) : (
            <div className="-mx-2">
              <CommuneChart rows={communeRows} active={filterCommune} onSelect={(c) => setFilterCommune(filterCommune === c ? "" : c)} />
            </div>
          )}
        </Panel>

        <Panel index={4} title="Taux de présence" subtitle="Présents rapportés aux demandes" className="lg:col-span-4">
          <div className="flex justify-center pt-1">
            <RadialStat percent={attendanceRate} label="présents" gauge size={200} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {PLACES.map((p) => (
              <div key={p} className="rounded-2xl bg-gray-50 px-3 py-3 dark:bg-white/[0.04]">
                <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <span className={cx("h-2 w-2 rounded-full", PLACE_DOT[p])} />
                  {PLACE_SHORT[p]}
                </p>
                <p className="num mt-1 text-xl font-light text-gray-900 dark:text-white">{placeCounts[p]}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Places attribuées par catégorie.</p>
        </Panel>
      </div>

      {/* ── Statut de l'événement ─────────────────────────────────────────── */}
      <Panel
        index={5}
        title="Statut de l'événement"
        subtitle="Brouillon : invisible. Ouvert : demandes acceptées. Programmé : demandes closes, invitations en cours. Terminé : galerie et remerciements affichés."
      >
        <div className="flex flex-wrap gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/[0.05] sm:inline-flex">
          {EVENT_STATUSES.map((s) => {
            const current = s === event.status;
            return (
              <button
                key={s}
                disabled={busy === "event" || current}
                onClick={() => changeStatus(s)}
                className={cx(
                  "h-9 rounded-full px-4 text-sm transition",
                  current ? "bg-brand-500 text-white shadow-[0_6px_14px_-6px_rgba(18,74,153,0.7)]" : "text-gray-600 hover:bg-white hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white"
                )}
              >
                {EVENT_STATUS_LABELS[s]}
              </button>
            );
          })}
        </div>
        {statusTarget && (
          <div className="mt-4 space-y-3">
            <Label>Message aux inscrits ({EVENT_STATUS_LABELS[statusTarget]}) *</Label>
            <TextArea rows={2} value={statusMessage} onChange={setStatusMessage} placeholder="Ex. Reporté au samedi 14 mars, même lieu. Votre invitation reste valable." />
            <div className="flex gap-2">
              <Button size="sm" loading={busy === "event"} onClick={() => changeStatus(statusTarget)}>Confirmer</Button>
              <Button size="sm" variant="outline" onClick={() => setStatusTarget(null)}>Annuler</Button>
            </div>
          </div>
        )}
      </Panel>

      <section style={rise(6)} className="platform-rise overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] dark:bg-white/[0.04] dark:shadow-none">
        <div className="flex flex-wrap items-center gap-3 p-5 sm:p-6">
          <div className="mr-auto">
            <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Demandes d&apos;invitation</h2>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
              {visible.length} affichée{visible.length > 1 ? "s" : ""} sur {requests.length}
            </p>
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, numéro, activité" aria-label="Rechercher une demande" className={cx(searchInput, "w-full pl-4 sm:w-56")} />
        </div>
        {visible.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">Aucune demande pour ces filtres.</p>
        ) : (
          <RequestsKanban
            requests={visible}
            online={event.format === "WEBINAIRE"}
            busy={busy}
            notice={notice}
            run={run}
            onOpen={() => setNotice(null)}
            onWhatsapp={inviteWhatsapp}
            onSms={(r) => run(r.id, () => inviteRequestBySms(r.id))}
            onCopy={copyLink}
            onDelete={(request) => askDelete({ kind: "request", request })}
          />
        )}
      </section>

      <MemoriesEditor event={event} />

      <EventFormDrawer key={editOpen ? "open" : "closed"} open={editOpen} onClose={() => setEditOpen(false)} event={event} />

      <ConfirmDeleteModal
        isOpen={toDelete !== null}
        title={toDelete?.kind === "request" ? "Supprimer cette demande ?" : "Supprimer cet evenement ?"}
        description={
          toDelete?.kind === "request"
            ? `La demande de ${toDelete.request.fullName} (${showPhone(toDelete.request.phone)}) sera supprimee.${toDelete.request.inviteCode ? ` Son code ${toDelete.request.inviteCode} ne marchera plus.` : ""} Cette action est irreversible.`
            : deleteEventText(event)
        }
        error={deleteError}
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function MemoriesEditor({ event }: { event: AdminEventRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [gallery, setGallery] = useState(event.gallery);
  const [thanksText, setThanksText] = useState(event.thanks.text);
  const [partners, setPartners] = useState(event.thanks.partners.map((p) => [p.name, p.url, p.logoUrl].filter(Boolean).join(" | ")).join("\n"));
  const [speakers, setSpeakers] = useState(event.thanks.speakers.map((s) => [s.name, s.role].filter(Boolean).join(" | ")).join("\n"));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setMessage("");
    for (const file of Array.from(files).slice(0, 20)) {
      const data = new FormData();
      data.append("file", file);
      const res = await uploadEventImage(data);
      if (res.success) setGallery((current) => [...current, { url: res.url, caption: "" }]);
      else setMessage(`${file.name} : ${res.error}`);
    }
    setUploading(false);
  };

  const save = async () => {
    setSaving(true);
    const res = await updateEventMemories(event.id, { gallery, thanksText, partners, speakers });
    setSaving(false);
    setMessage(res.message);
    if (res.success) {
      setOpen(false);
      router.refresh();
    }
  };

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">Galerie et remerciements</h2>
          <p className="text-xs text-gray-500">{event.gallery.length} photo(s). Affiches sur la page publique quand l&apos;evenement est Termine.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Modifier</Button>
      </div>

      <Drawer loading={saving} isOpen={open} onClose={() => setOpen(false)} size="xl" title="Galerie et remerciements" description="Photos de l'evenement, message de remerciement, intervenants et partenaires.">
        <div className="space-y-5">
          <div>
            <Label>Photos</Label>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(e) => upload(e.target.files)} className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 dark:text-gray-300" />
            <p className="mt-1.5 text-xs text-gray-500">{uploading ? "Envoi en cours..." : "JPEG, PNG ou WebP, 5 Mo max par photo. La premiere photo est mise en avant."}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {gallery.map((photo, i) => (
                <div key={photo.url} className="space-y-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
                  <Input value={photo.caption} placeholder="Legende" onChange={(e) => setGallery((current) => current.map((g, j) => (j === i ? { ...g, caption: e.target.value } : g)))} />
                  <button onClick={() => setGallery((current) => current.filter((_, j) => j !== i))} className="text-xs text-error-500">Retirer</button>
                </div>
              ))}
            </div>
          </div>
          <div>
            <Label>Message de remerciement (paragraphes separes par une ligne vide)</Label>
            <TextArea rows={4} value={thanksText} onChange={setThanksText} />
          </div>
          <div>
            <Label>Intervenants (« Nom | role », un par ligne)</Label>
            <TextArea rows={3} value={speakers} onChange={setSpeakers} />
          </div>
          <div>
            <Label>Partenaires (« Nom | lien | logo », un par ligne)</Label>
            <TextArea rows={3} value={partners} onChange={setPartners} />
          </div>
          {message && <p className="text-sm text-gray-600 dark:text-gray-300">{message}</p>}
          <div className="flex justify-end">
            <Button onClick={save} loading={saving} disabled={uploading}>Enregistrer</Button>
          </div>
        </div>
      </Drawer>
    </section>
  );
}
