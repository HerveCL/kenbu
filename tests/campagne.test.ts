import { describe, test, expect } from 'vitest';
import { estAffaire, repondreAffaire } from '../src/engine/renommee';
import { repondreSeul } from '../src/engine/rencontres';
import { appendFileSync } from 'node:fs';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as C from '../src/engine/campaign';
import { estChoix, refuse, repondreOrdre, villagesFermes } from '../src/engine/ordre';
import * as R from '../src/engine/recit';
import * as An from '../src/engine/annees';
import { visages } from '../src/engine/names';
import { cleVisage, KAMON, nbVisages, personnage } from '../src/engine/personnages';
// Mode campagne (fiche « Kenbu – Mode campagne », choix d'Hervé le 21/12/2026). Mesures longues : SIM=1 N=100 npx vitest run tests/campagne.test.ts (résultats dans /tmp/sim.txt) ; FROM=31 et AI=normal pour partager une mesure entre plusieurs lancements
const out = (s: string) => { if (process.env.SIM) appendFileSync('/tmp/sim.txt', s + '\n'); };
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];

test('carte mixte : 8 étapes, départ et château fixes, chaque province a une entrée et une sortie, vraies provinces sans doublon', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const m = C.makeMap(seed);
    const step = (s: number) => m.filter(n => n.step === s);
    expect(step(0).map(n => n.province)).toEqual([C.START_PROVINCE]);
    expect(step(7).map(n => n.kind)).toEqual(['chateau']);
    expect(step(7)[0].province).toBe(C.CASTLE_PROVINCE);
    for (let s = 1; s < 7; s++) {
      expect(step(s).length).toBeGreaterThanOrEqual(2); expect(step(s).length).toBeLessThanOrEqual(3);
      expect(step(s).some(n => C.isFight(n.kind))).toBe(true);
    }
    m.forEach(n => {
      if (n.step < 7) { expect(n.next.length).toBeGreaterThan(0); n.next.forEach(id => expect(m.find(x => x.id === id)!.step).toBe(n.step + 1)); }
      if (n.step > 0) expect(m.some(p => p.next.includes(n.id))).toBe(true);
      expect(C.PROVINCES.some(p => p.name === n.province)).toBe(true);
      if (C.isFight(n.kind)) expect(C.CLANS).toContain(n.clan);
    });
    expect(new Set(m.map(n => n.province)).size).toBe(m.length);
  }
});

test('le clan de départ : 6 points au plus et un taishō obligatoire', () => {
  expect(() => C.newCampaign({ clan: [{ type: 'cavalier', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }] })).toThrow();
  expect(() => C.newCampaign({ clan: [{ type: 'roi', weapon: 'katana' }, { type: 'roi', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }] })).toThrow();
  const c = C.newCampaign({ seed: 3, clan: CLAN });
  expect(c.clan.find(m => m.cid === c.lord)!.type).toBe('roi');
  expect(new Set(c.clan.map(m => m.name)).size).toBe(3);
  expect([C.capFor(0), C.capFor(1), C.capFor(2), C.capFor(6), C.capFor(7)]).toEqual([6, 6, 7, 7, 8]);
});

test('blessures : bras −1 ATT, côtes −2 PV, œil −1 INI et −1 portée d\'arc, jambe −1 déplacement dans l\'arène', () => {
  const base = { type: 'cavalier' as S.UnitType, weapon: 'yumi' as S.WeaponKey, xp: 0 };
  const s0 = S.stats(base);
  expect(S.stats({ ...base, wounds: ['bras'] }).att).toBe(s0.att - 1);
  expect(S.stats({ ...base, wounds: ['cotes'] }).hp).toBe(s0.hp - 2);
  expect(S.stats({ ...base, wounds: ['oeil'] }).init).toBe(s0.init - 1);
  expect(S.stats({ ...base, wounds: ['cicatrice'] })).toEqual(s0);
  const u = (w: S.WoundKey[]) => ({ id: 1, owner: 0, ...base, wounds: w, q: 0, r: 0, leftZone: true, revealed: true, attacking: false, moved: 0 } as S.Unit);
  const foe = { ...u([]), id: 2, owner: 1, type: 'soldat', weapon: 'katana' } as S.Unit;
  const mk = (w: S.WoundKey[]) => A.create({ q: 0, r: 0, terrain: 'plaine', att: [u(w)], def: [foe] } as S.Combat, { seed: 1 });
  const f0 = A.fighter(mk([]), 1)!, A1 = mk(['jambe', 'oeil']), f1 = A.fighter(A1, 1)!;
  expect(f1.move).toBe(f0.move - 1);
  expect(A.rangeOf(A1, f1)).toBe(A.rangeOf(mk([]), f0) - 1);
  // au bambou (portée 2), l'œil blessé ne descend pas sous 2
  const Ab = A.create({ q: 0, r: 0, terrain: 'bambou', att: [u(['oeil'])], def: [foe] } as S.Combat, { seed: 1 });
  expect(A.rangeOf(Ab, A.fighter(Ab, 1)!)).toBe(2);
});

test('la bataille reprend le clan de campagne : XP, blessures, noms et numéros de pion', () => {
  const c = C.newCampaign({ seed: 5, clan: CLAN });
  c.clan[1].xp = 4; c.clan[1].wounds = ['bras'];
  const g = C.enter(c, C.choices(c)[0].id)!;
  expect(g.rules?.renfort).toBe(true);
  const mine = g.units.filter(u => u.owner === 0);
  expect(mine.length).toBe(3);
  const cav = mine.find(u => u.cid === c.clan[1].cid)!;
  expect(cav.xp).toBe(4); expect(cav.wounds).toEqual(['bras']); expect(cav.name).toBe(c.clan[1].name);
  const pts = g.units.filter(u => u.owner === 1).reduce((a, u) => a + S.TYPES[u.type].cost, 0);
  expect(pts).toBe(6);
  expect(C.choices(c)).toEqual([]); // pas d'autre province pendant la bataille
});

describe('convalescence (Hervé, 28/12/2026)', () => {
  const blesse = (genre?: 'provinces') => { const c = C.newCampaign({ seed: 5, clan: CLAN, ...(genre ? { genre } : {}) }); c.koku = 99; c.clan[1].wounds = ['bras', 'cicatrice']; return c; };
  test('le soin enlève l\'effet de la blessure et laisse PV −1, une fois par blessure soignée ; on ne soigne pas une convalescence', () => {
    const c = blesse(), m = c.clan[1], sain = S.stats({ ...m, wounds: [] } as never), prix = C.healPrice(c);
    C.heal(c, m.cid, 'bras'); expect([m.wounds, c.koku]).toEqual([['cicatrice', 'convalescence'], 99 - prix]);
    expect(S.stats(m as never)).toEqual({ ...sain, hp: sain.hp - 1 });
    m.wounds.push('jambe'); C.heal(c, m.cid, 'jambe'); expect(S.stats(m as never).hp).toBe(sain.hp - 2);
    expect(() => C.heal(c, m.cid, 'convalescence')).toThrow(); expect(S.WOUND_KEYS).not.toContain('convalescence');
  });
  test('une blessure soignée ne compte pas pour la troisième, mortelle', () => {
    const vivants = (w: S.WoundKey[]) => { let n = 0; for (let seed = 1; seed <= 40; seed++) n += fall(seed, true, w).o.wounded.length; return n; };
    expect(vivants(['convalescence', 'convalescence', 'convalescence'])).toBe(vivants([])); expect(vivants(['bras', 'jambe'])).toBe(0);
  });
  test('« Les trois provinces » n\'ont pas d\'hiver : le soin y guérit d\'un coup, et personne ne rentre à Mikawa', () => {
    const c = blesse('provinces'), m = c.clan[1]; expect(C.peutRentrer(c, m)).toBe(false); C.heal(c, m.cid, 'bras'); expect(m.wounds).toEqual(['cicatrice']);
  });
  test('un blessé rentre à Mikawa avec son arme : sa place se libère ; ni celui qui mène l\'armée, ni un homme sain ou seulement balafré', () => {
    const c = blesse(), [chef, m, sain] = c.clan, avant = C.clanPoints(c), arme = m.weapon; chef.wounds = ['bras']; sain.wounds = ['cicatrice'];
    expect(() => C.rentrer(c, chef.cid)).toThrow(); expect(() => C.rentrer(c, sain.cid)).toThrow();
    C.rentrer(c, m.cid); expect(c.clan).not.toContain(m); expect(c.village).toEqual([m]); expect(m.weapon).toBe(arme); expect(C.clanPoints(c)).toBe(avant - S.TYPES[m.type].cost); expect(c.koku).toBe(99);
  });
});

