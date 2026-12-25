"use client";

import { useEffect, useState } from "react";
import { VideoIcon } from "@/icons";

type Props = { etapes: string[]; video: boolean; questions: boolean };

/**
 * Où j'en suis dans la fiche : une barre de numéros sous le menu sur téléphone, une colonne sur grand écran.
 * Ce sont des ancres : sans JavaScript, elles marchent encore.
 */
export default function Reperes({ etapes, video, questions }: Props) {
  const [ici, setIci] = useState(-1);

  useEffect(() => {
    const blocs = etapes.map((_, i) => document.getElementById(`etape-${i + 1}`));
    const commencees = new Set<number>();
    // Compte toute étape dont le début a passé le tiers de l'écran, même sautée par une ancre : on lit la dernière.
    const oeil = new IntersectionObserver(
      (vus) => {
        vus.forEach((e) => commencees[e.isIntersecting ? "add" : "delete"](blocs.indexOf(e.target as HTMLElement)));
        setIci(Math.max(-1, ...commencees));
      },
      { rootMargin: "100000px 0px -64% 0px" },
    );
    blocs.forEach((bloc) => bloc && oeil.observe(bloc));
    return () => oeil.disconnect();
  }, [etapes]);

  return (
    <nav className="gd-reperes" aria-label="Étapes de la fiche">
      <ol>
        {video && (
          <li>
            <a href="#video"><span className="gd-repere-no"><VideoIcon aria-hidden="true" /></span><span className="gd-repere-nom">La vidéo</span></a>
          </li>
        )}
        {etapes.map((titre, i) => (
          <li key={titre}>
            <a href={`#etape-${i + 1}`} aria-current={ici === i ? "step" : undefined}>
              <span className="gd-repere-no">{i + 1}</span><span className="gd-repere-nom">{titre}</span>
            </a>
          </li>
        ))}
        {questions && (
          <li className="gd-repere-faq">
            <a href="#faq"><span className="gd-repere-nom">Questions fréquentes</span></a>
          </li>
        )}
      </ol>
    </nav>
  );
}
