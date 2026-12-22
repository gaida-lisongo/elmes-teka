/* Objets de l'avenue : marchandises, personnes, véhicules, arbres. Toujours dans le repère courant de l'atelier. */
import * as THREE from "three";
import { Atelier, coussin, cylindre, feuillage, M, sphere, tour, type Matiere } from "./atelier";

export type Hasard = () => number;
export const choisir = <T,>(r: Hasard, t: readonly T[]) => t[Math.floor(r() * t.length)];

export const VIFS = ["#c8432f", "#e8a12c", "#2f7d5b", "#2c6fb7", "#8c3f7a", "#e3d5b8", "#d96b2b", "#1f8a8a"];

export function caisseBoissons(a: Atelier, x: number, y: number, z: number, couleur: string) {
  a.bloc(couleur, x, y + 0.17, z, 0.5, 0.3, 0.36);
  a.bloc("#1d1a18", x, y + 0.325, z, 0.44, 0.02, 0.3);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) a.ajouter(cylindre(6, 0.55), "#5b3b1c", x - 0.165 + i * 0.11, y + 0.39, z - 0.07 + j * 0.14, 0.075, 0.13, 0.075);
}

/** Sac de riz tissé, couché : bande imprimée, coins cousus. */
export function sac(a: Atelier, x: number, y: number, z: number, angle = 0, bande = "#2c6fb7") {
  const o = { ry: angle, m: M.tissu };
  a.ajouter(coussin(0.42, 0.75, 0.5), "#c9b98f", x, y + 0.12, z, 0.74, 0.25, 0.46, o);
  a.ajouter(coussin(0.12, 0.75, 0.5), bande, x, y + 0.12, z, 0.3, 0.256, 0.468, o);
  a.ajouter(coussin(0.12, 0.75, 0.5), "#efe3c4", x, y + 0.12, z, 0.16, 0.262, 0.474, o);
  for (const k of [-1, 1]) a.ajouter(coussin(0.3), "#b9a87c", x + k * 0.365 * Math.cos(angle), y + 0.12, z - k * 0.365 * Math.sin(angle), 0.05, 0.05, 0.34, o);
}

/** Bidon d'huile : corps nervuré, anse, bouchon rouge, étiquette. */
export function bidon(a: Atelier, x: number, y: number, z: number, t = 1) {
  const j = "#dba51a", o = { m: M.peau };
  a.ajouter(coussin(0.22, 0.2, 0.3), j, x, y + 0.17 * t, z, 0.25 * t, 0.34 * t, 0.19 * t, o);
  a.ajouter(coussin(0.4, 0.6, 0.4), j, x, y + 0.33 * t, z, 0.21 * t, 0.1 * t, 0.16 * t, o);
  a.ajouter(cylindre(12), "#b8321f", x + 0.065 * t, y + 0.4 * t, z, 0.065 * t, 0.06 * t, 0.065 * t, o);
  for (const [dx, h] of [[-0.085, 0.075], [0.0, 0.06]] as const) a.bloc(j, x + dx * t, y + 0.385 * t, z, 0.025 * t, h * t, 0.04 * t, o);
  a.bloc(j, x - 0.042 * t, y + 0.42 * t, z, 0.11 * t, 0.024 * t, 0.042 * t, o);
  a.bloc("#b8321f", x, y + 0.165 * t, z + 0.094 * t, 0.17 * t, 0.17 * t, 0.006, { m: M.tissu });
  a.ajouter(sphere(12, 8), "#f3e3b4", x, y + 0.175 * t, z + 0.097 * t, 0.09 * t, 0.09 * t, 0.006);
  for (const k of [0.045, 0.29]) a.bloc("#c08d12", x, y + k * t, z, 0.246 * t, 0.008 * t, 0.188 * t, o);
}

