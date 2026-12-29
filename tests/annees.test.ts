import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as A from '../src/engine/annees';
import { cleVisage } from '../src/engine/personnages';
import { DERNIERS_SOINS, texteAdieu, texteMort } from '../src/ui/hiver';
// Les années du clan : les sept règles acceptées par Hervé (26/12/2026)
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
/** Mène le clan devant le château, puis finit l'année sans tirage : `morts` tombent, le château est pris ou tient. */
function fin(c: C.Campaign, gagnee: boolean, morts: number[] = []) {
  const ch = c.nodes.find(n => n.kind === 'chateau')!; c.step = ch.step; c.path = [c.nodes.find(n => n.next.includes(ch.id))!.id]; c.rest = undefined;
  const g = C.enter(c, ch.id)!, xp = new Map(c.clan.map(m => [m.cid, m.xp])), plaies = new Map(c.clan.map(m => [m.cid, [...m.wounds]])), n = c.clan.map(m => ({ ...m })); g.winner = gagnee ? 0 : 1;
  const o = C.outcome(c, g, []); o.members = n.filter(m => !morts.includes(m.cid)).map(m => ({ ...m, xp: xp.get(m.cid)!, wounds: plaies.get(m.cid)!, batailles: (m.batailles || 0) + 1 }));
  o.dead = n.filter(m => morts.includes(m.cid)).map(m => ({ name: m.name, type: m.type, portrait: m.portrait, batailles: (m.batailles || 0) + 1 })); o.lordDead = morts.includes(c.lord); C.accept(c, o); return c;
}
const neuve = (seed = 5, clan = CLAN) => C.newCampaign({ seed, clan });
const visages = (c: C.Campaign) => A.hommes(c).map(m => cleVisage(0, m.type, m.portrait!));

