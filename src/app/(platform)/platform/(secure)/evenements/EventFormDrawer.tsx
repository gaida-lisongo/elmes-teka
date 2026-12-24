"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createEvent, updateEvent, type EventInput } from "@/actions/events.actions";
import { uploadEventImage } from "@/actions/cloudinary.actions";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import LocalitySelect from "@/components/events/LocalitySelect";
import { EVENT_FORMAT_LABELS, PACK_LABELS, TZ } from "@/lib/events/constants";
import type { AdminEventRow } from "@/lib/events/data";
import { EVENT_FORMATS, EVENT_PACKS } from "@/lib/events/enums";
import { normalizeWhatsappGroupUrl } from "@/lib/events/whatsapp-group";

const STEPS = [
  { title: "L'article", hint: "Le titre court et intrigant, l'accroche du flyer et le pack présenté.", fields: ["title", "slug", "pack"] },
  { title: "Date et lieu", hint: "Présentiel : le lieu est public, l'adresse exacte n'est envoyée qu'aux invités. Webinaire : le lien n'est envoyé qu'aux invités.", fields: ["date", "durationMinutes", "format", "province", "commune", "meetingUrl", "whatsappGroupUrl", "seats"] },
  { title: "Contenu", hint: "Une idée par ligne. Programme : « 0:05 | Problème ».", fields: ["promoCode", "coverUrl"] },
] as const;

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const emptyForm = (): EventInput => ({
  slug: "", title: "", tagline: "", edition: "", pack: "STARTER", summary: "", story: "", highlights: "", programme: "", criteria: "",
  date: "", time: "16:00", durationMinutes: "90", format: "PRESENTIEL", province: "Kinshasa", commune: "", venueName: "", venueAddress: "", meetingUrl: "", whatsappGroupUrl: "",
  seats: "30", promoCode: "", coverUrl: "",
});

export function eventToForm(e: AdminEventRow): EventInput {
  const start = new Date(e.startsAt);
  return {
    slug: e.slug, title: e.title, tagline: e.tagline, edition: e.edition, pack: e.pack, summary: e.summary, story: e.story,
    highlights: e.highlights.join("\n"),
    programme: e.programme.map((p) => (p.time ? `${p.time} | ${p.label}` : p.label)).join("\n"),
    criteria: e.criteria.join("\n"),
    date: start.toLocaleDateString("en-CA", { timeZone: TZ }),
    time: start.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }),
    durationMinutes: String(e.durationMinutes), format: e.format, province: e.province, commune: e.commune,
    venueName: e.venueName, venueAddress: e.venueAddress, meetingUrl: e.meetingUrl, whatsappGroupUrl: e.whatsappGroupUrl,
    seats: String(e.seats), promoCode: e.promoCode ?? "", coverUrl: e.coverUrl ?? "",
  };
}

