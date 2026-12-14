import { describe, it, expect } from 'vitest';
import { sqWorld, sqCell, sqSize } from '../src/ui/hexmath';

const UP = { w: 6, h: 8 }, LONG = { w: 6, h: 8, rot: true };
describe('arène en relief : cases ↔ positions', () => {
  it('chaque case revient à elle-même, centre et bords compris (debout et en longueur)', () => {
    for (const g of [UP, LONG]) for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) {
      const w = sqWorld(x, y, g);
      for (const [dx, dz] of [[0, 0], [0.45, 0], [-0.45, 0.45], [0, -0.45]]) expect(sqCell(w.x + dx, w.z + dz, g)).toEqual({ x, y });
    }
  });
  it('téléphone : arène debout, centrée, joueur en bas (y grand = vers la caméra)', () => {
    expect(sqSize(UP)).toEqual({ ex: 6, ez: 8 });
    expect(sqWorld(0, 0, UP)).toEqual({ x: -2.5, z: -3.5 });
    expect(sqWorld(0, 7, UP).z).toBeGreaterThan(sqWorld(0, 0, UP).z);
  });
  it('PC : arène en longueur, ton clan (y = 7) à gauche, l\'adversaire (y = 0) à droite', () => {
    expect(sqSize(LONG)).toEqual({ ex: 8, ez: 6 });
    expect(sqWorld(0, 7, LONG).x).toBeLessThan(0);
    expect(sqWorld(0, 0, LONG).x).toBeGreaterThan(0);
    expect(sqWorld(0, 7, LONG).x).toBe(-3.5);
  });
  it('hors de l\'arène : aucune case', () => {
    expect(sqCell(-3.1, 0, UP)).toBeNull();
    expect(sqCell(0, 4.1, UP)).toBeNull();
    expect(sqCell(-4.1, 0, LONG)).toBeNull();
    expect(sqCell(0, 3.1, LONG)).toBeNull();
  });
});
