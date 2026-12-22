/* Moteur de l'avenue : caméra pilotée par le défilement, heure du jour, lumières, objets qui bougent. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Atelier, recevoir, tole, viderCache, type Lampe } from "./atelier";
import { Finition, matiereCiel, Miroir } from "./ciel";
import { ARTICLES, COMMERCES, composer, formerArticle, type Plan } from "./decor";
import { HAUTEUR_COMPTOIR, HEROS, local, SUIVIES, VOTRE, VOTRE_ENSEIGNE, type Suivie } from "./lieux";
import { ligne, peindreBanderole, peindreEnseigne, texture, textureHalo, textureReflet, toile, user } from "./lettrage";
import { alea, matierePeinte, matiereSol, textureBruit, type Uniformes } from "./matieres";
import { personne, type Tenue } from "./objets";

const adoucir = THREE.MathUtils.smoothstep;
type V3 = [number, number, number];

/**
 * Un cadrage : la caméra vise `c`, vue depuis la direction `d`, et recule jusqu'à ce que
 * `cadre` (largeur, hauteur en mètres) tienne à l'écran, quelle que soit la fenêtre.
 */
export interface Pose { c: V3; d: V3; cadre: [number, number] }
export interface Cle {
  /** Position dans le parcours. */
  u: number;
  large: Pose;
  haut: Pose;
  /** La caméra s'y pose (vitesse nulle). */
  arret?: boolean;
  /** 0 : fin d'après-midi, 0.5 : crépuscule, 1 : nuit. */
  heure: number;
  /** Lumières de la rue, 1 par défaut. */
  ville?: number;
  eteintes?: Suivie[];
  /** Boutiques éclairées même si `ville` est basse. */
  allumees?: Suivie[];
  /** Fondu au noir, 0 par défaut. */
  voile?: number;
  /** Rideau métallique de la boutique héros : 0 levé, 1 baissé. */
  rideau?: number;
  /** Tickets rassemblés : 0 en l'air, 1 en pile. */
  dossier?: number;
  /** false : pas de reflet au sol (intérieurs), pour économiser. */
  miroir?: boolean;
}

export interface LigneBanderole { texte: string; taille: number; y: number; encre: string }
export interface Banderole {
  p: V3; ry?: number; l: number; h: number;
  lignes: LigneBanderole[];
  fond: string; ombre: string;
  /** Points d'attache des cordes, à gauche et à droite. */
  attaches: [V3, V3];
}

/**
 * Surface HTML placée d'après l'écran : à l'arrêt `cle`, elle est à `x`, `y` (0 à 1) et à l'échelle 1.
 * Elle reste ensuite accrochée au monde, à `d` mètres devant la caméra.
 */
export interface PlaceEcran {
  cle: number;
  x: number;
  y: number;
  d: number;
  px: number;
  ax?: number;
  ay?: number;
  /** Agrandissement, 1 par défaut. */
  echelle?: number;
  /** Rotation propre, pour ne pas être parfaitement de face. */
  ry?: number;
  rz?: number;
}

/** Surface HTML posée à un endroit précis du monde (mur, rideau, fenêtre). */
export interface PlaceMonde {
  p: V3;
  ry?: number;
  rx?: number;
  /** Largeur en mètres, et la largeur CSS qui lui correspond. */
  l: number;
  px: number;
  /** Point d'accroche, de 0 à 1 (centre par défaut). */
  ax?: number;
  ay?: number;
  suit?: "rideau";
}
export type Place = PlaceMonde | PlaceEcran;

export interface Options {
  leger: boolean;
  police: string;
  cles: Cle[];
  banderoles: { large: Banderole; haut: Banderole }[];
  onPret?: () => void;
  onImage?: (m: Monde) => void;
}

const HEURES = [
  { t: 0, haut: "#3f6fae", horizon: "#ffb56a", brume: "#d79a6c", soleil: "#ffb066", iSoleil: 3.6, ciel: "#b9c6ea", terre: "#b9764c", iCiel: 2.1 },
  { t: 0.45, haut: "#2b4076", horizon: "#f77f36", brume: "#a85e4a", soleil: "#ff7a3c", iSoleil: 2.2, ciel: "#9a92cc", terre: "#8c4f38", iCiel: 1.5 },
  { t: 0.7, haut: "#131d42", horizon: "#8a4348", brume: "#46283a", soleil: "#a56a9a", iSoleil: 0.5, ciel: "#6f70b4", terre: "#5f3426", iCiel: 1.05 },
  { t: 1, haut: "#070c20", horizon: "#2a1c3a", brume: "#1a1226", soleil: "#6f7fc0", iSoleil: 0.35, ciel: "#4e558e", terre: "#4a2a1c", iCiel: 0.8 },
];
const FOV = { large: 42, haut: 56 };
const RIDEAU_H = 2.98, RIDEAU_Y = 3.14;

/** Crans de finesse, du plus léger au plus riche. La visite commence à DEPART. */
const CRANS = [
  { finesse: 0.6, bords: 2, ombres: false, poussiere: false },
  { finesse: 0.7, bords: 2, ombres: false, poussiere: false },
  { finesse: 0.7, bords: 2, ombres: true, poussiere: false },
  { finesse: 0.8, bords: 2, ombres: true, poussiere: true },
  { finesse: 1, bords: 4, ombres: true, poussiere: true },
];
const DEPART = 1;

export class Monde {
  camera = new THREE.PerspectiveCamera(FOV.large, 1, 0.06, 260);
  /** Fondu au noir demandé par la clé courante. */
  voile = 0;
  enHauteur = false;
  largeur = 1;
  hauteur = 1;
  rideau = 0;
  avance = 0;

