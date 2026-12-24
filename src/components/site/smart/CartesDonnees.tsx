"use client";

import * as m from "motion/react-m";
import type { CSSProperties, ReactNode } from "react";

type Base = {
  titre: string;
  /** Toujours `<Exemple />` si les chiffres viennent de DEMO. */
  mention?: ReactNode;
  nuit?: boolean;
  className?: string;
};

/* Le tracé hérite de l'état de l'`Apparait` qui l'entoure ; dans `.st-entree`, il se joue en CSS au chargement. */
const trace = (longueur: number) => ({
  cache: { strokeDashoffset: longueur, transition: { duration: 0 } },
  visible: { strokeDashoffset: 0, transition: { duration: 0.9, ease: "easeOut" as const } },
});

/** Petite carte de chiffres : cadre commun, contenu libre. */
export function CarteDonnee({ titre, mention, nuit, className = "", children }: Base & { children: ReactNode }) {
  return (
    <div className={`st-carte st-donnee${nuit ? " st-carte--nuit" : ""} ${className}`.trim()}>
      <div className="st-donnee-tete">
        <p>{titre}</p>
        {mention}
      </div>
      {children}
    </div>
  );
}

const L = 320;
const H = 84;

/** Courbe : `points` et `noms` ont la même longueur ; `debut` et `fin` sont les valeurs écrites aux deux bouts. */
export function CarteCourbe({ valeur, points, noms, debut, fin, ...base }: Base & { valeur: ReactNode; points: number[]; noms: string[]; debut: ReactNode; fin: ReactNode }) {
  const min = Math.min(...points);
  const ecart = Math.max(...points) - min || 1;
  const xy = points.map((p, i) => [4 + (i * (L - 12)) / (points.length - 1), H - 10 - ((p - min) / ecart) * (H - 24)] as const);
  const ligne = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [fx, fy] = xy[xy.length - 1];
  return (
    <CarteDonnee {...base}>
      <p className="st-donnee-valeur">{valeur}</p>
      <svg viewBox={`0 0 ${L} ${H}`} className="st-courbe" aria-hidden="true">
        <path d={`${ligne}L${fx.toFixed(1)} ${H}L4 ${H}Z`} className="st-courbe-aire" />
        <m.path d={ligne} pathLength={1} strokeDasharray="1 1" variants={trace(1)} className="st-courbe-ligne st-trace" />
        <circle cx={fx} cy={fy} r="5" className="st-courbe-point" />
      </svg>
      <div className="st-courbe-bouts">
        <p>{noms[0]} <span>{debut}</span></p>
        <p>{noms[noms.length - 1]} <span>{fin}</span></p>
      </div>
    </CarteDonnee>
  );
}

/** Anneau : `part` va de 0 à 1, le pourcentage est écrit au centre. */
export function CarteAnneau({ part, children, ...base }: Base & { part: number; children: ReactNode }) {
  return (
    <CarteDonnee {...base}>
      <div className="st-anneau">
        <svg viewBox="0 0 100 100" role="img" aria-label={`${Math.round(part * 100)} %`}>
          <circle cx="50" cy="50" r="42" className="st-anneau-fond" />
          <m.circle cx="50" cy="50" r="42" pathLength={1} strokeDasharray={`${part} 1`} variants={trace(part)} style={{ "--trace": part } as CSSProperties} className="st-anneau-trait st-trace" />
          <text x="50" y="51" aria-hidden="true">{Math.round(part * 100)} %</text>
        </svg>
        <div>{children}</div>
      </div>
    </CarteDonnee>
  );
}
