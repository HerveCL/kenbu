import { describe, it, expect } from 'vitest';
import { camGoal, camOn, camAt, camMs, dansVue, COMBAT_ZOOM, OVERVIEW, HEAD, type CamView, type Pt } from '../src/ui/arenaCam';

// Caméra de l'arène qui accompagne le pion qui joue (Hervé, 21/12/2026) : cadrage de l'action, sans va-et-vient brutal.
const half = { x: 4, z: 3 };
const inside = (v: CamView) => Math.abs(v.x) + half.x / v.zoom <= half.x + 1e-9 && v.z + half.z / v.zoom <= half.z + 1e-9 && half.z / v.zoom - v.z <= half.z + HEAD + 1e-9;

describe('caméra de l\'arène', () => {
  it('combat fini (ou caméra éteinte) : toute l\'arène', () => { expect(camGoal(null, [], [], half, { x: 1, z: 1, zoom: 1.5 })).toEqual(OVERVIEW); });
  it('la vue ne sort jamais de l\'arène, et le pion qui joue y est toujours', () => {
    let cur = OVERVIEW;
    for (let x = -3.5; x <= 3.5; x++) for (let z = -2.5; z <= 2.5; z++) {
      cur = camGoal({ x, z }, [], [{ x: -x, z }], half, cur);
      expect(inside(cur), JSON.stringify(cur)).toBe(true);
      expect(Math.abs(x - cur.x) < half.x / cur.zoom && z - cur.z < half.z / cur.zoom && cur.z - z <= half.z / cur.zoom - HEAD + 1e-9, `${x},${z} hors de la vue ${JSON.stringify(cur)}`).toBe(true);
    }
  });
  it('ne bouge pas tant que le duel reste à l\'écran', () => {
    const duel: Pt[] = [{ x: 0.5, z: 0.5 }, { x: 1.5, z: 0.5 }];
    const a = camGoal(duel[0], [], [duel[1]], half, OVERVIEW), b = camGoal(duel[1], [], [duel[0]], half, a);
    expect(a.zoom).toBe(COMBAT_ZOOM); expect(b).toBe(a);
  });
  it('jamais d\'effet de zoom d\'un pion à l\'autre, ni quand ses cases s\'éteignent après la marche (Hervé, 27/12/2026)', () => {
    let cur = camGoal({ x: -3, z: 1 }, [], [{ x: 3, z: -2 }], half, OVERVIEW), bouge = 0; const zooms = new Set([cur.zoom]);
    for (let i = 0; i < 60; i++) {
      const p = { x: ((i * 7) % 8) - 3.5, z: ((i * 5) % 6) - 2.5 }, cases: Pt[] = i % 2 ? [] : [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => ({ x: p.x + x, z: p.z + z })).filter(c => Math.abs(c.x) < half.x && Math.abs(c.z) < half.z);
      const v = camGoal(p, cases, [{ x: -p.x, z: -p.z }], half, cur); if (v !== cur) bouge++;
      zooms.add(v.zoom); expect(dansVue(half)(v, [p, ...cases]), JSON.stringify({ p, v })).toBe(true); cur = v;
    }
    expect([...zooms]).toEqual([COMBAT_ZOOM]); expect(bouge).toBeGreaterThan(10); // elle suit toujours le pion qui joue
  });
  it('à chaque nouveau pion elle va vers lui ; pendant son tour, elle reste en place tant que tout se voit', () => {
    const g = { x: -3.5, z: 0 }, d = { x: 3.5, z: 0 }, a = camGoal(g, [], [{ x: -2.5, z: 0 }], half, OVERVIEW), b = camGoal(d, [], [{ x: 2.5, z: 0 }], half, a);
    expect(a.x).toBeLessThan(-0.5); expect(b.x).toBeGreaterThan(0.5); expect(b.zoom).toBe(a.zoom);
    expect(camGoal({ x: 0, z: 0 }, [], [{ x: 1, z: 0 }], half, b, COMBAT_ZOOM, false)).toBe(b);
  });
  it('cases d\'un pion très rapide trop étalées : la vue s\'élargit juste assez pour toutes les montrer, sans sortir de l\'arène', () => {
    const cases = [{ x: 3.4, z: 0 }, { x: -3.4, z: 0 }, { x: 0, z: 2.4 }], v = camGoal({ x: 0, z: 0 }, cases, [], half, OVERVIEW);
    expect(v.zoom).toBeLessThan(COMBAT_ZOOM); expect(v.zoom).toBeGreaterThan(1); expect(inside(v)).toBe(true); expect(dansVue(half)(v, cases)).toBe(true);
    expect(camGoal({ x: 0, z: 0 }, [{ x: 4, z: 3 }, { x: -4, z: -3 }], [], half, v)).toBe(OVERVIEW); // rien ne suffit : toute l'arène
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
