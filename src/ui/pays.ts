/* Kenbu – un pays partout (choix d'Hervé, 23/12/2026 : le décor derrière n'avait rien à voir avec les montagnes, les marais et les forêts du plateau).
   Le terrain du pays continue hors de la grille, sur le même pas que les cases : montagnes, étangs et bois du dehors passent par les mêmes fonctions
   que ceux du plateau et s'y rattachent. Le terrain d'une case du bord déborde aussi, quel qu'il soit. Décor seulement, aucune règle. */
import { dist, rng, type Hex, type TerrainKey } from '../engine/board';
import { toWorld } from './hexmath';
import type { Abords, Cadre } from './abords';

export interface CaseHors extends Hex { x: number; z: number; t: TerrainKey; /** devant le champ (côté caméra) : tout y reste bas */ devant: boolean; /** loin derrière : sans ombre portée */ loin: boolean }
type Case = Hex & { t: TerrainKey };

/** Pays d'un plateau : celui de la partie ; à défaut (ancienne sauvegarde), le terrain le plus présent. */
export function paysDe(terrain: Record<string, TerrainKey>, pays?: TerrainKey): TerrainKey {
  if (pays) return pays;
  const n: Record<TerrainKey, number> = { plaine: 0, bambou: 0, colline: 0, riziere: 0 }; for (const k in terrain) n[terrain[k]]++;
  const t = (['colline', 'bambou', 'riziere'] as const).reduce((a, b) => (n[b] > n[a] ? b : a)); return n[t] ? t : 'plaine';
}
/** Place libre qu'il faut autour d'une masse : ni sur le chemin, ni dans le torrent, ni sous un bâtiment. */
const LARGE: Record<TerrainKey, number> = { plaine: 0, colline: 1.75, riziere: 1.45, bambou: 1.25 };
/** Part du dehors couverte par le pays : contre le champ (il doit rester lisible), au-delà, devant. */
const PART = { bord: 0.3, dehors: 0.62, foret: 0.85, devant: 0.42 };

export function casesHors(cells: Case[], sx: number, pays: TerrainKey, cadre: Cadre, a: Pick<Abords, 'libre'>, bruit: (x: number, z: number, k?: number) => number): CaseHors[] {
  const rs = cells.map(c => c.r), out = new Map<string, CaseHors>(), prises = new Set(cells.map(c => c.q + ',' + c.r)), R = rng(4242), libres: (CaseHors & { anneau: number })[] = [];
  for (let r = Math.min(...rs) - 6; r <= Math.max(...rs) + 3; r++) for (let q = -20; q <= 20; q++) {
    const p = toWorld(q, r), x = p.x * sx, z = p.z; if (prises.has(q + ',' + r) || Math.abs(x - cadre.cx) > cadre.demi + 9) continue;
    libres.push({ q, r, x, z, t: 'plaine', devant: z > cadre.devant + 0.5, loin: z < cadre.fond - 6, anneau: Math.min(...cells.map(c => dist(c, { q, r }))) });
  }
  const poser = (c: CaseHors, t: TerrainKey) => { if (t !== 'plaine' && !out.has(c.q + ',' + c.r) && a.libre(c.x, c.z, LARGE[t])) out.set(c.q + ',' + c.r, { q: c.q, r: c.r, x: c.x, z: c.z, t, devant: c.devant, loin: c.loin }); };
  // 1. les terrains du bord débordent : la première rangée du dehors prend celui de ses voisines, la suivante parfois
  const deborde = (c: CaseHors & { anneau: number }, voisines: Case[], part: number) => { const l = voisines.filter(o => o.t !== 'plaine' && dist(o, c) === 1); if (l.length && R() < part * (l.length > 1 ? 1.2 : 1)) poser(c, l[Math.floor(R() * l.length)].t); };
  libres.filter(c => c.anneau === 1).forEach(c => deborde(c, cells, 0.75));
  const premiere = [...out.values()]; libres.filter(c => c.anneau === 2 && !c.devant).forEach(c => deborde(c, premiere, 0.4));
  // 2. le pays continue tout autour, en grandes masses ; jamais de bois collé au champ, et plus loin encore à gauche, d'où vient le soleil : son ombre couvrirait la zone de départ
  if (pays !== 'plaine') for (const c of libres) {
    const flanc = Math.abs(c.x - cadre.cx) > cadre.demi * 0.55 && c.z > cadre.fond - 1; if (c.anneau <= (pays !== 'bambou' ? 0 : flanc && c.x < cadre.cx ? 2 : 1)) continue;
    if (pays === 'riziere' && c.z < cadre.fond - 5.5) continue; // pas d'étang sur la pente du fond
    const n = bruit(c.x * 0.27, c.z * 0.27, 171) * 0.7 + bruit(c.x * 0.8, c.z * 0.8, 172) * 0.3, part = c.devant ? PART.devant : c.anneau === 1 ? PART.bord : pays === 'bambou' ? PART.foret : PART.dehors;
    if (n > 0.5 + (0.5 - part) * 0.42) poser(c, pays);
  }
  return [...out.values()];
}
/** Les montagnes grandissent en s'éloignant du champ, derrière et sur les côtés ; celles du plateau et de devant gardent leur hauteur. */
export function hauteur(x: number, z: number, b: Cadre) {
  const u = Math.max(0, b.fond - 1 - z), s = Math.max(0, Math.abs(x - b.cx) - b.demi - 1);
  return 1 + Math.min(2.2, u * 0.4) + (z < b.devant ? Math.min(0.9, s * 0.2) : 0);
}
