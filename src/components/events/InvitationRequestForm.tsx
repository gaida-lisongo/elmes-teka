"use client";

import { useState } from "react";
import { qualifyRequest, requestInvitation } from "@/actions/events.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Bouton from "@/components/site/Bouton";
import { trackPixel, trackPixelCustom } from "@/components/events/MetaPixel";
import LocalitySelect from "@/components/events/LocalitySelect";
import { SELLER_RANGES, STORE_RANGES, whatsappLink } from "@/lib/events/constants";
import type { EventFormat } from "@/lib/events/enums";
import { SALES_TRACKING, TIMINGS } from "@/lib/events/qualification";
import { ChatIcon, CheckCircleIcon } from "@/icons";

const STEPS = [
  { title: "Vous", hint: "Pour vous envoyer l'invitation sur WhatsApp." },
  { title: "Votre commerce", hint: "Pour vérifier que ce rendez-vous vous correspond." },
];

const QUESTIONS = [
  { name: "salesTracking", label: "Comment notez-vous vos ventes aujourd'hui ?", options: SALES_TRACKING },
  { name: "timing", label: "Quand voulez-vous mieux suivre votre commerce ?", options: TIMINGS },
] as const;

const selectClass = "w-full px-4 focus:outline-hidden";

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
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => ({ ...emptyForm, province }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ firstName: string; groupUrl: string | null } | null>(null);
  // Qualification (facultative) : l'inscription est déjà enregistrée. Ouverte seulement pour une nouvelle demande, avec le jeton remis par le serveur.
  const [requested, setRequested] = useState<{ firstName: string; groupUrl: string | null; token: string } | null>(null);
  const [answers, setAnswers] = useState({ salesTracking: "", timing: "" });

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
    const { firstName, groupUrl, requestToken } = res.data;
    if (requestToken) setRequested({ firstName, groupUrl, token: requestToken });
    else setDone({ firstName, groupUrl });
  };

  const submitAnswers = async () => {
    if (!requested) return;
    if (!answers.salesTracking || !answers.timing) {
      setMessage("Répondez aux deux questions, ou appuyez sur « Passer ».");
      return;
    }
    setSaving(true);
    setMessage("");
    // L'inscription est déjà enregistrée : un échec ici ne doit jamais bloquer l'accès au groupe WhatsApp.
    const res = await qualifyRequest({ token: requested.token, ...answers }).catch(() => null);
    setSaving(false);
    // Même event_id que la Conversions API : Meta ne compte la qualification qu'une fois.
    if (res?.success && res.data.qualifiedEventId) {
      trackPixelCustom("InviteQualified", { content_name: title, content_category: "TEKA-Talk" }, res.data.qualifiedEventId);
    }
    setDone(requested);
  };

  if (done?.groupUrl) {
    return (
      <div className="wb-fini" role="status">
        <CheckCircleIcon />
        <h3 className="st-titre st-titre--3">Merci {done.firstName}, votre inscription est enregistrée.</h3>
        <p>
          Dernière étape : rejoignez le groupe WhatsApp du webinaire. Vous y recevrez les informations et vous commencerez à apprendre avant le direct.
        </p>
        <a href={done.groupUrl} target="_blank" rel="noopener noreferrer" className="st-bouton wb-whatsapp">
          <ChatIcon />
          Rejoindre le groupe WhatsApp
        </a>
        <small>Votre demande doit être acceptée par notre équipe. Les membres du groupe pourront voir votre numéro.</small>
      </div>
    );
  }

  if (done) {
    // Numéro au format 0XXXXXXXXX : l'agent IA WhatsApp s'en sert pour retrouver la demande.
    const digits = form.phone.replace(/\D/g, "");
    const localPhone = `0${digits.startsWith("243") ? digits.slice(3) : digits.replace(/^0/, "")}`;
    const text = `Bonjour ELMES-TEKA, je suis ${form.fullName.trim()} (${form.commune}), numero ${localPhone}. Je viens de demander mon invitation au TEKA-Talk « ${title} ».`;
    return (
      <div className="wb-fini" role="status">
        <CheckCircleIcon />
        <h3 className="st-titre st-titre--3">Merci {done.firstName}, demande reçue.</h3>
        <p>
          {online
            ? "Confirmez sur WhatsApp : vous y recevrez votre invitation personnelle avec le lien de connexion."
            : "Confirmez sur WhatsApp : vous y recevrez votre invitation personnelle avec l'adresse et votre QR code d'entrée."}
        </p>
        {whatsapp && (
          <a href={whatsappLink(whatsapp, text)} target="_blank" rel="noopener noreferrer" className="st-bouton wb-whatsapp">
            <ChatIcon />
            Confirmer sur WhatsApp
          </a>
        )}
        {whatsapp && <small>Enregistrez notre numéro pour recevoir l&apos;invitation.</small>}
      </div>
    );
  }

  if (requested) {
    return (
      <div className="wb-form">
        <div role="status">
          <p className="wb-avance">Votre inscription est enregistrée.</p>
          <p className="wb-form-aide">Deux questions rapides, pour mieux vous aider.</p>
        </div>
        <div className="wb-champs">
          {QUESTIONS.map(({ name, label, options }) => (
            <fieldset key={name} className="wb-question">
              <legend>{label}</legend>
              {options.map((option) => (
                <label key={option} className="wb-choix">
                  <input
                    type="radio"
                    name={name}
                    value={option}
                    checked={answers[name] === option}
                    onChange={() => {
                      setAnswers((current) => ({ ...current, [name]: option }));
                      setMessage("");
                    }}
                  />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          {message && <p className="wb-erreur" role="alert">{message}</p>}
          <div className="wb-gestes">
            <Bouton variante="lien" disabled={saving} onClick={() => setDone(requested)}>Passer</Bouton>
            <Bouton onClick={submitAnswers} disabled={saving} aria-busy={saving}>{saving ? "Envoi…" : "Continuer"}</Bouton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wb-form">
      <div>
        <div className="wb-avance">
          <span>{STEPS[step].title}</span>
          <span>Étape {step + 1} sur {STEPS.length}</span>
        </div>
        <div className="wb-avance-barre">
          <div style={{ transform: `scaleX(${(step + 1) / STEPS.length})` }} />
        </div>
        <p className="wb-form-aide">{STEPS[step].hint}</p>
      </div>

      {/* Champ piège pour les robots, invisible pour les visiteurs */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => update("website", e.target.value)} />

      <div className="wb-champs">
        {step === 0 ? (
          <>
            <div>
              <Label htmlFor="inv-nom">Nom complet *</Label>
              <Input id="inv-nom" value={form.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="Ex. Grâce Mbuyi" error={!!errors.fullName} hint={errors.fullName} />
            </div>
            <div>
              <Label htmlFor="inv-tel">Numéro WhatsApp *</Label>
              <Input id="inv-tel" type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="0812345678" error={!!errors.phone} hint={errors.phone || "L'invitation arrive sur ce numéro."} />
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
              <Label htmlFor="inv-activite">Votre activité *</Label>
              <Input id="inv-activite" value={form.metier} onChange={(e) => update("metier", e.target.value)} placeholder="Ex. quincaillerie, alimentation, pharmacie" error={!!errors.metier} hint={errors.metier} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="inv-vendeurs">Vendeurs *</Label>
                <select id="inv-vendeurs" className={selectClass} value={form.sellers} onChange={(e) => update("sellers", e.target.value)}>
                  <option value="">Choisir…</option>
                  {SELLER_RANGES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                {errors.sellers && <p className="wb-erreur mt-1.5">{errors.sellers}</p>}
              </div>
              <div>
                <Label htmlFor="inv-boutiques">Boutiques *</Label>
                <select id="inv-boutiques" className={selectClass} value={form.stores} onChange={(e) => update("stores", e.target.value)}>
                  <option value="">Choisir…</option>
                  {STORE_RANGES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                {errors.stores && <p className="wb-erreur mt-1.5">{errors.stores}</p>}
              </div>
            </div>
            <label className="wb-accord">
              <input type="checkbox" checked={form.consent} onChange={(e) => update("consent", e.target.checked)} />
              J&apos;accepte qu&apos;ELMES-TEKA me contacte sur WhatsApp ou par SMS au sujet de cet événement.
            </label>
            {errors.consent && <p className="wb-erreur">{errors.consent}</p>}
          </>
        )}

        {message && <p className="wb-erreur" role="alert">{message}</p>}

        <div className="wb-gestes">
          {step > 0 ? (
            <Bouton variante="lien" onClick={() => setStep(0)}>Précédent</Bouton>
          ) : (
            <span />
          )}
          {step === 0 ? (
            <Bouton onClick={() => validateStep() && setStep(1)}>Suivant</Bouton>
          ) : (
            <Bouton onClick={submit} disabled={saving} aria-busy={saving}>{saving ? "Envoi…" : "Demander mon invitation"}</Bouton>
          )}
        </div>
      </div>
    </div>
  );
}