export function carton(a: Atelier, x: number, y: number, z: number, couleur = "#b98a52", bande = "#2f7d5b", t = 1) {
  a.bloc(couleur, x, y + 0.15 * t, z, 0.48 * t, 0.3 * t, 0.36 * t, { m: M.tissu });
  a.bloc("#d9c48c", x, y + 0.302 * t, z, 0.07 * t, 0.006, 0.362 * t);
  a.bloc("#d9c48c", x, y + 0.27 * t, z + 0.181 * t, 0.07 * t, 0.06 * t, 0.004);
  a.bloc(bande, x, y + 0.13 * t, z + 0.182 * t, 0.4 * t, 0.13 * t, 0.005, { m: M.tissu });
  for (let i = 0; i < 5; i++) a.bloc("#f0e6cd", x + (-0.13 + i * 0.065) * t, y + 0.13 * t, z + 0.185 * t, 0.036 * t, (0.05 + (i % 2) * 0.012) * t, 0.004);
}

const BOUTEILLE: [number, number][] = [[0, 0], [0.5, 0], [0.5, 0.55], [0.42, 0.68], [0.18, 0.8], [0.18, 0.97], [0, 0.97]];
const BOITE: [number, number][] = [[0, 0], [0.46, 0], [0.5, 0.04], [0.5, 0.94], [0.46, 0.99], [0, 0.98]];

/** Planches chargées de marchandises ; `genre` choisit les formes. */
export function rayonnage(a: Atelier, r: Hasard, x: number, z: number, largeur: number, niveaux: number[], genre: string, lueur = 0.34, proche = false) {
  // Loin de la caméra, des formes plus simples suffisent.
  const seg = proche ? 12 : 7;
  for (const y of niveaux) {
    a.bloc("#6b4426", x, y, z, largeur, 0.06, 0.34, { lueur: 0.02, m: M.bois });
    let cx = x - largeur / 2 + 0.12;
    while (cx < x + largeur / 2 - 0.1) {
      const c = choisir(r, VIFS);
      if (genre === "tissu") {
        a.ajouter(cylindre(8), c, cx, y + 0.13, z, 0.2, 0.34, 0.2, { rx: Math.PI / 2, lueur });
        cx += 0.22;
      } else if (genre === "pharma") {
        const h = 0.14 + r() * 0.2;
        a.bloc(r() > 0.65 ? "#2f9d6a" : "#eef3f4", cx, y + 0.03 + h / 2, z, 0.14, h, 0.18, { lueur: lueur * 0.8 });
        cx += 0.18;
      } else if (genre === "telephone") {
        a.bloc("#141922", cx, y + 0.17, z, 0.14, 0.26, 0.04);
        a.bloc(choisir(r, ["#8fd0ff", "#b9e6c9", "#ffd9a0"]), cx, y + 0.17, z + 0.022, 0.11, 0.21, 0.004, { lueur: 0.6 });
        cx += 0.24;
      } else if (genre === "fer") {
        a.ajouter(cylindre(8), choisir(r, ["#9aa4ad", "#c8432f", "#2c6fb7", "#3b3f46"]), cx, y + 0.14, z, 0.18 + r() * 0.08, 0.2 + r() * 0.16, 0.2, { lueur: lueur * 0.6 });
        cx += 0.28;
      } else {
        const sorte = r();
        // On range par familles : deux à quatre fois le même produit.
        const n = 2 + Math.floor(r() * 3);
        const h = 0.17 + r() * 0.17;
        const c2 = choisir(r, ["#efe3c4", "#f5c542", "#1c2f52", "#b8321f"]);
        const profil = sorte < 0.32 ? tour("bout", BOUTEILLE, seg) : tour("boite", BOITE, seg);
        for (let i = 0; i < n && cx < x + largeur / 2 - 0.1; i++) {
          const zz = z + (r() - 0.5) * 0.04;
          if (sorte < 0.32) {
            a.ajouter(profil, c, cx, y + 0.03, zz, 0.095, h + 0.08, 0.095, { lueur, m: M.peau });
            a.ajouter(cylindre(seg), c2, cx, y + 0.03 + h * 0.36, zz, 0.098, h * 0.34, 0.098, { lueur });
            if (proche) a.ajouter(cylindre(8), "#26211d", cx, y + 0.05 + h * 1.05 + 0.06, zz, 0.04, 0.025, 0.04);
            cx += 0.115;
          } else if (sorte < 0.62) {
            a.ajouter(profil, "#b9bec2", cx, y + 0.03, zz, 0.115, h * 0.72, 0.115, { lueur, m: M.metal });
            a.ajouter(cylindre(proche ? 14 : 7), c, cx, y + 0.03 + h * 0.36, zz, 0.118, h * 0.56, 0.118, { lueur });
            if (proche) a.ajouter(cylindre(14), c2, cx, y + 0.03 + h * 0.36, zz, 0.12, h * 0.17, 0.12, { lueur });
            cx += 0.135;
          } else {
            const l = 0.13 + (h % 0.05);
            a.bloc(c, cx + 0.03, y + 0.03 + h / 2, zz, l, h, 0.2, { lueur, m: M.tissu, ry: (r() - 0.5) * 0.1 });
            a.bloc(c2, cx + 0.03, y + 0.03 + h * 0.62, zz + 0.103, l * 0.78, h * 0.26, 0.004, { lueur });
            a.ajouter(sphere(8, 6), c2, cx + 0.03, y + 0.03 + h * 0.27, zz + 0.103, l * 0.4, l * 0.4, 0.006, { lueur });
            cx += l + 0.012;
          }
        }
        cx += 0.03;
      }
    }
  }
}

