"use client";

import { useEffect, useState, type ReactNode } from "react";
import Bouton from "@/components/site/Bouton";
import { APPEL_FINAL } from "@/content/site/accueil";
import { AIDE_AU_CHOIX, PACKS, PACKS_INTRO } from "@/content/site/packs";
import { PLANS, type Plan } from "@/lib/payments/plans";
import Cadre from "../kit/Cadre";
import { useAvenue } from "../kit/contexte";
import { Etape, Parcours, Surface } from "../kit/Parcours";
import Choix from "./Choix";
import * as P from "./places";
import { PARCOURS, TITRE_LIGNES } from "./plans";
import Repere from "./Repere";
import "../kit/surfaces.css";
import "./packs.css";

const ANCRES = [
  { id: "starter", u: 0.42 },
  { id: "business", u: 1.45 },
  { id: "premium", u: 2.35 },
  { id: "aide", u: 3.1 },
];
/** Images fixes de cette page : à côté de celles de l'avenue. */
const image = (nom: string) => `../packs/${nom}`;
const [STARTER, BUSINESS, PREMIUM] = PACKS;
const enseigne = (plan: Plan) => `${PLANS[plan].name} ${PLANS[plan].annualUsd} $`;

function Contenu({ pack, children }: { pack: (typeof PACKS)[number]; children?: ReactNode }) {
  return (
    <>
      <h2 className="pk-nom" id={`t-${pack.plan}`}>{PLANS[pack.plan].name}</h2>
      <p className="pk-prix">
        <strong>{PLANS[pack.plan].annualUsd} $</strong> <span>par an</span>
      </p>
      <p className="pk-accroche">{pack.accroche}</p>
      <p className="pk-pour">{pack.pour}</p>
      <ul className="pk-points">
        {pack.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {children}
      <div className="pk-actions">
        <Bouton href={pack.bouton.href}>{pack.bouton.libelle}</Bouton>
        <Bouton href="#comparer" variante="lien">Comparer</Bouton>
      </div>
    </>
  );
}

function Starter() {
  return (
    <Etape u={0} id="starter" affiche={image("starter")} alt="À la tombée de la nuit, une seule boutique est allumée dans la rue." priorite aria-label={PLANS.STARTER.name} className="pk-ouverture">
      <Surface large={P.TITRE} haut={P.TITRE_M} de={-1} a={0.66} repos={0} className="m-banderole pk-calicot">
        <h1 className="m-banderole-toile">
          {TITRE_LIGNES.map((t) => (
            <span key={t}>{t} </span>
          ))}
        </h1>
      </Surface>
      <Surface large={P.INTRO} haut={P.INTRO_M} de={-1} a={0.66} aHaut={0.2} repos={0} className="m-ardoise">
        <p className="pk-intro">{PACKS_INTRO.texte}</p>
        <Bouton href="#aide" variante="lien">{AIDE_AU_CHOIX.titre}</Bouton>
      </Surface>
      <Surface large={P.STARTER} haut={P.STARTER_M} de={-1} a={0.66} deHaut={0.2} repos={0.35} className="m-ardoise">
        <Contenu pack={STARTER} />
      </Surface>
    </Etape>
  );
}

function Business() {
  return (
    <Etape u={1} id="business" affiche={image("business")} alt="Vue des toits : cinq boutiques de la rue sont allumées." aria-labelledby="t-BUSINESS" className="pk-droite">
      <Surface large={P.BUSINESS} haut={P.BUSINESS_M} de={0.93} a={1.75} repos={1.45} className="m-planche pk-business">
        <Contenu pack={BUSINESS} />
      </Surface>
    </Etape>
  );
}

function Premium() {
  return (
    <Etape u={2} id="premium" affiche={image("premium")} alt="La nuit, toute la rue est allumée, et une fenêtre à l'étage aussi." aria-labelledby="t-PREMIUM" className="pk-droite">
      <Surface large={P.FENETRE_NOM} de={2.15} a={2.72} repos={2.35} className="m-kraft pk-fenetre">
        <p>Le Conseiller</p>
      </Surface>
      <Surface large={P.PREMIUM} haut={P.PREMIUM_M} de={1.95} a={2.74} repos={2.35} className="m-papier pk-premium">
        <Contenu pack={PREMIUM} />
      </Surface>
    </Etape>
  );
}

/** Repeint l'enseigne 3D selon le moment de la visite et le conseil donné. */
function Peintre({ conseil }: { conseil: Plan | null }) {
  const { trois, avec, suivre } = useAvenue();
  useEffect(() => {
    let avant = "?";
    return suivre((u) => {
      const texte = u < 2.55 ? enseigne("STARTER") : u > 4.5 ? "Votre boutique" : conseil ? enseigne(conseil) : "";
      if (texte === avant) return;
      avec((m) => {
        avant = texte;
        m.ecrire(texte);
        m.allumer(texte !== "");
      });
    });
  }, [trois, avec, suivre, conseil]);
  return null;
}

function Fin() {
  return (
    <Etape u={6} affiche={image("fin")} alt="Au carrefour, la nuit : la rue est éclairée et votre boutique aussi." aria-labelledby="t-fin">
      <Surface large={P.FIN} haut={P.FIN_M} de={5.9} a={7} repos={6.3} className="m-planche pk-fin">
        <h2 id="t-fin" className="m-titre pk-titre">Allumez votre boutique</h2>
        <p className="pk-intro">{APPEL_FINAL.texte}</p>
        <div className="pk-actions">
          <Bouton href={APPEL_FINAL.boutonPrincipal.href}>{APPEL_FINAL.boutonPrincipal.libelle}</Bouton>
          <Bouton href={APPEL_FINAL.boutonSecondaire.href} variante="lien">{APPEL_FINAL.boutonSecondaire.libelle}</Bouton>
        </div>
      </Surface>
    </Etape>
  );
}

/** La page Packs. `children` (rendu par le serveur) : le comptoir avec le registre et les questions. */
export default function Packs({ children }: { children?: ReactNode }) {
  const [conseil, setConseil] = useState<Plan | null>(null);
  return (
    <Cadre parcours={PARCOURS}>
      <Peintre conseil={conseil} />
      <Parcours de={0} a={3.55} ecrans={1.5} ancres={ANCRES}>
        <Starter />
        <Business />
        <Premium />
        <Etape u={3} id="aide" affiche={image("choix")} alt="La boutique vue de face, enseigne vierge, prête à être peinte." aria-labelledby="t-choix" className="pk-aide">
          <Surface large={P.CHOIX} haut={P.CHOIX_M} de={2.9} a={4} repos={3.2} className="m-ardoise pk-choix">
            <Choix onConseil={setConseil} />
          </Surface>
        </Etape>
        <Repere conseil={conseil} />
      </Parcours>
      <div className="pk-comptoir">{children}</div>
      <Parcours de={6} a={6.5} ecrans={1}>
        <Fin />
      </Parcours>
    </Cadre>
  );
}