/** Fait tomber tout ton clan dans un combat gagné ou perdu par ton camp, et renvoie le résultat. */
function fall(seed: number, sideWon: boolean, wounds: S.WoundKey[] = []) {
  const c = C.newCampaign({ seed, clan: CLAN });
  c.clan.forEach(m => { m.wounds = wounds.slice(); });
  const g = C.enter(c, C.choices(c)[0].id)!;
  const mine = g.units.filter(u => u.owner === 0), foes = g.units.filter(u => u.owner === 1);
  const rep = { q: 0, r: 0, terrain: 'plaine', attackers: mine.map(u => ({ ...u })), defenders: foes.map(u => ({ ...u })), attWin: sideWon, log: [], dead: mine.map(u => ({ ...u })) } as S.CombatReport;
  g.units = sideWon ? foes.slice(0, 0) : foes; g.winner = sideWon ? 0 : 1;
  return { c, o: C.outcome(c, g, [rep]) };
}
test('pion tombé : survit blessé à 75 % si son camp gagne le combat, 50 % s\'il le perd (retraite, Hervé 21/12/2026)', () => {
  let w = 0, l = 0, n = 0;
  for (let seed = 1; seed <= 300; seed++) { w += 3 - fall(seed, true).o.dead.length; l += 3 - fall(seed, false).o.dead.length; n += 3; }
  out('survie : combat gagné ' + Math.round(100 * w / n) + ' %, perdu ' + Math.round(100 * l / n) + ' %');
  expect(w / n).toBeGreaterThan(0.69); expect(w / n).toBeLessThan(0.81);
  expect(l / n).toBeGreaterThan(0.44); expect(l / n).toBeLessThan(0.56);
  expect(fall(1, false).o.koku).toBe(8); // retraite : 8 koku après une défaite
});
test('une 3e blessure est mortelle', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { o } = fall(seed, true, ['bras', 'cicatrice']);
    expect(o.wounded.length).toBe(0); expect(o.dead.length).toBe(3);
  }
});
test('mort du taishō : la campagne continue tant qu\'il reste un homme ; mode normal : la bataille perdue se recommence une fois, pas en mode Honneur', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { c, o } = fall(seed, false);
    expect(o.canRetry).toBe(true);
    const before = JSON.stringify(c.clan);
    const g2 = C.retry(c);
    expect(JSON.stringify(c.clan)).toBe(before);
    expect(g2.units.filter(u => u.owner === 0).length).toBe(3);
    expect(() => C.retry(c)).toThrow();
    const aneanti = o.dead.length === 3;
    C.accept(c, o);
    // toute l'armée morte : l'année est perdue et l'hiver vient plus tôt (Hervé, 26/12/2026) ; la partie, elle, continue
    expect(c.status).toBe('en_cours'); expect(!!c.hiver).toBe(aneanti); expect(C.sansTaisho(c)).toBe(!aneanti && o.dead.some(d => d.type === 'roi'));
    if (aneanti) { expect(c.hiver!.gagnee).toBe(false); expect(c.hiver!.why).toMatch(/anéantie/); }
  }
  const h = C.newCampaign({ seed: 2, mode: 'honneur', clan: CLAN });
  const g = C.enter(h, C.choices(h)[0].id)!; g.winner = 1;
  expect(C.outcome(h, g, []).canRetry).toBe(false);
  expect(() => C.retry(h)).toThrow();
});

test('koku : gains de victoire, doublés en élite ; camp : plafond de points, prix, soins moins chers au village, promotion au niveau 3', () => {
  const c = C.newCampaign({ seed: 9, clan: CLAN });
  const g = C.enter(c, C.choices(c)[0].id)!;
  const kills = g.units.filter(u => u.owner === 1).length;
  const rep = { q: 0, r: 0, terrain: 'plaine', attackers: [], defenders: [], attWin: true, log: [], dead: g.units.filter(u => u.owner === 1).map(u => ({ ...u })) } as unknown as S.CombatReport;
  g.units = g.units.filter(u => u.owner === 0); g.winner = 0;
  const o = C.outcome(c, g, [rep]);
  expect(o.koku).toBe(C.GAINS.victoire + C.GAINS.ennemi * kills);
  C.accept(c, o);
  expect(c.koku).toBe(o.koku); expect(c.step).toBe(1);
  expect(() => C.recruit(c, 'soldat', 'katana')).toThrow(); // 6 points sur 6
  expect(() => C.promote(c, c.clan[1].cid)).toThrow(); // niveau trop bas
  c.step = 2; // plafond 7
  const k = c.koku, rat = [...(c.ratelier || [])], m = C.recruit(c, 'soldat', 'yumi'); expect(c.koku).toBe(k - C.PRICES.soldat);
  C.rearm(c, m.cid, 'nodachi'); expect([c.koku, m.weapon, m.arme?.type]).toEqual([k - C.PRICES.soldat, 'nodachi', 'nodachi']); expect(c.ratelier || []).toEqual(rat); // l'arme d'une recrue se choisit sans payer
  C.rearm(c, m.cid, 'yumi');
  expect(C.clanPoints(c)).toBe(7);
  expect(() => C.recruit(c, 'soldat', 'katana')).toThrow();
  c.clan[0].wounds = ['jambe']; c.koku = 20;
  C.heal(c, c.clan[0].cid, 'jambe'); expect(c.koku).toBe(20 - C.PRICES.soin);
  c.clan[0].wounds = ['jambe']; c.rest = { node: 0, kind: 'village' };
  C.heal(c, c.clan[0].cid, 'jambe'); expect(c.koku).toBe(20 - C.PRICES.soin - C.PRICES.soinVillage);
  c.koku = 20; C.buyKit(c); expect(c.kits).toBe(3); expect(() => C.buyKit(c)).toThrow(); // 2 offerts, un seul de plus (Hervé, 25/12/2026)
  expect(() => C.dismiss(c, c.lord)).toThrow();
  C.dismiss(c, c.clan[3].cid); c.step = 7; c.koku = 30; c.clan[1].xp = 10;
  C.promote(c, c.clan[1].cid); expect(c.clan[1].type).toBe('roi');
  expect(C.clanPoints(c)).toBeLessThanOrEqual(8);
});

test('ennemis sans expérience aux 2 premières batailles, vétérans ensuite ; 2 kits de soin au départ, portés par le taishō d\'abord', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const c = C.newCampaign({ seed, clan: CLAN });
    expect(c.kits).toBe(C.KITS_START);
    c.nodes.forEach(n => {
      if (!C.isFight(n.kind)) return;
      const xp = C.enemyClan(c, n).reduce((a, e) => a + (e.xp || 0), 0);
      if (n.step < 2) expect(xp).toBe(0);
      if (n.kind === 'chateau') expect(xp).toBeGreaterThan(0);
    });
    const g = C.enter(c, C.choices(c)[0].id)!;
    const lord = g.units.find(u => u.cid === c.lord)!;
    expect(lord.kit).toBe(1);
    expect(g.units.filter(u => u.owner === 0).reduce((a, u) => a + (u.kit || 0), 0)).toBe(2);
    expect(g.units.filter(u => u.owner === 1).some(u => u.kit)).toBe(false);
  }
});

