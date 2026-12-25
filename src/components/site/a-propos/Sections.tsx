import { A_PROPOS } from "@/content/site/a-propos";
import Bouton from "../Bouton";
import { insecables } from "../guide/texte";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";

/** L'entreprise ELMES, et ELMES-TEKA comme un de ses produits. */
export function Entreprise() {
  const { titre, coupe, nom, texte, produit, direction, siege, telephone, email } = A_PROPOS.entreprise;
  return (
    <Section fond="nuit" id="elmes" aria-labelledby="t-elmes">
      <Titre id="t-elmes" coupe={insecables(coupe)}>{insecables(titre)}</Titre>
      <Apparait>
        <p className="ap-sigle">
          {nom.map(([sigle, suite]) => <span key={sigle}><b>{sigle}</b>{suite} </span>)}
        </p>
      </Apparait>
      <div className="ap-societe">
        <Apparait className="ap-societe-texte">
          <p className="st-texte">{texte}</p>
          <p className="ap-produit">{produit}</p>
        </Apparait>
        <Apparait retard={0.08}>
          <dl className="ap-reperes">
            <div><dt>Siège social</dt><dd>{siege}</dd></div>
            <div><dt>Direction</dt><dd>{direction}</dd></div>
            <div><dt>Téléphone</dt><dd><a href={telephone.href}>{telephone.libelle}</a></dd></div>
            <div><dt>E-mail</dt><dd><a href={email.href}>{email.libelle}</a></dd></div>
          </dl>
        </Apparait>
      </div>
    </Section>
  );
}

export function Convictions() {
  const { convictions, appel, packs, compte } = A_PROPOS;
  return (
    <Section fond="clair" aria-labelledby="t-convictions">
      <Titre id="t-convictions" coupe={convictions.coupe}>{convictions.titre}</Titre>
      <ul className="ap-convictions">
        {convictions.liste.map((c) => (
          <li key={c.titre}>
            <Apparait className="ap-conviction">
              <h3 className="st-titre">{c.titre}</h3>
              <p className="st-texte">{c.texte}</p>
            </Apparait>
          </li>
        ))}
      </ul>
      <div className="ap-appel">
        <Bouton href={appel.href}>{appel.libelle}</Bouton>
        <Bouton variante="lien" href={packs.href}>{packs.libelle}</Bouton>
        <Bouton variante="lien" href={compte.href}>{compte.libelle}</Bouton>
      </div>
    </Section>
  );
}