export interface Tenue {
  haut: string;
  bas: string;
  peau: string;
  femme?: boolean;
  bassine?: boolean;
  /** Pagne imprimé, sinon tissu uni. */
  motif?: boolean;
  foulard?: string;
  geste?: "repos" | "telephone" | "comptoir" | "vente";
  /** Yeux, bouche, boucles : pour les personnes vues de près. */
  visage?: boolean;
}

const JUPE: [number, number][] = [[0.0, 0], [0.2, 0.0], [0.205, 0.1], [0.2, 0.45], [0.215, 0.72], [0.185, 0.92], [0.0, 0.93]];
const BUSTE_F: [number, number][] = [[0.16, 0], [0.155, 0.08], [0.18, 0.24], [0.185, 0.34], [0.165, 0.44], [0.08, 0.52], [0.0, 0.53]];
const BUSTE_H: [number, number][] = [[0.165, 0], [0.17, 0.1], [0.195, 0.3], [0.205, 0.4], [0.17, 0.5], [0.07, 0.56], [0.0, 0.57]];
const TETE: [number, number][] = [[0.0, 0], [0.055, 0.005], [0.088, 0.04], [0.108, 0.1], [0.118, 0.17], [0.112, 0.235], [0.08, 0.285], [0.0, 0.305]];

