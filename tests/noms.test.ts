import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as N from '../src/engine/names';
import * as P from '../src/engine/personnages';
import { caseDe, portraitFichier, portraitHtml } from '../src/ui/portraits';

test('liste des noms : 3 à 6 lettres, sans doublon, assez pour deux clans de 6 soldats', () => {
  N.NAMES.forEach(n => assert.ok(n.length >= 3 && n.length <= 6 && /^[A-Z][a-z]+$/.test(n), n));
  assert.strictEqual(new Set(N.NAMES.map(n => n.toLowerCase())).size, N.NAMES.length);
  assert.ok(N.NAMES.length >= 12);
});

const ATTENDU: Record<S.UnitType, number> = { roi: 3, cavalier: 9, hatamoto: 6, soldat: 19, monomi: 6 };
test('réserve de visages : 19 fantassins, 9 cavaliers, 6 éclaireurs, 6 gardes du corps, 4 seigneurs par clan (3 pour Hishi : Kamon ne combat pas), bien plus que dans un clan de 6 points', () => {
  assert.deepStrictEqual(([0, 1] as const).map(o => S.TYPE_KEYS.map(t => P.nbVisages(o, t))), [S.TYPE_KEYS.map(t => ATTENDU[t]), S.TYPE_KEYS.map(t => (t === 'roi' ? 4 : ATTENDU[t]))]);
  for (const o of [0, 1] as const) for (const t of S.TYPE_KEYS) assert.ok(P.nbVisages(o, t) >= Math.floor(6 / S.TYPES[t].cost));
});

const TOUS = [0, 1].flatMap(o => S.TYPE_KEYS.flatMap(t => [...P.reserve(o as S.Player, t), ...(!o && t === 'roi' ? [P.KAMON] : [])].map(n => ({ o: o as S.Player, t, n }))));
test('personnages : chacun a un nom à lui (3 à 6 lettres) et une courte vie, sans son nom (le joueur peut le changer)', () => {
  const hommes = new Map(TOUS.map(x => [P.cleVisage(x.o, x.t, x.n), P.personnage(x.o, x.t, x.n)]));
  assert.strictEqual(hommes.size, 19 + 9 + 6 + 6 + 4 + 4);
  assert.strictEqual(new Set([...hommes.values()].map(p => p.nom)).size, hommes.size, 'deux personnages ont le même nom');
  // vies réécrites, puis corrigées par Hervé (25/12/2026), un peu plus longues ; e2e/galerie.mjs et fenetres.mjs vérifient qu'elles tiennent à l'écran
  hommes.forEach(p => { assert.strictEqual(N.cleanName(p.nom), p.nom); assert.ok(p.histoire.length >= 150 && p.histoire.length <= 330, p.nom + ' : ' + p.histoire.length); assert.ok(!p.histoire.includes(p.nom), p.nom); });
});

test('seigneurs de Kurogane et de Yukishiro : une vie chacun, aux mêmes règles, et un nom que personne d\'autre ne porte', () => {
  const autres = new Set(TOUS.map(x => P.personnage(x.o, x.t, x.n).nom));
  for (const clan of ['Kurogane', 'Yukishiro']) {
    const r = P.reserve(1, 'roi', clan); assert.strictEqual(r.length, 3);
    for (const n of r) { const p = P.personnage(1, 'roi', n); assert.ok(p.histoire.length >= 150 && p.histoire.length <= 330, p.nom + ' : ' + p.histoire.length); assert.ok(!p.histoire.includes(p.nom), p.nom); assert.ok(!autres.has(p.nom), p.nom); autres.add(p.nom); }
  }
});

test('prénoms d\'époque (Hervé, 26/12/2026) : aucun nom moderne, aucun nom en « -ie » sauf Naoie', () => {
  const modernes = 'Ren Kai Ryo Jin Kenta Isao Shin Daigo Kazuo Tetsu Masao Hideo Raiden Riku Tokuma Seiji Torao Mamoru Satoru Kohei Hisao Osamu Tadao Naoto Iwao Tsuneo Fuyuki Hajime Yuto Sota Hayato'.split(' ');
  const noms = [...N.NAMES, ...TOUS.map(x => P.personnage(x.o, x.t, x.n).nom), ...P.CLANS_ADVERSES.flatMap(c => P.reserve(1, 'roi', c).map(n => P.personnage(1, 'roi', n).nom))];
  noms.forEach(n => { assert.ok(!modernes.includes(n), n); assert.ok(n === 'Naoie' || !n.endsWith('ie'), n); });
});

