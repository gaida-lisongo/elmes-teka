/* Plan de l'avenue. Elle file vers -z ; on la regarde depuis +z. Unité : le mètre. */
import * as THREE from "three";
import { Atelier, cylindre, M, sphere, tole, type Lampe } from "./atelier";
import { bidon, caisseBoissons, carton, choisir, etal, manguier, moto, parasol, personne, rayonnage, sac, vehicule, VIFS, type Hasard } from "./objets";
import type { Enseigne } from "./lettrage";
import { FACADE, FENETRE, HEROS, local, MUR, SUIVIES, TAXI, VOTRE, VOTRE_ENSEIGNE, type Repere, type Suivie } from "./lieux";
import { alea } from "./matieres";

export interface Halo { x: number; y: number; z: number; taille: number; couleur: string; force: number; groupe: number }
export interface Reflet { x: number; z: number; largeur: number; longueur: number; couleur: string; force: number }
export interface Mare { x: number; z: number; largeur: number; profondeur: number; force: number; groupe: number }
export interface Panneau { m: THREE.Matrix4; enseigne: number; groupe: number }
export interface Contact { x: number; y: number; z: number; l: number; p: number; force: number }
export interface Cone { x: number; y: number; z: number; r: number; h: number; groupe: number }

export interface Plan {
  lampes: Lampe[];
  /** Lampes propres à chaque boutique suivie. */
  lampesDe: Lampe[][];
  halos: Halo[];
  reflets: Reflet[];
  mares: Mare[];
  panneaux: Panneau[];
  contacts: Contact[];
  cones: Cone[];
  fils: number[];
  /** Un atelier par boutique suivie. */
  ateliers: Atelier[];
}

type Activite = "food" | "tissu" | "pharma" | "telephone" | "fer" | "salon" | "boissons" | "pain";
interface Commerce { a: Activite; e: Enseigne; mur: string; bas: string; suivie?: Suivie }

const C = (a: Activite, nom: string, detail: string, fond: string, encre: string, accent: string, dessin: Enseigne["dessin"], mur: string, bas: string, suivie?: Suivie): Commerce => ({
  a, e: { nom, detail, fond, encre, accent, dessin }, mur, bas, suivie,
});

export const COMMERCES: Commerce[] = [
  C("tissu", "Pagnes Maman Sifa", "Tissus · Couture · Retouches", "#f2c230", "#8a1f3f", "#ffffff", "pagne", "#cf6a3a", "#7c2f22", "pagnes"),
  C("pharma", "Pharmacie du Coin", "Médicaments · Conseils", "#f3f0e2", "#0f6b45", "#a8d8b9", "croix", "#d9d6c2", "#1f7a55", "pharmacie"),
  C("telephone", "Phone Service Mokili", "Recharges · Accessoires · Réparation", "#1357a6", "#fff6dc", "#0a2c57", "telephone", "#4d93c4", "#174a7c", "telephone"),
  C("fer", "Quincaillerie Bon Berger", "Fer · Ciment · Peinture", "#c43a1f", "#fff1d0", "#5e1409", "marteau", "#d8b25c", "#7a4b26", "quincaillerie"),
  C("salon", "Salon Belle Allure", "Coiffure dames et messieurs", "#f6d9cf", "#a01f55", "#ffffff", "ciseaux", "#2f8f88", "#145a58"),
  C("boissons", "Dépôt La Patience", "Boissons fraîches · Gros et détail", "#f0b429", "#1d2f63", "#fff0bf", "bouteille", "#4f8a57", "#2b5637"),
  C("pain", "Pain Chaud Matinal", "Boulangerie · Beignets", "#fbe9c0", "#8c3410", "#eab56c", "pain", "#e0a83c", "#94441c"),
  C("food", "Alimentation Bonne Arrivée", "Riz · Huile · Conserves", "#1b6a43", "#fff4d2", "#0c3521", "riz", "#e6cf96", "#a8522c"),
  C("food", "Vivres Frais Tantine", "Poisson · Poulet · Légumes", "#0f6f86", "#fff7df", "#06343f", "poisson", "#93b9c6", "#2d6077"),
  C("telephone", "Cyber Lumière", "Impression · Photocopie", "#efe6cf", "#3a2a86", "#c9bfe6", "telephone", "#8a6fb0", "#4b3a72"),
  C("tissu", "Couture Espérance", "Habits sur mesure", "#b3246a", "#ffeccc", "#5a0c33", "pagne", "#c86a78", "#7c2c41"),
  C("fer", "Papeterie Le Savoir", "Cahiers · Stylos · Sacs", "#ffd34a", "#16406f", "#fff5cf", "aucun", "#5fa3a0", "#2c5f63"),
  C("food", "Alimentation La Grâce", "Riz · Huile · Savon · Boissons", "#a8261a", "#fff3d6", "#4c0d08", "riz", "#e9c25f", "#1a5796", "grace"),
];
export const IDX_GRACE = COMMERCES.length - 1;

const G = (s?: Suivie) => (s ? SUIVIES.indexOf(s) : -1);

function ampoule(a: Atelier, x: number, y: number, z: number, t = 0.12) {
  a.ajouter(sphere(10, 8), "#ffd58a", x, y, z, t, t * 1.2, t, { lueur: 3 });
  a.ajouter(cylindre(6), "#1d1a18", x, y + t * 0.75, z, t * 0.5, t * 0.5, t * 0.5);
}

interface Lieu { r: Repere; w: number; com: number }

