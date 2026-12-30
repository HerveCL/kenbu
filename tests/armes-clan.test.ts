import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as An from '../src/engine/annees';
import * as Ar from '../src/engine/arena';
import * as W from '../src/engine/armesClan';
// Les armes du clan : les sept règles acceptées par Hervé (26/12/2026)
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
const neuve = (seed = 5) => C.newCampaign({ seed, clan: CLAN });
type Fin = { gagnee?: boolean; morts?: number[]; chef?: boolean; chateau?: boolean };
/** Une bataille finie sans tirage : `morts` tombent, les autres rentrent indemnes ; `chef` : le chef ennemi est tué. */
function bataille(c: C.Campaign, { gagnee = true, morts = [], chef = false, chateau = false }: Fin = {}) {
  let n = C.choices(c).find(x => C.isFight(x.kind))!;
  if (chateau) { n = c.nodes.find(x => x.kind === 'chateau')!; c.step = n.step; c.path = [c.nodes.find(x => x.next.includes(n.id))!.id]; c.rest = undefined; }
  const g = C.enter(c, n.id)!, m = C.chef(C.armeeEnnemie(c, n)), avant = c.clan.map(x => ({ ...x })); g.winner = gagnee ? 0 : 1;
  const o = C.outcome(c, g, chef ? [{ q: 0, r: 0, terrain: 'plaine', attackers: [], defenders: [], attWin: true, log: [], dead: [g.units.find(u => u.owner === 1 && u.name === m.name)!] }] : []);
  o.members = avant.filter(x => !morts.includes(x.cid)).map(x => ({ ...x, wounds: [...x.wounds] })); o.wounded = [];
  o.dead = avant.filter(x => morts.includes(x.cid)).map(x => ({ name: x.name, type: x.type, portrait: x.portrait, xp: x.xp, weapon: x.weapon })); o.lordDead = morts.includes(c.lord);
  C.accept(c, o); return { n, m };
}
const ratelier = (c: C.Campaign) => c.ratelier || [];