test('la galerie : le nom suit le visage, sauf si le joueur l\'a changé ; un visage pris est refusé ; un nom vidé redevient celui du personnage', () => {
  const r = S.rng(5), clan = N.fillIdentities([{ type: 'soldat' }, { type: 'soldat' }] as N.Identity[], r), [a, b] = clan;
  const nom = (n: number) => P.personnage(0, 'soldat', n).nom, libre = [7, 8, 9].find(n => n !== a.portrait && n !== b.portrait)!;
  N.changerVisage(a, libre, [b], r); assert.deepStrictEqual([a.portrait, a.name], [libre, nom(libre)]);
  assert.throws(() => N.changerVisage(a, b.portrait!, [b], r)); assert.throws(() => N.changerVisage(a, 19, [b], r));
  assert.strictEqual(N.renommer(a, 'hervé', [b]), ''); N.changerVisage(a, 12, [b].filter(x => x.portrait !== 12), r); assert.strictEqual(a.name, 'Hervé');
  assert.match(N.renommer(a, 'Al', [b]), /3 à 6 lettres/); assert.match(N.renommer(a, b.name!, [b]), /déjà pris/); assert.strictEqual(a.name, 'Hervé');
  assert.strictEqual(N.renommer(a, ' ', [b]), ''); assert.strictEqual(a.name, nom(12));
  // le nom d'un personnage pris par un pion renommé : il en reçoit un autre
  N.renommer(b, nom(3), [a]); N.changerVisage(a, 3, [], r); assert.strictEqual(a.name, nom(3));
  a.portrait = undefined; a.name = undefined; N.fillIdentities([a, b], r); assert.notStrictEqual(a.name, b.name);
});

test('nom saisi : lettres seulement, 3 à 6, majuscule au début', () => {
  assert.strictEqual(N.cleanName('  kenji '), 'Kenji');
  assert.strictEqual(N.cleanName('HÉLOÏS'), 'Héloïs');
  assert.strictEqual(N.cleanName('Al'), null);
  assert.strictEqual(N.cleanName('Takamori'), null);
  assert.strictEqual(N.cleanName('Ren 2'), null);
  assert.strictEqual(N.cleanName(''), null);
});

test('chaque partie : noms tous différents et aucun visage en double, les deux clans confondus', () => {
  for (let seed = 1; seed < 300; seed++) {
    const g = S.newGame({ seed, terrain: true, shape: 'allonge' });
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand);
    S.autoPlace(g, 1, S.randomClan(rand), rand);
    const names = g.units.map(u => u.name!.toLowerCase());
    assert.strictEqual(new Set(names).size, names.length, 'seed ' + seed);
    g.units.forEach(u => { assert.ok(P.reserve(u.owner, u.type).includes(u.portrait!)); assert.strictEqual(u.name, P.personnage(u.owner, u.type, u.portrait!).nom); });
    assert.strictEqual(N.visages(g.units).size, g.units.length, 'seed ' + seed);
  }
});

test('clan de 6 soldats : 6 visages différents', () => {
  const g = S.newGame({ seed: 4, shape: 'allonge' });
  S.autoPlace(g, 0, Array.from({ length: 6 }, () => ({ type: 'soldat', weapon: 'katana' }) as S.ClanEntry));
  assert.strictEqual(new Set(g.units.map(u => u.portrait)).size, 6);
});

test('le nom et le portrait choisis à la composition du clan sont gardés au placement', () => {
  const g = S.newGame({ seed: 2, shape: 'allonge' });
  const clan = N.fillIdentities([{ owner: 0, type: 'roi', weapon: 'katana' }, { owner: 0, type: 'cavalier', weapon: 'yumi' }, { owner: 0, type: 'soldat', weapon: 'kanabo' }] as (S.ClanEntry & { owner: S.Player })[], S.rng(3));
  clan[0].name = 'Hervé';
  S.autoPlace(g, 0, clan);
  const roi = g.units.find(u => u.type === 'roi')!;
  assert.strictEqual(roi.name, 'Hervé');
  clan.forEach(c => assert.ok(g.units.some(u => u.type === c.type && u.name === c.name && u.portrait === c.portrait)));
});

