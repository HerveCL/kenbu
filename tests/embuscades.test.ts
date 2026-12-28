import { appendFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as C from '../src/engine/campaign';
import * as M from '../src/engine/embuscades';
import { devantLeGuet } from '../src/ui/nature3d';

const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
const neuve = (seed: number, clan = CLAN) => C.newCampaign({ seed, ai: 'normal', clan });
/** Avance d'une étape sans jouer : la bataille est gagnée ou perdue d'office. */
function avancer(c: C.Campaign, won = true) {
  const n = C.choices(c)[0], g = C.enter(c, n.id);
  if (g) { g.winner = won ? 0 : 1; C.accept(c, C.outcome(c, g, [])); }
}
/** Le combat, joué par l'ordinateur dans les deux camps. */
function livrer(c: C.Campaign, ai: S.AiLevel = 'normal') {
  const f = M.combat(c), g = S.newGame({ seed: M.graine(c) }); g.units = [...f.att, ...f.def];
  return M.regler(c, g.units, S.applyCombat(g, f, A.result(A.autoResolve(A.create(f, { seed: M.graine(c), ai: { 0: 'normal', 1: ai } })))));
}
/** Pose une embuscade et décide de son issue : hommes tombés et bandits tombés. */
function issue(c: C.Campaign, tombes: number[], gagne: boolean) {
  const f = M.combat(c), g = S.newGame({ seed: 1 }); g.units = [...f.att, ...f.def];
  const ids = gagne ? f.att.map(u => u.id) : [], morts = f.def.filter(u => tombes.includes(u.cid!)).map(u => u.id);
  return M.regler(c, g.units, S.applyCombat(g, f, { attWin: !gagne, deadIds: [...ids, ...morts], kills: gagne ? { 1: ids.length } : {}, log: [] }));
}

describe('embuscades en route', () => {
  it('une ou deux par an, jamais de suite, ni à la première marche, ni à celle du château', () => {
    const nombres = new Set<number>();
    for (let s = 1; s <= 300; s++) {
      const l = M.etapesPrevues(neuve(s)); nombres.add(l.length);
      expect(l.every(x => x >= 2 && x <= C.STEPS - 2)).toBe(true); expect(l.length < 2 || l[1] - l[0] > 1).toBe(true);
    }
    expect([...nombres].sort()).toEqual([1, 2]);
  });
  it('sur une année entière : la bande va avec le terrain, et les chasseurs ne suivent qu\'une défaite', () => {
    const vues = new Set<string>();
    for (let s = 1; s <= 120; s++) {
      const c = neuve(s); let n = 0;
      while (c.step < C.STEPS - 1) {
        const perdu = c.results[c.path[c.path.length - 1]] === 'defaite', id = C.choices(c)[0].id, b = M.guetteurs(c, id), relief = c.nodes.find(x => x.id === id)!.relief;
        expect(M.guetteurs(c, id)).toBe(b);
        if (b) {
          n++; vues.add(b); expect(c.step).toBeGreaterThanOrEqual(2); expect(c.step).toBeLessThanOrEqual(C.STEPS - 2);
          if (b === 'chasseurs') expect(perdu).toBe(true); else expect(b === 'nobushi').toBe(relief === 'montagne' || relief === 'foret');
          M.tomber(c, id, b); issue(c, [], true); expect(M.reprendre(c)!.id).toBe(id); expect(M.guetteurs(c, id)).toBeNull();
        }
        avancer(c, (s + c.step) % 3 > 0);
      }
      expect(n).toBeLessThanOrEqual(2); expect(M.guetteurs(c, C.choices(c)[0].id)).toBeNull();
    }
    expect([...vues].sort()).toEqual(['chasseurs', 'nobushi', 'ronin']);
  });
  it('chaque bande une seule fois par année, et jamais des rōnin à la fois en route et au sanctuaire', () => {
    let deux = 0, enRoute = 0, auSanctuaire = 0;
    for (let s = 1; s <= 600; s++) {
      const c = neuve(s), bandes: string[] = []; let halte = 0;
      while (c.step < C.STEPS - 1) {
        // une halte dès qu'il y en a une, pour croiser le plus de sanctuaires possible
        const o = C.choices(c), id = (o.find(n => n.kind === 'sanctuaire') || o[s % o.length]).id, b = M.guetteurs(c, id);
        if (b) { bandes.push(b); const kind = o.find(n => n.id === id)!.kind; M.tomber(c, id, b); issue(c, [], true); M.reprendre(c); expect(C.choices(c).find(n => n.id === id)!.kind).toBe(kind); }
        const g = C.enter(c, id);
        if (g) { g.winner = (s + c.step) % 2 ? 0 : 1; C.accept(c, C.outcome(c, g, [])); }
        else if (c.rest!.kind === 'sanctuaire') { expect(c.rest!.event).toBeDefined(); if (c.rest!.event === 'ronin') halte++; }
      }
      expect(new Set(bandes).size, `campagne ${s} : ${bandes}`).toBe(bandes.length);
      const r = bandes.includes('ronin'); expect(+r + halte, `campagne ${s}`).toBeLessThanOrEqual(1);
      if (bandes.length === 2) deux++; if (r) enRoute++; auSanctuaire += halte;
    }
    for (const n of [deux, enRoute, auSanctuaire]) expect(n).toBeGreaterThan(20); // les trois cas se présentent vraiment
  });
  it('jamais dans « Les trois provinces », ni contre un homme seul', () => {
    const c = neuve(3); while (!M.etapesPrevues(c).includes(c.step)) avancer(c);
    const id = C.choices(c)[0].id; expect(M.guetteurs(c, id)).not.toBeNull();
    expect(M.guetteurs({ ...c, genre: 'provinces' }, id)).toBeNull(); expect(M.guetteurs({ ...c, clan: c.clan.slice(0, 1) }, id)).toBeNull();
  });
  it('trois de nos hommes au plus, autant de bandits, sans bonus de zone ni « côte à côte »', () => {
    const c = neuve(5, [...CLAN.slice(0, 1), ...Array.from({ length: 3 }, () => ({ type: 'soldat', weapon: 'katana' } as S.ClanEntry))]);
    const e = M.tomber(c, 1, 'nobushi'), f = M.combat(c), a = A.create(f, { seed: 1 });
    expect(new Set(e.nous).size).toBe(3); expect(f.att.length).toBe(3); expect(f.att.every(u => u.bande === 'nobushi' && u.owner === 1)).toBe(true);
    expect(a.fighters.some(x => x.mods?.def?.why.includes('zone'))).toBe(false);
    const [x, y] = a.fighters.filter(z => z.bande); x.x = 2; x.y = 4; y.x = 2; y.y = 5;
    expect(A.coteACote(a, x)).toBe(false);
    c.embuscade = undefined; c.clan = c.clan.slice(0, 2); expect(M.tomber(c, 1, 'ronin').eux).toBe(2);
    expect(S.unitLabel(M.combat(c).att[1])).toBe('le rōnin');
  });
  it('gagnée : expérience et un peu de riz ; la marche reprend dans la même province', () => {
    const c = neuve(7), koku = c.koku; M.tomber(c, 1, 'nobushi'); const b = issue(c, [], true), avant = JSON.stringify(c.clan);
    expect(b.koku).toBe(M.PRISE); expect(JSON.stringify(c.clan)).toBe(avant); // rien avant la reprise
    expect(M.reprendre(c)!.id).toBe(1); expect(c.koku).toBe(koku + M.PRISE); expect(c.embuscade).toBeUndefined(); expect(c.clan.some(m => m.xp === S.XP_BATAILLE)).toBe(true); expect(c.clan.every(m => !m.neuf)).toBe(true);
  });
  it('la redevance du shogun part au départ, au montant annoncé, avant ce que rapporte la route', () => {
    const c = neuve(7); c.koku = 31; c.step = 2; c.verse = undefined; const du = C.redevance(c); expect(du).toBe(8);
    M.tomber(c, 1, 'nobushi'); expect(c.koku).toBe(31 - du); expect(C.redevance(c)).toBe(0); issue(c, [], true); M.reprendre(c); expect(c.koku).toBe(31 - du + M.PRISE);
  });
  it('perdue : le riz part, jamais sous zéro', () => {
    const c = neuve(7); c.koku = 3; M.tomber(c, 1, 'ronin'); expect(issue(c, [], false).koku).toBe(-3); M.reprendre(c); expect(c.koku).toBe(0);
  });
  it('les tombés sont blessés ou morts ; les morts sont au mémorial, dans la chronique et comptés à la fin de l\'année', () => {
    let blesses = 0, morts = 0;
    for (let s = 1; s <= 60; s++) {
      const c = neuve(s), ash = c.clan[2]; avancer(c); avancer(c); if (c.clan.length < 3) continue;
      const n = C.choices(c)[0]; M.tomber(c, n.id, 'nobushi'); issue(c, [ash.cid], true); M.reprendre(c); const m = c.clan.find(x => x.cid === ash.cid);
      if (m) { blesses++; expect(m.wounds.length).toBe(1); continue; }
      morts++; expect(c.memorial).toMatchObject([{ name: ash.name, province: n.province }]);
      avancer(c); expect(c.chronique!.at(-1)!.enRoute).toMatchObject([{ name: ash.name }]); expect(c.chronique!.at(-1)!.morts).toEqual([]);
      while (!c.hiver) avancer(c); expect(c.chroniques![0].partis).toBe(3); expect(c.chroniques![0].rentres).toBe(2);
    }
    expect(blesses).toBeGreaterThan(morts); expect(morts).toBeGreaterThan(5);
  });
  it('le taishō tombe en route : il faut nommer un survivant avant de repartir, et l\'embuscade ne revient pas', () => {
    for (let s = 1; s < 200; s++) {
      const c = neuve(s); while (!M.etapesPrevues(c).includes(c.step)) avancer(c);
      const n = C.choices(c)[0]; M.tomber(c, n.id, M.guetteurs(c, n.id)!); issue(c, [c.lord], false); M.reprendre(c); if (c.clan.length === 3) continue;
      expect(C.sansTaisho(c)).toBe(true); expect(() => C.enter(c, n.id)).toThrow(); C.nommer(c, c.clan[0].cid);
      expect(M.guetteurs(c, n.id)).toBeNull(); C.enter(c, n.id); return;
    }
    throw new Error('jamais mort');
  });
  it('toute l\'armée meurt en route : l\'année est perdue', () => {
    for (let s = 1; s < 400; s++) {
      const c = neuve(s, CLAN.slice(0, 2)); avancer(c); avancer(c); M.tomber(c, C.choices(c)[0].id, 'ronin'); issue(c, c.clan.map(m => m.cid), false);
      if (M.reprendre(c)) continue;
      expect(c.hiver?.gagnee).toBe(false); expect(c.chroniques![0].partis).toBe(2); return;
    }
    throw new Error('jamais anéantie');
  });
  it('un kit utilisé contre les bandits est complété comme après une bataille', () => {
    const c = neuve(9); M.tomber(c, 1, 'nobushi'); const f = M.combat(c); expect(f.def.reduce((a, u) => a + (u.kit || 0), 0)).toBe(c.kits);
    const g = S.newGame({ seed: 1 }); g.units = [...f.att, ...f.def]; M.regler(c, g.units, S.applyCombat(g, f, { attWin: false, deadIds: f.att.map(u => u.id), kills: {}, log: [], kits: {} }));
    expect(c.embuscade!.bilan!.kits).toBe(0); M.reprendre(c); expect(c.kits).toBe(C.KITS_START);
  });
  it('l\'année suivante repart de rien', () => { const c = neuve(4); c.embuscades = [{ step: 2, bande: 'nobushi', won: true, morts: [] }]; while (!c.hiver) avancer(c); expect(c.embuscades).toHaveLength(1); });

  it('aucun arbre ne cache les bandits quand la caméra commence derrière eux ; ceux du fond restent', () => {
    const [hx, hz] = [5, 3];
    expect(devantLeGuet({ x: 6, z: 0, h: 2.6 }, hx, hz)).toBe(true);
    expect(devantLeGuet({ x: 5.5, z: 3.5, h: 2 }, hx, hz)).toBe(true);
    expect(devantLeGuet({ x: 6, z: 0, h: 0.3 }, hx, hz)).toBe(false); // fougère
    expect(devantLeGuet({ x: 6, z: -4.5, h: 2.6 }, hx, hz)).toBe(false); // au fond
    expect(devantLeGuet({ x: -6, z: 0, h: 2.6 }, hx, hz)).toBe(false); // de notre côté
  });
  // Mesures : SIM=1 EMB=oui|non N=100 npx vitest run tests/embuscades.test.ts -t mesure
  it.skipIf(!process.env.SIM)('mesure : campagnes d\'un an, ordinateur contre ordinateur', () => {
    const avec = process.env.EMB !== 'non', N = +(process.env.N || 100); let gagnees = 0, emb = 0, prises = 0, morts = 0; const par: Record<string, number> = {};
    for (let s = 1; s <= N; s++) {
      const c = neuve(s);
      const releve = () => { if (C.sansTaisho(c)) C.nommer(c, [...c.clan].sort((a, b) => b.xp - a.xp)[0].cid); };
      while (!c.hiver) {
        const o = C.choices(c), nd = o.find(n => c.clan.some(m => m.wounds.length) && n.kind === 'village') || o.find(n => n.kind === 'bataille') || o[0], b = avec && M.guetteurs(c, nd.id);
        if (b) { M.tomber(c, nd.id, b); const r = livrer(c); emb++; par[b] = (par[b] || 0) + 1; if (r.won) prises++; morts += r.hommes.filter(h => h.mort).length; if (!M.reprendre(c)) break; releve(); }
        let g = C.enter(c, nd.id);
        for (let essai = 0; g; essai++) {
          g.phase = 'play'; const reps: S.CombatReport[] = []; let t = 0;
          while (g.winner === null && t++ < 200) { S.aiPlan(g, 'normal').forEach(p => S.move(g!, p.id, p.q, p.r)); reps.push(...S.endTurn(g, A.resolver('B', s + t + essai * 5003, { 0: 'normal', 1: 'normal' }))); }
          const r = C.outcome(c, g, reps); if (r.canRetry) { g = C.retry(c); continue; }
          C.accept(c, r); releve(); break;
        }
        if (c.hiver) break;
        if (c.rest?.kind === 'sanctuaire') { try { C.sanctuary(c); } catch { /* trop pauvre */ } }
        c.clan.forEach(m => m.wounds.filter(w => w !== 'convalescence' && w !== 'cicatrice').forEach(w => { if (c.koku >= C.healPrice(c)) C.heal(c, m.cid, w); }));
        while (C.clanPoints(c) < C.nextCap(c) && c.koku >= 5) C.recruit(c, 'soldat', 'katana');
      }
      if (c.hiver?.gagnee) gagnees++;
    }
    if (process.env.SORTIE) appendFileSync(process.env.SORTIE, `${avec ? 'oui' : 'non'} : ${gagnees}/${N} années gagnées ; ${emb} embuscades, ${prises} gagnées, ${morts} morts ${JSON.stringify(par)}\n`);
    console.log(`embuscades ${avec ? 'oui' : 'non'} : ${gagnees}/${N} années gagnées ; ${emb} embuscades, ${prises} gagnées, ${morts} morts ${JSON.stringify(par)}`);
  }, 3600000);
});
