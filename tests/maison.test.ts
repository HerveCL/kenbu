import { appendFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as C from '../src/engine/campaign';
import * as An from '../src/engine/annees';
import * as E from '../src/engine/embuscades';
import * as M from '../src/engine/maison';
import * as R from '../src/engine/recit';
import { cleVisage } from '../src/engine/personnages';
import { estAffaire, repondreAffaire } from '../src/engine/renommee';
import { estChoix, refuse, repondreOrdre, villagesFermes } from '../src/engine/ordre';
import { gardiens, repondreSeul } from '../src/engine/rencontres';

// Le clan de dix-huit hommes (version 0.5, règles acceptées par Hervé le 31/12/2026).
// Mesures : SIM=1 N=10 FROM=1 AI=normal KITS=8 KOKU=victoire=8,ennemi=1 SORTIE=/tmp/m.txt npx vitest run tests/maison.test.ts -t mesures
/** Une campagne de la 0.5 : un général, un cavalier et un fantassin partent, quinze hommes restent. */
export function neuve(seed: number, ai: S.AiLevel = 'normal', part: S.UnitType[] = ['roi', 'cavalier', 'soldat'], recit = false) {
  const tous = M.effectif(seed), clan = part.map(t => tous.splice(tous.findIndex(m => m.type === t), 1)[0]);
  return C.newCampaign({ seed, ai, clan, village: tous, recit });
}
const poids = (m: { type: S.UnitType }) => S.TYPES[m.type].cost, compte = (l: { type: S.UnitType }[], t: S.UnitType) => l.filter(m => m.type === t).length;
/** Une bataille réglée d'office. */
function avancer(c: C.Campaign, won = true) { const g = C.enter(c, C.choices(c)[0].id); if (g) { g.winner = won ? 0 : 1; C.accept(c, C.outcome(c, g, [])); } }
const jusquA = (c: C.Campaign, step: number) => { while (c.step < step && !c.hiver) avancer(c); return c; };
function livrer(c: C.Campaign) {
  const f = M.combatMikawa(c), g = S.newGame({ seed: M.graineAttaque(c) }); g.units = [...f.att, ...f.def];
  return M.reglerAttaque(c, g.units, S.applyCombat(g, f, A.result(A.autoResolve(A.create(f, { seed: M.graineAttaque(c), ai: { 0: 'normal', 1: c.ai } })))));
}
/** Issue imposée : qui tombe parmi les défenseurs. */
function issue(c: C.Campaign, tombes: number[], gagne: boolean) {
  const f = M.combatMikawa(c), g = S.newGame({ seed: 1 }); g.units = [...f.att, ...f.def];
  const ids = gagne ? f.att.map(u => u.id) : [], morts = f.def.filter(u => tombes.includes(u.cid!)).map(u => u.id);
  return M.reglerAttaque(c, g.units, S.applyCombat(g, f, { attWin: !gagne, deadIds: [...ids, ...morts], kills: gagne ? { 1: ids.length } : {}, log: [] }));
}
/** Le joueur prudent : il défend Mikawa avec ce qu'on lui propose. */
const defend = (c: C.Campaign) => { M.defendre(c, M.defenseProposee(c).map(m => m.cid)); if (!c.maison!.attaque!.bilan) livrer(c); return M.finirAttaque(c); };

describe('le premier jour', () => {
  test('dix-huit hommes : deux généraux, trois cavaliers, trois gardes, quatre éclaireurs, six fantassins, tous différents', () => {
    for (let s = 1; s <= 40; s++) {
      const l = M.effectif(s); expect(S.TYPE_KEYS.map(t => compte(l, t))).toEqual(S.TYPE_KEYS.map(t => M.EFFECTIF[t]));
      expect(l.length).toBe(18); expect(new Set(l.map(m => m.name)).size).toBe(18); expect(new Set(l.map(m => cleVisage(0, m.type, m.portrait!))).size).toBe(18);
    }
    expect(M.effectif(7)).toEqual(M.effectif(7));
  });
  test('la levée ne change pas : trois partent, quinze restent, avec leur nom et leur arme', () => {
    const c = neuve(5); expect([c.clan.length, c.village!.length, C.clanPoints(c), C.nextCap(c)]).toEqual([3, 15, 6, 6]);
    expect(An.hommes(c).map(m => m.name).sort()).toEqual(M.effectif(5).map(m => m.name).sort()); expect(new Set(An.hommes(c).map(m => m.cid)).size).toBe(18);
    expect(c.clan.find(m => m.cid === c.lord)!.type).toBe('roi'); expect(An.hommes(c).every(m => m.neuf && m.arme)).toBe(true); expect(C.gains(c)).toEqual({ victoire: 8, ennemi: 1, defaite: 6 }); // plus de recrue à payer : les batailles rapportent moins
  });
  test('une campagne d\'avant et les trois provinces gardent leurs règles : on y recrute, rien ne vient de Mikawa', () => {
    const clan: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }];
    for (const genre of [undefined, 'provinces'] as const) {
      const c = C.newCampaign({ seed: 3, clan, genre, ...(genre ? { village: [{ type: 'soldat', weapon: 'katana' }] } : {}) }); c.koku = 50; expect(c.maison).toBeUndefined();
      expect(C.gains(c)).toBe(C.GAINS); expect(M.survie(c)).toBe(C.SURVIVE); expect(M.attaqueDue({ ...c, step: 5 })).toBe(false); expect(() => C.recruit(c, 'soldat', 'katana')).not.toThrow();
    }
  });
});