test('kits de soin : on choisit qui les porte (Hervé, 23/12/2026)', () => {
  const c = C.newCampaign({ seed: 4, clan: CLAN }), qui = () => [...C.porteurs(c).keys()], [lord, a, b] = [c.lord, ...c.clan.filter(m => m.cid !== c.lord).map(m => m.cid)];
  c.kits = 1; expect(qui()).toEqual([lord]);
  C.giveKit(c, lord, b); expect(qui()).toEqual([b]);
  expect(() => C.giveKit(c, lord, a)).toThrow(); expect(() => C.giveKit(c, b, b)).toThrow();
  // un kit acheté va au taishō, sans toucher à celui qu'on a confié ; une recrue plus gradée ne prend pas le kit d'une autre
  c.koku = 40; C.buyKit(c); expect(qui()).toEqual([b, lord]);
  C.giveKit(c, lord, a); c.step = 7; C.recruit(c, 'soldat', 'katana'); expect(qui().sort()).toEqual([a, b].sort());
  // au combat, ce sont bien eux qui les portent, et le kit d'un porteur tombé est perdu
  c.step = 0; const g = C.enter(c, C.choices(c)[0].id)!;
  expect(g.units.filter(u => u.owner === 0 && u.kit).map(u => u.cid).sort()).toEqual([a, b].sort());
  g.units = g.units.filter(u => u.owner === 0 && u.cid !== b); g.winner = 0;
  const o = C.outcome(c, g, []); expect(o.kits).toBe(1);
  C.accept(c, o); expect(c.kits).toBe(2); expect(qui()).toEqual([a, lord]); // complétés à 2 pour la bataille suivante (Hervé, 25/12/2026)
  // le porteur renvoyé laisse son kit au clan
  c.kits = 1; C.dismiss(c, a); expect(c.kits).toBe(1); expect(qui()).toEqual([lord]);
  // ancienne sauvegarde, sans porteurs choisis : comme avant, le taishō d'abord
  delete c.porteurs; c.kits = 2; expect(qui()[0]).toBe(lord);
});

test('au moins 2 kits au début de chaque bataille, offerts ; un kit acheté et gardé reste (Hervé, 25/12/2026)', () => {
  expect([0, 1, 2, 3, 4].map(C.kitsApres)).toEqual([2, 2, 2, 3, 3]);
  const c = C.newCampaign({ seed: 6, clan: CLAN }); c.kits = 0; delete c.rencontres; expect(C.repair(c).kits).toBe(2); // campagne commencée avant la règle
  C.enter(c, C.choices(c)[0].id); c.current!.beforeKits = 0; const g = C.retry(c);
  expect(g.units.filter(u => u.owner === 0).reduce((a, u) => a + (u.kit || 0), 0)).toBe(2);
});

test('kit de soin dans l\'arène : +3 PV à soi ou à un allié collé, sans perdre son tour (Hervé, 24/12/2026), un par tour ; les kits non utilisés restent au clan', () => {
  const mk = (id: number, owner: S.Player, extra: Partial<S.Unit> = {}) => ({ id, owner, type: 'cavalier', weapon: 'katana', q: 0, r: 0, xp: 0, leftZone: true, revealed: true, attacking: false, moved: 0, ...extra } as S.Unit);
  const A1 = A.create({ q: 0, r: 0, terrain: 'plaine', att: [mk(1, 0, { kit: 2 }), mk(2, 0)], def: [mk(3, 1)] } as S.Combat, { seed: 2 });
  const f = A.fighter(A1, 1)!, ally = A.fighter(A1, 2)!;
  A1.active = 1; ally.x = f.x + 1; ally.y = f.y; ally.hp = 2;
  expect(A.healTargets(A1, f).map(o => o.id)).toEqual([2]);
  expect(A.aiChoose(A1, 'normal')).toMatchObject([{ type: 'soin', id: 2 }, { type: 'move' }, {}]); // il soigne, puis joue
  A.doHeal(A1, 2);
  expect(ally.hp).toBe(5); expect(f.kit).toBe(1); expect(A1.active).toBe(1); // c'est toujours à lui
  expect(A.healTargets(A1, f)).toEqual([]); // un seul kit par tour
  const c = [...A.reach(A1, f).values()][0]; A.doMove(A1, c.x, c.y); expect(A1.moved).toBe(true);
  A.pass(A1); expect(A1.soigne).toBeUndefined();
  expect(A.result(A1).kits).toEqual({ 1: 1 });
  // au plateau, le pion garde ce qu'il lui reste
  const g = S.newGame({ seed: 1, shape: 'allonge' }); const u = S.addUnit(g, 0, 'roi', 'katana', -4, 0, { kit: 2 });
  S.applyCombat(g, { q: 0, r: 0, terrain: 'plaine', att: [u], def: [] } as S.Combat, { attWin: true, deadIds: [], kills: {}, log: [], kits: { [u.id]: 1 } });
  expect(u.kit).toBe(1);
  // sans kit (partie normale), rien ne change
  const A2 = A.create({ q: 0, r: 0, terrain: 'plaine', att: [mk(1, 0)], def: [mk(3, 1)] } as S.Combat, { seed: 2 });
  expect(A.healTargets(A2, A.fighter(A2, 1)!)).toEqual([]);
  expect(A.result(A2).kits).toBeUndefined();
});

test('carte : brouillard (traversées, choix ; château caché jusqu’à la dernière marche) et traces des batailles', () => {
  const c = C.newCampaign({ seed: 7, clan: CLAN });
  const v0 = C.visible(c).map(n => n.step).sort();
  expect(v0).toEqual([0]);
  const g = C.enter(c, C.choices(c)[0].id)!; g.winner = 0;
  C.accept(c, C.outcome(c, g, []));
  expect(c.results[c.path[0]]).toBe('victoire');
  const v1 = C.visible(c);
  expect(v1.filter(n => n.step === 1).length).toBe(C.choices(c).length);
  expect(v1.some(n => n.step === 2 || n.kind === 'chateau')).toBe(false);
  c.scout = true;
  expect(C.visible(c).some(n => n.step === 2)).toBe(true);
  c.scout = false; const but = c.nodes.find(n => n.kind === 'chateau')!, avant = c.nodes.find(n => n.next.includes(but.id))!;
  c.path = [c.path[0], avant.id]; c.step = but.step;
  expect(C.visible(c)).toContain(but);
});

test('une campagne commencée avec 6 étapes se finit en 6 : château au bout, levée de 8 pour l\'assaut', () => {
  const c = C.newCampaign({ seed: 7, clan: CLAN });
  // ancienne sauvegarde : le château juste après l'étape 5
  const castle = c.nodes.find(n => n.kind === 'chateau')!;
  c.nodes = c.nodes.filter(n => n.step < 5).concat([{ ...castle, step: 5 }]);
  c.nodes.filter(n => n.step === 4).forEach(n => { n.next = [castle.id]; });
  expect(C.stepsOf(c)).toBe(6);
  c.path = [c.nodes.find(n => n.step === 4)!.id]; c.step = 5;
  expect(C.nextCap(c)).toBe(8);
  expect(C.choices(c).map(n => n.kind)).toEqual(['chateau']);
  expect(C.enemyClan(c, C.choices(c)[0]).reduce((a, e) => a + S.TYPES[e.type].cost, 0)).toBe(8);
  const g = C.enter(c, castle.id)!; g.winner = 0; C.accept(c, C.outcome(c, g, []));
  expect([c.status, c.hiver?.gagnee, c.annees]).toEqual(['en_cours', true, [{ annee: 1, gagnee: true, rival: castle.clan }]]); expect(C.choices(c)).toEqual([]);
});
test('le clan rival ne se rencontre qu\'au château', () => {
  for (let seed = 1; seed <= 50; seed++) { const m = C.makeMap(seed), rival = m.find(n => n.kind === 'chateau')!.clan; expect(m.filter(n => n.clan === rival).length).toBe(1); }
});

