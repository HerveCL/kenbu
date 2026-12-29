/* Abords du plateau (choix d'Hervé, 23/12/2026) : le terrain du champ de bataille continue tout autour, sans bord visible, avec un chemin qui
   passe derrière le torii et s'éloigne. Le lieu change d'une bataille à l'autre (`lieux.ts`) : temple, hameau, torrent.
   La caméra ne descend pas sous 25° : l'horizon ne se voit jamais, tout l'effort va dans ce qui est proche.
   Tout est placé par rapport au bord de la grille, pour qu'une grille plus grande garde le même paysage. Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as E from './estampe3d';
import { saisonOn } from './saisons';
import { coursDuTorrent, pierresDuTorrent, torrent, type TorrentIn } from './torrent3d';
import type { Lieu } from './lieux';
import { barrage, construireBarriere, falaise, paroi, rivage, solDeKiyomi } from './barriereKiyomi';
import { construireFort, type Feu, DEBARCADERE, enceinte, flanc, rive, solDuLac } from './fortLac';
import type { ObjetKey, Pose } from './objets3d';
import type { TerrainKey } from '../engine/board';
type G = THREE.BufferGeometry;
export interface Cadre { cx: number; cz: number; demi: number; fond: number; devant: number }
const ad = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type P2 = [number, number];
// repère : x depuis le milieu du champ, z depuis sa dernière rangée (négatif = au-delà)
const CHEMIN: Record<Lieu, P2[][]> = {
  temple: [[[0, -0.4], [0, -1.7], [0.3, -2.8], [1.8, -3.6], [3.8, -3.5], [5.8, -2.5], [7.2, -1.4], [8.2, -0.5]], [[1.4, -3.7], [-1.6, -4.5], [-5, -4.6], [-8.5, -3.6], [-11.5, -1], [-13, 3], [-16, 8], [-19, 14]], [[-5, -4.6], [-8, -6.8], [-9, -10], [-13, -14], [-14, -20]]],
  hameau: [[[0, -0.4], [0, -1.7], [0.6, -3.2], [1.6, -4], [5, -4.4], [9, -4.6], [12, -2.6], [13.4, 1], [15.5, 5], [19, 10]], [[1.6, -4], [-2, -4.3], [-6, -4.2], [-10, -4.6], [-15, -4], [-26, -6]], [[1.9, -4.1], [2.6, -6.4], [3.4, -9.5], [3, -13], [5, -20]]],
  torrent: [[[0, -0.4], [0, -1.7], [1, -3.2], [3.6, -4.6], [7, -5.4], [10, -7.4], [11, -10], [14, -13]], [[1.4, -3.5], [-3, -3.6], [-5.4, -2.95], [-7.1, -2.65], [-8.75, -3.2], [-10.4, -3.75], [-14, -4.2], [-22, -5]]],
  fort: [[[0, -0.4], [0, -1.6], [-3, -1.55], [-6.5, -1.5], [-9.5, -0.4], [-13, 1.8], [-20, 5]], [DEBARCADERE, [7.8, 2.5], [9.1, 4.5], [12, 6.4], [20, 9.4]]],
  barriere: [[[0, -0.4], [0, -1.35], [3, -1.4], [5.9, -0.95], [7.7, 0.25], [8.45, -0.2], [8.95, -1.5], [9.6, -3], [11, -5.4], [13.4, -9], [17, -14]], [[0, -1.35], [-3, -1.3], [-6.5, -1.2], [-9.5, -0.2], [-13, 2], [-20, 5.5]]],
};
const EAU: P2[] = [[-3, -15], [-4.4, -11.5], [-6.6, -9], [-7.6, -6.8], [-8.2, -4.8], [-8.9, -2.8], [-11.2, -0.2], [-12, 3], [-14, 6], [-13.5, 10], [-16, 14]];
const TERRASSE: Record<Lieu, [number, number, number, number, number][]> = { // x, z, hauteur, demi-largeur, demi-profondeur
  temple: [[9.1, -2.1, 0.4, 2.5, 2.4]],
  hameau: [[-3.9, -6.3, 0.5, 2.5, 1.7], [5.6, -6.6, 0.6, 2.5, 1.7], [0.4, -8.8, 0.95, 2.3, 1.8], [10.6, -6.9, 0.8, 2.3, 1.8], [9.5, -1.9, 0.4, 2.3, 2]],
  torrent: [], fort: [], barriere: [],
};
const dseg = (x: number, z: number, l: P2[]) => { let m = 99; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], [bx, bz] = l[i + 1], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return m; };
const lisse = (l: P2[], n: number): P2[] => new THREE.CatmullRomCurve3(l.map(a => new THREE.Vector3(a[0], 0, a[1]))).getPoints(n).map(p => [p.x, p.z]);
/** Grille plus large que les 44 cases d'aujourd'hui : ce qui longe ses côtés s'écarte d'autant. */
const DEMI = 7.3, ecarter = (l: P2[], demi: number): P2[] => l.map(([x, z]) => [x + Math.sign(x) * Math.max(0, demi - DEMI) * ad(5, 9, Math.abs(x)), z]);
/** Le lac et son fort glissent d'un bloc quand la grille s'élargit. */
const plusLarge = (b: Cadre) => Math.max(0, b.demi - DEMI);

