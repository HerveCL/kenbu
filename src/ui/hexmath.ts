/* Kenbu – géométrie du plateau en relief (sans affichage) : passage case ↔ position 3D, hauteurs des terrains. */
import type { Hex, TerrainKey } from '../engine/board';

export const SQ3 = Math.sqrt(3);
/** Centre d'une case (hexagone « pointe en haut », rayon 1) dans le plan du plateau : x vers la droite, z vers le joueur. */
export const toWorld = (q: number, r: number) => ({ x: SQ3 * (q + r / 2), z: 1.5 * r });

/** Case qui contient le point (x, z) du plan, par arrondi des coordonnées cubiques. */
export function toAxial(x: number, z: number): Hex {
  const r = z / 1.5, q = x / SQ3 - r / 2, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return { q: rq + 0, r: rr + 0 };
}

/** Hauteur du sol où se posent les pions : colline surélevée, marais creusé (pions dans l'eau). */
export const TOP: Record<TerrainKey, number> = { plaine: 0.22, bambou: 0.24, colline: 0.68, riziere: 0.08 };
export const WATER_Y = 0.13;
/** Hauteur des marques (cases atteignables, cibles) : jamais sous l'eau. */
export const markY = (t: TerrainKey) => Math.max(TOP[t], WATER_Y) + 0.012;

/** Plusieurs pions sur une case (attaque en cours) : décalés et réduits pour rester tous visibles. */
export function slotOffset(i: number, n: number) {
  if (n <= 1) return { dx: 0, dz: 0, scale: 1 };
  const k = i - (n - 1) / 2;
  return { dx: k * 0.52, dz: k * 0.2, scale: n > 2 ? 0.45 : 0.5 };
}

/** Hauteur des pions en bois : la même pour tous (choix d'Hervé), le rang se lit aux lignes. */
export const PAWN_H = { roi: 1.05, cavalier: 1.05, soldat: 1.05 } as const;
/** Rang marqué par des lignes laquées sur le corps du pion (choix d'Hervé) : roi 3, cavalier 2, soldat 1, comme leur valeur en points. */
export const RANK_LINES = { roi: 3, cavalier: 2, soldat: 1 } as const;
/** Hauteurs des lignes de rang (fraction de la hauteur du pion), sur la base évasée (demande d'Hervé). */
export const rankLineY = (n: number) => [...Array(n)].map((_, i) => 0.2 + (i - (n - 1) / 2) * 0.075);
/** Largeur des pions (1 = rayon 0,34 à la base, environ un tiers de case). */
export const PAWN_W = 1.58;

/** Contour (enveloppe convexe) des cases, chaque coin poussé à la distance m du centre de sa case. */
export function outline(cells: Hex[], m: number) {
  const pts: { x: number; z: number }[] = [];
  cells.forEach(c => { const w = toWorld(c.q, c.r); for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; pts.push({ x: w.x + m * Math.cos(a), z: w.z + m * Math.sin(a) }); } });
  pts.sort((a, b) => (a.x - b.x) || (a.z - b.z));
  const cross = (o: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lo: typeof pts = [], hi: typeof pts = [];
  pts.forEach(p => { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 1e-9) lo.pop(); lo.push(p); });
  pts.slice().reverse().forEach(p => { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 1e-9) hi.pop(); hi.push(p); });
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
