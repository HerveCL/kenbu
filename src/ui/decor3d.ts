/* Kenbu – éléments de décor du paysage PC (autour du plateau et de l'arène). Formes simples et facettées, couleurs minérales sourdes :
   pins, lanternes de pierre, rochers, collines, camps des deux clans (rideaux jinmaku et bannières nobori aux couleurs des clans,
   sans kamon). Tout le décor est fusionné en un seul objet (un appel de dessin). Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Affichage PC choisi par Hervé le 14/12/2026 : paysage naturel (N), plein écran, panneaux posés sur le paysage.
 *  ?pc=classique dans l'adresse garde l'ancien plateau en tuiles (comparaison). */
export type PcLook = 'N';
export function pcLook(): PcLook | null {
  return typeof document !== 'undefined' && document.documentElement.dataset.pc === 'N' ? 'N' : null;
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

const ENCRE_MARGE = 0.02;
/** Zone de l'écran où cadrer le plateau, en coordonnées normalisées (−1..1). En plein écran (maquette B), les panneaux
 *  flottent par-dessus le dessin : on cadre le plateau dans la partie libre (à gauche du panneau, entre le titre et la barre). */
export function safeNdc(canvas: HTMLCanvasElement, m: number) {
  const s = { x0: -m, x1: m, y0: -m, y1: m };
  if (pcLook() !== 'N' || typeof document === 'undefined') return s;
  const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return s;
  const nx = (px: number) => (px - r.left) / r.width * 2 - 1, ny = (py: number) => 1 - (py - r.top) / r.height * 2;
  const box = (id: string) => { const e = document.getElementById(id) || document.querySelector(id); if (!e || (e as HTMLElement).hidden) return null; const b = e.getBoundingClientRect(); return b.width && b.height ? b : null; };
  const panel = box('panel'), head = box('header'), bar = box('actionbar'), fr = box('frise');
  // panneau court (journal replié) : il flotte sur le décor du coin, le plateau garde toute la largeur
  if (panel && panel.left > r.left + r.width / 2 && panel.height > r.height * 0.22) s.x1 = Math.min(s.x1, nx(panel.left - 18));
  if (head) s.y1 = Math.min(s.y1, ny(head.bottom + 4));
  // arène sur PC : l'étiquette du terrain n'occupe que le coin, la vue prend toute la hauteur jusqu'aux boutons du haut
  if (fr && !document.getElementById('afrise') && fr.top < r.top + r.height / 2) s.y1 = Math.min(s.y1, ny(fr.bottom + 4));
  const low = [bar].filter(b => b && b.top > r.top + r.height / 2).map(b => b!.top);
  // l'encre du bandeau monte plus haut que lui : on remonte la vue pour qu'elle ne couvre pas les cases du bas (Hervé, 22/12/2026)
  if (low.length) s.y0 = Math.max(s.y0, ny(Math.min(...low) - 8 - r.height * ENCRE_MARGE));
  return s;
}

const param = (k: string) => typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(k);
/** Herbes hautes au vent sur les plaines (demande d'Hervé le 20/12/2026) ; ?herbes=non pour comparer. */
export const herbesOn = () => param('herbes') !== 'non';
/** Fond peint derrière le plateau et l'arène (propositions du 20/12/2026) : A montagnes à l'encre, B paravent aux nuages d'or,
 *  C château et fumées de bataille ; ?fond=non : pas de fond (affichage d'avant). */
export type FondStyle = 'A' | 'B' | 'C' | 'non';
export function fondStyle(): FondStyle { const v = (param('fond') || 'non').toUpperCase(); return v === 'A' || v === 'B' || v === 'C' ? v : 'non'; } // mis de côté par Hervé le 20/12/2026 : pas de fond par défaut
/** Arène : « sol » = sol continu du terrain, grille en filigrane (solution 2 choisie par Hervé le 20/12/2026) ; « dalles » = cases en dalles du terrain ;
 *  « avant » = arène d'avant (sol neutre, pas de décor autour). */
export type AreneStyle = 'dalles' | 'sol' | 'avant';
export function areneStyle(): AreneStyle { const v = param('arene'); return v === 'dalles' || v === 'avant' ? v : 'sol'; } // solution 2 choisie par Hervé le 20/12/2026
