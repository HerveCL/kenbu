/* Kenbu – torrent autour du plateau (Hervé, 24/12/2026 : eau trop peu réaliste, des pierres avec des remous). L'eau descend par paliers, court plus blanche
   dans les ressauts, contourne chaque pierre (vague de tête, traîne d'écume derrière) et laisse voir les galets du lit près des rives.
   Le courant se lit dans une petite carte calculée une fois (écume et contournement autour des pierres) : rien n'est simulé pendant la partie. */
import * as THREE from 'three';
import { QUALITE } from './qualite';
import { BRUME, BRUME_GLSL } from './brume3d';
import { BRUIT } from './bruit';
import * as E from './estampe3d';
import { longueur } from './distances';
import { EAU_TEMPS } from './eau3d';
import { EMPRISE, type ObjetKey, type Pose } from './objets3d';

type P2 = [number, number];
/** Matières du lit et de l'eau, celles des montagnes et du marais ; sans elles (tests), même forme sans peinture. */
export interface TorrentIn { galets?: THREE.Texture; vagues?: THREE.Texture; soleil?: THREE.Vector3; hiver?: boolean }
/** Pierre dans le courant : distance le long du torrent, écart au milieu, rayon au ras de l'eau. */
export interface Obstacle { s: number; w: number; r: number }
/** Demi-largeur du ruban d'eau et de galets (les rives le coupent plus tôt), vitesse du courant (unités par seconde). */
const LARGE = 1.9, VITESSE = 0.85;
/** Hauteur d'un palier, là où la pente est forte. */
const PALIER = 0.2;
const doux = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Le cours de l'eau : points réguliers du milieu, sens du courant, hauteur de l'eau. */
export function coursDuTorrent(eau: P2[], hf: (x: number, z: number) => number, pas = 0.1) {
  const c = new THREE.CatmullRomCurve3(eau.map(([x, z]) => new THREE.Vector3(x, 0, z))), long = c.getLength(), n = Math.round(long / pas), pts = c.getSpacedPoints(n), S = long / n;
  const dir = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = longueur(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l] as P2; });
  const fond = pts.map(p => hf(p.x, p.z)), F = Math.round(0.9 / S), lisse = fond.map((_, i) => { let t = 0, k = 0; for (let j = -F; j <= F; j++) { t += fond[Math.min(n, Math.max(0, i + j))]; k++; } return t / k; });
  const y: number[] = [], palier: number[] = [];
  for (let i = 0; i <= n; i++) { // l'eau ne remonte pas ; dans une forte pente, elle descend par marches
    const a = Math.max(0, i - 8), b = Math.min(n, i + 8), pente = (lisse[a] - lisse[b]) / ((b - a) * S), h = lisse[i] + 0.27, u = h / PALIER, m = (Math.floor(u) + doux(0, 0.3, u - Math.floor(u))) * PALIER - PALIER * 0.35;
    const marche = h + (m - h) * doux(0.07, 0.14, pente); y.push(i ? Math.max(Math.min(marche, y[i - 1]), fond[i] + 0.13) : marche); }
  for (let i = 0; i <= n; i++) palier.push((y[Math.max(0, i - 1)] - y[Math.min(n, i + 1)]) / (2 * S));
  return { pts, dir, y, pente: palier, S, long, n };
}
export type Cours = ReturnType<typeof coursDuTorrent>;
const lieu = (c: Cours, s: number, w: number) => { const i = Math.min(c.n, Math.max(0, Math.round(s / c.S))), p = c.pts[i], d = c.dir[i]; return { x: p.x - d[1] * w, z: p.z + d[0] * w, y: c.y[i], i }; };

