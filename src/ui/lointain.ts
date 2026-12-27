/* Au-delà des abords de l'arène (remarque d'Hervé, 24/12/2026 : les herbes s'arrêtaient net à trois cases de la grille, puis plus rien) :
   le même pays continue jusqu'au bord de l'image, caméra tournée et au plus bas comprise. Rien n'est ajouté au bord de la grille, déjà validé :
   tout commence là où ses plantes finissent, sans ligne visible. De plus en plus d'arbres en s'éloignant, jamais devant ni contre la grille.
   Objets légers, sans ombre portée : leur ombre est peinte dans le sol (`ombre`). Affichage seulement, le même à chaque reprise du combat. */
import * as E from './estampe3d';
import { saisonOn } from './saisons';
import type { ObjetKey, Pose } from './objets3d';
import type { TerrainKey } from '../engine/board';

/** Fin des plantes du bord de la grille, et bout de ce que la caméra peut montrer, en cases depuis la grille. */
export const DEBUT = 2.5, BOUT = 17;
/** Devant la grille, la caméra ne voit guère plus de quatre cases. */
const DEVANT = 5.5;
const ad = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Terre { hf(x: number, z: number): number; dEdge(x: number, z: number): number; bruit(x: number, z: number, k?: number): number; /** hauteur de l'eau (marais) */ eau?: number }

/** Arbres et gros objets : combien, jusqu'où, et lesquels. `serre` : place libre voulue entre deux arbres (× hauteur). */
const BOIS: Record<TerrainKey, { n: number; de: number; serre: number; clair: number }> = {
  plaine: { n: 60, de: 3.4, serre: 0.55, clair: 0.56 }, bambou: { n: 150, de: 2.6, serre: 0.42, clair: 0.2 },
  colline: { n: 60, de: 3, serre: 0.55, clair: 0.5 }, riziere: { n: 55, de: 3.4, serre: 0.5, clair: 0.42 },
};

export function planterLointain(terrain: TerrainKey, hx: number, hz: number, variante: number, s: Terre): Pose[] {
  const out: Pose[] = [], pris: [number, number, number][] = [], P = E.rng(variante * 29 + 411), { hf, dEdge, bruit, eau } = s, B = BOIS[terrain];
  const place = (x: number, z: number, e: number) => { if (pris.some(p => Math.hypot(p[0] - x, p[1] - z) < (e + p[2]) / 2)) return false; pris.push([x, z, e]); return true; };
  const point = () => ({ x: (P() - 0.5) * 2 * (hx + BOUT - 3), z: -hz - BOUT + P() * (2 * hz + BOUT + DEVANT) });
  const mettre = (k: ObjetKey, x: number, z: number, h: number, sous: number, o: Partial<Pose> = {}) => out.push({ k, x, y: hf(x, z) - sous, z, h, rot: P() * 6.28, loin: true, ...o });
  const sec = (x: number, z: number, m = 0.06) => eau === undefined || hf(x, z) > eau + m;
  // arbres : par bosquets, plus serrés et plus nombreux en s'éloignant ; jamais devant ni sur les côtés du bas, où ils cacheraient les pions
  for (let i = 0, n = 0, larges = 0; i < 9000 && n < B.n; i++) {
    const { x, z } = point(), d = dEdge(x, z); if (terrain === 'plaine' && d < 7 && larges > 6) continue; // aucun conifère près de l'arène de plaine (Hervé, 20/12/2026)
    if (d < B.de || z > hz * 0.4 + Math.min(0, d - 6) * 0.3 || !sec(x, z) || bruit(x * 0.3, z * 0.3, 81) < B.clair - ad(5, 12, d) * 0.4) continue;
    const h = (1.9 + P() * 1.1) * (0.85 + ad(3, 10, d) * 0.4); if (!place(x, z, h * B.serre)) continue; n++;
    const t = P(), large = terrain !== 'colline' && d < 9 && larges < 7 && (t < 0.35 || (terrain === 'plaine' && d < 7));
    if (large) larges++;
    const k: ObjetKey = large ? (terrain === 'riziere' ? 'saule' : 'arbre') : terrain !== 'plaine' && d < 7 && t > 0.6 ? 'pin3' : 'cedre-loin';
    mettre(k, x, z, large ? h * 0.85 : h, 0.06, { sx: 0.9 + P() * 0.2, sz: 0.9 + P() * 0.2, teinte: k === 'cedre-loin' ? [0.66, 0.7, 0.66] : [0.82, 0.82, 0.8], ...(k === 'arbre' && terrain === 'bambou' ? { vert: true } : {}) });
  }
  // rochers : beaucoup sur la montagne, quelques-uns ailleurs
  const roches = terrain === 'colline' ? 70 : terrain === 'riziere' ? 16 : 22;
  for (let i = 0, n = 0; i < 2000 && n < roches; i++) {
    const { x, z } = point(), d = dEdge(x, z); if (d < DEBUT) continue;
    const gros = P() < (terrain === 'colline' ? 0.45 : 0.2) && z < hz * 0.5 && d > 3.2, h = gros ? 0.7 + P() * (terrain === 'colline' ? 1.1 : 0.4) : 0.16 + P() * 0.28;
    if (!place(x, z, h * 1.5)) continue; n++;
    mettre(gros ? (n % 2 ? 'rochers' : 'dresse') : n % 2 ? 'rochers-petit' : 'dresse-petit', x, z, h, h * (0.2 + P() * 0.15), { sx: 0.9 + P() * 0.4, sz: 0.9 + P() * 0.4 });
  }
  // buissons et petites plantes, par plaques
  const plantes: [ObjetKey, number, number][] = terrain === 'bambou' ? [['fougere-petite', 0.26, 90], ['buisson', 0.4, 10]] : terrain === 'riziere' ? [['roseaux', 0.85, 60], ['buisson', 0.4, 10]] : terrain === 'colline' ? [['buisson', 0.36, 12], ['fougere-petite', 0.24, 24]] : [['susuki', 0.5, 7], ['buisson', 0.42, 10]];
  for (const [k, h0, nb] of plantes) for (let i = 0, n = 0; i < 3000 && n < nb; i++) {
    const { x, z } = point(), d = dEdge(x, z); if (d < DEBUT - 0.2 || d > 11 || (k !== 'roseaux' && bruit(x * 0.55, z * 0.55, 83) < 0.45)) continue;
    if (k === 'roseaux' ? eau === undefined || hf(x, z) > eau + 0.05 || hf(x, z) < eau - 0.22 : !sec(x, z)) continue;
    const h = h0 * (0.8 + P() * 0.5) * (z > hz ? 0.65 : 1); if (!place(x, z, h * (k === 'roseaux' ? 0.35 : 0.7))) continue; n++;
    mettre(k, x, z, h, k === 'roseaux' ? 0 : 0.04, k === 'fougere-petite' ? { sansTrait: true, teinte: saisonOn() === 'automne' ? [0.62, 0.42, 0.26] : [0.5, 0.5, 0.5] } : {});
  }
  return out;
}