  private g: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private u: Uniformes = { uNuit: { value: 0 }, uVille: { value: 1 }, uTemps: { value: 0 }, uBruit: { value: null } };
  private groupes = SUIVIES.map(() => ({ value: 1 }));
  private uGroupes = { value: new Array<number>(SUIVIES.length + 1).fill(1) };
  private hemi = new THREE.HemisphereLight();
  private soleil = new THREE.DirectionalLight();
  private dome!: THREE.ShaderMaterial;
  private halos!: THREE.ShaderMaterial;
  private finition: Finition | null = null;
  private miroir: Miroir | null = null;
  private passants: { mesh: THREE.InstancedMesh; gens: { x: number; z: number; v: number; phase: number; zMin: number; zMax: number }[] }[] = [];
  private ombres!: THREE.InstancedMesh;
  private articles: { mesh: THREE.Mesh; de: THREE.Vector3; vers: THREE.Vector3; k: number; vendu: boolean }[] = [];
  private repere!: THREE.Sprite;
  private volet!: THREE.Mesh;
  private tour = 0;
  private tickets!: THREE.InstancedMesh;
  private ticketsPoses: { de: THREE.Vector3; vers: THREE.Vector3; a: THREE.Euler; b: THREE.Euler; t: number }[] = [];
  private banderoles = new THREE.Group();
  private peindreAtlas = () => {};
  private votreToile = toile(1536, 307);
  private votreTexture!: THREE.CanvasTexture;
  private votreAllumee = 0;
  private votreCible = 0;
  private votreTemps = 9;
  private textures: THREE.Texture[] = [];
  private cible = 0;
  private heureVoulue: number | null = null;
  private heure = -1;
  private heureOmbre = -9;
  private pointeur = { x: 0, y: 0, vx: 0, vy: 0 };
  private vise = new THREE.Vector3();
  private dernier = 0;
  private enMarche = false;
  private pret = false;
  private temps = 0;
  private ratio = 1;
  private cran = 0;
  /** Dernier cran que la machine peut tenir : abaissé quand un cran a échoué deux fois. */
  private plafond = CRANS.length - 1;
  private mesure = { n: 0, ms: 0, bonnes: 0 };
  private echecs = CRANS.map(() => 0);
  private grains!: THREE.Points;
  private ombresPretes = false;
  private appels = 0;
  private triangles = 0;
  private cles: { p: THREE.Vector3; c: THREE.Vector3; vp: THREE.Vector3; vc: THREE.Vector3; cle: Cle }[] = [];

  constructor(canvas: HTMLCanvasElement, private o: Options) {
    this.g = new THREE.WebGLRenderer({ canvas, antialias: o.leger, powerPreference: "high-performance" });
    this.g.toneMapping = THREE.ACESFilmicToneMapping;
    this.g.toneMappingExposure = 1.12;
    this.g.info.autoReset = false;
    this.g.localClippingEnabled = true;
    if (!o.leger) {
      this.finition = new Finition();
      this.miroir = new Miroir();
      this.g.shadowMap.enabled = true;
      this.g.shadowMap.type = THREE.PCFShadowMap;
      this.g.shadowMap.autoUpdate = false;
      // Le programme des ombres est compilé d'emblée ; leur dessin attend que la machine suive.
      this.soleil.castShadow = true;
      this.soleil.shadow.intensity = 0;
      this.soleil.shadow.mapSize.set(2048, 2048);
      const c = this.soleil.shadow.camera;
      c.left = -34; c.right = 34; c.top = 30; c.bottom = -26; c.near = 1; c.far = 150;
      this.soleil.shadow.bias = -0.0008;
      this.soleil.shadow.normalBias = 0.06;
      this.soleil.shadow.radius = 3;
    }
    this.camera.layers.enable(1);
    // Le soleil se couche au bout de l'avenue : les ombres viennent vers nous.
    this.soleil.position.set(-30, 27, -72);
    this.soleil.target.position.set(0, 0, -8);
    this.scene.add(this.hemi, this.soleil, this.soleil.target, this.banderoles);
    this.scene.fog = new THREE.Fog("#000000", 22, 125);
    this.construire();
    this.regleCran(DEPART);
  }

  /* ── Construction ── */

  private construire() {
    const { leger } = this.o;
    const bruit = textureBruit();
    this.u.uBruit.value = bruit;
    this.textures.push(bruit);
    const rue = new Atelier();
    const plan = composer(rue, leger);
    const peinte = matierePeinte(this.u, this.u.uVille, leger);
    const poser = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = !leger;
      this.scene.add(m);
      return m;
    };
    for (const g of rue.fondreParTranches(plan.lampes, 14)) poser(g, peinte);
    plan.ateliers.forEach((a, i) => poser(a.fondre(plan.lampesDe[i]), matierePeinte(this.u, this.groupes[i], leger)));
    this.sol(plan);
    this.enseignes(plan);
    this.fils(plan.fils);
    this.lueurs(plan);
    this.nappes(plan);
    this.cones(plan);
    if (leger) this.reflets(plan);
    this.poussiere();
    this.dome = matiereCiel(this.u);
    const ciel = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), this.dome);
    ciel.frustumCulled = false;
    ciel.renderOrder = -1;
    this.scene.add(ciel);
    this.pietons(peinte);
    this.marchandise(plan);
    this.fermeture();
    this.papiers();
    this.enseigneVotre();
  }

  private sol(plan: Plan) {
    const { leger } = this.o;
    const geo = new THREE.PlaneGeometry(30, 84, leger ? 44 : 100, leger ? 120 : 280);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -18);
    const pos = geo.attributes.position;
    const n = pos.count;
    const recu = new Float32Array(n * 3);
    const v = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) recevoir(plan.lampes, v.fromBufferAttribute(pos, i), haut, recu, i);
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    geo.setAttribute("aInfo", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    geo.setAttribute("aRecu", new THREE.BufferAttribute(recu, 3));
    const sol = new THREE.Mesh(geo, matiereSol(this.u, this.miroir?.texture ?? null, this.miroir?.matrice ?? { value: new THREE.Matrix4() }));
    sol.receiveShadow = !leger;
    sol.layers.set(1);
    const dessous = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshLambertMaterial({ color: "#3d2015" }));
    dessous.rotation.x = -Math.PI / 2;
    dessous.position.y = -0.06;
    dessous.layers.set(1);
    this.scene.add(sol, dessous);
  }

  private enseignes(plan: Plan) {
    const L = 1024, H = 192, col = 2, rang = Math.ceil(COMMERCES.length / col);
    const { c, x } = toile(L * col, H * rang);
    const map = texture(c);
    this.peindreAtlas = () => {
      COMMERCES.forEach((com, i) => {
        x.save();
        x.translate((i % col) * L, Math.floor(i / col) * H);
        peindreEnseigne(x, L, H, com.e, this.o.police, 100 + i * 13);
        x.restore();
      });
      map.needsUpdate = true;
    };
    this.peindreAtlas();
    this.textures.push(map);
    const geos = plan.panneaux.map(({ m, enseigne, groupe }) => {
      const g = new THREE.PlaneGeometry(1, 1);
      const uv = g.attributes.uv;
      const cx = enseigne % col, ry = Math.floor(enseigne / col);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i)) / col, 1 - (ry + 1 - uv.getY(i)) / rang);
      g.setAttribute("aGroupe", new THREE.BufferAttribute(new Float32Array(4).fill(groupe < 0 ? SUIVIES.length : groupe), 1));
      return g.applyMatrix4(m);
    });
    const fusion = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    const mat = new THREE.MeshLambertMaterial({ map });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uNuit: this.u.uNuit, uGroupes: this.uGroupes });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\nattribute float aGroupe; uniform float uGroupes[${SUIVIES.length + 1}]; varying float vG;`)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = uGroupes[int(aGroupe + 0.5)];");
      // Éclairée par une réglette posée en bas : plus vive au pied des lettres.
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uNuit; varying float vG;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.82, 0.58) * vG * (0.10 + 0.95 * uNuit);");
    };
    const mesh = new THREE.Mesh(fusion, mat);
    mesh.receiveShadow = !this.o.leger;
    this.scene.add(mesh);
  }

  private fils(points: number[]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    this.scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#0d0b10", transparent: true, opacity: 0.82 })));
  }

  private lueurs(plan: Plan) {
    const n = plan.halos.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), t = new Float32Array(n), gr = new Float32Array(n);
    const c = new THREE.Color();
    plan.halos.forEach((h, i) => {
      pos.set([h.x, h.y, h.z], i * 3);
      c.set(h.couleur).multiplyScalar(h.force);
      col.set([c.r, c.g, c.b], i * 3);
      t[i] = h.taille;
      gr[i] = h.groupe < 0 ? SUIVIES.length : h.groupe;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aCouleur", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aTaille", new THREE.BufferAttribute(t, 1));
    g.setAttribute("aGroupe", new THREE.BufferAttribute(gr, 1));
    const map = textureHalo();
    this.textures.push(map);
    this.halos = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, uNuit: this.u.uNuit, uTemps: this.u.uTemps, uEchelle: { value: 600 }, uGroupes: this.uGroupes },
      vertexShader: `attribute vec3 aCouleur; attribute float aTaille, aGroupe; uniform float uEchelle, uTemps, uGroupes[${SUIVIES.length + 1}]; varying vec3 vC;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
  float vie = 0.94 + 0.06*sin(uTemps*2.3 + position.x*7.0 + position.z*3.0);
  vC = aCouleur * vie * uGroupes[int(aGroupe + 0.5)] * (1.0 - smoothstep(35.0, 95.0, -mv.z)*0.7) * smoothstep(0.8, 3.5, -mv.z);
  gl_PointSize = aTaille * uEchelle / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float uNuit; varying vec3 vC;
