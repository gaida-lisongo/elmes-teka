import Image from "next/image";
import type { CSSProperties } from "react";
import Money from "@/components/common/Money";
import { DEMO, HERO } from "@/content/site/accueil";
import Bouton from "../Bouton";
import { ARTICLES, niveau } from "../ecrans/calculs";
import { CarteAnneau, CarteCourbe, CarteDonnee } from "../smart/CartesDonnees";
import Exemple from "../smart/Exemple";
import Titre from "../Titre";

const { mois, soir } = DEMO;
const retard = (s: number) => ({ "--retard": `${s}s` }) as CSSProperties;

export default function Ouverture() {
  return (
    <section className="st-section--clair ac-ouverture" aria-labelledby="titre-page">
      <div className="st-conteneur">
        <div className="ac-une">
          <Titre niveau={1} geant coupe="dans" id="titre-page" className="ac-une-titre">{HERO.titre}</Titre>
          <div className="ac-une-texte">
            <p className="st-texte">{HERO.sousTitre}</p>
            <Bouton variante="lien" href={HERO.boutonSecondaire.href}>{HERO.boutonSecondaire.libelle}</Bouton>
          </div>
          <div className="ac-une-photo st-entree">
            <div>
              <Image src="/images/smart/vente.webp" alt="Une vendeuse, téléphone en main, remet un sachet de riz à une cliente." fill priority sizes="(min-width: 64rem) 22rem, (min-width: 48rem) 40vw, 92vw" />
            </div>
            <Bouton href={HERO.boutonPrincipal.href}>{HERO.boutonPrincipal.libelle}</Bouton>
          </div>
        </div>

        <div className="ac-donnees">
          <div className="st-entree" style={retard(0.08)}>
            <CarteCourbe
              titre="Ventes par mois"
              mention={<Exemple />}
              valeur={<Money amount={mois.cdf[mois.cdf.length - 1]} currency="CDF" />}
              points={mois.cdf}
              noms={mois.noms}
              debut={<Money amount={mois.cdf[0]} currency="CDF" />}
              fin={<Money amount={mois.cdf[mois.cdf.length - 1]} currency="CDF" />}
            />
          </div>
          <div className="st-entree" style={retard(0.16)}>
            <CarteAnneau titre="Ce qui reste ce soir" mention={<Exemple />} nuit part={soir.cdf.reste / soir.cdf.ventes}>
              <p className="st-donnee-valeur"><Money amount={soir.cdf.reste} currency="CDF" /></p>
              <p className="ac-sous">sur <Money amount={soir.cdf.ventes} currency="CDF" /> de ventes</p>
            </CarteAnneau>
          </div>
          <div className="st-entree" style={retard(0.24)}>
            <CarteDonnee titre="Stock de la boutique" mention={<Exemple />}>
              <ul className="ac-stock">
                {ARTICLES.map((a) => (
                  <li key={a.code} data-ton={niveau(a.stock).ton}>
                    <span>{a.nom}</span>
                    <span>{niveau(a.stock).nom}</span>
                    <strong>{a.stock}</strong>
                  </li>
                ))}
              </ul>
            </CarteDonnee>
          </div>
        </div>
      </div>
    </section>
  );
}
