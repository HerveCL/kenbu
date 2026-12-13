import { describe, it, expect } from 'vitest';
import { TERRAINS } from '../src/engine/board';
import type { TerrainKey } from '../src/engine/board';
import { STAT_PICTO, TERRAIN_PICTO, statPicto, terrainPicto } from '../src/ui/statPictos';
import type { StatKey } from '../src/ui/statPictos';

describe('pictos des caractéristiques et des terrains', () => {
  it('chaque terrain du jeu a son picto', () => {
    for (const t of Object.keys(TERRAINS) as TerrainKey[]) {
      expect(TERRAIN_PICTO[t].d.length).toBeGreaterThan(100);
      expect(terrainPicto(t)).toContain(`viewBox="0 0 ${TERRAIN_PICTO[t].s} ${TERRAIN_PICTO[t].s}"`);
    }
  });
  it('les 7 caractéristiques ont un picto carré, à la couleur du texte', () => {
    const keys: StatKey[] = ['dmg', 'init', 'move', 'hp', 'att', 'def', 'guard'];
    for (const k of keys) {
      expect(STAT_PICTO[k].d).toMatch(/^M /);
      expect(statPicto(k, 12)).toMatch(/width="12" height="12"[^>]*><path fill="currentColor"/);
    }
  });
});
