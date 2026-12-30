/* Kenbu – nappes : cases voisines du même terrain réunies en une seule forme (Hervé, 23/12/2026 : vus de haut, les terrains ressemblaient à des
   boules indépendantes les unes des autres). Au lieu de la distance au centre de chaque case, la distance à l'ensemble : centres, passages entre
   deux voisines et cœur de trois cases qui se touchent. Géométrie seule, sans three.js ; sert sur le plateau comme au-dehors. */
import { longueur } from './distances';

export interface Point { x: number; z: number }
/** Au-delà, la nappe est loin : distance rendue telle quelle (99). */
export const PORTEE = 2.2;

/** Distance d'un point à la nappe de ces centres (0 au centre d'une case, comme avant pour une case seule).
 *  sx : étirement en largeur des cases ; cou : resserrement du passage entre deux voisines (0 = aussi large que la case), propre à chaque passage. */
export function nappe(centres: Point[], sx = 1, cou: (x: number, z: number) => number = () => 0) {
  type Forme = { p: Point[]; c: number };
  const formes: Forme[] = centres.map(p => ({ p: [p], c: 0 })), n = centres.length;
  const voisins = (a: Point, b: Point) => longueur((a.x - b.x) / sx, a.z - b.z) < 1.8;
  const paires: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (voisins(centres[i], centres[j])) {
    paires.push([i, j]); const a = centres[i], b = centres[j]; formes.push({ p: [a, b], c: cou((a.x + b.x) / 2, (a.z + b.z) / 2) }); }
  for (const [i, j] of paires) for (let k = j + 1; k < n; k++) if (voisins(centres[i], centres[k]) && voisins(centres[j], centres[k])) formes.push({ p: [centres[i], centres[j], centres[k]], c: 0 });
  // rangement par carreaux de 1 : chaque point ne regarde que les formes proches
  const rang = new Map<number, Forme[]>(), CARREAU = (i: number, j: number) => (i + 2048) * 4096 + j + 2048; // un nombre, bien plus vite retrouvé qu'un texte
  for (const f of formes) { const xs = f.p.map(p => p.x), zs = f.p.map(p => p.z);
    for (let i = Math.floor(Math.min(...xs) - PORTEE); i <= Math.max(...xs) + PORTEE; i++) for (let j = Math.floor(Math.min(...zs) - PORTEE); j <= Math.max(...zs) + PORTEE; j++) {
      const k = CARREAU(i, j), l = rang.get(k); l ? l.push(f) : rang.set(k, [f]); } }
  return (x: number, z: number) => {
    const l = rang.get(CARREAU(Math.floor(x), Math.floor(z))); if (!l) return 99;
    let m = 99;
    for (const { p, c } of l) {
      const [a, b, t] = p; let d: number;
      if (!b) d = longueur(x - a.x, z - a.z);
      else if (!t) { const vx = b.x - a.x, vz = b.z - a.z, u = Math.min(1, Math.max(0, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
        d = longueur(x - a.x - vx * u, z - a.z - vz * u) + c * 4 * u * (1 - u); }
      else { const D = (b.z - t.z) * (a.x - t.x) + (t.x - b.x) * (a.z - t.z), u = ((b.z - t.z) * (x - t.x) + (t.x - b.x) * (z - t.z)) / D, v = ((t.z - a.z) * (x - t.x) + (a.x - t.x) * (z - t.z)) / D;
        if (u < 0 || v < 0 || u + v > 1) continue; d = 0; } // au cœur de trois cases, plus aucun trou
      if (d < m) m = d;
    }
    return m;
  };
}