void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vC * a * (0.12 + 0.75*uNuit), 1.0); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    const points = new THREE.Points(g, this.halos);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  /** Lumière chaude au sol devant les boutiques, et ombres de contact sous les objets. */
  private nappes(plan: Plan) {
    const map = textureHalo();
    this.textures.push(map);
    const fondre = (liste: { x: number; y: number; z: number; l: number; p: number; v: number; g: number }[]) => {
      const geos = liste.map((m) => {
        const g = new THREE.PlaneGeometry(m.l, m.p);
        g.rotateX(-Math.PI / 2);
        g.translate(m.x, m.y, m.z);
        g.setAttribute("aV", new THREE.BufferAttribute(new Float32Array([m.v, m.g, m.v, m.g, m.v, m.g, m.v, m.g]), 2));
        return g;
      });
      const f = mergeGeometries(geos);
      geos.forEach((g) => g.dispose());
      return f;
    };
    const vs = `attribute vec2 aV; uniform float uGroupes[${SUIVIES.length + 1}]; varying vec2 vUv; varying float vF, vD;
void main(){ vUv = uv; vF = aV.x * uGroupes[int(aV.y + 0.5)]; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = 1.0 - smoothstep(30.0, 90.0, -mv.z); gl_Position = projectionMatrix * mv; }`;
    const lumiere = new THREE.Mesh(
      fondre(plan.mares.map((m) => ({ x: m.x, y: 0.03, z: m.z, l: m.largeur, p: m.profondeur, v: m.force, g: m.groupe < 0 ? SUIVIES.length : m.groupe }))),
      new THREE.ShaderMaterial({
        uniforms: { uNuit: this.u.uNuit, uGroupes: this.uGroupes, uBruit: this.u.uBruit },
        vertexShader: vs,
        fragmentShader: `uniform sampler2D uBruit; uniform float uNuit; varying vec2 vUv; varying float vF, vD;
void main(){ vec2 p = vUv * 2.0 - 1.0; float d = length(p * vec2(1.0, 0.92)); float a = pow(max(0.0, 1.0 - d), 1.4) * (0.65 + 0.5 * texture2D(uBruit, vUv * 1.3).r);
 gl_FragColor = vec4(vec3(1.0, 0.44, 0.10) * a * vF * vD * (0.03 + 0.36 * uNuit), 1.0); }`,
        blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
      }),
    );
    lumiere.layers.set(1);
    const unite = { value: new Array<number>(SUIVIES.length + 1).fill(1) };
    const contact = new THREE.Mesh(
      fondre(plan.contacts.map((c) => ({ x: c.x, y: c.y, z: c.z, l: c.l, p: c.p, v: c.force, g: 0 }))),
      new THREE.ShaderMaterial({
        uniforms: { uGroupes: unite },
        vertexShader: vs,
        fragmentShader: `varying vec2 vUv; varying float vF, vD;
void main(){ vec2 p = abs(vUv * 2.0 - 1.0); float d = max(length(max(p - 0.45, 0.0)) / 0.55, 0.0); gl_FragColor = vec4(0.03, 0.015, 0.012, (1.0 - smoothstep(0.0, 1.0, d)) * vF * 0.8); }`,
        depthWrite: false, transparent: true,
      }),
    );
    contact.layers.set(1);
    contact.renderOrder = -0.5;
    this.scene.add(contact, lumiere);
  }

  /** Faisceaux visibles sous les lampes : la poussière du marché. */
  private cones(plan: Plan) {
    if (!plan.cones.length) return;
    const geos = plan.cones.map((c) => {
      const g = new THREE.CylinderGeometry(0.14, c.r, c.h, 28, 1, true);
      g.translate(c.x, c.y - c.h / 2, c.z);
      return g;
    });
    const f = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    const mat = new THREE.ShaderMaterial({
      uniforms: { uNuit: this.u.uNuit, uG: this.groupes[0] },
      vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uNuit, uG; varying vec2 vUv; varying vec3 vN, vV;
void main(){ float r = pow(abs(dot(normalize(vN), normalize(vV))) + 1e-4, 2.2); gl_FragColor = vec4(vec3(1.0, 0.62, 0.25) * r * pow(clamp(vUv.y, 0.0, 1.0), 1.8) * 0.05 * uG * (0.25 + uNuit), 1.0); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    });
    this.scene.add(new THREE.Mesh(f, mat));
  }

  private poussiere() {
    const r = alea(808);
    const n = this.o.leger ? 160 : 520;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const dedans = i % 4 === 0;
      const [x, , z] = dedans ? local(HEROS, (r() - 0.5) * 6.6, 0, -r() * 3.6) : [(r() - 0.5) * 13, 0, 18 - r() * 74];
      pos.set([x, 0.3 + r() * (dedans ? 2.4 : 4), z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTemps: this.u.uTemps, uEchelle: this.halos.uniforms.uEchelle, uNuit: this.u.uNuit, uVille: this.u.uVille },
      vertexShader: `uniform float uTemps, uEchelle; varying float vA;
void main(){ vec3 p = position; float k = position.x * 13.0 + position.z * 7.0; p += vec3(sin(uTemps*0.21 + k), sin(uTemps*0.17 + k*1.7)*0.7, cos(uTemps*0.13 + k)) * 0.35;
 vec4 mv = viewMatrix * vec4(p, 1.0); vA = (0.4 + 0.6*fract(k)) * smoothstep(0.4, 1.4, -mv.z) * (1.0 - smoothstep(9.0, 20.0, -mv.z)); gl_PointSize = max(1.0, 0.017 * uEchelle / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uNuit, uVille; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.66, 0.32) * vA * smoothstep(0.5, 0.0, d) * 0.55 * mix(0.7, 0.75 * uVille, uNuit), 1.0); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    const m = new THREE.Points(g, mat);
    m.frustumCulled = false;
    m.layers.set(1);
    m.visible = false;
    this.grains = m;
    this.scene.add(m);
  }

  private reflets(plan: Plan) {
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute("position", base.attributes.position);
    g.setAttribute("uv", base.attributes.uv);
    const n = plan.reflets.length;
    const a = new Float32Array(n * 4), col = new Float32Array(n * 3);
    const c = new THREE.Color();
    plan.reflets.forEach((r, i) => {
      a.set([r.x, r.z, r.largeur, r.longueur], i * 4);
      c.set(r.couleur).multiplyScalar(r.force);
      col.set([c.r, c.g, c.b], i * 3);
    });
    g.setAttribute("aPlace", new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute("aCouleur", new THREE.InstancedBufferAttribute(col, 3));
    g.instanceCount = n;
    const map = textureReflet();
    this.textures.push(map);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, uNuit: this.u.uNuit, uVille: this.u.uVille },
      vertexShader: `attribute vec4 aPlace; attribute vec3 aCouleur; varying vec2 vUv; varying vec3 vC;
void main(){ vec2 d = normalize(cameraPosition.xz - aPlace.xy); vec2 t = vec2(d.y, -d.x);
  vec2 p = aPlace.xy + t * position.x * aPlace.z + d * (position.y + 0.3) * aPlace.w;
  vUv = uv; vec4 mv = viewMatrix * vec4(p.x, 0.035, p.y, 1.0);
  vC = aCouleur * (1.0 - smoothstep(35.0, 90.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float uNuit, uVille; varying vec2 vUv; varying vec3 vC;
void main(){ float a = texture2D(map, vUv).a; gl_FragColor = vec4(vC * a * (0.06 + 0.7*uNuit) * uVille, 1.0); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private pietons(peinte: THREE.Material) {
    const tenues: Tenue[] = [
      { haut: "#e8a12c", bas: "#2c4f8f", motif: true, peau: "#5a3420", femme: true, bassine: true, foulard: "#c8432f" },
      { haut: "#e9e4d6", bas: "#22304a", peau: "#48291a" },
      { haut: "#c8432f", bas: "#1f6b58", motif: true, peau: "#6e4329", femme: true, foulard: "#1f6b58" },
      { haut: "#2f7dc4", bas: "#2b2b31", peau: "#5a3420" },
    ];
    const r = alea(555);
    const par = this.o.leger ? 3 : 6;
    tenues.forEach((t, v) => {
      const a = new Atelier();
      personne(a, 0, 0, 0, 0, this.o.leger ? { ...t, motif: false } : t);
      const mesh = new THREE.InstancedMesh(a.fondre([]), peinte, par);
      mesh.frustumCulled = false;
      const gens = Array.from({ length: par }, (_, i) => {
        const droite = (i + v) % 2 === 0;
        const [zMin, zMax] = droite ? [-50, -12.5] : [-50, 13];
        return {
          x: (droite ? 3.45 : -3.7) + (r() - 0.5) * 0.5,
          z: zMin + ((i + (v + r()) / tenues.length) / par) * (zMax - zMin),
          v: (0.35 + r() * 0.3) * (r() > 0.5 ? 1 : -1),
          phase: r() * 7, zMin, zMax,
        };
      });
      this.passants.push({ mesh, gens });
      this.scene.add(mesh);
    });
    const o = new THREE.CircleGeometry(0.42, 14);
    o.rotateX(-Math.PI / 2);
    this.ombres = new THREE.InstancedMesh(o, new THREE.MeshBasicMaterial({ color: "#05030a", transparent: true, opacity: 0.4, depthWrite: false }), tenues.length * par);
    this.ombres.frustumCulled = false;
    this.ombres.layers.set(1);
    this.scene.add(this.ombres);
  }

  private marchandise(plan: Plan) {
    const mat = matierePeinte(this.u, this.groupes[0], this.o.leger);
    ARTICLES.forEach(({ depart, arrivee }, i) => {
      const a = new Atelier();
      formerArticle(a, i);
      const de = new THREE.Vector3(...local(HEROS, ...depart));
      // La pièce mobile reçoit la même lumière que le rayon d'où elle part.
      const ici: Lampe[] = plan.lampesDe[0].map((l) => {
        const v = new THREE.Vector3(l.x - de.x, l.y - de.y, l.z - de.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -HEROS.angle);
        return { ...l, x: v.x, y: v.y, z: v.z };
      });
      const mesh = new THREE.Mesh(a.fondre(ici), mat);
      mesh.position.copy(de);
      mesh.rotation.y = HEROS.angle;
      this.articles.push({ mesh, de, vers: new THREE.Vector3(...local(HEROS, ...arrivee)), k: 0, vendu: false });
      this.scene.add(mesh);
    });
    const map = textureHalo();
    this.textures.push(map);
    this.repere = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: "#ffb020", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    this.scene.add(this.repere);
  }

  private fermeture() {
    const a = new Atelier();
    a.ajouter(tole(26), "#2467ad", 0, -RIDEAU_H / 2, 0, RIDEAU_H, 0.7, 6.62, { rx: Math.PI / 2, ry: 0, rz: 0, m: 1 });
    // Ondes horizontales : la feuille est tournée d'un quart de tour dans son plan.
    const g = a.fondre([]);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) + RIDEAU_H / 2, z = p.getZ(i);
      p.setXYZ(i, y, x - RIDEAU_H / 2, z);
    }
    g.computeVertexNormals();
    const n = p.count;
    const recu = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = 0.35 + 0.5 * adoucir(-p.getY(i), RIDEAU_H, 0) + 0.25 * (1 - Math.min(1, Math.abs(p.getX(i)) / 3.4));
      recu.set([1.0 * k, 0.72 * k, 0.42 * k], i * 3);
    }
    g.setAttribute("aRecu", new THREE.BufferAttribute(recu, 3));
    const mat = matierePeinte(this.u, { value: 1 }, this.o.leger);
    mat.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), RIDEAU_Y)];
    this.volet = new THREE.Mesh(g, mat);
    this.volet.position.set(...local(HEROS, 0, RIDEAU_Y + RIDEAU_H, 0.06));
    this.volet.rotation.y = HEROS.angle;
    this.scene.add(this.volet);
  }

  /** Les tickets de la semaine, qui tombent en pile sur le comptoir. */
  private papiers() {
    const { c, x } = toile(128, 256);
    x.fillStyle = "#f7f1e0";
    x.fillRect(0, 0, 128, 256);
    x.fillStyle = "#3a342c";
    x.font = "bold 15px monospace";
    x.fillText("FACTURE", 28, 26);
    const r = alea(66);
    for (let i = 0; i < 8; i++) {
      x.fillRect(12, 48 + i * 18, 40 + r() * 30, 4);
      x.fillRect(92, 48 + i * 18, 24, 4);
    }
    x.fillRect(12, 204, 104, 2);
    x.fillRect(12, 216, 34, 8);
    x.fillRect(76, 216, 40, 8);
    const map = texture(c);
    this.textures.push(map);
    const n = this.o.leger ? 18 : 34;
    const g = new THREE.PlaneGeometry(0.075, 0.15, 1, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.pow(p.getY(i) / 0.075, 2) * 0.012);
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    this.tickets = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: "#ffb066", emissiveMap: map, emissiveIntensity: 0.42 }), n);
    this.tickets.frustumCulled = false;
    this.tickets.visible = false;
    for (let i = 0; i < n; i++) {
      const enPile = i % 3 !== 0;
      const vers: V3 = enPile
        ? local(HEROS, 1.86 + (r() - 0.5) * 0.02, HAUTEUR_COMPTOIR + 0.006 + i * 0.0007, -1.3 + (r() - 0.5) * 0.02)
        : local(HEROS, 1.4 + r() * 0.62, HAUTEUR_COMPTOIR + 0.004 + i * 0.0004, -1.6 + r() * 0.6);
      this.ticketsPoses.push({
        de: new THREE.Vector3(...local(HEROS, 1.6 + r() * 1.4, 1.55 + r() * 0.9, -1.9 + r() * 1.3)),
        vers: new THREE.Vector3(...vers),
        a: new THREE.Euler(r() * 3 - 1.5, r() * 6, r() * 3 - 1.5),
        b: new THREE.Euler(0, HEROS.angle + (r() - 0.5) * (enPile ? 0.14 : 2.4), 0),
        t: r() * 0.5,
      });
    }
    this.scene.add(this.tickets);
  }

  private enseigneVotre() {
    this.votreTexture = texture(this.votreToile.c);
    this.textures.push(this.votreTexture);
    const mat = new THREE.MeshLambertMaterial({ map: this.votreTexture });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uA: this.groupes[SUIVIES.indexOf("votre")] });
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uA;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.83, 0.6) * (0.09 + 1.05 * uA);");
    };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(VOTRE_ENSEIGNE.l, VOTRE_ENSEIGNE.h), mat);
    mesh.position.set(...local(VOTRE, 0, VOTRE_ENSEIGNE.y, -0.09));
    mesh.rotation.y = VOTRE.angle;
    this.scene.add(mesh);
    this.ecrire("");
  }

  private tendre() {
    this.banderoles.traverse((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
      m.geometry?.dispose();
      m.material?.map?.dispose();
      m.material?.dispose();
    });
    this.banderoles.clear();
    for (const paire of this.o.banderoles) {
      const cordes: number[] = [];
      const groupe = new THREE.Group();
      this.banderoles.add(groupe);
      const b = this.enHauteur ? paire.haut : paire.large;
      const px = this.o.leger ? 1024 : 2048;
      const map = texture(peindreBanderole(px, Math.round((px * b.h) / b.l), b.lignes, this.o.police, b.fond, b.ombre));
      const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uTemps: this.u.uTemps, uNuit: this.u.uNuit, uVille: this.u.uVille });
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uTemps;")
          .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(vec3(-cos(position.x*1.7 + uTemps*0.9)*0.16 - cos(position.x*4.3 + position.y*2.0)*0.12, 0.0, 1.0));")
          .replace("#include <begin_vertex>", `vec3 transformed = position;
float bord = 1.0 - pow(abs(position.x) / ${(b.l / 2).toFixed(2)}, 2.0);
transformed.z += (sin(position.x*1.7 + uTemps*0.9)*0.09 + sin(position.x*4.3 + position.y*2.0)*0.025) * (0.4 + bord) * (0.65 - position.y / ${b.h.toFixed(2)});
transformed.y -= bord * 0.16;`);
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform float uNuit, uVille;")
          // Le soleil traverse le tissu ; la nuit, les ampoules de la rue l'éclairent.
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.62, 0.50, 0.36), vec3(0.85, 0.62, 0.38) * uVille, uNuit);");
      };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.l, b.h, 64, 8), mat);
      mesh.position.set(...b.p);
      mesh.rotation.y = b.ry ?? 0;
      mesh.castShadow = !this.o.leger;
      groupe.add(mesh);
      const cx = (Math.cos(b.ry ?? 0) * b.l) / 2, cz = (Math.sin(b.ry ?? 0) * b.l) / 2;
      for (const [k, att] of [[-1, b.attaches[0]], [1, b.attaches[1]]] as const)
        for (const y of [-1, 1]) cordes.push(b.p[0] + k * cx, b.p[1] + (y * b.h) / 2, b.p[2] - k * cz, att[0], att[1] + y * 0.5, att[2]);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(cordes, 3));
      groupe.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#c9b58c" })));
    }
    this.g.shadowMap.needsUpdate = true;
  }

  /* ── Commandes ── */

  avancer(u: number) {
    // Un grand saut (lien, « passer la visite ») coupe au lieu de traverser les murs.
    if (Math.abs(u - this.avance) > 1.7) this.avance = u;
    this.cible = u;
  }
  /** null : l'heure suit la visite. 0 : jour. 1 : nuit. */
  regler(heure: number | null) {
    this.heureVoulue = heure;
  }
  /** Articles sortis du rayon et posés sur le comptoir. */
  vendre(i: number | null) {
    this.articles.forEach((a, k) => {
      a.vendu = k === i;
      if (!a.vendu) a.k = Math.min(a.k, 1);
    });
  }
  /** Peint le nom sur l'enseigne de la dernière boutique. Rien n'est gardé ni envoyé. */
  ecrire(nom: string) {
    const { c, x } = this.votreToile;
    const vide = !nom.trim();
    if (vide) {
      x.fillStyle = "#e9dfc6";
      x.fillRect(0, 0, c.width, c.height);
      x.strokeStyle = "rgba(70,60,50,.35)";
      x.lineWidth = 3;
      x.setLineDash([16, 14]);
      x.beginPath();
      for (const y of [0.24, 0.78]) { x.moveTo(60, c.height * y); x.lineTo(c.width - 60, c.height * y); }
      x.stroke();
      x.setLineDash([]);
      user(x, c.width, c.height, 5, 0.5);
    } else {
      x.fillStyle = "#c43a1f";
      x.fillRect(0, 0, c.width, c.height);
      x.strokeStyle = "#ffd25a";
      x.lineWidth = 11;
      x.strokeRect(22, 22, c.width - 44, c.height - 44);
      ligne(x, nom.trim().toUpperCase(), c.width / 2, c.height / 2, 190, c.width - 140, { police: this.o.police, encre: "#fff3d2", ombre: "#5a0f06", graine: 9 });
      user(x, c.width, c.height, 6, 0.35);
    }
    this.votreTexture.needsUpdate = true;
  }
  allumer(oui: boolean) {
    if ((this.votreCible === 1) === oui) return;
    this.votreCible = oui ? 1 : 0;
    this.votreTemps = 0;
  }
  /** Images fixes : le calicot est alors en HTML par-dessus. */
  cacherBanderoles() {
    this.banderoles.visible = false;
  }
  /** Repeint toutes les enseignes avec une autre police (pour comparer des lettrages). */
  repeindre(police: string) {
    this.o.police = police;
    this.peindreAtlas();
    this.tendre();
  }
  pointer(x: number, y: number) {
    this.pointeur.x = x;
    this.pointeur.y = y;
  }

  redimensionner(l: number, h: number) {
    if (!l || !h) return;
    const haut = l / h < 0.95;
    const premier = !this.cles.length;
    this.largeur = l;
    this.hauteur = h;
    this.camera.aspect = l / h;
    this.camera.fov = haut ? FOV.haut : FOV.large;
    this.camera.updateProjectionMatrix();
    this.tailler();
    if (premier || haut !== this.enHauteur) {
      this.enHauteur = haut;
      this.tendre();
    }
    this.placerCles();
    if (!this.enMarche && this.pret) this.dessiner(0);
  }

  private tailler() {
    const { largeur: l, hauteur: h } = this;
    this.g.setPixelRatio(this.ratio);
    this.g.setSize(l, h, false);
    this.finition?.redimensionner(Math.round(l * this.ratio), Math.round(h * this.ratio));
    this.miroir?.cible.setSize(Math.round(l * 0.5), Math.round(h * 0.5));
    this.halos.uniforms.uEchelle.value = (h * this.ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }

  /** Calcule la position de la caméra pour chaque cadrage, puis des vitesses douces entre eux. */
  private placerCles() {
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.cles = this.o.cles.map((cle) => {
      const { c, d, cadre } = this.enHauteur ? cle.haut : cle.large;
      const dist = Math.max(cadre[1] / 2 / t, cadre[0] / 2 / (t * this.camera.aspect));
      const cv = new THREE.Vector3(...c);
      return { cle, c: cv, p: new THREE.Vector3(...d).normalize().multiplyScalar(dist).add(cv), vp: new THREE.Vector3(), vc: new THREE.Vector3() };
    });
    this.cles.forEach((k, i) => {
      const a = this.cles[i - 1], b = this.cles[i + 1];
      if (!a || !b || k.cle.arret) return;
      const du = b.cle.u - a.cle.u;
      k.vp.subVectors(b.p, a.p).divideScalar(du);
      k.vc.subVectors(b.c, a.c).divideScalar(du);
    });
  }

  marcher(oui: boolean) {
    if (oui === this.enMarche) return;
    this.enMarche = oui;
    this.dernier = 0;
    this.g.setAnimationLoop(
      oui
        ? (ms: number) => {
            const calme = Math.abs(this.cible - this.avance) < 0.002;
            if (this.dernier && ms - this.dernier < (this.o.leger || calme ? 30 : 0)) return;
            const ecart = this.dernier ? ms - this.dernier : 16;
            this.dernier = ms;
            this.dessiner(Math.min(0.1, ecart / 1000));
            this.surveiller(ecart, calme);
          }
        : null,
    );
  }

  /** Applique un cran de finesse : définition, lissage des bords, puis ombres et poussière. */
  private regleCran(n: number) {
    const c = CRANS[n];
    this.cran = n;
    // Les premières images d'un cran (tampons, ombres) ne comptent pas.
    this.mesure.n = -8;
    this.mesure.ms = 0;
    this.ratio = Math.min(window.devicePixelRatio, 1.5) * c.finesse;
    this.finition?.lisser(c.bords);
    this.grains.visible = c.poussiere;
    this.ombresPretes = c.ombres && !this.o.leger;
    if (!this.ombresPretes) this.soleil.shadow.intensity = 0;
    else this.heureOmbre = -9;
    if (this.largeur) this.tailler();
  }

  /** On part bas, on monte d'un cran quand la machine suit, on redescend dès qu'elle peine. */
  private surveiller(ms: number, calme: boolean) {
    if (ms > 400) return;
    const s = this.mesure;
    if (++s.n <= 0) return;
    s.ms += ms;
    if (s.n < 30) return;
    const moyenne = s.ms / s.n;
    s.n = s.ms = 0;
    // À l'arrêt et sur téléphone, le dessin est limité à 30 images par seconde.
    const lent = calme || this.o.leger;
    if (moyenne > (lent ? 45 : 34)) {
      s.bonnes = 0;
      if (!this.cran) return;
      if (++this.echecs[this.cran] > 1) this.plafond = this.cran - 1;
      this.regleCran(this.cran - 1);
    } else if (moyenne < (lent ? 36 : 22)) {
      if (++s.bonnes < 2 || this.cran >= this.plafond) return;
      s.bonnes = 0;
      this.regleCran(this.cran + 1);
    } else s.bonnes = 0;
  }

  /** État exact, sans lissage (captures d'écran). */
  figer() {
    this.avance = this.cible;
    this.heure = -1;
    this.heureOmbre = -9;
    this.ombresPretes = !this.o.leger;
    this.soleil.shadow.intensity = 1;
    this.grains.visible = true;
    this.finition?.lisser(4);
    this.votreTemps = 9;
    this.votreAllumee = this.votreCible;
    this.articles.forEach((a) => (a.k = a.vendu ? 1 : 0));
    this.dessiner(0);
  }

  mesures() {
    return { appels: this.appels, triangles: this.triangles, ratio: this.ratio, cran: this.cran, textures: this.g.info.memory.textures };
  }

  /** Matrice CSS qui colle un élément sur une surface du monde. null : derrière la caméra. */
  projeter(pl: Place, hauteurPx: number): { matrice: string; coupe: number } | null {
    const ax = pl.ax ?? 0.5, ay = pl.ay ?? 0.5;
    let k: number, coupe = 0;
    if ("cle" in pl) {
      const pose = this.cles.find((c) => c.cle.u === pl.cle) ?? this.cles[0];
      const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const hm = 2 * pl.d * t;
      k = (hm / this.hauteur) * this.reduction * (pl.echelle ?? 1);
      m4.lookAt(pose.p, pose.c, haut3);
      q4.setFromRotationMatrix(m4);
      v3.set((pl.x - 0.5) * hm * this.camera.aspect, (0.5 - pl.y) * hm, -pl.d).applyQuaternion(q4).add(pose.p);
      e3.set(0, pl.ry ?? 0, pl.rz ?? 0);
      q4.multiply(q5.setFromEuler(e3));
      m4.compose(v3, q4, un.set(1, 1, 1));
    } else {
      k = pl.l / pl.px;
      let y = pl.p[1];
      if (pl.suit === "rideau") {
        y += (1 - this.rideau) * RIDEAU_H;
        coupe = Math.max(0, (y + ay * hauteurPx * k - RIDEAU_Y) / k);
      }
      e3.set(pl.rx ?? 0, pl.ry ?? 0, 0, "YXZ");
      m4.compose(v3.set(pl.p[0], y, pl.p[2]), q4.setFromEuler(e3), un.set(1, 1, 1));
      e3.order = "XYZ";
    }
    m4.multiply(m4b.makeTranslation(-ax * pl.px * k, ay * hauteurPx * k, 0));
    m4.multiply(m4b.makeScale(k, -k, k));
    m4b.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).multiply(m4);
    const e = m4b.elements;
    const w = this.largeur / 2, h = this.hauteur / 2;
    const col = (i: number) => [e[i] * w + e[i + 3] * w, -e[i + 1] * h + e[i + 3] * h, e[i + 3]];
    const [a, b, c] = [col(0), col(4), col(12)];
    if (c[2] < 0.05) return null;
    const f = (v: number) => (Math.abs(v) < 1e-9 ? 0 : +(v / c[2]).toFixed(7));
    return {
      matrice: `matrix3d(${f(a[0])},${f(a[1])},0,${f(a[2])},${f(b[0])},${f(b[1])},0,${f(b[2])},0,0,1,0,${f(c[0])},${f(c[1])},0,1)`,
      coupe,
    };
  }

  /** Fenêtre basse : les surfaces placées d'après l'écran rapetissent un peu. */
  private get reduction() {
    return Math.min(1, this.hauteur / (this.enHauteur ? 620 : 740));
  }

  /* ── Image ── */

  private dessiner(dt: number) {
    this.temps += dt;
    this.u.uTemps.value = this.temps;
    this.avance += (this.cible - this.avance) * (dt ? 1 - Math.exp(-dt * 6) : 0);
    if (!this.cles.length) return;
    const etat = this.cadrer(dt);
    this.eclairer(dt, etat);
    this.animer(dt, etat);
    // Un calicot n'est tendu que du côté où on le lit : jamais de texte à l'envers.
    this.camera.getWorldDirection(v3);
    for (const b of this.banderoles.children) b.visible = Math.cos(b.children[0].rotation.y) * v3.z < 0 && this.camera.position.y < b.children[0].position.y;
    this.g.info.reset();
    if (this.finition && this.miroir) {
      this.camera.updateMatrixWorld();
      // Le reflet garde sa propre matrice : une image sur deux suffit.
      if (etat.miroir && (!dt || (this.tour ^= 1))) this.miroir.rendre(this.g, this.scene, this.camera, this.vise);
      this.g.setRenderTarget(this.finition.scene);
      this.g.render(this.scene, this.camera);
      this.finition.rendre(this.g, this.temps);
    } else this.g.render(this.scene, this.camera);
    this.appels = this.g.info.render.calls;
    this.triangles = this.g.info.render.triangles;
    this.o.onImage?.(this);
    if (!this.pret) {
      this.pret = true;
      this.o.onPret?.();
    }
  }

  private cadrer(dt: number) {
    const { cles, avance: u } = this;
    let i = 0;
    while (i < cles.length - 2 && u > cles[i + 1].cle.u) i++;
    const a = cles[i], b = cles[Math.min(i + 1, cles.length - 1)];
    const du = Math.max(1e-6, b.cle.u - a.cle.u);
    const k = THREE.MathUtils.clamp((u - a.cle.u) / du, 0, 1);
    const k2 = k * k, k3 = k2 * k;
    const h00 = 2 * k3 - 3 * k2 + 1, h10 = (k3 - 2 * k2 + k) * du, h01 = -2 * k3 + 3 * k2, h11 = (k3 - k2) * du;
    const hermite = (s: THREE.Vector3, p0: THREE.Vector3, m0: THREE.Vector3, p1: THREE.Vector3, m1: THREE.Vector3) =>
      s.set(0, 0, 0).addScaledVector(p0, h00).addScaledVector(m0, h10).addScaledVector(p1, h01).addScaledVector(m1, h11);
    const oeil = hermite(this.camera.position, a.p, a.vp, b.p, b.vp);
    hermite(this.vise, a.c, a.vc, b.c, b.vc);
    // Respiration, et léger décalage avec la souris : on sent la profondeur.
    const p = this.pointeur;
    const m = 1 - Math.exp(-dt * 3);
    p.vx += (p.x - p.vx) * m;
    p.vy += (p.y - p.vy) * m;
    const d = oeil.distanceTo(this.vise);
    v3.subVectors(this.vise, oeil).normalize();
    un.crossVectors(v3, haut3).normalize();
    oeil.addScaledVector(un, (p.vx * 0.03 + Math.sin(this.temps * 0.4) * 0.004) * d);
    oeil.y += (-p.vy * 0.012 + Math.sin(this.temps * 0.55) * 0.003) * d;
    this.camera.lookAt(this.vise);
    this.camera.updateMatrixWorld();
    const s = adoucir(k, 0, 1);
    const n = (x: number | undefined, y: number | undefined, defaut: number) => (x ?? defaut) + ((y ?? defaut) - (x ?? defaut)) * s;
    this.voile = n(a.cle.voile, b.cle.voile, 0);
    this.rideau = n(a.cle.rideau, b.cle.rideau, 0);
    return {
      heure: n(a.cle.heure, b.cle.heure, 0),
      ville: n(a.cle.ville, b.cle.ville, 1),
      dossier: n(a.cle.dossier, b.cle.dossier, 0),
      miroir: a.cle.miroir !== false || b.cle.miroir !== false,
      seule: (g: Suivie) => n(a.cle.allumees?.includes(g) ? 1 : 0, b.cle.allumees?.includes(g) ? 1 : 0, 0),
      groupe: (g: Suivie) => n(a.cle.eteintes?.includes(g) ? 0 : 1, b.cle.eteintes?.includes(g) ? 0 : 1, 1),
    };
  }

  private eclairer(dt: number, etat: ReturnType<Monde["cadrer"]>) {
    const voulue = this.heureVoulue ?? etat.heure;
    this.heure = this.heure < 0 ? voulue : this.heure + (voulue - this.heure) * (1 - Math.exp(-dt * 3.5));
    const t = this.heure;
    let i = 0;
    while (i < HEURES.length - 2 && t > HEURES[i + 1].t) i++;
    const a = HEURES[i], b = HEURES[i + 1];
    const k = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
    const mix = (c: THREE.Color, x: string, y: string) => c.set(x).lerp(tampon.set(y), k);
    const nombre = (x: number, y: number) => x + (y - x) * k;
    this.u.uNuit.value = adoucir(t, 0.05, 0.85);
    this.u.uVille.value = etat.ville;
    // La boutique du visiteur s'allume avec l'hésitation d'un vieux tube.
    this.votreTemps += dt;
    const h = this.votreTemps;
    const hesite = this.votreCible === 1 && h < 1.1 ? (Math.sin(h * 47) > 0.1 && h > 0.15 ? 0.25 + h * 0.5 : 0.04) : 1;
    this.votreAllumee += (this.votreCible - this.votreAllumee) * (1 - Math.exp(-dt * 9));
    SUIVIES.forEach((g, j) => {
      const v = g === "votre" ? this.votreAllumee * hesite : g === "conseiller" ? etat.groupe(g) : THREE.MathUtils.lerp(etat.groupe(g) * etat.ville, 1, etat.seule(g));
      this.groupes[j].value = v;
      this.uGroupes.value[j] = v;
    });
    this.uGroupes.value[SUIVIES.length] = etat.ville;
    mix(this.hemi.color, a.ciel, b.ciel);
    mix(this.hemi.groundColor, a.terre, b.terre);
    this.hemi.intensity = nombre(a.iCiel, b.iCiel);
    mix(this.soleil.color, a.soleil, b.soleil);
    this.soleil.intensity = nombre(a.iSoleil, b.iSoleil);
    mix(this.dome.uniforms.uHaut.value, a.haut, b.haut);
    mix(this.dome.uniforms.uHorizon.value, a.horizon, b.horizon);
    mix(this.dome.uniforms.uBrume.value, a.brume, b.brume);
    mix(this.scene.fog!.color, a.brume, b.brume);
    const ombre = this.soleil.shadow;
    if (this.ombresPretes && ombre.intensity < 1) ombre.intensity = Math.min(1, ombre.intensity + dt);
    if (this.ombresPretes && Math.abs(t - this.heureOmbre) > 0.4) {
      this.heureOmbre = t;
      this.g.shadowMap.needsUpdate = true;
    }
  }

  private animer(dt: number, etat: ReturnType<Monde["cadrer"]>) {
    let n = 0;
    for (const { mesh, gens } of this.passants) {
      gens.forEach((p, i) => {
        p.z += p.v * dt;
        if (p.z > p.zMax) p.z = p.zMin;
        if (p.z < p.zMin) p.z = p.zMax;
        const pas = this.temps * 7 * Math.abs(p.v) * 2 + p.phase;
        fantome.position.set(p.x, Math.abs(Math.sin(pas)) * 0.04, p.z);
        fantome.rotation.set(0, p.v > 0 ? 0 : Math.PI, Math.sin(pas) * 0.025);
        fantome.scale.setScalar(0.96 + (p.phase % 1) * 0.1);
        fantome.updateMatrix();
        mesh.setMatrixAt(i, fantome.matrix);
        fantome.position.y = 0.035;
        fantome.rotation.set(0, 0, 0);
        fantome.updateMatrix();
        this.ombres.setMatrixAt(n++, fantome.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.ombres.instanceMatrix.needsUpdate = true;
    fantome.scale.setScalar(1);

    let lueur = 0;
    for (const a of this.articles) {
      a.k = THREE.MathUtils.clamp(a.k + (a.vendu ? dt / 1.3 : -dt / 0.7), 0, 1);
      const k = adoucir(a.k, 0, 1);
      a.mesh.position.lerpVectors(a.de, a.vers, k);
      a.mesh.position.y += Math.sin(Math.PI * k) * 0.42;
      a.mesh.scale.setScalar(1 - 0.18 * k);
      if (a.vendu && k > 0.5) {
        lueur = 0.55;
        this.repere.position.copy(a.de).setY(a.de.y + 0.14);
      }
    }
    const r = this.repere.material;
    r.opacity += (lueur - r.opacity) * (dt ? 1 - Math.exp(-dt * 4) : 1);
    this.repere.scale.set(1.05, 0.8, 1);
    this.volet.position.y = RIDEAU_Y + (1 - this.rideau) * RIDEAU_H;
    this.volet.visible = this.rideau > 0.01;

    this.tickets.visible = etat.dossier > 0.001;
    if (this.tickets.visible) {
      this.ticketsPoses.forEach((t, i) => {
        const k = adoucir(etat.dossier, t.t, t.t + 0.5);
        fantome.position.lerpVectors(t.de, t.vers, k);
        fantome.position.x += Math.sin(this.temps * 0.8 + i) * 0.03 * (1 - k);
        fantome.quaternion.setFromEuler(t.a).slerp(q4.setFromEuler(t.b), k);
        fantome.updateMatrix();
        this.tickets.setMatrixAt(i, fantome.matrix);
      });
      this.tickets.instanceMatrix.needsUpdate = true;
      fantome.rotation.set(0, 0, 0);
    }
  }

  detruire() {
    this.marcher(false);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []).forEach((x) => x.dispose());
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    this.textures.forEach((t) => t.dispose());
    this.finition?.detruire();
    this.miroir?.detruire();
    this.soleil.shadow.map?.dispose();
    viderCache();
    this.g.dispose();
    this.g.forceContextLoss();
  }
}

const tampon = new THREE.Color();
const v3 = new THREE.Vector3();
const un = new THREE.Vector3();
const haut3 = new THREE.Vector3(0, 1, 0);
const e3 = new THREE.Euler();
const q4 = new THREE.Quaternion();
const q5 = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
const m4b = new THREE.Matrix4();
const fantome = new THREE.Object3D();
