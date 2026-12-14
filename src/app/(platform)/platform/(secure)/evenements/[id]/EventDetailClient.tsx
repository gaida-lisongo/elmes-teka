"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  confirmRequestPlace,
  deleteEvent,
  deleteRequest,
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
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { ChatIcon, CheckCircleIcon, CopyIcon, EyeIcon, PaperPlaneIcon, PencilIcon, TrashBinIcon } from "@/icons";
import { EVENT_STATUS_LABELS, PACK_LABELS, PLACE_LABELS, REQUEST_STATUS_LABELS, TZ, whatsappLink } from "@/lib/events/constants";
import type { AdminEventRow, AdminRequestRow } from "@/lib/events/data";
import { EVENT_STATUSES, PLACES, REQUEST_STATUSES, type EventStatus, type Place, type RequestStatus } from "@/lib/events/enums";
import ConfirmDeleteModal from "../ConfirmDeleteModal";
import EventFormDrawer from "../EventFormDrawer";
import { deleteEventText, statusColor } from "../EventsClient";

const selectClass =
  "h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300";
const showDate = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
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
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                {["Personne", "Commerce", "Source", "Recue", "Place", "Statut", "Actions"].map((h) => (
                  <TableCell key={h} isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500">{h}</TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {visible.length === 0 && (
                <TableRow>
                  <TableCell className="px-4 py-6 text-sm text-gray-500">Aucune demande pour ces filtres.</TableCell>
                </TableRow>
              )}
              {visible.map((r) => (
                <TableRow key={r.id} className={busy === r.id ? "opacity-50" : ""}>
                  <TableCell className="px-4 py-3">
                    <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{r.fullName}</p>
                    <a href={whatsappLink(r.phone, `Bonjour ${r.fullName.split(" ")[0]}, `)} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-500">
                      {showPhone(r.phone)}
                    </a>
                    {r.inviteCode && <p className="font-mono text-xs text-gray-500">{r.inviteCode}</p>}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                    <p>{r.metier} · {r.commune}</p>
                    <p className="text-xs text-gray-500">{r.sellers} · {r.stores}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-gray-500">{r.source}</TableCell>
                  <TableCell className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">{showDate(r.createdAt)}</TableCell>
                  <TableCell className="px-4 py-3">
                    {/* Choix fait par l'invité dans le catalogue WhatsApp : confirme la demande et ouvre WhatsApp avec le QR. */}
                    <select
                      className={selectClass}
                      value={r.place ?? ""}
                      disabled={busy === r.id || r.status === "DECLINED"}
                      title="Place choisie dans le catalogue WhatsApp : confirme la demande et envoie le QR"
                      onChange={(e) => e.target.value && inviteWhatsapp(r, e.target.value as Place)}
                    >
                      <option value="">Choisir…</option>
                      {PLACES.map((p) => <option key={p} value={p}>{PLACE_LABELS[p]}</option>)}
                    </select>
                    {/* Place validée par l'invité depuis le lien du catalogue : il reste à confirmer et envoyer le QR. */}
                    {r.place && ["REQUESTED", "QUALIFIED", "INVITED"].includes(r.status) && (
                      <button
                        disabled={busy === r.id}
                        onClick={() => r.place && inviteWhatsapp(r, r.place)}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-success-500 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                        title="Confirme la demande et ouvre WhatsApp avec le QR"
                      >
                        <CheckCircleIcon className="h-3.5 w-3.5" /> Confirmer
                      </button>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <select className={selectClass} value={r.status} disabled={busy === r.id} onChange={(e) => run(r.id, () => setRequestStatus(r.id, e.target.value as RequestStatus))}>
                      {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{REQUEST_STATUS_LABELS[s]}</option>)}
                    </select>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <button disabled={busy === r.id || r.status === "DECLINED"} onClick={() => inviteWhatsapp(r)} className="inline-flex items-center gap-1 rounded-lg bg-success-500 px-2.5 py-1.5 font-medium text-white disabled:opacity-40" title="Ouvre WhatsApp avec le message d'invitation">
                        <ChatIcon className="h-3.5 w-3.5" /> WhatsApp
                      </button>
                      <button disabled={busy === r.id || r.status === "DECLINED"} onClick={() => run(r.id, () => inviteRequestBySms(r.id))} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-gray-600 ring-1 ring-gray-200 disabled:opacity-40 dark:text-gray-300 dark:ring-gray-700" title="Envoie l'invitation par SMS">
                        <PaperPlaneIcon className="h-3.5 w-3.5" /> SMS
                      </button>
                      <button disabled={busy === r.id || r.status === "DECLINED"} onClick={() => copyLink(r)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-gray-600 ring-1 ring-gray-200 disabled:opacity-40 dark:text-gray-300 dark:ring-gray-700" title="Copie le message (liste de diffusion WhatsApp)">
                        <CopyIcon className="h-3.5 w-3.5" /> Copier
                      </button>
                      {r.inviteCode && (
                        <Link href={`/evenements/invitation/${r.inviteCode}`} target="_blank" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-gray-600 ring-1 ring-gray-200 dark:text-gray-300 dark:ring-gray-700">
                          <EyeIcon className="h-3.5 w-3.5" /> QR
                        </Link>
                      )}
                      <button disabled={busy === r.id} onClick={() => askDelete({ kind: "request", request: r })} className="inline-flex items-center rounded-lg px-2 py-1.5 text-gray-500 ring-1 ring-gray-200 hover:bg-error-50 hover:text-error-500 disabled:opacity-40 dark:ring-gray-700" title="Supprimer la demande" aria-label={`Supprimer la demande de ${r.fullName}`}>
                        <TrashBinIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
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
