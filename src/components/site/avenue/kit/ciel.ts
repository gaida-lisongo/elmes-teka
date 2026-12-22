/* Ciel, finition (halo, grain, vignette) et miroir du sol. */
import * as THREE from "three";
import type { Uniformes } from "./matieres";

export function matiereCiel(u: Uniformes) {
  return new THREE.ShaderMaterial({
    uniforms: { uHaut: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBrume: { value: new THREE.Color() }, uNuit: u.uNuit, uTemps: u.uTemps, uBruit: u.uBruit },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uHaut, uHorizon, uBrume; uniform float uNuit, uTemps; uniform sampler2D uBruit; varying vec3 vD;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5453); }
void main(){
  vec3 d = normalize(vD);
  float y = max(d.y, 0.0);
  float jour = 1.0 - smoothstep(0.3, 0.85, uNuit);
  vec3 c = mix(uHorizon, uHaut, smoothstep(0.02, 0.5, y));
  c = mix(uBrume, c, smoothstep(0.0, 0.12, y));
  float s = max(dot(d, normalize(vec3(-0.42, 0.2, -1.0))), 0.0);
  c += vec3(1.0,0.50,0.18) * (pow(s, 1400.0)*2.6 + pow(s, 40.0)*0.42 + pow(s, 7.0)*0.28) * jour;
  // nuages de saison des pluies, frangés de lumière
  vec2 q = d.xz / (y + 0.16) * vec2(0.11, 0.2) + uTemps * 0.0006;
  float n = texture2D(uBruit, q).r * 0.62 + texture2D(uBruit, q * 2.7 + 0.3).r * 0.28 + texture2D(uBruit, q * 7.0).r * 0.1;
  float nu = smoothstep(0.46, 0.74, n) * smoothstep(0.02, 0.16, y);
  float bord = smoothstep(0.44, 0.54, n) - smoothstep(0.54, 0.7, n);
  vec3 ombre = mix(uHaut * 0.72 + uHorizon * 0.12, uHaut * 1.5 + 0.004, uNuit);
  c = mix(c, ombre, nu * mix(0.72, 0.5, uNuit));
  c += uHorizon * bord * (0.3 + 0.9 * pow(s, 4.0)) * jour * smoothstep(0.02, 0.14, y);
  // lune mince, discrète
  float l = max(dot(d, normalize(vec3(0.42, 0.52, -1.0))), 0.0);
  float l2 = max(dot(d, normalize(vec3(0.428, 0.524, -1.0))), 0.0);
  c += vec3(0.9,0.86,0.72) * (smoothstep(0.99990, 0.99994, l) * (1.0 - smoothstep(0.99988, 0.99993, l2)) * 0.8) * smoothstep(0.6, 0.95, uNuit);
  vec2 e = vec2(atan(d.x, -d.z), d.y) * 210.0;
  float et = step(0.99, h(floor(e))) * smoothstep(0.3, 0.0, length(fract(e)-0.5));
  c += et * 0.6 * smoothstep(0.6, 1.0, uNuit) * smoothstep(0.12, 0.4, y) * (1.0 - nu) * (0.7 + 0.3*sin(uTemps*1.7 + h(floor(e))*60.0));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    depthWrite: false,
    side: THREE.BackSide,
  });
}

const PLEIN = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Post-traitement écrit pour cette scène : six passes plein écran, dont quatre en petite taille. */
export class Finition {
  scene: THREE.WebGLRenderTarget;
  private a: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget;
  private c: THREE.WebGLRenderTarget;
  private d: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private vue = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private clair = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } },
    vertexShader: PLEIN,
    fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
void main(){ vec3 c = vec3(0.0); for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.0:1.0, i==0||i==2?-1.0:1.0); c += min(texture2D(t, vUv + o*px).rgb, vec3(8.0)); } c *= 0.25;
 float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.62, 1.7, l), 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  private flou = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } },
    vertexShader: PLEIN,
    fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