describe('ceux qui marchent, ceux qui restent', () => {
  test('on ne recrute plus, on ne renvoie plus : un homme vient de Mikawa tout de suite et gratuitement, dans la levée', () => {
    const c = jusquA(neuve(5), 2); c.koku = 50; expect(() => C.recruit(c, 'soldat', 'katana')).toThrow(); expect(() => C.dismiss(c, c.clan[2].cid)).toThrow();
    expect([C.clanPoints(c), C.nextCap(c)]).toEqual([6, 7]);
    const [cav, sol] = ['cavalier', 'soldat'].map(t => c.village!.find(m => m.type === t)!); expect(() => M.faireVenir(c, cav.cid)).toThrow(/levée/);
    M.faireVenir(c, sol.cid); expect(c.clan).toContain(sol); expect(c.village).not.toContain(sol); expect([c.koku, C.clanPoints(c), An.hommes(c).length]).toEqual([50, 7, 18]);
    M.renvoyerAMikawa(c, sol.cid); expect(c.village).toContain(sol); expect(sol.repos).toBeUndefined(); // il n'avait pas combattu : il s'entraîne
    const vieux = c.clan.find(m => m.type === 'cavalier')!; M.renvoyerAMikawa(c, vieux.cid); expect(vieux.repos).toBe(true); M.faireVenir(c, vieux.cid); expect(vieux.repos).toBeUndefined();
  });
  test('un blessé de Mikawa se soigne d\'abord, au prix du camp, et garde PV −1 ; l\'hiver le guérit pour rien', () => {
    const c = jusquA(neuve(5), 2), m = c.village!.find(x => x.type === 'soldat')!; c.koku = 20; m.wounds = ['bras']; expect(() => M.faireVenir(c, m.cid)).toThrow(/soigne/);
    const prix = M.prixMikawa(c); M.soignerAMikawa(c, m.cid, 'bras'); expect([c.koku, m.wounds]).toEqual([20 - prix, ['convalescence']]); expect(() => M.soignerAMikawa(c, m.cid, 'convalescence')).toThrow(); M.faireVenir(c, m.cid);
  });
  test('celui qui mène l\'armée ne rentre que si le second général la mène à sa place', () => {
    const c = jusquA(neuve(5), 7), chef = c.clan.find(m => m.cid === c.lord)!; expect(() => M.renvoyerAMikawa(c, chef.cid)).toThrow(/mène/);
    M.renvoyerAMikawa(c, c.clan.find(m => m.type === 'cavalier')!.cid); const autre = c.village!.find(m => m.type === 'roi')!; M.faireVenir(c, autre.cid); expect(c.lord).toBe(chef.cid);
    M.renvoyerAMikawa(c, chef.cid); expect(c.lord).toBe(autre.cid);
  });
  test('général mort : un survivant est nommé, ou le second général vient de Mikawa ; personne d\'autre avant', () => {
    const c = jusquA(neuve(5), 2), chef = c.clan.find(m => m.cid === c.lord)!; c.clan = c.clan.filter(m => m !== chef); expect(C.sansTaisho(c)).toBe(true);
    const second = c.village!.find(m => m.type === 'roi')!; expect(() => M.faireVenir(c, c.village!.find(m => m.type === 'soldat')!.cid)).toThrow(/taishō/);
    M.faireVenir(c, second.cid); expect([c.lord, C.sansTaisho(c)]).toEqual([second.cid, false]);
  });
  test('un homme tombé survit 9 fois sur 10 dans une bataille gagnée, 7 sur 10 dans une perdue', () => {
    const part = (won: boolean) => { let v = 0, n = 0; for (let s = 1; s <= 300; s++) { const c = neuve(s), g = C.enter(c, c.nodes[0].id)!, nous = g.units.filter(u => u.owner === 0), rep = { attWin: won, attackers: nous, defenders: [], dead: nous.map(u => ({ ...u })), log: [], q: 0, r: 0, terrain: 'plaine' } as S.CombatReport; g.units = g.units.filter(u => u.owner); g.winner = won ? 0 : 1; const o = C.outcome(c, g, [rep]); v += o.wounded.length; n += 3; } return v / n; };
    expect(part(true)).toBeGreaterThan(0.86); expect(part(true)).toBeLessThan(0.94); expect(part(false)).toBeGreaterThan(0.65); expect(part(false)).toBeLessThan(0.75);
  });
  test('l\'ennemi : une levée de plus la première année, à partir de la troisième bataille, huit au plus et neuf au château', () => {
    for (let s = 1; s <= 30; s++) {
      const c = neuve(s), t = { ...c, maison: undefined };
      for (const n of c.nodes) { const a = C.leveeEnnemie(t, n), b = C.leveeEnnemie(c, n); expect(b, `étape ${n.step}`).toBe(n.step < 2 ? a : n.kind === 'chateau' ? a + 1 : Math.max(a, Math.min(8, a + 1))); }
      expect(C.leveeEnnemie({ ...c, annee: 2 }, c.nodes.at(-1)!)).toBe(C.leveeEnnemie({ ...t, annee: 2 }, c.nodes.at(-1)!));
    }
    expect(M.XP_ANNEE_MAISON.every((x, i, l) => !i || x > l[i - 1])).toBe(true);
  });
  test('le rōnin livre une bataille, puis s\'en va ; ni garde d\'un village, ni otage, ni renvoyé à Mikawa', () => {
    const c = jusquA(neuve(5), 2); c.koku = 50; c.rest = { node: 0, kind: 'sanctuaire', event: 'ronin' }; M.renvoyerAMikawa(c, c.clan.find(m => m.type === 'cavalier')!.cid);
    C.sanctuary(c); const r = c.clan.at(-1)!; expect(r.passage).toBe(true); r.batailles = 1; delete r.neuf; delete c.rest;
    expect(gardiens(c)).not.toContain(r); expect(R.otages(c)).not.toContain(r); expect(() => M.renvoyerAMikawa(c, r.cid)).toThrow();
    let k = 0; while (!C.choices(c).some(n => C.isFight(n.kind)) && k++ < 3) avancer(c); C.enter(c, C.choices(c).find(n => C.isFight(n.kind))!.id); const g = C.battle(c); g.winner = 0; C.accept(c, C.outcome(c, g, []));
    expect(An.hommes(c)).not.toContain(r); expect(c.retires!.some(x => x.name === r.name)).toBe(true); expect(An.hommes(c).length).toBe(18);
  });
  test('toute l\'armée morte : l\'année est perdue, Mikawa reste ; plus personne nulle part : la partie est perdue', () => {
    for (const reste of [true, false]) {
      const c = neuve(5); if (!reste) c.village = []; C.enter(c, c.nodes[0].id); const g = C.battle(c); g.winner = 1; const o = C.outcome(c, g, []); o.dead = c.clan.map(m => ({ cid: m.cid, name: m.name, type: m.type, weapon: m.weapon, xp: m.xp })) as typeof o.dead; o.members = []; o.wounded = [];
      C.accept(c, o); expect([c.status, !!c.hiver]).toEqual(reste ? ['en_cours', true] : ['perdue', false]);
    }
  });
});