// ---------- batailles à objectif : tenir le col, escorte (validées par Hervé le 21/12/2026) ----------
const withGoal = (goal: S.ObjectiveKind, seed = 5) => { const c = C.newCampaign({ seed, clan: CLAN }); c.nodes[0].goal = goal; const g = C.enter(c, c.nodes[0].id)!; g.phase = 'play'; g.turn = 0; return { c, g }; };
const put = (g: S.Game, u: S.Unit, k: string) => { [u.q, u.r] = k.split(',').map(Number); };
const mineOf = (g: S.Game) => g.units.filter(u => u.owner === 0);

test('objectifs : jamais à la 1re bataille, au château ni au camp retranché ; jamais deux fois le même dans l\'année, une bataille livrée sur trois environ sort de l\'ordinaire avec les hommes cachés ; la carte des campagnes d\'avant ne change pas', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) C.makeMap(seed).forEach(n => {
    if (!n.goal) return;
    seen.add(n.goal); expect(n.kind).toBe('bataille'); expect(n.step).toBeGreaterThan(0);
  });
  expect([...seen].sort()).toEqual(['col', 'escorte', 'messager', 'riz']);
  // part comptée sur les combats livrés en route (routes tirées au hasard), pas sur toute la carte : on ne traverse qu'une province par étape
  let fights = 0, goals = 0, caches = 0; const rand = S.rng(77);
  for (let seed = 1; seed <= 2000; seed++) {
    const map = C.makeMap(seed), c = { nodes: map, path: [] as number[] } as unknown as C.Campaign;
    for (let n: C.MapNode | undefined = map[0]; n;) {
      c.path.push(n.id); C.objectifsUniques(c);
      if (C.isFight(n.kind)) { fights++; if (n.goal) goals++; if (n.caches) caches++; }
      if (!n.next.length) { const f = c.path.map(id => map[id].goal).filter(Boolean); expect(new Set(f).size, `graine ${seed}`).toBe(f.length); }
      const to: number = n.next[Math.floor(rand() * n.next.length)]; n = map.find(m => m.id === to);
    }
  }
  out('part des combats livrés à objectif : ' + Math.round(1000 * goals / fights) / 10 + ' %');
  out('part des combats livrés avec des hommes cachés : ' + Math.round(1000 * caches / fights) / 10 + ' %');
  expect(goals / fights).toBeGreaterThan(0.21); expect(goals / fights).toBeLessThan(0.26); expect(caches / fights).toBeGreaterThan(0.05); expect(caches / fights).toBeLessThan(0.08);
  // campagne commencée avant les objectifs : bataille ordinaire
  const c = C.newCampaign({ seed: 5, clan: CLAN }); c.nodes.forEach(n => delete n.goal);
  expect(C.enter(c, C.choices(c)[0].id)!.objective).toBeUndefined();
});
// ---------- messager, riz du village, hommes cachés (choisis par Hervé les 01 et 02/01/2027) ----------
const tourPasse = (g: S.Game, qui: S.Player) => { g.turn = qui; S.closeTurn(g, 0); };
test('les objectifs de l\'année : deux sur quatre, et l\'année suivante montre les deux autres', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const a = C.objectifsDe(seed), b = C.objectifsDe(seed + 1000, a);
    expect(new Set([...a, ...b]).size).toBe(4);
    C.makeMap(seed + 1000, [], false, false, a).forEach(n => { if (n.goal) expect(b).toContain(n.goal); });
  }
});
test('hommes cachés : une seule étape par année, jamais avec un objectif, ni à la première bataille, ni à la dernière, ni contre le vieil ami', () => {
  let vus = 0;
  for (let seed = 1; seed <= 200; seed++) for (const recit of [false, true]) {
    const n = C.makeMap(seed, [], recit).filter(x => x.caches); vus += n.length ? 1 : 0;
    expect(new Set(n.map(x => x.step)).size).toBeLessThanOrEqual(1);
    n.forEach(x => { expect(x.goal).toBeUndefined(); expect(x.kind).toBe('bataille'); expect(C.ETAPES_CACHES).toContain(x.step); });
  }
  expect(vus).toBeGreaterThan(200);
});
test('messager, riz et hommes cachés : l\'ennemi a une levée de plus', () => {
  const n = C.makeMap(3)[0], sans = C.enemyPoints({ ...n, goal: undefined });
  for (const goal of ['col', 'messager', 'riz'] as const) expect(C.enemyPoints({ ...n, goal })).toBe(sans + 1);
  expect(C.enemyPoints({ ...n, goal: undefined, caches: true })).toBe(sans + 1); expect(C.enemyPoints({ ...n, goal: 'escorte' })).toBe(sans);
});
test('le messager : toujours un cavalier ; abattu, la bataille est gagnée avec 5 koku de plus', () => {
  for (let seed = 1; seed <= 20; seed++) { const { g } = withGoal('messager', seed), m = g.units.find(u => u.id === g.objective!.cible)!; expect([m.owner, m.type]).toEqual([1, 'cavalier']); }
  const { c, g } = withGoal('messager'); g.units = g.units.filter(u => u.id !== g.objective!.cible); tourPasse(g, 0);
  expect([g.winner, g.objective!.met]).toEqual([0, true]);
  const o = C.outcome(c, g, []); expect([o.won, o.goal, !!o.passe]).toEqual([true, true, false]);
  C.accept(c, o); expect(c.detour).toBeUndefined();
});
test('le messager passe par ton bord : la bataille continue sans lui, et l\'ennemi suivant a une levée de plus', () => {
  const { c, g } = withGoal('messager'), m = g.units.find(u => u.id === g.objective!.cible)!;
  put(g, m, g.objective!.cells.find(k => !g.units.some(u => S.key(u.q, u.r) === k))!); tourPasse(g, 1);
  expect([g.winner, g.objective!.manque, g.units.includes(m)]).toEqual([null, true, false]);
  g.units = g.units.filter(u => u.owner === 0); tourPasse(g, 0); expect(g.winner).toBe(0);
  const o = C.outcome(c, g, []); expect([o.won, o.passe]).toEqual([true, true]); expect(o.goal).toBeFalsy();
  const avant = C.leveeEnnemie(c, c.nodes[3]); C.accept(c, o);
  expect(c.detour).toBe(true); expect(C.leveeEnnemie(c, c.nodes[3])).toBe(avant + 1);
});
test('le riz : deux réserves sauvées pendant six tours de l\'ennemi ; celle où il finit son tour brûle', () => {
  const { g } = withGoal('riz'), o = g.objective!, e = g.units.filter(u => u.owner === 1)[0];
  expect([o.cells.length, o.need, S.pasLibres(g)]).toEqual([3, 6, true]);
  const loin = [e.q, e.r]; put(g, e, o.cells[0]); tourPasse(g, 0); expect(o.brule || []).toEqual([]); tourPasse(g, 1); expect(o.brule).toEqual([o.cells[0]]);
  [e.q, e.r] = loin; for (let t = 1; t < 6; t++) { expect(g.winner).toBe(null); tourPasse(g, 1); }
  expect([g.winner, o.met]).toEqual([0, true]);
});
test('le riz : deux réserves brûlées, l\'objectif est manqué et il reste à battre l\'ennemi ; l\'armée battue avant, le riz est sauvé', () => {
  const { c, g } = withGoal('riz'), o = g.objective!, [a, b] = g.units.filter(u => u.owner === 1);
  put(g, a, o.cells[0]); put(g, b, o.cells[2]); tourPasse(g, 1); expect([g.winner, o.manque]).toEqual([null, true]);
  g.units = g.units.filter(u => u.owner === 0); tourPasse(g, 0); expect(g.winner).toBe(0); expect(C.outcome(c, g, []).goal).toBeFalsy();
  const x = withGoal('riz'); x.g.units = x.g.units.filter(u => u.owner === 0); tourPasse(x.g, 0); expect([x.g.winner, x.g.objective!.met]).toEqual([0, true]);
});
const avecCaches = (seed = 5, clan = CLAN) => { const c = C.newCampaign({ seed, clan }); delete c.nodes[0].goal; c.nodes[0].caches = true; const g = C.enter(c, c.nodes[0].id)!; g.phase = 'play'; g.turn = 0; return { c, g }; };
test('hommes cachés : un tiers de l\'armée, jamais son chef, dans un bois ou une montagne ; ils sortent au troisième tour de l\'ennemi', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { c, g } = avecCaches(seed), armee = C.armeeEnnemie(c, c.nodes[0]), h = g.caches?.units || [];
    expect(h.length).toBe(C.combienCaches(armee.length)); expect(h.length + g.units.filter(u => u.owner === 1).length).toBe(armee.length);
    h.forEach(u => { expect(['bambou', 'colline']).toContain(g.terrain[S.key(u.q, u.r)]); expect(u.name).not.toBe(C.chef(armee).name); });
    if (!h.length) continue;
    mineOf(g).forEach(u => { u.q = -99; }); // loin : personne ne les découvre
    for (let t = 0; t < 4; t++) tourPasse(g, g.turn); expect(g.caches?.units.length).toBe(h.length);
    tourPasse(g, g.turn); expect([g.turn, g.caches]).toEqual([1, undefined]); expect(g.units.filter(u => u.owner === 1).length).toBe(armee.length);
  }
});
test('hommes cachés : l\'éclaireur les découvre à deux cases, les autres en les touchant ; battre ceux qu\'on voit ne suffit pas', () => {
  const pose = (type: S.UnitType, d: number) => {
    const { g } = avecCaches(), h = g.caches!.units[0], u = mineOf(g)[0]; u.type = type; g.caches!.units = [h]; g.units = [u, g.units.find(x => x.owner === 1)!];
    g.units[1].q = 50; const bas = S.CELLS.find(x => S.dist(x, h) === d + 1 && S.CELLS.some(y => S.dist(x, y) === 1 && S.dist(y, h) === d))!, but = S.CELLS.find(y => S.dist(bas, y) === 1 && S.dist(y, h) === d)!;
    g.terrain[S.key(but.q, but.r)] = 'plaine'; u.q = bas.q; u.r = bas.r; g.movesLeft = 3; S.move(g, u.id, but.q, but.r); return !g.caches;
  };
  expect([pose('monomi', 2), pose('soldat', 2), pose('soldat', 1)]).toEqual([true, false, true]);
  const { g } = avecCaches(); g.units = mineOf(g); tourPasse(g, 0); expect([g.winner, g.caches, g.units.some(u => u.owner === 1)]).toEqual([null, undefined, true]);
});
test('hommes cachés : le marchand a aussi dit leurs armes', () => {
  const c = C.newCampaign({ seed: 5, clan: CLAN }); delete c.nodes[0].goal; c.nodes[0].caches = true; c.nouvelles = true;
  expect(C.enter(c, c.nodes[0].id)!.caches!.units.every(u => u.revealed)).toBe(true);
});
test('tenir le col : deux cases de montagne au milieu, un tour compté après celui de l\'ennemi, gagné au 6e même sans se suivre, ennemi +1 de levée', () => {
  const { c, g } = withGoal('col'), o = g.objective!, m = mineOf(g);
  expect(o.cells.map(k => g.terrain[k])).toEqual(['colline', 'colline']);
  expect(o.cells.map(k => { const [q, r] = k.split(',').map(Number), x = S.mirror(q, r); return S.key(x.q, x.r); }).sort()).toEqual(o.cells.slice().sort()); // à égale distance des deux camps
  expect(g.units.filter(u => u.owner === 1).reduce((a, u) => a + S.TYPES[u.type].cost, 0)).toBe(C.capFor(0) + 1);
  const home = S.key(m[0].q, m[0].r); put(g, m[0], o.cells[0]);
  S.closeTurn(g, 0); S.closeTurn(g, 0); expect(o.done).toBe(0); // une seule case tenue
  put(g, m[1], o.cells[1]);
  S.closeTurn(g, 0); expect(o.done).toBe(0); // mon tour seul ne compte pas
  S.closeTurn(g, 0); expect(o.done).toBe(1);
  put(g, m[0], home); S.closeTurn(g, 0); S.closeTurn(g, 0); expect(o.done).toBe(1);
  put(g, m[0], o.cells[0]);
  for (let i = 0; i < 5; i++) { expect(g.winner).toBe(null); S.closeTurn(g, 0); S.closeTurn(g, 0); }
  expect(g.winner).toBe(0); expect(o.met).toBe(true);
  const r = C.outcome(c, g, []);
  expect(r.goal).toBe(true); expect(r.koku).toBe(C.GAINS.victoire + C.OBJECTIVE_KOKU);
});
test('tenir le col, un seul guerrier restant : une case suffit, sauf si l\'ennemi est sur l\'autre (Hervé, 25/12/2026)', () => {
  const { g } = withGoal('col'), o = g.objective!, seul = mineOf(g)[0], foe = g.units.find(u => u.owner === 1)!;
  put(g, seul, o.cells[1]); expect(S.holds(o, g.units)).toBe(false); // deux compagnons encore en vie : il faut les deux cases
  g.units = g.units.filter(u => u.owner === 1 || u === seul); expect(S.holds(o, g.units)).toBe(true);
  const loin = S.key(foe.q, foe.r); put(g, foe, o.cells[0]); S.closeTurn(g, 0); S.closeTurn(g, 0); expect(o.done).toBe(0);
  put(g, foe, loin); for (let i = 0; i < 6; i++) { expect(g.winner).toBe(null); S.closeTurn(g, 0); S.closeTurn(g, 0); }
  expect(g.winner).toBe(0); expect(o.met).toBe(true);
  g.units = g.units.filter(u => u.owner === 1); expect(S.holds(o, g.units)).toBe(false);
});
test('tenir le col : le tour se finit sans dépenser ses points, pour les deux camps ; ailleurs, ils restent obligatoires (Hervé, 25/12/2026)', () => {
  const { g } = withGoal('col'), o = g.objective!, m = mineOf(g);
  put(g, m[0], o.cells[0]); put(g, m[1], o.cells[1]);
  expect(g.movesLeft).toBe(3); S.endTurn(g); expect(g.turn).toBe(1);
  expect(S.canEndTurn(g)).toBe(true); S.endTurn(g); expect(o.done).toBe(1);
  expect(S.canEndTurn(withGoal('escorte').g)).toBe(false);
  const c = C.newCampaign({ seed: 5, clan: CLAN }), ord = C.enter(c, c.nodes[0].id)!; ord.phase = 'play'; expect(S.canEndTurn(ord)).toBe(false);
});
test('tenir le col : l\'IA qui tient les deux cases y reste au lieu d\'en sortir', () => {
  const { g } = withGoal('col'), o = g.objective!, m = mineOf(g), libre = S.CELLS.filter(h => S.zoneOf(h.q, h.r) === 1 && Math.min(...o.cells.map(k => { const [q, r] = k.split(',').map(Number); return S.dist(h, { q, r }); })) >= 3);
  put(g, m[0], o.cells[0]); put(g, m[1], o.cells[1]); o.done = 5;
  g.units = g.units.filter(u => u.owner === 0 || u === g.units.find(x => x.owner === 1)); put(g, g.units.find(u => u.owner === 1)!, S.key(libre[0].q, libre[0].r));
  // un ennemi solide, quel que soit le tirage de son armée : un éclaireur seul et sans renfort, l'IA a raison d'aller le vaincre, la bataille est gagnée aussi
  for (const type of ['soldat', 'cavalier', 'roi'] as const) { const n = structuredClone(g), e = n.units.find(u => u.owner === 1)!; e.type = type; e.hp = undefined; S.aiPlan(n).forEach(p => S.move(n, p.id, p.q, p.r)); expect([type, S.holds(n.objective!, n.units)]).toEqual([type, true]); }
});
test('escorte : l\'ennemi part du milieu, sans bonus de zone ; gagné dès que le taishō atteint le bord opposé, pas un autre pion', () => {
  for (let seed = 1; seed <= 30; seed++) withGoal('escorte', seed).g.units.filter(u => u.owner === 1).forEach(u => { expect(S.zoneOf(u.q, u.r)).toBe(-1); expect(S.guarded(u)).toBe(false); });
  const { c, g } = withGoal('escorte'), o = g.objective!, lord = mineOf(g).find(u => u.cid === c.lord)!, other = mineOf(g).find(u => u !== lord)!;
  expect(o.cells.length).toBe(7);
  put(g, other, o.cells[3]); S.closeTurn(g, 0); expect(g.winner).toBe(null); S.closeTurn(g, 0);
  put(g, lord, o.cells[2]); expect(S.escortLeft(o, g.units)).toBe(0); S.closeTurn(g, 0);
  expect(g.winner).toBe(0); expect(C.outcome(c, g, []).goal).toBe(true);
});
test('objectif : vaincre toute l\'armée gagne aussi, sans le bonus ; taishō tombé pendant l\'escorte, la bataille continue', () => {
  const { c, g } = withGoal('escorte');
  g.units = g.units.filter(u => u.cid !== c.lord); S.closeTurn(g, 0);
  expect(g.winner).toBe(null); expect(S.escortLeft(g.objective!, g.units)).toBe(null);
  expect(S.aiPlan(g).length).toBeGreaterThan(0);
  g.units = g.units.filter(u => u.owner === 0); S.closeTurn(g, 1);
  expect(g.winner).toBe(0); const r = C.outcome(c, g, []); expect(r.goal).toBe(false); expect(r.koku).toBe(C.GAINS.victoire);
});
test('l\'adversaire joue l\'objectif : il s\'approche du col laissé libre', () => {
  let near = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { g } = withGoal('col', seed), o = g.objective!, d = () => Math.min(...o.cells.map(k => { const [q, r] = k.split(',').map(Number); return Math.min(...g.units.filter(u => u.owner === 1).map(u => S.dist(u, { q, r }))); }));
    g.turn = 1; const before = d(); S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r)); if (d() < before) near++;
  }
  expect(near).toBeGreaterThanOrEqual(5);
});

