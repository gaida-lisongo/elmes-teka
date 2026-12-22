/* Le trajet de l'accueil : une clé par arrêt, des clés de passage entre les arrêts. */
import { FENETRE, HEROS, local, MUR, sens, TAXI, VOTRE, type Parcours3D } from "../kit/lieux";
import type { Cle, LigneBanderole, Pose } from "../kit/monde";

const pose = (c: Pose["c"], d: Pose["d"], cadre: Pose["cadre"]): Pose => ({ c, d, cadre });
/** Un arrêt : la caméra se pose à `u`, glisse à peine, et repart à `u + 0.6`. */
const arret = (u: number, k: Omit<Cle, "u" | "arret">, fin: Partial<Omit<Cle, "u">> = {}): Cle[] => {
  const pousser = (p: Pose): Pose => ({ ...p, cadre: [p.cadre[0] * 0.965, p.cadre[1] * 0.965] });
  return [
    { u, arret: true, ...k },
    { u: u + 0.6, arret: true, ...k, large: pousser(k.large), haut: pousser(k.haut), ...fin },
  ];
};

const H = (x: number, y: number, z: number) => local(HEROS, x, y, z);
const versH = (x: number, y: number, z: number) => sens(HEROS, x, y, z);

const l = (texte: string, taille: number, y: number, encre: string): LigneBanderole => ({ texte, taille, y, encre });

const SOIR = {
  large: pose(H(0, 2.32, 0), versH(-0.05, 0.0, 1), [8.8, 5.5]),
  haut: pose(H(0, 2.1, 0), versH(0, 0.02, 1), [4.7, 6]),
};
const TOITS = {
  large: pose([0, 0.6, 1.5], [0.05, 0.62, 1], [31, 20]),
  haut: pose([0, 0, 1], [0, 1.05, 1], [16.5, 24]),
};
const DOSSIER = {
  large: pose(H(2.24, 1.1, -1.3), versH(-0.03, 1, 0.3), [1.75, 0.98]),
  haut: pose(H(2.3, 1.1, -1.22), versH(0, 1, 0.22), [0.66, 1]),
};
const PACKS = pose([-7, 2.55, MUR.z], [0.02, 0.02, 1], [13.4, 5.4]);
const packs = (x: number) => pose([x, 2.6, MUR.z], [0, 0.01, 1], [4.3, 6]);

