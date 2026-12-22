import { describe, it, expect } from 'vitest';
import { camGoal, camOn, camWider, camAt, camMs, OVERVIEW, HEAD, type CamView, type Pt } from '../src/ui/arenaCam';

// Caméra de l'arène qui accompagne le pion qui joue (Hervé, 21/12/2026) : cadrage de l'action, sans va-et-vient brutal.
const half = { x: 4, z: 3 };
const inside = (v: CamView) => Math.abs(v.x) + half.x / v.zoom <= half.x + 1e-9 && v.z + half.z / v.zoom <= half.z + 1e-9 && half.z / v.zoom - v.z <= half.z + HEAD + 1e-9;

describe('caméra de l\'arène', () => {
  it('combat fini (ou caméra éteinte) : toute l\'arène', () => { expect(camGoal(null, [], half, { x: 1, z: 1, zoom: 1.5 })).toEqual(OVERVIEW); });
  it('la vue ne sort jamais de l\'arène, et le pion qui joue y est toujours', () => {
    let cur = OVERVIEW;
    for (let x = -3.5; x <= 3.5; x++) for (let z = -2.5; z <= 2.5; z++) {
      cur = camGoal({ x, z }, [{ x: -x, z }], half, cur);
      expect(inside(cur), JSON.stringify(cur)).toBe(true);
      expect(Math.abs(x - cur.x) < half.x / cur.zoom && z - cur.z < half.z / cur.zoom && cur.z - z <= half.z / cur.zoom - HEAD + 1e-9, `${x},${z} hors de la vue ${JSON.stringify(cur)}`).toBe(true);
    }
  });
  it('ne bouge pas tant que le duel reste à l\'écran', () => {
    const duel: Pt[] = [{ x: 0.5, z: 0.5 }, { x: 1.5, z: 0.5 }];
    const a = camGoal(duel[0], [duel[1]], half, OVERVIEW), b = camGoal(duel[1], [duel[0]], half, a);
    expect(a.zoom).toBeGreaterThan(1.3); expect(b).toBe(a);
  });
  it('vue qui s\'élargit (case dorée cachée par le bandeau) : cran par cran, sans sortir de l\'arène, jusqu\'à toute l\'arène', () => {
    let v = camGoal({ x: 3.5, z: 2.5 }, [{ x: 1.5, z: 2.5 }], half, OVERVIEW), n = 0; expect(v.zoom).toBeGreaterThan(1.3);
    while (v !== OVERVIEW && n++ < 20) { const w = camWider(v, half); expect(w.zoom).toBeLessThan(v.zoom); expect(inside(w), JSON.stringify(w)).toBe(true); v = w; }
    expect(v).toBe(OVERVIEW);
  });
  it('glissement doux : part et arrive exactement, sans à-coup', () => {
    const a = { x: -2, z: 0, zoom: 1.2 }, b = { x: 2, z: 1, zoom: 1.6 };
    expect(camAt(a, b, 0)).toEqual(a); const e = camAt(a, b, 1); expect(e.x).toBeCloseTo(2); expect(e.zoom).toBeCloseTo(1.6);
    expect(Math.abs(camAt(a, b, 0.05).x - a.x)).toBeLessThan(0.02);
    expect(camMs(a, b)).toBeGreaterThanOrEqual(700); expect(camMs(a, b)).toBeLessThanOrEqual(1200);
  });
  it('pion cliqué : la vue se centre sur lui, même au bord, et garde le zoom du joueur', () => {
    expect(camOn({ x: 3.5, z: 2.5 }, 2).zoom).toBe(2);
    expect(camOn({ x: 3.5, z: 2.5 }, 1.2).zoom).toBe(1.2);
    expect(camOn({ x: 3.5, z: 2.5 }, 1).zoom).toBeGreaterThan(1.2); // toute l'arène montrée : on s'approche un peu
    expect(camOn({ x: 3.5, z: 2.5 }, 1).x).toBe(3.5);
  });
});
