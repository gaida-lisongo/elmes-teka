"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useAvenue } from "./contexte";
import type { Place } from "./monde";

/** Portion de page qui fait avancer la caméra de `de` à `a`. `ecrans` : hauteur de défilement par unité. */
export function Parcours({ de, a, ecrans = 1.5, ancres = [], children, ...props }: {
  de: number; a: number; ecrans?: number;
  /** Liens internes : en 3D, chaque ancre est placée à sa position dans le parcours. */
  ancres?: { id: string; u: number }[];
  children: ReactNode;
  "aria-label"?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const { tracer, trois } = useAvenue();
  useEffect(() => (el.current ? tracer({ el: el.current, de, a }) : undefined), [tracer, de, a]);
  const total = (a - de) * ecrans;
  return (
    <div ref={el} className="av-parcours" data-plage={`${de},${a}`} style={{ "--av-ecrans": total + 1 } as CSSProperties} {...props}>
      {trois && ancres.map(({ id, u }) => <span key={id} id={id} className="av-ancre" style={{ "--k": (u - de) * ecrans } as CSSProperties} />)}
      <div className="av-scene">{children}</div>
    </div>
  );
}

/** Un moment de la visite. Sans 3D : une image fixe et ses surfaces, empilées dans la page. */
export function Etape({ u, id, affiche, alt, priorite = false, className = "", children, ...props }: {
  u: number; id?: string;
  /** Nom de l'image fixe dans public/images/avenue, sans extension. */
  affiche: string;
  alt: string;
  priorite?: boolean;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}) {
  const { trois, aller } = useAvenue();
  const el = useRef<HTMLElement>(null);
  // Au clavier, entrer dans une étape cachée y amène la visite.
  useEffect(() => {
    const e = el.current;
    if (!trois || !e) return;
    const entrer = (ev: FocusEvent) => {
      const s = (ev.target as HTMLElement).closest<HTMLElement>(".av-surface");
      if (s && Number(s.style.opacity || 0) < 0.5) aller(Number(s.dataset.repos ?? u));
    };
    e.addEventListener("focusin", entrer);
    return () => e.removeEventListener("focusin", entrer);
  }, [trois, aller, u]);
  return (
    <section ref={el} id={trois ? undefined : id} data-etape={u} className={`av-etape ${className}`} {...props}>
      <picture className="av-affiche">
        <source media="(max-aspect-ratio: 1/1)" srcSet={`/images/avenue/${affiche}-m.webp`} />
        <img src={`/images/avenue/${affiche}.webp`} alt={alt} loading={priorite ? "eager" : "lazy"} fetchPriority={priorite ? "high" : "auto"} />
      </picture>
      <div className="av-etape-contenu">{children}</div>
    </section>
  );
}

/** Du HTML collé au décor : ardoise, mur peint, ticket, téléphone. */
export function Surface({ large, haut = large, de, a, deHaut = de, aHaut = a, repos, className = "", children }: {
  large: Place; haut?: Place; de: number; a: number;
  /** Fenêtre propre aux écrans en hauteur, quand tout ne tient pas à la fois. */
  deHaut?: number; aHaut?: number;
  /** Position où la surface est pleinement lisible (pour le clavier). */
  repos?: number;
  className?: string;
  children: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const { trois, inscrire } = useAvenue();
  useEffect(() => {
    const e = el.current;
    if (!trois || !e) return;
    e.style.opacity = "0";
    const quitter = inscrire({ el: e, large, haut, de, a, deHaut, aHaut });
    return () => {
      quitter();
      e.removeAttribute("style");
    };
  }, [trois, inscrire, large, haut, de, a, deHaut, aHaut]);
  return (
    <div ref={el} className={`av-surface ${className}`} data-repos={repos ?? Math.min(de + 0.2, (de + a) / 2)}>
      {children}
    </div>
  );
}
