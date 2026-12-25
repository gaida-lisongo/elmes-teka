"use client";

import { useState } from "react";
import { sendContactMessage } from "@/app/(marketing)/contact/actions";
import Bouton from "@/components/site/Bouton";
import styles from "@/components/site/contact/formulaire.module.css";
import { CONTACT } from "@/content/site/contact";
import { CheckCircleIcon } from "@/icons";

const T = CONTACT.formulaire;

type FormState = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

export default function ContactForm() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<FormState>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  function validate(): boolean {
    const next: Partial<FormState> = {};
    if (!form.name.trim()) next.name = "Le nom complet est requis.";
    if (!form.email.trim()) next.email = "L'adresse email est requise.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      next.email = "L'adresse email n'est pas valide.";
    if (!form.subject) next.subject = "Veuillez choisir un sujet.";
    if (!form.message.trim()) next.message = "Le message est requis.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name as keyof FormState]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setServerError(null);
    const result = await sendContactMessage({
      name: form.name,
      email: form.email,
      phone: form.phone || undefined,
      subject: form.subject,
      message: form.message,
    });
    setSubmitting(false);
    if (result.ok) {
      setSent(true);
    } else {
      setServerError(result.error ?? "Une erreur est survenue.");
    }
  }

  if (sent) {
    return (
      <div className="ct-fini" role="status">
        <CheckCircleIcon className={styles.succesIcone} aria-hidden="true" />
        <h3 className="st-titre st-titre--3">{T.succes.titre}</h3>
        <p className="st-texte">{T.succes.texte}</p>
        <Bouton
          variante="secondaire"
          onClick={() => {
            setForm(EMPTY_FORM);
            setErrors({});
            setSent(false);
          }}
        >
          {T.succes.encore}
        </Bouton>
      </div>
    );
  }

  /** Attributs communs d'un champ, et son message d'erreur relié pour les lecteurs d'écran. */
  const champ = (name: keyof FormState) => ({
    id: `cf-${name}`,
    name,
    value: form[name],
    onChange: handleChange,
    className: styles.champ,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `cf-${name}-erreur` : undefined,
  });
  const erreur = (name: keyof FormState) =>
    errors[name] && <p id={`cf-${name}-erreur`} role="alert" className={styles.erreur}>{errors[name]}</p>;

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.formulaire}>
      <div>
        <label htmlFor="cf-name" className={styles.libelle}>{T.champs.nom} *</label>
        <input {...champ("name")} type="text" autoComplete="name" required placeholder={T.exemples.nom} />
        {erreur("name")}
      </div>

      <div className="ct-paire">
        <div>
          <label htmlFor="cf-email" className={styles.libelle}>{T.champs.email} *</label>
          <input {...champ("email")} type="email" autoComplete="email" required placeholder={T.exemples.email} />
          {erreur("email")}
        </div>
        <div>
          <label htmlFor="cf-phone" className={styles.libelle}>{T.champs.telephone}</label>
          <input {...champ("phone")} type="tel" autoComplete="tel" placeholder={T.exemples.telephone} />
        </div>
      </div>

      <div>
        <label htmlFor="cf-subject" className={styles.libelle}>{T.champs.sujet} *</label>
        <select {...champ("subject")} required>
          <option value="">{T.choisir}</option>
          {T.sujets.map(({ valeur, libelle }) => <option key={valeur} value={valeur}>{libelle}</option>)}
        </select>
        {erreur("subject")}
      </div>

      <div>
        <label htmlFor="cf-message" className={styles.libelle}>{T.champs.message} *</label>
        <textarea {...champ("message")} rows={5} required placeholder={T.exemples.message} />
        {erreur("message")}
      </div>

      {serverError && <p role="alert" className={styles.alerte}>{serverError}</p>}

      <Bouton type="submit" disabled={submitting} aria-busy={submitting}>
        {submitting ? T.envoi : T.bouton}
      </Bouton>
    </form>
  );
}
