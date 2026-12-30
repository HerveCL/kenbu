import { describe, expect, it } from 'vitest';
import { type TerrainKey } from '../src/engine/board';
import { LIEUX, suivant, voisin } from '../src/ui/essaiDecors';
import { ESSAIS } from '../src/ui/essaiCoups';
import { genreDe, SCENES } from '../src/ui/coupDecisif';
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
  it('les flèches passent au choix voisin et bouclent aux deux bouts', () => {
    expect(voisin(SAISONS, SAISONS[0], 1)).toBe(SAISONS[1]); expect(voisin(SAISONS, SAISONS[3], 1)).toBe(SAISONS[0]); expect(voisin(SAISONS, SAISONS[0], -1)).toBe(SAISONS[3]);
  });
  it('propose chaque coup décisif, avec des troupes qui le jouent vraiment en partie', () => {
    expect(new Set(ESSAIS.map(e => e.scene))).toEqual(new Set(Object.keys(SCENES))); expect(new Set(ESSAIS.map(e => e.id)).size).toBe(ESSAIS.length);
    for (const e of ESSAIS) { expect(genreDe({ type: e.qui, weapon: e.arme }, { type: e.contre }), e.id).toBe(SCENES[e.scene].genre); expect((e.loin || 1) > 1, e.id).toBe(e.arme === 'yumi'); }
  });
});
