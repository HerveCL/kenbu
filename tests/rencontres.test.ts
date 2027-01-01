import { expect, test } from 'vitest';
import * as C from '../src/engine/campaign';
import * as A from '../src/engine/annees';
import * as Q from '../src/engine/rencontres';
import { rencontreDEssai } from '../src/engine/essaiAnnee';
import { evenements, titres } from '../src/engine/chronique';
import { renommee } from '../src/engine/renommee';
import { rencontreHtml } from '../src/ui/rencontres';
import { absence, loinDeLArmee } from '../src/ui/hommes';
import { TYPES, level } from '../src/engine/board';

/** Clan arrêté devant cette rencontre, réponse pas encore donnée. */
const devant = (r: Q.Route, seed = 5) => rencontreDEssai(r, seed);
const pion = (c: C.Campaign, t: string) => c.clan.find(m => m.type === t)!;
/** La prochaine bataille, en faisant de la province suivante une bataille simple. */
const ensuite = (c: C.Campaign) => { const n = C.choices(c)[0]; if (!C.isFight(n.kind)) { n.kind = 'bataille'; n.clan = 'Hayate'; } delete n.goal; return { n, g: C.enter(c, n.id)! }; };

test('la barrière : payer coûte 6 koku, la montagne donne un homme de plus à l\'ennemi, une seule fois', () => {
  const a = devant('barriere'), k = a.koku; Q.repondreRencontre(a, 'payer'); expect([a.koku, a.detour]).toEqual([k - Q.PEAGE, undefined]);
  const b = devant('barriere'); Q.repondreRencontre(b, 'montagne'); expect(b.koku).toBe(k);
  const base = ensuite(a), plus = ensuite(b); expect(C.leveeEnnemie(b, plus.n)).toBe(C.leveeEnnemie(a, base.n) + 1);
  const force = (g: typeof base.g) => g.units.filter(u => u.owner === 1).reduce((s, u) => s + TYPES[u.type].cost, 0); expect(force(plus.g)).toBeGreaterThan(force(base.g) - 1);
  plus.g.winner = 0; C.accept(b, C.outcome(b, plus.g, [])); expect(b.detour).toBeUndefined();
  const pauvre = devant('barriere'); pauvre.koku = 5; expect(Q.empeche(pauvre, 'payer')).toBe('Il te manque 1 koku'); expect(() => Q.repondreRencontre(pauvre, 'payer')).toThrow(); expect(pauvre.koku).toBe(5);
});
test('un homme pour le village : 6 koku, il s\'en va avec son arme et revient l\'hiver ; refuser coûte de la renommée', () => {
  const c = devant('garde'), m = pion(c, 'monomi'), k = c.koku, arme = m.arme;
  expect(() => Q.repondreRencontre(c, 'laisser', c.lord)).toThrow(); expect(() => Q.repondreRencontre(c, 'laisser')).toThrow();
  Q.repondreRencontre(c, 'laisser', m.cid); expect(c.koku).toBe(k + Q.SACS); expect(c.clan).not.toContain(m); expect(m.garde).toBe(c.nodes.find(n => n.id === c.path.at(-1))!.province);
  const loin = loinDeLArmee(c); expect(loin.find(g => g.titre === 'En garde au village')!.hommes).toEqual([m]); expect(loin.find(g => g.titre === 'À Mikawa')?.hommes || []).not.toContain(m); expect(absence(m)).toContain('En garde dans un village en');
  c.step = 7; A.entrerHiver(c, true); const r = c.clan.find(x => x.cid === m.cid)!; expect(r.garde).toBeUndefined(); expect(r.arme).toEqual(arme); expect(A.disponibles(c)).toContain(r);
  const d = devant('garde'), av = renommee(d); Q.repondreRencontre(d, 'refuser'); expect(renommee(d)).toBe(av - 1);
});
test('le marchand : une seule chose, sur l\'homme désigné ; ce qui est impossible dit pourquoi', () => {
  const a = devant('marchand'), s = pion(a, 'soldat'), nom = s.name, xp = s.xp; expect(level(xp)).toBeGreaterThan(1);
  Q.repondreRencontre(a, 'cheval', s.cid); expect([s.type, s.name, s.xp, a.koku]).toEqual(['cavalier', nom, xp, 4]); expect(() => Q.repondreRencontre(a, 'nouvelles')).toThrow();
  const b = devant('marchand'), t = pion(b, 'soldat'); Q.repondreRencontre(b, 'onguent', t.cid); expect(t.wounds).toEqual([]);
  const d = devant('marchand'); Q.repondreRencontre(d, 'nouvelles'); const e = ensuite(d); expect(e.g.units.filter(u => u.owner === 1).every(u => u.revealed)).toBe(true); e.g.winner = 0; C.accept(d, C.outcome(d, e.g, [])); expect(d.nouvelles).toBeUndefined();
  const p = devant('marchand'); p.koku = 4; expect(Q.empeche(p, 'cheval')).toContain('koku'); p.koku = 20; pion(p, 'soldat').wounds = ['cicatrice']; expect(Q.empeche(p, 'onguent')).toBe('Aucun homme à soigner'); pion(p, 'soldat').xp = 3; expect(Q.empeche(p, 'cheval')).toContain('étoile');
  expect(rencontreHtml(p, 'marchand', 'Kai')).toMatch(/data-r="onguent" disabled/);
});
test('l\'ennemi blessé : un kit et un ashigaru de plus, jusqu\'à l\'hiver PV −1 ; ou 6 koku de son père', () => {
  const a = devant('blesse'), n = a.clan.length, kits = a.kits; Q.repondreRencontre(a, 'soigner'); const m = a.clan.at(-1)!; expect([a.clan.length, a.kits, m.type, m.wounds, m.xp]).toEqual([n + 1, kits - 1, 'soldat', ['convalescence'], 0]);
  expect(C.repair(JSON.parse(JSON.stringify(a))).kits).toBe(kits - 1); // rouvrir le jeu ne rend pas le kit
  const b = devant('blesse'), k = b.koku; Q.repondreRencontre(b, 'pere'); expect(b.koku).toBe(k + Q.RANCON);
  expect(rencontreHtml(devant('blesse'), 'blesse', 'Kai')).not.toContain('undefined');
});
test('chaque réponse a sa phrase, sa ligne de chronique, et la page se retrouve après avoir fermé le jeu', () => {
  for (const r of Q.ROUTE) for (const q of Q.REPONSES[r]) for (const seed of [1, 8]) {
    const c = C.repair(JSON.parse(JSON.stringify(devant(r, seed)))), d = `${r} ${q} ${seed}`; expect(C.aRepondre(c), d).toBe(true); expect(Q.empeche(c, q), d).toBe('');
    const cid = (q === 'laisser' ? Q.gardiens(c) : q === 'cheval' ? Q.montables(c) : q === 'onguent' ? Q.soignables(c) : [])[0]?.cid, t = Q.repondreRencontre(c, q, cid);
    expect(t.length, d).toBeGreaterThan(10); expect(t, d).not.toContain('undefined'); expect(C.aRepondre(c), d).toBe(false); expect(C.clanPoints(c), d).toBeLessThanOrEqual(C.nextCap(c));
    const f = c.chronique!.at(-1)!; expect(titres(f)[0], d).toBeTruthy(); expect(JSON.stringify(evenements(c.chronique!, c.moments || [], !!c.recit)), d).not.toContain('undefined');
  }
});
test('jamais plus d\'ennemis que de cases de départ, même au bout du détour', () => {
  for (let seed = 1; seed <= 400; seed++) { const c = C.newCampaign({ seed, clan: [{ type: 'roi', weapon: 'katana' }] }); c.detour = true; c.nodes.filter(n => C.isFight(n.kind)).forEach(n => { const a = C.enemyClan(c, n); expect(a.length).toBeLessThanOrEqual(8); expect(a.reduce((s, e) => s + TYPES[e.type].cost, 0)).toBeGreaterThanOrEqual(C.leveeEnnemie(c, n)); }); }
});
test('quatre ans : jamais plus de deux par année, jamais deux fois la même, et les huit y passent', () => {
  let huit = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let c = C.newCampaign({ seed, clan: [{ type: 'roi', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }], recit: false }); const vus: string[] = [];
    for (let an = 1; an <= 4 && c.status === 'en_cours'; an++) {
      let k = 0;
      while (!c.hiver && c.status === 'en_cours') {
        c.koku = Math.max(c.koku, 12); const l = C.choices(c), n = l.find(x => !C.isFight(x.kind)) || l[0], g = C.enter(c, n.id);
        if (g) { g.winner = 0; C.accept(c, C.outcome(c, g, [])); } else { k++; vus.push(c.rest!.event || 'village'); Q.repondreSeul(c, seed % 2 > 0); }
        c = C.repair(JSON.parse(JSON.stringify(c)));
      }
      expect(k, `${seed}, année ${an}`).toBeLessThanOrEqual(2); if (!c.hiver) break; if (c.hiver.adieu) A.repondre(c, 'non');
      A.disponibles(c).filter(m => m.type === 'roi').slice(0, 1).forEach(m => { if (!c.hiver!.partent.includes(m.cid)) A.choisir(c, m.cid); }); while (A.placeDepart(c) > 0) A.appeler(c, 'soldat', 'katana'); if (an < 4) A.partir(c);
    }
    expect(new Set(vus).size, `${seed} : ${vus}`).toBe(vus.length); if (vus.length === 8) huit++;
  }
  expect(huit).toBeGreaterThan(0);
});