function boutique(p: Plan, principal: Atelier, h0: Hasard, { r: rep, w, com: idx }: Lieu, leger: boolean) {
  const r = alea(Math.floor(h0() * 1e6) + 11);
  const com = COMMERCES[idx];
  const g = G(com.suivie);
  const a = g >= 0 ? p.ateliers[g] : principal;
  const lampes = g >= 0 ? p.lampesDe[g] : p.lampes;
  const { x, z, angle } = rep;
  const lampe = (lx: number, y: number, lz: number, portee: number, force: number, couleur = "#ff9a35") => {
    const [ax, , az] = local(rep, lx, y, lz);
    lampes.push({ x: ax, y, z: az, portee, force, couleur: new THREE.Color(couleur) });
  };
  const halo = (lx: number, y: number, lz: number, taille: number, force: number, couleur = "#ff9f35") => {
    const [ax, , az] = local(rep, lx, y, lz);
    p.halos.push({ x: ax, y, z: az, taille, couleur, force, groupe: g });
  };
  const h = 3.05 + r() * 0.35;
  const d = 3;
  a.poser(x, 0, z, angle);
  const mur = { sol: true, m: M.mur };
  a.bloc("#7a6455", 0, 0.08, -d / 2 + 0.2, w, 0.16, d + 0.5, { m: M.mur });
  a.bloc(com.mur, 0, h / 2, -d, w, h, 0.14, mur);
  for (const s of [-1, 1]) {
    a.bloc(com.mur, s * (w / 2 - 0.07), h / 2, -d / 2, 0.14, h, d, mur);
    a.bloc(com.mur, s * (w / 2 - 0.3), h / 2, -0.07, 0.6, h, 0.2, mur);
    a.bloc(com.bas, s * (w / 2 - 0.3), 0.5, -0.06, 0.62, 1, 0.22, mur);
  }
  a.bloc(com.mur, 0, h - 0.24, -0.07, w, 0.5, 0.2, { m: M.mur });
  // enseigne en tôle peinte sur son cadre
  const lp = w - 0.35, hp = lp / 5.33;
  const penche = (r() - 0.5) * 0.016;
  a.bloc("#4a3322", 0, h + hp / 2 + 0.06, -0.13, lp + 0.1, hp + 0.1, 0.07, { m: M.bois, rz: penche });
  for (const s of [-0.36, 0.36]) a.bloc("#4a3322", s * w, h + 0.2, -0.55, 0.06, 0.06, 0.9, { m: M.bois, rx: 0.5 });
  p.panneaux.push({ m: a.matrice(0, h + hp / 2 + 0.06, -0.088, lp, hp, 1, 0, 0, penche), enseigne: idx, groupe: g });
  // toit de tôle, lesté de pierres et de pneus
  const toit = choisir(r, ["#8b8f90", "#96897a", "#7c8486", "#a39c90"]);
  a.ajouter(tole(Math.round(w * 3)), toit, 0, h + 0.1, -d / 2 - 0.3, w + 0.25, 1, d + 0.2, { rx: 0.09, m: M.tole });
  for (let i = 0; i < 4; i++) a.ajouter(sphere(7, 5), "#6d5a4c", (r() - 0.5) * w * 0.8, h + 0.16, -0.7 - r() * 2, 0.26, 0.15, 0.2, { ry: r() * 3 });
  if (r() > 0.45) a.ajouter(cylindre(14), "#17181b", (r() - 0.5) * w * 0.5, h + 0.2, -1.7, 0.62, 0.17, 0.62);
  // auvent
  const auvent = choisir(r, ["#a8452c", "#3f7690", "#9a9a93", "#2f6b52", "#b9822a"]);
  const pente = 0.2 + r() * 0.07;
  a.ajouter(tole(Math.round(w * 3.2)), auvent, 0, h - 0.56, 0.68, w + 0.1, 1, 1.5, { rx: pente, rz: (r() - 0.5) * 0.02, m: M.tole });
  a.bloc("#4a3526", 0, h - 0.76, 1.36, w + 0.1, 0.07, 0.07, { m: M.bois });
  for (const s of [-1, 1]) a.ajouter(cylindre(7), "#4a3526", s * (w / 2 - 0.12), (h - 0.76) / 2, 1.36, 0.09, h - 0.76, 0.09, { m: M.bois, rz: (r() - 0.5) * 0.05 });

  // marchandise
  const dense = leger ? [0.9, 1.65] : [0.6, 1.08, 1.56, 2.04];
  if (com.a === "salon") {
    for (const s of [-0.9, 0.9]) {
      a.bloc("#5a3a22", s * (w / 4), 1.6, -d + 0.13, 0.95, 1.2, 0.05, { m: M.bois });
      a.bloc("#bfe4ee", s * (w / 4), 1.6, -d + 0.17, 0.78, 1.02, 0.02, { lueur: 0.25 });
      a.bloc("#b8321f", s * (w / 4), 0.62, -1.9, 0.5, 0.12, 0.5);
      a.bloc("#b8321f", s * (w / 4), 0.95, -2.12, 0.5, 0.6, 0.1);
    }
    personne(a, -w / 4, 0.16, -1.4, Math.PI, { haut: "#f1ead8", bas: "#1f2a44", peau: "#5a3420", geste: "comptoir" });
  } else {
    const genre = com.a === "boissons" || com.a === "pain" ? "food" : com.a;
    rayonnage(a, r, 0, -d + 0.3, w - 1, dense, genre, 0.07);
    personne(a, w * 0.16 * (r() > 0.5 ? 1 : -1), 0.16, -1.5, (r() - 0.5) * 0.6, {
      haut: choisir(r, VIFS), bas: "#2a2f45", peau: choisir(r, ["#5a3420", "#6e4329", "#48291a"]), femme: r() > 0.5, geste: "comptoir",
    });
    a.bloc(com.bas, 0, 0.6, -0.95, w * 0.56, 0.88, 0.45, { sol: true, m: M.bois });
    a.bloc("#8a5a32", 0, 1.07, -0.95, w * 0.6, 0.07, 0.58, { m: M.bois });
  }
  const bord = (w / 2 - 0.85) * (r() > 0.5 ? 1 : -1);
  if (com.a === "food") {
    sac(a, bord, 0.16, 0.45, 0.2); sac(a, bord + 0.05, 0.4, 0.42, -0.2); sac(a, bord - 0.1, 0.63, 0.44, 0.1, "#c8432f"); sac(a, bord - 0.62, 0.16, 0.62, 0.5, "#c8432f");
    for (let i = 0; i < 4; i++) bidon(a, -bord - 0.4 + i * 0.3, 0.16, 0.42);
  } else if (com.a === "boissons") {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) caisseBoissons(a, bord * 0.8 - 0.55 + j * 0.54 + i * 0.27, 0.16 + i * 0.33, 0.55, i % 2 ? "#a83320" : "#c98d17");
    for (let i = 0; i < 3; i++) caisseBoissons(a, -bord, 0.16 + i * 0.33, 0.4, "#24598f");
  } else if (com.a === "tissu") {
    a.ajouter(cylindre(6), "#4a3526", 0, h - 0.92, 0.95, 0.05, w - 0.5, 0.05, { rz: Math.PI / 2, m: M.bois });
    for (let i = 0; i < 7; i++) {
      const px = -w / 2 + 0.55 + i * ((w - 1.1) / 6);
      if (i === 3) continue;
      const c = choisir(r, ["#1f6b8c", "#a8261a", "#7a2450", "#1d6b45", "#d8762f"]);
      const haut = 1.15 + r() * 0.4;
      a.bloc(c, px, h - 0.95 - haut / 2, 0.95, 0.52, haut, 0.03, { m: M.pagne, ry: (r() - 0.5) * 0.25 });
    }
  } else if (com.a === "pharma") {
    a.bloc("#e9f2ea", -bord, h - 1.08, 1.4, 0.6, 0.6, 0.09, { lueur: 0.4, m: M.metal });
    a.bloc("#1fbf74", -bord, h - 1.08, 1.45, 0.42, 0.14, 0.04, { lueur: 2 });
    a.bloc("#1fbf74", -bord, h - 1.08, 1.45, 0.14, 0.42, 0.04, { lueur: 2 });
    halo(-bord, h - 1.08, 1.6, 1.7, 0.5, "#35e596");
    lampe(-bord, h - 1.2, 1.7, 3, 0.7, "#4be79f");
  } else if (com.a === "telephone") {
    a.bloc("#1d3f63", bord, 0.55, 0.35, 1.1, 0.8, 0.45, { m: M.bois, sol: true });
    for (let i = 0; i < 5; i++) a.bloc(i % 2 ? "#8fd0ff" : "#ffd9a0", bord - 0.4 + i * 0.2, 0.97, 0.38, 0.1, 0.015, 0.2, { lueur: 0.7 });
  } else if (com.a === "fer") {
    for (let i = 0; i < 6; i++) a.ajouter(cylindre(6), "#8e98a0", bord + i * 0.09, 1.2, 0.3 + (i % 2) * 0.08, 0.06, 2.1, 0.06, { rz: 0.07, m: M.tole });
    for (let i = 0; i < 4; i++) a.ajouter(cylindre(12, 1.3), VIFS[i + 1], -bord - 0.6 + i * 0.36, 0.33, 0.55, 0.26, 0.32, 0.26, { m: M.metal });
    carton(a, -bord, 0.16, 0.15, "#c9c4b5", "#8f2a1c", 1.3);
  } else if (com.a === "pain") etal(a, r, bord * 0.7, 0.7);
  else {
    a.bloc("#24598f", bord, 0.42, 0.9, 1, 0.07, 0.32, { m: M.bois });
    for (const s of [-0.38, 0.38]) a.bloc("#24598f", bord + s, 0.2, 0.9, 0.07, 0.4, 0.28, { m: M.bois });
  }
  // une ampoule nue dedans, une sous l'auvent
  const lx = (r() - 0.5) * w * 0.4;
  ampoule(a, lx, h - 0.92, 0.75);
  halo(lx, h - 0.92, 0.75, 1.7, 0.8);
  ampoule(a, -lx * 0.6, h - 0.55, -1.35, 0.13);
  halo(-lx * 0.6, h - 0.55, -1.35, 1.2, 0.45, "#ffb75c");
  const blanc = com.a === "pharma" || com.a === "telephone";
  lampe(-lx * 0.6, 2.35, -1.3, 4.4, 2.3, blanc ? "#ffd9a6" : "#ff9c3a");
  lampe(lx, 2.2, 0.95, 5.2, 1.5);
  // l'enseigne est éclairée par en dessous
  lampe(0, h - 0.1, 0.9, 2.6, 0.55, "#ffb45e");
  const [mx, , mz] = local(rep, 0, 0, 1.6);
  p.mares.push({ x: mx, z: mz, largeur: 5, profondeur: w + 1.4, force: 1, groupe: g });
  const [rx, , rz] = local(rep, 0, 0, 1.9);
  p.reflets.push({ x: rx, z: rz, largeur: w * 0.55, longueur: 6, couleur: com.a === "pharma" ? "#8fe8b4" : "#f59e0b", force: 0.75 });
  const [cx, , cz] = local(rep, 0, 0, 0.55);
  p.contacts.push({ x: cx, y: 0.012, z: cz, l: 2.6, p: w + 0.6, force: 0.6 });
}