/** Le taishō est mort : le joueur simulé nomme le survivant le plus aguerri. */
const releve = (c: C.Campaign) => { if (C.sansTaisho(c)) C.nommer(c, [...c.clan].sort((a, b) => b.xp - a.xp || S.TYPES[b.type].cost - S.TYPES[a.type].cost)[0].cid); };
test('le taishō meurt (Hervé, 26/12/2026) : un survivant prend sa place, gratuitement, avec son visage, son arme et son expérience ; rien d\'autre avant', () => {
  const tue = (c: C.Campaign, morts: number[], gagne = true) => { const g = C.enter(c, C.choices(c)[0].id)!; g.winner = gagne ? 0 : 1; const o = C.outcome(c, g, []);
    o.members = c.clan.filter(m => !morts.includes(m.cid)); o.dead = c.clan.filter(m => morts.includes(m.cid)).map(m => ({ name: m.name, type: m.type, portrait: m.portrait })); o.lordDead = morts.includes(c.lord); C.accept(c, o); };
  for (const type of ['soldat', 'cavalier', 'monomi', 'hatamoto'] as S.UnitType[]) {
    const c = C.newCampaign({ seed: 5, clan: [{ type: 'roi', weapon: 'katana' }, { type, weapon: 'yumi' }] }), chef = c.lord, m = c.clan[1]; m.xp = 3; m.wounds = ['bras'];
    tue(c, [chef]); expect(c.status).toBe('en_cours'); expect(C.sansTaisho(c)).toBe(true);
    c.koku = 50; const cle = cleVisage(0, type, m.portrait), nom = m.name, vie = personnage(0, type, m.portrait);
    for (const geste of [() => C.recruit(c, 'soldat', 'katana'), () => C.buyKit(c), () => C.heal(c, m.cid, 'bras'), () => C.dismiss(c, m.cid), () => C.rearm(c, m.cid, 'katana'), () => C.enter(c, C.choices(c)[0].id)]) expect(geste).toThrow(/taishō/);
    expect(() => C.nommer(c, chef)).toThrow(); C.nommer(c, m.cid);
    const t = c.clan[0]; expect([t.type, t.name, t.weapon, t.xp, t.wounds, c.koku, c.lord]).toEqual(['roi', nom, 'yumi', 3, ['bras'], 50, t.cid]);
    expect(cleVisage(0, 'roi', t.portrait)).toBe(cle); expect(personnage(0, 'roi', t.portrait)).toBe(vie);
    expect(C.clanPoints(c)).toBeLessThanOrEqual(C.nextCap(c)); expect(() => C.nommer(c, t.cid)).toThrow(); C.recruit(c, 'soldat', 'katana');
    const d = JSON.parse(JSON.stringify(c)) as C.Campaign, g = C.enter(d, C.choices(d).find(n => C.isFight(n.kind))!.id)!; expect(g.units.find(u => u.cid === t.cid)!.portrait).toBe(t.portrait);
  }
  // un second taishō prend aussitôt le commandement ; plus personne : l'année est perdue ; château pris malgré sa mort : gagnée
  const c = C.newCampaign({ seed: 5, clan: [{ type: 'roi', weapon: 'katana' }, { type: 'roi', weapon: 'yumi' }] }), autre = c.clan[1].cid; tue(c, [c.lord]); expect([C.sansTaisho(c), c.lord, c.status]).toEqual([false, autre, 'en_cours']);
  const v = C.newCampaign({ seed: 5, clan: CLAN }); tue(v, v.clan.map(m => m.cid)); expect([v.status, v.hiver?.gagnee, v.hiver?.why]).toEqual(['en_cours', false, 'Ton armée est anéantie.']);
  const f = C.newCampaign({ seed: 5, clan: CLAN }); f.step = 7; const ch = f.nodes.find(n => n.kind === 'chateau')!; f.path = [f.nodes.find(n => n.next.includes(ch.id))!.id]; tue(f, [f.lord]); expect([f.hiver?.gagnee, An.sansChef(f)]).toEqual([true, true]);
});
test('Kamon raconte, il ne combat pas (Hervé, 26/12/2026) : jamais proposé ni tiré, mais une campagne commencée avec lui le garde', () => {
  for (let seed = 1; seed <= 200; seed++) expect(C.newCampaign({ seed, clan: CLAN }).clan[0].portrait).not.toBe(KAMON);
  const c = C.newCampaign({ seed: 3, clan: [{ ...CLAN[0], name: 'Kamon', portrait: KAMON }, CLAN[1]] }); expect(C.enter(c, C.choices(c)[0].id)!.units.find(u => u.cid === c.lord)!.name).toBe('Kamon');
});

