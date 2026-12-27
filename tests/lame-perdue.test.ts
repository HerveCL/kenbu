import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as L from '../src/engine/lamePerdue';
import * as W from '../src/engine/armesClan';
import { armesGagnees } from '../src/engine/gains';
import { nomArme, raison, vieAvec } from '../src/ui/armesTexte';
// Couvrir la retraite et la lame perdue (idées 21 et 4, acceptées par Hervé, 27/12/2026)
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'nodachi' }, { type: 'soldat', weapon: 'katana' }];
/** Première bataille perdue, tous tombés ; `xp` d'avant la bataille, dans l'ordre du clan. */
function perdue(seed: number, xp: number[], plaies: S.WoundKey[] = []) {
  const c = C.newCampaign({ seed, clan: CLAN }); c.clan.forEach((m, i) => { m.xp = xp[i]; m.wounds = [...plaies]; });
  const g = C.enter(c, C.choices(c)[0].id)!; g.units = g.units.filter(u => u.owner === 1); g.winner = 1; return { c, g };
}

test('couvrir la retraite : une étoile au moins, jamais après une victoire, et seulement s\'il y a quelqu\'un à sauver', () => {
  const { c, g } = perdue(3, [10, 4, 3]); expect(C.couvreurs(c, g, []).map(m => m.cid)).toEqual([c.clan[0].cid, c.clan[1].cid]);
  g.winner = 0; expect(C.couvreurs(c, g, [])).toEqual([]); g.winner = 1;
  c.clan.splice(1); expect(C.couvreurs(c, g, [])).toEqual([]);
  expect(C.couvreurs(...(({ c, g }) => [c, g, []] as const)(perdue(3, [3, 3, 0])))).toEqual([]);
});
test('celui qui reste revient une fois sur quatre, tous les autres toujours, même déjà blessés deux fois ; sans personne, rien ne change', () => {
  let revient = 0; const N = 400;
  for (let seed = 1; seed <= N; seed++) {
    const { c, g } = perdue(seed, [10, 4, 0]), [roi, cav, sol] = c.clan.map(m => m.cid), o = C.outcome(c, g, [], cav), la = o.members.map(m => m.cid);
    expect(la).toContain(roi); expect(la).toContain(sol); if (la.includes(cav)) revient++; else expect(o.dead.map(d => d.name)).toEqual([c.clan[1].name]);
    expect(C.outcome(c, g, [])).toEqual(C.outcome(c, g, [], undefined));
    const b = perdue(seed, [10, 4, 0], ['bras', 'jambe']), p = C.outcome(b.c, b.g, [], cav); expect(p.members.map(m => m.cid)).toEqual(expect.arrayContaining([roi, sol]));
    p.members.forEach(m => expect(m.wounds.length).toBeLessThanOrEqual(C.MAX_WOUNDS));
  }
  expect(revient / N).toBeGreaterThan(0.18); expect(revient / N).toBeLessThan(0.32);
});

/** Une campagne où l'arme du kiba-musha est restée à l'ennemi, puis une bataille où elle reparaît. */
function reparue(seed: number, xp = 10) {
  const c = C.newCampaign({ seed, clan: CLAN }), m = c.clan[1], a = m.arme!, g = C.enter(c, C.choices(c)[0].id)!; m.xp = xp; g.winner = 1;
  const o = C.outcome(c, g, []); o.members = c.clan.filter(x => x !== m).map(x => ({ ...x, wounds: [] })); o.dead = [{ name: m.name, type: m.type, portrait: m.portrait, xp, weapon: m.weapon }]; o.wounded = []; o.lordDead = false;
  C.accept(c, o); return { c, a, nom: m.name };
}
const avance = (c: C.Campaign) => { const n = c.nodes.find(x => x.step === 4 && x.kind === 'bataille')!; c.step = 4; c.path = [c.nodes.find(x => x.next.includes(n.id))!.id]; c.rest = undefined; return n; };
const rapport = (g: S.Game, nom?: string): S.CombatReport[] => [{ q: 0, r: 0, terrain: 'plaine', attackers: [], defenders: [], attWin: true, log: [], dead: g.units.filter(u => u.owner === 1 && u.name === nom) }];

test('une arme avec une histoire perdue dans une défaite reste à l\'ennemi ; une arme ordinaire est perdue pour de bon', () => {
  const { c, a, nom } = reparue(4); expect(c.egarees!.map(l => [l.arme.id, l.nom])).toEqual([[a.id, nom]]); expect(W.toutes(c).some(x => x.id === a.id)).toBe(false); expect(c.egarees![0].arme.surnom).toBeTruthy();
  expect(reparue(4, 1).c.egarees).toBeUndefined();
});
test('elle reparaît une seule fois, au moins deux étapes plus tard, dans la main d\'un homme qui n\'est pas taishō ; tué dans une victoire, il la rend au clan', () => {
  let vues = 0, tot = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { c } = reparue(seed), tard = S.clone(c); if (!C.isFight(C.choices(c)[0].kind)) continue;
    C.enter(c, C.choices(c)[0].id); expect(c.current?.lame).toBeUndefined(); // l'étape suivante : trop tôt
    if (!tard.nodes.some(x => x.step === 4 && x.kind === 'bataille')) continue;
    const n = avance(tard); tot++; const g = C.enter(tard, n.id)!; if (!tard.current!.lame) continue; vues++;
    expect(tard.egarees).toEqual([]); const h = C.lameEnFace(tard, n)!, u = g.units.find(x => x.owner === 1 && x.name === h.name)!, a = tard.current!.lame!.arme;
    expect(h.type).not.toBe('roi'); expect([u.weapon, u.revealed]).toEqual([a.type, true]); expect(C.battle(tard).units).toEqual(g.units);
    g.winner = 1; const perdu = S.clone(tard); C.accept(perdu, C.outcome(perdu, g, rapport(g, h.name))); expect([...W.toutes(perdu), ...(perdu.egarees || []).map(l => l.arme)].some(x => x.id === a.id)).toBe(false);
    g.winner = 0; const o = C.outcome(tard, g, rapport(g, h.name)); expect(o.reprise?.name).toBe(h.name); expect(o.prise).toBeUndefined();
    expect(armesGagnees(tard, o).map(x => x.id)).toEqual([a.id]); expect(C.outcome(tard, g, []).reprise).toBeUndefined();
    const nom = nomArme(a), mort = tard.current!.lame!.nom; C.accept(tard, o); const r = tard.ratelier!.find(x => x.id === a.id)!;
    expect(r.porteurs.map(p => p.fin?.quoi)).toEqual(['mort', 'repris']); expect(nomArme(r)).toBe(nom); expect(W.precieuse(r)).toBe(true); expect(W.prisA(r)).toBeUndefined();
    expect(raison(r)).toContain(`reprise au clan ${n.clan} en ${n.province}`); expect(vieAvec(tard, r.porteurs[1])).toBe(`Guerrier du clan ${n.clan}, tué en ${n.province}.`);
    expect(tard.memorial.find(d => d.name === mort)!.arme).toBe(a.id); expect(tard.lameVue).toBe(1);
  }
  expect(vues).toBeGreaterThan(tot * 0.25); expect(vues).toBeLessThan(tot * 0.75);
});
test('une lame par année au plus', () => {
  for (let seed = 1; seed <= 20; seed++) { const { c } = reparue(seed); c.lameVue = 1; expect(L.tirerLame(c, avanceOu(c))).toBeUndefined(); }
});
const avanceOu = (c: C.Campaign) => c.nodes.find(x => x.step === 5)!;