/* ── Boutique héros ── */

/** Rayon compté : le stock réel de l'exemple, une pièce visible par unité. Positions locales de la pièce qui part. */
export const ARTICLES: { depart: [number, number, number]; arrivee: [number, number, number] }[] = [
  { depart: [-0.92, 0.89, -3.12], arrivee: [0.72, 1.1, -1.42] },
  { depart: [-0.3, 1.46, -3.3], arrivee: [0.66, 1.1, -1.4] },
  { depart: [-0.88, 2.14, -3.3], arrivee: [0.7, 1.1, -1.42] },
];
export function formerArticle(a: Atelier, i: number) {
  if (i === 0) sac(a, 0, 0, 0, 0, "#c8432f");
  else if (i === 1) bidon(a, 0, 0, 0, 1.05);
  else carton(a, 0, 0, 0, "#c48f4e", "#1d6fb8", 1.02);
}

function heros(p: Plan, leger: boolean) {
  const r = alea(99);
  const a = p.ateliers[0];
  const w = 7.6, h = 3.45, d = 3.9;
  const rep = HEROS;
  const lampe = (lx: number, y: number, lz: number, portee: number, force: number, couleur = "#ff9f40") => {
    const [ax, , az] = local(rep, lx, y, lz);
    p.lampesDe[0].push({ x: ax, y, z: az, portee, force, couleur: new THREE.Color(couleur) });
  };
  a.poser(rep.x, 0, rep.z, rep.angle);
  const { mur, bas } = COMMERCES[IDX_GRACE];
  a.bloc("#8d6a50", 0, 0.08, -d / 2 + 0.35, w, 0.16, d + 0.8, { m: M.mur });
  a.bloc(mur, 0, h / 2, -d, w, h, 0.14, { sol: true, m: M.mur });
  a.bloc(bas, 0, 0.62, -d + 0.08, w, 1.24, 0.03, { sol: true, m: M.mur });
  a.bloc("#5b4636", 0, h - 0.02, -d / 2, w, 0.05, d, { m: M.bois });
  for (const s of [-1, 1]) {
    a.bloc(mur, s * (w / 2 - 0.08), h / 2, -d / 2, 0.16, h, d, { sol: true, m: M.mur });
    a.bloc(mur, s * (w / 2 - 0.25), h / 2, -0.04, 0.5, h, 0.24, { sol: true, m: M.mur });
    a.bloc(bas, s * (w / 2 - 0.25), 0.55, -0.03, 0.52, 1.1, 0.26, { sol: true, m: M.mur });
  }
  a.bloc(mur, 0, h - 0.18, -0.06, w, 0.36, 0.2, { m: M.mur });
  const lp = 6.9, hp = lp / 5.33;
  a.bloc("#4a3322", 0, h + hp / 2 + 0.06, -0.14, lp + 0.12, hp + 0.12, 0.08, { m: M.bois });
  p.panneaux.push({ m: a.matrice(0, h + hp / 2 + 0.06, -0.09, lp, hp, 1), enseigne: IDX_GRACE, groupe: 0 });
  a.ajouter(tole(26), "#8b8f90", 0, h + 0.14, -d / 2 - 0.35, w + 0.3, 1, d, { rx: 0.09, m: M.tole });
  a.ajouter(cylindre(14), "#17181b", 1.4, h + 0.28, -2, 0.62, 0.17, 0.62);
  a.ajouter(tole(30), "#a8452c", 0, h - 0.3, 0.55, w + 0.2, 1, 1.25, { rx: 0.2, m: M.tole });
  for (let i = 0; i < 26; i++) a.bloc(i % 2 ? "#e9d6a8" : "#a83a26", -w / 2 + 0.15 + i * 0.29, h - 0.53, 1.16, 0.29, 0.2 + (i % 3) * 0.012, 0.03, { m: M.tissu });
  // coffre du rideau métallique
  a.bloc("#1a4f88", 0, h - 0.27, 0.1, w - 0.9, 0.3, 0.26, { m: M.tole });

  // rayon compté, à gauche du comptoir : 12 sacs, 8 bidons, 5 cartons
  for (let i = 0; i < 9; i++) a.bloc("#7a5130", -2.1 + i * 0.3, 0.2, -3.12, 0.22, 0.08, 0.62, { m: M.bois });
  for (let k = 0; k < 4; k++)
    for (let c = 0; c < 3; c++) if (!(k === 3 && c === 1)) sac(a, -1.72 + c * 0.8, 0.24 + k * 0.215, -3.12, (r() - 0.5) * 0.12, ["#2c6fb7", "#c8432f", "#2f7d5b"][c]);
  for (const y of [1.42, 2.1]) {
    a.bloc("#7a5130", -0.9, y, -3.32, 2.8, 0.06, 0.46, { m: M.bois });
    for (const s of [-2.2, -0.9, 0.4]) a.bloc("#5b3b24", s, y - 0.12, -3.5, 0.06, 0.24, 0.3, { m: M.bois });
  }
  for (let i = 0; i < 8; i++) if (i !== 6) bidon(a, -2.1 + i * 0.3, 1.46, -3.3, 1.05);
  for (let i = 0; i < 5; i++) if (i !== 2) carton(a, -1.94 + i * 0.53, 2.14, -3.3, i % 2 ? "#b98a52" : "#c48f4e", "#1d6fb8", 1.02);

  // rayons du fond derrière la vendeuse
  const niveaux = leger ? [1.1, 1.65, 2.2] : [0.62, 1.1, 1.58, 2.06, 2.54];
  rayonnage(a, r, 2.15, -d + 0.3, 2.9, niveaux, "food", 0.05, true);
  for (const s of [0.68, 2.15, 3.62]) a.bloc("#5b3b24", s, 1.5, -d + 0.3, 0.08, 2.9, 0.36, { m: M.bois });
  for (let i = 0; i < 3; i++) caisseBoissons(a, -3.3, 0.16 + i * 0.33, -1.2, i % 2 ? "#c98d17" : "#a83320");
  for (let i = 0; i < 2; i++) caisseBoissons(a, -2.72, 0.16 + i * 0.33, -1.35, "#2a6a4c");

  // comptoir, vendeuse
  a.bloc(bas, 1.9, 0.6, -1.3, 3.1, 0.88, 0.62, { sol: true, m: M.bois });
  a.bloc("#8a5a32", 1.9, 1.065, -1.3, 3.3, 0.07, 0.82, { m: M.bois });
  for (let i = 0; i < 5; i++) a.bloc("#e0a63a", 0.75 + i * 0.57, 0.62, -0.985, 0.4, 0.6, 0.02, { m: M.bois });
  personne(a, 1.5, 0.16, -1.97, 0.16, { haut: "#1f5fa8", bas: "#a8261a", motif: true, peau: "#6d4028", femme: true, foulard: "#b5342a", geste: "vente", visage: true });
  // objets du comptoir : balance, bonbons, cahier
  a.bloc("#b8321f", 3.05, 1.17, -1.5, 0.3, 0.14, 0.26, { m: M.metal });
  a.ajouter(cylindre(18, 1.2), "#8d9399", 3.05, 1.3, -1.5, 0.32, 0.03, 0.32, { m: M.metal });
  a.ajouter(cylindre(18), "#f2ecda", 3.05, 1.17, -1.366, 0.13, 0.012, 0.13, { rx: Math.PI / 2, lueur: 0.05 });
  for (let i = 0; i < 2; i++) {
    a.ajouter(cylindre(16), ["#c9682a", "#4f9a63"][i], 2.55 + i * 0.17, 1.19, -1.6, 0.14, 0.2, 0.14, { m: M.metal });
    a.ajouter(cylindre(16), "#b8321f", 2.55 + i * 0.17, 1.31, -1.6, 0.15, 0.04, 0.15, { m: M.metal });
  }
  a.bloc("#24598f", 1.05, 1.11, -1.6, 0.22, 0.02, 0.3, { m: M.tissu, ry: 0.2 });

  // lampes suspendues : le comptoir est le sujet
  for (const [lx, lz] of [[-1.1, -2.2], [1.35, -1.45], [3, -2]] as const) {
    a.ajouter(cylindre(5), "#22252b", lx, h - 0.35, lz, 0.015, 0.62, 0.015);
    a.ajouter(cylindre(18, 0.28), "#1a5796", lx, h - 0.7, lz, 0.42, 0.17, 0.42, { m: M.metal });
    ampoule(a, lx, h - 0.82, lz, 0.13);
    const [ax, ay, az] = local(rep, lx, h - 0.82, lz);
    p.halos.push({ x: ax, y: ay, z: az, taille: 1.3, couleur: "#ffb75c", force: 0.6, groupe: 0 });
    p.cones.push({ x: ax, y: h - 0.8, z: az, r: 1, h: 1.75, groupe: 0 });
  }
  lampe(-1.1, 2.6, -1.9, 4.2, 1.35, "#ffc584");
  lampe(-1.3, 1.3, -0.9, 3.6, 1.1, "#ffdcae"); // le rayon compté se lit de haut en bas
  lampe(1.35, 2.55, -1.1, 3.6, 1.25, "#ffcb8e");
  lampe(3, 2.6, -1.9, 3.6, 1.05, "#ffbd74");
  lampe(1.9, 1.75, 0.4, 3, 0.75, "#ffe2bd"); // éclaire le visage de la vendeuse
  lampe(0, 2.5, 1.2, 5.6, 1.4);
  lampe(0, h - 0.05, 1, 3.4, 0.7, "#ffb45e");
  const [mx, , mz] = local(rep, 0, 0, 1.8);
  p.mares.push({ x: mx, z: mz, largeur: 6.4, profondeur: w + 2, force: 1.15, groupe: 0 });
  p.reflets.push({ x: mx - 1, z: mz, largeur: 2.6, longueur: 5, couleur: "#f59e0b", force: 0.6 });
  const [cx, , cz] = local(rep, 0, 0, 0.7);
  p.contacts.push({ x: cx, y: 0.012, z: cz, l: 2.4, p: w + 0.4, force: 0.55 });
  a.bloc("#24598f", -3.1, 0.46, 1, 0.42, 0.06, 0.42, { m: M.bois });
  for (const dx of [-0.15, 0.15]) a.bloc("#24598f", -3.1 + dx, 0.23, 1, 0.06, 0.46, 0.34, { m: M.bois });
}