const byGoal: Record<string, { n: number; won: number; met: number; turns: number }> = {};
/** L'histoire pendant les mesures : RECIT=oui accepte les conditions qu'il peut payer, RECIT=non refuse tout ; les comptes, partagés une fois sur deux.
 *  Les demandes de Mikawa : payées quand il le peut, sauf DEMANDES=non (toujours refusées) ou sans (aucune). */
function pages(c: C.Campaign) {
  if (process.env.DEMANDES === 'sans') c.demandes = { vues: ['pont', 'recolte'] };
  for (let s; (s = R.sceneDue(c, 'route')); R.tourner(c, s)) {
    if (s === 'heritier' && R.attend(c, s)) R.repondreHeritier(c, process.env.RECIT === 'oui' && !R.manque(c, c.recit!.heritier!) ? 'oui' : 'non');
    if (R.estDemande(s)) R.repondreDemande(c, process.env.DEMANDES !== 'non' && c.koku >= R.DEMANDES[s] ? 'oui' : 'non');
    if (estAffaire(s)) repondreAffaire(c, c.step % 2 ? 'oui' : 'non'); // renommée : une fois sur deux
    if (estChoix(s)) repondreOrdre(c, s, process.env.ORDRE !== 'non' && !refuse(c, s) ? 'oui' : 'non'); // année 2 : ORDRE=oui (tout accepté), non (tout refusé), sans (aucune scène)
    if (s === 'comptes') R.repondreComptes(c, c.seed % 2 ? 'nous' : 'deux');
  }
}
let couvertes = 0; const lames = { vues: 0, reprises: 0 };
/** Campagne complète jouée par l'IA (ton camp en Normal), avec un camp simple : soigner, puis recruter jusqu'au plafond. */
function campaign(seed: number, ai: S.AiLevel = 'normal', c = C.newCampaign({ seed, ai, clan: CLAN, recit: !!process.env.RECIT })) {
  if (process.env.REDEVANCE === 'non') C.REDEVANCE.seuil = 9999; // mesure : sans la part du shogun
  if (process.env.RENOM) c.clan.slice(0, +process.env.RENOM).forEach(m => { m.arme!.qualite = 'renom'; }); // mesure : des lames de renom dès le départ
  if (process.env.ORDRE === 'sans') delete c.ordre;
  let battles = 0, wins = 0, guard = 0;
  while (c.status === 'en_cours' && !c.hiver && guard++ < 20) {
    const opts = C.choices(c);
    const wounded = c.clan.some(m => m.wounds.length);
    const nd = opts.find(n => wounded && n.kind === 'village') || (process.env.HALTES && opts.find(n => !C.isFight(n.kind))) || opts.find(n => n.kind === 'bataille') || opts[0]; // HALTES=oui ou non : cherche les rencontres, et accepte ou refuse
    let g = C.enter(c, nd.id);
    if (g) {
      let reps: S.CombatReport[] = [], tries = 0;
      for (;;) {
        g.phase = 'play'; reps = []; let t = 0;
        while (g.winner === null && t++ < 200) { S.aiPlan(g, g.turn === 0 ? 'normal' : ai).forEach(p => S.move(g!, p.id, p.q, p.r)); reps.push(...S.endTurn(g, A.resolver('B', seed + t + tries * 5003, { 0: 'normal', 1: ai }))); }
        let o = C.outcome(c, g, reps); // COUVRE=oui : le moins aguerri de ceux qui le peuvent couvre chaque retraite
        const q = process.env.COUVRE === 'oui' && !o.canRetry ? C.couvreurs(c, g, reps).filter(m => m.cid !== c.lord).sort((a, b) => a.xp - b.xp)[0] : undefined;
        if (q) { o = C.outcome(c, g, reps, q.cid); couvertes++; }
        if (c.current!.lame) { lames.vues++; if (o.reprise) lames.reprises++; }
        if (o.canRetry) { g = C.retry(c); tries++; continue; } // autre hasard au 2e essai : sinon l'IA rejoue exactement la même défaite
        battles++; if (o.won) wins++;
        const k = g.objective?.kind || (c.nodes.find(x => x.id === c.current!.node)!.caches ? 'caches' : 'ordinaire'), st = (byGoal[ai + ' ' + k] ||= { n: 0, won: 0, met: 0, turns: 0 });
        st.n++; if (o.won) st.won++; if (o.goal) st.met++; st.turns += g.turnCount / 2;
        C.accept(c, o); releve(c); break;
      }
    } else repondreSeul(c, process.env.HALTES !== 'non');
    // camp : soins, puis recrues
    if (c.status !== 'en_cours' || c.hiver) break;
    pages(c);
    c.clan.forEach(m => m.wounds.slice().forEach(w => { if (w !== 'convalescence' && !villagesFermes(c) && c.koku >= C.healPrice(c)) C.heal(c, m.cid, w); }));
    while (c.status === 'en_cours' && !villagesFermes(c) && C.clanPoints(c) < C.nextCap(c) && c.koku >= C.prixRecrue(c, 'soldat')) C.recruit(c, 'soldat', 'katana');
    expect(C.clanPoints(c)).toBeLessThanOrEqual(8);
    c.clan.forEach(m => expect(C.ouvertes(m)).toBeLessThanOrEqual(C.MAX_WOUNDS));
    expect(c.koku).toBeGreaterThanOrEqual(0);
  }
  return { c, battles, wins };
}
test('la redevance du shogun (Hervé, 27/12/2026) : la moitié de ce qui dépasse 15 koku, à la fin de chaque saison, une seule fois, et rien de ce qui est dépensé avant', () => {
  const c = C.newCampaign({ seed: 5, clan: CLAN }), va = (step: number, koku: number) => { c.step = step; c.koku = koku; return C.redevance(c); };
  expect([2, 4, 6].map(s => va(s, 40))).toEqual([12, 12, 12]); expect([0, 1, 3, 5, 7].map(s => va(s, 40))).toEqual([0, 0, 0, 0, 0]);
  expect([0, 15, 16, 17, 104].map(k => va(2, k))).toEqual([0, 0, 0, 1, 44]);
  expect(va(2, 21)).toBe(3); C.buyKit(c); expect(C.redevance(c)).toBe(0);
  va(2, 40); c.path = [c.nodes[0].id]; const n = C.choices(c)[0]; C.enter(c, n.id); expect(c.koku).toBe(28); expect(C.redevance(c)).toBe(0); if (c.current) expect(c.current.beforeKoku).toBe(28); // recommencer ne la reprend pas
  const e = C.newCampaign({ seed: 5, clan: CLAN }); e.step = 2; e.path = [e.nodes[0].id]; e.koku = 25; C.verser(e); expect(e.koku).toBe(20); e.koku += 3; C.enter(e, C.choices(e)[0].id); expect(e.koku).toBe(23); // ce que rapporte la route n'est pas repris
  const p = C.newCampaign({ seed: 5, clan: CLAN, genre: 'provinces' }); p.step = 2; p.koku = 60; expect(C.redevance(p)).toBe(0);
});
test('visages (Hervé, 23/12/2026) : ni un homme du clan ni un de ses morts dans l\'armée ennemie ; une recrue choisit son visage tant qu\'elle n\'a pas combattu ; un promu garde le sien', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const c = C.newCampaign({ seed, clan: CLAN }); c.memorial = [0, 1, 2, 3].map(n => ({ name: 'Mort', type: 'soldat' as const, province: 'Kai', portrait: (n * 5 + seed) % 19 }));
    C.enter(c, c.nodes[0].id); const g = C.battle(c), foes = g.units.filter(u => u.owner === 1), miens = new Set([...visages(c.clan), ...visages(c.memorial)]);
    expect(visages(g.units).size).toBe(g.units.length); expect([...visages(foes)].filter(k => miens.has(k))).toEqual([]);
  }
  const c = C.newCampaign({ seed: 5, clan: CLAN }); c.koku = 99; c.step = 7; c.memorial = [{ name: 'Mort', type: 'soldat', province: 'Kai', portrait: 4 }];
  const m = C.recruit(c, 'soldat', 'katana'), libre = Array.from({ length: nbVisages(0, 'soldat') }, (_, n) => n).find(n => n !== 4 && !visages(c.clan).has(cleVisage(0, 'soldat', n)))!;
  C.choisirVisage(c, m.cid, libre); expect([m.portrait, m.name]).toEqual([libre, personnage(0, 'soldat', libre).nom]);
  expect(() => C.choisirVisage(c, m.cid, 4)).toThrow(); expect(() => C.choisirVisage(c, c.lord, 1)).toThrow();
  expect(C.renommerRecrue(c, m.cid, 'hervé')).toBe(''); expect(m.name).toBe('Hervé');
  const k = c.clan.find(x => x.type === 'cavalier')!, avant = cleVisage(0, 'cavalier', k.portrait); k.xp = 10; C.promote(c, k.cid);
  expect(k.type).toBe('roi'); expect(cleVisage(0, 'roi', k.portrait)).toBe(avant); expect(personnage(0, 'roi', k.portrait).nom).toBe(k.name);
  c.path = []; c.step = 0; C.enter(c, c.nodes[0].id); const g = C.battle(c); expect(g.units.find(u => u.cid === k.cid)!.portrait).toBe(k.portrait);
  g.winner = 0; C.accept(c, C.outcome(c, g, [])); expect(c.clan.some(x => x.neuf)).toBe(false);
});

