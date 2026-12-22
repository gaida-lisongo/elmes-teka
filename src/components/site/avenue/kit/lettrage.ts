/* Le peintre d'enseignes : lettres posées une à une, ombre portée, dessins au pinceau, peinture usée. */
import * as THREE from "three";
import { alea } from "./matieres";

type Ctx = CanvasRenderingContext2D;
export type Dessin = "pagne" | "croix" | "telephone" | "marteau" | "ciseaux" | "bouteille" | "pain" | "riz" | "poisson" | "aucun";

export interface Enseigne {
  nom: string;
  detail: string;
  fond: string;
  encre: string;
  /** Couleur de l'ombre des lettres et du filet. */
  accent: string;
  dessin?: Dessin;
}

export function toile(l: number, h: number) {
  const c = document.createElement("canvas");
  c.width = l;
  c.height = h;
  return { c, x: c.getContext("2d")! };
}

export function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Une ligne de lettres peintes à la main, centrée sur (cx, cy). Renvoie la largeur occupée. */
export function ligne(x: Ctx, texte: string, cx: number, cy: number, taille: number, max: number, o: { police: string; encre: string; ombre?: string; graine?: number; jeu?: number }) {
  const r = alea(o.graine ?? 17);
  const jeu = o.jeu ?? 1;
  let t = taille;
  const police = (k: number) => `900 ${k}px ${o.police}`;
  x.font = police(t);
  const l = x.measureText(texte).width * 1.02;
  if (l > max) {
    t *= max / l;
    x.font = police(t);
  }
  x.textAlign = "left";
  x.textBaseline = "alphabetic";
  const lettres = [...texte];
  // Les approches de la police sont gardées : on mesure le début du mot jusqu'à chaque lettre.
  const debut = lettres.map((_, i) => x.measureText(lettres.slice(0, i).join("")).width * 1.02);
  const large = x.measureText(texte).width * 1.02;
  const tirage = lettres.map(() => ({ a: (r() - 0.5) * 0.035 * jeu, y: (r() - 0.5) * 0.035 * t * jeu, k: 1 + (r() - 0.5) * 0.05 * jeu }));
  const passer = (couleur: string, dx: number, dy: number) => {
    x.fillStyle = couleur;
    lettres.forEach((c, i) => {
      const g = tirage[i];
      x.save();
      x.translate(cx - large / 2 + debut[i] + dx, cy + t * 0.36 + g.y + dy);
      x.rotate(g.a);
      x.scale(1, g.k);
      x.fillText(c, 0, 0);
      x.restore();
    });
  };
  if (o.ombre) for (let k = 5; k > 0; k--) passer(o.ombre, (k / 5) * t * 0.075, (k / 5) * t * 0.075);
  passer(o.encre, 0, 0);
  return large;
}

/** Peinture passée au soleil : poils de pinceau, éclats, poussière en bas, rouille aux clous. */
export function user(x: Ctx, l: number, h: number, graine: number, force = 1) {
  const r = alea(graine);
  x.save();
  for (let i = 0; i < 90 * force; i++) {
    x.fillStyle = r() > 0.5 ? "rgba(255,244,220,.05)" : "rgba(50,24,8,.06)";
    x.fillRect(r() * l, r() * h, l * (0.05 + r() * 0.25), 1 + r() * 2.5);
  }
  for (let i = 0; i < 110 * force; i++) {
    const px = r() * l, py = r() * h, t = (0.004 + r() * r() * 0.03) * h * 2;
    x.fillStyle = r() > 0.45 ? "rgba(70,50,38,.55)" : "rgba(214,196,164,.5)";
    x.beginPath();
    for (let k = 0; k < 7; k++) x.lineTo(px + Math.cos(k) * t * (0.5 + r()), py + Math.sin(k) * t * (0.4 + r()));
    x.fill();
  }
  const bas = x.createLinearGradient(0, h * 0.6, 0, h);
  bas.addColorStop(0, "rgba(96,48,24,0)");
  bas.addColorStop(1, `rgba(96,48,24,${0.28 * force})`);
  x.fillStyle = bas;
  x.fillRect(0, 0, l, h);
  for (let i = 0; i < 9 * force; i++) {
    const px = r() * l, long = h * (0.2 + r() * 0.6);
    const g = x.createLinearGradient(0, 0, 0, long);
    g.addColorStop(0, "rgba(110,52,18,.4)");
    g.addColorStop(1, "rgba(110,52,18,0)");
    x.fillStyle = g;
    x.fillRect(px, 0, 2 + r() * h * 0.03, long);
  }
  x.restore();
}

