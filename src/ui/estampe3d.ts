/* Kenbu – style « estampe à l'encre » du paysage PC (choix d'Hervé le 16/12/2026, maquette B) : ombrage en aplats (3 tons),
   contour à l'encre sur les rochers et les pins, palette washi claire et sourde, brume blanche au loin, sol à grain de papier.
   Objets dessinés par le code : rochers taillés à strates, pins japonais tordus, bambous à nœuds avec feuilles, roseaux et massettes,
   nénuphars, touffes d'herbe (un seul appel de dessin). Affichage PC seulement. */
import { herbesDeSaison, matiereNeige } from './saisons';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type G = THREE.BufferGeometry;
function h2(i: number, j: number, k = 0) { let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x: number, z: number, k = 0) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = h2(i, j, k), b = h2(i + 1, j, k), c = h2(i, j + 1, k), d = h2(i + 1, j + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
const n3 = (x: number, y: number, z: number, k = 0) => (vn(x, y, k) + vn(y, z, k + 1) + vn(z, x, k + 2)) / 3;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rng(seed: number) { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** Palette de l'estampe : tons washi, gris d'encre, verts sourds ; le rouge bengara reste aux pions et aux zones. */
export const INK = {
  rockA: 0x6f6d67, rockB: 0x43423f, rockC: 0x94908a, moss: 0x66704f, bark: 0x332e2a, pine: 0x3a4637, pineTop: 0x56654f,
  culm: 0x8f9870, culmNode: 0x545a40, leaf: 0x45553b, leaf2: 0x5e6d51, reed: 0x948c66, cattail: 0x52402f, pad: 0x67755a,
  grass: [0x858b62, 0x90926b, 0x767e5a], flower: [0xd9d2c2, 0x8f4536], fog: 0xefe9dc, bg: 0xcfc6b0, water: 0x76857f, line: 0x1d1a17,
  sun: 0xfff3e2, sunI: 2.7, hemiS: 0xeee8da, hemiG: 0x6e6450, hemiI: 1.35, exposure: 1.05,
};
/** Couleur du sol : verts et gris désaturés, un peu éclaircis (papier). */
export function inkGround(c: THREE.Color) { const h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return c.setHSL(h.h, h.s * 0.6, Math.min(0.6, h.l * 1.02 + 0.03)); }

function faceColors(g: G, f: (ny: number, x: number, y: number, z: number) => THREE.Color) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, i + k);
    e1.subVectors(v[1], v[0]); e2.subVectors(v[2], v[0]); const nn = e1.cross(e2).normalize();
    const c = f(nn.y, (v[0].x + v[1].x + v[2].x) / 3, (v[0].y + v[1].y + v[2].y) / 3, (v[0].z + v[1].z + v[2].z) / 3);
    for (let k = 0; k < 3; k++) { a[(i + k) * 3] = c.r; a[(i + k) * 3 + 1] = c.g; a[(i + k) * 3 + 2] = c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
function solid(g: G, c: number | THREE.Color, k = 1) {
  g = g.index ? g.toNonIndexed() : g;
  const cc = (c instanceof THREE.Color ? c.clone() : new THREE.Color(c)).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g;
}

/** Rocher taillé : bloc facetté à strates, mousse sur le dessus. tall : étirement en hauteur. */
export function rock(x: number, y: number, z: number, s: number, seed: number, tall = 1) {
  const r = rng(seed * 977 + 3);
  let g: G = new THREE.IcosahedronGeometry(1, 2); g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, sx = 0.8 + r() * 0.5, sz = 0.7 + r() * 0.5, rot = r() * 6.28, off = r() * 50;
  for (let i = 0; i < p.count; i++) {
    let px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
    const d = 1 + (n3(px * 1.6 + off, py * 1.6, pz * 1.6) - 0.5) * 0.9 + (n3(px * 4 + off, py * 4, pz * 4, 5) - 0.5) * 0.25;
    px *= d * sx; py *= d * tall; pz *= d * sz;
    py = Math.round(py * 7) / 7 * 0.35 + py * 0.65; // gradins : strates
    if (py < -0.15) py = -0.15 - (py + 0.15) * 0.1;
    const c = Math.cos(rot), sn = Math.sin(rot);
    p.setXYZ(i, (px * c - pz * sn) * s + x, (py + 0.15) * s + y, (px * sn + pz * c) * s + z);
  }
  const A = new THREE.Color(INK.rockA), B = new THREE.Color(INK.rockB), C = new THREE.Color(INK.rockC), M = new THREE.Color(INK.moss), t = new THREE.Color();
  return faceColors(g, (ny, fx, fy, fz) => {
    const band = Math.sin(fy * 9 / s + off) * 0.5 + 0.5;
    t.copy(A).lerp(B, band * 0.6 + (1 - ny) * 0.3).lerp(C, smooth(0.55, 0.9, ny) * 0.64);
    if (ny > 0.62 && n3(fx * 3, fy * 3, fz * 3, 9) > 0.42) t.lerp(M, 0.45);
    return t.clone().multiplyScalar(0.9 + h2(Math.floor(fx * 40), Math.floor(fz * 40)) * 0.18);
  });
}

/** Pin japonais tordu : tronc coudé, plateaux d'aiguilles en nuages. */
export function pine(x: number, y: number, z: number, s: number, seed: number) {
  const r = rng(seed * 31 + 7), parts: G[] = [];
  let px = x, py = y, pz = z, dx = (r() - 0.5) * 0.6, dz = (r() - 0.5) * 0.4;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) { pts.push(new THREE.Vector3(px, py, pz)); px += dx * 0.25 * s; py += 0.3 * s; pz += dz * 0.25 * s; dx = -dx * 0.8 + (r() - 0.5) * 0.6; dz += (r() - 0.5) * 0.3; }
  const curve = new THREE.CatmullRomCurve3(pts), trunk = new THREE.TubeGeometry(curve, 10, 0.06 * s, 6, false), tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) { // tronc plus fin vers le haut
    const t = Math.max(0, Math.min(1, (tp.getY(i) - y) / (1.2 * s))), cp = curve.getPoint(t);
    tp.setX(i, cp.x + (tp.getX(i) - cp.x) * (1.2 - t * 0.6)); tp.setZ(i, cp.z + (tp.getZ(i) - cp.z) * (1.2 - t * 0.6));
  }
  parts.push(solid(trunk, INK.bark));
  const D = new THREE.Color(INK.pine), T = new THREE.Color(INK.pineTop);
  [[0.95, 0.75], [0.7, 0.55], [1.0, 0.5], [0.55, 0.4], [0.82, 0.62]].forEach(([t, w], i) => {
    const cp = curve.getPoint(t), a = r() * 6.28, out = (i ? 0.35 : 0.1) * s, bx = cp.x + Math.cos(a) * out, bz = cp.z + Math.sin(a) * out, by = cp.y + (r() - 0.3) * 0.1 * s;
    if (i) parts.push(solid(new THREE.CylinderGeometry(0.02 * s, 0.03 * s, out, 4).rotateZ(Math.PI / 2).rotateY(-a).translate((cp.x + bx) / 2, (cp.y + by) / 2, (cp.z + bz) / 2), INK.bark));
    const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), gp = g.attributes.position;
    for (let k = 0; k < gp.count; k++) { const d = 1 + (n3(gp.getX(k) * 2 + i, gp.getY(k) * 2, gp.getZ(k) * 2) - 0.5) * 0.5; gp.setXYZ(k, gp.getX(k) * d, Math.max(-0.35, gp.getY(k)) * d, gp.getZ(k) * d); }
    g.scale(w * 0.55 * s, w * 0.2 * s, w * 0.45 * s); g.rotateY(a); g.translate(bx, by, bz);
    parts.push(faceColors(g, ny => D.clone().lerp(T, smooth(0.1, 0.9, ny))));
  });
  return mergeGeometries(parts, false)!;
}

