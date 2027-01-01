import { test } from 'vitest'; import { appendFileSync } from 'fs';
import * as S from '../src/engine/board'; import * as A from '../src/engine/arena'; import * as C from '../src/engine/campaign';
const N = +(process.env.N || 20), ai = 'normal' as const, vars = (process.env.V || 'rien,caches,messager,riz,col,escorte').split(',');
const CL = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'nodachi' }, { type: 'soldat', weapon: 'yumi' }] as any[];
const CL2 = [...CL.map(e => ({ ...e })), { type: 'soldat', weapon: 'katana' }] as any[];
test('x', () => {
  for (const step of (process.env.STEPS || '1,4').split(',').map(Number)) for (const v of vars) {
    let n = 0, won = 0, met = 0, man = 0, t = 0, morts = 0, cach = 0, decouverts = 0;
    for (let seed = 1; seed <= N; seed++) {
      const c = C.newCampaign({ seed, ai, clan: CL as any });
      if (step >= 3) { C.recruit; c.koku = 99; try { C.recruit(c, 'soldat', 'katana'); } catch {} c.clan.forEach(m => { m.xp = 5; }); }
      c.step = step; c.path = [c.nodes.find(x => x.step === step - 1)!.id];
      const nd = c.nodes.filter(x => x.step === step).find(x => x.kind === 'bataille') || c.nodes.find(x => x.step === step)!;
      nd.kind = 'bataille'; delete nd.goal; nd.clan ||= 'Hayate'; if (v === 'caches') (nd as any).caches = true; else if (v !== 'rien') nd.goal = v as any;
      c.nodes.filter(x => x !== nd).forEach(x => { if (x.step <= step) delete x.goal; });
      c.path = [nd.id]; c.step = step; c.current = { node: nd.id, tries: 0 } as any;
      const g = C.battle(c); if (g.caches) cach++;
      const avant = g.units.filter(u => u.owner === 0).length, prevu = g.caches?.tour;
      g.phase = 'play'; let k = 0;
      while (g.winner === null && k++ < 200) { S.aiPlan(g, 'normal').forEach(p => S.move(g, p.id, p.q, p.r)); S.endTurn(g, A.resolver('B', seed + k, { 0: 'normal', 1: ai })); if (prevu && !g.caches && g.turnCount < prevu) { decouverts++; (g as any).caches = undefined; } }
      n++; if (g.winner === 0) won++; if (g.objective?.met) met++; if (g.objective?.manque) man++; t += g.turnCount / 2; morts += avant - g.units.filter(u => u.owner === 0).length;
    }
    appendFileSync('/tmp/bench.txt', `étape ${step + 1} ${v}: gagnées ${Math.round(100 * won / n)} %, rempli ${Math.round(100 * met / n)}, manqué ${Math.round(100 * man / n)}, tours ${(t / n).toFixed(1)}, tombés ${(morts / n).toFixed(1)}, cachés ${cach}\n`);
  }
}, 3600000);
