/* Atelier : accumule des formes peintes (couleur, matière, lumière reçue par sommet) et les fond en un seul maillage. */
import * as THREE from "three";

export interface Lampe {
  x: number; y: number; z: number;
  portee: number; force: number;
  couleur: THREE.Color;
}

/** Matières reconnues par `matierePeinte` (matieres.ts). */
export const M = { divers: 0, mur: 1, tole: 2, bois: 3, tissu: 4, metal: 5, peau: 6, pagne: 7 } as const;
export type Matiere = (typeof M)[keyof typeof M];

export interface Reglage {
  lueur?: number;
  rx?: number; ry?: number; rz?: number;
  /** Assombrit et salit le pied. */
  sol?: boolean;
  m?: Matiere;
}

interface Piece {
  geo: THREE.BufferGeometry;
  mat: THREE.Matrix4;
  couleur: THREE.Color;
  lueur: number;
  sol: boolean;
  m: Matiere;
}

const cache = new Map<string, THREE.BufferGeometry>();
export function memo(cle: string, fabrique: () => THREE.BufferGeometry) {
  let g = cache.get(cle);
  if (!g) {
    // Sommets partagés : la carte graphique en calcule quatre à six fois moins.
    g = fabrique();
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    cache.set(cle, g);
  }
  return g;
}
export function viderCache() {
  cache.forEach((g) => g.dispose());
  cache.clear();
}

/** Boîte découpée selon sa taille réelle : la lumière des lampes s'y dépose sans grandes facettes. */
const boite = (l: number, h: number, p: number) => {
  const n = (v: number) => (v < 1.1 ? 1 : Math.min(12, Math.ceil(v / 0.55)));
  const [a, b, c] = [n(l), n(h), n(p)];
  return memo(`boite${a}-${b}-${c}`, () => new THREE.BoxGeometry(1, 1, 1, a, b, c));
};
export const cylindre = (seg = 10, haut = 1) =>
  memo(`cyl${seg}-${haut}`, () => new THREE.CylinderGeometry(0.5 * haut, 0.5, 1, seg));
export const sphere = (a = 8, b = 6) => memo(`sph${a}-${b}`, () => new THREE.SphereGeometry(0.5, a, b));
export const feuillage = () =>
  memo("feuille", () => {
    const g = new THREE.IcosahedronGeometry(0.5, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.82 + 0.3 * Math.abs(Math.sin(p.getX(i) * 13.1 + p.getY(i) * 7.7 + p.getZ(i) * 9.3));
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  });
/** Coussin : sphère gonflée vers la boîte. `e` proche de 0 : arêtes à peine adoucies ; proche de 1 : sphère. */
export const coussin = (ex: number, ey = ex, ez = ex, a = 16, b = 12) =>
  memo(`couss${ex}-${ey}-${ez}-${a}`, () => {
    const g = new THREE.SphereGeometry(0.5, a, b);
    const p = g.attributes.position;
    const k = (v: number, x: number) => Math.sign(v) * 0.5 * Math.pow(Math.min(1, Math.abs(v) * 2), x);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, k(p.getX(i), ex), k(p.getY(i), ey), k(p.getZ(i), ez));
    g.computeVertexNormals();
    return g;
  });
/** Solide de révolution, profil [rayon, hauteur]. */
export const tour = (cle: string, profil: [number, number][], seg = 16) =>
  memo(`tour${cle}-${seg}`, () => new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), seg));

/** Tôle ondulée de 1 × 1 à plat, ondulations le long de la pente. */
export const tole = (ondes: number) =>
  memo(`tole${ondes}`, () => {
    const g = new THREE.PlaneGeometry(1, 1, ondes * 4, 3);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin((p.getX(i) + 0.5) * ondes * Math.PI * 2) * 0.03);
    g.computeVertexNormals();
    return g;
  });

const e = new THREE.Euler();
const q = new THREE.Quaternion();
const s = new THREE.Vector3();
const t = new THREE.Vector3();

export class Atelier {
  private pieces: Piece[] = [];
  private repere = new THREE.Matrix4();

  /** Change le repère local (une boutique, un étal). */
  poser(x = 0, y = 0, z = 0, angle = 0) {
    this.repere.compose(t.set(x, y, z), q.setFromEuler(e.set(0, angle, 0)), s.set(1, 1, 1));
  }