/** Herbes du dehors : elles prennent le relais de celles du bord en se mêlant à leurs dernières touffes, brins moins nombreux et plus larges. */
export function herbesLointaines(terrain: TerrainKey, hx: number, hz: number, tons: number[], { hf, dEdge, bruit, eau }: Terre) {
  const plaine = terrain === 'plaine', n = plaine ? 15000 : terrain === 'colline' ? 5000 : terrain === 'riziere' ? 16000 : 9000;
  const m = E.tallGrass(n, r => {
    const x = (r() - 0.5) * 2 * (hx + BOUT - 3), z = -hz - BOUT + r() * (2 * hz + BOUT + DEVANT), d = dEdge(x, z);
    if (d < 2 || r() > ad(2, 3.3, d) * (1 - ad(8, BOUT, d) * 0.55)) return null;
    if (bruit(x * (plaine ? 0.5 : 0.9), z * (plaine ? 0.5 : 0.9), 77) < (plaine ? 0.27 : eau !== undefined ? 0.18 : 0.42)) return null; // clairières (plaine), massifs (ailleurs)
    const y = hf(x, z); if (eau !== undefined && y < eau - 0.02) return null;
    return [x, y - 0.01, z, (plaine ? (z > hz ? 0.22 : 0.32) : 0.2) + r() * 0.08];
  }, 191, tons, undefined, 5, plaine ? 2 : 1); // hors de la plaine, l'herbe est trop basse pour qu'on voie ses brins se courber
  m.name = 'herbesLointaines'; return m;
}

/** Ombre des arbres et des rochers du dehors, à peindre dans le sol : 1 = pleine lumière. */
export function ombreLointaine(poses: Pose[]) {
  const l = poses.filter(p => p.h > 0.6 && p.k !== 'roseaux' && p.k !== 'susuki').map(p => ({ x: p.x + p.h * 0.1, z: p.z + p.h * 0.05, r: p.h * (p.h > 1.4 ? 0.42 : 0.7) }));
  return (x: number, z: number) => { let o = 1; for (const p of l) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) < p.r && Math.abs(dz) < p.r) o = Math.min(o, 0.5 + 0.5 * ad(0.25, 1, Math.hypot(dx, dz) / p.r)); } return o; };
}