/** Chaume de bambou à nœuds, bouquets de feuilles retombantes sur le haut. */
export function bambooCulm(x: number, y: number, z: number, h: number, seed: number) {
  const r = rng(seed * 13 + 1), parts: G[] = [], lean = (r() - 0.5) * 0.14, leanZ = (r() - 0.5) * 0.1, rad = 0.028 + r() * 0.016;
  const cul = new THREE.Color(INK.culm).multiplyScalar(0.85 + r() * 0.3), segs = Math.max(3, Math.round(h / 0.22));
  for (let i = 0; i < segs; i++) {
    const y0 = h * i / segs, y1 = h * (i + 1) / segs, ax = x + lean * y0, az = z + leanZ * y0, bx = x + lean * y1, bz = z + leanZ * y1;
    parts.push(solid(new THREE.CylinderGeometry(rad * 0.95, rad, y1 - y0 - 0.012, 6).translate((ax + bx) / 2, y + (y0 + y1) / 2, (az + bz) / 2), cul));
    parts.push(solid(new THREE.CylinderGeometry(rad * 1.25, rad * 1.25, 0.018, 6).translate(bx, y + y1, bz), INK.culmNode));
  }
  const nb = 3 + Math.floor(r() * 3);
  for (let j = 0; j < nb; j++) {
    const yy = h * (0.55 + 0.45 * j / nb), cx = x + lean * yy, cz = z + leanZ * yy;
    for (let k = 0; k < 8; k++) {
      const a = r() * 6.28, len = 0.22 + r() * 0.18, droop = 0.25 + r() * 0.55;
      parts.push(solid(new THREE.ConeGeometry(0.045, len, 3).scale(1, 1, 0.22).translate(0, len / 2, 0).rotateZ(-Math.PI / 2 + droop).rotateY(a).translate(cx, y + yy, cz), r() > 0.4 ? INK.leaf : INK.leaf2, 0.85 + r() * 0.3));
    }
  }
  return mergeGeometries(parts, false)!;
}

