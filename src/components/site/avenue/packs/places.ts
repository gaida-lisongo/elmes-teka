/* Où chaque texte est posé dans la scène. Suffixe _M : écrans en hauteur. */
import { FENETRE, local, VOTRE } from "../kit/lieux";
import type { Place, PlaceEcran } from "../kit/monde";

const e = (cle: number, x: number, y: number, d: number, px: number, o: Partial<PlaceEcran> = {}): PlaceEcran => ({ cle, x, y, d, px, ...o });

export const TITRE: Place = { p: local(VOTRE, 0, 5.75, 0.76), ry: VOTRE.angle - 0.03, l: 8.4, px: 840 };
export const TITRE_M: Place = { p: local(VOTRE, 0, 5.85, 0.76), ry: VOTRE.angle - 0.03, l: 6.1, px: 336 };
export const INTRO = e(0, 0.137, 0.7, 5, 300, { ry: 0.12, rz: -0.012 });
export const INTRO_M = e(0, 0.5, 0.74, 6, 335);
export const STARTER = e(0, 0.858, 0.62, 5, 340, { ry: -0.12, rz: 0.008 });
export const STARTER_M = e(0, 0.5, 0.69, 6, 335);

export const BUSINESS = e(1.65, 0.83, 0.58, 8, 410, { ry: -0.08 });
export const BUSINESS_M = e(1.65, 0.5, 0.68, 6, 340);

export const PREMIUM = e(2.25, 0.82, 0.55, 8, 410, { ry: -0.08 });
export const PREMIUM_M = e(2.25, 0.5, 0.66, 6, 340);
/** Étiquette accrochée sous la fenêtre du Conseiller. */
export const FENETRE_NOM: Place = { p: [FENETRE.x + 0.4, FENETRE.y - 2, FENETRE.z], ry: Math.PI / 4, l: 5, px: 170 };

export const CHOIX = e(3, 0.5, 0.735, 3, 1010);
export const CHOIX_M = e(3, 0.5, 0.61, 6, 342);

export const FIN = e(6, 0.23, 0.67, 3, 480, { ry: 0.08 });
export const FIN_M = e(6, 0.5, 0.74, 6, 338);
