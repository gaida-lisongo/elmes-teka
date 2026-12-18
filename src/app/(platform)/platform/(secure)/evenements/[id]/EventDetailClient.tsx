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
  setRequestStatus,
  updateEventMemories,
} from "@/actions/events.actions";
import { uploadEventImage } from "@/actions/cloudinary.actions";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import { ChatIcon, CheckCircleIcon, CopyIcon, DownloadIcon, EyeIcon, PaperPlaneIcon, PencilIcon, TrashBinIcon } from "@/icons";
import { EVENT_STATUS_LABELS, PACK_LABELS, PLACE_LABELS, REQUEST_STATUS_LABELS, TZ, whatsappLink } from "@/lib/events/constants";
import type { AdminEventRow, AdminRequestRow } from "@/lib/events/data";
import { EVENT_STATUSES, PLACES, REQUEST_STATUSES, type EventStatus, type Place, type RequestStatus } from "@/lib/events/enums";
import ConfirmDeleteModal from "../ConfirmDeleteModal";
import EventFormDrawer from "../EventFormDrawer";
import { deleteEventText, statusColor } from "../EventsClient";

const selectClass =
  "h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300";
const showDate = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const actionClass =
  "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white";
const PLACE_SHORT: Record<Place, string> = { GOLD: "Gold", ARGENT: "Argent", BRONZE: "Bronze" };
const PLACE_STYLE: Record<Place, string> = {
  GOLD: "bg-amber-400 text-amber-950",
  ARGENT: "bg-slate-300 text-slate-900",
  BRONZE: "bg-orange-700 text-white",
};
// Bande de couleur en haut de chaque carte : avancement de la demande.
const STATUS_BAR: Record<RequestStatus, string> = {
  REQUESTED: "bg-gray-300 dark:bg-gray-600",
  QUALIFIED: "bg-blue-light-500",
  INVITED: "bg-brand-500",
  CONFIRMED: "bg-success-500",
  ATTENDED: "bg-success-600",
  CUSTOMER: "bg-warning-500",
  DECLINED: "bg-error-500",
};
const showPhone = (phone: string) => `+${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6, 9)} ${phone.slice(9)}`;