test('chaque homme a une arme avec sa forge, sa laque ou sa ferrure, et il en est le porteur ; la même à chaque reprise', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const c = neuve(seed); C.join(c, 'monomi', 'kanabo', S.rng(2));
    c.clan.forEach(m => { const a = m.arme!; expect([a.type, W.porteurActuel(a)!.name, W.porteurActuel(a)!.batailles]).toEqual([m.weapon, m.name, 0]); expect(a.poignee === undefined).toBe(!W.estLame(a.type)); expect(a.surnom).toBeUndefined(); });
    expect(c.clan.map(m => m.arme!.qualite)).toEqual(['commande', 'serie', 'serie', 'serie']); expect(new Set(W.toutes(c).map(a => a.id)).size).toBe(4);
    expect(neuve(seed).clan.map(m => m.arme)).toEqual(c.clan.slice(0, 3).map(m => m.arme));
  }
});
test('une campagne commencée avant les armes transmises reçoit les siennes à la reprise ; « Les trois provinces » n\'en ont pas', () => {
  const c = neuve(); c.clan.forEach(m => { delete m.arme; }); delete c.nextArme; C.repair(c); expect(c.clan.every(m => m.arme?.type === m.weapon)).toBe(true);
  const p = C.newCampaign({ seed: 5, clan: CLAN, genre: 'provinces' }); expect(p.clan.some(m => m.arme)).toBe(false); bataille(p, { morts: [p.clan[2].cid], chef: true }); expect(p.ratelier).toBeUndefined();
});
test('l\'arme d\'un mort revient s\'il avait une étoile et si la bataille est gagnée ; sinon elle est perdue', () => {
  for (const [xp, gagnee, revient] of [[4, true, 1], [3, true, 0], [20, false, 0]] as [number, boolean, number][]) {
    const c = neuve(), m = c.clan[2], id = m.arme!.id; m.xp = xp; const { n } = bataille(c, { gagnee, morts: [m.cid] }); expect(ratelier(c).length, `${xp} XP`).toBe(revient);
    expect(c.memorial[0].arme).toBe(revient ? id : undefined); if (revient) expect(ratelier(c)[0].porteurs.at(-1)).toMatchObject({ name: m.name, batailles: 1, fin: { quoi: 'mort', province: n.province, annee: 1 } });
  }
});
test('le taishō du dernier château laisse son arme quand on n\'y trouve plus de lame de renom, avec son nom et son clan, forgée au plus près de sa province ; pas s\'il s\'est échappé, ni après une défaite', () => {
  const pris = (seed: number, o: Fin) => { const c = neuve(seed); c.renoms = W.MAX_RENOM; return { c, ...bataille(c, { chateau: true, ...o }) }; };
  for (let seed = 1; seed <= 25; seed++) {
    const { c, n, m } = pris(seed, { chef: true }), a = ratelier(c)[0]; expect(m.type).toBe('roi'); expect([a.type, a.porteurs[0].name, a.porteurs[0].clan, a.porteurs[0].fin!.quoi]).toEqual([m.weapon, m.name, n.clan, 'pris']);
    expect(a.qualite).not.toBe('serie'); if (W.estLame(a.type)) expect(a.facture).toBe('seki'); // Ōmi
  }
  expect(ratelier(pris(5, {}).c)).toEqual([]); expect(ratelier(pris(5, { chef: true, gagnee: false }).c)).toEqual([]);
  const c = neuve(); bataille(c, { chateau: true, chef: true }); expect(ratelier(c).map(a => a.qualite)).toEqual(['renom']); // une seule arme : la lame de renom
});
test('une arme gagnée reste rare (Hervé, 28/12/2026) : jamais à la première bataille, seulement celle d\'un taishō, une fois sur trois en route, une seule par année', () => {
  let rois = 0, prises = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const c = neuve(seed); let annee = 0; c.affaires = { vues: ['corps'] }; // le corps d'un seigneur, rendu avec ses sabres une seule fois dans la partie : voir renommee.test.ts
    while (!c.hiver && c.status === 'en_cours') {
      const l = C.choices(c), f = l.find(x => C.isFight(x.kind)); if (!f) { C.enter(c, l[0].id); continue; }
      const avant = ratelier(c).length, { n, m } = bataille(c, { chef: true }), eu = ratelier(c).length - avant; expect((c.chronique?.length ? c.chronique : c.chroniques!.at(-1)!.faits).at(-1)!.chef).toBe(m.name); // la chronique dit toujours qu'il est tombé
      if (n.kind === 'chateau') { expect(ratelier(c).at(-1)!.qualite).toBe('renom'); expect(eu).toBe(1); continue; }
      if (n.step === 0 || m.type !== 'roi') expect(eu, `graine ${seed}, étape ${n.step}`).toBe(0); else if (!annee) { rois++; prises += eu; }
      annee += eu;
    }
    expect(annee).toBeLessThanOrEqual(1);
    if (annee) { const n = c.nodes.find(x => x.kind === 'chateau')!; c.renoms = W.MAX_RENOM; expect(C.laisseSonArme(c, n, { type: 'roi' })).toBe(false); c.annee = 2; expect(C.laisseSonArme(c, n, { type: 'roi' })).toBe(true); } // l'année suivante, de nouveau possible
  }
  expect(prises / rois).toBeGreaterThan(0.23); expect(prises / rois).toBeLessThan(0.43);
});
test('le surnom se gagne quand un porteur de deux étoiles meurt, une seule fois, jamais deux armes du même nom', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const c = neuve(seed); const [, b, d] = c.clan; b.xp = 10; d.xp = 9; bataille(c, { morts: [b.cid, d.cid] }); const [x, y] = ratelier(c);
    expect(W.sensDe(x.surnom)).not.toBe(''); expect(y.surnom).toBeUndefined(); expect(c.surnoms).toEqual([x.surnom]); expect(W.surnomPour(c, x, 20, { saison: 'ete' })).toBe('');
    expect(W.SURNOMS.find(s => s.nom === x.surnom)!.quand || ['printemps']).toContain('printemps');
  }
  expect(new Set(W.SURNOMS.map(s => s.nom)).size).toBe(W.SURNOMS.length);
});
test('deux lames de renom au plus, dans les deux premiers châteaux pris ; elles ont déjà leur surnom', () => {
  const c = neuve(); const vues: string[] = [];
  for (let k = 0; k < 3; k++) { bataille(c, { chateau: true }); const l = ratelier(c).filter(a => a.qualite === 'renom'); expect(l.length).toBe(Math.min(2, k + 1)); vues.push(...l.map(a => a.surnom!)); if (c.hiver!.adieu) An.repondre(c, 'non'); An.partir(c); }
  expect(new Set(vues).size).toBe(2); expect(ratelier(c).every(a => W.estLame(a.type))).toBe(true);
  { const c = neuve(); bataille(c, { chateau: true, gagnee: false }); expect(ratelier(c)).toEqual([]); }
});
test('l\'hiver, une arme se confie gratuitement à un homme ou reste au râtelier ; on peut changer d\'avis jusqu\'au départ', () => {
  const c = neuve(); c.clan[2].xp = 5; bataille(c, { morts: [c.clan[2].cid] }); bataille(c, { chateau: true, chef: true }); const [a] = An.aConfier(c), [roi, cav] = c.clan, koku = c.koku, sien = roi.arme!, yumi = cav.arme!;
  expect(An.confieeA(c, a.id)).toBeNull(); An.confier(c, a.id, cav.cid); An.confier(c, a.id, roi.cid); expect([An.confieeA(c, a.id), An.armeDe(c, roi)!.id, An.armeDe(c, cav)!.id]).toEqual([roi.cid, a.id, yumi.id]);
  An.confier(c, a.id, null); expect(An.armeDe(c, roi)!.id).toBe(sien.id); expect(() => An.confier(c, 999, roi.cid)).toThrow(); An.confier(c, a.id, roi.cid);
  expect(roi.weapon).toBe('katana'); if (c.hiver!.adieu) An.repondre(c, 'non'); An.partir(c); // rien ne change avant le printemps
  const r = c.clan.find(m => m.cid === roi.cid)!; expect([r.arme!.id, r.weapon, c.koku, W.porteurActuel(r.arme!)!.name]).toEqual([a.id, 'nodachi', koku, r.name]); expect(r.arme!.porteurs.length).toBe(2);
  expect(ratelier(c).map(x => x.id)).toContain(sien.id); expect(ratelier(c).map(x => x.id)).not.toContain(a.id); // l'ancienne arme du taishō, faite sur commande, attend au râtelier
  expect(ratelier(c).every(x => !W.porteurActuel(x))).toBe(true); expect(JSON.parse(JSON.stringify(c))).toEqual(c);
});
test('celui qui part avec les adieux laisse son arme ; s\'il reste, elle est à lui', () => {
  const c = neuve(); c.clan[2].xp = 10; bataille(c, { chateau: true }); const v = c.clan[2], id = v.arme!.id; expect(c.hiver!.adieu!.cid).toBe(v.cid); expect(An.aConfier(c).map(a => a.id)).not.toContain(id);
  An.repondre(c, 'oui', null); const x = An.aConfier(c).find(a => a.id === id)!; expect(x.surnom).toBeTruthy(); An.confier(c, id, c.clan[1].cid); expect(() => An.confier(c, id, v.cid)).toThrow();
  An.repondre(c, 'non'); expect(An.confieeA(c, id)).toBeNull(); An.repondre(c, 'oui', null); An.confier(c, id, c.clan[1].cid); const h = c.clan[1].cid; An.partir(c);
  const m = An.homme(c, h); expect([m.arme!.id, m.arme!.surnom, m.weapon, m.arme!.porteurs[0].fin!.quoi]).toEqual([id, x.surnom, 'nodachi', 'adieu']);
});
test('au camp, une arme qui a une histoire va au râtelier quand on en achète une autre ; une arme ordinaire disparaît', () => {
  const c = neuve(); bataille(c); c.koku = 50; const [roi, cav] = c.clan, a = roi.arme!; C.rearm(c, cav.cid, 'katana'); expect(ratelier(c)).toEqual([]); C.rearm(c, roi.cid, 'nodachi'); expect(ratelier(c).map(x => x.id)).toEqual([a.id]);
  expect([roi.arme!.type, a.porteurs[0].fin!.quoi]).toEqual(['nodachi', 'change']); expect(cav.arme!.type).toBe('katana');
});
test('recommencer une bataille perdue rend les mêmes armes', () => { const c = neuve(), avant = JSON.stringify(c.clan); C.enter(c, C.choices(c)[0].id); C.retry(c); expect(JSON.stringify(c.clan)).toBe(avant); });

