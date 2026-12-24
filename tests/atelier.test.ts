import { describe, expect, it } from 'vitest';
import { type TerrainKey } from '../src/engine/board';
import { LIEUX, suivant } from '../src/ui/essaiDecors';
import { SAISONS, type Saison } from '../src/ui/saisons';

describe('atelier des décors', () => {
  it('propose chaque terrain, sur le plateau et dans l’arène', () => {
    for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as TerrainKey[]) { expect(LIEUX.some(l => l.arene === t)).toBe(true); expect(LIEUX.some(l => l.domine === t)).toBe(true); }
  });
  it('le défilement passe par chaque lieu dans chaque saison avant de recommencer', () => {
    const vus = new Set<string>(); let l = LIEUX[0].id, s: Saison = SAISONS[0];
    for (let i = 0; i < LIEUX.length * 4; i++) { vus.add(l + s); [l, s] = suivant(l, s); }
    expect(vus.size).toBe(LIEUX.length * 4); expect([l, s]).toEqual([LIEUX[0].id, SAISONS[0]]);
  });
});
