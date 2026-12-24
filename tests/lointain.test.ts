import { describe, expect, it } from 'vitest';
import { BOUT, DEBUT, planterLointain } from '../src/ui/lointain';
import { natureArena, vnoise } from '../src/ui/nature3d';
import { arSize } from '../src/ui/hexmath';

const HX = arSize({ w: 6, h: 8 }).ex / 2, HZ = arSize({ w: 6, h: 8 }).ez / 2, bord = (x: number, z: number) => Math.max(Math.abs(x) - HX, Math.abs(z) - HZ);
const terre = { hf: (x: number, z: number) => vnoise(x * 0.5, z * 0.5), dEdge: bord, bruit: vnoise };
describe('décor au-delà des abords de l\'arène (Hervé, 24/12/2026 : il s\'arrêtait net à trois cases de la grille)', () => {
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) for (const v of [0, 131, 977]) it(`${t} ${v} : rien contre la grille, aucun trou jusqu'au bord de l'image, aucun arbre devant`, () => {
    const l = planterLointain(t, HX, HZ, v, terre);
    expect(l).toEqual(planterLointain(t, HX, HZ, v, terre)); // le même à chaque reprise du combat
    expect(Math.min(...l.map(p => bord(p.x, p.z)))).toBeGreaterThan(DEBUT - 0.3);
    for (const p of l) if (p.h > 1.4) expect(p.z).toBeLessThan(HZ * 0.4 + 0.01);
    if (t === 'plaine') expect(l.some(p => /pin|cedre/.test(p.k) && bord(p.x, p.z) < 7)).toBe(false); // Hervé, 20/12/2026
    // ce que montre la caméra au plus bas, tournée à fond : des objets loin au fond, à gauche et à droite
    for (const cote of [-1, 1]) expect(l.filter(p => p.x * cote > 2 && p.z < -HZ - 5 && p.h > 0.6).length).toBeGreaterThan(3);
    expect(Math.max(...l.map(p => bord(p.x, p.z)))).toBeGreaterThan(BOUT - 5);
  });
  it('le sol des cases ne bouge pas', () => { const d = natureArena(HX * 2, HZ * 2, 'riziere', {}); expect(Math.abs(d.userData.hf(0, 0) - d.userData.hf(1, 1))).toBeLessThan(0.05); });
});
