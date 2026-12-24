import { AIDE_AU_CHOIX, PACKS } from "@/content/site/packs";
import { PLANS } from "@/lib/payments/plans";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import FormulaireChoix from "./FormulaireChoix";

/** Trois questions ; le pack conseillé est le plus élevé des trois réponses (règle dans packs.css). */
export default function Aide() {
  return (
    <Section fond="nuit" id="aide" aria-labelledby="t-choix">
      <Apparait>
        <Titre id="t-choix" coupe={AIDE_AU_CHOIX.coupe}>{AIDE_AU_CHOIX.titre}</Titre>
      </Apparait>
      <FormulaireChoix>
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
          <p className="pk-attente">{AIDE_AU_CHOIX.attente}</p>
          {PACKS.map(({ plan, bouton }) => (
            <div key={plan} className="pk-resultat" data-resultat={plan}>
              <h3 className="st-titre st-titre--3">{AIDE_AU_CHOIX.resultats[plan].titre}</h3>
              <p className="pk-prix"><strong>{PLANS[plan].annualUsd} $</strong> par an</p>
              <p>{AIDE_AU_CHOIX.resultats[plan].texte}</p>
              <div className="pk-actions">
                <Bouton href={bouton.href}>{bouton.libelle}</Bouton>
                <Bouton variante="lien" type="reset">{AIDE_AU_CHOIX.recommencer}</Bouton>
              </div>
            </div>
          ))}
        </div>
      </FormulaireChoix>
    </Section>
  );
}
