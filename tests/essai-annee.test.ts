import { expect, test } from 'vitest';
import * as C from '../src/engine/campaign';
import * as R from '../src/engine/recit';
import { anneeDEssai } from '../src/engine/essaiAnnee';
import { TYPES, level } from '../src/engine/board';
import { cle, ESSAI, PLACES } from '../src/ui/parties';

test('essai d\'une année (Hervé, 29/12/2026) : chaque année s\'ouvre au printemps, avec un clan prêt à partir et un passé qui se tient', () => {
  const xp: number[] = [0, 0, 0, 0];
  for (let seed = 1; seed <= 60; seed++) for (let an = 1; an <= C.ANNEES; an++) {
    const c = anneeDEssai(an, seed * 131, 'facile'), d = `année ${an}, ${seed}`;
    expect([c.annee || 1, c.step, c.path.length, c.status, !!c.hiver, c.ai, c.mode], d).toEqual([an, 0, 0, 'en_cours', false, 'facile', 'normal']);
    expect(c.clan.reduce((a, m) => a + TYPES[m.type].cost, 0), d).toBe(6); expect(c.clan.find(m => m.cid === c.lord)?.type, d).toBe('roi');
    expect((c.annees || []).map(a => a.gagnee), d).toEqual(Array(an - 1).fill(true)); expect(c.chroniques?.length || 0, d).toBe(an - 1);
    expect(c.koku, d).toBeGreaterThanOrEqual(0); expect(C.choices(c).length, d).toBeGreaterThan(0); expect(!!c.recit, d).toBe(an === 1); expect(!!c.ordre, d).toBe(an === 2);
    expect(R.sceneDue(c, 'route'), d).toBe(an === 1 ? 'ordre' : an === 2 ? 'mandat' : null);
    expect(C.repair(JSON.parse(JSON.stringify(c))).annee, d).toBe(c.annee); // elle s'enregistre et se reprend
    const n = C.choices(c)[0]; if (C.isFight(n)) expect(C.enter(c, n.id)!.units.some(u => u.owner === 1), d).toBe(true);
    xp[an - 1] += c.clan.find(m => m.cid === c.lord)!.xp / 60;
  }
  expect(xp[0]).toBe(0); expect(xp[1]).toBeGreaterThan(8); expect(xp[1]).toBeLessThan(18); expect(xp[3]).toBeGreaterThan(xp[2]); expect(level(Math.round(xp[3]))).toBeLessThan(5);
});
test('l\'essai a sa propre place, hors des trois parties gardées', () => {
  const l = Array.from({ length: PLACES }, (_, p) => cle(undefined, p)); expect(l).not.toContain(cle(undefined, ESSAI)); expect(new Set(l).size).toBe(PLACES);
});
