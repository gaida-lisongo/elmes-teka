"use client";

import { useEffect, useState } from "react";

/**
 * Où j'en suis dans l'histoire : six traits sous le menu sur téléphone, une liste à gauche sur grand écran.
 * Ce sont des ancres : sans JavaScript, elles marchent encore.
 */
export default function Avancement({ titres }: { titres: string[] }) {
  const [ici, setIci] = useState(-1);

  useEffect(() => {
    const blocs = titres.map((_, i) => document.getElementById(`chapitre-${i + 1}`));
    const commences = new Set<number>();
    // Compte tout chapitre dont le début a passé le milieu de l'écran, même sauté par une ancre.
    const oeil = new IntersectionObserver(
      (vus) => {
        vus.forEach((e) => commences[e.isIntersecting ? "add" : "delete"](blocs.indexOf(e.target as HTMLElement)));
        setIci(Math.max(-1, ...commences));
      },
      { rootMargin: "100000px 0px -50% 0px" },
    );
    blocs.forEach((bloc) => bloc && oeil.observe(bloc));
    return () => oeil.disconnect();
  }, [titres]);

  return (
    <nav className="ap-avancement" aria-label="Chapitres de l'histoire">
      <ol>
        {titres.map((titre, i) => (
          <li key={titre}>
            <a href={`#chapitre-${i + 1}`} data-lu={i <= ici || undefined} aria-current={ici === i ? "step" : undefined}>
              <span>{titre}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
