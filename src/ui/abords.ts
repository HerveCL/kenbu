/* Abords du plateau (choix d'Hervé, 23/12/2026) : le terrain du champ de bataille continue tout autour, sans bord visible, avec un chemin qui
   passe derrière le torii et s'éloigne. Le lieu change d'une bataille à l'autre (`lieux.ts`) : temple, hameau, torrent.
   La caméra ne descend pas sous 25° : l'horizon ne se voit jamais, tout l'effort va dans ce qui est proche.
   Tout est placé par rapport au bord de la grille, pour qu'une grille plus grande garde le même paysage. Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as E from './estampe3d';
import { saisonOn } from './saisons';
import type { Lieu } from './lieux';
import type { ObjetKey, Pose } from './objets3d';
import type { TerrainKey } from '../engine/board';
type G = THREE.BufferGeometry;
export interface Cadre { cx: number; cz: number; demi: number; fond: number; devant: number }
const ad = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type P2 = [number, number];
// repère : x depuis le milieu du champ, z depuis sa dernière rangée (négatif = au-delà)
const CHEMIN: Record<Lieu, P2[][]> = {
  temple: [[[0, -0.4], [0, -1.7], [0.3, -2.8], [1.8, -3.9], [3.8, -4.1], [5, -4.7], [5.3, -5.6]], [[1.4, -3.7], [-1.6, -4.5], [-5, -4.6], [-8.5, -3.6], [-11.5, -1], [-13, 3], [-16, 8], [-19, 14]], [[-5, -4.6], [-8, -6.8], [-9, -10], [-13, -14], [-14, -20]]],
  hameau: [[[0, -0.4], [0, -1.7], [0.6, -3.2], [1.6, -4], [5, -4.4], [9, -4.6], [12, -2.6], [13.4, 1], [15.5, 5], [19, 10]], [[1.6, -4], [-2, -4.3], [-6, -4.2], [-10, -4.6], [-15, -4], [-26, -6]], [[1.9, -4.1], [2.6, -6.4], [3.4, -9.5], [3, -13], [5, -20]]],
  torrent: [[[0, -0.4], [0, -1.7], [1, -3.2], [3.6, -4.6], [7, -5.4], [10, -7.4], [11, -10], [14, -13]], [[1.4, -3.5], [-3, -4], [-6.4, -4.8], [-9.6, -5.2], [-14, -4.2], [-22, -5]]],
};
const EAU: P2[] = [[-3, -15], [-4.4, -11.5], [-6.6, -9], [-7.6, -6.8], [-7.8, -4.8], [-9.6, -2.4], [-11.6, 0], [-12, 3], [-14, 6], [-13.5, 10], [-16, 14]];
const TERRASSE: Record<Lieu, [number, number, number, number, number][]> = { // x, z, hauteur, demi-largeur, demi-profondeur
  temple: [[5.7, -6.6, 0.95, 2.9, 1.5]],
  hameau: [[-3.9, -6.3, 0.5, 2.2, 1.15], [5.6, -6.6, 0.6, 2.3, 1.2], [0.4, -8.4, 0.95, 1.9, 1.1], [10.6, -6.9, 0.8, 1.8, 1.1]],
  torrent: [],
};
const dseg = (x: number, z: number, l: P2[]) => { let m = 99; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], [bx, bz] = l[i + 1], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return m; };
const lisse = (l: P2[], n: number): P2[] => new THREE.CatmullRomCurve3(l.map(a => new THREE.Vector3(a[0], 0, a[1]))).getPoints(n).map(p => [p.x, p.z]);
/** Grille plus large que les 44 cases d'aujourd'hui : ce qui longe ses côtés s'écarte d'autant. */
const DEMI = 7.3, ecarter = (l: P2[], demi: number): P2[] => l.map(([x, z]) => [x + Math.sign(x) * Math.max(0, demi - DEMI) * ad(5, 9, Math.abs(x)), z]);