describe('l\'hiver', () => {
  const hiver = (seed: number, renom = 5, an = 1) => { const c = neuve(seed); c.annee = an; jusquA(c, 7); c.koku = 30; c.renommee = renom; avancer(c); return c; };
  test('le domaine n\'envoie personne ; un jeune après la première année et après la troisième, une seule fois chacune', () => {
    const c = hiver(5); c.renommee = 5; expect(An.pretendants(c)).toEqual([]); expect(c.hiver!.jeune?.type).toBe('soldat'); expect(c.maison!.jeunes).toEqual([1]);
    expect(hiver(5, 5, 2).hiver!.jeune).toBeUndefined(); expect(hiver(5, 5, 3).hiver!.jeune).toBeDefined(); expect(hiver(5, 0).hiver!.jeune).toBeUndefined(); expect(hiver(5, 9).hiver!.jeune!.xp).toBeGreaterThan(0);
    c.hiver = undefined; An.entrerHiver(c, false, ''); expect(c.hiver!.jeune).toBeUndefined(); // la même année rejouée
  });
  test('il coûte 5 koku ; on peut le rendre jusqu\'au départ, ou l\'ignorer ; resté au village, il est encore là au printemps', () => {
    const c = hiver(5); if (c.hiver!.adieu) An.repondre(c, 'non'); const k = c.koku, n = An.hommes(c).length, m = M.accueillir(c); expect([c.koku, An.hommes(c).length]).toEqual([k - 5, n + 1]); expect(() => M.accueillir(c)).toThrow();
    M.rendreJeune(c); expect([c.koku, An.hommes(c).length]).toEqual([k, n]); const j = M.accueillir(c); expect(j.name).toBe(m.name); c.koku = 0; expect(An.empeche(c)).toBe(''); An.partir(c); expect(c.village!.some(x => x.cid === j.cid)).toBe(true); expect(An.hommes(c).length).toBe(n + 1);
    const d = hiver(6); d.koku = 4; expect(() => M.accueillir(d)).toThrow(/koku/);
  });
});

