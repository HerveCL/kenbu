import { describe, it, expect } from 'vitest';
import { camGoal, camAt, camMs, OVERVIEW, HEAD, type ArenaCam, type CamView, type Pt } from '../src/ui/arenaCam';

// Caméra de l'arène qui accompagne le pion qui joue (Hervé, 21/12/2026) : trois essais, sans va-et-vient brutal.
const half = { x: 4, z: 3 };
const inside = (v: CamView) => Math.abs(v.x) + half.x / v.zoom <= half.x + 1e-9 && v.z + half.z / v.zoom <= half.z + 1e-9 && half.z / v.zoom - v.z <= half.z + HEAD + 1e-9;

describe('caméra de l\'arène', () => {
  it('fixe, ou combat fini : toute l\'arène', () => {
    expect(camGoal('fixe', { x: 3, z: 2 }, [], half, OVERVIEW)).toEqual(OVERVIEW);
    for (const m of ['A', 'B', 'C'] as ArenaCam[]) expect(camGoal(m, null, [], half, { x: 1, z: 1, zoom: 1.5 })).toEqual(OVERVIEW);
  });
  it('la vue ne sort jamais de l\'arène, et le pion qui joue y est toujours', () => {
    for (const m of ['A', 'B', 'C'] as ArenaCam[]) { let cur = OVERVIEW;
      for (let x = -3.5; x <= 3.5; x++) for (let z = -2.5; z <= 2.5; z++) {
        cur = camGoal(m, { x, z }, [{ x: -x, z }], half, cur);
        expect(inside(cur), m + JSON.stringify(cur)).toBe(true);
        expect(Math.abs(x - cur.x) < half.x / cur.zoom && z - cur.z < half.z / cur.zoom && cur.z - z <= half.z / cur.zoom - HEAD + 1e-9, `${m} ${x},${z} hors de la vue ${JSON.stringify(cur)}`).toBe(true);
      } }
  });
  it('B : ne bouge pas tant que le duel reste à l\'écran', () => {
    const duel: Pt[] = [{ x: 0.5, z: 0.5 }, { x: 1.5, z: 0.5 }];
    const a = camGoal('B', duel[0], [duel[1]], half, OVERVIEW), b = camGoal('B', duel[1], [duel[0]], half, a);
    expect(a.zoom).toBeGreaterThan(1.3); expect(b).toBe(a);
  });
  it('A : d\'un bout à l\'autre de l\'arène, la vue bouge de moins de deux cases', () => {
    const l = camGoal('A', { x: -3.5, z: 0 }, [], half, OVERVIEW), r = camGoal('A', { x: 3.5, z: 0 }, [], half, l);
    expect(r.x - l.x).toBeGreaterThan(0); expect(r.x - l.x).toBeLessThan(2);
  });
  it('glissement doux : part et arrive exactement, sans à-coup', () => {
    const a = { x: -2, z: 0, zoom: 1.2 }, b = { x: 2, z: 1, zoom: 1.6 };
    expect(camAt(a, b, 0)).toEqual(a); const e = camAt(a, b, 1); expect(e.x).toBeCloseTo(2); expect(e.zoom).toBeCloseTo(1.6);
    expect(Math.abs(camAt(a, b, 0.05).x - a.x)).toBeLessThan(0.02);
    expect(camMs(a, b)).toBeGreaterThanOrEqual(700); expect(camMs(a, b)).toBeLessThanOrEqual(1200);
  });
});