// ---------- le trésor (Hervé, 27/12/2026) ----------
const P = (x: Partial<W.Porteur> = {}): W.Porteur => ({ name: 'Goro', type: 'soldat', annee: 1, batailles: 1, fin: { quoi: 'change', annee: 1 }, ...x });
const arme = (id: number, x: Partial<W.Arme> = {}): W.Arme => ({ id, type: 'kanabo', facture: 'bandes', qualite: 'serie', porteurs: [P()], ...x });
test('une arme est précieuse si elle est de renom, surnommée, prise à un chef, ancienne, ou si elle a livré dix batailles ; pas un simple kanabō', () => {
  expect([arme(1), arme(1, { qualite: 'commande' }), arme(1, { porteurs: [P({ batailles: 9 })] })].map(W.precieuse)).toEqual([false, false, false]);
  expect([arme(1, { qualite: 'renom' }), arme(1, { surnom: 'Akikaze' }), arme(1, { qualite: 'raccourcie' }), arme(1, { porteurs: [P({ clan: 'Homura' }), P()] }), arme(1, { porteurs: [P({ batailles: 4 }), P({ batailles: 6 })] })].map(W.precieuse)).toEqual(Array(5).fill(true));
});
test('le trésor montre les dix plus précieuses, et le clan garde toutes les autres au printemps', () => {
  const c = neuve(); bataille(c, { chateau: true }); const lame = ratelier(c)[0]; c.ratelier!.push(...Array.from({ length: 14 }, (_, i) => arme(500 + i, { porteurs: [P({ clan: 'Homura', batailles: 40 - i })] })), arme(600)); c.nextArme = 900;
  expect(W.tresor(W.toutes(c)).map(a => a.id)).toEqual([lame.id, 500, 501, 502, 503, 504, 505, 506, 507, 508]); expect(W.tresor([arme(1), arme(2)])).toEqual([]);
  if (c.hiver!.adieu) An.repondre(c, 'non'); An.partir(c); expect(ratelier(c).length).toBe(16);
});
test('une arme précieuse revient même si son porteur n\'avait pas d\'étoile', () => {
  const c = neuve(), m = c.clan[2]; m.xp = 0; m.arme!.porteurs.unshift(P({ clan: 'Homura' })); bataille(c, { morts: [m.cid] }); expect(ratelier(c).length).toBe(1);
});

