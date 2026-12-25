import ContactForm from "@/components/marketing/ContactForm";
import { CONTACT } from "@/content/site/contact";
import { elmesWhatsapp, whatsappLink } from "@/lib/events/constants";
import { PLANS } from "@/lib/payments/plans";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";

/** Le titre, puis les moyens les plus rapides de nous joindre. */
export function Ouverture() {
  const { titre, coupe, texte, telephone, whatsapp, email } = CONTACT;
  const numero = elmesWhatsapp();
  return (
    <section className="st-section--clair ct-ouverture" aria-labelledby="titre-page">
      <div className="st-conteneur">
        <div className="ct-une">
          <Titre niveau={1} geant id="titre-page" coupe={coupe}>{titre}</Titre>
          <p className="st-texte">{texte}</p>
        </div>
        <div className="st-carte--nuit ct-joindre st-entree">
          <a href={telephone.href} className="ct-numero">
            <span>{telephone.libelle}</span>
            <strong>{telephone.affiche}</strong>
          </a>
          <div className="ct-autres">
            {numero && (
              <Bouton href={whatsappLink(numero, whatsapp.message)} target="_blank" rel="noopener noreferrer">
                {whatsapp.libelle}
              </Bouton>
            )}
            <Bouton variante="lien" href={email.href}>{email.affiche}</Bouton>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Ecrire() {
  const { titre, coupe } = CONTACT.formulaire;
  return (
    <Section id="message" aria-labelledby="t-message">
      <div className="ct-ecrire">
        <Titre id="t-message" coupe={coupe} chapeau={CONTACT.delai}>{titre}</Titre>
        <div className="st-carte ct-formulaire">
          <ContactForm />
        </div>
      </div>
    </Section>
  );
}

export function Horaires() {
  const { titre, coupe, note, liste } = CONTACT.horaires;
  const { libelle, lignes } = CONTACT.adresse;
  // Échelle commune des barres : de la première ouverture à la dernière fermeture.
  const ouverts = liste.flatMap((h) => (h.plage ? [h.plage] : []));
  const debut = Math.min(...ouverts.map(([d]) => d));
  const duree = Math.max(...ouverts.map(([, f]) => f)) - debut;
  const part = (heures: number) => `${(heures / duree) * 100}%`;
  return (
    <Section fond="clair" id="horaires" aria-labelledby="t-horaires">
      <Titre id="t-horaires" coupe={coupe} className="mb-10">{titre}</Titre>
      <Apparait>
        <dl className="ct-heures">
          {liste.map(({ jours, heures, plage }) => (
            <div key={jours}>
              <dt>{jours}</dt>
              <dd>{heures}</dd>
              <dd className="ct-barre" aria-hidden="true">
                {plage && <i style={{ left: part(plage[0] - debut), width: part(plage[1] - plage[0]) }} />}
              </dd>
            </div>
          ))}
        </dl>
        <div className="ct-sous">
          <p className="st-note">{note}</p>
          <address>
            <strong>{libelle}</strong>
            {lignes.map((ligne) => <span key={ligne} className="block">{ligne}</span>)}
          </address>
        </div>
      </Apparait>
    </Section>
  );
}

export function Appel() {
  const { titre, coupe, bouton, packs } = CONTACT.appel;
  const { STARTER, BUSINESS, PREMIUM } = PLANS;
  return (
    <Section aria-labelledby="t-appel">
      <Apparait className="st-tete ct-appel">
        <Titre id="t-appel" coupe={coupe}>{titre}</Titre>
        <div>
          <p className="st-texte">
            {STARTER.name} à {STARTER.annualUsd}&nbsp;$, {BUSINESS.name} à {BUSINESS.annualUsd}&nbsp;$ ou {PREMIUM.name} à {PREMIUM.annualUsd}&nbsp;$ par an.
          </p>
          <div className="flex flex-wrap items-center gap-x-7">
            <Bouton variante="nuit" href={bouton.href}>{bouton.libelle}</Bouton>
            <Bouton variante="lien" href={packs.href}>{packs.libelle}</Bouton>
          </div>
        </div>
      </Apparait>
    </Section>
  );
}
