/* Kenbu – décor autour du plateau et de l'arène, sur grand écran (PC). Formes simples et facettées, couleurs minérales sourdes :
   pins, lanternes de pierre, rochers, collines, camps des deux clans (rideaux jinmaku et bannières nobori aux couleurs des clans,
   sans kamon). Tout le décor est fusionné en un seul objet (un appel de dessin). Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Maquettes PC proposées à Hervé (14/12/2026) : A grande table + panneau, B plein écran, C champ de bataille. */
export type PcLook = 'A' | 'B' | 'C' | 'N';
export function pcLook(): PcLook | null {
  const k = typeof document !== 'undefined' ? document.documentElement.dataset.pc : undefined;
  return k === 'A' || k === 'B' || k === 'C' || k === 'N' ? k : null;
}
/** Grand écran : dessin assez large et en paysage (PC). Le téléphone garde son affichage. */
export const isBig = (w: number, h: number) => w >= 900 && h >= 420 && w / h >= 1.15;

const CLAN = [0x8f4536, 0x3e4d62];
const C = {
  trunk: 0x4a3828, pine: [0x2e3a2b, 0x34422f, 0x3b4a34], stone: 0x8b8a83, stoneD: 0x6f6e68, rock: 0x6e675d, cloth: 0xd9d2c2,
  pole: 0x2b211a, hill: 0x4b5240, hillFar: 0x3f463a, grass: 0x56603f, earth: 0x5f4f3a, gravel: 0x55575a, flame: 0xe58a3a,
};
type G = THREE.BufferGeometry;
function col(g: G, c: number, k = 1) {
  const cc = new THREE.Color(c).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function rnd(seed: number) { let s = seed % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

export class DecorKit {
  parts: G[] = [];
  constructor(public y0: number) {}
  private add(g: G, c: number, k = 1) { this.parts.push(col(g.index ? g.toNonIndexed() : g, c, k)); }
  pine(x: number, z: number, s = 1) {
    this.add(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.6 * s, 6).translate(x, this.y0 + 0.3 * s, z), C.trunk);
    [[0.95, 0.45, 1.0], [0.75, 1.0, 0.9], [0.5, 1.5, 0.75]].forEach(([r, y, h], i) =>
      this.add(new THREE.ConeGeometry(r * s, h * s, 7).rotateY(i).translate(x, this.y0 + (y + h / 2) * s, z), C.pine[i]));
  }
  /** Arbre rond (érable sombre), pour varier la lisière. */
  bush(x: number, z: number, s = 1, c = 0x3d4634) {
    this.add(new THREE.CylinderGeometry(0.08 * s, 0.11 * s, 0.7 * s, 6).translate(x, this.y0 + 0.35 * s, z), C.trunk);
    this.add(new THREE.IcosahedronGeometry(0.7 * s, 0).scale(1, 0.8, 1).translate(x, this.y0 + 1.1 * s, z), c);
  }
  /** Lanterne de pierre (tōrō). */
  lantern(x: number, z: number, s = 1) {
    const y = this.y0;
    this.add(new THREE.CylinderGeometry(0.28 * s, 0.32 * s, 0.12 * s, 6).translate(x, y + 0.06 * s, z), C.stoneD);
    this.add(new THREE.CylinderGeometry(0.09 * s, 0.11 * s, 0.55 * s, 6).translate(x, y + 0.4 * s, z), C.stone);
    this.add(new THREE.BoxGeometry(0.34 * s, 0.06 * s, 0.34 * s).translate(x, y + 0.7 * s, z), C.stoneD);
    this.add(new THREE.BoxGeometry(0.26 * s, 0.24 * s, 0.26 * s).translate(x, y + 0.85 * s, z), C.stone);
    this.add(new THREE.ConeGeometry(0.34 * s, 0.24 * s, 4).rotateY(Math.PI / 4).translate(x, y + 1.09 * s, z), C.stoneD);
    this.add(new THREE.SphereGeometry(0.06 * s, 6, 4).translate(x, y + 1.24 * s, z), C.stone);
  }
  rock(x: number, z: number, s = 1, seed = 1) {
    const r = rnd(seed * 7919 + 13);
    this.add(new THREE.DodecahedronGeometry(0.45 * s, 0).scale(1.1, 0.65, 0.9).rotateY(r() * 6).translate(x, this.y0 + 0.18 * s, z), C.rock, 0.85 + r() * 0.3);
  }
  hill(x: number, z: number, r: number, h: number, c = C.hill) {
    this.add(new THREE.ConeGeometry(r, h, 9, 1).translate(x, this.y0 + h / 2 - 0.05, z), c);
  }
  /** Rideau de camp (jinmaku) entre deux points : toile claire à bandes de la couleur du clan, poteaux sombres. */
  curtain(x0: number, z0: number, x1: number, z1: number, clan: 0 | 1, h = 1.0) {
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = this.y0 + 0.35;
    const put = (g: G, c: number, k = 1) => { g.rotateY(a); g.translate(cx, 0, cz); this.add(g, c, k); };
    put(new THREE.BoxGeometry(len, h, 0.04).translate(0, y + h / 2, 0), C.cloth);
    [0.18, 0.5, 0.82].forEach(f => put(new THREE.BoxGeometry(len, h * 0.12, 0.06).translate(0, y + h * f, 0), CLAN[clan]));
    const n = Math.max(2, Math.round(len / 1.6) + 1);
    for (let i = 0; i < n; i++) put(new THREE.CylinderGeometry(0.04, 0.05, h + 0.45, 5).translate(-len / 2 + len * i / (n - 1), this.y0 + (h + 0.45) / 2, 0.06), C.pole);
  }
  /** Bannière verticale (nobori) unie, couleur du clan. */
  banner(x: number, z: number, clan: 0 | 1, s = 1, face = 0) {
    const y = this.y0;
    this.add(new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 3.4 * s, 5).translate(x, y + 1.7 * s, z), C.pole);
    const f = new THREE.BoxGeometry(0.62 * s, 2.1 * s, 0.03 * s).translate(0.33 * s, y + 2.25 * s, 0); f.rotateY(face); f.translate(x, 0, z);
    this.add(f, CLAN[clan], 1.35); // un ton plus clair : le drapeau est souvent à contre-jour
    const bar = new THREE.BoxGeometry(0.7 * s, 0.04 * s, 0.04 * s).translate(0.33 * s, y + 3.32 * s, 0); bar.rotateY(face); bar.translate(x, 0, z);
    this.add(bar, C.pole);
  }
  /** Brasero sur pied : petite flamme orangée, accent de l'arène. */
  brazier(x: number, z: number, s = 1) {
    const y = this.y0;
    [0, 2.1, 4.2].forEach(a => this.add(new THREE.CylinderGeometry(0.025 * s, 0.025 * s, 0.9 * s, 4).rotateZ(0.18).rotateY(a).translate(x + Math.cos(a) * 0.08 * s, y + 0.45 * s, z + Math.sin(a) * 0.08 * s), C.pole));
    this.add(new THREE.CylinderGeometry(0.24 * s, 0.12 * s, 0.16 * s, 7).translate(x, y + 0.95 * s, z), 0x34302c);
    this.add(new THREE.ConeGeometry(0.16 * s, 0.38 * s, 6).translate(x, y + 1.2 * s, z), C.flame);
  }
  /** Camp d'un clan : rideaux en U ouverts vers (dx, dz), bannières aux coins. */
  camp(x: number, z: number, clan: 0 | 1, dirX: number, w = 2.4, d = 1.6) {
    // rideaux : fond + deux côtés, ouverture tournée vers le plateau
    const bx = x - dirX * d / 2, fx = x + dirX * d / 2;
    this.curtain(bx, z - w / 2, bx, z + w / 2, clan, 0.75);
    this.curtain(bx, z - w / 2, fx, z - w / 2, clan, 0.75);
    this.banner(fx, z - w / 2 - 0.2, clan, 0.7, dirX > 0 ? 0 : Math.PI);
    this.banner(bx - dirX * 0.3, z + 0.4, clan, 0.8, dirX > 0 ? 0 : Math.PI);
  }
  mesh() {
    const g = mergeGeometries(this.parts, false)!; this.parts.forEach(p => p.dispose()); this.parts = [];
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true }));
    m.receiveShadow = true; m.name = 'decor'; // pas d'ombres portées : elles rayaient le sol
    return m;
  }
}