export function abordsDe(lieu: Lieu, b: Cadre, bruit: (x: number, z: number, k?: number) => number) {
  const chemins = CHEMIN[lieu].map(l => lisse(ecarter(l, b.demi), 40)), eau = lisse(ecarter(EAU, b.demi), 60);
  const loc = (X: number, Z: number): P2 => [X - b.cx, Z - b.fond];
  const chemin = (X: number, Z: number) => { const [x, z] = loc(X, Z); if (z > 6) return 99; return Math.min(...chemins.map(l => dseg(x, z, l))) + (bruit(X * 1.6, Z * 1.6, 41) - 0.5) * 0.3; };
  const riviere = (X: number, Z: number) => { if (lieu !== 'torrent') return 99; const [x, z] = loc(X, Z); return dseg(x, z, eau) + (bruit(X * 1.1, Z * 1.1, 42) - 0.5) * 0.5; };
  const pente = (X: number, Z: number) => { const [x, z] = loc(X, Z), u = -z, s = Math.abs(x) - b.demi;
    let h = ad(2, 13, u) * (lieu === 'hameau' ? 1.9 : 3.4) * (0.72 + bruit(X * 0.13, Z * 0.13, 43) * 0.6);
    h += ad(2.5, 11, s) * (0.5 + bruit(X * 0.15, Z * 0.15, 44) * 2.1) * (lieu === 'torrent' && x < 0 ? 0.35 : 1);
    h += Math.pow(bruit(X * 0.42, Z * 0.42, 45), 2) * 0.55 * ad(1.6, 4, Math.max(u, s, 0)); return h; };
  /** hauteur ajoutée ; nulle près des cases */
  const relief = (X: number, Z: number, dmin: number) => {
    const [x, z] = loc(X, Z); let h = pente(X, Z);
    if (z > 4) h += ad(1.5, 7, dmin) * (bruit(X * 0.3, Z * 0.3, 46) - 0.45) * 0.7; // devant : à peine ondulé
    const c = chemin(X, Z); h -= 0.13 * (1 - ad(0.25, 0.85, c));
    for (const [tx, tz, th, a, p] of TERRASSE[lieu]) h += (th - h) * (1 - ad(0.72, 1.35, Math.hypot((x - tx) / a, (z - tz) / p)));
    const r = riviere(X, Z); if (r < 3) h = h * ad(0.6, 3, r) + (h * 0.55 - 0.42) * (1 - ad(0.6, 3, r)) - 0.25 * (1 - ad(0.3, 1, r));
    return h * ad(1.15, 3, dmin);
  };
  const libre = (X: number, Z: number, m = 0.7) => { const [x, z] = loc(X, Z); return chemin(X, Z) > m && riviere(X, Z) > 1 + m * 0.5 && !TERRASSE[lieu].some(t => Math.hypot((x - t[0]) / t[3], (z - t[1]) / t[4]) < 1.05); };
  return { chemin, riviere, relief, libre, chemins, eau };
}
export type Abords = ReturnType<typeof abordsDe>;