/** Petits dessins de peintre, dans un carré de côté 1 centré. */
function dessiner(x: Ctx, d: Dessin, cx: number, cy: number, t: number, encre: string, accent: string) {
  x.save();
  x.translate(cx, cy);
  x.scale(t, t);
  x.lineWidth = 0.05;
  x.lineJoin = x.lineCap = "round";
  x.strokeStyle = "#1c130d";
  const forme = (c: string, p: () => void) => {
    x.beginPath();
    p();
    x.fillStyle = c;
    x.fill();
    x.stroke();
  };
  if (d === "bouteille" || d === "riz") {
    if (d === "riz") {
      forme("#efe3c4", () => { x.moveTo(-0.42, 0.45); x.quadraticCurveTo(-0.5, 0, -0.36, -0.3); x.quadraticCurveTo(-0.1, -0.42, 0.12, -0.3); x.quadraticCurveTo(0.26, 0, 0.18, 0.45); x.closePath(); });
      forme("#c8321f", () => x.rect(-0.38, -0.05, 0.54, 0.22));
    }
    const ox = d === "riz" ? 0.32 : 0;
    forme(d === "riz" ? "#e7a81f" : "#7a3d14", () => { x.moveTo(ox - 0.14, 0.45); x.lineTo(ox - 0.14, -0.08); x.quadraticCurveTo(ox - 0.05, -0.2, ox - 0.05, -0.45); x.lineTo(ox + 0.05, -0.45); x.quadraticCurveTo(ox + 0.05, -0.2, ox + 0.14, -0.08); x.lineTo(ox + 0.14, 0.45); x.closePath(); });
    forme("#fff2d0", () => x.rect(ox - 0.14, 0.05, 0.28, 0.2));
  } else if (d === "croix") {
    forme("#1f9d5c", () => { for (const [a, b] of [[-0.15, -0.42], [0.15, -0.42], [0.15, -0.15], [0.42, -0.15], [0.42, 0.15], [0.15, 0.15], [0.15, 0.42], [-0.15, 0.42], [-0.15, 0.15], [-0.42, 0.15], [-0.42, -0.15], [-0.15, -0.15]]) x.lineTo(a, b); x.closePath(); });
  } else if (d === "telephone") {
    x.rotate(0.16);
    forme("#17202c", () => x.roundRect(-0.24, -0.45, 0.48, 0.9, 0.07));
    forme("#9fdcff", () => x.rect(-0.18, -0.34, 0.36, 0.62));
    forme(accent, () => x.arc(0, -0.04, 0.1, 0, 7));
  } else if (d === "marteau") {
    x.rotate(-0.6);
    forme("#b06f35", () => x.rect(-0.05, -0.2, 0.1, 0.66));
    forme("#aab4bb", () => { x.moveTo(-0.32, -0.38); x.lineTo(0.2, -0.38); x.lineTo(0.36, -0.2); x.lineTo(-0.32, -0.16); x.closePath(); });
  } else if (d === "ciseaux") {
    x.lineWidth = 0.09;
    x.strokeStyle = encre;
    x.beginPath(); x.moveTo(-0.2, 0.2); x.lineTo(0.22, -0.42); x.moveTo(0.2, 0.2); x.lineTo(-0.22, -0.42); x.stroke();
    x.beginPath(); x.arc(-0.26, 0.31, 0.12, 0, 7); x.moveTo(0.38, 0.31); x.arc(0.26, 0.31, 0.12, 0, 7); x.stroke();
  } else if (d === "pain") {
    for (const k of [-0.16, 0.14]) forme("#d98f3a", () => x.ellipse(0, k, 0.45, 0.15, -0.25, 0, 7));
    x.beginPath(); for (const k of [-0.2, 0, 0.2]) { x.moveTo(k - 0.04, 0.02 - k * 0.25); x.lineTo(k + 0.05, 0.2 - k * 0.25); } x.stroke();
  } else if (d === "poisson") {
    forme("#a9d3de", () => { x.ellipse(-0.05, 0, 0.36, 0.2, 0, 0, 7); });
    forme("#a9d3de", () => { x.moveTo(0.26, 0); x.lineTo(0.48, -0.2); x.lineTo(0.48, 0.2); x.closePath(); });
    forme("#1c130d", () => x.arc(-0.24, -0.04, 0.02, 0, 7));
  } else if (d === "pagne") {
    forme("#e59a22", () => { x.moveTo(-0.22, -0.42); x.lineTo(0.22, -0.42); x.lineTo(0.16, -0.05); x.lineTo(0.34, 0.45); x.lineTo(-0.34, 0.45); x.lineTo(-0.16, -0.05); x.closePath(); });
    for (const [a, b] of [[-0.1, 0.25], [0.13, 0.25], [0, 0.02], [0, -0.26]]) forme("#1c6fa8", () => x.arc(a, b, 0.055, 0, 7));
  }
  x.restore();
}

