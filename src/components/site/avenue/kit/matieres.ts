/* Matières de la rue : peinture écaillée, tôle rouillée, bois, sol mouillé. Tout est calculé, aucun fichier image. */
import * as THREE from "three";

export function alea(graine: number) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

/**
 * Bruit qui se répète, quatre canaux : R grandes taches, G grain, B écailles, A coulures verticales.
 * Une seule petite texture sert à toutes les surfaces.
 */
export function textureBruit(t = 256) {
  const r = alea(4242);
  const grille = (n: number, m = n) => {
    const g = Float32Array.from({ length: n * m }, r);
    return (x: number, y: number) => {
      const fx = x * n, fy = y * m;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const u = fx - x0, v = fy - y0;
      const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
      const l = (i: number, j: number) => g[(((j % m) + m) % m) * n + (((i % n) + n) % n)];
      return (l(x0, y0) * (1 - a) + l(x0 + 1, y0) * a) * (1 - b) + (l(x0, y0 + 1) * (1 - a) + l(x0 + 1, y0 + 1) * a) * b;
    };
  };
  const fbm = (couches: ((x: number, y: number) => number)[]) => (x: number, y: number) => {
    let s = 0, p = 0.5, tot = 0;
    for (const c of couches) { s += c(x, y) * p; tot += p; p *= 0.55; }
    return s / tot;
  };
  const taches = fbm([grille(4), grille(9), grille(21), grille(47)]);
  const grain = fbm([grille(64), grille(128)]);
  const ecailles = fbm([grille(6), grille(15), grille(34), grille(80)]);
  const coulures = fbm([grille(38, 3), grille(90, 5), grille(20, 2)]);
  const d = new Uint8Array(t * t * 4);
  const net = (v: number, k: number) => Math.max(0, Math.min(255, ((v - 0.5) * k + 0.5) * 255));
  for (let y = 0; y < t; y++)
    for (let x = 0; x < t; x++) {
      const i = (y * t + x) * 4, u = x / t, v = y / t;
      d[i] = net(taches(u, v), 1.8);
      d[i + 1] = net(grain(u, v), 1.6);
      d[i + 2] = net(ecailles(u, v), 2);
      d[i + 3] = net(coulures(u, v), 1.8);
    }
  const tex = new THREE.DataTexture(d, t, t, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface Uniformes {
  /** 0 : plein jour, 1 : nuit. */
  uNuit: { value: number };
  /** Lumières de la ville : 1 allumées, 0 éteintes. */
  uVille: { value: number };
  uTemps: { value: number };
  uBruit: { value: THREE.Texture | null };
}

const ENTETE = `
uniform float uNuit, uVille;
uniform sampler2D uBruit;
varying vec2 vInfo;
varying vec3 vRecu, vMonde, vNormale, vLocal, vNorLoc;
vec2 surface(){ vec3 a = abs(vNorLoc); return a.y > 0.72 ? vLocal.xz : (a.x > a.z ? vLocal.zy : vLocal.xy); }
vec3 bosse(vec3 n, float h, float force){
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(max(abs(det), 1e-7) * n - g * force);
}
float hBosse;
`;

const SOMMET = (s: string) =>
  s
    .replace("#include <common>", "#include <common>\nattribute vec2 aInfo;\nattribute vec3 aRecu;\nvarying vec2 vInfo;\nvarying vec3 vRecu, vMonde, vNormale, vLocal, vNorLoc;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vInfo = aInfo; vRecu = aRecu; vLocal = position; vNorLoc = objectNormal;
mat4 mMonde = modelMatrix;
#ifdef USE_INSTANCING
  mMonde = modelMatrix * instanceMatrix;
#endif
vMonde = (mMonde * vec4(transformed, 1.0)).xyz;
vNormale = normalize(mat3(mMonde) * objectNormal);`,
    );

/** Matière commune à tout le décor. `ville` permet d'allumer un groupe à part (une boutique). */
export function matierePeinte(u: Uniformes, ville: { value: number } = u.uVille, leger = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `avenue-${leger}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNuit: u.uNuit, uVille: ville, uBruit: u.uBruit });
    shader.vertexShader = SOMMET(shader.vertexShader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <clipping_planes_pars_fragment>", `#include <clipping_planes_pars_fragment>\n${ENTETE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec2 s = surface();
  int mat = int(vInfo.y + 0.5);
  vec4 grand = texture2D(uBruit, s * 0.11);
  vec4 fin = texture2D(uBruit, s * 0.83 + 0.37);
  vec3 c = diffuseColor.rgb;
  hBosse = fin.r * 0.004;
  if (mat == 1) {
    // mur peint : teinte inégale, coulures, écailles qui montrent l'enduit, terre projetée au pied
    float coul = texture2D(uBruit, vec2(s.x * 0.21, s.y * 0.06)).a;
    c *= 0.78 + 0.34 * grand.r + 0.16 * (fin.g - 0.5);
    c *= 1.0 - 0.38 * smoothstep(0.56, 0.86, coul) * smoothstep(0.4, 3.2, s.y);
    float ec = texture2D(uBruit, s * 0.23 + 0.11).b * 0.62 + texture2D(uBruit, s * 0.71 + 0.5).b * 0.36 + 0.14 * (1.0 - smoothstep(0.1, 1.3, s.y)) + 0.1 * (fin.b - 0.5);
    float nu = smoothstep(0.70, 0.715, ec);
    c = mix(c, vec3(0.50, 0.42, 0.34) * (0.7 + 0.5 * fin.r), nu * 0.85);
    c *= 1.0 - 0.45 * smoothstep(0.675, 0.70, ec) * (1.0 - nu);
    hBosse += -nu * 0.006 + fin.g * 0.003;
    c = mix(c, vec3(0.34, 0.16, 0.085), (1.0 - smoothstep(0.02, 0.62 + 0.5 * (grand.r - 0.5), s.y)) * 0.62);
  } else if (mat == 2) {
    // tôle : rouille en plaques et en traînées
    float ro = texture2D(uBruit, s * 0.17 + 0.6).b * 0.7 + texture2D(uBruit, vec2(s.x * 0.5, s.y * 0.09)).a * 0.42 + 0.12 * (fin.r - 0.5);
    float k = smoothstep(0.53, 0.68, ro);
    c *= 0.82 + 0.3 * grand.r;
    c = mix(c, mix(vec3(0.33, 0.115, 0.04), vec3(0.55, 0.23, 0.08), fin.r), k * 0.86);
    hBosse += k * fin.g * 0.006;
  } else if (mat == 3) {
    // bois : fil allongé, arêtes usées
    vec2 w = abs(vNormale.y) > 0.7 ? s.yx : s;
    float fil = texture2D(uBruit, vec2(w.x * 0.35, w.y * 3.1)).r * 0.6 + texture2D(uBruit, vec2(w.x * 0.9, w.y * 7.0)).g * 0.4;
    c *= 0.62 + 0.72 * fil;
    c = mix(c, c * 1.5 + 0.05, smoothstep(0.66, 0.8, grand.b) * 0.5);
    hBosse += fil * 0.004;
  } else if (mat == 7) {
    // pagne imprimé : rosaces, points et filets, deux encres sur le fond
    vec2 q = s * 7.5; q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 o = fract(q) - 0.5; float d = length(o); float an = atan(o.y, o.x);
    float ros = 1.0 - smoothstep(0.0, 0.03, d - 0.25 - 0.08 * cos(an * 6.0));
    float an2 = (1.0 - smoothstep(0.02, 0.05, abs(d - 0.42)));
    float coeur = 1.0 - smoothstep(0.08, 0.11, d);
    vec3 e1 = mix(vec3(0.93, 0.66, 0.16), vec3(0.93, 0.85, 0.66), step(0.35, c.r) * step(c.b, 0.3) * step(0.25, c.g));
    vec3 e2 = vec3(0.045, 0.055, 0.16);
    c = mix(c, e2, an2 * 0.85); c = mix(c, e1, ros * 0.92); c = mix(c, e2, coeur);
    c *= 0.86 + 0.2 * grand.r;
  } else if (mat == 4) {
    vec2 tr = fract(s * 60.0);
    c *= 0.86 + 0.2 * grand.r + ${leger ? "0.0" : "0.07 * (step(0.5, tr.x) - step(0.5, tr.y)) * (1.0 - smoothstep(2.0, 7.0, length(vViewPosition)))"};
  } else if (mat == 5) {
    c *= 0.8 + 0.3 * grand.r;
    c = mix(c, c * 1.35 + 0.02, smoothstep(0.6, 0.75, fin.b) * 0.35);
  } else if (mat == 6) {
    c *= 0.95 + 0.1 * grand.r;
  } else {
    c *= 0.84 + 0.22 * grand.r + 0.12 * (fin.g - 0.5);
  }
  diffuseColor.rgb = c;
}`,
      )
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${leger ? "" : "if (vInfo.y < 5.5 && length(vViewPosition) < 22.0) normal = bosse(normal, hBosse, 1.0);"}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
float nuitVille = uNuit * uVille;
totalEmissiveRadiance += diffuseColor.rgb * vInfo.x * (0.16 + 1.75 * nuitVille);
totalEmissiveRadiance += (diffuseColor.rgb * 0.95 + 0.012) * vRecu * (0.16 * uVille + 2.7 * nuitVille);`,
      );
  };
  return m;
}