/** Une personne debout, regard vers +z local avant rotation. Taille réelle, environ 1,72 m. */
export function personne(a: Atelier, x: number, y: number, z: number, angle: number, t: Tenue) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const pt = (lx: number, ly: number, lz: number) => new THREE.Vector3(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
  const m = (g: THREE.BufferGeometry, coul: string, lx: number, ly: number, lz: number, l: number, h: number, p: number, mat: Matiere = M.tissu, lueur = 0, rz = 0) => {
    const v = pt(lx, ly, lz);
    a.ajouter(g, coul, v.x, v.y, v.z, l, h, p, { ry: angle, rz, lueur, m: mat });
  };
  const membre = (coul: string, de: [number, number, number], vers: [number, number, number], r1: number, mat: Matiere) => {
    const p0 = pt(...de), p1 = pt(...vers);
    const d = p1.clone().sub(p0), l = d.length();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const mi = p0.lerp(p1, 0.5);
    a.ajouter(cylindre(9, 0.82), coul, mi.x, mi.y, mi.z, r1 * 2, l, r1 * 2, { rx: e.x, ry: e.y, rz: e.z, m: mat });
  };
  const lisse = t.visage ? 22 : 11;
  if (t.femme) {
    m(tour("jupe", JUPE, lisse), t.bas, 0, 0.06, 0, 1, 1, 0.84, t.motif ? M.pagne : M.tissu);
    for (const k of [-0.08, 0.08]) m(sphere(8, 6), t.peau, k, 0.03, 0.05, 0.09, 0.07, 0.2, M.peau);
  } else {
    for (const k of [-1, 1]) {
      membre(t.bas, [k * 0.1, 0.92, 0], [k * 0.105, 0.06, 0], 0.088, M.tissu);
      m(sphere(8, 6), "#1b1613", k * 0.105, 0.045, 0.05, 0.1, 0.09, 0.25, M.divers);
    }
  }
  m(tour(t.femme ? "busteF" : "busteH", t.femme ? BUSTE_F : BUSTE_H, lisse), t.haut, 0, 0.94, 0, 1.06, 1, 0.68, t.motif ? M.pagne : M.tissu);
  // épaules et bras
  const ep = t.femme ? 0.185 : 0.215;
  for (const k of [-1, 1]) {
    m(sphere(14, 10), t.haut, k * ep, 1.345, 0, 0.135, 0.17, 0.135, t.motif ? M.pagne : M.tissu);
    let coude: [number, number, number] = [k * (ep + 0.055), 1.1, -0.01];
    let main: [number, number, number] = [k * (ep + 0.05), 0.86, 0.06];
    if (t.geste === "telephone") {
      coude = [k * (ep + 0.05), 1.1, 0.03];
      main = [k * 0.05, 1.2, 0.3];
    } else if (t.geste === "vente" && k === 1) {
      // le téléphone de la vente, tenu devant elle
      coude = [ep + 0.085, 1.12, 0.07];
      main = [0.15, 1.17, 0.29];
      m(boite(), "#10141c", 0.125, 1.225, 0.315, 0.085, 0.17, 0.014, M.metal, 0, 0.12);
    } else if (t.geste === "comptoir" || t.geste === "vente") {
      coude = [k * (ep + 0.07), 1.12, 0.05];
      main = [k * 0.2, 0.985, 0.34];
    }
    membre(t.haut, [k * ep, 1.36, 0], [k * (ep + 0.03), 1.22, 0], 0.062, M.tissu);
    membre(t.peau, [k * (ep + 0.02), 1.26, 0], coude, 0.042, M.peau);
    membre(t.peau, coude, main, 0.036, M.peau);
    if (t.visage && (t.geste === "comptoir" || (t.geste === "vente" && k < 0))) {
      // mains posées à plat, doigts vers le client
      m(sphere(14, 10), t.peau, main[0], main[1] - 0.012, main[2] + 0.03, 0.082, 0.045, 0.1, M.peau);
      for (let i = 0; i < 4; i++) membre(t.peau, [main[0] - 0.03 + i * 0.02, main[1] - 0.012, main[2] + 0.06], [main[0] - 0.034 + i * 0.0225 - k * 0.006, main[1] - 0.026, main[2] + 0.135 - Math.abs(i - 1.5) * 0.008], 0.0105, M.peau);
      membre(t.peau, [main[0] - k * 0.03, main[1] - 0.01, main[2] + 0.03], [main[0] - k * 0.062, main[1] - 0.022, main[2] + 0.08], 0.0115, M.peau);
    } else m(sphere(9, 7), t.peau, ...main, 0.075, 0.085, 0.09, M.peau);
  }
  // cou, tête
  m(cylindre(10, 0.95), t.peau, 0, 1.5, -0.005, 0.105, 0.14, 0.105, M.peau);
  m(tour("tete", TETE, lisse), t.peau, 0, 1.54, 0.01, 0.96, 1, 1.04, M.peau);
  m(coussin(0.8, 1, 1, 12, 8), t.peau, 0, 1.672, 0.13, 0.034, 0.075, 0.04, M.peau);
  m(sphere(10, 8), t.peau, 0, 1.648, 0.135, 0.05, 0.03, 0.036, M.peau);
  for (const k of [-1, 1]) m(sphere(8, 6), t.peau, k * 0.115, 1.68, 0, 0.03, 0.065, 0.045, M.peau);
  if (t.visage) {
    for (const k of [-1, 1]) {
      m(sphere(14, 10), "#f4ede3", k * 0.046, 1.7, 0.1145, 0.046, 0.032, 0.03, M.peau);
      m(sphere(12, 8), "#1a0e08", k * 0.045 + (t.geste === "vente" ? 0.006 : 0), 1.699, 0.127, 0.024, 0.027, 0.014, M.peau);
      m(sphere(6, 5), "#ffffff", k * 0.045 + 0.005, 1.706, 0.134, 0.006, 0.006, 0.004, M.peau, 0.4);
      m(sphere(14, 8), t.peau, k * 0.046, 1.7185, 0.114, 0.054, 0.013, 0.034, M.peau, 0, -k * 0.1);
      m(sphere(12, 6), "#180d08", k * 0.05, 1.748, 0.1105, 0.058, 0.009, 0.022, M.peau, 0, k * -0.04);
      if (t.femme) m(sphere(10, 8), "#e0a22e", k * 0.122, 1.628, 0.005, 0.024, 0.036, 0.024, M.metal, 0.12);
    }
    // sourire : lèvres en arc, un trait de dents
    m(sphere(12, 6), "#f6efe4", 0, 1.6085, 0.1185, 0.05, 0.012, 0.018, M.peau);
    for (let i = -5; i <= 5; i++) {
      const q = i / 5;
      m(sphere(8, 6), "#8a3a32", q * 0.034, 1.614 + q * q * 0.006, 0.1215 - q * q * 0.013, 0.013, 0.0085, 0.013, M.peau);
      m(sphere(8, 6), "#a04c42", q * 0.033, 1.5975 + q * q * 0.02, 0.1215 - q * q * 0.014, 0.014, 0.0115, 0.014, M.peau);
    }
    for (let i = 0; i < 13; i++) m(sphere(8, 6), i % 2 ? "#e0a22e" : "#1f5fa8", Math.sin((i - 6) * 0.24) * 0.115, 1.435 - Math.cos((i - 6) * 0.24) * 0.055, 0.075 + Math.cos((i - 6) * 0.24) * 0.028, 0.02, 0.02, 0.02, M.metal, 0.05);
  }
  if (t.femme) {
    const f = t.foulard ?? "#e8a12c";
    const mf = t.visage ? M.pagne : M.tissu;
    m(sphere(20, 14), f, 0, 1.8, -0.02, 0.275, 0.17, 0.28, mf);
    m(sphere(20, 10), f, 0, 1.768, -0.02, 0.268, 0.085, 0.276, mf);
    m(coussin(0.7, 0.9, 0.9, 12, 10), f, 0.055, 1.89, 0.03, 0.15, 0.09, 0.08, mf, 0, 0.5);
    m(coussin(0.7, 0.9, 0.9, 12, 10), f, -0.055, 1.885, 0.035, 0.14, 0.08, 0.08, mf, 0, -0.55);
  } else m(sphere(14, 10), "#15100d", 0, 1.775, -0.012, 0.245, 0.17, 0.255, M.peau);
  if (t.bassine) {
    m(cylindre(16, 1.5), "#9fb4c6", 0, 1.98, 0, 0.42, 0.18, 0.42, M.metal);
    for (let i = 0; i < 5; i++) m(sphere(8, 6), i % 2 ? "#e8a12c" : "#c8432f", Math.cos(i * 1.26) * 0.17, 2.11, Math.sin(i * 1.26) * 0.17, 0.2, 0.18, 0.2, M.divers);
    m(sphere(8, 6), "#7fa03a", 0, 2.15, 0, 0.22, 0.2, 0.22, M.divers);
  }
}