test('une campagne complète se joue jusqu\'au bout', () => {
  const { c, battles } = campaign(4); // une année ; la suite des années : tests/annees.test.ts
  expect(c.hiver ? 'hiver' : c.status).toBe('hiver');
  expect(battles).toBeGreaterThan(0);
}, 300000);
(process.env.SIM ? test : test.skip)('mesures : campagnes IA contre IA', () => {
  const N = +(process.env.N || 40), from = +(process.env.FROM || 1);
  for (const ai of (process.env.AI ? [process.env.AI] : ['facile', 'normal']) as S.AiLevel[]) {
    let won = 0, b = 0, w = 0, dead = 0, koku = 0, releves = 0;
    for (let i = from; i < from + N; i++) { const r = campaign(i, ai); if (r.c.hiver?.gagnee) won++; b += r.battles; w += r.wins; dead += r.c.memorial.length; koku += r.c.koku; releves += r.c.log.filter(l => / devient taishō| prend le commandement/.test(l)).length; }
    out(`campagne contre ${ai} (N=${N} dès ${from}) : gagnées ${Math.round(100 * won / N)} %, batailles ${(b / N).toFixed(1)} dont gagnées ${Math.round(100 * w / Math.max(1, b))} %, morts ${(dead / N).toFixed(1)}, taishō remplacés ${(releves / N).toFixed(1)}, koku restant ${(koku / N).toFixed(0)}`);
    Object.entries(byGoal).filter(([k]) => k.startsWith(ai + ' ')).forEach(([k, s]) => out(`  ${k} : ${s.n} batailles, gagnées ${Math.round(100 * s.won / s.n)} %, objectif rempli ${Math.round(100 * s.met / s.n)} %, ${(s.turns / s.n).toFixed(1)} tours`));
  }
}, 3600000);
/** L'hiver du joueur simulé : il garde ses vétérans, laisse partir les blessés, complète la levée. */
export function hiverIA(c: C.Campaign) {
  const a = c.hiver!.adieu; if (a) An.repondre(c, a.raison === 'veteran' ? 'non' : 'oui', An.eleves(c)[0]?.cid ?? null);
  if (An.sansChef(c)) { const l = An.disponibles(c).sort((x, y) => y.xp - x.xp); if (l.length) An.nommerHiver(c, l[0].cid); else An.appeler(c, 'roi', 'katana'); }
  An.disponibles(c).sort((x, y) => y.xp - x.xp).forEach(m => { if (!c.hiver!.partent.includes(m.cid) && S.TYPES[m.type].cost <= An.placeDepart(c)) An.choisir(c, m.cid); });
  while (An.placeDepart(c) > 0) An.appeler(c, An.placeDepart(c) >= 2 ? 'cavalier' : 'soldat', An.placeDepart(c) >= 2 ? 'yumi' : 'nodachi');
  An.partir(c);
}
(process.env.SIM ? test : test.skip)('mesures : les années du clan', () => {
  const N = +(process.env.N || 20), from = +(process.env.FROM || 1), ai = (process.env.AI || 'normal') as S.AiLevel, fin = +(process.env.FIN || 4), sortie = process.env.SORTIE || '/tmp/annees.txt';
  if (process.env.XPEN) Object.assign(C.XP_ENNEMIS, JSON.parse(process.env.XPEN));
  if (process.env.XPAN) JSON.parse(process.env.XPAN).forEach((x: number, k: number) => { C.XP_ANNEE[k] = x; }); // essayer une autre force des ennemis
  for (let i = from; i < from + N; i++) {
    let r = campaign(i, ai), k = 0; const c = r.c;
    while (k++ < 12) {
      const b = c.annees![c.annees!.length - 1], suite = c.annees!.length > 1 && !c.annees![c.annees!.length - 2].gagnee;
      appendFileSync(sortie, JSON.stringify({ i, an: b.annee, gagnee: b.gagnee, rejouee: suite, batailles: r.battles, gagnees: r.wins, xp: c.clan.map(m => m.xp), village: (c.village || []).length, koku: c.koku, status: c.status, couvertes, lames: { ...lames } }) + '\n');
      if (c.status !== 'en_cours' || b.annee >= fin) break;
      hiverIA(c); r = campaign(i + c.annees!.length * 1000, ai, c);
    }
  }
}, 3600000);