test('renommer : refusé si trop court, trop long ou déjà pris', () => {
  const g = S.newGame({ seed: 6, shape: 'allonge' });
  S.autoPlace(g, 0, [{ type: 'roi', weapon: 'katana', name: 'Ren' }, { type: 'roi', weapon: 'katana', name: 'Kai' }]);
  const [a, b] = g.units;
  assert.strictEqual(S.renameUnit(g, a.id, 'yuki'), 'Yuki');
  assert.strictEqual(S.renameUnit(g, a.id, 'Al'), null);
  assert.strictEqual(S.renameUnit(g, a.id, 'Kai'), null);
  assert.strictEqual(S.renameUnit(g, b.id, 'kai'), 'Kai');
  assert.strictEqual(a.name, 'Yuki');
});

test('ancienne sauvegarde sans noms : chaque pion en reçoit un, rien d\'autre ne change', () => {
  const g = S.newGame({ seed: 8, shape: 'allonge' });
  const rand = S.rng(8);
  S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand);
  const old = JSON.parse(JSON.stringify(g)) as S.Game;
  old.units.forEach(u => { delete u.name; delete u.portrait; });
  const before = JSON.stringify(old.units.map(u => [u.id, u.q, u.r, u.type, u.weapon]));
  S.ensureIdentities(old);
  assert.ok(old.units.every(u => u.name && u.portrait !== undefined));
  assert.strictEqual(JSON.stringify(old.units.map(u => [u.id, u.q, u.r, u.type, u.weapon])), before);
});

test('déroulé de l\'arène et du combat rapide : les pions sont nommés (« ton kiba-musha Kenji », « le taishō ennemi Ren »)', () => {
  const U = (id: number, owner: S.Player, type: S.UnitType, name: string) => ({ id, owner, type, weapon: 'katana', name, q: 0, r: 0, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }) as S.Unit;
  const st = A.create({ q: 0, r: 0, terrain: 'plaine', att: [U(1, 0, 'cavalier', 'Kenji')], def: [U(2, 1, 'roi', 'Ren')] }, { seed: 4 });
  A.autoResolve(st);
  const hits = st.log.filter(l => / frappe /.test(l));
  assert.ok(hits.length > 0);
  hits.forEach(l => assert.match(l, /^(Ton kiba-musha Kenji frappe le taishō ennemi Ren|Le taishō ennemi Ren frappe ton kiba-musha Kenji)/, l));
  const sim = S.simulate([U(1, 0, 'cavalier', 'Kenji')], [U(2, 1, 'roi', 'Ren')], 'plaine');
  sim.log.filter(l => / frappe /.test(l)).forEach(l => assert.match(l, /^(Ton kiba-musha Kenji frappe le taishō ennemi Ren|Le taishō ennemi Ren frappe ton kiba-musha Kenji)/, l));
});

test('fichiers de portraits bien nommés : <clan>-<rang>-<numéro dans la réserve>', async () => {
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(new URL('../src/assets/portraits/', import.meta.url)).filter(f => !f.startsWith('.'));
  assert.ok(files.length >= 2);
  files.forEach(f => {
    const m = /^(hishi|mitsuboshi|kurogane|yukishiro|(?:shiranami|akagiri|homura)(?=-roi))-(soldat|cavalier|monomi|hatamoto|roi)-(\d+)\.(webp|png|jpg)$/.exec(f);
    assert.ok(m, 'nom de portrait inattendu : ' + f);
    assert.ok(+m![3] >= 1 && +m![3] <= (m![1] === 'hishi' && m![2] === 'roi' ? 4 /* Kamon garde son portrait, page « Les clans » */ : P.nbVisages(m![1] === 'hishi' ? 0 : 1, m![2] as S.UnitType, m![1][0].toUpperCase() + m![1].slice(1))), 'numéro hors réserve : ' + f);
  });
});

test('réserve complète : un dessin pour chaque portrait des deux clans (grand buste, et case de la planche des petits)', async () => {
  const { readdirSync } = await import('node:fs');
  { // buste entier (fenêtres) et cadrage serré (bandeaux)
    const files = readdirSync(new URL('../src/assets/portraits/', import.meta.url));
    for (const [o, clan] of ['hishi', 'mitsuboshi'].entries()) for (const t of S.TYPE_KEYS) for (const n of P.reserve(o as S.Player, t)) {
      const d = P.dessin(t, n), nom = `${clan}-${d.type}-${d.n + 1}`; assert.strictEqual(d.type, t); // plus aucun visage emprunté
      assert.ok(files.some(f => f.startsWith(nom + '.')), `portrait manquant ${nom}`); assert.ok(caseDe(nom), `case manquante ${nom}`);
    }
  }
});