describe('Mikawa attaqué', () => {
  const automne = (seed: number) => { const c = jusquA(neuve(seed), 5); c.koku = 20; return c; };
  test('une fois par année, entre les deux batailles d\'automne ; une année rejouée aussi', () => {
    const c = jusquA(neuve(5), 4); expect(M.attaqueDue(c)).toBe(false); jusquA(c, 5); expect(M.attaqueDue(c)).toBe(true); defend(c); expect(M.attaqueDue(c)).toBe(false); expect(c.maison!.attaques!.length).toBe(1);
    jusquA(c, 7); avancer(c, false); if (c.hiver!.adieu) An.repondre(c, 'non'); An.partir(c); expect(c.annee).toBe(1); jusquA(c, 5); expect(M.attaqueDue(c)).toBe(true);
  });
  test('levée défensive de 4, trois hommes au plus, sans blessé ni absent ; ceux qui marchent sont trop loin', () => {
    const c = automne(5), v = (t: S.UnitType) => c.village!.filter(m => m.type === t), cid = (...l: C.Member[]) => l.map(m => m.cid);
    expect(() => M.defendre(c, [c.clan[0].cid])).toThrow(); expect(() => M.defendre(c, cid(v('cavalier')[0], v('hatamoto')[0], v('soldat')[0]))).toThrow(/levée/); expect(() => M.defendre(c, cid(...v('monomi').slice(0, 4)))).toThrow(/Trois/); expect(() => M.defendre(c, [])).toThrow();
    v('hatamoto')[0].wounds = ['bras']; v('hatamoto')[1].garde = 'Kai'; expect(M.defenseurs(c)).not.toContain(v('hatamoto')[0]); expect(M.defenseurs(c)).not.toContain(v('hatamoto')[1]);
    const l = M.defenseProposee(c); expect(M.leveeDefense(l)).toBe(4); expect(l.length).toBe(3); M.defendre(c, cid(...l)); const f = M.combatMikawa(c); expect(f.def.map(u => u.cid)).toEqual(cid(...l)); expect(f.att.map(u => u.type)).toEqual(['cavalier', 'soldat', 'soldat']); expect(f.def.some(u => u.kit)).toBe(false);
  });
  test('gagné : rien n\'est pris, les hommes tombés sont seulement blessés', () => {
    for (let s = 1; s <= 25; s++) { const c = automne(s), l = M.defenseProposee(c).map(m => m.cid); M.defendre(c, l); issue(c, l, true); const b = M.finirAttaque(c); expect([b.won, b.koku, c.koku, An.hommes(c).length]).toEqual([true, 0, 20, 18]); l.forEach(x => { const m = c.village!.find(y => y.cid === x)!; expect(m.wounds.length).toBe(1); expect(m.repos).toBe(true); }); }
  });
  test('perdu : dix koku au plus, et chaque homme tombé meurt une fois sur deux', () => {
    let morts = 0, n = 0; for (let s = 1; s <= 60; s++) { const c = automne(s), l = M.defenseProposee(c).map(m => m.cid); if (s % 2) c.koku = 4; M.defendre(c, l); issue(c, l, false); M.finirAttaque(c); expect(c.koku).toBe(s % 2 ? 0 : 10); const d = 18 - An.hommes(c).length; expect(c.memorial.filter(m => m.province === 'Mikawa').length).toBe(d); morts += d; n += l.length; }
    expect(morts / n).toBeGreaterThan(0.38); expect(morts / n).toBeLessThan(0.62);
  });
  test('personne au village : pillé sans combat ; la partie se relit en plein combat', () => {
    const c = automne(5); c.village = []; M.defendre(c, []); expect(M.finirAttaque(c).koku).toBe(-10); expect(c.koku).toBe(10);
    const d = automne(6); M.defendre(d, M.defenseProposee(d).map(m => m.cid)); const e = JSON.parse(JSON.stringify(d)) as C.Campaign; expect(M.combatMikawa(e)).toEqual(M.combatMikawa(d)); expect(livrer(e)).toEqual(livrer(d));
  });
});