export function abordsDe(lieu: Lieu, b: Cadre, bruit: (x: number, z: number, k?: number) => number) {
  const chemins = CHEMIN[lieu].map(l => lisse(ecarter(l, b.demi), 40)), eau = lisse(ecarter(EAU, b.demi), 60), terrasses = TERRASSE[lieu].map(([x, ...t]) => [ecarter([[x, 0]], b.demi)[0][0], ...t]);
  const loc = (X: number, Z: number): P2 => [X - b.cx, Z - b.fond], auLac = (X: number, Z: number): P2 => [X - b.cx - plusLarge(b), Z - b.fond];
  const chemin = (X: number, Z: number) => { const [x, z] = loc(X, Z); if (z > 6) return 99; return Math.min(...chemins.map(l => dseg(x, z, l))) + (bruit(X * 1.6, Z * 1.6, 41) - 0.5) * 0.3; };
  /** distance au torrent ; au bord du lac, à sa rive (0,9 : les pieds dans l'eau) */
  const riviere = (X: number, Z: number) => { if (lieu === 'fort') { const [x, z] = auLac(X, Z); return enceinte(x, z) > -0.1 ? 99 : rive(x, z) + 0.9 + (bruit(X * 1.1, Z * 1.1, 71) - 0.5) * 0.55; } if (lieu === 'barriere') return rivage(...auLac(X, Z)) + 0.9 + (bruit(X * 1.1, Z * 1.1, 71) - 0.5) * 0.55; if (lieu !== 'torrent') return 99; const [x, z] = loc(X, Z); return dseg(x, z, eau) + (bruit(X * 1.1, Z * 1.1, 42) - 0.5) * 0.5; };
  const pente = (X: number, Z: number) => { const [x, z] = loc(X, Z), u = -z, s = Math.abs(x) - b.demi;
    let h = ad(2, 13, u) * (lieu === 'hameau' ? 1.9 : 3.4) * (0.72 + bruit(X * 0.13, Z * 0.13, 43) * 0.6);
    h += ad(2.5, 11, s) * (0.5 + bruit(X * 0.15, Z * 0.15, 44) * 2.1) * (lieu === 'torrent' && x < 0 ? 0.35 : 1);
    h += Math.pow(bruit(X * 0.42, Z * 0.42, 45), 2) * 0.55 * ad(1.6, 4, Math.max(u, s, 0)); return h; };
  /** hauteur ajoutée ; nulle près des cases */
  const relief = (X: number, Z: number, dmin: number) => {
    const [x, z] = loc(X, Z); let h = pente(X, Z);
    if (z > 4) h += ad(1.5, 7, dmin) * (bruit(X * 0.3, Z * 0.3, 46) - 0.45) * 0.7; // devant : à peine ondulé
    const c = chemin(X, Z); h -= 0.13 * (1 - ad(0.25, 0.85, c));
    for (const [tx, tz, th, a, p] of terrasses) h += (th - h) * (1 - ad(0.72, 1.35, Math.hypot((x - tx) / a, (z - tz) / p)));
    if (lieu === 'fort') return solDuLac(...auLac(X, Z), h, bruit) * ad(1.15, 1.9, dmin);
    if (lieu === 'barriere') return solDeKiyomi(...auLac(X, Z), h, bruit) * ad(1.15, 1.9, dmin);
    const r = riviere(X, Z); if (r < 3) h = h * ad(0.6, 3, r) + (h * 0.55 - 0.42) * (1 - ad(0.6, 3, r)) - 0.25 * (1 - ad(0.3, 1, r));
    return h * ad(1.15, 3, dmin);
  };
  const libre = (X: number, Z: number, m = 0.7) => { const [x, z] = loc(X, Z); if (lieu === 'fort' && enceinte(...auLac(X, Z)) > -m) return false; if (lieu === 'barriere' && (barrage(...auLac(X, Z)) < m || falaise(...auLac(X, Z)) > -0.6)) return false; return chemin(X, Z) > m && riviere(X, Z) > 1 + m * 0.5 && !terrasses.some(t => Math.hypot((x - t[0]) / t[3], (z - t[1]) / t[4]) < 1.05 + 0.2 * m); };
  /** terre à nu : le flanc de la levée du fort ; roche de la falaise à Kiyomi */
  const terre = (X: number, Z: number) => lieu === 'fort' ? flanc(...auLac(X, Z)) : lieu === 'barriere' ? paroi(...auLac(X, Z)) : 0;
  return { chemin, riviere, relief, libre, terre, chemins, eau };
}
export type Abords = ReturnType<typeof abordsDe>;