/** Tige ou feuille courbe, triangulaire et effilée, qui suit des points [x, y, z, rayon] ; teinte du pied à la pointe. */
function brin(pts: number[][], bas: THREE.Color, haut: THREE.Color, cotes = 3): G {
  const pos: number[] = [], col: number[] = [], n = pts.length - 1, c = new THREE.Color();
  const pt = (i: number, k: number) => { const [x, y, z, q] = pts[i], a = k / cotes * 6.2832; return [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < cotes; k++) {
    const A = pt(i, k), B = pt(i, k + 1), C = pt(i + 1, k), D = pt(i + 1, k + 1);
    for (const [p, t] of [[A, i], [C, i + 1], [B, i], ...(i < n - 1 || pts[n][3] > 0.001 ? [[B, i], [C, i + 1], [D, i + 1]] : [])] as [number[], number][]) { pos.push(...p); c.copy(bas).lerp(haut, t / n); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** Tête de massette : épi arrondi aux deux bouts, un peu irrégulier, avec sa petite pointe sèche. */
function massette(x: number, y: number, z: number, L: number, R: number, pencheX: number, pencheZ: number, k: number) {
  const prof = [[0, 0], [0.6, 0.03], [0.92, 0.1], [1, 0.35], [0.96, 0.7], [0.82, 0.9], [0.5, 0.98], [0.12, 1]].map(([q, h]) => new THREE.Vector2(Math.max(0.0001, q * R), h * L));
  const g = new THREE.LatheGeometry(prof, 8), pic = new THREE.ConeGeometry(R * 0.16, L * 0.55, 3).translate(0, L * 1.24, 0);
  const pose = (o: G) => o.rotateZ(-pencheX).rotateX(pencheZ).translate(x, y, z);
  return [solid(pose(g), INK.cattail, k), solid(pose(pic), INK.reed, 0.75)];
}
/** Part de la hauteur dont la cime d'un roseau se déplace au vent (comme `SOUPLE.roseaux` des touffes Meshy). */
const REED_SOUPLE = 0.045;
/** Roseaux (Hervé, 24/12/2026) : feuilles courbes de hauteurs variées, massettes arrondies, parfois une tige cassée. */
export function reed(x: number, y: number, z: number, h: number, seed: number) {
  const r = rng(seed * 17 + 5), parts: G[] = [], n = 9 + Math.floor(r() * 5);
  const petite = r() < 0.28 ? 0.7 : 1, pied = new THREE.Color(0x6f7350), sec = new THREE.Color(INK.reed);
  const tige = (hh: number, a: number, courbe: number, ox: number, oz: number, q: number, fin: number, kk: number) => {
    const p: number[][] = []; for (let i = 0; i <= 6; i++) { const t = i / 6, d = courbe * hh * t * t; p.push([x + ox + Math.cos(a) * d, y + hh * (t - Math.abs(courbe) * 0.35 * t * t * t), z + oz + Math.sin(a) * d, q + (fin - q) * t * t]); }
    parts.push(brin(p, pied.clone().multiplyScalar(kk), sec.clone().multiplyScalar(kk))); return p; };
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = 0.01 + r() * 0.06, hh = h * petite * (0.5 + r() * 0.6), kk = 0.8 + r() * 0.4, ox = Math.cos(a) * d, oz = Math.sin(a) * d;
    if (r() < 0.07) { // tige cassée : pliée à mi-hauteur, le bout retombe
      const c = hh * (0.4 + r() * 0.25), b = a + (r() - 0.5), L = hh * 0.5, px = x + ox * 1.3, pz = z + oz * 1.3, cc = sec.clone().multiplyScalar(kk * 0.9);
      parts.push(brin([[x + ox, y, z + oz, 0.011], [px, y + c, pz, 0.009]], pied.clone().multiplyScalar(kk), cc));
      parts.push(brin([[px, y + c, pz, 0.009], [px + Math.cos(b) * L * 0.5, y + c - L * 0.12, pz + Math.sin(b) * L * 0.5, 0.012], [px + Math.cos(b) * L * 0.85, y + c - L * 0.5, pz + Math.sin(b) * L * 0.85, 0]], cc, cc));
    } else tige(hh, a, 0.06 + r() * r() * 0.5, ox, oz, 0.012, 0, kk);
  }
  const m = r() > 0.45 ? 1 + Math.floor(r() * 2.4) : 0; // une à trois massettes, jamais à la même hauteur
  for (let i = 0; i < m; i++) {
    const a = r() * 6.28, d = i ? 0.03 + r() * 0.06 : 0.01, hh = h * petite * (i ? 0.6 + r() * 0.35 : 0.95 + r() * 0.15), co = 0.03 + r() * 0.14, p = tige(hh, a, co, Math.cos(a) * d, Math.sin(a) * d, 0.0075, 0.0055, 0.85);
    const [tx, ty, tz] = p[6], L = 0.1 + r() * 0.05;
    parts.push(...massette(tx, ty - 0.01, tz, L, 0.0145 + r() * 0.004, Math.cos(a) * co * 1.6, Math.sin(a) * co * 1.6, 0.85 + r() * 0.35));
  }
  const g = mergeGeometries(parts, false)!, p = g.attributes.position, v = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, (p.getY(i) - y) / h); v[i] = t * t * h * REED_SOUPLE; } // le pied ne bouge pas
  g.setAttribute('vent', new THREE.BufferAttribute(v, 1)); return g;
}
/** Réunit des objets dessinés par le code ; ceux qui ne bougent pas au vent reçoivent un balancement nul. */
export function fusion(l: G[]) {
  l.forEach(g => { if (!g.attributes.vent) g.setAttribute('vent', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); });
  return mergeGeometries(l, false)!;
}
export function lilyPad(x: number, y: number, z: number, s: number, seed: number) {
  return solid(new THREE.CircleGeometry(s, 10, 0.4, 5.6).rotateX(-Math.PI / 2).rotateY(h2(seed, 3) * 6).translate(x, y, z), INK.pad, 0.8 + h2(seed, 4) * 0.4);
}

/** Nénuphars peints (image Gemini d'Hervé, 20/12/2026, src/assets/sols/nenuphars.webp) : 6 massifs découpés, rangés en 3 × 2,
 *  posés à plat sur l'eau du marais, jamais au centre d'une case. Remplacent les nénuphars dessinés par le code (lilyPad). */
export const NEN_TAILLE = [0.94, 0.99, 1, 0.88, 0.98, 0.69];
export interface Nenuphar { x: number; y: number; z: number; /** diamètre */ d: number; rot: number; /** massif (0 à 5) */ i: number }
export function nenuphars(list: Nenuphar[], tex: THREE.Texture) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  list.forEach((n, k) => {
    const i = ((n.i % 6) + 6) % 6, s = n.d / 2 * NEN_TAILLE[i], c = Math.cos(n.rot), si = Math.sin(n.rot), col = i % 3, row = Math.floor(i / 3);
    const u0 = col / 3, u1 = (col + 1) / 3, v1 = 1 - row / 2, v0 = 1 - (row + 1) / 2;
    for (const [a, b, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
      const lx = a * s, lz = -b * s; pos.push(n.x + lx * c - lz * si, n.y, n.z + lx * si + lz * c); uv.push(u, v); nor.push(0, 1, 0); }
    const o = k * 4; idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp(), alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.name = 'nenuphars'; m.receiveShadow = false; m.renderOrder = 1; return m; // sans ombre portée : à l'ombre d'une colline, ils devenaient noirs
}

let ramp: THREE.DataTexture | null = null;
/** Trois tons d'ombre, sans dégradé : l'aplat de l'estampe. */
export function toonRamp() {
  if (ramp) return ramp;
  const d = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 235, 235, 235, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true; return ramp;
}
export const inkMat = (transparent = false) => matiereNeige(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), transparent }));
/** Balancement au vent des objets réunis par `fusion` : la même vague que les touffes Meshy (`balancer` dans ombres3d.ts) ; immobile quand l'heure du vent n'avance pas. */
function auVent<M extends THREE.Material>(m: M): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); sh.uniforms.uVent = WIND.uTime;
    sh.vertexShader = 'uniform float uVent;\nattribute float vent;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float ph = position.x * .9 - position.z * .5, bh = sin( uVent * 1.05 - ph ) * .6 + sin( uVent * .61 - ph * 1.7 ) * .4 + .2;
    transformed.xz += ( vec2( .92, -.38 ) * bh + vec2( sin( uVent * 2.7 + position.x * 9. ), cos( uVent * 2.3 + position.z * 9. ) ) * .22 ) * vent; }`); };
  m.customProgramCacheKey = () => cle + '|roseaux'; return m;
}
let ombreVent: THREE.MeshDepthMaterial | null = null;
/** Objets réunis par `fusion`, posés dans le décor : ombre portée qui suit le vent. */
export function planteEncre(g: G, transparent = false) {
  const m = new THREE.Mesh(g, auVent(inkMat(transparent))); m.castShadow = m.receiveShadow = true;
  m.customDepthMaterial = ombreVent ||= auVent(new THREE.MeshDepthMaterial()); return m;
}

/** Touffes d'herbe instanciées (un seul appel de dessin). place() renvoie [x, y, z, échelle] ou null. */
export function grass(count: number, place: (r: () => number) => [number, number, number, number] | null, seed = 1, tones: number[] = INK.grass) {
  const blades: G[] = [];
  for (let i = 0; i < 5; i++) blades.push(new THREE.ConeGeometry(0.014, 0.1, 2).translate(0, 0.05, 0).rotateZ((i % 2 ? 1 : -1) * 0.25).rotateY(i / 5 * Math.PI + 0.3));
  const mesh = new THREE.InstancedMesh(mergeGeometries(blades, false)!, new THREE.MeshToonMaterial({ gradientMap: toonRamp() }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), r = rng(seed);
  let n = 0;
  for (let i = 0; i < count * 3 && n < count; i++) {
    const p = place(r); if (!p) continue;
    if (vn(p[0] * 0.9, p[2] * 0.9, 21) < 0.38 + r() * 0.25) continue; // touffes groupées, sol visible entre elles
    e.set((r() - 0.5) * 0.2, r() * 6.28, (r() - 0.5) * 0.2); q.setFromEuler(e);
    const s = p[3] * (0.7 + r() * 0.7); m.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(s, s * (0.8 + r() * 0.6), s)); mesh.setMatrixAt(n, m);
    const fl = r() < 0.015;
    c.set(fl ? INK.flower[Math.floor(r() * INK.flower.length)] : tones[Math.floor(r() * tones.length)]).multiplyScalar(fl ? 1 : 0.85 + r() * 0.3); mesh.setColorAt(n, c);
    n++;
  }
  mesh.count = n; mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'grass';
  return mesh;
}

/** Contour à l'encre (coque inversée, faces arrière noires un peu gonflées). */
export function inkOutline(g: G, w = 0.016) {
  const base = g.clone(); ['color', 'uv', 'normal'].forEach(a => base.hasAttribute(a) && base.deleteAttribute(a));
  const m = mergeVertices(base, 1e-4); m.computeVertexNormals();
  const p = m.attributes.position, n = m.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  const mesh = new THREE.Mesh(m, new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide })); mesh.name = 'ink';
  return mesh;
}

const canvas = (S: number) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = S; return c; };
/** Grain de papier et coups de pinceau légers, multipliés par les couleurs du sol. Sans navigateur (tests) : pas de texture. */
export function paperTex(seed = 1) {
  const cv = canvas(512); if (!cv) return null;
  const S = 512, c = cv.getContext('2d'); if (!c) return null;
  const r = rng(seed);
  c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const x = r() * S, y = r() * S, l = 10 + r() * 18, a = -0.5 + (r() - 0.5) * 0.9, v = Math.floor(200 + r() * 55);
    c.strokeStyle = `rgba(${v},${v},${v},0.35)`; c.lineWidth = 1 + r() * 3; c.lineCap = 'round';
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); c.stroke(); }
  }
  const id = c.getImageData(0, 0, S, S); for (let i = 0; i < id.data.length; i += 4) { const k = (r() - 0.5) * 22; id.data[i] += k; id.data[i + 1] += k; id.data[i + 2] += k; } c.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Sol de l'estampe : aplats et grain de papier. */
export function groundMat(repeatX: number, repeatZ: number) {
  const t = paperTex(4); if (t) t.repeat.set(repeatX, repeatZ);
  return new THREE.MeshToonMaterial({ vertexColors: true, map: t, gradientMap: toonRamp() });
}

/** Nappes de brume : plans transparents bruités, vides au-dessus du champ de bataille (ellipse rx × rz autour de cx, cz).
 *  Un seul dessin pour toutes les nappes : leurs images côte à côte dans une même toile, de la plus basse à la plus haute. */
export function fogLayers(cx: number, cz: number, rx: number, rz: number, W: number, D: number, ys: number[], seed = 3) {
  const out = new THREE.Group(); out.name = 'fog';
  const S = 256, N = ys.length, cv = canvas(S), c = cv?.getContext('2d'); if (!cv || !c || !N) return out;
  cv.width = S * N; const plans: G[] = [];
  ys.forEach((y, li) => {
    const id = c.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const wx = cx + (i / S - 0.5) * W, wz = cz + (j / S - 0.5) * D, e = Math.hypot((wx - cx) / rx, (wz - cz) / rz);
      const f = vn(wx * 0.35 + li * 7, wz * 0.5, seed + li) * 0.6 + vn(wx * 1.1, wz * 1.3, seed + 9 + li) * 0.4;
      const k = (j * S + i) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255; id.data[k + 3] = smooth(0.95 + li * 0.08, 1.5 + li * 0.15, e) * smooth(0.3, 0.75, f) * 0.85 * 255;
    }
    c.putImageData(id, li * S, 0);
    const g = new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(cx, y, cz), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (li + 0.01 + uv.getX(k) * 0.98) / N); // un peu en retrait : la nappe voisine ne déborde pas
    plans.push(g);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(mergeGeometries(plans, false)!, new THREE.MeshBasicMaterial({ map: t, color: INK.fog, transparent: true, depthWrite: false, fog: false, opacity: 0.85 }));
  m.renderOrder = 5; m.raycast = () => {}; out.add(m);
  return out;
}
/** Voiles de brume posés sur les cases de marais : un seul dessin pour tous, retournés d'une case à l'autre pour varier. */
export function wisps(at: [number, number, number][], seed: number) {
  const S = 128, cv = canvas(S), c = cv?.getContext('2d'); if (!cv || !c || !at.length) return null;
  const id = c.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const e = Math.hypot((i / S - 0.5) * 2, (j / S - 0.5) * 2.6), a = (1 - smooth(0.3, 1, e)) * smooth(0.25, 0.8, vn(i / 18, j / 14, seed)) * 0.3; const k = (j * S + i) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255; id.data[k + 3] = a * 255; }
  c.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const g = mergeGeometries(at.map(([x, y, z], i) => { const p = new THREE.PlaneGeometry(2.2, 1.6), uv = p.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, i & 1 ? 1 - uv.getX(k) : uv.getX(k), i & 2 ? 1 - uv.getY(k) : uv.getY(k));
    return p.rotateX(-Math.PI / 2).translate(x, y, z); }), false)!;
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: INK.fog, transparent: true, depthWrite: false }));
  m.renderOrder = 4; m.raycast = () => {}; m.name = 'brume'; return m;
}

/** Lumière de l'estampe (grand écran) ou lumière d'origine (tant que le paysage n'est pas prêt). */
export interface LightSet { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; renderer: THREE.WebGLRenderer; base: { sun: number; sunI: number; hs: number; hg: number; hi: number; exp: number } }
export function lightSet(renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight): LightSet {
  return { sun, hemi, renderer, base: { sun: sun.color.getHex(), sunI: sun.intensity, hs: hemi.color.getHex(), hg: hemi.groundColor.getHex(), hi: hemi.intensity, exp: renderer.toneMappingExposure } };
}
export function applyInkLight(L: LightSet, on: boolean) {
  const b = L.base;
  L.sun.color.set(on ? INK.sun : b.sun); L.sun.intensity = on ? INK.sunI : b.sunI;
  L.hemi.color.set(on ? INK.hemiS : b.hs); L.hemi.groundColor.set(on ? INK.hemiG : b.hg); L.hemi.intensity = on ? INK.hemiI : b.hi;
  L.renderer.toneMappingExposure = on ? INK.exposure : b.exp;
}

// ---------------------------------------------------------------- herbes hautes au vent
/** Herbe sèche, jaune paille (Hervé, 20/12/2026 : pour bien distinguer la plaine des bambous et des marais). */
export const SECHE = [0xb8a565, 0xc6b072, 0xa6935a, 0xd0bb7c, 0x9f9a5e];
/** Massifs verts (arène : touffes de végétation entre les cases et autour). */
export const VERTE = [0x5f6e3e, 0x6e7c48, 0x56643a, 0x7d8650];
/** Heure du vent (secondes), partagée par toutes les herbes hautes : avancée par la boucle de rendu (PC, 24 images/s). */
export const WIND = { uTime: { value: 0 } };
/** Pions dans les herbes du plateau (x, z, rayon, force) : elles s'écartent sous leurs pas (Hervé, 23/12/2026). */
export const PAS_MAX = 12;
export const PAS = { value: Array.from({ length: PAS_MAX }, () => new THREE.Vector4()) };
/** Herbes hautes au vent (demande d'Hervé le 20/12/2026, comme dans Wartales) : touffes de brins courbés, foncés au pied, clairs
 *  à la pointe ; le vent les couche par vagues qui traversent le champ (rafales) et les fait frémir. Le pied ne bouge pas.
 *  Un seul appel de dessin ; le mouvement est calculé par la carte graphique (rien à refaire à chaque image).
 *  place() renvoie [x, y, z, hauteur] ou null. */
export function tallGrass(count: number, place: (r: () => number) => [number, number, number, number] | null, seed = 1, tones: number[] = herbesDeSaison(SECHE),
  /** Autres touffes dans le même dessin (au plus `count` essais). */ plus?: { count: number; place: (r: () => number) => [number, number, number, number] | null; seed: number; tones: number[] },
  /** brins par touffe et étages par brin : moins hors du champ, où l'herbe est basse et loin */ N = 9, S = 4) {
  const blades: G[] = [], r0 = rng(seed * 7 + 1);
  for (let i = 0; i < N; i++) { // brins de hauteur 1 (mis à l'échelle par touffe), courbés vers l'extérieur
    const a = i / N * Math.PI * 2 + r0() * 0.6, lean = 0.12 + r0() * 0.22, h = 0.65 + r0() * 0.35, w = (0.03 + r0() * 0.015) * (N < 9 ? 1.5 : 1), ox = (r0() - 0.5) * 0.08, oz = (r0() - 0.5) * 0.08;
    // points partagés d'un étage à l'autre et pointe en un seul triangle : 9 points par brin au lieu de 24, donc 2,7 fois moins de calculs de vent
    const pos: number[] = [], col: number[] = [], ix: number[] = [], px = -Math.sin(a), pz = Math.cos(a);
    for (let s = 0; s <= S; s++) {
      const t = s / S, x = ox + Math.cos(a) * lean * t * t, z = oz + Math.sin(a) * lean * t * t, lw = s < S ? w * (1 - t * 0.92) : 0, k = 0.5 + 0.6 * t;
      for (const sd of s < S ? [-1, 1] : [0]) { pos.push(x + px * lw * sd, h * t, z + pz * lw * sd); col.push(k, k, k); }
      if (s < S) { const i = s * 2; ix.push(...(s < S - 1 ? [i, i + 2, i + 3, i, i + 3, i + 1] : [i, i + 2, i + 1])); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    blades.push(g);
  }
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND.uTime; sh.uniforms.uPas = PAS;
    sh.vertexShader = `uniform float uTime; uniform vec4 uPas[${PAS_MAX}];\n` + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        float ih = length( instanceMatrix[1].xyz );
      #else
        float ih = 1.0;
      #endif
      vec2 wp = ( modelMatrix * mvPosition ).xz;
      float kh = clamp( position.y, 0.0, 1.0 ); kh *= kh;
      // vagues de vent qui traversent le champ (de gauche à droite, un peu vers le fond), et frémissement des brins
      float band = sin( dot( wp, vec2( 0.55, -0.22 ) ) * 0.9 - uTime * 1.35 );
      float gust = 0.35 + 0.65 * smoothstep( -0.2, 1.0, band );
      float flutter = sin( uTime * 4.3 + wp.x * 3.1 + wp.y * 2.3 ) * 0.25 + sin( uTime * 2.2 + wp.x * 1.7 - wp.y * 2.9 ) * 0.2;
      mvPosition.xz += vec2( 0.92, -0.38 ) * kh * ih * ( gust * 0.42 + flutter * 0.18 );
      mvPosition.y -= kh * ih * gust * 0.12;
      vec2 ecart = vec2( 0.0 );
      for ( int i = 0; i < ${PAS_MAX}; i ++ ) { if ( uPas[i].w > 0.0 ) { vec2 d = wp - uPas[i].xy; float l = length( d ); ecart += d / max( l, 0.02 ) * uPas[i].w * ( 1.0 - smoothstep( uPas[i].z * 0.5, uPas[i].z, l ) ); } }
      mvPosition.xz += ecart * kh * ih * 0.8; mvPosition.y -= kh * ih * min( 1.0, length( ecart ) ) * 0.6;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => 'kenbu-tallgrass';
  const mesh = new THREE.InstancedMesh(mergeGeometries(blades, false)!, mat, count + (plus?.count || 0));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  let n = 0;
  const semer = (count: number, place: (r: () => number) => [number, number, number, number] | null, r: () => number, tones: number[]) => { const max = n + count; for (let i = 0; i < count * 3 && n < max; i++) {
    const p = place(r); if (!p) continue;
    e.set((r() - 0.5) * 0.15, r() * 6.28, (r() - 0.5) * 0.15); q.setFromEuler(e);
    const s = p[3] * (0.75 + r() * 0.5), wd = s * (0.8 + r() * 0.5);
    m.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(wd, s, wd)); mesh.setMatrixAt(n, m);
    c.set(tones[Math.floor(r() * tones.length)]).multiplyScalar(0.88 + r() * 0.24); mesh.setColorAt(n, c);
    n++;
  } };
  semer(count, place, rng(seed), tones); if (plus) semer(plus.count, plus.place, rng(plus.seed), plus.tones);
  mesh.count = n; mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'herbesHautes';
  mesh.frustumCulled = false; // le vent déplace les pointes au-delà de la boîte calculée
  mesh.raycast = () => {}; // le toucher passe à travers
  return mesh;
}