// ---------- parties entières, ordinateur contre ordinateur ----------
type Livre = Record<string, number>;
/** Une année. Le joueur simulé cherche les villages quand il a des blessés, soigne ceux qui marchent, remplace ses blessés graves et ses morts par ceux de Mikawa. */
function annee(c: C.Campaign, graine: number, livre: Livre) {
  const ai = c.ai, k = (quoi: string, f: () => void) => { const a = c.koku; f(); livre[quoi] = (livre[quoi] || 0) + c.koku - a; };
  const chef = () => { if (C.sansTaisho(c)) { const s = M.auVillage(c).find(m => m.type === 'roi' && !M.empecheVenir(c, m)); if (s) M.faireVenir(c, s.cid); else C.nommer(c, [...c.clan].filter(m => !m.passage).sort((a, b) => b.xp - a.xp)[0].cid); } };
  const resoudre = (f: S.Combat, seed: number) => { const g = S.newGame({ seed }); g.units = [...f.att, ...f.def]; return [g.units, S.applyCombat(g, f, A.result(A.autoResolve(A.create(f, { seed, ai: { 0: 'normal', 1: ai } }))))] as const; };
  let garde = 0;
  while (c.status === 'en_cours' && !c.hiver && garde++ < 20) {
    const o = C.choices(c), nd = o.find(n => c.clan.some(m => M.plaies(m).length) && n.kind === 'village') || o.find(n => n.kind === 'bataille') || o[0], b = E.guetteurs(c, nd.id);
    if (b) { k('shogun', () => E.tomber(c, nd.id, b)); k('embuscades', () => { E.regler(c, ...resoudre(E.combat(c), E.graine(c))); E.reprendre(c); }); if (c.status !== 'en_cours' || c.hiver) break; chef(); }
    let g: S.Game | null = null; k('shogun', () => { g = C.enter(c, nd.id); });
    for (let essai = 0, t = 0; g; essai++) {
      const j: S.Game = g; j.phase = 'play'; const reps: S.CombatReport[] = []; t = 0;
      while (j.winner === null && t++ < 200) { S.aiPlan(j, j.turn === 0 ? 'normal' : ai).forEach(p => S.move(j, p.id, p.q, p.r)); reps.push(...S.endTurn(j, A.resolver('B', graine + t + essai * 5003, { 0: 'normal', 1: ai }))); }
      const r = C.outcome(c, j, reps); if (r.canRetry) { g = C.retry(c); continue; }
      livre[r.won ? 'victoires' : 'défaites'] = (livre[r.won ? 'victoires' : 'défaites'] || 0) + 1; k('batailles', () => C.accept(c, r)); break;
    }
    if (c.status !== 'en_cours' || c.hiver) break;
    chef(); if (c.rest) k('haltes', () => repondreSeul(c, garde % 2 === 0));
    k('histoire', () => { for (let s; (s = R.sceneDue(c, 'route')); R.tourner(c, s)) {
      if (s === 'heritier' && R.attend(c, s)) R.repondreHeritier(c, !R.manque(c, c.recit!.heritier!) ? 'oui' : 'non');
      if (R.estDemande(s)) R.repondreDemande(c, c.koku >= R.DEMANDES[s] ? 'oui' : 'non');
      if (estAffaire(s)) repondreAffaire(c, c.step % 2 ? 'oui' : 'non');
      if (estChoix(s)) repondreOrdre(c, s, !refuse(c, s) ? 'oui' : 'non');
      if (s === 'comptes') R.repondreComptes(c, c.seed % 2 ? 'nous' : 'deux');
    } });
    if (M.attaqueDue(c)) k('Mikawa', () => { M.defendre(c, M.defenseProposee(c).map(m => m.cid)); const a = c.maison!.attaque!; if (!a.bilan) M.reglerAttaque(c, ...resoudre(M.combatMikawa(c), M.graineAttaque(c))); const r = M.finirAttaque(c); livre[r.won ? 'repoussés' : 'pillés'] = 1; });
    // camp : soigner ceux qui marchent, renvoyer les blessés qu'on ne peut pas payer, compléter avec Mikawa
    k('soins', () => c.clan.forEach(m => M.plaies(m).forEach(w => { if (!villagesFermes(c) && c.koku >= C.healPrice(c)) C.heal(c, m.cid, w); })));
    [...c.clan].forEach(m => { if (M.plaies(m).length && !M.empecheRentrer(c, m) && M.auVillage(c).some(x => !M.plaies(x).length && poids(x) === poids(m))) M.renvoyerAMikawa(c, m.cid); });
    for (;;) { const x = M.auVillage(c).filter(m => m.type !== 'roi' && !M.empecheVenir(c, m)).sort((a, b) => b.xp - a.xp || poids(b) - poids(a))[0]; if (!x) break; M.faireVenir(c, x.cid); }
    // KITS=8 : il achète des kits en gardant de quoi soigner un homme
    k('kits', () => { while (process.env.KITS && c.koku >= C.PRICES.kit + +process.env.KITS && c.kits < 3) C.buyKit(c); });
    const plus = (q: string, n: number) => { livre[q] = (livre[q] || 0) + n; }; plus('camps', 1); plus('plaies', An.hommes(c).filter(m => M.plaies(m).length).length); plus('trop', c.koku > 15 ? 1 : 0); plus('vide', c.koku < C.healPrice(c) ? 1 : 0);
    expect(C.clanPoints(c)).toBeLessThanOrEqual(8); expect(c.koku).toBeGreaterThanOrEqual(0); expect(new Set(An.hommes(c).map(m => m.cid)).size).toBe(An.hommes(c).length);
  }
}
function hiverner(c: C.Campaign) {
  const a = c.hiver!.adieu; if (a) An.repondre(c, 'non');
  if (An.sansChef(c)) An.nommerHiver(c, [...An.disponibles(c)].sort((x, y) => +(y.type === 'roi') - +(x.type === 'roi') || y.xp - x.xp)[0].cid);
  if (c.hiver!.jeune && c.koku >= M.JEUNES.prix) M.accueillir(c);
  An.disponibles(c).sort((x, y) => y.xp - x.xp).forEach(m => { if (!c.hiver!.partent.includes(m.cid) && m.type !== 'roi' && poids(m) <= An.placeDepart(c)) An.choisir(c, m.cid); });
  expect(An.empeche(c)).toBe(''); An.partir(c);
}
/** La partie entière ; `noter` reçoit chaque année finie. */
function partie(seed: number, ai: S.AiLevel, noter: (x: object) => void = () => {}) {
  const c = neuve(seed, ai, ['roi', 'cavalier', 'soldat'], true);
  for (let k = 1; k < 10 && c.status === 'en_cours'; k++) {
    const livre: Livre = {}, avant = c.koku, an = c.annee || 1; annee(c, seed + k * 1000, livre); const b = c.annees?.at(-1);
    noter({ i: seed, tour: k, an, gagnee: !!b?.gagnee, vivants: An.hommes(c).length, status: c.status, debut: avant, fin: c.koku, livre });
    if (c.hiver) hiverner(c);
  }
  return c;
}
test('une partie entière se joue jusqu\'au bout, sans jamais dépasser vingt et un hommes', () => { const c = partie(4, 'facile'); expect(c.status).not.toBe('en_cours'); expect(An.hommes(c).length).toBeLessThanOrEqual(21); }, 300000);
test.skipIf(!process.env.SIM)('mesures : parties entières', () => {
  const GAINS = C.GAINS_18, N = +(process.env.N || 10), from = +(process.env.FROM || 1);
  for (const x of (process.env.KOKU || '').split(',').filter(Boolean)) { const [q, v] = x.split('='); for (const t of [C.PRICES, GAINS] as unknown as Record<string, number>[]) if (q in t) t[q] = +v; } // KOKU=victoire=8,ennemi=1 : essayer d'autres chiffres
  for (let i = from; i < from + N; i++) partie(i, (process.env.AI || 'normal') as S.AiLevel, x => appendFileSync(process.env.SORTIE || '/tmp/maison.txt', JSON.stringify(x) + '\n'));
}, 3600000);