export function parasol(a: Atelier, x: number, z: number, c1: string, c2: string) {
  a.ajouter(cylindre(6), "#cfd3d6", x, 1.15, z, 0.07, 2.3, 0.07);
  const n = 10;
  for (let i = 0; i < n; i++) a.ajouter(pan(n), i % 2 ? c1 : c2, x, 2.36, z, 2.5, 0.55, 2.5, { ry: (i / n) * Math.PI * 2, lueur: 0.05, m: M.tissu });
  a.ajouter(sphere(8, 6), c1, x, 2.66, z, 0.12, 0.12, 0.12);
}

let cube: THREE.BufferGeometry | undefined;
const boite = () => (cube ??= new THREE.BoxGeometry(1, 1, 1));

const pans = new Map<number, THREE.BufferGeometry>();
function pan(n: number) {
  let g = pans.get(n);
  if (!g) {
    g = new THREE.ConeGeometry(0.5, 1, 2, 1, true, 0, (Math.PI * 2) / n);
    pans.set(n, g);
  }
  return g;
}

export function etal(a: Atelier, r: Hasard, x: number, z: number) {
  a.bloc("#7a5130", x, 0.72, z, 1.3, 0.07, 0.8, { m: M.bois });
  for (const dx of [-0.58, 0.58]) for (const dz of [-0.32, 0.32]) a.bloc("#5a3a22", x + dx, 0.36, z + dz, 0.07, 0.72, 0.07, { m: M.bois });
  const fruits = [["#e8741f", 0.14], ["#c8321f", 0.11], ["#8fae2f", 0.16], ["#e3c02a", 0.13]] as const;
  for (let t = 0; t < 3; t++) {
    const [c, d] = choisir(r, fruits);
    const cx = x - 0.42 + t * 0.42;
    a.ajouter(cylindre(10, 1.2), "#9aa4ad", cx, 0.8, z, 0.34, 0.08, 0.34);
    for (let i = 0; i < 7; i++) a.ajouter(sphere(7, 5), c, cx + (i < 6 ? Math.cos(i) * 0.11 : 0), 0.88 + (i === 6 ? 0.09 : 0), z + (i < 6 ? Math.sin(i) * 0.11 : 0), d, d, d, { lueur: 0.06 });
  }
}