export default function EventDetailClient({ event, requests, hasWhatsapp }: { event: AdminEventRow; requests: AdminRequestRow[]; hasWhatsapp: boolean }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<EventStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState(event.statusMessage);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCommune, setFilterCommune] = useState("");
  const [search, setSearch] = useState("");
  // Suppression : l'événement entier ou une seule demande.
  const [toDelete, setToDelete] = useState<{ kind: "event" } | { kind: "request"; request: AdminRequestRow } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const byCommune = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of requests) counts.set(r.commune, (counts.get(r.commune) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [requests]);

  const visible = requests.filter(
    (r) =>
      (!filterStatus || r.status === filterStatus) &&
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
      if (tab) tab.location.href = url;
      else window.location.href = url;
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

  const stats: Array<[string, number]> = [
    ["Demandes", event.requests.total],
    ["Invites", event.requests.INVITED + event.requests.CONFIRMED + event.requests.ATTENDED + event.requests.CUSTOMER],
    ["Confirmes", event.requests.CONFIRMED + event.requests.ATTENDED + event.requests.CUSTOMER],
    ["Presents", event.requests.ATTENDED + event.requests.CUSTOMER],
    ["Clients", event.requests.CUSTOMER],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/platform/evenements" className="text-sm text-gray-500 hover:text-brand-500">Evenements</Link>
          <h1 className="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">{event.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <Badge size="sm" color={statusColor[event.status]}>{EVENT_STATUS_LABELS[event.status]}</Badge>
            {[event.edition, `Pack ${PACK_LABELS[event.pack]}`, event.commune, showDate(event.startsAt), event.promoCode ? `Code ${event.promoCode}` : "Aucun code promo"]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/evenements/${event.slug}`} target="_blank" className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700">
            <EyeIcon className="h-4 w-4" /> Page publique
          </Link>
          <Button variant="outline" startIcon={<DownloadIcon />} loading={busy === "export"} onClick={downloadExcel}>Exporter Excel</Button>
          <Button variant="outline" startIcon={<PencilIcon />} onClick={() => setEditOpen(true)}>Modifier</Button>
          <Button variant="outline" startIcon={<TrashBinIcon />} onClick={() => askDelete({ kind: "event" })}>Supprimer</Button>
        </div>
      </div>

      {notice && <p className={`text-sm ${notice.ok ? "text-success-600" : "text-error-500"}`}>{notice.text}</p>}
      {!hasWhatsapp && (
        <p className="rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-700">
          NEXT_PUBLIC_ELMES_WHATSAPP n&apos;est pas configure : le bouton « Confirmer sur WhatsApp » est masque sur la page publique.
        </p>
      )}

      <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">Statut de l&apos;evenement</h2>
        <p className="mt-1 text-xs text-gray-500">Brouillon : invisible. Ouvert : demandes acceptees. Programme : demandes closes, invitations en cours. Termine : galerie et remerciements affiches.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {EVENT_STATUSES.map((s) => (
            <button
              key={s}
              disabled={busy === "event" || s === event.status}
              onClick={() => changeStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-sm ${s === event.status ? "bg-brand-500 text-white" : "text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700"}`}
            >
              {EVENT_STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        {statusTarget && (
          <div className="mt-4 space-y-3">
            <Label>Message aux inscrits ({EVENT_STATUS_LABELS[statusTarget]}) *</Label>
            <TextArea rows={2} value={statusMessage} onChange={setStatusMessage} placeholder="Ex. Reporte au samedi 14 mars, meme lieu. Votre invitation reste valable." />
            <div className="flex gap-2">
              <Button size="sm" loading={busy === "event"} onClick={() => changeStatus(statusTarget)}>Confirmer</Button>
              <Button size="sm" variant="outline" onClick={() => setStatusTarget(null)}>Annuler</Button>
            </div>
          </div>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-2xl font-semibold text-gray-800 dark:text-white/90">{value}</p>
          </div>
        ))}
      </section>

      {byCommune.length > 0 && (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">Demandes par commune</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {byCommune.map(([commune, count]) => (
              <button key={commune} onClick={() => setFilterCommune(filterCommune === commune ? "" : commune)} className={`rounded-full px-3 py-1 text-sm ${filterCommune === commune ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"}`}>
                {commune} · {count}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4 dark:border-gray-800">
          <h2 className="mr-auto text-sm font-semibold text-gray-800 dark:text-white/90">Demandes d&apos;invitation ({visible.length})</h2>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, numero, activite" className={`${selectClass} w-48`} />
          <select className={selectClass} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Tous les statuts</option>
            {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{REQUEST_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        {visible.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">Aucune demande pour ces filtres.</p>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((r, index) => {
              const locked = busy === r.id || r.status === "DECLINED";
              const toConfirm = r.place && ["REQUESTED", "QUALIFIED", "INVITED"].includes(r.status);
              return (
                <article
                  key={r.id}
                  style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
                  className={`request-card-in group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-theme-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-theme-lg dark:bg-gray-900 ${toConfirm ? "border-success-300 dark:border-success-800" : "border-gray-200 dark:border-gray-800"} ${busy === r.id ? "pointer-events-none opacity-60" : ""}`}
                >
                  <span className={`h-1 w-full ${STATUS_BAR[r.status]}`} aria-hidden />

                  <div className="flex items-start justify-between gap-2 px-4 pt-3">
                    <button
                      disabled={busy === r.id}
                      onClick={() => askDelete({ kind: "request", request: r })}
                      className="-ml-1 flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-error-50 hover:text-error-500 focus-visible:outline-2 focus-visible:outline-error-500 disabled:opacity-40 dark:hover:bg-error-500/10"
                      title="Supprimer la demande"
                      aria-label={`Supprimer la demande de ${r.fullName}`}
                    >
                      <TrashBinIcon className="h-4 w-4" />
                    </button>
                    <select
                      className="h-8 rounded-full border border-gray-200 bg-gray-50 px-2.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                      value={r.status}
                      disabled={busy === r.id}
                      aria-label="Statut de la demande"
                      onChange={(e) => run(r.id, () => setRequestStatus(r.id, e.target.value as RequestStatus))}
                    >
                      {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{REQUEST_STATUS_LABELS[s]}</option>)}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 px-4 pt-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                      {initials(r.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-800 dark:text-white/90" title={r.fullName}>{r.fullName}</p>
                      <a href={whatsappLink(r.phone, `Bonjour ${r.fullName.split(" ")[0]}, `)} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-500 hover:underline">
                        {showPhone(r.phone)}
                      </a>
                    </div>
                  </div>

                  <div className="space-y-1 px-4 pt-3 text-sm text-gray-600 dark:text-gray-300">
                    <p className="truncate" title={`${r.metier} · ${r.commune}`}>{r.metier} · <span className="text-gray-500">{r.commune}</span></p>
                    <p className="text-xs text-gray-500">{r.sellers} · {r.stores}</p>
                    <p className="text-xs text-gray-400">{r.source} · {showDate(r.createdAt)}{r.inviteCode ? ` · ${r.inviteCode}` : ""}</p>
                  </div>

                  <div className="mt-auto px-4 pt-4">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Place</p>
                    {/* Choisir une place confirme la demande et ouvre WhatsApp avec le QR. */}
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="radiogroup" aria-label={`Place de ${r.fullName}`}>
                      {PLACES.map((p) => (
                        <button
                          key={p}
                          role="radio"
                          aria-checked={r.place === p}
                          disabled={locked}
                          onClick={() => r.place !== p && inviteWhatsapp(r, p)}
                          title={`${PLACE_LABELS[p]} : confirme la demande et envoie le QR`}
                          className={`rounded-lg py-1.5 text-xs font-semibold transition disabled:opacity-40 ${r.place === p ? `${PLACE_STYLE[p]} shadow-theme-xs` : "text-gray-500 hover:bg-white hover:text-gray-800 dark:hover:bg-gray-700 dark:hover:text-white"}`}
                        >
                          {PLACE_SHORT[p]}
                        </button>
                      ))}
                    </div>
                    {toConfirm && r.place && (
                      <button
                        disabled={busy === r.id}
                        onClick={() => r.place && inviteWhatsapp(r, r.place)}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-success-500 py-2 text-xs font-semibold text-white transition hover:bg-success-600 disabled:opacity-40"
                        title="Confirme la demande et ouvre WhatsApp avec le QR"
                      >
                        <CheckCircleIcon className="h-4 w-4" /> Confirmer et envoyer le QR
                      </button>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-1 border-t border-gray-100 px-2 py-2 dark:border-gray-800">
                    <button disabled={locked} onClick={() => inviteWhatsapp(r)} className={actionClass} title="Ouvre WhatsApp avec le message d'invitation">
                      <ChatIcon className="h-4 w-4" /> WhatsApp
                    </button>
                    <button disabled={locked} onClick={() => run(r.id, () => inviteRequestBySms(r.id))} className={actionClass} title="Envoie l'invitation par SMS">
                      <PaperPlaneIcon className="h-4 w-4" /> SMS
                    </button>
                    <button disabled={locked} onClick={() => copyLink(r)} className={actionClass} title="Copie le message (liste de diffusion WhatsApp)" aria-label="Copier le message d'invitation">
                      <CopyIcon className="h-4 w-4" />
                    </button>
                    {r.inviteCode && (
                      <Link href={`/evenements/invitation/${r.inviteCode}`} target="_blank" className={actionClass} title="Voir l'invitation et le QR" aria-label="Voir l'invitation et le QR">
                        <EyeIcon className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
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
