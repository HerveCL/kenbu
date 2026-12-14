import { describe, it, expect } from 'vitest';
import { sqWorld, sqCell } from '../src/ui/hexmath';

describe('arène en relief : cases ↔ positions', () => {
  it('chaque case revient à elle-même, centre et bords compris', () => {
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const w = sqWorld(x, y, 7);
      for (const [dx, dz] of [[0, 0], [0.45, 0], [-0.45, 0.45], [0, -0.45]]) expect(sqCell(w.x + dx, w.z + dz, 7)).toEqual({ x, y });
    }
  });
  it('arène centrée, joueur en bas (y grand = vers la caméra)', () => {
    expect(sqWorld(3, 3, 7)).toEqual({ x: 0, z: 0 });
    expect(sqWorld(0, 6, 7).z).toBeGreaterThan(sqWorld(0, 0, 7).z);
  });
  it('hors de l\'arène : aucune case', () => {
    expect(sqCell(-3.6, 0, 7)).toBeNull();
    expect(sqCell(0, 3.6, 7)).toBeNull();
  });
});
