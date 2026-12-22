/* Où chaque texte est posé dans la scène. Suffixe _M : écrans en hauteur. */
import { FENETRE, HEROS, local, MUR, TAXI } from "../kit/lieux";
import type { Place, PlaceEcran, PlaceMonde } from "../kit/monde";

const e = (cle: number, x: number, y: number, d: number, px: number, o: Partial<PlaceEcran> = {}): PlaceEcran => ({ cle, x, y, d, px, ...o });
const m = (p: PlaceMonde["p"], l: number, px: number, o: Partial<PlaceMonde> = {}): PlaceMonde => ({ p, l, px, ...o });
const H = (x: number, y: number, z: number) => local(HEROS, x, y, z);
const ry = HEROS.angle;

export const BANDEROLE = m([0.1, 5.65, 11.25], 11.2, 1120);
export const BANDEROLE_M = m([-0.1, 6.4, 10.65], 5.6, 336);
export const ACCUEIL = e(0, 0.21, 0.755, 7, 460, { ry: 0.1, rz: -0.012 });
export const ACCUEIL_M = e(0, 0.5, 0.735, 6, 335, { echelle: 0.96 });

export const VENTE = e(1, 0.21, 0.5, 1, 380, { ry: 0.12 });
export const VENTE_M = e(1, 0.5, 0.71, 1, 335);
export const TEL_VENTE = e(1, 0.8, 0.49, 0.75, 336, { ry: -0.14, echelle: 0.94 });
export const TEL_VENTE_M = e(1, 0.5, 0.54, 0.7, 330, { echelle: 0.88 });

export const STOCK = e(2, 0.205, 0.45, 2.4, 410, { ry: 0.1, rz: -0.01 });
export const STOCK_M = e(2, 0.5, 0.77, 1.6, 335);
const etiquette = (x: number, y: number, z: number, l = 0.66) => m(H(x, y, z), l, 176, { ry });
export const ETIQUETTES: Place[] = [etiquette(-0.12, 0.86, -2.8), etiquette(-0.3, 1.33, -3.04), etiquette(-0.88, 2.02, -3.04)];
export const ETIQUETTES_M: Place[] = [etiquette(-0.92, 0.62, -2.84, 0.84), etiquette(-0.3, 1.3, -3.04, 0.84), etiquette(-0.88, 2, -3.04, 0.84)];

export const TAXI_BANDE = e(3, 0.36, 0.135, 1.2, 640);
export const TAXI_BANDE_M = e(3, 0.5, 0.11, 0.9, 345);
export const TAXI_TEXTE = e(3, 0.2, 0.7, 0.9, 350, { rz: -0.03 });
export const TAXI_TEXTE_M = e(3, 0.5, 0.7, 0.9, 325, { rz: -0.02 });
export const TEL_PATRON = e(3, 0.79, 0.5, 0.6, 336, { ry: -0.1, echelle: 0.94 });
export const TEL_PATRON_M = e(3, 0.5, 0.57, 0.6, 330, { echelle: 0.84 });
export { TAXI };

export const RIDEAU = m(H(0, 1.66, 0.1), 6.1, 950, { ry, suit: "rideau" });
export const RIDEAU_M = m(H(0, 1.66, 0.1), 4.4, 400, { ry, suit: "rideau" });

export const TOITS = e(5.32, 0.53, 0.8, 6, 720);
export const TOITS_M = e(5.32, 0.5, 0.75, 6, 345);
const pancarte = (x: number, z: number, l: number, px: number) => m([x, 5.3, z], l, px, { rx: -0.35 });
const LIEUX: [number, number][] = [[7.2, -8], [-7.2, 12.5], [-7.2, 7.4], [7.2, 10.15], [-7.2, -1.9]];
export const PANCARTES: Place[] = LIEUX.map(([x, z]) => pancarte(x * 0.86, z, 4.4, 220));
export const PANCARTES_M: Place[] = ([[4, -9.5], [-3.9, 6.4], [-3.9, 1.8], [3.9, 6], [-4, -4.5]] as const).map(([x, z]) => pancarte(x, z, 5.4, 150));

export const DOSSIER = m(H(2.52, 1.135, -1.27), 0.82, 600, { ry, rx: -Math.PI / 2 });
export const DOSSIER_M = m(H(2.32, 1.135, -1.2), 0.56, 335, { ry, rx: -Math.PI / 2 });

export const CONSEILLER = m([FENETRE.x - 0.26, FENETRE.y, FENETRE.z + 0.65], 2.44, 590, { ry: Math.PI / 2 });
export const CONSEILLER_M = e(7, 0.5, 0.655, 3, 345);

export const ENSEIGNE = e(8, 0.5, 0.76, 4, 600);
export const ENSEIGNE_M = e(8, 0.5, 0.685, 3, 335);

const pack = (x: number, l: number, px: number) => m([x, 2.5, MUR.z + 0.12], l, px);
export const PACKS: Place[] = [pack(-11.35, 3.95, 400), pack(-7, 3.95, 400), pack(-2.65, 3.95, 400)];
export const PACKS_M: Place[] = [pack(-11.35, 3.9, 335), pack(-7, 3.9, 335), pack(-2.65, 3.9, 335)];
export const ETAPES = m([7.2, 2.45, MUR.z + 0.12], 12.6, 1270);
export const ETAPES_M = m([7.2, 2.6, MUR.z + 0.12], 4.05, 340);

export const FIN = m([0, 5.65, -43.55], 11.2, 1120, { ry: Math.PI });
export const FIN_M = m([0, 6.4, -43.55], 5.6, 336, { ry: Math.PI });
export const FIN_TEXTE = e(13, 0.23, 0.66, 7, 460, { ry: 0.1 });
export const FIN_TEXTE_M = e(13, 0.5, 0.66, 6, 335, { echelle: 0.92 });