void main(){ vec3 c = texture2D(t, vUv).rgb * 0.196; c += (texture2D(t, vUv+px*1.41).rgb + texture2D(t, vUv-px*1.41).rgb) * 0.296; c += (texture2D(t, vUv+px*3.29).rgb + texture2D(t, vUv-px*3.29).rgb) * 0.094; c += (texture2D(t, vUv+px*5.2).rgb + texture2D(t, vUv-px*5.2).rgb) * 0.012; gl_FragColor = vec4(c, 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  private fin = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, h1: { value: null }, h2: { value: null }, uTemps: { value: 0 } },
    vertexShader: PLEIN,
    fragmentShader: `uniform sampler2D t, h1, h2; uniform float uTemps; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(t, vUv).rgb + texture2D(h1, vUv).rgb * 0.34 + texture2D(h2, vUv).rgb * 0.42;
  vec2 v = vUv - 0.5;
  c *= 1.0 - dot(v, v) * 0.55;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  // tirage : ombres légèrement prune, hautes lumières ambrées, grain de papier
  float l = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(1.05, 1.0, 0.93), smoothstep(0.1, 0.7, l));
  gl_FragColor.rgb += vec3(0.010, 0.004, 0.012) * (1.0 - smoothstep(0.0, 0.25, l));
  #include <colorspace_fragment>
  gl_FragColor.rgb += (h(vUv * 913.0 + fract(uTemps) * 7.0) - 0.5) * 0.028;
}`,
    depthTest: false, depthWrite: false,
  });

  constructor() {
    const o = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    [this.a, this.b, this.c, this.d] = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.quad.frustumCulled = false;
  }

  redimensionner(l: number, h: number) {
    this.scene.setSize(l, h);
    const r = (t: THREE.WebGLRenderTarget, k: number) => t.setSize(Math.max(2, Math.round(l / k)), Math.max(2, Math.round(h / k)));
    r(this.a, 4); r(this.b, 4); r(this.c, 10); r(this.d, 10);
  }

  /** Lissage des bords : 0, 2 ou 4 échantillons. */
  lisser(n: number) {
    if (this.scene.samples === n) return;
    this.scene.samples = n;
    this.scene.dispose();
  }

  private passe(g: THREE.WebGLRenderer, m: THREE.ShaderMaterial, vers: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    g.setRenderTarget(vers);
    g.render(this.quad, this.vue);
  }

  rendre(g: THREE.WebGLRenderer, temps: number) {
    const { clair, flou, fin } = this;
    clair.uniforms.t.value = this.scene.texture;
    clair.uniforms.px.value.set(1 / this.scene.width, 1 / this.scene.height);
    this.passe(g, clair, this.a);
    const f = (de: THREE.WebGLRenderTarget, vers: THREE.WebGLRenderTarget, x: number, y: number) => {
      flou.uniforms.t.value = de.texture;
      flou.uniforms.px.value.set(x / vers.width, y / vers.height);
      this.passe(g, flou, vers);
    };
    f(this.a, this.b, 1, 0);
    f(this.b, this.a, 0, 1);
    f(this.a, this.c, 1.5, 0);
    f(this.c, this.d, 0, 1.5);
    fin.uniforms.t.value = this.scene.texture;
    fin.uniforms.h1.value = this.a.texture;
    fin.uniforms.h2.value = this.d.texture;
    fin.uniforms.uTemps.value = temps;
    this.passe(g, fin, null);
  }

  detruire() {
    [this.scene, this.a, this.b, this.c, this.d].forEach((t) => t.dispose());
    [this.clair, this.flou, this.fin].forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}

/** La rue vue par le sol mouillé (plan y = 0). */
export class Miroir {
  cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  camera = new THREE.PerspectiveCamera();
  matrice = { value: new THREE.Matrix4() };
  texture: { value: THREE.Texture | null } = { value: null };

  constructor() {
    this.texture.value = this.cible.texture;
  }

  rendre(g: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.PerspectiveCamera, vise: THREE.Vector3) {
    const m = this.camera;
    m.position.set(c.position.x, -c.position.y, c.position.z);
    m.up.set(0, -1, 0);
    m.lookAt(vise.x, -vise.y, vise.z);
    m.projectionMatrix.copy(c.projectionMatrix);
    m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    m.updateMatrixWorld();
    this.matrice.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.matrice.value.multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    g.setRenderTarget(this.cible);
    g.clear();
    g.render(scene, m);
    g.setRenderTarget(null);
  }

  detruire() {
    this.cible.dispose();
  }
}
