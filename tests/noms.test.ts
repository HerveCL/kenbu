import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as N from '../src/engine/names';

test('liste des noms : 3 à 6 lettres, sans doublon, assez pour deux clans de 6 soldats', () => {
  N.NAMES.forEach(n => assert.ok(n.length >= 3 && n.length <= 6 && /^[A-Z][a-z]+$/.test(n), n));
  assert.strictEqual(new Set(N.NAMES.map(n => n.toLowerCase())).size, N.NAMES.length);
  assert.ok(N.NAMES.length >= 12);
});

test('réserve de portraits : 6 soldats, 3 cavaliers, 2 rois, soit le plus grand nombre possible dans un clan de 6 points', () => {
  assert.deepStrictEqual(N.PORTRAITS, { soldat: 6, cavalier: 3, roi: 2 });
  for (const t of S.TYPE_KEYS) assert.ok(N.PORTRAITS[t] >= Math.floor(6 / S.TYPES[t].cost));
});

test('nom saisi : lettres seulement, 3 à 6, majuscule au début', () => {
  assert.strictEqual(N.cleanName('  kenji '), 'Kenji');
  assert.strictEqual(N.cleanName('HÉLOÏS'), 'Héloïs');
  assert.strictEqual(N.cleanName('Al'), null);
  assert.strictEqual(N.cleanName('Takamori'), null);
  assert.strictEqual(N.cleanName('Ren 2'), null);
  assert.strictEqual(N.cleanName(''), null);
});

test('chaque partie : noms tous différents (deux clans confondus), portraits jamais en double dans un même clan et rang', () => {
  for (let seed = 1; seed < 300; seed++) {
    const g = S.newGame({ seed, terrain: true, shape: 'allonge' });
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand);
    S.autoPlace(g, 1, S.randomClan(rand), rand);
    const names = g.units.map(u => u.name!.toLowerCase());
    assert.strictEqual(new Set(names).size, names.length, 'seed ' + seed);
    g.units.forEach(u => {
      assert.ok(u.portrait! >= 0 && u.portrait! < N.PORTRAITS[u.type]);
      assert.ok(!g.units.some(o => o !== u && o.owner === u.owner && o.type === u.type && o.portrait === u.portrait), 'seed ' + seed);
    });
  }
});

test('clan de 6 soldats : les 6 portraits de soldat sont tous utilisés, une fois chacun', () => {
  const g = S.newGame({ seed: 4, shape: 'allonge' });
  S.autoPlace(g, 0, Array.from({ length: 6 }, () => ({ type: 'soldat', weapon: 'katana' }) as S.ClanEntry));
  assert.deepStrictEqual(g.units.map(u => u.portrait).sort(), [0, 1, 2, 3, 4, 5]);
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

test('déroulé de l\'arène et du combat rapide : les pions sont nommés (« ton kiba-musha Kenji », « le daimyō ennemi Ren »)', () => {
  const U = (id: number, owner: S.Player, type: S.UnitType, name: string) => ({ id, owner, type, weapon: 'katana', name, q: 0, r: 0, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }) as S.Unit;
  const st = A.create({ q: 0, r: 0, terrain: 'plaine', att: [U(1, 0, 'cavalier', 'Kenji')], def: [U(2, 1, 'roi', 'Ren')] }, { seed: 4 });
  A.autoResolve(st);
  const hits = st.log.filter(l => / frappe /.test(l));
  assert.ok(hits.length > 0);
  hits.forEach(l => assert.match(l, /^(Ton kiba-musha Kenji frappe le daimyō ennemi Ren|Le daimyō ennemi Ren frappe ton kiba-musha Kenji)/, l));
  const sim = S.simulate([U(1, 0, 'cavalier', 'Kenji')], [U(2, 1, 'roi', 'Ren')], 'plaine');
  sim.log.filter(l => / frappe /.test(l)).forEach(l => assert.match(l, /^(Ton kiba-musha Kenji frappe le daimyō ennemi Ren|Le daimyō ennemi Ren frappe ton kiba-musha Kenji)/, l));
});

test('fichiers de portraits bien nommés : <clan>-<rang>-<numéro dans la réserve>', async () => {
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(new URL('../src/assets/portraits/', import.meta.url)).filter(f => !f.startsWith('.'));
  assert.ok(files.length >= 2);
  files.forEach(f => {
    const m = /^(hishi|mitsuboshi)-(soldat|cavalier|roi)-(\d+)\.(webp|png|jpg)$/.exec(f);
    assert.ok(m, 'nom de portrait inattendu : ' + f);
    assert.ok(+m![3] >= 1 && +m![3] <= N.PORTRAITS[m![2] as S.UnitType], 'numéro hors réserve : ' + f);
  });
});

test('réserve complète : un dessin pour chaque portrait des deux clans (22 en tout)', async () => {
  const { readdirSync } = await import('node:fs');
  for (const dossier of ['portraits', 'portraits-petits']) { // buste entier (fenêtres) et cadrage serré (bandeaux)
    const files = readdirSync(new URL(`../src/assets/${dossier}/`, import.meta.url));
    for (const clan of ['hishi', 'mitsuboshi']) for (const t of S.TYPE_KEYS) for (let n = 1; n <= N.PORTRAITS[t]; n++)
      assert.ok(files.some(f => f.startsWith(`${clan}-${t}-${n}.`)), `${dossier} : portrait manquant ${clan}-${t}-${n}`);
  }
});

test('noms des troupes (choix d\'Hervé) : court en partie, long dans l\'aide et la fiche', () => {
  const S2 = S;
  assert.deepStrictEqual(S2.TYPE_KEYS.map(t => S2.TYPES[t].name), ['Daimyō', 'Kiba-musha', 'Ashigaru']);
  assert.deepStrictEqual(S2.TYPE_KEYS.map(t => S2.TYPES[t].long), ['Seigneur daimyō', 'Cavalier kiba-musha', 'Fantassin ashigaru']);
  S2.TYPE_KEYS.forEach(t => assert.ok(S2.TYPES[t].name.length <= 10, 'nom court pour les boutons et les bandeaux'));
});
