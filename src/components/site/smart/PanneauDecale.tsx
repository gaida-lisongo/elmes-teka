import type { ReactNode } from "react";
import Apparait from "./Apparait";
import Defilement from "./Defilement";

type Props = {
  /** Titre, texte et bouton, à gauche. */
  intro: ReactNode;
  /** Nom du carrousel pour les lecteurs d'écran. */
  libelle: string;
  /** Les vues : une par enfant. */
  children: ReactNode;
};

/** Texte à gauche, panneau nuit à droite d'où dépassent les photos qui défilent. */
export default function PanneauDecale({ intro, libelle, children }: Props) {
  return (
    <div className="st-decale">
      <Apparait className="st-decale-intro">{intro}</Apparait>
      <div className="st-decale-panneau">
        <Defilement libelle={libelle}>{children}</Defilement>
      </div>
    </div>
  );
}
