import { expect, it } from 'vitest';
import { CLANS_DU_JEU } from '../src/engine/clansHistoires';
import { CONQUETE, START_PROVINCE } from '../src/engine/campaign';
import { reserve } from '../src/engine/personnages';
import { cadrageClans } from '../src/ui/clans';
import { TERRES } from '../src/ui/provinces';

it('chaque clan est sur la même terre que dans « Les trois provinces », et a ses seigneurs', () => {
  expect(CLANS_DU_JEU.map(c => [c.province, c.nom])).toEqual([[START_PROVINCE, 'Hishi'], ...['Suruga', 'Ise', 'Shinano'].map(p => [p, CONQUETE.find(t => t.province === p)!.clan])]);
  for (const c of CLANS_DU_JEU) { expect(TERRES[c.province]).toBeTruthy(); expect(reserve(c.nom === 'Hishi' ? 0 : 1, 'roi', c.nom).length).toBeGreaterThanOrEqual(3); expect(c.histoire).toHaveLength(2); }
});
it('les quatre terres sont entières sur la carte, qui remplit toujours sa place', () => {
  for (const [W, H] of [[1114, 1080], [710, 768], [572, 600], [2000, 1440], [900, 1200]]) {
    const v = cadrageClans(W, H);
    expect(v.x).toBeGreaterThanOrEqual(0); expect(v.y).toBeGreaterThanOrEqual(0); expect(v.x + W / v.k).toBeLessThanOrEqual(2000.01); expect(v.y + H / v.k).toBeLessThanOrEqual(1125.01);
    for (const t of Object.values(TERRES)) for (const [x, y] of t.bord) { expect((x - v.x) * v.k).toBeGreaterThan(0); expect((x - v.x) * v.k).toBeLessThan(W); expect((y - v.y) * v.k).toBeGreaterThan(0); expect((y - v.y) * v.k).toBeLessThan(H); }
  }
});
