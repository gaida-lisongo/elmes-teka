"use client";

import { useEffect, useState } from "react";
import { CHAPITRES, HERO } from "@/content/site/accueil";
import { useAvenue } from "../kit/contexte";

const POINTS = [...CHAPITRES.map((c) => ({ u: c.numero, id: c.id, nom: c.repere })), { u: 9, id: "pricing", nom: "Les prix" }, { u: 11, id: "comment", nom: "Commencer" }];

/** Repère permanent : une rangée de fenêtres qui s'allument à mesure qu'on avance dans l'avenue. */
export default function Repere({ nuit, onNuit }: { nuit: boolean | null; onNuit: () => void }) {
  const { suivre, trois } = useAvenue();
  const [ici, setIci] = useState(0);
  useEffect(() => suivre((u) => setIci(Math.max(0, POINTS.findLastIndex((p) => u >= p.u - 0.12)))), [suivre]);
  if (!trois) return null;
  return (
    <nav className="ac-repere" aria-label="Repère de la visite">
      <p>
        {ici < 9 && <span className="ac-repere-no">{ici}</span>} {POINTS[ici].nom}
      </p>
      <ol>
        {POINTS.map((p, i) => (
          <li key={p.id}>
            <a href={`#${p.id}`} aria-current={i === ici ? "step" : undefined} className={i <= ici ? "allumee" : ""}>
              <span className="sr-only">{p.nom}</span>
            </a>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onNuit}>
        {nuit ? "Voir de jour" : "Voir de nuit"}
      </button>
      {ici < 9 && <a className="ac-passer" href="#pricing">{HERO.passerLaVisite.libelle}</a>}
    </nav>
  );
}