// ---------- matières des meules et des clôtures : chaume et bois, dans une même image ----------
let atlas: THREE.Texture | null = null;
function image() {
  if (atlas || typeof document === 'undefined') return atlas; const S = 512, cv = document.createElement('canvas'); cv.width = S * 2; cv.height = S; const c = cv.getContext('2d')!, r = E.rng(5);
  const tuile = (i: number, base: string, f: () => void) => { c.save(); c.translate(i * S, 0); c.beginPath(); c.rect(0, 0, S, S); c.clip(); c.fillStyle = base; c.fillRect(0, 0, S, S); f(); c.restore(); };
  const taches = (n: number, col: string, m: number) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = m * (0.4 + r()); const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); } };
  tuile(0, '#8f7c55', () => { for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(48,38,22,${0.1 + k % 2 * 0.07})`; c.fillRect(0, S - k * 60 - 12, S, 14); } for (let i = 0; i < 9000; i++) { const x = r() * S, y = r() * S, l = 14 + r() * 34, v = r(); c.strokeStyle = v < 0.45 ? 'rgba(58,46,28,.38)' : v < 0.8 ? 'rgba(198,176,124,.4)' : 'rgba(120,112,70,.35)'; c.lineWidth = 0.8 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 7, y + l); c.stroke(); } taches(16, 'rgba(92,104,58,.5)', 90); });
  tuile(1, '#6d523c', () => { for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(${r() < 0.5 ? '30,20,12' : '170,140,105'},${r() * 0.2})`; c.fillRect(k * 57, 0, 57, S); c.fillStyle = 'rgba(25,17,12,.8)'; c.fillRect(k * 57, 0, 3.5, S); } for (let i = 0; i < 1500; i++) { const x = r() * S, y = r() * S; c.strokeStyle = r() < 0.6 ? 'rgba(35,24,16,.3)' : 'rgba(180,150,115,.2)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + 30 + r() * 70); c.stroke(); } });
  atlas = new THREE.CanvasTexture(cv); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8; return atlas;
}
const M = { chaume: 0, bois: 1 };
const uvs = (g: G, m: number, k = 1) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (m + 0.01 + u.getX(i) * 0.98) / 2, 0.01 + u.getY(i) * 0.98); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(k), 3)); return g.index ? g.toNonIndexed() : g; };
const bloc = (l: number, h: number, p: number, x: number, y: number, z: number, m: number, k = 1) => uvs(new THREE.BoxGeometry(l, h, p).translate(x, y, z), m, k);
const meule = () => [uvs(new THREE.ConeGeometry(0.3, 0.62, 12, 4).translate(0, 0.31, 0), M.chaume, 1.2), bloc(0.04, 0.85, 0.04, 0, 0.42, 0, M.bois)];