// ---------- matières des bâtiments : chaume, bois, enduit, tuiles, pierre, dans une même image ----------
let atlas: THREE.Texture | null = null;
function image() {
  if (atlas || typeof document === 'undefined') return atlas; const S = 512, cv = document.createElement('canvas'); cv.width = S * 3; cv.height = S * 2; const c = cv.getContext('2d')!, r = E.rng(5);
  const tuile = (i: number, base: string, f: () => void) => { c.save(); c.translate(i % 3 * S, Math.floor(i / 3) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip(); c.fillStyle = base; c.fillRect(0, 0, S, S); f(); c.restore(); };
  const taches = (n: number, col: string, m: number) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = m * (0.4 + r()); const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); } };
  tuile(0, '#8f7c55', () => { for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(48,38,22,${0.1 + k % 2 * 0.07})`; c.fillRect(0, S - k * 60 - 12, S, 14); } for (let i = 0; i < 9000; i++) { const x = r() * S, y = r() * S, l = 14 + r() * 34, v = r(); c.strokeStyle = v < 0.45 ? 'rgba(58,46,28,.38)' : v < 0.8 ? 'rgba(198,176,124,.4)' : 'rgba(120,112,70,.35)'; c.lineWidth = 0.8 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 7, y + l); c.stroke(); } taches(16, 'rgba(92,104,58,.5)', 90); });
  tuile(1, '#6d523c', () => { for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(${r() < 0.5 ? '30,20,12' : '170,140,105'},${r() * 0.2})`; c.fillRect(k * 57, 0, 57, S); c.fillStyle = 'rgba(25,17,12,.8)'; c.fillRect(k * 57, 0, 3.5, S); } for (let i = 0; i < 1500; i++) { const x = r() * S, y = r() * S; c.strokeStyle = r() < 0.6 ? 'rgba(35,24,16,.3)' : 'rgba(180,150,115,.2)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + 30 + r() * 70); c.stroke(); } });
  tuile(2, '#c9bd9f', () => { taches(40, 'rgba(120,98,66,.22)', 110); taches(20, 'rgba(240,232,208,.3)', 90); const g = c.createLinearGradient(0, S * 0.6, 0, S); g.addColorStop(0, 'rgba(80,62,40,0)'); g.addColorStop(1, 'rgba(80,62,40,.5)'); c.fillStyle = g; c.fillRect(0, 0, S, S); });
  tuile(3, '#565b5e', () => { for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) { const x = i * 25.6, y = j * 36.6, g = c.createLinearGradient(x, 0, x + 25.6, 0), k = 0.82 + r() * 0.36; g.addColorStop(0, '#24282b'); g.addColorStop(0.45, `rgb(${112 * k},${117 * k},${117 * k})`); g.addColorStop(1, '#33383b'); c.fillStyle = g; c.fillRect(x, y, 25.6, 36.6); c.fillStyle = 'rgba(18,20,22,.75)'; c.fillRect(x, y + 32, 25.6, 4.6); } taches(9, 'rgba(96,104,66,.45)', 80); });
  tuile(4, '#8a877d', () => { for (let j = 0; j < 6; j++) { let x = -r() * 60; while (x < S) { const w = 60 + r() * 70, k = 0.8 + r() * 0.35; c.fillStyle = `rgb(${138 * k},${135 * k},${124 * k})`; c.fillRect(x + 3, j * 85.3 + 3, w - 6, 79); x += w; } } taches(30, 'rgba(70,76,48,.35)', 60); });
  tuile(5, '#d8cdb0', () => { taches(14, 'rgba(120,96,60,.25)', 120); c.fillStyle = '#4a3828'; for (let k = 0; k <= 4; k++) c.fillRect(k * 124, 0, 14, S); for (let k = 0; k <= 5; k++) c.fillRect(0, k * 99, S, 12); });
  atlas = new THREE.CanvasTexture(cv); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8; return atlas;
}
const M = { chaume: 0, bois: 1, enduit: 2, tuile: 3, pierre: 4, papier: 5 };
/** Fenêtres de papier éclairées de l'intérieur au crépuscule et la nuit (0 à 1, réglé par `ambiance3d.ts`). */
export const FENETRES = { value: 0 };
const uvs = (g: G, m: number, k = 1) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (m % 3 + 0.01 + u.getX(i) * 0.98) / 3, 1 - (Math.floor(m / 3) + 0.01 + (1 - u.getY(i)) * 0.98) / 2); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(k), 3)); return g.index ? g.toNonIndexed() : g; };
const bloc = (l: number, h: number, p: number, x: number, y: number, z: number, m: number, k = 1) => uvs(new THREE.BoxGeometry(l, h, p).translate(x, y, z), m, k);
/** Toit à quatre pans courbe : débord, pente galbée, coins relevés, épaisseur au bord. */
function toit(l: number, p: number, h: number, faite: number, ep: number, galbe: number, coin: number, m: number) {
  const N = 9, K = 10, po: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let c = 0; c < 4; c++) { const o = po.length / 3, w = c % 2 ? p : l, q = c % 2 ? l : p, fw = c % 2 ? 0.03 : faite, fq = c % 2 ? faite : 0.03;
    for (let j = -1; j <= N; j++) { const t = Math.max(0, j) / N; for (let i = 0; i <= K; i++) { const s = i / K * 2 - 1, a = s * (w + (fw - w) * t) / 2, d = (q + (fq - q) * t) / 2, y = h * Math.pow(t, galbe) + coin * Math.pow(Math.abs(s), 4) * (1 - t) ** 3 - (j < 0 ? ep : 0), ca = Math.cos(c * Math.PI / 2), sa = Math.sin(c * Math.PI / 2), dd = d - (j < 0 ? ep * 0.5 : 0);
      po.push(a * ca + dd * sa, y, -a * sa + dd * ca); uv.push(0.5 + a / Math.max(l, p) * 0.98, Math.max(0, t * 0.96 + 0.03 - (j < 0 ? 0.03 : 0))); } }
    for (let j = 0; j <= N; j++) for (let i = 0; i < K; i++) { const u = o + j * (K + 1) + i, v = u + K + 1; ix.push(u, u + 1, v, u + 1, v + 1, v); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return uvs(g, m);
}
function temple(): G[] {
  const o: G[] = [bloc(3.5, 0.3, 2.5, 0, 0.1, 0, M.pierre), bloc(3.1, 0.1, 2.1, 0, 0.36, 0, M.bois, 1.1), bloc(2.3, 0.75, 1.4, 0, 0.76, 0, M.enduit)];
  for (const x of [-1.4, -0.84, -0.28, 0.28, 0.84, 1.4]) for (const z of [-0.93, 0.93]) o.push(bloc(0.09, 0.8, 0.09, x, 0.78, z, M.bois, 1.15));
  for (const x of [-0.84, -0.28, 0.28, 0.84]) o.push(bloc(0.5, 0.62, 0.04, x, 0.72, 0.71, M.papier, 0.85));
  o.push(bloc(3, 0.1, 2, 0, 1.2, 0, M.bois, 0.9)); for (let i = 0; i < 9; i++) o.push(bloc(0.12, 0.12, 2.3, -1.4 + i * 0.35, 1.28, 0, M.bois, 0.8));
  o.push(toit(4.3, 3.2, 1.35, 1.9, 0.12, 1.45, 0.26, M.tuile).translate(0, 1.3, 0), bloc(2.05, 0.18, 0.2, 0, 2.72, 0, M.tuile, 0.8)); for (const s of [-1, 1]) o.push(bloc(0.14, 0.34, 0.24, s * 1.02, 2.79, 0, M.tuile, 0.7));
  for (let i = 0; i < 4; i++) o.push(bloc(1.1, 0.1, 0.22, 0, 0.3 - i * 0.1, 1.16 + i * 0.2, M.pierre, 1.05)); return o;
}
function ferme(i: number): G[] {
  const l = [2.1, 1.7, 1.9, 1.5][i % 4], o: G[] = [bloc(l + 0.16, 0.12, 1.36, 0, 0.03, 0, M.pierre), bloc(l, 0.72, 1.1, 0, 0.42, 0, M.enduit), bloc(l + 0.02, 0.26, 1.12, 0, 0.2, 0, M.bois, 0.85), bloc(l * 0.82, 0.06, 0.32, -0.05, 0.16, 0.7, M.bois, 1.25)];
  for (let k = 0; k <= 4; k++) for (const z of [-0.56, 0.56]) o.push(bloc(0.07, 0.75, 0.07, (k / 4 - 0.5) * l, 0.43, z, M.bois, 0.7));
  o.push(bloc(0.42, 0.52, 0.05, -l * 0.12, 0.42, 0.56, M.bois, 0.5), bloc(0.4, 0.3, 0.05, l * 0.3, 0.5, 0.56, M.papier));
  o.push(toit(l + 0.75, 1.9, 1.15, l * 0.55, 0.17, 0.92, 0.02, M.chaume).translate(0, 0.86, 0), bloc(l * 0.6, 0.12, 0.2, 0, 2.02, 0, M.chaume, 0.6)); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) o.push(uvs(new THREE.BoxGeometry(0.045, 0.42, 0.045).rotateX(s * 0.6).translate((k / 3 - 0.5) * l * 0.5, 2.04, s * 0.05), M.bois, 0.8)); return o;
}
const meule = () => [uvs(new THREE.ConeGeometry(0.3, 0.62, 12, 4).translate(0, 0.31, 0), M.chaume, 1.2), bloc(0.04, 0.85, 0.04, 0, 0.42, 0, M.bois)];

