/* Les lieux de l'avenue, en mètres. Sans three.js : les pages l'importent sans alourdir leur premier affichage. */
import type { Banderole, Cle } from "./monde";

/** Décrit un parcours sans charger la 3D. */
export interface Parcours3D {
  cles: Cle[];
  banderoles: { large: Banderole; haut: Banderole }[];
}

export const FACADE = 7.2;
/** Les boutiques que l'on peut allumer ou éteindre une à une. */
export const SUIVIES = ["grace", "pagnes", "pharmacie", "telephone", "quincaillerie", "votre", "conseiller"] as const;
export type Suivie = (typeof SUIVIES)[number];

export interface Repere { x: number; z: number; angle: number }
/** Boutique héros « Alimentation La Grâce » et boutique du visiteur. */
export const HEROS: Repere = { x: FACADE, z: -8, angle: -Math.PI / 2 };
export const VOTRE: Repere = { x: -FACADE, z: -34.55, angle: Math.PI / 2 };
export const TAXI: Repere = { x: 1.65, z: -15.5, angle: Math.PI };
export const FENETRE = { x: -10.25, y: 6.1, z: -20, l: 3.9, h: 2.5 };
export const MUR = { z: -57, h: 4.9 };

/** Enseigne de la boutique du visiteur et hauteur du comptoir héros. */
export const VOTRE_ENSEIGNE = { l: 6, h: 1.2, y: 3.95 };
export const HAUTEUR_COMPTOIR = 1.1;

/** Point local d'un lieu (lx à droite quand on lui fait face, lz vers la rue) en coordonnées du monde. */
export function local(r: Repere, lx: number, y: number, lz: number): [number, number, number] {
  const c = Math.cos(r.angle), s = Math.sin(r.angle);
  return [r.x + lx * c + lz * s, y, r.z - lx * s + lz * c];
}

/** Direction locale (droite, haut, vers la rue) en direction du monde. */
export function sens(r: Repere, lx: number, y: number, lz: number): [number, number, number] {
  const [x, , z] = local({ x: 0, z: 0, angle: r.angle }, lx, 0, lz);
  return [x, y, z];
}