/** Boutique du visiteur : murs propres, enseigne blanche, tout est prêt mais éteint. */
function votre(p: Plan, leger: boolean) {
  const g = G("votre");
  const a = p.ateliers[g];
  const r = alea(321);
  const w = 6.4, h = 3.25, d = 3.2;
  a.poser(VOTRE.x, 0, VOTRE.z, VOTRE.angle);
  const mur = "#3f8f8a", bas = "#1c5552";
  a.bloc("#7a6455", 0, 0.08, -d / 2 + 0.2, w, 0.16, d + 0.5, { m: M.mur });
  a.bloc("#e2c27a", 0, h / 2, -d, w, h, 0.14, { sol: true, m: M.mur });
  for (const s of [-1, 1]) {
    a.bloc(mur, s * (w / 2 - 0.08), h / 2, -d / 2, 0.16, h, d, { sol: true, m: M.mur });
    a.bloc(mur, s * (w / 2 - 0.32), h / 2, -0.05, 0.64, h, 0.22, { sol: true, m: M.mur });
    a.bloc(bas, s * (w / 2 - 0.32), 0.5, -0.04, 0.66, 1, 0.24, { sol: true, m: M.mur });
  }
  a.bloc(mur, 0, h - 0.16, -0.06, w, 0.34, 0.2, { m: M.mur });
  a.bloc("#4a3322", 0, VOTRE_ENSEIGNE.y, -0.14, VOTRE_ENSEIGNE.l + 0.14, VOTRE_ENSEIGNE.h + 0.14, 0.08, { m: M.bois });
  a.ajouter(tole(22), "#8b8f90", 0, h + 0.12, -d / 2 - 0.3, w + 0.3, 1, d, { rx: 0.09, m: M.tole });
  a.ajouter(tole(24), "#b9822a", 0, h - 0.4, 0.6, w + 0.1, 1, 1.3, { rx: 0.2, m: M.tole });
  for (const s of [-1, 1]) a.ajouter(cylindre(7), "#4a3526", s * (w / 2 - 0.12), (h - 0.6) / 2, 1.2, 0.09, h - 0.6, 0.09, { m: M.bois });
  rayonnage(a, r, 0, -d + 0.3, w - 1.2, leger ? [0.9, 1.6] : [0.6, 1.08, 1.56, 2.04], "food", 0.06, true);
  a.bloc(bas, 0, 0.6, -1.1, 3.4, 0.88, 0.5, { sol: true, m: M.bois });
  a.bloc("#8a5a32", 0, 1.07, -1.1, 3.6, 0.07, 0.64, { m: M.bois });
  for (let i = 0; i < 3; i++) sac(a, 2.2, 0.16 + i * 0.22, 0.4, 0.1 * i, "#2c6fb7");
  for (let i = 0; i < 3; i++) caisseBoissons(a, -2.3, 0.16 + i * 0.33, 0.45, i % 2 ? "#c98d17" : "#a83320");
  const n = 9;
  for (let i = 0; i < n; i++) {
    const lx = -VOTRE_ENSEIGNE.l / 2 + (i * VOTRE_ENSEIGNE.l) / (n - 1);
    ampoule(a, lx, VOTRE_ENSEIGNE.y + VOTRE_ENSEIGNE.h / 2 + 0.16, 0.12, 0.11);
    const [ax, ay, az] = local(VOTRE, lx, VOTRE_ENSEIGNE.y + VOTRE_ENSEIGNE.h / 2 + 0.16, 0.12);
    p.halos.push({ x: ax, y: ay, z: az, taille: 0.8, couleur: "#ffb347", force: 0.7, groupe: g });
  }
  for (const [lx, y, lz, portee, force] of [[-1.5, 2.6, -1.4, 4.4, 2.2], [1.5, 2.6, -1.4, 4.4, 2.2], [0, 2.4, 1, 5.6, 1.8], [0, 4.6, 1.1, 3.4, 0.9]] as const) {
    const [ax, , az] = local(VOTRE, lx, y, lz);
    p.lampesDe[g].push({ x: ax, y, z: az, portee, force, couleur: new THREE.Color("#ff9f40") });
  }
  const [mx, , mz] = local(VOTRE, 0, 0, 1.8);
  p.mares.push({ x: mx, z: mz, largeur: 6.4, profondeur: w + 2, force: 1.2, groupe: g });
}

