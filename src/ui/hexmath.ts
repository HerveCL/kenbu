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
/** Case découpée en petits triangles qui suivent le sol (h : hauteur en un point), entre les rayons a et b ; sx : étirement en largeur. */
export function voileCase(cx: number, cz: number, sx: number, a: number, b: number, h: (x: number, z: number) => number) {
  const pos: number[] = [], idx: number[] = [], N = 5, R = Math.max(2, Math.ceil((b - a) / 0.09)), T = 6 * N;
  for (let i = 0; i <= R; i++) { const r = a + (b - a) * i / R;
    for (let j = 0; j < T; j++) { const k = Math.floor(j / N), f = (j % N) / N, A = Math.PI / 2 + k * Math.PI / 3, B = A + Math.PI / 3;
      const x = cx + (Math.cos(A) * (1 - f) + Math.cos(B) * f) * r * sx, z = cz - (Math.sin(A) * (1 - f) + Math.sin(B) * f) * r; pos.push(x, h(x, z), z); } }
  for (let i = 0; i < R; i++) for (let j = 0; j < T; j++) { const p = i * T + j, q = i * T + (j + 1) % T; idx.push(p, p + T, q, q, p + T, q + T); }
  return { pos, idx };
}
export const markY = (t: TerrainKey) => Math.max(TOP[t], WATER_Y) + 0.012;

/** Attaque en cours : l'attaquant s'arrête au bord de la case, face au défenseur, chacun de son côté de la limite ; personne n'est réduit
 *  (Hervé, 23/12/2026). `cote` : du centre de la case attaquée vers le centre de la case d'où vient l'attaquant ; `k` : rang parmi `m` pions
 *  venus du même côté. Renvoie l'écart avec le centre de la case. */
export function placeDuel(attaque: boolean, cote: { x: number; z: number }, k = 0, m = 1) {
  const l = Math.hypot(cote.x, cote.z) || 1, a = attaque ? 0.58 : -0.13, b = (k - (m - 1) / 2) * 0.62;
  return { dx: cote.x * a - cote.z / l * b, dz: cote.z * a + cote.x / l * b };
}
/** Un arbre (pied en x, z, hauteur h) cache-t-il un pion ? Vrai si l'arbre est entre lui et la caméra et assez haut. `vue` : direction de
 *  la caméra au sol (vers elle), `pente` : tangente de son inclinaison. */
export function cacheParArbre(arbre: { x: number; z: number; h: number; l: number }, pion: { x: number; z: number }, vue: { x: number; z: number }, pente: number) {
  const dx = arbre.x - pion.x, dz = arbre.z - pion.z, devant = dx * vue.x + dz * vue.z, cote = Math.abs(dx * vue.z - dz * vue.x);
  return devant > 0.1 && devant < arbre.h / pente + 0.1 && cote < arbre.l;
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

// ---------- arène (6×8 cases hexagonales, choix d'Hervé du 22/12/2026) ----------
/** Grille de l'arène : w rangées en profondeur (x), h cases en longueur (y, d'un clan à l'autre). Toujours posée en longueur :
 *  le clan du joueur (y = h - 1) à gauche, l'adversaire à droite ; les rangées x impaires sont décalées d'une demi-case vers la gauche. */
export interface ArGrid { w: number; h: number }
/** Largeur d'une case et distance de son centre à ses coins (deux rangées voisines sont à 1 de distance). */
export const AR_CASE = 2 / Math.sqrt(3), AR_COIN = 2 / 3;
/** Taille de l'arène dans le plan 3D : ex de gauche à droite de l'écran, ez du fond vers le joueur. */
export const arSize = (g: ArGrid) => ({ ex: (g.h + 0.5) * AR_CASE, ez: g.w - 1 + 2 * AR_COIN });
/** Centre d'une case de l'arène dans le plan 3D (arène centrée ; z vers le bas de l'écran). */
export const arWorld = (x: number, y: number, g: ArGrid) => ({ x: ((g.h - 1) / 2 - y - (x & 1 ? 0.5 : 0) + 0.25) * AR_CASE, z: x - (g.w - 1) / 2 });
/** Coins d'une case autour de son centre, dans l'ordre ; k = taille (1 = toute la case). */
export const arCoins = (k = 1) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 6 + i * Math.PI / 3; return { x: Math.cos(a) * AR_COIN * k, z: Math.sin(a) * AR_COIN * k }; });
/** Case de l'arène sous le point (x, z) du plan, ou null hors de l'arène. */
export function arCell(wx: number, wz: number, g: ArGrid): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (let x = 0; x < g.w; x++) for (let y = 0; y < g.h; y++) { const c = arWorld(x, y, g), d = Math.hypot(c.x - wx, c.z - wz); if (d < bd) { bd = d; best = { x, y }; } }
  if (!best) return null;
  const c = arWorld(best.x, best.y, g), dx = Math.abs(wx - c.x), dz = Math.abs(wz - c.z); // dans l'hexagone le plus proche ?
  return dx <= AR_CASE / 2 + 1e-9 && dx / 2 + dz * Math.sqrt(3) / 2 <= AR_CASE / 2 + 1e-9 ? best : null;
}
/** Sol de l'arène et taille des pions dans l'arène (cases plus petites que sur le plateau). */
export const ARENA_TOP = 0.16, ARENA_PAWN = 0.74;