/** Sol de l'avenue : terre rouge, bitume usé, flaques. Avec `miroir`, la rue s'y reflète vraiment. */
export function matiereSol(u: Uniformes, miroir: { value: THREE.Texture | null } | null, matMiroir: { value: THREE.Matrix4 }) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => `avenue-sol-${!!miroir}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNuit: u.uNuit, uVille: u.uVille, uBruit: u.uBruit, uMat: matMiroir, ...(miroir ? { uMiroir: miroir } : {}) });
    shader.vertexShader = SOMMET(shader.vertexShader)
      .replace("#include <common>", "#include <common>\nuniform mat4 uMat; varying vec4 vMir;")
      .replace("vNormale = ", "vMir = uMat * vec4(vMonde, 1.0);\nvNormale = ");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <clipping_planes_pars_fragment>", `#include <clipping_planes_pars_fragment>\n${ENTETE}\nvarying vec4 vMir;\n${miroir ? "uniform sampler2D uMiroir;" : ""}\nfloat mouille; float flaque;`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec2 s = vMonde.xz;
  vec4 tg = texture2D(uBruit, s * 0.043);
  vec4 g = texture2D(uBruit, s * 0.13 + 0.21);
  vec4 f = texture2D(uBruit, s * 0.71);
  vec4 ff = texture2D(uBruit, s * 2.9);
  // terre battue
  vec3 terre = mix(vec3(0.235, 0.098, 0.047), vec3(0.42, 0.205, 0.105), g.r);
  terre *= 0.72 + 0.5 * f.r;
  terre = mix(terre, vec3(0.40, 0.31, 0.24), smoothstep(0.64, 0.72, ff.g) * 0.55);
  // bitume, bords mangés, nids-de-poule
  float bord = abs(s.x) - 2.75 + (g.b - 0.5) * 1.5 + (f.r - 0.5) * 0.5;
  float route = 1.0 - smoothstep(-0.06, 0.1, bord);
  float trou = smoothstep(0.70, 0.73, texture2D(uBruit, s * 0.075 + 0.43).b);
  route *= 1.0 - trou * 0.9;
  vec3 bit = vec3(0.125, 0.108, 0.100) * (0.7 + 0.7 * g.r) * (0.75 + 0.55 * ff.g);
  bit = mix(bit, vec3(0.20, 0.105, 0.065), smoothstep(0.45, 0.85, tg.r) * 0.5);
  float bande = (1.0 - smoothstep(0.055, 0.08, abs(s.x))) * step(fract(s.y * 0.2), 0.45) * smoothstep(0.38, 0.6, f.b + 0.12);
  bit = mix(bit, vec3(0.50, 0.44, 0.30), bande * 0.75);
  // traces de roues
  float roue = exp(-pow((abs(abs(s.x) - 1.45) - 0.62) * 5.0, 2.0));
  bit *= 1.0 - 0.25 * roue;
  vec3 c = mix(terre, bit, route);
  // pluie du soir : flaques franches et bitume humide
  float creux = texture2D(uBruit, s * vec2(0.085, 0.052) + 0.13).r * 0.72 + f.r * 0.1 + trou * 0.1 + (1.0 - smoothstep(0.0, 1.6, abs(abs(s.x) - 2.9))) * 0.09;
  flaque = smoothstep(0.60, 0.635, creux) * (1.0 - smoothstep(4.6, 5.6, abs(s.x)));
  mouille = clamp(max(flaque, 0.13 * route * (0.4 + 0.8 * g.r)), 0.0, 1.0);
  c *= 1.0 - 0.42 * smoothstep(0.50, 0.60, creux);
  diffuseColor.rgb = c;
  hBosse = (1.0 - flaque) * (f.r * 0.03 + ff.g * 0.008);
}`,
      )
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (length(vViewPosition) < 26.0) normal = bosse(normal, hBosse, 1.0);")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance += (diffuseColor.rgb * 1.25 + 0.006) * vRecu * (0.14 * uVille + 2.9 * uNuit * uVille) * (1.0 - 0.6 * flaque);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `${
          miroir
            ? `{
  vec2 p = vMir.xy / vMir.w;
  vec4 on = texture2D(uBruit, vMonde.xz * 0.9);
  float ru = 1.0 - flaque;
  p += (on.rg - 0.5) * (0.006 + 0.05 * ru) * vec2(1.0, 1.4);
  vec3 r = vec3(0.0); float t = 0.0;
  for (int i = 0; i < 7; i++) { float k = float(i) - 1.5; float w = 1.0 - float(i) * 0.1; r += min(texture2D(uMiroir, p + vec2((on.b - 0.5) * 0.012 * ru, k * (0.0015 + 0.021 * ru))).rgb, vec3(6.0)) * w; t += w; }
  r /= t;
  vec3 v = normalize(vViewPosition);
  float fre = 0.16 + 0.84 * pow(1.0 - clamp(dot(v, normalize(vNormal)), 0.0, 1.0), 3.0);
  outgoingLight = mix(outgoingLight, r * vec3(0.94, 0.95, 1.0), clamp(mouille * fre * (0.72 + 0.35 * uNuit), 0.0, 0.92));
}`
            : `outgoingLight = mix(outgoingLight, fogColor * (0.75 - 0.35 * uNuit), flaque * 0.5);`
        }
#include <opaque_fragment>`,
      );
  };
  return m;
}