/** Pierres du lit : une rangée brisée en haut de chaque ressaut, quelques grosses pierres isolées dans l'eau calme. */
export function pierresDuTorrent(c: Cours, hf: (x: number, z: number) => number, libre: (x: number, z: number) => boolean, r: () => number) {
  const poses: Pose[] = [], obs: Obstacle[] = [];
  const poser = (s: number, w: number, k: ObjetKey, h: number) => {
    const p = lieu(c, s, w), sol = hf(p.x, p.z), e = EMPRISE[k.replace('-petit', '') as ObjetKey] || [0.6, 0.5], R = (e[0] + e[1]) / 2 * h * 0.62; if (!libre(p.x, p.z) || p.y - sol < 0.05 || obs.some(o => longueur(o.s - s, o.w - w) < (o.r + R) * 1.2)) return false;
    poses.push({ k, x: p.x, y: sol - h * 0.06, z: p.z, h, rot: r() * 6.28 }); obs.push({ s, w, r: R }); return true; };
  let dernier = -9;
  for (let i = 1; i < c.n; i++) { const s = i * c.S; if (c.pente[i] < 0.3 || c.pente[i] < c.pente[i - 1] || c.pente[i] < c.pente[i + 1] || s - dernier < 0.6) continue; dernier = s; // un ressaut : deux ou trois pierres qui retiennent l'eau
    const vide = r() * 1.2 - 0.6; for (const w of [-0.95, -0.45, 0.05, 0.5, 0.95]) if (Math.abs(w - vide) > 0.32 && r() < 0.72) poser(s - 0.12 + r() * 0.14, w + (r() - 0.5) * 0.2, r() < 0.6 ? 'rochers-petit' : 'dresse-petit', 0.42 + r() * 0.24); }
  for (let s = 1; s < c.long - 1; s += 1.05 + r() * 1.1) { const i = Math.round(s / c.S); if (c.pente[i] > 0.25) continue; const gros = r() < 0.42, w = (r() - 0.5) * 1.25;
    if (poser(s, w, gros ? (r() < 0.55 ? 'rochers' : 'dresse') : 'rochers-petit', gros ? 0.46 + r() * 0.2 : 0.4 + r() * 0.14) && r() < 0.6) poser(s + 0.3 + r() * 0.3, w + (r() < 0.5 ? -1 : 1) * (0.34 + r() * 0.2), 'rochers-petit', 0.34 + r() * 0.1); }
  return { poses, obs };
}

