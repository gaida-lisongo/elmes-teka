"use client";

import { useEffect, useRef, useState } from "react";
import { choosePlace } from "@/actions/events.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { trackPixelCustom } from "@/components/events/MetaPixel";
import { PLACE_LABELS, whatsappLink } from "@/lib/events/constants";
import type { Place } from "@/lib/events/enums";
import { ChatIcon, CheckCircleIcon } from "@/icons";

/** Valide la place choisie dans le catalogue : la demande passe à « Invité », l'équipe confirme et envoie le QR. */
export default function PlaceChoiceForm({
  slug,
  title,
  whatsapp,
  place,
  initialPhone,
}: {
  slug: string;
  title: string;
  whatsapp: string | null;
  place: Place;
  initialPhone: string;
}) {
  const [phone, setPhone] = useState(initialPhone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ firstName: string; message: string } | null>(null);
  const autoSent = useRef(false);

  const submit = async (value: string) => {
    setSaving(true);
    setError("");
    const res = await choosePlace({ eventSlug: slug, place, phone: value });
    setSaving(false);
    if (res.success) {
      // Prospect engagé (pas encore qualifié : la qualification reste décidée par l'équipe), dédoublonné avec la Conversions API par l'event_id du serveur.
      if (res.data.placeEventId) trackPixelCustom("PlaceChosen", { content_name: title, content_category: "TEKA-Talk", place }, res.data.placeEventId);
      setDone({ firstName: res.data.firstName, message: res.message });
    }
    else setError(res.message);
  };

  // Numéro déjà dans le lien : la place est validée dès l'ouverture, sans saisie.
  useEffect(() => {
    if (initialPhone && !autoSent.current) {
      autoSent.current = true;
      void submit(initialPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (done) {
    // Message pré-rempli reconnu par l'agent IA WhatsApp, qui félicite l'invité.
    const text = `J'ai valide ma place ${PLACE_LABELS[place]} au TEKA-Talk « ${title} ». ${done.firstName}`;
    return (
      <div className="space-y-4 text-center">
        <CheckCircleIcon className="mx-auto h-10 w-10 text-success-500" />
        <p className="text-lg font-semibold" style={{ color: "#0F172A" }}>Merci {done.firstName}, votre place est générée !</p>
        <p className="inline-block rounded-full px-4 py-1.5 text-sm font-semibold" style={{ background: "#ECFDF3", color: "#027A48" }}>
          Place {PLACE_LABELS[place]}
        </p>
        <p className="text-sm" style={{ color: "#334155" }}>
          Retournez maintenant sur WhatsApp : l&apos;équipe ELMES vous y envoie votre invitation personnelle avec le QR code d&apos;entrée.
        </p>
        {whatsapp && (
          <a
            href={whatsappLink(whatsapp, text)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-success-500 px-5 py-3 text-sm font-semibold text-white hover:bg-success-600"
          >
            <ChatIcon className="h-4 w-4" /> Retourner sur WhatsApp
          </a>
        )}
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(phone);
      }}
    >
      <p className="text-sm" style={{ color: "#334155" }}>
        Indiquez le numéro WhatsApp utilisé dans votre demande d&apos;invitation pour valider votre place {PLACE_LABELS[place]}.
      </p>
      <div>
        <Label htmlFor="place-phone">Numéro WhatsApp</Label>
        <Input id="place-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812345678" error={Boolean(error)} hint={error} />
      </div>
      <Button type="submit" className="w-full" loading={saving} disabled={!phone.trim()}>
        Valider ma place
      </Button>
    </form>
  );
}