function guirlande(a: Atelier, p: Plan, z: number) {
  let avant: THREE.Vector3 | null = null;
  const n = 13;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const v = new THREE.Vector3(-6.6 + 13.2 * u, 5.35 - Math.sin(Math.PI * u) * 0.95, z + (u - 0.5) * 1.8);
    if (avant) p.fils.push(avant.x, avant.y, avant.z, v.x, v.y, v.z);
    if (i > 0 && i < n) {
      ampoule(a, v.x, v.y - 0.1, v.z, 0.1);
      p.halos.push({ x: v.x, y: v.y - 0.1, z: v.z, taille: 0.75, couleur: "#ffab45", force: 0.6, groupe: -1 });
      if (i % 3 === 0) {
        p.lampes.push({ x: v.x, y: v.y - 0.3, z: v.z, portee: 7.5, force: 0.55, couleur: new THREE.Color("#ff9c3a") });
        p.reflets.push({ x: v.x, z: v.z, largeur: 0.5, longueur: 3.2, couleur: "#ffb050", force: 0.4 });
      }
    }
    avant = v;
  }
}

/** Taxi jaune dans lequel on monte : habitacle ouvert, volant, pare-brise. Repère local, avant vers +z. */
function taxi(a: Atelier) {
  const j = "#eeb012", noir = "#1a1816", cuir = "#7d4527";
  a.poser(TAXI.x, 0, TAXI.z, TAXI.angle);
  const metal = { m: M.metal };
  for (const s of [-1, 1]) {
    a.bloc(j, s * 0.82, 0.66, 0, 0.1, 0.56, 3.9, metal);
    a.bloc("#1f5fa8", s * 0.875, 0.72, 0, 0.012, 0.14, 3.7, metal);
    a.bloc(noir, s * 0.76, 0.72, -0.2, 0.04, 0.4, 2, {});
    // montants
    a.bloc(j, s * 0.74, 1.2, 0.93, 0.06, 0.62, 0.07, { ...metal, rx: -0.42 });
    a.bloc(j, s * 0.75, 1.2, -0.15, 0.06, 0.56, 0.08, metal);
    a.bloc(j, s * 0.74, 1.2, -1.35, 0.06, 0.6, 0.1, { ...metal, rx: 0.3 });
    for (const z of [1.3, -1.3]) {
      a.ajouter(cylindre(20), "#141416", s * 0.78, 0.33, z, 0.66, 0.22, 0.66, { rz: Math.PI / 2 });
      a.ajouter(cylindre(12), "#b9bec4", s * 0.895, 0.33, z, 0.34, 0.02, 0.34, { rz: Math.PI / 2, ...metal });
    }
    a.bloc("#fff2c4", s * 0.58, 0.72, 1.96, 0.28, 0.16, 0.03, { lueur: 1.4 });
    a.bloc("#e0261a", s * 0.62, 0.74, -1.96, 0.22, 0.15, 0.03, { lueur: 1.6 });
  }
  a.bloc(j, 0, 0.84, 1.42, 1.6, 0.12, 1.05, metal);
  a.bloc(j, 0, 0.84, -1.62, 1.6, 0.12, 0.66, metal);
  a.bloc(j, 0, 0.62, 1.93, 1.66, 0.44, 0.06, metal);
  a.bloc(j, 0, 0.62, -1.93, 1.66, 0.44, 0.06, metal);
  a.bloc("#22252b", 0, 0.42, 0, 1.72, 0.12, 4, {});
  a.bloc(j, 0, 1.52, -0.25, 1.5, 0.05, 2.1, metal);
  a.bloc("#6b5846", 0, 1.485, -0.25, 1.44, 0.02, 2, { m: M.tissu });
  a.bloc("#f6f1de", 0, 1.62, -0.2, 0.42, 0.14, 0.2, { lueur: 0.9 });
  // tableau de bord, volant, sièges
  a.bloc("#5a3526", 0, 0.93, 0.78, 1.46, 0.2, 0.36, { m: M.bois });
  // napperon de pagne sur le tableau de bord, autoradio
  a.bloc("#c8432f", 0, 1.045, 0.84, 1.48, 0.03, 0.42, { m: M.pagne, lueur: 0.12 });
  a.bloc("#c8432f", 0, 0.985, 0.6, 1.48, 0.11, 0.012, { m: M.pagne, lueur: 0.12 });
  a.bloc("#191512", -0.02, 0.885, 0.595, 0.26, 0.085, 0.012, {});
  a.bloc("#e6a23a", -0.02, 0.893, 0.587, 0.13, 0.028, 0.006, { lueur: 0.9 });
  for (const s of [-0.11, 0.08]) a.ajouter(cylindre(12), "#c9ced2", s, 0.88, 0.585, 0.028, 0.014, 0.028, { rx: Math.PI / 2, m: M.metal });
  for (const s of [0.27, 0.45]) a.ajouter(cylindre(18), "#e6a23a", s, 0.98, 0.594, 0.11, 0.012, 0.11, { rx: Math.PI / 2, lueur: 0.5 });
  for (let i = 0; i < 16; i++) {
    const an = (i / 16) * Math.PI * 2;
    a.bloc("#15110f", 0.36 + Math.cos(an) * 0.17, 1.02 + Math.sin(an) * 0.16, 0.46 + Math.sin(an) * 0.05, 0.03, 0.075, 0.03, { rz: an });
  }
  a.bloc("#15110f", 0.36, 1.02, 0.47, 0.32, 0.035, 0.025, {});
  for (const s of [-0.36, 0.36]) {
    a.bloc(cuir, s, 0.62, 0.02, 0.52, 0.16, 0.5, { m: M.tissu });
    a.bloc(cuir, s, 0.92, -0.26, 0.52, 0.62, 0.14, { m: M.tissu, rx: -0.12 });
    a.bloc("#c43a1f", s, 0.92, -0.345, 0.46, 0.05, 0.02, { m: M.tissu });
  }
  // chauffeur, vu de dos
  a.ajouter(sphere(14, 10), "#2f6f8f", 0.36, 1.02, -0.06, 0.46, 0.5, 0.26, { m: M.tissu });
  a.ajouter(sphere(14, 10), "#4e2d1c", 0.36, 1.36, -0.02, 0.17, 0.23, 0.19, { m: M.peau });
  a.ajouter(sphere(14, 10), "#15100d", 0.36, 1.41, -0.03, 0.185, 0.17, 0.2, { m: M.peau });
  // rétroviseur et pendentif
  a.bloc(noir, 0, 1.4, 0.62, 0.24, 0.07, 0.03, {});
  a.bloc(noir, 0, 1.31, 0.63, 0.004, 0.12, 0.004, {});
  a.ajouter(sphere(8, 6), "#c8321f", 0, 1.235, 0.63, 0.045, 0.05, 0.03, { lueur: 0.05 });
}

