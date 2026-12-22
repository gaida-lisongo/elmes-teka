"use client";

import type { FormEvent } from "react";
import Bouton from "@/components/site/Bouton";
import { AIDE_AU_CHOIX, PACKS } from "@/content/site/packs";
import { isPlan, PLANS, type Plan } from "@/lib/payments/plans";

const ORDRE = Object.keys(PLANS) as Plan[];

/** Le pack conseillé est le plus élevé des trois réponses ; null tant qu'il en manque une. */
function conseiller(form: HTMLFormElement): Plan | null {
  const coches = [...form.querySelectorAll<HTMLInputElement>("input:checked")].map((i) => i.dataset.pack).filter(isPlan);
  if (coches.length < AIDE_AU_CHOIX.questions.length) return null;
  return coches.reduce((haut, p) => (ORDRE.indexOf(p) > ORDRE.indexOf(haut) ? p : haut));
}

/**
 * Trois questions. Le conseil s'affiche avec les styles seuls (`:has()` dans packs.css), donc aussi sans JavaScript ;
 * `onConseil` sert à peindre et à allumer l'enseigne de la scène. Rien n'est envoyé.
 */
export default function Choix({ onConseil }: { onConseil: (plan: Plan | null) => void }) {
  return (
    <form onChange={(e: FormEvent<HTMLFormElement>) => onConseil(conseiller(e.currentTarget))} onReset={() => onConseil(null)} onSubmit={(e) => e.preventDefault()}>
      <h2 id="t-choix" className="m-titre">{AIDE_AU_CHOIX.titre}</h2>
      <div className="pk-questions">
        {AIDE_AU_CHOIX.questions.map((question) => (
          <fieldset key={question.id}>
            <legend>{question.question}</legend>
            <div className="pk-reponses">
              {question.reponses.map((reponse) => (
                <label key={reponse.libelle}>
                  <input type="radio" name={question.id} value={reponse.libelle} data-pack={reponse.pack} />
                  <span>{reponse.libelle}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="pk-conseil" aria-live="polite">
        <p className="pk-attente">Répondez aux trois questions : l&apos;enseigne s&apos;allume avec votre pack.</p>
        {PACKS.map((pack) => (
          <div key={pack.plan} className="pk-resultat" data-resultat={pack.plan}>
            <p>
              <strong>{AIDE_AU_CHOIX.resultats[pack.plan].titre}</strong> <b>{pack.prix}</b>
              <span>{AIDE_AU_CHOIX.resultats[pack.plan].texte}</span>
            </p>
            <div className="pk-actions">
              <Bouton href={pack.bouton.href}>{pack.bouton.libelle}</Bouton>
              <Bouton variante="lien" type="reset">{AIDE_AU_CHOIX.recommencer}</Bouton>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}