test('l\'hiver vient après la huitième bataille, gagnée ou perdue : aucune route avant le printemps, et tout se garde dans la sauvegarde', () => {
  for (const g of [true, false]) {
    let c = fin(neuve(), g); expect([c.status, c.hiver?.gagnee, C.choices(c).length]).toEqual(['en_cours', g, 0]);
    c = JSON.parse(JSON.stringify(c)); A.partir(c); expect(c.hiver).toBeUndefined(); expect(C.choices(c).map(n => n.province)).toEqual([g ? 'Tōtōmi' : 'Mikawa']); // l'année 2 part de la frontière des Mitsuboshi
  }
});
test('l\'hiver guérit toutes les blessures et rend les PV d\'un convalescent ; une cicatrice reste ; les étoiles, l\'arme et le nom aussi', () => {
  const c = neuve(), [a, b, d] = c.clan; a.wounds = ['bras', 'oeil']; b.wounds = ['cicatrice', 'jambe', 'convalescence']; d.wounds = ['cicatrice']; b.xp = 5; const avant = [b.name, b.weapon];
  fin(c, true); const [x, y, z] = c.clan; expect([x.wounds, y.wounds, z.wounds]).toEqual([[], ['cicatrice'], ['cicatrice']]);
  expect(c.hiver!.gueris).toEqual([{ cid: x.cid, wound: 'bras' }, { cid: x.cid, wound: 'oeil' }, { cid: y.cid, wound: 'jambe' }, { cid: y.cid, wound: 'convalescence' }]); expect([y.xp, y.name, y.weapon]).toEqual([5, ...avant]);
});
test('un blessé renvoyé à Mikawa revient l\'hiver, guéri, sans s\'être entraîné', () => {
  const c = neuve(), m = c.clan[1]; m.wounds = ['jambe', 'convalescence']; m.xp = 5; C.rentrer(c, m.cid); fin(c, true);
  const r = c.clan.find(x => x.cid === m.cid)!; expect([r.wounds, r.xp, r.repos]).toEqual([[], 5, undefined]); expect(A.disponibles(c)).toContain(r);
});
test('un seul homme demande à partir : un vétéran de deux étoiles ou plus ; un blessé est guéri et reste', () => {
  expect(fin(neuve(), true).hiver!.adieu).toBeUndefined();
  for (let seed = 1; seed <= 30; seed++) {
    const c = neuve(seed); c.clan[0].xp = 10; c.clan[1].wounds = ['bras', 'jambe']; fin(c, true);
    const a = c.hiver!.adieu!; expect([a.cid, a.raison]).toEqual([c.clan[0].cid, 'veteran']); expect(() => A.partir(c)).toThrow(/réponse/);
  }
});
test('adieu accepté : il ne combat plus jamais et forme un jeune, qui apprend sans gagner d\'étoile ; refusé : rien ne change', () => {
  const fait = (r: 'oui' | 'non', eleve: (c: C.Campaign) => number | null) => { const c = neuve(); c.clan[1].xp = 10; fin(c, true); const v = c.clan[1]; A.repondre(c, r, eleve(c)); return { c, v }; };
  { const { c, v } = fait('non', () => null); expect(A.disponibles(c)).toContain(v); A.partir(c); expect(A.hommes(c).map(m => m.cid)).toContain(v.cid); }
  const { c, v } = fait('oui', c => c.clan[2].cid), jeune = c.clan[2].cid; expect(A.disponibles(c)).not.toContain(v); expect(() => A.choisir(c, v.cid)).toThrow(); A.partir(c);
  expect(A.hommes(c).some(m => m.cid === v.cid)).toBe(false); expect(c.retires).toEqual([{ name: v.name, type: v.type, portrait: v.portrait }]); expect(A.homme(c, jeune).xp).toBe(3); expect(S.level(3)).toBe(1);
  // la réponse se reprend jusqu'au départ ; un homme qui a déjà une étoile ne s'apprend plus rien ; sans élève, c'est le premier homme envoyé
  { const { c, v } = fait('oui', () => null); A.repondre(c, 'non'); A.repondre(c, 'oui', null); expect(() => A.repondre(c, 'oui', v.cid)).toThrow(); const n = A.appeler(c, 'soldat'); A.partir(c); expect(A.homme(c, n.cid).xp).toBe(3); }
  { const { c } = fait('oui', () => null), n = A.appeler(c, 'soldat'), m = A.appeler(c, 'monomi'); A.repondre(c, 'oui', n.cid); A.renvoyer(c, n.cid); A.partir(c); expect(A.homme(c, m.cid).xp).toBe(3); }
});
test('l\'entraînement (Hervé, 27/12/2026) : une année à Mikawa donne 2 XP, jamais une étoile ; un otage ne s\'entraîne pas', () => {
  const m = (xp: number) => ({ xp }) as C.Member; for (const [xp, gain] of [[0, 2], [2, 1], [3, 0], [4, 2], [8, 1], [9, 0], [19, 0], [38, 1], [39, 0], [55, 0]]) { const h = m(xp), n = S.level(xp); expect(A.entrainer(h, A.XP_VILLAGE), `${xp} XP`).toBe(gain); expect([h.xp, S.level(h.xp)]).toEqual([xp + gain, n]); }
  const c = neuve(), v = C.join(c, 'soldat', 'katana', S.rng(3)), o = C.join(c, 'soldat', 'katana', S.rng(4)); v.xp = 5; o.xp = 5; o.otage = true; o.chez = 'Homura'; c.clan = c.clan.filter(x => x !== v && x !== o); c.village = [v, o];
  fin(c, true); expect([v.xp, o.xp, o.otage, o.chez]).toEqual([7, 5, undefined, undefined]); expect(c.hiver!.entraines).toEqual([{ cid: v.cid, xp: 2 }]);
});
test('au printemps, la levée revient à 6 : on choisit qui part, un taishō compris ; les autres restent au village et peuvent partir une autre année', () => {
  const c = neuve(); for (const t of ['cavalier', 'hatamoto'] as S.UnitType[]) { const m = C.join(c, t, 'katana', S.rng(3)); m.xp = 3; } fin(c, true);
  expect(A.leveeDepart(c)).toBeLessThanOrEqual(6); expect(A.partants(c).some(m => m.type === 'roi')).toBe(true); // proposition de départ
  A.partants(c).forEach(m => A.choisir(c, m.cid)); expect(A.empeche(c)).toMatch(/taishō/); const [roi, cav, sol, cav2] = c.clan;
  [roi, cav, sol].forEach(m => A.choisir(c, m.cid)); expect(() => A.choisir(c, cav2.cid)).toThrow(/levée/); expect(() => A.appeler(c, 'soldat')).toThrow(/levée/);
  A.partir(c); expect(c.clan.map(m => m.cid)).toEqual([roi.cid, cav.cid, sol.cid]); expect(c.village!.map(m => m.xp)).toEqual([3, 3]); expect([C.nextCap(c), c.lord, c.annee, c.step]).toEqual([6, roi.cid, 2, 0]);
  const g = C.enter(c, C.choices(c)[0].id)!; expect(g.units.filter(u => u.owner === 0).length).toBe(3); c.current = undefined; c.step = 0; c.path = [];
  fin(c, true); expect(A.disponibles(c).length).toBe(5); // ceux du village sont là l'hiver suivant
});
test('le domaine envoie gratuitement les hommes qui manquent, sans expérience ; toute l\'armée morte, l\'année est perdue mais on repart', () => {
  const c = neuve(); c.koku = 13; fin(c, false, c.clan.map(m => m.cid)); expect([c.status, c.hiver!.gagnee, A.hommes(c).length]).toEqual(['en_cours', false, 0]); expect(A.empeche(c)).toMatch(/taishō/);
  const t = A.appeler(c, 'roi'), s = A.appeler(c, 'soldat', 'yumi'); A.armer(c, s.cid, 'kanabo'); A.visageNouveau(c, s.cid, 7); A.nommerNouveau(c, s.cid, 'Tamon'); expect(c.koku).toBeLessThanOrEqual(20); const koku = c.koku;
  A.partir(c); expect([c.koku, c.annee, c.lord, c.clan.map(m => m.xp)]).toEqual([koku, 1, t.cid, [0, 0]]); expect([s.weapon, s.portrait, s.name]).toEqual(['kanabo', 7, 'Tamon']); // année perdue : la même recommence
});
test('les prétendants : un homme neuf par troupe, connu avant de le prendre ; celui qu\'on prend est remplacé, celui qu\'on rend revient ; jamais deux fois le même homme', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const c = neuve(seed); fin(c, true, [c.clan[1].cid]); c.hiver!.partent = []; const P = A.pretendants(c); expect(P.map(p => p.type)).toEqual(S.TYPE_KEYS); expect(A.pretendants(JSON.parse(JSON.stringify(c)))).toEqual(P);
    const seuls = () => { const k = [...visages(c), ...A.pretendants(c).map(p => cleVisage(0, p.type, p.portrait))], n = [...A.hommes(c), ...A.pretendants(c)].map(x => x.name); expect(new Set(k).size).toBe(k.length); expect(new Set(n).size).toBe(n.length); C.partis(c).forEach(d => expect(k).not.toContain(cleVisage(0, d.type, d.portrait!))); };
    seuls(); const p = P.find(x => x.type === 'soldat')!, m = A.appeler(c, 'soldat'); expect([m.name, m.portrait]).toEqual([p.name, p.portrait]); seuls(); expect(A.pretendants(c).find(x => x.type === 'soldat')).not.toEqual(p);
    const m2 = A.appeler(c, 'soldat'); seuls(); A.renvoyer(c, m.cid); expect(A.pretendants(c).find(x => x.type === 'soldat')).toEqual(p); seuls(); expect(A.partants(c)).toEqual([m2]);
    const q = A.pretendants(c).find(x => x.type === 'monomi')!, mo = A.appeler(c, 'monomi'), autre = A.pretendants(c).find(x => x.type === 'monomi')!; A.visageNouveau(c, mo.cid, autre.portrait); seuls(); expect(q).not.toEqual(autre); // visage choisi dans la galerie : le prétendant en change
  }
});
test('sans taishō, un survivant peut être nommé ; un homme qui a combattu garde son arme et son visage', () => {
  const c = neuve(); fin(c, true, [c.lord]); expect(A.sansChef(c)).toBe(true); expect(A.empeche(c)).toMatch(/taishō/); const m = c.clan[1]; expect(() => A.armer(c, m.cid, 'katana')).toThrow(); expect(() => A.renvoyer(c, m.cid)).toThrow();
  const v = cleVisage(0, m.type, m.portrait!); A.nommerHiver(c, m.cid); expect([m.type, cleVisage(0, 'roi', m.portrait!), A.sansChef(c), A.leveeDepart(c)]).toEqual(['roi', v, false, 5]); expect(() => A.nommerHiver(c, m.cid)).toThrow(); A.partir(c); expect(c.lord).toBe(m.cid);
});
test('trésor : 20 koku au plus passent l\'hiver, le reste va au village', () => {
  for (const [avant, garde] of [[200, 20], [0, null]] as [number, number | null][]) { const c = neuve(); c.koku = avant; fin(c, true); expect(c.koku).toBe(c.hiver!.garde); expect(c.koku).toBeLessThanOrEqual(20); if (garde) { expect(c.koku).toBe(garde); expect(c.hiver!.donne).toBeGreaterThanOrEqual(180); } }
});
test('les ennemis sont plus aguerris d\'année en année, jamais moins', () => {
  expect(C.XP_ANNEE.length).toBe(C.ANNEES); C.XP_ANNEE.forEach((x, i) => i && expect(x).toBeGreaterThan(C.XP_ANNEE[i - 1])); expect(C.XP_ANNEE[0]).toBe(0);
  const xp = (annee: number) => { const c = neuve(); c.annee = annee; return c.nodes.filter(n => C.isFight(n.kind)).reduce((a, n) => a + C.armeeEnnemie(c, n).reduce((s, e) => s + (e.xp || 0), 0), 0); };
  expect(xp(4)).toBeGreaterThan(xp(2)); expect(xp(2)).toBeGreaterThan(xp(1));
});
test('année gagnée : la suivante ; perdue : la même ; deux perdues de suite, ou la quatrième gagnée : fin de la partie, annoncée d\'avance par suite()', () => {
  const joue = (l: boolean[]) => { const c = neuve(); for (const g of l) { if (c.hiver) A.partir(c); const s = C.suite(c, g); fin(c, g); expect(s).toBe(c.hiver ? 'hiver' : 'fin'); } return c; };
  expect(joue([true, true, true, true]).status).toBe('gagnee'); expect(joue([false, true, false, true, true, false, true]).status).toBe('gagnee');
  const p = joue([true, false, false]); expect([p.status, p.lostWhy]).toEqual(['perdue', expect.stringMatching(/shogun/)]); expect(joue([false, true, false]).status).toBe('en_cours');
  const c = joue([true, false]); expect([c.annee, c.perdues]).toEqual([2, 1]); expect(c.annees!.map(a => a.gagnee)).toEqual([true, false]);
});
test('chaque année a sa carte et son clan rival ; ni un homme du clan, ni un mort, ni un retraité dans l\'armée ennemie ou parmi les nouveaux', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const c = neuve(seed); const rivaux: string[] = [];
    for (let an = 0; an < 4; an++) {
      rivaux.push(c.nodes.find(n => n.kind === 'chateau')!.clan!); c.clan[c.clan.length - 1].xp = 10; fin(c, true, an % 2 ? [c.clan[1].cid] : []); if (!c.hiver) break;
      if (c.hiver.adieu) A.repondre(c, 'oui', A.eleves(c)[0]?.cid ?? null); if (A.sansChef(c)) { c.hiver.partent = []; A.appeler(c, 'roi'); } while (A.placeDepart(c) > 0) A.appeler(c, 'soldat');
      expect(new Set(visages(c)).size).toBe(visages(c).length); A.partir(c);
      const pris = new Set([...visages(c), ...C.partis(c).map(d => cleVisage(0, d.type, d.portrait!))]); expect(pris.size).toBe(visages(c).length + C.partis(c).length);
      c.nodes.filter(n => C.isFight(n.kind)).forEach(n => C.armeeEnnemie(c, n).forEach(e => e.type !== 'roi' && expect(pris.has(cleVisage(1, e.type, e.portrait!)), `graine ${seed}, année ${c.annee}`).toBe(false)));
    }
    expect(new Set(rivaux).size).toBe(4);
  }
});
test('une campagne commencée avant les années du clan reprend telle quelle : c\'est la première année', () => {
  const c = neuve(), { annee: _a, annees: _b, perdues: _c, village: _d, ...vieille } = c; vieille.clan.forEach(m => { delete m.batailles; });
  const r = JSON.parse(JSON.stringify(vieille)) as C.Campaign; expect(A.mortsDeLAnnee(r)).toEqual([]); fin(r, true); A.partir(r); expect(r.annee).toBe(2);
});
test('le carnet ne dit que ce qui s\'est passé : batailles livrées, province, blessure ; deux morts de suite n\'ont pas la même phrase ; soixante mots au plus', () => {
  const d = { name: 'Goro', type: 'soldat' as const, province: 'Kai', batailles: 1 }; expect(texteMort(d, 0)).toMatch(/^Goro est tombé en Kai\. C'était sa première bataille\./); expect(texteMort({ ...d, batailles: 4 }, 1)).toMatch(/quatre batailles/);
  expect(texteMort({ ...d, batailles: undefined }, 2)).not.toMatch(/bataille/); expect(texteMort({ ...d, type: 'roi' }, 2)).toMatch(/menait mon armée/); expect(new Set(DERNIERS_SOINS).size).toBe(DERNIERS_SOINS.length);
  const m = { cid: 1, name: 'Genta', type: 'soldat', weapon: 'katana', xp: 9, wounds: [], batailles: 11 } as C.Member; expect(texteAdieu(m)).toMatch(/onze batailles/);
  for (const w of ['bras', 'jambe', 'cotes', 'oeil'] as S.WoundKey[]) for (const r of [undefined, 'oui', 'non'] as const) { const t = texteAdieu({ ...m, wounds: [w] }, r, 'Senta'); expect(t).not.toMatch(/undefined/); expect(t.split(/\s+/).length).toBeLessThanOrEqual(60); }
  DERNIERS_SOINS.forEach((_, i) => expect(texteMort({ ...d, type: 'roi', batailles: 12 }, i).split(/\s+/).length).toBeLessThanOrEqual(60));
});
