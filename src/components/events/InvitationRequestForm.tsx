"use client";

import { useState } from "react";
import { choosePlaceAfterRequest, requestInvitation } from "@/actions/events.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { trackPixel, trackPixelCustom } from "@/components/events/MetaPixel";
import LocalitySelect from "@/components/events/LocalitySelect";
import { PLACE_DESCRIPTIONS, PLACE_LABELS, SELLER_RANGES, STORE_RANGES, whatsappLink } from "@/lib/events/constants";
import { PLACES, type EventFormat, type Place } from "@/lib/events/enums";
import { ChatIcon, CheckCircleIcon } from "@/icons";

const STEPS = [
  { title: "Vous", hint: "Pour vous envoyer l'invitation sur WhatsApp." },
  { title: "Votre commerce", hint: "Pour vérifier que ce TEKA-Talk vous correspond." },
  { title: "Votre place", hint: "Demande enregistrée. Choisissez votre place : toutes sont gratuites, seul l'emplacement dans la salle change." },
];

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10";

const emptyForm = { fullName: "", phone: "", province: "Kinshasa", commune: "", metier: "", sellers: "", stores: "", consent: false, website: "" };

export default function InvitationRequestForm({
  slug,
  title,
  whatsapp,
  province = "Kinshasa",
  format = "PRESENTIEL",
}: {
  slug: string;
  title: string;
  whatsapp: string | null;
  /** Province de l'événement : présélectionnée, l'inscrit peut en changer. */
  province?: string;
  format?: EventFormat;
}) {
  const online = format === "WEBINAIRE";
  // Webinaire : pas de place dans une salle, donc deux étapes seulement.
  const steps = online ? STEPS.slice(0, 2) : STEPS;
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => ({ ...emptyForm, province }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ firstName: string; place: Place | null; groupUrl?: string | null } | null>(null);
  // Étape 3 (facultative) : ouverte seulement pour une nouvelle demande, avec le jeton remis par le serveur.
  const [requested, setRequested] = useState<{ firstName: string; placeToken: string } | null>(null);
  const [place, setPlace] = useState<Place | null>(null);

  const update = (field: keyof typeof emptyForm, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (form.fullName.trim().length < 3) next.fullName = "Indiquez votre nom.";
      const digits = form.phone.replace(/\D/g, "");
      const local = digits.startsWith("243") ? digits.slice(3) : digits.replace(/^0/, "");
      if (!/^[89]\d{8}$/.test(local)) next.phone = "Numéro WhatsApp congolais, ex. 0812345678.";
      if (!form.province || !form.commune) next.commune = "Choisissez votre province et votre commune, ville ou territoire.";
    } else {
      if (form.metier.trim().length < 2) next.metier = "Indiquez votre activité.";
      if (!form.sellers) next.sellers = "Choisissez une réponse.";
      if (!form.stores) next.stores = "Choisissez une réponse.";
      if (!form.consent) next.consent = "Votre accord est nécessaire.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSaving(true);
    setMessage("");
    const params = new URLSearchParams(window.location.search);
    const res = await requestInvitation({
      eventSlug: slug,
      ...form,
      tracking: {
        utmSource: params.get("utm_source") ?? undefined,
        utmMedium: params.get("utm_medium") ?? undefined,
        utmCampaign: params.get("utm_campaign") ?? undefined,
        utmContent: params.get("utm_content") ?? undefined,
        fbclid: params.get("fbclid") ?? undefined,
        pageUrl: window.location.href,
      },
    });
    setSaving(false);
    if (!res.success) {
      setMessage(res.message);
      if (res.errors) {
        setErrors(res.errors);
        if (res.errors.fullName || res.errors.phone || res.errors.commune) setStep(0);
      }
      return;
    }
    trackPixel("Lead", { content_name: title, content_category: "TEKA-Talk" }, res.data.metaEventId);
    // Webinaire : pas d'emplacement dans une salle, l'étape « Votre place » est sautée.
    if (res.data.placeToken && !online) {
      setRequested({ firstName: res.data.firstName, placeToken: res.data.placeToken });
      setStep(2);
    } else setDone({ firstName: res.data.firstName, place: null, groupUrl: res.data.groupUrl });
  };

  const submitPlace = async () => {
    if (!requested) return;
    if (!place) {
      setMessage("Choisissez une place, ou appuyez sur « Plus tard ».");
      return;
    }
    setSaving(true);
    setMessage("");
    const res = await choosePlaceAfterRequest({ token: requested.placeToken, place });
    setSaving(false);
    if (!res.success) {
      setMessage(res.message);
      return;
    }
    // Prospect engagé (pas encore qualifié : la qualification reste décidée par l'équipe) : dédoublonné avec la Conversions API par l'event_id renvoyé par le serveur.
    if (res.data.placeEventId) {
      trackPixelCustom("PlaceChosen", { content_name: title, content_category: "TEKA-Talk", place: res.data.place }, res.data.placeEventId);
    }
    setDone({ firstName: res.data.firstName, place: res.data.place });
  };

  if (done?.groupUrl) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success-50 text-success-600">
          <CheckCircleIcon />
        </span>
        <h3 className="text-lg font-semibold text-gray-900">Merci {done.firstName}, votre inscription est enregistrée.</h3>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Dernière étape : rejoignez le groupe WhatsApp du webinaire. Vous y recevrez les informations et vous commencerez à apprendre avant le direct.
        </p>
        <a
          href={done.groupUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white"
          style={{ background: "#15803D" }}
        >
          <ChatIcon className="h-5 w-5" />
          Rejoindre le groupe WhatsApp
        </a>
        <p className="mt-3 text-xs text-gray-500">Votre demande doit être acceptée par notre équipe. Les membres du groupe pourront voir votre numéro.</p>
      </div>
    );
  }

  if (done) {
    // Numéro au format 0XXXXXXXXX : l'agent IA WhatsApp s'en sert pour créer le lien de la place choisie.
    const digits = form.phone.replace(/\D/g, "");
    const localPhone = `0${digits.startsWith("243") ? digits.slice(3) : digits.replace(/^0/, "")}`;
    const text = done.place
      ? `Bonjour ELMES-TEKA, je suis ${form.fullName.trim()} (${form.commune}), numero ${localPhone}. Je viens de demander mon invitation au TEKA-Talk « ${title} » et j'ai choisi la place ${PLACE_LABELS[done.place]}.`
      : `Bonjour ELMES-TEKA, je suis ${form.fullName.trim()} (${form.commune}), numero ${localPhone}. Je viens de demander mon invitation au TEKA-Talk « ${title} ».`;
    return (
      <div className="text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success-50 text-success-600">
          <CheckCircleIcon />
        </span>
        {done.place ? (
          <>
            <h3 className="text-lg font-semibold text-gray-900">Bravo {done.firstName}, votre place {PLACE_LABELS[done.place]} est générée.</h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Dernière étape : confirmez sur WhatsApp. Vous y recevrez votre invitation personnelle, avec l&apos;adresse et votre QR code d&apos;entrée.
            </p>
          </>
        ) : (
          <>
            <h3 className="text-lg font-semibold text-gray-900">Merci {done.firstName}, demande reçue.</h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              {online
                ? "Confirmez sur WhatsApp : vous y recevrez votre invitation personnelle avec le lien de connexion."
                : "Confirmez sur WhatsApp : nous vous y aidons à choisir votre place, puis vous recevez votre invitation personnelle avec l'adresse et votre QR code d'entrée."}
            </p>
          </>
        )}
        {whatsapp && (
          <a
            href={whatsappLink(whatsapp, text)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white"
            style={{ background: "#22C55E" }}
          >
            <ChatIcon className="h-5 w-5" />
            Confirmer sur WhatsApp
          </a>
        )}
        {whatsapp && <p className="mt-3 text-xs text-gray-500">Enregistrez notre numéro pour recevoir l&apos;invitation.</p>}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5">
        <div className="mb-2 flex justify-between text-xs font-medium text-gray-500">
          <span>Étape {step + 1} sur {steps.length} · {steps[step].title}</span>
          <span>{Math.round(((step + 1) / steps.length) * 100)}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-gray-100">
          <div className="h-1.5 rounded-full transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%`, background: "#22C55E" }} />
        </div>
        <p className="mt-3 text-sm text-gray-500">{steps[step].hint}</p>
      </div>

      {/* Champ piège pour les robots, invisible pour les visiteurs */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => update("website", e.target.value)} />

      <div className="space-y-4">
        {step === 2 ? (
          <div role="radiogroup" aria-label="Votre place" className="space-y-3">
            {PLACES.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={place === p}
                onClick={() => {
                  setPlace(p);
                  setMessage("");
                }}
                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${place === p ? "border-success-500 bg-success-50 ring-2 ring-success-500/30" : "border-gray-200 hover:border-gray-300"}`}
              >
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${place === p ? "border-success-500" : "border-gray-300"}`}>
                  {place === p && <span className="h-2.5 w-2.5 rounded-full bg-success-500" />}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-gray-900">Place {PLACE_LABELS[p]} · gratuite</span>
                  <span className="mt-0.5 block text-sm text-gray-600">{PLACE_DESCRIPTIONS[p]}</span>
                </span>
              </button>
            ))}
          </div>
        ) : step === 0 ? (
          <>
            <div>
              <Label>Nom complet *</Label>
              <Input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="Ex. Grâce Mbuyi" error={!!errors.fullName} hint={errors.fullName} />
            </div>
            <div>
              <Label>Numéro WhatsApp *</Label>
              <Input type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="0812345678" error={!!errors.phone} hint={errors.phone || "L'invitation arrive sur ce numéro."} />
            </div>
            <LocalitySelect
              province={form.province}
              locality={form.commune}
              onProvince={(v) => update("province", v)}
              onLocality={(v) => update("commune", v)}
              selectClass={selectClass}
              provinceLabel="Province de votre commerce *"
              localityLabel="Commune, ville ou territoire *"
              error={errors.commune}
            />
          </>
        ) : (
          <>
            <div>
              <Label>Votre activité *</Label>
              <Input value={form.metier} onChange={(e) => update("metier", e.target.value)} placeholder="Ex. quincaillerie, alimentation, pharmacie" error={!!errors.metier} hint={errors.metier} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Vendeurs *</Label>
                <select className={selectClass} value={form.sellers} onChange={(e) => update("sellers", e.target.value)}>
                  <option value="">Choisir…</option>
                  {SELLER_RANGES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                {errors.sellers && <p className="mt-1.5 text-xs text-error-500">{errors.sellers}</p>}
              </div>
              <div>
                <Label>Boutiques *</Label>
                <select className={selectClass} value={form.stores} onChange={(e) => update("stores", e.target.value)}>
                  <option value="">Choisir…</option>
                  {STORE_RANGES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                {errors.stores && <p className="mt-1.5 text-xs text-error-500">{errors.stores}</p>}
              </div>
            </div>
            <label className="flex items-start gap-3 text-sm text-gray-600">
              <input type="checkbox" checked={form.consent} onChange={(e) => update("consent", e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300" />
              J&apos;accepte qu&apos;ELMES-TEKA me contacte sur WhatsApp ou par SMS au sujet de cet événement.
            </label>
            {errors.consent && <p className="text-xs text-error-500">{errors.consent}</p>}
          </>
        )}

        {message && <p className="text-sm text-error-500">{message}</p>}

        <div className="flex justify-between gap-3 pt-2">
          {step === 2 ? (
            // La demande est déjà envoyée : pas de retour, la place peut aussi être choisie plus tard sur WhatsApp.
            <Button variant="outline" disabled={saving} onClick={() => requested && setDone({ firstName: requested.firstName, place: null })}>Plus tard</Button>
          ) : step > 0 ? (
            <Button variant="outline" onClick={() => setStep(0)}>Précédent</Button>
          ) : (
            <span />
          )}
          {step === 2 ? (
            <Button onClick={submitPlace} loading={saving}>{saving ? "Envoi…" : "Valider ma place"}</Button>
          ) : step === 0 ? (
            <Button onClick={() => validateStep() && setStep(1)}>Suivant</Button>
          ) : (
            <Button onClick={submit} loading={saving}>{saving ? "Envoi…" : "Demander mon invitation"}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