/** Voiture ou minibus jaune, avant vers +z local du repère. */
export function vehicule(a: Atelier, minibus: boolean) {
  const jaune = "#f2b415";
  const L = minibus ? 4.6 : 3.7;
  const l = minibus ? 1.85 : 1.6;
  const caisse = (y: number, h: number, lg: number, c: string, dz = 0, lx = l, lueur = 0) => a.bloc(c, 0, y, dz, lx, h, lg, { lueur, m: M.metal });
  caisse(0.66, 0.52, L, jaune);
  caisse(0.42, 0.12, L + 0.08, "#22252b");
  if (minibus) {
    caisse(1.22, 0.6, L - 0.25, "#1b2a44", -0.05, l - 0.04, 0.12);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) a.bloc(jaune, s * (l / 2 - 0.02), 1.22, -L / 2 + 0.3 + i * 0.98, 0.06, 0.62, 0.11);
    caisse(1.66, 0.3, L - 0.2, jaune, -0.05);
    caisse(1.85, 0.1, L - 0.7, "#e8e2cf", -0.2);
    a.bloc("#2c6fb7", 0, 0.82, 0, l + 0.02, 0.16, L - 0.3);
    for (let i = 0; i < 4; i++) a.bloc(VIFS[i], -0.4 + i * 0.27, 2.05, -0.8 + (i % 2) * 0.9, 0.5, 0.28, 0.6);
  } else {
    caisse(1.13, 0.44, 1.9, "#1b2a44", -0.25, l - 0.14, 0.12);
    for (const s of [-1, 1]) for (const dz of [-1.18, -0.28, 0.68]) a.bloc(jaune, s * (l / 2 - 0.09), 1.13, dz, 0.07, 0.46, 0.09);
    caisse(1.41, 0.13, 1.75, jaune, -0.28, l - 0.12);
    a.bloc("#f6f1de", 0, 1.54, -0.3, 0.42, 0.14, 0.2, { lueur: 0.9 });
  }
  for (const s of [-1, 1]) {
    for (const dz of [L / 2 - 0.65, -L / 2 + 0.65]) {
      a.ajouter(cylindre(14), "#15161a", s * (l / 2 - 0.05), 0.34, dz, 0.68, 0.24, 0.68, { rz: Math.PI / 2 });
      a.ajouter(cylindre(10), "#b9bec4", s * (l / 2 + 0.075), 0.34, dz, 0.32, 0.02, 0.32, { rz: Math.PI / 2 });
    }
    a.bloc("#fff2c4", s * (l / 2 - 0.28), 0.7, L / 2 + 0.01, 0.26, 0.16, 0.03, { lueur: 1.3 });
    a.bloc("#e0362a", s * (l / 2 - 0.24), 0.7, -L / 2 - 0.01, 0.2, 0.14, 0.03, { lueur: 1.1 });
  }
}

