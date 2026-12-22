"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** Pilotage commun à tous les écrans : `progression` OU `lecture`. Sans rien, l'écran montre son état final. */
export interface PropsEcran {
  /** De 0 à 1, donnée par le défilement. Avec `etape`, 0 à 1 à l'intérieur de cette étape. */
  progression?: number;
  /** true : l'écran se joue ; false : il est en pause là où il en est. */
  lecture?: boolean;
  /** Ne joue que cette étape (0, 1, 2…). Chaque écran exporte le nom de ses étapes : `EcranVente.etapes`. */
  etape?: number;
  /** Changer cette valeur rejoue l'écran, ou l'étape, depuis le début. */
  rejouer?: number;
  /** Appelé quand la lecture arrive au bout de l'écran ou de l'étape. */
  onFin?: () => void;
  className?: string;
}

/** Les écrans posent des repères « etape0 », « etape1 »… : début de chaque étape. */
export const repere = (n: number) => `etape${n}`;

const REQUETE = "(prefers-reduced-motion: reduce)";
const suivre = (cb: () => void) => {
  const mq = window.matchMedia(REQUETE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/**
 * Construit une chronologie en pause et la pilote de l'extérieur.
 * `etapeGeste` : repère où l'écran attend un geste. En mouvement réduit, il s'y arrête, puis saute au résultat.
 * `attendre` : sans geste, l'écran ne dépasse jamais ce repère (le visiteur décide).
 */
export function useEcran({
  progression,
  lecture,
  etape,
  rejouer = 0,
  onFin,
  construire,
  etapeGeste,
  attendre = false,
}: Omit<PropsEcran, "className"> & {
  construire: (tl: gsap.core.Timeline) => void;
  etapeGeste?: string;
  attendre?: boolean;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  /** Point atteint par un geste : le défilement ne revient pas avant. */
  const plancher = useRef(0);
  const geste = useRef<gsap.core.Tween | null>(null);
  const tete = useRef<gsap.core.Tween | null>(null);
  const cible = useRef<number | undefined>(progression);
  const debut = useRef<string | null>(null);
  const fin = useRef(onFin);
  const reduit = useSyncExternalStore(suivre, () => window.matchMedia(REQUETE).matches, () => false);

  useEffect(() => {
    fin.current = onFin;
  });

  useGSAP(
    () => {
      const t = gsap.timeline({ paused: true, defaults: { duration: 0.4, ease: "power2.out" } });
      construire(t);
      tl.current = t;
      return () => {
        geste.current?.kill();
        tete.current?.kill();
        tl.current = geste.current = tete.current = null;
        debut.current = null;
      };
    },
    { scope },
  );

  useEffect(() => {
    const t = tl.current;
    if (!t) return;
    const total = t.duration();
    const a = etape === undefined ? 0 : (t.labels[repere(etape)] ?? 0);
    let b = etape === undefined ? total : (t.labels[repere(etape + 1)] ?? total);

    // Nouvelle étape ou nouvelle lecture : on oublie les gestes et on repart du début.
    const cle = `${etape ?? "-"}/${rejouer}`;
    if (debut.current !== cle) {
      debut.current = cle;
      plancher.current = 0;
      geste.current?.kill();
      tete.current?.kill();
      geste.current = tete.current = null;
      t.time(a);
    }

    const arret = etapeGeste ? t.labels[etapeGeste] : undefined;
    if (attendre && arret !== undefined && !plancher.current && a <= arret) b = Math.min(b, arret);
    cible.current = progression === undefined ? undefined : a + Math.min(1, Math.max(0, progression)) * (b - a);
    if (geste.current) return;

    if (reduit) {
      tete.current?.kill();
      tete.current = null;
      t.time(plancher.current || (etape === undefined && arret !== undefined ? arret : b));
    } else if (cible.current !== undefined) {
      t.time(Math.max(cible.current, plancher.current));
    } else if (lecture === undefined) {
      t.time(b);
    } else if (!lecture) {
      tete.current?.pause();
    } else if (tete.current) {
      tete.current.play();
    } else if (t.time() < b) {
      tete.current = t.tweenTo(b, { ease: "none", onComplete: () => fin.current?.() });
    }
  }, [progression, lecture, etape, rejouer, reduit, etapeGeste, attendre]);

  /** Va jusqu'à un repère (ou la fin) après un geste. `reprendre` : repart de `depuis` même s'il est dépassé. */
  const allerA = useCallback(
    (vers?: string, depuis?: string, reprendre = false) => {
      const t = tl.current;
      if (!t) return;
      const but = vers ? t.labels[vers] : t.duration();
      plancher.current = but;
      geste.current?.kill();
      tete.current?.kill();
      geste.current = tete.current = null;
      if (depuis && (reprendre || t.time() < t.labels[depuis])) t.time(t.labels[depuis]);
      if (reduit) {
        t.time(but);
        return;
      }
      if (t.time() >= but) return;
      geste.current = t.tweenTo(but, {
        ease: "none",
        onComplete: () => {
          geste.current = null;
          // Le défilement a pu avancer pendant le geste.
          if (cible.current !== undefined) t.time(Math.max(cible.current, but));
          else if (!vers) fin.current?.();
        },
      });
    },
    [reduit],
  );

  return { scope, allerA };
}

/** Passage d'une scène à la suivante : l'une sort, puis l'autre entre (jamais superposées). */
export function changerScene(t: gsap.core.Timeline, de: string, vers: string, position?: gsap.Position) {
  t.to(de, { autoAlpha: 0, x: -20, duration: 0.25, ease: "power1.in" }, position).fromTo(
    vers,
    { autoAlpha: 0, x: 20 },
    { autoAlpha: 1, x: 0, duration: 0.35 },
  );
}