/** Peint une enseigne dans le rectangle (0, 0, l, h) du contexte. */
export function peindreEnseigne(x: Ctx, l: number, h: number, e: Enseigne, police: string, graine: number) {
  x.save();
  x.beginPath();
  x.rect(0, 0, l, h);
  x.clip();
  x.fillStyle = e.fond;
  x.fillRect(0, 0, l, h);
  // aplat au rouleau, jamais régulier
  const r = alea(graine + 3);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = r() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.045)";
    x.fillRect(0, r() * h, l, h * (0.03 + r() * 0.12));
  }
  x.strokeStyle = e.accent;
  x.lineWidth = h * 0.035;
  x.strokeRect(h * 0.07, h * 0.07, l - h * 0.14, h - h * 0.14);
  const dessin = e.dessin && e.dessin !== "aucun" ? h * 0.62 : 0;
  if (dessin) {
    dessiner(x, e.dessin!, h * 0.62, h * 0.5, dessin, e.encre, e.accent);
    if (l / h > 5) dessiner(x, e.dessin!, l - h * 0.62, h * 0.5, dessin, e.encre, e.accent);
  }
  const bords = dessin ? (l / h > 5 ? h * 2.2 : 0) : h * 0.4;
  const centre = dessin && l / h <= 5 ? l / 2 + h * 0.4 : l / 2;
  ligne(x, e.nom.toUpperCase(), centre, h * 0.5, h * 0.62, l - bords - h * 0.3, { police, encre: e.encre, ombre: e.accent, graine });
  user(x, l, h, graine + 7);
  x.restore();
}

/** Calicot tendu en travers de la rue. */
export function peindreBanderole(l: number, h: number, lignes: { texte: string; taille: number; y: number; encre: string }[], police: string, fond: string, ombre: string) {
  const { c, x } = toile(l, h);
  x.fillStyle = fond;
  x.fillRect(0, 0, l, h);
  const r = alea(77);
  // plis du tissu
  for (let i = 0; i < 26; i++) {
    const px = r() * l, w = l * (0.01 + r() * 0.03);
    const g = x.createLinearGradient(px, 0, px + w, 0);
    g.addColorStop(0, "rgba(90,50,20,0)");
    g.addColorStop(0.5, `rgba(90,50,20,${0.03 + r() * 0.07})`);
    g.addColorStop(1, "rgba(90,50,20,0)");
    x.fillStyle = g;
    x.fillRect(px, 0, w, h);
  }
  lignes.forEach((li, i) => ligne(x, li.texte, l / 2, h * li.y, h * li.taille, l * 0.94, { police, encre: li.encre, ombre, graine: 40 + i, jeu: 0.8 }));
  // pluie et poussière : auréoles, jamais d'éclats sur du tissu
  for (let i = 0; i < 14; i++) {
    const px = r() * l, py = h * (0.7 + r() * 0.35), t = h * (0.05 + r() * 0.16);
    const g = x.createRadialGradient(px, py, t * 0.3, px, py, t);
    g.addColorStop(0, "rgba(130,84,44,.05)");
    g.addColorStop(0.85, "rgba(130,84,44,.13)");
    g.addColorStop(1, "rgba(130,84,44,0)");
    x.fillStyle = g;
    x.fillRect(px - t, py - t, t * 2, t * 2);
  }
  // ourlets
  x.fillStyle = "rgba(120,70,30,.28)";
  x.fillRect(0, 0, l, h * 0.012);
  x.fillRect(0, h * 0.988, l, h * 0.012);
  return c;
}

export function textureHalo() {
  const { c, x } = toile(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,255,255,.5)");
  g.addColorStop(0.42, "rgba(255,255,255,.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** Reflet allongé et haché, pour les appareils sans vrai miroir. */
export function textureReflet() {
  const { c, x } = toile(64, 256);
  const r = alea(11);
  for (let y = 0; y < 256; y += 2) {
    const v = y / 256;
    const force = Math.sin(Math.PI * Math.min(1, v * 1.15)) * (1 - v * 0.55);
    const large = 28 + r() * 30;
    const g = x.createLinearGradient(32 - large / 2, 0, 32 + large / 2, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, `rgba(255,255,255,${Math.max(0, force) * (0.62 + r() * 0.38)})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(32 - large / 2 + (r() - 0.5) * 8, y, large, 2 + r() * 0.6);
  }
  return texture(c);
}
