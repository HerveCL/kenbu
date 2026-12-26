/* Kenbu – l'image des coups décisifs (coupDecisif.ts) : décor flou derrière deux hommes nets, puis tout se fige en estampe.
   Le jeu dessine sa scène comme d'habitude ; on reprend cette image, on dessine les deux hommes seuls pour savoir où ils sont,
   et une seule passe compose le tout : flou, papier, encre, trait vermillon, bords assombris. */
import * as THREE from 'three';
import { legerOn } from './leger';

export interface Rendu { flou: number; sol: [number, number]; vig: number; encre: number; trait: number; clair: number; /** trait vermillon : trois points d'une courbe, sur une image de 720 de haut */ courbe: [number, number][] | null }
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const matiere = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const FLOU = `varying vec2 vUv; uniform sampler2D t; uniform vec2 pas;
void main() { vec4 s = vec4(0.0); float n = 0.0; for (int i = -6; i <= 6; i++) { float x = float(i) * 0.45, w = exp(-x * x / 2.0); s += texture2D(t, vUv + pas * x) * w; n += w; } gl_FragColor = s / n; }`;
const COMPOSE = `varying vec2 vUv; uniform sampler2D net, homme, doux, large, pinceau; uniform vec2 taille, sol; uniform float flou, vig, encre, trait, clair;
float gris(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
float hasard(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture2D(net, vUv).rgb; float a = clamp(texture2D(homme, vUv).a, 0.0, 1.0), y = 1.0 - vUv.y;
  if (flou > 0.0) c = mix(c, texture2D(doux, vUv).rgb, clamp((sol.y - y) / max(0.001, sol.y - sol.x), 0.0, 1.0) * (1.0 - a));
  c = clamp(((c * clair) - 0.5) * (clair > 1.0 ? 1.04 : 1.0) + 0.5, 0.0, 1.0);
  if (encre > 0.0) {
    vec2 g = floor(vUv * taille); float f = (hasard(g) * 10.0 - 5.0 - (hasard(g + 71.0) < 0.004 ? 22.0 : 0.0)) / 255.0;
    vec3 papier = vec3(231.0, 219.0, 192.0) / 255.0 + f;
    // décor : seulement ce qui tranche sur son voisinage, et le dessin s'efface vers les bords du papier
    float l = gris(c), v = gris(texture2D(large, vUv).rgb) * clair, bord = clamp(1.25 - 2.1 * length((vUv - 0.5) * vec2(1.05, 1.1)), 0.0, 1.0);
    float e = clamp(0.16 - (l - v) * 3.825 + (0.47 - v) * 0.607, 0.0, 1.0) * 0.62 * bord;
    vec3 fond = mix(papier, vec3(38.0, 33.0, 34.0) / 255.0, e);
    // les deux hommes : leurs couleurs, en quatre aplats
    float n = l < 0.075 ? 0.0 : l < 0.17 ? 0.42 : l < 0.34 ? 0.74 : 1.02, m = max(max(c.r, c.g), max(c.b, 0.004));
    vec3 h = clamp((c / m * 0.9216 - 0.502) * 1.25 + 0.502, 0.0, 1.0) * n * papier / 0.9216 + 0.078 * (1.0 - min(1.0, n));
    c = mix(c, mix(fond, h, a), encre);
  }
  vec4 t = texture2D(pinceau, vUv); c = mix(c, t.rgb, t.a * trait);
  float r = length((vec2(vUv.x, y) - vec2(0.5, 0.52)) * taille), L = 0.66 * taille.x; c = mix(c, vec3(0.055, 0.047, 0.047), vig * clamp((r - 0.42 * 720.0) / max(1.0, L - 0.42 * 720.0), 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

/** Trait de pinceau vermillon le long d'une courbe, jusqu'à la part `k` : crins inégaux, sec vers la fin. */
export function coupDePinceau(c: CanvasRenderingContext2D, T: [number, number][], k: number) {
  const N = 90, h = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
  const pt = (t: number) => [0, 1].map(i => (1 - t) ** 2 * T[0][i] + 2 * t * (1 - t) * T[1][i] + t * t * T[2][i]);
  for (let s = 0; s < 44; s++) {
    const off = s / 43 - 0.5, dep = h(s) * 0.05, fin = 1 - Math.abs(off) * 0.25 - h(s + 40) * 0.22; let on = false;
    c.strokeStyle = `rgba(184,51,42,${0.55 + h(s + 9) * 0.45})`; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i <= N * k; i++) {
      const t = i / N; if (t < dep || t > fin) continue;
      if (t > 0.55 && h(s * 31 + Math.floor(i / 5)) < (t - 0.55) * 0.9) { on = false; continue; }
      const [a, b] = pt(t), [a2, b2] = pt(t + 0.01), n = Math.hypot(a2 - a, b2 - b) || 1, w = 32 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.8 * off, x = a - (b2 - b) / n * w, y = b + (a2 - a) / n * w;
      if (on) c.lineTo(x, y); else c.moveTo(x, y); on = true;
    }
    c.stroke();
  }
}

export class Developpe {
  private plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private toile = new THREE.Scene();
  private flou = matiere(FLOU, { t: { value: null }, pas: { value: new THREE.Vector2() } });
  private compose = matiere(COMPOSE, { net: { value: null }, homme: { value: null }, doux: { value: null }, large: { value: null }, pinceau: { value: null }, taille: { value: new THREE.Vector2() }, sol: { value: new THREE.Vector2() }, ...Object.fromEntries(['flou', 'vig', 'encre', 'trait', 'clair'].map(k => [k, { value: 0 }])) });
  private net: THREE.FramebufferTexture | null = null; private homme: THREE.WebGLRenderTarget | null = null; private demi: THREE.WebGLRenderTarget[] = []; private petit: THREE.WebGLRenderTarget[] = [];
  private pinceau: THREE.CanvasTexture | null = null; private trace = -1;
  private sol = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
  constructor() { this.sol.renderOrder = -99; this.plan.frustumCulled = false; this.toile.add(this.plan); }
  private tailler(w: number, h: number) {
    if (this.net?.image.width === w && this.net.image.height === h) return;
    this.vider(); const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const, cible = (k: number) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)), o);
    this.net = new THREE.FramebufferTexture(w, h); this.net.minFilter = this.net.magFilter = THREE.LinearFilter; this.net.generateMipmaps = false;
    this.homme = new THREE.WebGLRenderTarget(w, h, { samples: legerOn() ? 0 : 4 }); this.demi = [cible(2), cible(2)]; this.petit = [cible(8), cible(8)];
    const k = Math.min(1080, h) / 720, c = document.createElement('canvas'); c.width = Math.round(w / h * 720 * k); c.height = Math.round(720 * k); this.pinceau = new THREE.CanvasTexture(c); this.pinceau.generateMipmaps = false; this.pinceau.minFilter = THREE.LinearFilter; this.trace = -1;
  }
  private passe(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, vers: THREE.WebGLRenderTarget | null) { this.plan.material = m; r.setRenderTarget(vers); r.render(this.toile, this.cam); }
  private adoucir(r: THREE.WebGLRenderer, de: THREE.Texture, [a, b]: THREE.WebGLRenderTarget[], sigma: number, w: number, h: number) {
    const u = this.flou.uniforms; u.t.value = de; u.pas.value.set(sigma / w, 0); this.passe(r, this.flou, b); u.t.value = b.texture; u.pas.value.set(0, sigma / h); this.passe(r, this.flou, a);
  }
  /** Dessine la scène, puis sa mise en image (`R` null : la vue du jeu, telle quelle). */
  dessiner(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, R: Rendu | null, nets: THREE.Object3D[], voile: THREE.Object3D | null, sol: THREE.Vector3) {
    r.render(scene, cam); if (!R) return;
    const v = r.getDrawingBufferSize(new THREE.Vector2()), w = v.x, h = v.y, W = w / h * 720; this.tailler(w, h);
    r.copyFramebufferToTexture(this.net!);
    // les deux hommes seuls : tout le reste est caché, leurs ombres au sol aussi
    const fond = scene.background, ombres = r.shadowMap.autoUpdate, alpha = r.getClearAlpha(), caches: THREE.Object3D[] = [], cacher = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; caches.push(o); } };
    const garde = new Set<THREE.Object3D>(voile ? [...nets, voile] : nets); for (const o of [...nets]) for (let p = o.parent; p; p = p.parent) garde.add(p);
    scene.children.forEach(o => { if (!(o as THREE.Light).isLight && !garde.has(o)) cacher(o); }); nets.forEach(o => { o.parent?.children.forEach(x => { if (!garde.has(x)) cacher(x); }); o.traverse(m => { if (/^(anneau|trainee)$/.test(m.name)) cacher(m); }); });
    this.sol.position.copy(sol); scene.add(this.sol); // ce qui est sous terre ne se voit pas
    scene.background = null; r.shadowMap.autoUpdate = false; r.setClearAlpha(0); r.setRenderTarget(this.homme); r.clear(); r.render(scene, cam);
    scene.background = fond; r.shadowMap.autoUpdate = ombres; r.setClearAlpha(alpha); caches.forEach(o => { o.visible = true; }); scene.remove(this.sol);
    if (R.flou) this.adoucir(r, this.net!, this.demi, R.flou, W, 720);
    if (R.encre) this.adoucir(r, this.net!, this.petit, 24, W, 720);
    if (R.courbe && R.trait !== this.trace) { const c = this.pinceau!.image as HTMLCanvasElement, x = c.getContext('2d')!, k = c.height / 720; this.trace = R.trait; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, 720); coupDePinceau(x, R.courbe, R.trait); this.pinceau!.needsUpdate = true; }
    const u = this.compose.uniforms; u.net.value = this.net; u.homme.value = this.homme!.texture; u.doux.value = this.demi[0].texture; u.large.value = this.petit[0].texture; u.pinceau.value = this.pinceau; u.taille.value.set(W, 720); u.sol.value.set(...R.sol);
    u.flou.value = R.flou; u.vig.value = R.vig; u.encre.value = R.encre; u.trait.value = R.trait > 0 ? 1 : 0; u.clair.value = R.clair;
    this.passe(r, this.compose, null);
  }
  /** Rend la mémoire de la carte graphique entre deux scènes. */
  vider() { this.net?.dispose(); this.homme?.dispose(); [...this.demi, ...this.petit].forEach(t => t.dispose()); this.pinceau?.dispose(); this.net = null; this.homme = null; this.pinceau = null; this.trace = -1; }
}
