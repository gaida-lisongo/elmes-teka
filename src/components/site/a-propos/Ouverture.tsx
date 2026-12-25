import { A_PROPOS } from "@/content/site/a-propos";
import Bouton from "../Bouton";
import Titre from "../Titre";
import { Parasols } from "./Dessins";

/** Le titre en très grand, posé sur une rangée de parasols de marché. */
export default function Ouverture() {
  const { titre, coupe, texte, liens } = A_PROPOS;
  return (
    <section className="st-section--clair ap-ouverture" aria-labelledby="titre-page">
      <div className="st-conteneur ap-une">
        <Titre niveau={1} geant id="titre-page" coupe={coupe}>{titre}</Titre>
        <div className="ap-une-texte">
          <p className="st-texte">{texte}</p>
          <div className="ap-liens">
            {liens.map((l) => <Bouton key={l.href} variante="lien" href={l.href}>{l.libelle}</Bouton>)}
          </div>
        </div>
      </div>
      <div className="ap-parasols st-entree"><Parasols /></div>
    </section>
  );
}
