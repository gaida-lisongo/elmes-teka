/* Le trajet de la page Packs : la caméra part d'une boutique et recule jusqu'à voir toute la rue. */
import { PACKS_INTRO } from "@/content/site/packs";
import { local, sens, VOTRE, type Parcours3D, type Suivie } from "../kit/lieux";
import type { Banderole, Cle, LigneBanderole, Pose } from "../kit/monde";

/** Le titre de la page, coupé en deux lignes de calicot (même texte que PACKS_INTRO.titre). */
const mots = PACKS_INTRO.titre.split(" ");
export const TITRE_LIGNES = [mots.slice(0, 3).join(" "), mots.slice(3).join(" ")];

const pose = (c: Pose["c"], d: Pose["d"], cadre: Pose["cadre"]): Pose => ({ c, d, cadre });
const V = (x: number, y: number, z: number) => local(VOTRE, x, y, z);
const versV = (x: number, y: number, z: number) => sens(VOTRE, x, y, z);

/** Ordre d'allumage après la première boutique : quatre de plus, cinq en tout. */
const SUITE: Suivie[] = ["grace", "quincaillerie", "pharmacie", "pagnes"];
/** Le reste de la rue est noir, la fenêtre du Conseiller aussi : seules `n` boutiques de la suite brillent. */
const seules = (n: number): Pick<Cle, "ville" | "allumees" | "eteintes"> => ({ ville: 0, allumees: SUITE.slice(0, n), eteintes: ["conseiller"] });

const UNE = {
  large: pose(V(0, 3.4, 0), versV(-0.1, -0.03, 1), [13, 8]),
  haut: pose(V(0, 2.2, 0), versV(-0.04, 0, 1), [6.7, 11.4]),
};
const CINQ = {
  large: pose([2.4, 1.6, -1], [0.04, 0.47, 1], [36, 22]),
  haut: pose([0, -12, -3], [0.03, 0.5, 1], [20, 48]),
};
const RUE = {
  large: pose([-1, 2, -16], [0.55, 0.3, 1], [36, 20]),
  haut: pose([-3, -3, -14], [0.35, 0.42, 1], [18, 32]),
};
const CHOIX = {
  large: pose(V(0, 2.05, 0), versV(0.12, 0, 1), [11.5, 6.6]),
  haut: pose(V(0, 0, 0), versV(0.03, 0.24, 1), [6.7, 9.6]),
};
const FIN = {
  large: pose([0, 2.6, -44], [0.12, 0.04, -1], [15, 8.6]),
  haut: pose([-3.9, 0.6, -38], [0.3, 0.1, -1], [6.4, 12]),
};

/* Le calicot du titre, tendu au-dessus de la première boutique. Un peu tourné : on ne le voit que de face. */
const ligne = (texte: string, taille: number, y: number, encre: string): LigneBanderole => ({ texte, taille, y, encre });
const TOILE = { ry: VOTRE.angle - 0.03, fond: "#f3e7c9", ombre: "#e8a01c", attaches: [V(-6.4, 6.6, 0.6), V(6.4, 6.8, 0.6)] as Banderole["attaches"] };
const [L1, L2] = TITRE_LIGNES.map((t) => t.toUpperCase());

const cle = (u: number, vue: { large: Pose; haut: Pose }, reste: Omit<Cle, "u" | "large" | "haut">): Cle => ({ u, ...vue, ...reste });

export const PARCOURS: Parcours3D = {
  banderoles: [
    {
      large: { ...TOILE, p: V(0, 5.85, 0.7), l: 8.4, h: 1.75, lignes: [ligne(L1, 0.44, 0.27, "#124a99"), ligne(L2, 0.44, 0.73, "#a8261a")] },
      haut: { ...TOILE, p: V(0, 5.95, 0.7), l: 6.1, h: 1.65, lignes: [ligne(L1, 0.44, 0.27, "#124a99"), ligne(L2, 0.44, 0.73, "#a8261a")] },
    },
  ],
  cles: [
    cle(0, UNE, { arret: true, heure: 0.45, ...seules(0) }),
    cle(0.5, UNE, { arret: true, heure: 0.58, ...seules(0) }),
    // la caméra recule, quatre autres boutiques s'allument
    cle(1, CINQ, { arret: true, heure: 0.72, ...seules(0) }),
    ...SUITE.map((_, i) => cle(1.08 + i * 0.09, CINQ, { heure: 0.72, ...seules(i + 1) })),
    cle(1.65, CINQ, { arret: true, heure: 0.72, ...seules(4) }),
    // elle recule encore : toute la rue
    cle(2, RUE, { arret: true, heure: 0.84, ...seules(4) }),
    cle(2.25, RUE, { arret: true, heure: 0.94, ville: 1 }),
    cle(2.65, RUE, { arret: true, heure: 0.94, ville: 1 }),
    // retour devant la boutique, enseigne vierge
    cle(3, CHOIX, { arret: true, heure: 0.8, ville: 0.25 }),
    cle(3.6, CHOIX, { arret: true, heure: 0.8, ville: 0.25 }),
    cle(6, FIN, { arret: true, heure: 0.9, ville: 1 }),
    cle(6.6, FIN, { arret: true, heure: 0.9, ville: 1 }),
  ],
};
