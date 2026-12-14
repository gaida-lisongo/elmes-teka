"use client";

import { useEffect, useRef, useState } from "react";
import { choosePlace } from "@/actions/events.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { PLACE_LABELS } from "@/lib/events/constants";
import type { Place } from "@/lib/events/enums";
import { CheckCircleIcon } from "@/icons";

/** Valide la place choisie dans le catalogue : la demande passe à « Invité », l'équipe confirme et envoie le QR. */
export default function PlaceChoiceForm({ slug, place, initialPhone }: { slug: string; place: Place; initialPhone: string }) {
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
    if (res.success) setDone({ firstName: res.data.firstName, message: res.message });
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
    return (
      <div className="space-y-3 text-center">
        <CheckCircleIcon className="mx-auto h-10 w-10 text-success-500" />
        <p className="text-lg font-semibold" style={{ color: "#0F172A" }}>Merci {done.firstName} !</p>
        <p className="text-sm" style={{ color: "#334155" }}>
          {done.message} Bon choix : place {PLACE_LABELS[place]}. L&apos;équipe ELMES confirme votre place et vous envoie votre QR code d&apos;entrée sur WhatsApp.
        </p>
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