/** Construit tout le décor fixe. `a` reçoit la rue, `plan.ateliers` les boutiques suivies. */
export function composer(a: Atelier, leger: boolean): Plan {
  const p: Plan = {
    lampes: [], lampesDe: SUIVIES.map(() => []), halos: [], reflets: [], mares: [], panneaux: [], contacts: [], cones: [], fils: [],
    ateliers: SUIVIES.map(() => new Atelier()),
  };
  const r = alea(1234);
  const rangee = (cote: 1 | -1, z0: number, liste: [number, number][]) => {
    let z = z0;
    for (const [com, w] of liste) {
      if (com >= 0) boutique(p, a, r, { r: { x: cote * FACADE, z: z - w / 2, angle: (-cote * Math.PI) / 2 }, w: w - 0.14, com }, leger);
      z -= w;
    }
  };
  // [commerce, largeur] ; -1 : passage laissé libre
  rangee(-1, 15.2, [[0, 5.4], [1, 4.8], [4, 4.4], [3, 5], [6, 4.4], [7, 5], [9, 4.2], [10, 4.6], [8, 5], [5, 3.5], [-1, 6.5], [6, 4.4], [2 + 9, 4.6]]);
  rangee(1, 17.4, [[5, 4.8], [2, 4.9], [8, 4.7], [10, 4.4], [-1, 2.7], [-1, 7.7], [6, 4.4], [11, 4.8], [4, 4.4], [7, 5], [9, 4.4], [8, 4.8], [5, 4.6]]);
  heros(p, leger);
  votre(p, leger);

  a.poser();
  // ruelle à côté de la boutique héros : mur, linge, réservoir
  a.bloc("#b9604a", 10.4, 1.5, -2.9, 0.2, 3, 2.6, { sol: true, m: M.mur });
  p.fils.push(8, 2.5, -1.6, 8, 2.35, -4.1);
  for (let i = 0; i < 4; i++) a.bloc(VIFS[(i * 3) % VIFS.length], 8, 2.05, -1.95 - i * 0.55, 0.03, 0.66, 0.44, { m: M.tissu });

  // poteaux et fils : jamais devant une enseigne importante
  const poteaux = (x: number, zs: number[]) => {
    for (const z of zs) {
      a.ajouter(cylindre(9, 0.72), "#6b513c", x, 3.6, z, 0.2, 7.2, 0.2, { m: M.bois });
      a.bloc("#6b513c", x, 6.8, z, 1.1, 0.1, 0.1, { m: M.bois });
      a.bloc("#6b513c", x, 6.4, z, 0.8, 0.08, 0.08, { m: M.bois });
      for (const k of [-0.45, 0, 0.45]) a.ajouter(cylindre(6), "#d9d3c4", x + k, 6.9, z, 0.06, 0.12, 0.06);
      p.contacts.push({ x, y: 0.014, z, l: 0.8, p: 0.8, force: 0.6 });
    }
    const chaine = [zs[0] + 13, ...zs, zs[zs.length - 1] - 14];
    for (const dx of [-0.45, 0, 0.45])
      for (let k = 0; k < chaine.length - 1; k++) {
        let avant = [x + dx, 6.92, chaine[k]];
        const long = chaine[k + 1] - chaine[k];
        for (let i = 1; i <= 9; i++) {
          const pt = [x + dx, 6.92 - Math.sin((Math.PI * i) / 9) * (0.55 + dx * 0.3), chaine[k] + (long * i) / 9];
          p.fils.push(...avant, ...pt);
          avant = pt;
        }
      }
  };
  poteaux(5.55, [19.5, -2.9, -16.4, -30.2, -43.5]);
  poteaux(-5.55, [-13.6, -27.4, -41.8]);
  for (const [x1, z1, x2, z2] of [[5.55, -2.9, -7.3, -4], [5.55, -16.4, -5.55, -13.6], [5.55, -30.2, -5.55, -27.4]]) {
    let avant = [x1, 6.4, z1];
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      const pt = [x1 + (x2 - x1) * k, 6.4 - Math.sin(Math.PI * k) * 0.7 - (x2 < -6 ? k * 1.6 : 0), z1 + (z2 - z1) * k];
      p.fils.push(...avant, ...pt);
      avant = pt;
    }
  }
  for (const z of [-0.5, -12.6, -25, -37.5]) guirlande(a, p, z);

  // circulation : on roule à droite
  const poserVehicule = (x: number, z: number, angle: number, minibus: boolean) => {
    a.poser(x, 0, z, angle);
    vehicule(a, minibus);
    p.contacts.push({ x, y: 0.016, z, l: 2.5, p: minibus ? 5.6 : 4.7, force: 0.85 });
    const s = Math.sin(angle), c = Math.cos(angle);
    p.reflets.push({ x: x + s * 2.6, z: z + c * 2.6, largeur: 1.4, longueur: 3.5, couleur: "#ffeab0", force: 0.55 });
    p.lampes.push({ x: x + s * 3, y: 0.7, z: z + c * 3, portee: 4, force: 1.1, couleur: new THREE.Color("#ffe2a0") });
    for (const k of [-1, 1]) {
      const [hx, , hz] = local({ x, z, angle }, k * 0.55, 0, minibus ? 2.4 : 1.95);
      p.halos.push({ x: hx, y: 0.72, z: hz, taille: 1.1, couleur: "#ffeab0", force: 0.8, groupe: -1 });
      const [ax, , az] = local({ x, z, angle }, k * 0.6, 0, minibus ? -2.4 : -1.95);
      p.halos.push({ x: ax, y: 0.72, z: az, taille: 0.7, couleur: "#ff2a18", force: 0.7, groupe: -1 });
    }
  };
  poserVehicule(-1.55, 0.8, 0.03, false);
  poserVehicule(-1.6, -23, 0, true);
  poserVehicule(1.6, -26.5, Math.PI, true);
  poserVehicule(1.7, -36, Math.PI, false);
  poserVehicule(-1.6, -44, 0.02, false);
  taxi(a);
  // plafonnier : l'habitacle se lit de nuit
  for (const [lx, y, lz, portee, force] of [[0, 1.44, 0.15, 1.7, 0.9], [-0.35, 1.2, -0.75, 1.5, 0.5]] as const) {
    const [ax, , az] = local(TAXI, lx, y, lz);
    p.lampes.push({ x: ax, y, z: az, portee, force, couleur: new THREE.Color("#ffc98a") });
  }
  p.contacts.push({ x: TAXI.x, y: 0.016, z: TAXI.z, l: 2.5, p: 4.7, force: 0.85 });
  for (const s of [-0.6, 0.6]) p.halos.push({ x: TAXI.x + s, y: 0.74, z: TAXI.z + 2, taille: 0.8, couleur: "#ff2a18", force: 0.7, groupe: -1 });
  for (const [x, z, an, c] of [[-4.5, 4, 2.4, "#a83320"], [-4.9, 3.2, 2.7, "#24598f"], [4.7, -20.4, -0.7, "#2a6a4c"]] as const) {
    a.poser(x, 0, z, an);
    moto(a, c);
    p.contacts.push({ x, y: 0.015, z, l: 1.4, p: 1.6, force: 0.6 });
  }

  // étals et parasols
  a.poser();
  const coin = (x: number, z: number, i: number) => {
    parasol(a, x, z, ["#b8321f", "#1f5fa8", "#c98d17", "#2a6a4c"][i % 4], i % 2 ? "#efe3c4" : "#e8b23a");
    etal(a, r, x, z + 0.5);
    personne(a, x + (x > 0 ? 0.45 : -0.45), 0, z - 0.35, x > 0 ? -0.6 : 0.6, {
      haut: VIFS[(i + 3) % VIFS.length], bas: VIFS[(i + 5) % VIFS.length], motif: true, peau: "#5a3420", femme: true, foulard: VIFS[(i + 1) % VIFS.length], geste: "comptoir",
    });
    p.lampes.push({ x, y: 1.95, z: z + 0.5, portee: 3.4, force: 1.3, couleur: new THREE.Color("#ff9c3a") });
    ampoule(a, x, 2.08, z + 0.1, 0.1);
    p.halos.push({ x, y: 2.08, z: z + 0.1, taille: 0.9, couleur: "#ffb347", force: 0.6, groupe: -1 });
    p.mares.push({ x, z: z + 0.4, largeur: 3.6, profondeur: 3.6, force: 0.7, groupe: -1 });
    p.contacts.push({ x, y: 0.015, z: z + 0.35, l: 2.4, p: 2, force: 0.7 });
  };
  coin(-4.35, 10.6, 0);
  coin(4.5, 9.6, 1);
  coin(-4.5, -6.6, 2);
  coin(4.4, -19, 3);
  coin(-4.4, -24.5, 0);
  coin(4.5, -36, 1);
  coin(-4.5, -45.5, 2);
  sac(a, 4.6, 0, 5.2, 0.6); sac(a, 5.1, 0, 4.8, 1.4, "#c8432f"); sac(a, 4.8, 0.23, 5, 1);
  p.contacts.push({ x: 4.85, y: 0.015, z: 5, l: 2, p: 1.6, force: 0.6 });
  for (let i = 0; i < (leger ? 80 : 300); i++) {
    const x = (r() < 0.5 ? -1 : 1) * (2.8 + r() * 3);
    const t = 0.04 + r() * 0.1;
    a.ajouter(sphere(5, 4), choisir(r, ["#8d6f58", "#a98a6c", "#5e4536", "#c9bfa8"]), x, 0.005, 20 - r() * 74, t * 1.6, t * 0.6, t);
  }

  for (const [x, z, t] of [[-12.2, 11, 1.25], [10.6, 3.5, 1.15], [9.4, -3.4, 0.95], [-11.6, -8, 1.2], [13, -15, 1.2], [-13, -33, 1.2], [11.6, -36, 1.2], [-15, -58.5, 1.1], [14, -59, 1.2], [13, 17, 1]] as const) manguier(a, r, x, z, t);

  // maisons de l'arrière
  const maison = (x: number, z: number, l: number, h: number, face: "x" | "z", sens: number) => {
    const c = choisir(r, ["#a95f4a", "#b58a52", "#6f8496", "#8c7280", "#97927c", "#c07a4a"]);
    a.bloc(c, x, h / 2, z, face === "x" ? 3 : l, h, face === "x" ? l : 3, { sol: true, m: M.mur });
    a.ajouter(tole(12), choisir(r, ["#7c8486", "#96897a", "#8b8f90"]), x, h + 0.15, z, face === "x" ? 3.4 : l + 0.3, 1, face === "x" ? l + 0.3 : 3.4, { rz: face === "x" ? 0.08 * sens : 0, rx: face === "z" ? 0.1 : 0, m: M.tole });
    for (let y = 1.5; y < h - 0.5; y += 1.4)
      for (let k = -l / 2 + 0.9; k < l / 2 - 0.4; k += 1.5) {
        const allume = r() > 0.55;
        const co = allume ? choisir(r, ["#ffb04a", "#ffc87a", "#ff9a3c"]) : "#1a1c22";
        const o = { lueur: allume ? 0.9 : 0 };
        if (face === "x") a.bloc(co, x + sens * 1.52, y, z + k, 0.04, 0.72, 0.6, o);
        else a.bloc(co, x + k, y, z + sens * 1.52, 0.6, 0.72, 0.04, o);
      }
    if (r() > 0.55) {
      a.ajouter(cylindre(14), "#1d2a38", x, h + 0.8, z, 1, 1.1, 1, { m: M.metal });
      for (const dx of [-0.3, 0.3]) a.bloc("#4d3b2e", x + dx, h + 0.18, z, 0.08, 0.36, 0.6, { m: M.bois });
    }
  };
  for (const s of [-1, 1])
    for (let z = 19; z > -54; z -= 5.6) {
      if (s === -1 && Math.abs(z - FENETRE.z) < 6.5) continue;
      maison(s * (13.6 + r() * 2), z, 4.4 + r(), 3.8 + r() * 3, "x", -s);
    }
  for (let x = -24; x <= 24; x += 5.4) maison(x, -65 - r() * 3, 5, 5 + r() * 3.5, "z", 1);
  for (let x = -27; x <= 27; x += 7) maison(x, -78, 6, 8 + r() * 6, "z", 1);
  for (let x = -22; x <= 22; x += 5.6) maison(x, 33 + r() * 3, 5, 4 + r() * 4, "z", -1);

  // immeuble du Conseiller : une seule fenêtre, au-dessus des toits
  const F = FENETRE;
  a.poser(F.x, 0, F.z, Math.PI / 2);
  const mi = "#a45a3c";
  const vide = { l: F.l, h: F.h };
  a.bloc(mi, -(vide.l / 2 + 1.6), 4.5, -0.15, 3.2, 9, 0.3, { m: M.mur });
  a.bloc(mi, vide.l / 2 + 1.6, 4.5, -0.15, 3.2, 9, 0.3, { m: M.mur });
  a.bloc(mi, 0, (F.y - vide.h / 2) / 2, -0.15, vide.l, F.y - vide.h / 2, 0.3, { m: M.mur });
  a.bloc(mi, 0, (9 + F.y + vide.h / 2) / 2, -0.15, vide.l, 9 - F.y - vide.h / 2, 0.3, { m: M.mur });
  a.bloc(mi, 0, 4.5, -3, 10.2, 9, 0.2, { m: M.mur });
  a.ajouter(tole(24), "#96897a", 0, 9.1, -1.4, 10.8, 1, 3.8, { rx: 0.06, m: M.tole });
  for (const s of [-1, 1]) {
    a.bloc("#2b6f73", s * (vide.l / 2 + 0.52), F.y, 0.06, 0.98, vide.h + 0.1, 0.06, { m: M.bois });
    for (let k = 0; k < 11; k++) a.bloc("#215a5e", s * (vide.l / 2 + 0.52), F.y - vide.h / 2 + 0.15 + k * 0.22, 0.1, 0.8, 0.05, 0.03, { m: M.bois, rx: 0.5 });
  }
  a.bloc("#d8c9a4", 0, F.y - vide.h / 2 - 0.07, 0.08, vide.l + 0.3, 0.14, 0.34, { m: M.mur });

  // la pièce éclairée : voilage à gauche, le patron et son téléphone à droite
  const cg = G("conseiller");
  const ca = p.ateliers[cg];
  ca.poser(F.x, 0, F.z, Math.PI / 2);
  ca.bloc("#e3b566", 0, F.y, -2.6, F.l + 1.6, F.h + 1.4, 0.1, { m: M.mur, lueur: 0.12 });
  ca.bloc("#5b4636", 0, F.y - F.h / 2 - 0.3, -1.4, F.l + 1.6, 0.1, 2.6, { m: M.bois });
  ca.bloc("#7a5130", 1.15, F.y - 0.62, -0.95, 1.5, 0.06, 0.7, { m: M.bois });
  personne(ca, 1.2, F.y - F.h / 2 - 0.35, -1.45, -0.25, { haut: "#e9e4d6", bas: "#22304a", peau: "#5a3420", geste: "telephone", visage: true });
  ca.bloc("#10141c", 1.13, F.y - 0.33, -1.12, 0.1, 0.18, 0.012, { rx: -0.5, ry: -0.25 });
  ca.ajouter(cylindre(8), "#22252b", 1.75, F.y - 0.42, -0.95, 0.03, 0.36, 0.03);
  ca.ajouter(cylindre(18, 0.55), "#f0a63a", 1.75, F.y - 0.16, -0.95, 0.4, 0.24, 0.4, { lueur: 1.3 });
  for (let i = 0; i < 15; i++) ca.ajouter(cylindre(8), "#efdcae", -1.86 + i * 0.165, F.y, -0.36, 0.19, F.h + 0.1, 0.1, { m: M.tissu, lueur: 0.42 });
  for (const [lx, y, lz, portee, force] of [[1.6, F.y + 0.1, -0.9, 3.6, 1.7], [-0.4, F.y + 0.6, -1.2, 3.4, 1], [0.2, F.y - 0.2, 0.9, 3.4, 0.5]] as const) {
    const [ax, , az] = local({ x: F.x, z: F.z, angle: Math.PI / 2 }, lx, y, lz);
    p.lampesDe[cg].push({ x: ax, y, z: az, portee, force, couleur: new THREE.Color("#ffb45e") });
  }
  {
    const [hx, , hz] = local({ x: F.x, z: F.z, angle: Math.PI / 2 }, 1.75, 0, -0.8);
    p.halos.push({ x: hx, y: F.y - 0.14, z: hz, taille: 1.6, couleur: "#ffb050", force: 0.6, groupe: cg });
  }

  // grand mur du carrefour : il porte les prix et les étapes
  a.poser(0, 0, MUR.z, 0);
  a.bloc("#d99a34", -7.2, MUR.h / 2, -0.15, 14.4, MUR.h, 0.3, { sol: true, m: M.mur });
  a.bloc("#1f5fa8", 7.2, MUR.h / 2, -0.15, 14.4, MUR.h, 0.3, { sol: true, m: M.mur });
  a.bloc("#7c2f22", -7.2, 0.42, 0.02, 14.4, 0.84, 0.08, { sol: true, m: M.mur });
  a.bloc("#123c70", 7.2, 0.42, 0.02, 14.4, 0.84, 0.08, { sol: true, m: M.mur });
  a.ajouter(tole(86), "#96897a", 0, MUR.h + 0.02, 0.2, 29.2, 1, 1.1, { rx: 0.14, m: M.tole });
  for (const x of [-12, -8, -4, 0, 4, 8, 12]) {
    ampoule(a, x, MUR.h - 0.26, 0.55, 0.13);
    p.halos.push({ x, y: MUR.h - 0.26, z: MUR.z + 0.55, taille: 1.5, couleur: "#ffb050", force: 0.7, groupe: -1 });
    p.lampes.push({ x, y: MUR.h - 0.5, z: MUR.z + 1.3, portee: 5.6, force: 1.35, couleur: new THREE.Color("#ffae58") });
    p.mares.push({ x, z: MUR.z + 1.6, largeur: 5, profondeur: 4.5, force: 0.6, groupe: -1 });
  }
  for (const x of [-13.4, 0.2, 13.2]) for (let i = 0; i < 3; i++) caisseBoissons(a, x, i * 0.33, 0.5, i % 2 ? "#c98d17" : "#a83320");
  return p;
}