test('éclaireurs et gardes du corps (Hervé, 26/12/2026) : leurs propres visages d\'abord, un visage emprunté seulement quand les six sont pris ou morts', () => {
  for (const [t, preteur] of [['monomi', 'soldat'], ['hatamoto', 'cavalier']] as const) {
    const six = P.reserve(0, t), cles = new Set(six.map(n => P.cleVisage(0, t, n))); assert.strictEqual(cles.size, 6);
    six.forEach(n => { assert.ok(n >= P.PROPRE && P.portraitValide(1, t, n)); assert.strictEqual(P.cleVisage(0, t, n), P.cleVisage(1, t, n)); }); assert.ok(!P.portraitValide(0, t, P.PROPRE + 6));
    for (let k = 1; k < 30; k++) { assert.ok(six.includes(N.pickPortrait(0, t, new Set(), S.rng(k)))); assert.strictEqual(N.pickPortrait(0, t, new Set([...cles].slice(0, 5)), S.rng(k)), six[5]); }
    const mort = new Set(cles), pris = new Set([P.cleVisage(0, preteur, 3)]);
    for (let k = 1; k < 60; k++) { const n = N.pickPortrait(0, t, pris, S.rng(k), mort); assert.ok(P.secours(t).includes(n) && n !== 3 && P.portraitValide(0, t, n)); assert.strictEqual(P.cleVisage(0, t, n), P.cleVisage(0, preteur, n)); }
  }
});
test('un éclaireur ou un garde du corps nommé taishō garde son visage, sa vie et son dessin, le sien comme un visage emprunté (parties d\'avant)', () => {
  for (const t of ['soldat', 'cavalier', 'monomi', 'hatamoto'] as const) for (const n of [...P.reserve(0, t), ...P.secours(t)]) {
    const p = P.portraitPromu(t, n); assert.ok(P.portraitValide(0, 'roi', p)); assert.strictEqual(P.cleVisage(0, 'roi', p), P.cleVisage(0, t, n)); assert.strictEqual(P.personnage(0, 'roi', p), P.personnage(0, t, n)); assert.strictEqual(P.portraitPromu('roi', p), p);
  }
  for (const n of [4, 99, 109, 219, 306, 350, 406, 500, 999]) assert.ok(!P.portraitValide(0, 'roi', n), String(n));
  // anciennes parties : le numéro d'un visage emprunté désigne toujours le même homme
  assert.strictEqual(P.personnage(0, 'monomi', 2), P.personnage(0, 'soldat', 2)); assert.strictEqual(P.personnage(0, 'hatamoto', 4), P.personnage(0, 'cavalier', 4)); assert.strictEqual(P.personnage(0, 'roi', 202).nom, 'Genta'); assert.strictEqual(P.personnage(0, 'roi', 104).nom, 'Seibei');
});
test('petits portraits : chacun montre sa propre case de la planche de son clan', () => {
  const vus = new Set<string>();
  for (const t of S.TYPE_KEYS) for (const n of P.reserve(0, t)) { const h = portraitHtml({ owner: 0, type: t, portrait: n }), f = /url\(([^)]+)\) ([^/]+)\//.exec(h.split('style="background:')[1])!; assert.match(f[1], /hishi/); vus.add(f[2]); assert.match(portraitHtml({ owner: 0, type: t, portrait: n }, 120, false, true), new RegExp(`hishi-${t}-`)); }
  assert.strictEqual(vus.size, 3 + 9 + 6 + 19 + 6);
});

