import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as A from '../src/engine/annees';
import * as N from '../src/engine/renommee';
import * as R from '../src/engine/recit';
import { chroniqueCarnet } from '../src/ui/enjeu';
import { RAISON, SIGNES, recitHtml, suite, texte } from '../src/ui/recit';
// L'histoire de la première année, « Les signatures » (scènes, textes et règles acceptés par Hervé, 26/12/2026)
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
const neuve = (seed = 5) => C.newCampaign({ seed, clan: CLAN, recit: true });
/** Livre la bataille en cours sans la jouer ; `morts` : hommes du clan qui tombent pour de bon ; `chef` : le chef d'en face tombe. */
function livrer(c: C.Campaign, gagnee: boolean, morts: number[] = [], chef = false) {
  const n = c.nodes.find(x => x.id === c.current!.node)!, g = C.battle(c); g.winner = gagnee ? 0 : 1;
  g.units = g.units.filter(u => u.owner === 1 || !morts.includes(u.cid!));
  const m = C.chef(C.armeeEnnemie(c, n)), rapport = chef ? [{ dead: [{ owner: 1, name: m.name, type: m.type }], attackers: [], attWin: true }] : [];
  const o = C.outcome(c, g, rapport as unknown as S.CombatReport[]);
  o.dead = c.clan.filter(x => morts.includes(x.cid)).map(x => ({ name: x.name, type: x.type, portrait: x.portrait })); o.members = JSON.parse(JSON.stringify(c.clan.filter(x => !morts.includes(x.cid)))); o.wounded = []; o.lordDead = morts.includes(c.lord);
  C.accept(c, o); return o;
}
/** Tourne toutes les pages dues, en refusant ce qui coûte, et rend leur nom. */
function lire(c: C.Campaign, lieu: R.Lieu, rep: 'oui' | 'non' = 'non') {
  const l: R.Scene[] = []; let s: R.Scene | null;
  while ((s = R.sceneDue(c, lieu))) {
    if (l.length > 5) throw new Error('les pages ne finissent pas'); l.push(s);
    expect(recitHtml(c, s, 'Mikawa')).not.toMatch(/undefined|NaN|\[object/);
    if (s === 'heritier' && R.attend(c, s)) R.repondreHeritier(c, rep === 'oui' && !R.manque(c, c.recit!.heritier!) ? 'oui' : 'non');
    if (R.estDemande(s)) R.repondreDemande(c, rep === 'oui' && c.koku >= R.DEMANDES[s] ? 'oui' : 'non');
    if (s === 'comptes') R.repondreComptes(c, 'nous');
    if (N.estAffaire(s)) N.repondreAffaire(c, s === 'lame' ? 'oui' : 'non');
    expect(R.attend(c, s)).toBe(false); R.tourner(c, s);
  }
  return l;
}
/** Une année jouée jusqu'au château, gagnée partout. */
function annee(seed: number, rep: 'oui' | 'non' = 'non') {
  const c = neuve(seed), pages: string[] = [], clans: string[] = [];
  while (!c.hiver && c.status === 'en_cours') {
    const debut = c.path.length ? [] : lire(c, 'route', rep), l = C.choices(c), n = l[seed % l.length]; C.enter(c, n.id); const ici = [...debut, ...lire(c, 'arrivee', rep)];
    if (c.current) { if (n.kind === 'chateau') return { c, pages, clans, n }; if (n.step > 0) clans.push(n.clan!); livrer(c, true); ici.push(...lire(c, 'camp', rep)); }
    else if (c.rest?.kind === 'sanctuaire') C.sanctuary(c, false);
    ici.push(...lire(c, 'route', rep)); pages.push(ici.join('+'));
  }
  throw new Error('pas de château');
}

test('sans l\'histoire (campagnes déjà commencées, trois provinces), aucune page et la même carte qu\'avant', () => {
  const c = C.newCampaign({ seed: 5, clan: CLAN }), p = C.newCampaign({ seed: 5, clan: CLAN, genre: 'provinces', recit: true });
  expect([c.recit, p.recit]).toEqual([undefined, undefined]);
  for (const l of ['arrivee', 'camp', 'route'] as const) expect(R.sceneDue(c, l)).toBeNull();
});
test('les pages viennent dans l\'ordre, une seule fois, sur toutes les cartes', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { pages } = annee(seed), tout = pages.join('+').split('+').filter(s => s && s !== 'heritier' && !R.estDemande(s as R.Scene) && !N.estAffaire(s));
    expect(pages[0]).toBe('ordre+rentrent+sceaux+lettres'); expect(pages[1].startsWith('rendues')).toBe(true);
    expect(tout).toEqual(['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues', 'comptes', 'insigne', 'ami']);
  }
});
test('« L\'ordre » dit pourquoi on se bat avant la carte et « Livrer bataille », jamais après (Hervé, 30/12/2026)', () => {
  const c = neuve(); expect(R.sceneDue(c, 'route')).toBe('ordre'); R.tourner(c, 'ordre'); expect(c.moments![0].vue.province).toBe('Mikawa');
  expect(R.sceneDue(c, 'route')).toBeNull(); C.enter(c, C.choices(c)[0].id); expect(R.sceneDue(c, 'arrivee')).toBeNull();
  // enregistrée juste après « Livrer bataille », avant cette correction : la page n'est pas perdue
  const d = neuve(); C.enter(d, C.choices(d)[0].id); expect(R.sceneDue(d, 'arrivee')).toBe('ordre');
});
test('Kurogane tient toujours le dernier château, Yukishiro attend chez lui, en Shinano, à l\'étape 7, aucun clan ne revient deux fois', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { clans, n, c } = annee(seed); expect(n.clan).toBe('Kurogane'); expect(new Set(clans).size).toBe(clans.length);
    expect(clans.at(-1)).toBe('Yukishiro'); expect(c.nodes.filter(x => x.clan === 'Yukishiro' || x.province === 'Shinano').map(x => [x.step, x.kind, x.province, x.clan])).toEqual([[6, 'bataille', 'Shinano', 'Yukishiro']]); expect(clans).not.toContain('Kurogane');
    expect(new Set(c.nodes.map(x => x.province)).size).toBe(c.nodes.length);
  }
});
test('accepter retire la signature et coûte ce qui est annoncé ; refuser ne coûte rien', () => {
  const vues = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) for (const renom of [0, 5, 10]) {
    const c = neuve(seed); C.enter(c, 0); lire(c, 'arrivee'); livrer(c, true); lire(c, 'camp'); lire(c, 'route');
    const n = C.choices(c).find(x => C.isFight(x.kind)); if (!n) continue;
    c.renommee = renom; C.enter(c, n.id); lire(c, 'arrivee'); livrer(c, true); const h = c.recit!.heritier!; expect(R.sceneDue(c, 'camp')).toBe('heritier'); 
    c.koku = 40; c.kits = 3; vues.add(h.condition); expect(() => R.tourner(c, 'heritier')).toThrow();
    const non = JSON.parse(JSON.stringify(c)) as C.Campaign; R.repondreHeritier(non, 'oui'); R.repondreHeritier(non, 'non'); R.tourner(non, 'heritier'); expect([non.koku, non.kits, non.clan.length, non.recit!.retirees]).toEqual([40, 3, 3, []]);
    R.repondreHeritier(c, 'oui', c.clan[1].cid); const otage = c.clan[1]; R.tourner(c, 'heritier'); expect(c.recit!.retirees).toEqual([n.clan]); expect(c.recit!.heritier).toBeUndefined();
    expect([40 - c.koku, 3 - c.kits, 3 - c.clan.length]).toEqual({ riz: [{ 0: 8, 5: 6, 10: 4 }[renom], 0, 0], soins: [0, 1, 0], otage: [0, 0, 1] }[h.condition]);
    if (h.condition === 'otage') { expect(c.village).toEqual([otage]); expect(otage.chez).toBe(n.clan); expect(C.clanPoints(c)).toBe(4); }
  }
  expect([...vues].sort()).toEqual(['otage', 'riz', 'soins']);
});
test('le trésor ou les kits manquent : on ne peut pas accepter, la raison est écrite ; jamais le taishō en otage', () => {
  const c = neuve(); c.recit!.heritier = { clan: 'Hayate', mort: false, condition: 'riz' }; c.koku = 4; expect(() => R.repondreHeritier(c, 'oui')).toThrow(); expect(recitHtml(c, 'heritier', 'Kai')).toMatch(/Il te manque 2 koku/);
  c.recit!.heritier.condition = 'otage'; R.repondreHeritier(c, 'oui', c.lord); expect(c.recit!.heritier.otage).not.toBe(c.lord); expect(R.otages(c).map(m => m.cid)).not.toContain(c.lord);
});
test('l\'otage revient à l\'hiver, avec son arme et ses étoiles', () => {
  const { c, n } = annee(3); c.clan[2].xp = 5; const m = c.clan[2]; c.recit!.heritier = { clan: 'Hayate', mort: false, condition: 'otage' }; R.repondreHeritier(c, 'oui', m.cid); R.tourner(c, 'heritier');
  expect(n.kind).toBe('chateau'); livrer(c, true); expect(c.hiver).toBeTruthy(); expect(A.hommes(c).find(x => x.cid === m.cid)).toMatchObject({ name: m.name, xp: 5, arme: m.arme });
});
test('le seigneur ennemi mort au combat : son héritier refuse, on rend son corps et ses sabres ; relevé, il cède sa charge', () => {
  let mort = 0, releve = 0, cedees = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const c = neuve(seed); c.affaires = { vues: ['corps'] }; c.step = 1; c.path = [0]; c.results[0] = 'victoire'; c.recit!.vus = ['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues'];
    const n = C.choices(c).find(x => C.isFight(x.kind)); if (!n) continue; C.enter(c, n.id);
    const roi = C.chef(C.armeeEnnemie(c, n)).type === 'roi', armes = c.ratelier?.length || 0, laisse = C.laisseSonArme(c, n, C.chef(C.armeeEnnemie(c, n))), o = livrer(c, true, [], true), h = c.recit!.heritier!;
    expect(h.mort).toBe(!!o.seigneurMort); if (!roi) expect(o.seigneurMort).toBeUndefined();
    expect((c.ratelier?.length || 0) - armes).toBe(!o.seigneurMort && laisse ? 1 : 0); if (laisse && !o.seigneurMort) cedees++; // rare depuis le 28/12/2026
    if (h.mort) { mort++; expect(R.attend(c, 'heritier')).toBe(false); expect(texte(c, 'heritier')[0]).toMatch(/est mort au combat/); expect(() => R.repondreHeritier(c, 'oui')).toThrow(); R.tourner(c, 'heritier'); expect(c.recit!.retirees).toEqual([]); } else if (roi) releve++;
  }
  expect(mort).toBeGreaterThan(8); expect(releve).toBeGreaterThan(8); expect(cedees).toBeGreaterThan(1);
});
test('les comptes : tout aux nôtres, la renommée baisse ; partager la fait monter et retire 1 de levée, pour une seule bataille', () => {
  const pret = () => { const c = neuve(); c.step = 3; c.path = [0]; c.results[0] = 'victoire'; c.recit!.vus = ['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues']; c.koku = 10; return c; };
  const a = pret(); expect(R.sceneDue(a, 'camp')).toBe('comptes'); R.repondreComptes(a, 'nous'); R.tourner(a, 'comptes'); expect([a.koku, N.renommee(a), C.nextCap(a)]).toEqual([4, 4, 7]);
  const b = pret(); R.repondreComptes(b, 'deux'); R.tourner(b, 'comptes'); expect([b.koku, N.renommee(b), C.nextCap(b)]).toEqual([4, 6, 6]); expect(R.resteALaFerme(b)).toBeNull();
  // une armée trop grande laisse un homme à la ferme : il ne combat pas, ne gagne rien, ne risque rien, et revient ensuite
  C.recruit(Object.assign(b, { koku: 9, recit: { ...b.recit!, moins: false } }), 'soldat', 'katana'); b.recit!.moins = true; const f = R.resteALaFerme(b)!; expect(f.type).toBe('soldat'); expect(f.cid).not.toBe(b.lord);
  const n = C.choices(b).find(x => C.isFight(x.kind)) || b.nodes.find(x => x.step === 3 && C.isFight(x.kind))!; b.path = [b.nodes.find(x => x.next.includes(n.id))!.id]; C.enter(b, n.id); const g = C.battle(b);
  expect(g.units.filter(u => u.owner === 0).map(u => u.cid)).not.toContain(f.cid); g.winner = 0; const o = C.outcome(b, g, []); expect(o.members.find(m => m.cid === f.cid)).toMatchObject({ xp: f.xp, wounds: [] }); expect(o.dead.map(d => d.name)).not.toContain(f.name);
  C.accept(b, o); expect(b.clan.map(m => m.cid)).toContain(f.cid); expect(b.recit!.moins).toBeUndefined(); expect(R.resteALaFerme(b)).toBeNull();
});
test('trois signatures retirées : le dernier ennemi a une levée de moins, lui seul', () => {
  const { c, n } = annee(4), levee = () => C.enemyClan(c, n).reduce((a, e) => a + S.TYPES[e.type].cost, 0); c.recit!.retirees = ['Hayate', 'Homura']; const av = [C.leveeEnnemie(c, n), levee()];
  c.recit!.retirees.push('Aonami'); expect([C.leveeEnnemie(c, n), levee()]).toEqual([av[0] - 1, av[1] - 1]);
  const autre = c.nodes.find(x => x.step === 3 && C.isFight(x.kind)); if (autre) expect(C.leveeEnnemie(c, autre)).toBe(C.enemyPoints(autre, 8));
});
test('le taishō mort : les pages attendent que son successeur soit nommé, puis viennent', () => {
  const c = neuve(); C.enter(c, 0); lire(c, 'arrivee'); livrer(c, true, [c.lord]); expect(C.sansTaisho(c)).toBe(true); expect(R.sceneDue(c, 'camp')).toBeNull(); C.nommer(c, c.clan[0].cid); expect(R.sceneDue(c, 'camp')).toBe('rentrent');
});
test('la fin de la bataille change ce que Kamon écrit : morts, retraite, papier trouvé ou cloué à la porte', () => {
  const jouer = (g: boolean, n: number) => { const c = neuve(); C.enter(c, 0); lire(c, 'arrivee'); livrer(c, g, c.clan.slice(1, 1 + n).map(m => m.cid)); return [texte(c, 'rentrent').join(' '), texte(c, 'sceaux')[0]]; };
  expect(jouer(true, 2)[0]).toMatch(/liste des veuves.*trois pages/); expect(jouer(true, 0)[0]).toMatch(/tous étaient rentrés\. Demain matin.*une page de prières/);
  expect(jouer(false, 1)[0]).toMatch(/Des hommes sont restés là-bas.*chercher les corps/); expect(jouer(false, 0)[0]).toMatch(/Tous ont pu rentrer.*une page/); expect(jouer(false, 0)[0]).not.toMatch(/corps/);
  expect([jouer(true, 0)[1], jouer(false, 0)[1]]).toEqual([expect.stringMatching(/trouvé sur l'officier/), expect.stringMatching(/cloué à ma porte/)]);
});
test('douze signataires sur l\'acte, chacun sa raison ; ni « enquête » ni nom du coupable ; l\'année suivante, plus de pages', () => {
  expect(SIGNES.map(([k]) => k).sort()).toEqual([...C.CLANS].sort()); expect(Object.keys(RAISON).sort()).toEqual(R.enRoute(neuve()).sort());
  const { c } = annee(6); c.recit!.retirees = ['Hayate']; const lue = () => chroniqueCarnet(c, { sous: 'enjeu', k: 0, acte: true, relire: null });
  // le fort n'est nommé qu'une fois que le vieil allié l'a dit
  expect(lue()).toMatch(/Il est gardé au fort d&#39;Ōmi|Il est gardé au fort d.Ōmi/); c.moments = c.moments!.filter(m => m.scene !== 'ami'); expect(lue()).toMatch(/signature retirée/i); expect(lue()).toMatch(/L(&#39;|.)un des douze le garde/); expect(lue()).not.toMatch(/Ōmi/);
  c.recit!.heritier = { clan: 'Hayate', mort: false, condition: 'riz', double: true, reponse: 'oui' }; expect(texte(c, 'heritier')[1]).toMatch(/douze koku/); /* condition doublée d'une partie d'avant le 30/12/2026 */ expect(suite(c, 'heritier')).toMatch(/rayé un nom/);
  livrer(c, true); A.partir(c); expect(c.recit).toBeUndefined();
});

// Le gardien de l'acte (accord d'Hervé, 30/12/2026) : cinq signatures retirées sur douze n'expliquaient pas que Kamon soit lavé
/** Une année menée jusqu'à la bataille contre le vieil allié. */
const devantYukishiro = (seed: number) => { const c = neuve(seed); while (c.step < 6) { C.enter(c, C.choices(c)[0].id); lire(c, 'arrivee'); if (c.current) livrer(c, true); else if (c.rest?.kind === 'sanctuaire') C.sanctuary(c, false); lire(c, 'camp'); lire(c, 'route'); } C.enter(c, C.choices(c)[0].id); return c; };
test('le vieil allié dit où est l\'acte, gagné ou perdu ; gagné, il retire sa signature sans condition ; il ne meurt pas et garde son arme', () => {
  for (let seed = 1; seed <= 12; seed++) for (const gagnee of [true, false]) {
    const c = devantYukishiro(seed), armes = c.ratelier?.length || 0, o = livrer(c, gagnee, [], true); expect([o.chef, o.prise, o.seigneurMort, c.recit!.heritier]).toEqual([undefined, undefined, undefined, undefined]); expect(c.ratelier?.length || 0).toBe(armes);
    expect(R.sceneDue(c, 'camp')).toBe('ami'); const mots = texte(c, 'ami').join(' '); expect(mots).toMatch(/L'acte est au fort d'Ōmi, chez les Kurogane/); expect(mots).toMatch(gagnee ? /servi le thé/ : /m'a écrit/);
    R.tourner(c, 'ami'); expect(c.recit!.retirees).toEqual(gagnee ? ['Yukishiro'] : []); expect(R.sceneDue(c, 'route')).toBeNull();
    expect(texte(c, 'sceaux').join(' ')).toMatch(/gardé par l'un des douze/); expect(texte(c, 'sceaux').join(' ')).not.toMatch(/Kurogane|Ōmi/); // Kamon ne le sait pas encore
  }
});
test('Ōmi pris : l\'acte est remis, puis brûlé, quel que soit le nombre de signatures ; Ōmi manqué, rien', () => {
  for (const [gagnee, chef] of [[true, false], [true, true], [false, false]]) {
    const { c, n } = annee(7), roi = C.chef(C.armeeEnnemie(c, n)).type === 'roi'; c.recit!.retirees = []; livrer(c, gagnee, [], chef); expect(c.hiver).toBeTruthy();
    if (gagnee) { expect(texte(c, 'remis').join(' ')).toMatch(chef && roi ? /mort en défendant la porte/ : /m'a ouvert la porte lui-même/); expect(texte(c, 'remis').at(-1)).toMatch(/Les douze signatures ne valent plus rien/); }
    expect(lire(c, 'fin')).toEqual(gagnee ? ['lame', 'remis', 'envoye'] : []); expect(R.sceneDue(c, 'fin')).toBeNull();
  }
});

// Les demandes de Mikawa (règle, prix et textes acceptés par Hervé, 27/12/2026)
/** Une campagne posée au camp, à une étape et une année données. */
const auCamp = (step: number, an = 1, seed = 5) => { const c = C.newCampaign({ seed, clan: CLAN }); c.annee = an; c.step = step; c.koku = 31; c.affaires = { vues: ['refugies'] }; c.path = [c.nodes[0].id]; c.results[c.path[0]] = 'victoire'; return c; };
const dues = (an: number, seed = 5) => [1, 2, 3, 4, 5, 6, 7].map(s => R.sceneDue(auCamp(s, an, seed), 'camp'));
test('Mikawa demande une fois la première année, à l\'automne, deux fois les suivantes ; jamais dans les trois provinces', () => {
  const vues = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) { const l = dues(1, seed); expect(l.filter(Boolean).length).toBe(1); vues.add(l[5]!); }
  expect([...vues].sort()).toEqual(['pont', 'recolte']);
  for (const an of [2, 3, 4]) expect(dues(an)).toEqual([null, null, null, 'recolte', null, 'pont', null]);
  const p = auCamp(6); p.genre = 'provinces'; expect(R.sceneDue(p, 'camp')).toBeNull();
  const b = auCamp(6); expect(R.sceneDue(b, 'arrivee')).toBeNull(); b.clan = b.clan.filter(m => m.type !== 'roi'); expect(R.sceneDue(b, 'camp')).toBeNull(); // pas pendant qu'il faut nommer un taishō
});
test('Mikawa : le riz coûte ce qui est écrit et fait baisser la part du shogun, le pont demande des hommes, levée −1 pour une seule bataille ; refuser ne coûte que la renommée', () => {
  const c = auCamp(4, 2), part = C.redevance(c); expect(() => R.tourner(c, 'recolte')).toThrow(); R.repondreDemande(c, 'oui');
  expect(recitHtml(c, 'recolte', 'Kai')).toMatch(/12 koku.*Tu en as 31/); expect(suite(c, 'recolte')).toMatch(/fait repartir les sacs/);
  R.tourner(c, 'recolte'); expect([part, c.koku, C.redevance(c), R.sceneDue(c, 'route')]).toEqual([8, 19, 2, null]); expect(C.nextCap(c)).toBe(C.nextCap(auCamp(4, 2))); expect(N.renommee(c)).toBe(7);
  const r = auCamp(4, 2); r.koku = 11; expect(() => R.repondreDemande(r, 'oui')).toThrow(); expect(recitHtml(r, 'recolte', 'Kai')).toMatch(/disabled.*Il te manque 1 koku/); R.repondreDemande(r, 'non'); R.tourner(r, 'recolte'); expect([r.koku, C.nextCap(r), N.renommee(r)]).toEqual([11, C.nextCap(auCamp(4, 2)), 3]);
  const p = auCamp(6, 2); p.koku = 7; const q = auCamp(6, 2); R.repondreDemande(q, 'non'); expect(suite(q, 'pont')).toBeTruthy(); R.tourner(q, 'pont'); expect([C.nextCap(q), N.renommee(q)]).toEqual([C.nextCap(p), 4]);
  const plein = C.nextCap(p); R.repondreDemande(p, 'oui'); expect(suite(p, 'pont')).toBeTruthy(); R.tourner(p, 'pont'); expect([p.koku, C.nextCap(p), N.renommee(p)]).toEqual([7, plein - 1, 6]);
  // armée au complet : un homme reste à la ferme, puis revient
  while (C.clanPoints(p) < plein) p.clan.push({ ...p.clan[2], cid: p.nextCid++, xp: 0 }); const f = R.resteALaFerme(p)!; expect(f.type).toBe('soldat');
  C.enter(p, C.choices(p).find(n => C.isFight(n.kind))!.id); expect(p.current!.absent).toBe(f.cid); livrer(p, true);
  expect(R.moinsDeLevee(p)).toBe(false); expect(p.clan.map(m => m.cid)).toContain(f.cid);
});
test('levée déjà baissée : Mikawa ne demande rien, refuser ne coûterait rien ; au printemps, les demandes reviennent', () => {
  const c = auCamp(6, 2); c.demandes = { vues: ['recolte'], moins: true }; expect(R.sceneDue(c, 'camp')).toBeNull();
  const { c: d } = annee(3); livrer(d, true); if (d.hiver?.adieu) A.repondre(d, 'non'); expect(d.demandes!.vues.length).toBe(1); A.partir(d); expect(d.demandes).toBeUndefined();
});