// ---------- au combat ----------
function duel(renom: boolean) {
  const g = S.newGame({ seed: 3, shape: 'allonge' }), z = (o: S.Player) => S.CELLS.filter(h => S.zoneOf(h.q, h.r) === o)[0];
  const a = S.addUnit(g, 0, 'roi', 'wakizashi', z(0).q, z(0).r, { renom }), b = S.addUnit(g, 1, 'roi', 'kanabo', z(1).q, z(1).r); b.leftZone = a.leftZone = true;
  const A = Ar.create({ q: 0, r: 0, terrain: 'plaine', att: [a], def: [b] }), f = A.fighters.find(x => x.owner === 0)!, t = A.fighters.find(x => x.owner === 1)!; A.obs.clear(); f.x = 2; f.y = 3; t.x = 2; t.y = 4;
  return { A, f, t, tour: () => { A.active = f.id; A.moved = false; } };
}
test('lame de renom : DÉG +1 au premier coup de chaque combat, annoncé avant de frapper, puis plus rien', () => {
  const x = duel(false), y = duel(true); [x, y].forEach(d => d.tour()); const base = Ar.targets(x.A, x.f)[0].dmg, tg = Ar.targets(y.A, y.f)[0]; expect([tg.dmg, tg.why]).toEqual([base + 1, ['renom']]);
  const pv = y.t.hp; Ar.doAttack(y.A, y.t.id); expect(pv - y.t.hp).toBe(base + 1); y.tour(); expect(Ar.targets(y.A, y.f)[0].dmg).toBe(base);
});
test('la lame de renom suit son porteur dans la bataille de campagne', () => {
  const c = neuve(); c.clan[0].arme!.qualite = 'renom'; const g = C.enter(c, C.choices(c)[0].id)!; expect(g.units.filter(u => u.renom).map(u => u.cid)).toEqual([c.clan[0].cid]); expect(C.toEntries(c).filter(e => e.renom).length).toBe(1);
});
