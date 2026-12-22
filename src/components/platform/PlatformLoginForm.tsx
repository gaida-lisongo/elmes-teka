"use client";

import { useState, useTransition } from "react";
import { requestAdminMagicLink } from "@/actions/platform.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import Bouton from "@/components/site/Bouton";
import styles from "@/components/site/contact/formulaire.module.css";

/** Demande du lien magique de l'administrateur ; variante « site » aux couleurs du site public. */
export default function PlatformLoginForm({ tone = "light" }: { tone?: "light" | "site" }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const res = await requestAdminMagicLink(email);
      setMessage({ ok: res.success, text: res.message });
    });
  }

  if (tone === "site") {
    return (
      <form onSubmit={submit} className={styles.formulaire}>
        <div>
          <label htmlFor="footer-admin-email" className={styles.libelle}>Votre e-mail</label>
          <input
            id="footer-admin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={styles.champ}
          />
        </div>
        <Bouton type="submit" disabled={isPending}>
          {isPending ? "Envoi du lien..." : "Recevoir mon lien"}
        </Bouton>
        <p role="status" className={message && !message.ok ? styles.erreur : "text-base font-semibold empty:hidden"}>{message?.text}</p>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div>
        <Label>Adresse e-mail</Label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@elmes.cd" />
      </div>
      {message && <p className={`text-sm ${message.ok ? "text-success-600" : "text-error-500"}`}>{message.text}</p>}
      <Button type="submit" className="w-full" loading={isPending}>
        {isPending ? "Envoi du lien..." : "Recevoir mon lien de connexion"}
      </Button>
    </form>
  );
}