export function moto(a: Atelier, couleur: string) {
  for (const dz of [-0.55, 0.55]) a.ajouter(cylindre(14), "#15161a", 0, 0.3, dz, 0.6, 0.1, 0.6, { rz: Math.PI / 2 });
  a.bloc(couleur, 0, 0.55, 0, 0.22, 0.26, 0.8);
  a.bloc("#17181c", 0, 0.72, -0.2, 0.24, 0.1, 0.62);
  a.ajouter(cylindre(6), "#b9bec4", 0, 0.68, 0.5, 0.06, 0.72, 0.06, { rx: -0.35 });
  a.ajouter(cylindre(6), "#22252b", 0, 1.02, 0.36, 0.05, 0.6, 0.05, { rz: Math.PI / 2 });
  a.ajouter(sphere(8, 6), "#fff2c4", 0, 0.9, 0.5, 0.16, 0.16, 0.14, { lueur: 1 });
}

export function manguier(a: Atelier, r: Hasard, x: number, z: number, taille = 1) {
  a.ajouter(cylindre(8, 0.6), "#5a3d28", x, 1.5 * taille, z, 0.46 * taille, 3 * taille, 0.46 * taille, { m: M.bois });
  for (let i = 0; i < 3; i++) a.ajouter(cylindre(6, 0.5), "#5a3d28", x + Math.cos(i * 2.1) * 0.5 * taille, 3.2 * taille, z + Math.sin(i * 2.1) * 0.5 * taille, 0.18, 1.6 * taille, 0.18, { rz: -Math.cos(i * 2.1) * 0.6, rx: Math.sin(i * 2.1) * 0.6 });
  const verts = ["#2f5a2c", "#3f6d31", "#27492a", "#587a33"];
  for (let i = 0; i < 90; i++) {
    const ang = r() * 7, d = Math.sqrt(r()) * 2 * taille;
    const y = (3.5 + r() * 2) * taille - d * 0.28;
    const t = (0.42 + r() * 0.62) * taille;
    const couleur = y > 4.3 * taille ? choisir(r, ["#7c9440", "#66823a"]) : choisir(r, verts);
    a.ajouter(feuillage(), couleur, x + Math.cos(ang) * d, y, z + Math.sin(ang) * d, t, t * 0.62, t, { ry: r() * 3, rx: r() - 0.5, m: M.divers });
  }
  for (let i = 0; i < 12; i++) a.ajouter(sphere(6, 5), "#e8a12c", x + (r() - 0.5) * 3 * taille, (3 + r()) * taille, z + (r() - 0.5) * 3 * taille, 0.13, 0.19, 0.13, { lueur: 0.08 });
}
