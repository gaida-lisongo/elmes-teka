"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Monde, Place } from "./monde";

export interface Surface {
  el: HTMLElement;
  large: Place;
  haut: Place;
  /** Visible entre ces deux positions du parcours. */
  de: number;
  a: number;
  deHaut: number;
  aHaut: number;
}
export interface Troncon { el: HTMLElement; de: number; a: number }

export interface ContexteAvenue {
  /** La 3D est affichée ; sinon images fixes et textes empilés. */
  trois: boolean;
  /** Appelle le moteur s'il est prêt. */
  avec: (f: (m: Monde) => void) => void;
  inscrire: (s: Surface) => () => void;
  tracer: (t: Troncon) => () => void;
  /** Suit la position dans le parcours. */
  suivre: (f: (u: number) => void) => () => void;
  /** Fait défiler la page jusqu'à une position du parcours. */
  aller: (u: number) => void;
}

const vide = () => () => {};
export const Contexte = createContext<ContexteAvenue>({ trois: false, avec: () => {}, inscrire: vide, tracer: vide, suivre: vide, aller: () => {} });
export const useAvenue = () => useContext(Contexte);

/** Position dans le parcours ramenée entre 0 et 1 sur [de, a], arrondie pour limiter les rendus. */
export function useProgression(de: number, a: number, pas = 0.02) {
  const { suivre } = useAvenue();
  const [k, setK] = useState(0);
  useEffect(
    () => suivre((u) => setK(Math.round(Math.min(1, Math.max(0, (u - de) / (a - de))) / pas) * pas)),
    [suivre, de, a, pas],
  );
  return k;
}