/** Carte du courant : rouge = collerette d'écume, vert = traîne derrière la pierre, bleu = écart des filets d'eau qui la contournent. */
export function carteDuCourant(long: number, obs: Obstacle[], W = 1024, H = 96) {
  const D = new Uint8Array(W * H * 4), col = new Float32Array(W * H), tr = new Float32Array(W * H), ec = new Float32Array(W * H);
  for (const o of obs) { const queue = o.r * 5.5 + 0.35, i0 = Math.max(0, Math.floor((o.s - o.r * 4) / long * W)), i1 = Math.min(W - 1, Math.ceil((o.s + queue) / long * W));
    for (let i = i0; i <= i1; i++) for (let j = 0; j < H; j++) {
      const ds = (i + 0.5) / W * long - o.s, dw = ((j + 0.5) / H - 0.5) * 2 * LARGE - o.w, d = longueur(ds, dw), k = j * W + i, amont = doux(0.4, -1, ds / Math.max(d, 1e-3));
      col[k] = Math.max(col[k], (1 - doux(o.r * 0.95, o.r * (1.12 + 0.3 * amont) + 0.035, d)) * (0.72 + 0.28 * amont)); // plus épaisse côté amont, où l'eau bute
      if (ds > 0) { const l = o.r * (0.95 - 0.35 * ds / queue), v = o.r + ds * 0.3, fin = 1 - doux(queue * 0.35, queue, ds); // eau brassée juste derrière, puis deux rides qui s'ouvrent en V
        tr[k] = Math.max(tr[k], (1 - doux(l * 0.35, l * 1.15, Math.abs(dw))) * fin * 0.95, (1 - doux(0.02, 0.09, Math.abs(Math.abs(dw) - v))) * fin * 0.62); }
      ec[k] -= dw * Math.min(1, o.r * o.r / Math.max(d * d, 1e-4)) * (1 - doux(o.r * 2.5, o.r * 4, d)); // écoulement autour d'un cylindre
    } }
  for (let k = 0; k < W * H; k++) { D[k * 4] = col[k] * 255; D[k * 4 + 1] = tr[k] * 255; D[k * 4 + 2] = Math.min(1, Math.max(0, ec[k] + 0.5)) * 255; D[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const VS = /* glsl */`
attribute vec4 aFlot; // distance le long du torrent, écart au milieu, profondeur, pente
attribute vec2 aSens;
varying vec4 vFlot; varying vec2 vSens; varying vec3 vWorld;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vFlot = aFlot; vSens = aSens;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0); vWorld = worldPosition.xyz;
  vec4 mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition;
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <shadowmap_vertex>
}`;
const FS = /* glsl */`
uniform sampler2D uCourant; uniform sampler2D uVagues; uniform float uTemps; uniform float uLong; uniform float uHiver;
uniform vec3 uSoleil; uniform vec3 uSoleilCol; uniform vec3 uCielBas; uniform vec3 uCielHaut; uniform vec3 uTeinte; uniform vec3 color;
varying vec4 vFlot; varying vec2 vSens; varying vec3 vWorld;
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${BRUME_GLSL}
float hasard(vec2 p) { p = mod(p, 64.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hasard(i), hasard(i + vec2(1.0, 0.0)), f.x), mix(hasard(i + vec2(0.0, 1.0)), hasard(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float s = vFlot.x, prof = vFlot.z + (grain(vWorld.xz * 1.9) + 0.5 * grain(vWorld.xz * 4.7) - 0.75) * 0.075 * smoothstep(0.12, 0.0, vFlot.z), // rive en anses et en pointes
     T = uTemps * ${VITESSE.toFixed(2)};
  vec4 c = texture2D(uCourant, vec2(s / uLong, vFlot.y / ${(2 * LARGE).toFixed(2)} + 0.5));
  float w = vFlot.y + (c.b - 0.5) * 0.9; // les filets d'eau s'écartent devant une pierre et se referment derrière
  float vif = smoothstep(0.1, 0.5, vFlot.w);
  // rides emportées par le courant, étirées dans son sens, deux vitesses
  vec2 r = (texture2D(uVagues, vec2(w * 0.62, s * 0.24 - T * 0.24)).rg + 0.8 * texture2D(uVagues, vec2(w * 1.3 + 0.37, s * 0.55 - T * 1.35 * 0.55)).rg) * 2.0 - 1.8;
  vec2 trans = vec2(-vSens.y, vSens.x), g = (trans * r.x + vSens * r.y * 0.7) * (0.3 + 0.45 * vif + 0.35 * c.g);
  vec3 n = normalize(vec3(g.x + vSens.x * vFlot.w * 0.6, 1.0, g.y + vSens.y * vFlot.w * 0.6)), oeil = normalize(cameraPosition - vWorld);
  // écume : là où l'eau tombe, bute sur une pierre, se brasse derrière elle ou lèche la rive
  float e1 = grain(vec2(w * 7.0, s * 2.1 - T * 2.1)), e2 = grain(vec2(w * 15.0 + 9.0, s * 5.2 - T * 1.2 * 5.2)), ed = grain(vec2(w * 9.0, s * 8.0 - T * 0.35 * 8.0) + 0.6 * vec2(sin(uTemps * 1.7 + s * 6.0), cos(uTemps * 1.3 + w * 7.0)));
  float trou = grain(vec2(w * 2.3 + 20.0, s * 1.4)), chute = vif * mix(0.42, 1.0, smoothstep(0.25, 0.65, trou));
  float brin = e1 * 0.6 + e2 * 0.4, remous = ed * 0.55 + e2 * 0.45, bat = 0.5 + 0.5 * sin(uTemps * 2.3 + s * 5.0 + w * 4.0);
  float ecume = smoothstep(0.98 - chute * 0.62, 1.2 - chute * 0.62, brin + 0.06 * chute);
  ecume = max(ecume, smoothstep(0.86 - c.g * 0.62, 1.06 - c.g * 0.62, remous) * smoothstep(0.02, 0.2, c.g));
  ecume = max(ecume, smoothstep(0.5, 0.72, c.r * (0.7 + 0.3 * bat) + (remous - 0.5) * 0.9));
  ecume = max(ecume, smoothstep(0.80, 0.9, brin) * 0.5); // rares filets dans l'eau calme
  float rive = (1.0 - smoothstep(0.012, 0.05 + 0.03 * uHiver, prof + (e1 - 0.5) * 0.03)); ecume = max(ecume, rive * smoothstep(0.42, 0.6, remous + 0.18 * uHiver) * 0.75);
  float e3 = grain(vec2(w * 31.0, s * 13.0 - T * 13.0)), e4 = grain(vec2(w * 19.0 + 5.0, s * 19.0 - T * 0.6 * 19.0)); ecume *= mix(1.0, smoothstep(0.2, 0.62, e3 * 0.5 + e4 * 0.5 + ecume * 0.12), 0.8); // dentelle : l'écume est faite de fils et de trous, jamais d'un aplat
  float creux = smoothstep(0.02, 0.27, prof);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(oeil, n), 0.0), 5.0); vec3 rf = reflect(-oeil, n), ciel = mix(uCielBas, uCielHaut, clamp(rf.y * 1.3, 0.0, 1.0));
  float part = clamp(0.1 + fres * 1.3, 0.0, 0.6), ombre = mix(0.45, 1.0, getShadowMask());
  float eclat = pow(max(dot(n, normalize(uSoleil + oeil)), 0.0), 260.0) * 0.55;
  vec3 eau = mix(vec3(0.225, 0.262, 0.2), vec3(0.07, 0.112, 0.1), creux) * (0.84 + 0.42 * r.x + 0.16 * r.y); // brun-vert au bord, vert d'encre au creux
  vec3 col = mix(eau * uTeinte * ombre, ciel * mix(1.0, ombre, 0.6), part) + uSoleilCol * eclat * ombre;
  col = mix(col, vec3(0.6, 0.625, 0.585) * (0.74 + 0.36 * remous) * pow(uTeinte, vec3(0.55)) * mix(1.0, ombre, 0.62), ecume * 0.9);
  float a = max(mix(0.42, 0.9, creux) + 0.1 * part, ecume * 0.92) * smoothstep(-0.004, 0.018, prof + (e1 - 0.5) * 0.016) * smoothstep(0.0, 0.4, ${LARGE.toFixed(2)} - abs(vFlot.y));
  gl_FragColor = vec4(col, clamp(a + eclat * 0.4, 0.0, 0.97) * smoothstep(0.0, 1.2, s) * smoothstep(0.0, 1.2, uLong - s));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uBrume[1].rgb, brumeVue(vWorld, cameraPosition));
}`;

/** Ruban posé le long du cours ; `som` écrit un sommet. */
function ruban(c: Cours, N: number, som: (x: number, z: number, i: number, w: number) => void) {
  const I: number[] = [];
  for (let i = 0; i <= c.n; i++) for (let j = 0; j <= N; j++) { const w = (j / N * 2 - 1) * LARGE; som(c.pts[i].x - c.dir[i][1] * w, c.pts[i].z + c.dir[i][0] * w, i, w); if (i && j) { const q = i * (N + 1) + j; I.push(q - N - 2, q - N - 1, q - 1, q - N - 1, q, q - 1); } }
  return I;
}
export function torrent(c: Cours, obs: Obstacle[], hf: (x: number, z: number) => number, bruit: (x: number, z: number, k?: number) => number, o: TorrentIn = {}) {
  const out = new THREE.Group(), N = 18, sol: number[] = []; out.name = 'torrent'; const F = (l: number[], k: number) => new THREE.Float32BufferAttribute(l, k);
  { // lit : galets peints, sombres une fois mouillés, qui se perdent dans l'herbe de la rive
    const P: number[] = [], U: number[] = [], C: number[] = [], t = o.hiver ? [1.25, 1.28, 1.34] : [1, 0.95, 0.83];
    const I = ruban(c, N, (x, z, i, w) => { const h = hf(x, z), p = c.y[i] - h; sol.push(h); const k = (0.82 - 0.36 * doux(-0.05, 0.05, p)) * (0.86 + bruit(x * 1.9, z * 1.9, 122) * 0.28);
      P.push(x, h + 0.006, z); U.push(x / 0.8, z / 0.8); C.push(t[0] * k, t[1] * k, t[2] * k, doux(-0.03 - bruit(x * 1.7, z * 1.7, 131) ** 2 * 0.24, 0.01, p) * (1 - doux(LARGE - 0.35, LARGE - 0.05, Math.abs(w)))); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', F(P, 3)); g.setAttribute('uv', F(U, 2)); g.setAttribute('color', F(C, 4)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: o.galets || null, vertexColors: true, transparent: true, depthWrite: false, gradientMap: E.toonRamp(), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.name = 'galets'; m.receiveShadow = true; m.renderOrder = -2; out.add(m);
  }
  const P: number[] = [], A: number[] = [], D: number[] = []; let q = 0;
  const I = ruban(c, N, (x, z, i, w) => { const k = Math.min(c.n, Math.max(0, Math.round(i + (bruit(w * 1.5 + 40, i * c.S * 0.7, 133) - 0.5) * 11))), h = c.y[k]; // chute en ligne brisée, jamais une marche droite
    P.push(x, h, z); A.push(i * c.S, w, h - sol[q++], c.pente[k]); D.push(c.dir[i][0], c.dir[i][1]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aFlot', F(A, 4)); g.setAttribute('aSens', F(D, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ name: 'torrent', lights: true, transparent: true, depthWrite: false, vertexShader: VS, fragmentShader: FS, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    color: { value: null }, uCourant: { value: carteDuCourant(c.long, obs) }, uVagues: { value: o.vagues || null }, uTemps: EAU_TEMPS, uBrume: { value: BRUME }, uBruit: { value: BRUIT }, uQualite: { value: QUALITE }, uLong: { value: c.long }, uHiver: { value: o.hiver ? 1 : 0 },
    uSoleil: { value: (o.soleil || new THREE.Vector3(-0.55, 0.62, -0.56)).clone().normalize() }, uSoleilCol: { value: new THREE.Color(0xfff1dc) }, uCielBas: { value: new THREE.Color(0x6f7b78) }, uCielHaut: { value: new THREE.Color(0x4a585d) }, uTeinte: { value: new THREE.Color(0xffffff) } } }); // les cinq dernières : heure de la journée (ambiance3d.ts)
  const e = new THREE.Mesh(g, m); e.name = 'eau'; e.receiveShadow = true; e.renderOrder = -1; out.add(e); return out;
}