  matrice(x: number, y: number, z: number, l: number, h: number, p: number, rx = 0, ry = 0, rz = 0) {
    return new THREE.Matrix4().compose(t.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(l, h, p)).premultiply(this.repere);
  }

  ajouter(geo: THREE.BufferGeometry, couleur: THREE.ColorRepresentation, x: number, y: number, z: number, l: number, h: number, p: number, o: Reglage = {}) {
    this.pieces.push({
      geo,
      mat: this.matrice(x, y, z, l, h, p, o.rx, o.ry, o.rz),
      couleur: new THREE.Color(couleur),
      lueur: o.lueur ?? 0,
      sol: o.sol ?? false,
      m: o.m ?? M.divers,
    });
  }

  bloc(c: THREE.ColorRepresentation, x: number, y: number, z: number, l: number, h: number, p: number, o: Reglage = {}) {
    this.ajouter(boite(l, h, p), c, x, y, z, l, h, p, o);
  }

  /** Fond toutes les pièces, avec la lumière reçue des lampes (calculée une fois). */
  fondre(lampes: Lampe[]) {
    const g = this.assembler(this.pieces, lampes);
    this.pieces = [];
    return g;
  }

  /** Comme `fondre`, mais en tranches de rue de `pas` mètres : ce qui est hors champ n'est pas dessiné. */
  fondreParTranches(lampes: Lampe[], pas: number) {
    const tranches = new Map<number, Piece[]>();
    for (const p of this.pieces) {
      const k = Math.floor(p.mat.elements[14] / pas);
      const t = tranches.get(k);
      if (t) t.push(p);
      else tranches.set(k, [p]);
    }
    this.pieces = [];
    return [...tranches.values()].map((t) => this.assembler(t, lampes));
  }

  private assembler(pieces: Piece[], lampes: Lampe[]) {
    let total = 0, faces = 0;
    for (const p of pieces) {
      total += p.geo.attributes.position.count;
      faces += p.geo.index!.count;
    }
    const index = new Uint32Array(faces);
    let j = 0;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const info = new Float32Array(total * 2);
    const recu = new Float32Array(total * 3);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    const centre = new THREE.Vector3();
    const nm = new THREE.Matrix3();
    let i = 0;
    for (const piece of pieces) {
      const ix = piece.geo.index!;
      for (let k = 0; k < ix.count; k++) index[j++] = ix.getX(k) + i;
      const gp = piece.geo.attributes.position;
      const gn = piece.geo.attributes.normal;
      nm.getNormalMatrix(piece.mat);
      centre.setFromMatrixPosition(piece.mat);
      const rayon = piece.mat.getMaxScaleOnAxis();
      const proches = lampes.filter((l) => Math.hypot(l.x - centre.x, l.z - centre.z) < l.portee + rayon);
      for (let k = 0; k < gp.count; k++, i++) {
        v.fromBufferAttribute(gp, k).applyMatrix4(piece.mat);
        n.fromBufferAttribute(gn, k).applyMatrix3(nm).normalize();
        pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        nor[i * 3] = n.x; nor[i * 3 + 1] = n.y; nor[i * 3 + 2] = n.z;
        const o = piece.sol ? 0.6 + 0.4 * THREE.MathUtils.smoothstep(v.y, 0, 1.1) : 1;
        col[i * 3] = piece.couleur.r * o; col[i * 3 + 1] = piece.couleur.g * o; col[i * 3 + 2] = piece.couleur.b * o;
        info[i * 2] = piece.lueur;
        info[i * 2 + 1] = piece.m;
        recevoir(proches, v, n, recu, i);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aInfo", new THREE.BufferAttribute(info, 2));
    g.setAttribute("aRecu", new THREE.BufferAttribute(recu, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere();
    return g;
  }
}

export function recevoir(lampes: Lampe[], v: THREE.Vector3, n: THREE.Vector3 | null, recu: Float32Array, i: number) {
  let r = 0, g = 0, b = 0;
  for (const l of lampes) {
    const dx = l.x - v.x, dy = l.y - v.y, dz = l.z - v.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= l.portee) continue;
    let f = (1 - d / l.portee) ** 2 * l.force;
    if (n) f *= 0.22 + 0.78 * Math.max(0, (n.x * dx + n.y * dy + n.z * dz) / (d || 1));
    r += l.couleur.r * f;
    g += l.couleur.g * f;
    b += l.couleur.b * f;
  }
  recu[i * 3] = r;
  recu[i * 3 + 1] = g;
  recu[i * 3 + 2] = b;
}