/** Hauteur du bout du tablier dans le modèle du pont (1 de haut). */
export const PONT_BOUT = 0.56;
export function construire(lieu: Lieu, b: Cadre, a: Abords, hf: (x: number, z: number) => number, bruit: (x: number, z: number, k?: number) => number, peintures: TorrentIn = {}) {
  const eau = a.eau, out = new THREE.Group(); out.name = 'abords'; out.userData.lieu = lieu; const obj: G[] = [], poses: Pose[] = [], feux: Feu[] = [], S = saisonOn(), hiver = S === 'hiver', r = E.rng(77);
  const loin = (x: number) => ecarter([[x, 0]], b.demi)[0][0]; // comme les terrasses et les chemins, si la grille est plus large
  const pos = (gs: G[], x: number, z: number, rot: number, s: number) => { const X = loin(x) + b.cx, Z = z + b.fond, y = hf(X, Z) - 0.03; gs.forEach(g => obj.push(g.scale(s, s, s).rotateY(rot).translate(X, y, Z))); };
  const lant = (x: number, z: number, h = 0.8) => { const X = x + b.cx, Z = z + b.fond; poses.push({ k: 'lanterne', x: X, y: hf(X, Z) - 0.03, z: Z, h, rot: 0.3 }); };
  const cloture = (l: P2[]) => { let av: [number, number, number] | null = null; for (const [x, z] of l) { const X = x + b.cx, Z = z + b.fond, y = hf(X, Z); obj.push(bloc(0.06, 0.5, 0.06, X, y + 0.2, Z, M.bois, 1.1)); if (av) for (const k of [0.18, 0.36]) { const d = Math.hypot(X - av[0], Z - av[2]); obj.push(uvs(new THREE.BoxGeometry(d, 0.035, 0.035).rotateZ(Math.atan2(y - av[1], d)).rotateY(-Math.atan2(Z - av[2], X - av[0])).translate((X + av[0]) / 2, (y + av[1]) / 2 + k, (Z + av[2]) / 2), M.bois, 1.2)); } av = [X, y, Z]; } };
  if (lieu === 'temple') {
    { const X = loin(9.1) + b.cx, Z = -2.1 + b.fond; poses.push({ k: 'temple', x: X, y: hf(X, Z) - 0.03, z: Z, h: 2.6, rot: -0.5 }); }
    [[-1.1, -2.6], [2.6, -4.4], [6.6, -2.9], [9.8, 0.3], [-5.6, -5.4]].forEach(p => lant(p[0], p[1]));
  } else if (lieu === 'hameau') {
    // fermes de Meshy (Hervé, 24/12/2026) : le même modèle, tourné et étiré autrement pour qu'elles ne se ressemblent pas ; la dernière est au bord droit du champ, visible sans toucher à la caméra
    ([[-4, -6.4, 0.22, 1.95, 1], [5.6, -6.7, -0.2, 1.85, 1.06], [0.4, -8.9, 1.25, 1.8, 0.92], [10.7, -7, -0.75, 1.75, 0.95], [9.5, -1.9, -0.42, 1.9, 1]] as const).forEach(([x, z, rot, h, sx], i) => { const X = loin(x) + b.cx, Z = z + b.fond; poses.push({ k: 'ferme', x: X, y: hf(X, Z) - 0.03, z: Z, h, rot, sx, teinte: ([[1, 1, 1], [1.06, 1.02, 0.94], [0.92, 0.94, 0.96], [1.02, 1, 0.98], [1, 1, 1]] as const)[i] }); });
    [[-1.4, -5.8], [-0.8, -6.3], [7.9, -5.9]].forEach(([x, z]) => pos(meule(), x, z, 0, 1.1));
    cloture([[-7.4, -5], [-6.5, -5.1], [-5.6, -5.1], [-4.7, -5]]); cloture([[6.6, -5.2], [7.5, -5.3], [8.4, -5.3], [9.3, -5.2]]); lant(1.4, -3.2, 0.7);
  } else if (lieu === 'fort' || lieu === 'barriere') {
    const f = (lieu === 'fort' ? construireFort : construireBarriere)({ cx: b.cx + plusLarge(b), fond: b.fond, hf, bruit, hiver, vagues: peintures.vagues, soleil: peintures.soleil, bois: (g, k = 1) => { const q = uvs(g, M.bois), c = q.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, k * 0.86, k * 0.97, k * 1.1); obj.push(q); } }); // bois grisé par le temps, comme celui de la porte
    poses.push(...f.poses); feux.push(...f.feux); out.add(f.eau);
  } else {
    { const X = loin(-8.75) + b.cx, Z = -3.2 + b.fond, h = 1.62, rot = -0.33, bout = (d: number) => hf(X + Math.cos(rot) * d, Z - Math.sin(rot) * d); // pont de Meshy (Hervé, 24/12/2026) : tablier au ras des deux berges, pieds dans l'eau
      poses.push({ k: 'pont', x: X, y: Math.max(bout(-1.6), bout(1.6)) + 0.04 - PONT_BOUT * h, z: Z, h, rot, sz: 0.78 }); }
    lant(-6.2, -3.7); const cours = coursDuTorrent(eau.map(([x, z]) => [x + b.cx, z + b.fond]), hf), horsPont = (X: number, Z: number) => a.chemin(X, Z) > 0.95, { poses: pierres, obs } = pierresDuTorrent(cours, hf, horsPont, r); poses.push(...pierres);
    { const X = loin(-8.75) + b.cx, Z = -3.2 + b.fond; for (const u of [-1, 1]) for (const v of [-0.5, 0, 0.5]) { const x = X + Math.cos(-0.33) * u - Math.sin(0.33) * v, z = Z + Math.sin(0.33) * u + Math.cos(0.33) * v; let m = 9, s = 0, w = 0; cours.pts.forEach((p, i) => { const d = Math.hypot(x - p.x, z - p.z); if (d < m) { m = d; s = i * cours.S; w = (z - p.z) * cours.dir[i][0] - (x - p.x) * cours.dir[i][1]; } }); obs.push({ s, w, r: 0.09 }); } } // l'eau contourne aussi les poteaux du pont
    for (let i = 0; i < 46; i++) { const [ex, ez] = eau[Math.floor(r() * eau.length)], an = r() * 6.28, d = 1.05 + r() * 0.6, X = ex + Math.cos(an) * d + b.cx, Z = ez + Math.sin(an) * d + b.fond; if (a.chemin(X, Z) < 0.95 || a.riviere(X, Z) < 0.8 || Math.abs(X - b.cx) < b.demi + 1 && Z > b.fond - 1.4) continue; const h = 0.22 + r() * r() * 0.7; poses.push({ k: h > 0.6 ? 'dresse' : r() < 0.5 ? 'rochers' : 'rochers-petit', x: X, y: hf(X, Z) - h * 0.25, z: Z, h, rot: r() * 6.28 }); }
    out.add(torrent(cours, obs, hf, bruit, { ...peintures, hiver }));
  }
  if (obj.length) { obj.forEach(g => { if (!g.attributes.normal) g.computeVertexNormals(); }); const g = mergeGeometries(obj, false)!, mat = new THREE.MeshToonMaterial({ map: image(), vertexColors: true, gradientMap: E.toonRamp(), side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => { if (hiver) { sh.vertexShader = 'varying float vH;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vH = normal.y;'); sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.82,.84), smoothstep(.3,.6,vH));'); } };
    mat.customProgramCacheKey = () => 'kenbu-abords' + hiver;
    const me = new THREE.Mesh(g, mat); me.name = 'clotures'; me.castShadow = me.receiveShadow = true; out.add(me, E.inkOutline(g, 0.014)); }
  out.traverse(o => { o.raycast = () => {}; }); return { group: out, poses, feux };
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
    if (f.near.t === 'bambou') { const h = devant ? 0.35 + P() * 0.35 : 1.1 + P() * 0.9; if (place(x, z, h * 0.6)) mettre(devant ? 'cedre-loin' : P() < 0.6 ? 'cedre-loin' : P() < 0.6 ? 'cedre-jeune' : 'pin3', x, z, h, 0.04); }
    else if (f.near.t === 'colline') { const h = 0.2 + P() * P() * (devant ? 0.35 : 0.8); if (place(x, z, h * 1.6)) mettre(h > 0.45 ? (P() < 0.5 ? 'rochers' : 'dresse') : 'rochers-petit', x, z, h, h * 0.3); }
    else if (f.near.t === 'riziere' && place(x, z, 0.5)) mettre(P() < 0.75 ? 'roseaux' : 'iris', x, z, 0.4 + P() * 0.25, 0.03);
  }
  for (let i = 0, n = 0, arbres = 0; i < 6000 && n < BOIS[pays]; i++) { // le bois : serré en lisière, clair ailleurs, jamais devant
    const x = b.cx + (P() - 0.5) * (46 + 2 * (b.demi - DEMI)), z = b.fond - 1 - Math.pow(P(), 0.75) * 15 + (Math.abs(x - b.cx) > b.demi + 3 ? P() * 10 : 0), f = info(x, z), u = b.fond - z;
    if (f.mount + f.marsh > 0.05 || f.dmin < 3.2 || !a.libre(x, z, 1) || bruit(x * 0.22, z * 0.22, 56) < (lieu === 'hameau' ? 0.58 : 0.44) - ad(8, 14, u) * 0.2) continue;
    const h = (1.5 + P() * 1.2) * (0.8 + ad(3, 11, u) * 0.45); if (!place(x, z, h * 0.5)) continue; n++;
    const t = P(), k: ObjetKey = u > 8 ? (t < 0.95 ? 'cedre-loin' : 'pin3') : t < 0.6 ? (u > 5 ? 'cedre-loin' : 'cedre-jeune') : t < 0.88 || arbres > 2 ? 'pin3' : (arbres++, 'arbre'); mettre(k, x, z, k === 'arbre' ? h * 0.85 : h, 0.06, { sx: 0.9 + P() * 0.2, sz: 0.9 + P() * 0.2, ...(u > 8 ? { loin: true, teinte: [0.6, 0.64, 0.62] as const } : {}) /* sans ombre reçue, plus sombre d'autant */ });
  }
  for (let i = 0, n = 0; i < 3000 && n < 120; i++) { // sous-bois et cailloux
    const x = b.cx + (P() - 0.5) * (2 * b.demi + 22), z = b.fond - 9 + P() * (b.devant - b.fond + 14), f = info(x, z); if (f.mount + f.marsh > 0.05 || f.dmin < 1.4 || !a.libre(x, z, 0.55) || bruit(x * 0.5, z * 0.5, 57) < 0.47) continue; n++; const t = P();
    if (t < 0.6) mettre('fougere-petite', x, z, 0.18 + P() * 0.14, 0.03, { sansTrait: true, teinte: saisonOn() === 'automne' ? [0.62, 0.42, 0.26] : [0.5, 0.5, 0.5] }); else if (t < 0.65) mettre('buisson', x, z, 0.25 + P() * 0.25, 0.03); else mettre('rochers-petit', x, z, 0.12 + P() * 0.22, 0.06);
  }
  return out;
}
