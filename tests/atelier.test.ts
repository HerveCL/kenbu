import { describe, expect, it } from 'vitest';
import { newGame, rng, type TerrainKey } from '../src/engine/board';
import { dominer, LIEUX, suivant } from '../src/ui/essaiDecors';
import { SAISONS, type Saison } from '../src/ui/saisons';

describe('atelier des décors', () => {
  it('propose chaque terrain, sur le plateau et dans l’arène', () => {
    for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as TerrainKey[]) { expect(LIEUX.some(l => l.arene === t)).toBe(true); expect(LIEUX.some(l => l.domine === t)).toBe(true); }
  });
  it('le terrain choisi couvre deux cases sur cinq, le reste est en plaine, toujours pareil pour un même tirage', () => {
    const t = newGame({ seed: 5, terrain: true, size: 4, shape: 'allonge' }).terrain, a = dominer(t, 'bambou', rng(9));
    expect(Object.keys(a).sort()).toEqual(Object.keys(t).sort());
    expect(Object.values(a).filter(x => x === 'bambou').length).toBe(Math.round(Object.keys(t).length * 0.4));
    expect(new Set(Object.values(a))).toEqual(new Set(['bambou', 'plaine']));
    expect(dominer(t, 'bambou', rng(9))).toEqual(a);
    expect(new Set(Object.values(dominer(t, 'plaine', rng(9))))).toEqual(new Set(['plaine']));
  });
  it('le défilement passe par chaque lieu dans chaque saison avant de recommencer', () => {
    const vus = new Set<string>(); let l = LIEUX[0].id, s: Saison = SAISONS[0];
    for (let i = 0; i < LIEUX.length * 4; i++) { vus.add(l + s); [l, s] = suivant(l, s); }
    expect(vus.size).toBe(LIEUX.length * 4); expect([l, s]).toEqual([LIEUX[0].id, SAISONS[0]]);
  });
});