test('Kurogane et Yukishiro : trois seigneurs à eux, jamais ceux d\'un autre clan, et les deux portraits de chaque homme (le grand : la fenêtre d\'arrivée)', async () => {
  const { readdirSync } = await import('node:fs'), files = readdirSync(new URL('../src/assets/portraits/', import.meta.url));
  for (const clan of ['Kurogane', 'Yukishiro']) {
    assert.strictEqual(P.nbVisages(1, 'roi', clan), 3);
    P.reserve(1, 'roi', clan).forEach(n => { assert.ok(P.portraitValide(1, 'roi', n) && !P.reserve(1, 'roi').includes(n)); assert.strictEqual(N.cleanName(P.personnage(1, 'roi', n).nom), P.personnage(1, 'roi', n).nom); });
    for (const t of S.TYPE_KEYS) for (let n = 1; n <= P.nbVisages(1, t, clan); n++) { const nom = `${clan.toLowerCase()}-${t}-${n}`; assert.ok(files.includes(nom + '.webp') && caseDe(nom), nom); }
    for (let seed = 1; seed < 60; seed++) { const [u] = N.fillIdentities([{ owner: 1, type: 'roi' }] as N.Identity[], S.rng(seed), undefined, clan); assert.ok(P.reserve(1, 'roi', clan).includes(u.portrait!)); }
  }
  assert.strictEqual(P.nbVisages(1, 'roi', 'Hayate'), 4); assert.strictEqual(P.nbVisages(0, 'roi', 'Kurogane'), 3);
  const tous = [0, 1].flatMap(o => [undefined, 'Kurogane', 'Yukishiro'].flatMap(c => P.reserve(o as S.Player, 'roi', c).map(n => P.personnage(o as S.Player, 'roi', n).nom)));
  assert.strictEqual(new Set(tous).size, 13);
});

test('Shiranami, Akagiri et Homura (Hervé, 26/12/2026) : un seigneur chacun, avec ses deux portraits ; déjà battu, ou à deux dans la même armée, un kiba-musha promu prend la place', async () => {
  const { existsSync } = await import('node:fs'), vus = new Set(TOUS.map(x => P.personnage(x.o, x.t, x.n).nom));
  for (const c of ['Kurogane', 'Yukishiro']) P.reserve(1, 'roi', c).forEach(n => vus.add(P.personnage(1, 'roi', n).nom));
  for (const [clan, nom] of [['Shiranami', 'Tatewaki'], ['Akagiri', 'Kageyu'], ['Homura', 'Daizen']]) {
    const r = P.reserve(1, 'roi', clan), p = P.personnage(1, 'roi', r[0]), f = `${clan.toLowerCase()}-roi-1`; assert.strictEqual(r.length, 1); assert.strictEqual(p.nom, nom); assert.ok(!vus.has(nom)); vus.add(nom);
    assert.ok(p.histoire.length >= 150 && p.histoire.length <= 330 && !p.histoire.includes(nom), nom + ' : ' + p.histoire.length);
    // nom fixe, jamais tapé par le joueur : 8 lettres au plus, ce que tiennent les bandeaux (e2e/bandeaux.mjs)
    assert.match(nom, /^[A-Z][a-z]{2,7}$/); assert.strictEqual(portraitFichier(1, 'roi', r[0]), f); assert.ok(caseDe(f) && existsSync(new URL(`../src/assets/portraits/${f}.webp`, import.meta.url)), f);
    for (let k = 1; k < 40; k++) {
      const [a, b] = N.fillIdentities([{ owner: 1, type: 'roi' }, { owner: 1, type: 'roi' }] as N.Identity[], S.rng(k), undefined, clan); assert.strictEqual(a.name, nom); assert.ok(b.portrait! >= P.PROMU && b.name !== nom);
      const [d] = N.fillIdentities([{ owner: 1, type: 'roi' }] as N.Identity[], S.rng(k), new Set([P.cleVisage(1, 'roi', r[0])]), clan); assert.ok(d.portrait! >= P.PROMU);
    }
  }
});

test('noms des troupes (choix d\'Hervé) : court en partie, long dans l\'aide et la fiche', () => {
  const S2 = S;
  assert.deepStrictEqual(S2.TYPE_KEYS.map(t => S2.TYPES[t].name), ['Taishō', 'Kiba-musha', 'Ashigaru', 'Monomi', 'Hatamoto']);
  assert.deepStrictEqual(S2.TYPE_KEYS.map(t => S2.TYPES[t].long), ['Général taishō', 'Cavalier kiba-musha', 'Fantassin ashigaru', 'Éclaireur monomi', 'Garde du corps hatamoto']);
  S2.TYPE_KEYS.forEach(t => assert.ok(S2.TYPES[t].name.length <= 10, 'nom court pour les boutons et les bandeaux'));
});