export default function EventFormDrawer({ open, onClose, event }: { open: boolean; onClose: () => void; event?: AdminEventRow }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<EventInput>(() => (event ? eventToForm(event) : emptyForm()));
  const [slugTouched, setSlugTouched] = useState(Boolean(event));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const update = (field: keyof EventInput, value: string) => {
    setForm((current) => ({ ...current, [field]: value, ...(field === "title" && !slugTouched ? { slug: slugify(value) } : {}) }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (form.title.trim().length < 3) next.title = "Titre obligatoire.";
      if (!/^[a-z0-9-]{3,80}$/.test(form.slug)) next.slug = "Lettres minuscules, chiffres et tirets.";
    } else if (step === 1) {
      if (!form.date || !form.time) next.date = "Date et heure obligatoires.";
      if (!form.province) next.province = "Choisissez la province.";
      if (form.format !== "WEBINAIRE" && !form.commune) next.commune = "Choisissez la commune, la ville ou le territoire.";
      if (form.format === "WEBINAIRE" && form.whatsappGroupUrl?.trim() && !normalizeWhatsappGroupUrl(form.whatsappGroupUrl)) next.whatsappGroupUrl = "Lien de groupe attendu : https://chat.whatsapp.com/…";
      if (!(Number(form.seats) >= 1)) next.seats = "Au moins 1 place.";
      if (!(Number(form.durationMinutes) >= 15)) next.durationMinutes = "15 minutes minimum.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const uploadCover = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    const data = new FormData();
    data.append("file", file);
    const res = await uploadEventImage(data);
    setUploading(false);
    if (res.success) update("coverUrl", res.url);
    else setErrors((current) => ({ ...current, coverUrl: res.error }));
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSaving(true);
    setMessage("");
    const res = event ? await updateEvent(event.id, form) : await createEvent(form);
    setSaving(false);
    if (!res.success) {
      setMessage(res.message);
      if (res.errors) {
        setErrors(res.errors);
        const first = STEPS.findIndex((s) => s.fields.some((f) => res.errors?.[f]));
        if (first >= 0) setStep(first);
      }
      return;
    }
    onClose();
    if (event) router.refresh();
    else router.push(`/platform/evenements/${res.data.id}`);
  };

  return (
    <Drawer loading={saving} isOpen={open} onClose={onClose} size="xl" title={event ? `Modifier « ${event.title} »` : "Nouvel evenement"} description={STEPS[step].hint}>
      <div className="mb-5">
        <div className="mb-2 flex justify-between text-xs font-medium text-gray-500">
          <span>Etape {step + 1} sur {STEPS.length} · {STEPS[step].title}</span>
          <span>{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
          <div className="h-1.5 rounded-full bg-brand-500 transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      <div className="space-y-4">
        {step === 0 && (
          <>
            <div>
              <Label>Titre *</Label>
              <Input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Quand le patron sort, la caisse maigrit" error={!!errors.title} hint={errors.title} />
            </div>
            <div>
              <Label>Accroche du flyer</Label>
              <Input value={form.tagline} onChange={(e) => update("tagline", e.target.value)} placeholder="Ce que votre caisse ne vous dit pas quand vous n'êtes pas là." />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label>Adresse de la page *</Label>
                <Input value={form.slug} onChange={(e) => { setSlugTouched(true); update("slug", e.target.value.toLowerCase()); }} error={!!errors.slug} hint={errors.slug || `/evenements/${form.slug || "..."}`} />
              </div>
              <div>
                <Label>Edition</Label>
                <Input value={form.edition} onChange={(e) => update("edition", e.target.value.toUpperCase())} placeholder="S1-01" />
              </div>
            </div>
            <div>
              <Label>Pack presente *</Label>
              <select className={selectClass} value={form.pack} onChange={(e) => update("pack", e.target.value)}>
                {EVENT_PACKS.map((p) => <option key={p} value={p}>{PACK_LABELS[p]}</option>)}
              </select>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Date *</Label>
                <Input type="date" value={form.date} onChange={(e) => update("date", e.target.value)} error={!!errors.date} hint={errors.date} />
              </div>
              <div>
                <Label>Heure (Kinshasa) *</Label>
                <Input type="time" value={form.time} onChange={(e) => update("time", e.target.value)} />
              </div>
              <div>
                <Label>Duree (min) *</Label>
                <Input type="number" min="15" value={String(form.durationMinutes)} onChange={(e) => update("durationMinutes", e.target.value)} error={!!errors.durationMinutes} hint={errors.durationMinutes} />
              </div>
            </div>
            <div>
              <Label>Type d&apos;événement *</Label>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-gray-100 p-1 dark:bg-white/[0.05]">
                {EVENT_FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => update("format", f)}
                    aria-pressed={form.format === f}
                    className={`h-10 rounded-xl text-sm transition ${form.format === f ? "bg-white text-gray-900 shadow-[0_1px_3px_rgba(16,43,80,0.12)] dark:bg-white/15 dark:text-white" : "text-gray-500 hover:text-gray-800 dark:text-gray-400"}`}
                  >
                    {EVENT_FORMAT_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>
            <LocalitySelect
              province={form.province ?? ""}
              locality={form.commune}
              onProvince={(v) => update("province", v)}
              onLocality={(v) => update("commune", v)}
              selectClass={selectClass}
              provinceLabel={form.format === "WEBINAIRE" ? "Province cible *" : "Province *"}
              error={errors.commune || errors.province}
              disabledLocality={form.format === "WEBINAIRE"}
            />
            <div>
              <Label>Places *</Label>
              <Input type="number" min="1" value={String(form.seats)} onChange={(e) => update("seats", e.target.value)} error={!!errors.seats} hint={errors.seats} />
            </div>
            {form.format === "WEBINAIRE" ? (
              <>
              <div>
                <Label>Groupe WhatsApp des inscrits</Label>
                <Input value={form.whatsappGroupUrl ?? ""} onChange={(e) => update("whatsappGroupUrl", e.target.value)} placeholder="https://chat.whatsapp.com/..." error={!!errors.whatsappGroupUrl} hint={errors.whatsappGroupUrl || "Proposé à la fin de l'inscription, à la place de la discussion WhatsApp. Vide : la discussion reste proposée."} />
              </div>
              <div>
                <Label>Lien du webinaire</Label>
                <Input value={form.meetingUrl ?? ""} onChange={(e) => update("meetingUrl", e.target.value)} placeholder="https://meet.google.com/..." error={!!errors.meetingUrl} hint={errors.meetingUrl || "Envoyé uniquement aux invités, jamais affiché sur la page publique."} />
              </div>
              </>
            ) : (
              <>
                <div>
                  <Label>Nom de la salle</Label>
                  <Input value={form.venueName} onChange={(e) => update("venueName", e.target.value)} placeholder="Salle polyvalente ..." hint="Visible uniquement par les invites." />
                </div>
                <div>
                  <Label>Adresse exacte</Label>
                  <Input value={form.venueAddress} onChange={(e) => update("venueAddress", e.target.value)} placeholder="Avenue, numero, reperes" hint="Jamais affichee sur la page publique." />
                </div>
              </>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <Label>Resume</Label>
              <TextArea rows={2} value={form.summary} onChange={(v) => update("summary", v)} placeholder="Une ou deux phrases qui posent le probleme." />
            </div>
            <div>
              <Label>Histoire (paragraphes separes par une ligne vide)</Label>
              <TextArea rows={5} value={form.story} onChange={(v) => update("story", v)} />
            </div>
            <div>
              <Label>Ce que vous allez vivre (une idee par ligne)</Label>
              <TextArea rows={3} value={form.highlights} onChange={(v) => update("highlights", v)} />
            </div>
            <div>
              <Label>Programme (« heure | etape », une par ligne)</Label>
              <TextArea rows={5} value={form.programme} onChange={(v) => update("programme", v)} placeholder={"0:00 | Situation : l'histoire\n0:05 | Probleme"} />
            </div>
            <div>
              <Label>Pour qui ? (un critere par ligne)</Label>
              <TextArea rows={3} value={form.criteria} onChange={(v) => update("criteria", v)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Code promo de l&apos;edition</Label>
                <Input value={form.promoCode} onChange={(e) => update("promoCode", e.target.value.toUpperCase())} placeholder="S1-01" error={!!errors.promoCode} hint={errors.promoCode || "Cree au prealable dans Codes promo."} />
              </div>
              <div>
                <Label>Image de couverture</Label>
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(e) => uploadCover(e.target.files?.[0])} className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 dark:text-gray-300" />
                <p className={`mt-1.5 text-xs ${errors.coverUrl ? "text-error-500" : "text-gray-500"}`}>
                  {uploading ? "Envoi..." : errors.coverUrl || (form.coverUrl ? "Image enregistree." : "JPEG, PNG ou WebP, 5 Mo max.")}
                </p>
              </div>
            </div>
          </>
        )}

        {message && <p className="text-sm text-error-500">{message}</p>}

        <div className="flex justify-between gap-3 pt-2">
          {step > 0 ? <Button variant="outline" onClick={() => setStep(step - 1)}>Precedent</Button> : <span />}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => validateStep() && setStep(step + 1)}>Suivant</Button>
          ) : (
            <Button onClick={submit} loading={saving} disabled={uploading}>{saving ? "Enregistrement..." : event ? "Enregistrer" : "Creer le brouillon"}</Button>
          )}
        </div>
      </div>
    </Drawer>
  );
}
