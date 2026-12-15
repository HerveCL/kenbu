import { test, expect } from 'vitest';
import { appendFileSync } from 'node:fs';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
// Niveaux de l'IA (Hervé, 15/12/2026). Les longues mesures (parties complètes) ne tournent qu'avec SIM=1 : SIM=1 N=40 npx vitest run tests/niveaux-ia.test.ts (résultats dans /tmp/sim.txt)
const N = +(process.env.N || 30), out = (s: string) => { if (process.env.SIM) appendFileSync('/tmp/sim.txt', s + '\n'); };
const T: S.TerrainKey[] = ['plaine', 'bambou', 'colline', 'riziere'];
const W: S.WeaponKey[] = ['wakizashi', 'katana', 'nodachi', 'kanabo', 'yumi'];
const TY: S.UnitType[] = ['roi', 'cavalier', 'soldat'];
function army(rand: () => number, owner: S.Player, n: number, id0: number): S.Unit[] {
  return Array.from({ length: n }, (_, i) => ({ id: id0 + i, owner, type: TY[Math.floor(rand() * 3)], weapon: W[Math.floor(rand() * 5)], q: 0, r: 0, xp: 0, leftZone: true, revealed: true, attacking: false, moved: 0 } as S.Unit));
}
function arenaMatch(L0: S.AiLevel, L1: S.AiLevel, mirror = true) {
  let w0 = 0, n = 0;
  for (let i = 1; i <= N * 2; i++) {
    const rand = S.rng(i * 37);
    const na = 1 + Math.floor(rand() * 3), nd = 1 + Math.floor(rand() * 3);
    const att = army(rand, 0, na, 1), def = mirror ? att.map(u => ({ ...u, id: u.id + 10, owner: 1 as S.Player })) : army(rand, 1, nd, 10);
    const terr = T[i % 4];
    for (const swap of [false, true]) { // mêmes armées, niveaux échangés
      const lv = swap ? { 0: L1, 1: L0 } : { 0: L0, 1: L1 };
      const st = A.autoResolve(A.create({ q: 0, r: 0, terrain: terr, att, def } as S.Combat, { seed: i, kanabo: 'B', ai: lv }));
      const ownerWin = st.winner === 'att' ? 0 : 1;
      if ((ownerWin === 0) !== swap) w0++; n++;
    }
  }
  return Math.round(100 * w0 / n);
}
function play(seed: number, lv: [S.AiLevel, S.AiLevel]) {
  const g = S.newGame({ seed, terrain: true, shape: 'allonge' } as any); g.rules = { renfort: true } as any;
  const rand = S.rng(seed);
  S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play';
  let guard = 0, t = 0;
  while (g.winner === null && guard++ < 200) { const t0 = performance.now(); S.aiPlan(g, lv[g.turn]).forEach(p => S.move(g, p.id, p.q, p.r)); t = Math.max(t, performance.now() - t0); S.endTurn(g, A.resolver('B', seed, { 0: lv[0], 1: lv[1] })); }
  return { w: g.winner, t };
}
test('arène, armées identiques : normal bat facile, difficile bat normal (les deux camps jouent chaque côté)', () => {
  const a = arenaMatch('normal', 'facile'), b = arenaMatch('difficile', 'normal');
  out('arène (miroir) normal vs facile : ' + a + ' %, difficile vs normal : ' + b + ' %');
  expect(a).toBeGreaterThanOrEqual(60);
  expect(b).toBeGreaterThanOrEqual(54);
}, 60000);
test('plateau difficile : ne triche pas sur les armes cachées', () => {
  const plans = (['katana', 'yumi', 'kanabo'] as S.WeaponKey[]).map(w => {
    const g = S.newGame({ seed: 5, terrain: true, shape: 'allonge' } as any); g.rules = { renfort: true } as any;
    const rand = S.rng(5);
    S.autoPlace(g, 0, [{ type: 'cavalier', weapon: w }, { type: 'cavalier', weapon: w }, { type: 'soldat', weapon: w }, { type: 'soldat', weapon: w }], rand);
    S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play'; g.turn = 1;
    return JSON.stringify(S.aiPlan(g, 'difficile'));
  });
  expect(new Set(plans).size).toBe(1);
}, 60000);
test('les trois niveaux jouent une partie complète', () => {
  for (const lv of S.AI_LEVELS) { const r = play(3, [lv, lv]); expect(r.w).not.toBeNull(); }
}, 120000);
const SKIP = !process.env.SIM;
for (const pair of [['normal', 'facile'], ['difficile', 'normal']] as [S.AiLevel, S.AiLevel][]) (SKIP ? test.skip : test)(pair.join(' vs '), () => {
  let w = 0, d = 0, tmax = 0, n = 0;
  for (let i = 1; i <= N; i++) for (const sw of [false, true]) { // mêmes clans, niveaux échangés
    const lv: [S.AiLevel, S.AiLevel] = sw ? [pair[1], pair[0]] : pair; const r = play(i, lv); n++;
    tmax = Math.max(tmax, r.t); if (r.w === -1) d++; else if ((r.w === 0) !== sw) w++;
  }
  out('plateau ' + pair.join(' vs ') + ' : ' + Math.round(100 * w / n) + ' % (nuls ' + d + '/' + n + ', IA plateau max ' + Math.round(tmax) + ' ms)');
}, 600000);