export function construire(lieu: Lieu, b: Cadre, a: Abords, hf: (x: number, z: number) => number) {
  const eau = a.eau, out = new THREE.Group(); out.name = 'abords'; out.userData.lieu = lieu; const obj: G[] = [], poses: Pose[] = [], S = saisonOn(), hiver = S === 'hiver', r = E.rng(77);
  const pos = (gs: G[], x: number, z: number, rot: number, s: number) => { const X = x + b.cx, Z = z + b.fond, y = hf(X, Z) - 0.03; gs.forEach(g => obj.push(g.scale(s, s, s).rotateY(rot).translate(X, y, Z))); };
  const lant = (x: number, z: number, h = 0.8) => { const X = x + b.cx, Z = z + b.fond; poses.push({ k: 'lanterne', x: X, y: hf(X, Z) - 0.03, z: Z, h, rot: 0.3 }); };
  const cloture = (l: P2[]) => { let av: [number, number, number] | null = null; for (const [x, z] of l) { const X = x + b.cx, Z = z + b.fond, y = hf(X, Z); obj.push(bloc(0.06, 0.5, 0.06, X, y + 0.2, Z, M.bois, 1.1)); if (av) for (const k of [0.18, 0.36]) { const d = Math.hypot(X - av[0], Z - av[2]); obj.push(uvs(new THREE.BoxGeometry(d, 0.035, 0.035).rotateZ(Math.atan2(y - av[1], d)).rotateY(-Math.atan2(Z - av[2], X - av[0])).translate((X + av[0]) / 2, (y + av[1]) / 2 + k, (Z + av[2]) / 2), M.bois, 1.2)); } av = [X, y, Z]; } };
  if (lieu === 'temple') {
    pos(temple(), 5.7, -6.7, -0.14, 0.88); const c = a.chemins[0]; // marches de pierre dans la montée
    for (let i = 24; i < c.length - 2; i++) for (const f of [0, 0.5]) { const [x, z] = c[i], [x2, z2] = c[i + 1], X = x + (x2 - x) * f + b.cx, Z = z + (z2 - z) * f + b.fond; obj.push(uvs(new THREE.BoxGeometry(0.78, 0.12, 0.2).rotateY(Math.atan2(x2 - x, z2 - z)).translate(X, hf(X, Z) + 0.03, Z), M.pierre, 1.05)); }
    [[-1.1, -2.6], [1.3, -4.9], [3.7, -4.9], [6.6, -4.9], [-5.6, -5.4]].forEach(p => lant(p[0], p[1]));
  } else if (lieu === 'hameau') {
    [[-4, -6.4, 0.2], [5.6, -6.7, -0.18], [0.4, -8.6, 0.08], [10.7, -7, -0.45]].forEach(([x, z, t], i) => pos(ferme(i), x, z, t, 1.05));
    [[-1.4, -5.8], [-0.8, -6.3], [7.9, -5.9]].forEach(([x, z]) => pos(meule(), x, z, 0, 1.1));
    cloture([[-7.4, -5], [-6.5, -5.1], [-5.6, -5.1], [-4.7, -5]]); cloture([[6.6, -5.2], [7.5, -5.3], [8.4, -5.3], [9.3, -5.2]]); lant(1.4, -3.2, 0.7);
  } else {
    const [x, z] = ecarter([[-7.75, -4.95]], b.demi)[0]; const X = x + b.cx, Z = z + b.fond, y = Math.max(hf(X - 1.6, Z), hf(X + 1.6, Z)); // pont de bois
    for (let i = 0; i < 17; i++) { const t = i / 16 - 0.5; obj.push(bloc(0.19, 0.06, 0.95, X + t * 3.4, y + 0.1 + (1 - 4 * t * t) * 0.32, Z, M.bois, 1.05 + (i % 3) * 0.12)); if (i % 4 === 0) for (const s of [-1, 1]) obj.push(bloc(0.07, 0.5, 0.07, X + t * 3.4, y + 0.32 + (1 - 4 * t * t) * 0.32, Z + s * 0.46, M.bois, 0.9)); if (i < 16) for (const s of [-1, 1]) obj.push(bloc(0.24, 0.05, 0.05, X + t * 3.4 + 0.1, y + 0.55 + (1 - 4 * t * t) * 0.32, Z + s * 0.46, M.bois, 1)); }
    lant(-5.4, -4.2); for (let i = 0; i < 46; i++) { const [ex, ez] = eau[Math.floor(r() * eau.length)], an = r() * 6.28, d = 0.75 + r() * 0.75, X = ex + Math.cos(an) * d + b.cx, Z = ez + Math.sin(an) * d + b.fond; if (a.chemin(X, Z) < 0.8 || Math.abs(X - b.cx) < b.demi + 1 && Z > b.fond - 1.4) continue; const h = 0.25 + r() * r() * 0.85; poses.push({ k: h > 0.6 ? 'dresse' : r() < 0.5 ? 'rochers' : 'rochers-petit', x: X, y: hf(X, Z) - h * 0.25, z: Z, h, rot: r() * 6.28 }); }
    const P: number[] = [], U: number[] = [], ix: number[] = [], L = 8; let long = 0;
    eau.forEach(([ex, ez], i) => { const n = eau[Math.min(eau.length - 1, i + 1)], p = eau[Math.max(0, i - 1)], dx = n[0] - p[0], dz = n[1] - p[1], l = Math.hypot(dx, dz) || 1, y = hf(ex + b.cx, ez + b.fond) + 0.24; long += l / 2;
      for (let j = 0; j <= L; j++) { const w = (j / L - 0.5) * 2.6; P.push(ex - dz / l * w + b.cx, y, ez + dx / l * w + b.fond); U.push(j / L, long); if (i && j) { const q = i * (L + 1) + j; ix.push(q - L - 2, q - 1, q - L - 1, q - L - 1, q - 1, q); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals();
    const eauMat = new THREE.MeshToonMaterial({ color: 0x587271, gradientMap: E.toonRamp(), side: THREE.DoubleSide, transparent: true, opacity: 0.92, forceSinglePass: true });
    eauMat.onBeforeCompile = sh => { // filets d'écume qui descendent avec le courant
      sh.uniforms.uTime = E.WIND.uTime; sh.vertexShader = 'varying vec2 vEau;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEau = uv;');
      sh.fragmentShader = 'varying vec2 vEau; uniform float uTime;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float t = uTime * .9, u = vEau.x * 11. + sin(vEau.y * 1.3) * .8, w = vEau.y * 1.9 - t;
          float f = sin(u * 3.1 + sin(w * .9) * 1.6) * (.6 + .4 * sin(w * 1.3 + u * .6)) * (.75 + .25 * sin(w * 4.7 - u * 1.9)), r = sin(u * 2.3 + w * .35) * sin(w * .8);
          diffuseColor.rgb *= 1. + .16 * r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .6, .57), smoothstep(.62, .95, f) * .5 + smoothstep(.34, .5, abs(vEau.x - .5) + .03 * sin(w * 3.)) * .45); }`); };
    eauMat.customProgramCacheKey = () => 'kenbu-torrent'; const m = new THREE.Mesh(g, eauMat); m.name = 'torrent'; m.receiveShadow = true; out.add(m);
  }
  if (obj.length) { obj.forEach(g => { if (!g.attributes.normal) g.computeVertexNormals(); }); const g = mergeGeometries(obj, false)!, mat = new THREE.MeshToonMaterial({ map: image(), vertexColors: true, gradientMap: E.toonRamp(), side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => { sh.uniforms.uFenetres = FENETRES; sh.fragmentShader = 'uniform float uFenetres;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vMapUv.x > .667 && vMapUv.y < .5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, .72, .2) * uFenetres;');
      if (hiver) { sh.vertexShader = 'varying float vH;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vH = normal.y;'); sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.82,.84), smoothstep(.3,.6,vH));'); } };
    mat.customProgramCacheKey = () => 'kenbu-abords' + hiver;
    const me = new THREE.Mesh(g, mat); me.name = 'batiments'; me.castShadow = me.receiveShadow = true; out.add(me, E.inkOutline(g, 0.014)); }
  out.traverse(o => { o.raycast = () => {}; }); return { group: out, poses };
}

/** Arbres du bois du fond : moins dans un pays qui a déjà ses montagnes, ses étangs ou sa forêt. */
const BOIS: Record<TerrainKey, number> = { plaine: 90, bambou: 45, colline: 40, riziere: 60 };
/** Ce que les plantations ont besoin de savoir du sol. */
export interface Sol { info(x: number, z: number): { h: number; dmin: number; near: { z: number; t: TerrainKey }; mount: number; marsh: number; bam: number }; bruit: (x: number, z: number, k?: number) => number }
/** Arbres, rochers et plantes autour du champ : chaque case du bord déborde au-dehors (forêt, rochers, roseaux), un bois monte sur la pente du
 *  fond, un sous-bois léger partout. Bas devant et sur les côtés, pour ne rien cacher. */
export function planter(lieu: Lieu, b: Cadre, a: Abords, { info, bruit }: Sol, pays: TerrainKey = 'plaine'): Pose[] {
  const out: Pose[] = [], pris: [number, number, number][] = [], P = E.rng(909);
  const place = (x: number, z: number, e: number) => { if (pris.some(p => Math.hypot(p[0] - x, p[1] - z) < (e + p[2]) / 2)) return false; pris.push([x, z, e]); return true; };
  const mettre = (k: ObjetKey, x: number, z: number, h: number, sous: number, o: Partial<Pose> = {}) => out.push({ k, x, y: info(x, z).h - sous, z, h, rot: P() * 6.28, ...o });
  for (let i = 0; i < 900; i++) {
    const x = b.cx + (P() - 0.5) * (2 * b.demi + 9), z = b.fond - 4 + P() * (b.devant - b.fond + 7), f = info(x, z);
    if (f.mount + f.marsh + f.bam > 0.05 || f.dmin < 1.25 || f.dmin > 3.6 || !a.libre(x, z, 0.8) || P() > (1 - ad(1.5, 3.4, f.dmin + (bruit(x * 0.8, z * 0.8, 53) - 0.5) * 1.8)) * 0.8 + 0.08) continue;
    const devant = z > f.near.z + 0.2;
    if (f.near.t === 'bambou') { const h = devant ? 0.35 + P() * 0.35 : 1.1 + P() * 0.9; if (place(x, z, h * 0.6)) mettre(devant ? 'cedre-loin' : P() < 0.5 ? 'cedre-jeune' : P() < 0.5 ? 'pin2' : 'pin3', x, z, h, 0.04); }
    else if (f.near.t === 'colline') { const h = 0.2 + P() * P() * (devant ? 0.35 : 0.8); if (place(x, z, h * 1.6)) mettre(h > 0.45 ? (P() < 0.5 ? 'rochers' : 'dresse') : 'rochers-petit', x, z, h, h * 0.3); }
    else if (f.near.t === 'riziere' && place(x, z, 0.5)) mettre(P() < 0.75 ? 'roseaux' : 'iris', x, z, 0.4 + P() * 0.25, 0.03);
  }
  for (let i = 0, n = 0, arbres = 0; i < 6000 && n < BOIS[pays]; i++) { // le bois : serré en lisière, clair ailleurs, jamais devant
    const x = b.cx + (P() - 0.5) * (46 + 2 * (b.demi - DEMI)), z = b.fond - 1 - Math.pow(P(), 0.75) * 15 + (Math.abs(x - b.cx) > b.demi + 3 ? P() * 10 : 0), f = info(x, z), u = b.fond - z;
    if (f.mount + f.marsh > 0.05 || f.dmin < 3.2 || !a.libre(x, z, 1) || bruit(x * 0.22, z * 0.22, 56) < (lieu === 'hameau' ? 0.58 : 0.44) - ad(8, 14, u) * 0.2) continue;
    const h = (1.5 + P() * 1.2) * (0.8 + ad(3, 11, u) * 0.45); if (!place(x, z, h * 0.5)) continue; n++;
    const t = P(), k: ObjetKey = u > 8 ? (t < 0.85 ? 'cedre-loin' : 'pin3') : t < 0.6 ? 'cedre-jeune' : t < 0.88 || arbres > 2 ? 'pin3' : (arbres++, 'arbre'); mettre(k, x, z, k === 'arbre' ? h * 0.85 : h, 0.06, { sx: 0.9 + P() * 0.2, sz: 0.9 + P() * 0.2, ...(u > 8 ? { loin: true, teinte: [0.6, 0.64, 0.62] as const } : {}) /* sans ombre reçue, plus sombre d'autant */ });
  }
  for (let i = 0, n = 0; i < 3000 && n < 120; i++) { // sous-bois et cailloux
    const x = b.cx + (P() - 0.5) * (2 * b.demi + 22), z = b.fond - 9 + P() * (b.devant - b.fond + 14), f = info(x, z); if (f.mount + f.marsh > 0.05 || f.dmin < 1.4 || !a.libre(x, z, 0.55) || bruit(x * 0.5, z * 0.5, 57) < 0.47) continue; n++; const t = P();
    if (t < 0.6) mettre('fougere-petite', x, z, 0.18 + P() * 0.14, 0.03, { sansTrait: true, teinte: saisonOn() === 'automne' ? [0.62, 0.42, 0.26] : [0.5, 0.5, 0.5] }); else if (t < 0.65) mettre('buisson', x, z, 0.25 + P() * 0.25, 0.03); else mettre('rochers-petit', x, z, 0.12 + P() * 0.22, 0.06);
  }
  return out;
}
