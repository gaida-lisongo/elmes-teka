import Image from "next/image";
import { COMPARER, PACKS_FIN, PACKS_NOTES, QUESTIONS_PRIX } from "@/content/site/packs";
import { ChevronDownIcon } from "@/icons";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import Comparatif from "./Comparatif";

export function Comparer() {
  return (
    <Section id="comparer" aria-labelledby="comparer-titre">
      <Apparait className="st-tete">
        <Titre id="comparer-titre" coupe={COMPARER.coupe}>{COMPARER.titre}</Titre>
        <div><p className="st-texte">{COMPARER.texte}</p></div>
      </Apparait>
      <Comparatif />
    </Section>
  );
}

export function Questions() {
  return (
    <Section fond="clair" aria-labelledby="questions-titre">
      <Apparait>
        <Titre id="questions-titre" coupe={QUESTIONS_PRIX.coupe}>{QUESTIONS_PRIX.titre}</Titre>
      </Apparait>
      <div className="pk-bas">
        <div className="pk-faq">
          {QUESTIONS_PRIX.liste.map(({ q, a }, i) => (
            <details key={q} open={i === 0}>
              <summary>{q}<ChevronDownIcon aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <Apparait className="st-carte pk-savoir">
          <h3 className="st-titre st-titre--3">{QUESTIONS_PRIX.aSavoir}</h3>
          <ul>
            {PACKS_NOTES.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Apparait>
      </div>
    </Section>
  );
}

export function Fin() {
  const { titre, coupe, texte, boutonPrincipal, boutonSecondaire } = PACKS_FIN;
  return (
    <Section aria-labelledby="t-fin">
      <Apparait className="pk-fin">
        <div className="pk-fin-texte">
          <Titre id="t-fin" coupe={coupe} chapeau={texte}>{titre}</Titre>
          <div className="pk-actions">
            <Bouton href={boutonPrincipal.href}>{boutonPrincipal.libelle}</Bouton>
            <Bouton variante="lien" href={boutonSecondaire.href}>{boutonSecondaire.libelle}</Bouton>
          </div>
        </div>
        <div className="pk-fin-photo">
          <Image src="/images/smart/vente.webp" alt="Une vendeuse, téléphone en main, remet un sachet de riz à une cliente." fill sizes="(min-width: 64rem) 36rem, 92vw" />
        </div>
      </Apparait>
    </Section>
  );
}