test('le chef de l\'armée ennemie (Hervé, 24/12/2026) : il a un visage et une vie, la fenêtre d\'arrivée montre la bonne armée, et aucun chef ne revient dans la même campagne', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let c = C.newCampaign({ seed, clan: CLAN }); const vus: string[] = [];
    while (c.status === 'en_cours' && !c.hiver) {
      const l = C.choices(c), n = l.find(x => C.isFight(x.kind)) || l[0], g = C.enter(c, n.id)!; if (!g) continue; // halte : aucune bataille au bout de cette route
      const armee = C.armeeEnnemie(c, n), m = C.chef(armee), corps = (l: { type: string; portrait?: number; name?: string }[]) => l.map(u => [u.type, u.portrait, u.name].join()).sort();
      expect(corps(armee)).toEqual(corps([...g.units.filter(u => u.owner === 1), ...(g.caches?.units || [])]));
      expect(m.type === 'roi' || armee.every(e => e.type !== 'roi')).toBe(true); expect(personnage(1, m.type, m.portrait!).histoire.length).toBeGreaterThan(149);
      const cles = armee.filter(e => e === m || e.type === 'roi').map(e => cleVisage(1, e.type, e.portrait!)); cles.forEach(k => expect(vus, `graine ${seed}, étape ${n.step}`).not.toContain(k)); vus.push(...cles);
      // le second essai d'une bataille perdue retrouve la même armée
      const essai2 = C.battle(c); expect(corps([...essai2.units.filter(u => u.owner === 1), ...(essai2.caches?.units || [])])).toEqual(corps(armee));
      g.winner = 0; C.accept(c, C.outcome(c, g, [])); c = JSON.parse(JSON.stringify(c));
    }
    expect(vus.length).toBeGreaterThan(3);
  }
});