/** Sol du décor : gravier gris (maquettes A et B) ou herbe (C), grand disque qui s'efface dans la brume. */
export function decorGround(look: PcLook, y: number) {
  const c = look === 'C' ? C.grass : C.gravel;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x = cv.getContext('2d')!, r = rnd(5);
  x.fillStyle = '#' + new THREE.Color(c).getHexString(); x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) { const v = r(); x.fillStyle = v > 0.5 ? '#ffffff' : '#000000'; x.globalAlpha = 0.02 + r() * 0.03; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2).translate(0, y, 0), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
  m.receiveShadow = true; m.name = 'decorGround';
  return m;
}

/** Décor autour du plateau allongé vu de côté (rouge à gauche, bleu à droite). b = emprise du socle. */
export function boardDecor(look: PcLook, b: { x0: number; x1: number; z0: number; z1: number }, y0: number) {
  const k = new DecorKit(y0), r = rnd(31);
  // camps des clans, en retrait derrière chaque zone de départ (coins hauts de l'écran, hors du plateau)
  k.camp(b.x0 + 0.4, b.z0 - 1.2, 0, 1);
  k.camp(b.x1 - 0.4, b.z0 - 1.2, 1, -1);
  // lisière de pins au fond, collines plus loin
  for (let i = 0; i < 16; i++) { const x = b.x0 - 3 + (b.x1 - b.x0 + 6) * i / 15 + (r() - 0.5) * 0.8, z = b.z0 - 3.8 - r() * 2.2; (i % 4 === 2 ? k.bush(x, z, 1 + r() * 0.4) : k.pine(x, z, 1.1 + r() * 0.6)); }
  for (let i = 0; i < 7; i++) k.hill(b.x0 - 6 + (b.x1 - b.x0 + 12) * i / 6, b.z0 - 10 - r() * 4, 5 + r() * 3, 2.5 + r() * 2.5, C.hillFar);
  // lanternes et rochers aux coins bas (bas de l'écran : bas, pour ne rien cacher)
  k.lantern(b.x0 - 0.2, b.z1 - 1.6, 1); k.lantern(b.x1 + 0.2, b.z1 - 1.6, 1);
  k.rock(b.x0 - 1.4, b.z1 - 1.5, 1.2, 1); k.rock(b.x1 + 1.5, b.z1 - 1.2, 1.4, 2); k.rock(b.x0 - 0.6, b.z1 + 1.4, 0.8, 3); k.rock(b.x1 + 0.4, b.z1 + 1.6, 0.9, 4);
  if (look === 'C') { // champ de bataille : forêt plus dense sur les côtés, collines proches
    for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = (s < 0 ? b.x0 - 2.5 : b.x1 + 2.5) + s * r() * 4, z = b.z0 + 3 + r() * (b.z1 - b.z0 + 2); k.pine(x, z, 1 + r() * 0.7); }
    k.hill(b.x0 - 5, b.z1 + 1, 3.5, 1.6); k.hill(b.x1 + 5, b.z1 + 1.5, 3.8, 1.8);
  }
  return k.mesh();
}