export const PARCOURS: Parcours3D = {
  banderoles: [
    {
      large: {
        p: [0.1, 5.75, 11.2], l: 11.2, h: 2.9, fond: "#f3e7c9", ombre: "#e8a01c",
        lignes: [l("VOYEZ CLAIR", 0.62, 0.31, "#124a99"), l("DANS VOTRE COMMERCE", 0.4, 0.755, "#a8261a")],
        attaches: [[-7.2, 6.6, 10], [7.2, 6.6, 11.5]],
      },
      haut: {
        p: [-0.1, 6.5, 10.6], l: 5.6, h: 4.3, fond: "#f3e7c9", ombre: "#e8a01c",
        lignes: [l("VOYEZ", 0.33, 0.17, "#124a99"), l("CLAIR", 0.35, 0.44, "#124a99"), l("DANS VOTRE", 0.19, 0.69, "#a8261a"), l("COMMERCE", 0.21, 0.87, "#a8261a")],
        attaches: [[-7.2, 7.6, 10], [7.2, 7, 11.5]],
      },
    },
    {
      large: {
        p: [0, 5.75, -43.5], ry: Math.PI, l: 11.2, h: 2.9, fond: "#f0b429", ombre: "#fff0c4",
        lignes: [l("VOYEZ CLAIR DÈS", 0.44, 0.29, "#8f1f14"), l("VOS PROCHAINES VENTES", 0.44, 0.73, "#143a78")],
        attaches: [[7.2, 6.6, -44], [-7.2, 6.6, -43]],
      },
      haut: {
        p: [0, 6.5, -43.5], ry: Math.PI, l: 5.6, h: 4.3, fond: "#f0b429", ombre: "#fff0c4",
        lignes: [l("VOYEZ CLAIR", 0.27, 0.17, "#8f1f14"), l("DÈS VOS", 0.24, 0.42, "#8f1f14"), l("PROCHAINES", 0.24, 0.65, "#143a78"), l("VENTES", 0.26, 0.87, "#143a78")],
        attaches: [[7.2, 7.4, -44], [-7.2, 7, -43]],
      },
    },
  ],
  cles: [
    ...arret(0, {
      heure: 0.3,
      large: pose([0.1, 3.35, 11.2], [0.02, -0.13, 1], [14.6, 8.3]),
      haut: pose([-0.1, 4.3, 10.6], [0.02, -0.2, 1], [6.3, 6]),
    }),
    { u: 0.8, heure: 0.44, large: pose([1.4, 2, -3], [-0.16, 0.05, 1], [5, 6.4]), haut: pose([1.6, 2.1, -4], [-0.16, 0.06, 1], [2, 8]) },
    ...arret(1, {
      heure: 0.52, miroir: false,
      large: pose(H(1.62, 1.5, -2), versH(0.04, 0.03, 1), [2.5, 1.46]),
      haut: pose(H(1.52, 1.42, -2), versH(0, 0.05, 1), [0.9, 1.7]),
    }),
    ...arret(2, {
      heure: 0.58, miroir: false,
      large: pose(H(-1.55, 1.42, -3.3), versH(0.1, 0.04, 1), [4.3, 2.5]),
      haut: pose(H(-0.9, 1.05, -3.3), versH(0.05, 0.06, 1), [2.75, 4]),
    }),
    // sortie de la boutique, on monte dans le taxi
    { u: 2.8, heure: 0.62, large: pose([1.65, 1.2, -15.5], [0.5, 0.22, 1], [4, 3.4]), haut: pose([1.65, 1.3, -15.5], [0.5, 0.3, 1], [2, 4.4]) },
    ...arret(3, {
      heure: 0.7,
      large: pose(local(TAXI, 0, 1.13, 0.9), sens(TAXI, 0, 0.07, -1), [2.1, 1.3]),
      haut: pose(local(TAXI, -0.02, 1.08, 0.9), sens(TAXI, 0, 0.08, -1), [0.9, 1.75]),
    }),
    { u: 3.82, heure: 0.8, large: pose(H(0, 1.9, 0), versH(0.5, 0.05, 1), [9, 5.4]), haut: pose(H(0, 2, 0), versH(0.5, 0.05, 1), [5, 6]) },
    // le rideau descend, le bilan arrive avec lui
    { u: 4, arret: true, heure: 0.88, rideau: 0.06, large: SOIR.large, haut: SOIR.haut },
    { u: 4.24, arret: true, heure: 0.92, rideau: 1, large: SOIR.large, haut: SOIR.haut },
    { u: 4.68, arret: true, heure: 0.92, rideau: 1, large: SOIR.large, haut: SOIR.haut },
    // on monte au-dessus des toits, les boutiques s'allument une à une
    { u: 4.98, arret: true, heure: 0.94, rideau: 1, eteintes: ["pagnes", "pharmacie", "telephone", "quincaillerie"], large: TOITS.large, haut: TOITS.haut },
    { u: 5.08, heure: 0.94, rideau: 1, eteintes: ["pagnes", "pharmacie", "telephone"], large: TOITS.large, haut: TOITS.haut },
    { u: 5.16, heure: 0.94, rideau: 1, eteintes: ["pagnes", "telephone"], large: TOITS.large, haut: TOITS.haut },
    { u: 5.24, heure: 0.94, rideau: 1, eteintes: ["pagnes"], large: TOITS.large, haut: TOITS.haut },
    { u: 5.32, heure: 0.94, rideau: 1, large: TOITS.large, haut: TOITS.haut },
    { u: 5.66, arret: true, heure: 0.94, rideau: 1, large: TOITS.large, haut: TOITS.haut },
    { u: 5.75, arret: true, heure: 0.94, rideau: 1, voile: 1, large: pose(H(0, 2, 0), versH(0, 0.6, 1), [10, 6]), haut: pose(H(0, 2, 0), versH(0, 0.6, 1), [6, 6]) },
    // de nuit, sur le comptoir
    { u: 5.752, arret: true, heure: 0.94, rideau: 1, voile: 1, miroir: false, large: pose(H(2.2, 1.1, -1.3), versH(-0.3, 1, 0.8), [2.6, 1.5]), haut: pose(H(2.2, 1.1, -1.3), versH(-0.3, 1, 0.6), [1, 1.6]) },
    { u: 5.84, arret: true, heure: 0.94, rideau: 1, dossier: 0.15, miroir: false, large: DOSSIER.large, haut: DOSSIER.haut },
    { u: 6, arret: true, heure: 0.94, rideau: 1, dossier: 0.35, miroir: false, large: DOSSIER.large, haut: DOSSIER.haut },
    { u: 6.3, arret: true, heure: 0.94, rideau: 1, dossier: 1, miroir: false, large: DOSSIER.large, haut: DOSSIER.haut },
    { u: 6.64, arret: true, heure: 0.94, rideau: 1, dossier: 1, miroir: false, large: DOSSIER.large, haut: DOSSIER.haut },
    { u: 6.72, arret: true, heure: 0.94, rideau: 1, dossier: 1, voile: 1, miroir: false, large: DOSSIER.large, haut: DOSSIER.haut },
    { u: 6.722, arret: true, heure: 1, ville: 0.05, voile: 1, rideau: 1, large: pose([-10.25, 5.4, -20], [1, 0.02, 0.35], [12, 7]), haut: pose([-10.25, 5.4, -20], [1, 0.02, 0.3], [6, 9]) },
    { u: 6.82, heure: 1, ville: 0.05, rideau: 1, large: pose([-10.25, 5.6, -20], [1, 0.02, 0.28], [10, 5.8]), haut: pose([-10.25, 5.5, -20], [1, 0.02, 0.24], [5, 8]) },
    ...arret(7, {
      heure: 1, ville: 0.05, rideau: 1,
      large: pose([FENETRE.x, FENETRE.y - 0.1, FENETRE.z], [1, 0, 0.06], [6.3, 3.5]),
      // en hauteur, le voilage n'a pas de texte à porter : on cadre l'homme et sa lampe
      haut: pose([FENETRE.x, FENETRE.y - 1.8, FENETRE.z - 1.35], [1, 0, 0.02], [1.9, 3.4]),
    }),
    { u: 7.8, heure: 1, ville: 0.4, rideau: 1, large: pose([-3, 2.3, -34], [0.28, 0.16, 1], [9, 6]), haut: pose([-3, 2.3, -34], [0.28, 0.2, 1], [4, 8]) },
    ...arret(8, {
      heure: 1, ville: 0.55, rideau: 1,
      large: pose(local(VOTRE, 0, 2.35, 0), sens(VOTRE, 0.1, -0.02, 1), [9, 5.1]),
      haut: pose(local(VOTRE, 0, 2.2, 0), sens(VOTRE, -0.3, 0.02, 1), [6.4, 7]),
    }),
    { u: 8.8, heure: 0.96, large: pose([-3, 2.6, -57], [0.25, 0.04, 1], [11, 7]), haut: pose([-6, 2.6, -57], [0.35, 0.05, 1], [6, 8]) },
    // le mur du carrefour : une seule vue sur grand écran, trois arrêts sur téléphone
    { u: 9, arret: true, heure: 0.96, large: PACKS, haut: packs(-11.35) },
    { u: 9.4, arret: true, heure: 0.96, large: PACKS, haut: packs(-11.35) },
    { u: 9.6, arret: true, heure: 0.96, large: PACKS, haut: packs(-7) },
    { u: 10, arret: true, heure: 0.96, large: PACKS, haut: packs(-7) },
    { u: 10.2, arret: true, heure: 0.96, large: PACKS, haut: packs(-2.65) },
    { u: 10.6, arret: true, heure: 0.96, large: PACKS, haut: packs(-2.65) },
    ...arret(11, { heure: 0.96, large: pose([7.2, 2.5, MUR.z], [0, 0.02, 1], [13.8, 5.2]), haut: pose([7.2, 2.6, MUR.z], [0, 0.02, 1], [4.4, 6]) }),
    // demi-tour : toute l'avenue est allumée
    ...arret(13, { heure: 0.9, large: pose([0, 3.35, -43.5], [-0.02, -0.13, -1], [14.6, 8.3]), haut: pose([0, 4.3, -43.5], [-0.02, -0.2, -1], [6.3, 6]) }),
  ],
};