/** Décor de l'arène (carré n×n) : enclos de rideaux jinmaku, bannières des deux clans, braseros, lanternes. */
export function arenaDecor(look: PcLook, n: number, y0: number) {
  const k = new DecorKit(y0), h = n / 2 + 1.3, r = rnd(17);
  // rideaux sur les côtés et au fond ; le côté du joueur (devant la caméra) reste ouvert
  k.curtain(-h - 1.2, -h - 0.8, -h - 1.2, 0, 0, 0.6);
  k.curtain(h + 1.2, -h - 0.8, h + 1.2, 0, 1, 0.6);
  k.curtain(-h - 1.2, -h - 0.8, h + 1.2, -h - 0.8, 1, 0.6);
  // bannières : joueur (rouge) devant, adversaire (bleu) au fond
  k.banner(-h - 0.7, h - 1.2, 0, 0.6); k.banner(-h - 0.7, 1.2, 0, 0.6); k.banner(h + 0.7, -h + 0.4, 1, 0.6, Math.PI); k.banner(h + 0.7, -1.2, 1, 0.6, Math.PI);
  k.brazier(-h - 0.7, -h + 0.6, 0.9); k.brazier(h + 0.7, h - 0.8, 0.9);
  k.lantern(-h - 0.8, h + 0.2, 0.8); k.lantern(h + 0.8, h + 0.2, 0.8);
  k.rock(-h - 2.2, 2.5, 1, 5); k.rock(h + 2.4, 1.8, 1.2, 6); k.rock(-h - 2.6, -1.5, 0.8, 7);
  for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; k.pine(s * (h + 4 + r() * 3), -h - 1 + r() * h, 0.9 + r() * 0.4); }
  if (look === 'C') for (let i = 0; i < 6; i++) k.hill(-12 + i * 5, -h - 7 - r() * 3, 4 + r() * 2, 2 + r() * 2, C.hillFar);
  return k.mesh();
}

/** Zone de l'écran où cadrer le plateau, en coordonnées normalisées (−1..1). En plein écran (maquette B), les panneaux
 *  flottent par-dessus le dessin : on cadre le plateau dans la partie libre (à gauche du panneau, entre le titre et la barre). */
export function safeNdc(canvas: HTMLCanvasElement, m: number) {
  const s = { x0: -m, x1: m, y0: -m, y1: m };
  if ((pcLook() !== 'B' && pcLook() !== 'N') || typeof document === 'undefined') return s;
  const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return s;
  const nx = (px: number) => (px - r.left) / r.width * 2 - 1, ny = (py: number) => 1 - (py - r.top) / r.height * 2;
  const box = (id: string) => { const e = document.getElementById(id) || document.querySelector(id); if (!e || (e as HTMLElement).hidden) return null; const b = e.getBoundingClientRect(); return b.width && b.height ? b : null; };
  const panel = box('panel'), head = box('header'), bar = box('actionbar'), leg = box('legend'), fr = box('frise');
  if (panel && panel.left > r.left + r.width / 2) s.x1 = Math.min(s.x1, nx(panel.left - 18));
  if (head) s.y1 = Math.min(s.y1, ny(head.bottom + 4));
  if (fr && fr.top < r.top + r.height / 2) s.y1 = Math.min(s.y1, ny(fr.bottom + 4));
  const low = [bar, leg].filter(b => b && b.top > r.top + r.height / 2).map(b => b!.top);
  if (low.length) s.y0 = Math.max(s.y0, ny(Math.min(...low) - 8));
  return s;
}
