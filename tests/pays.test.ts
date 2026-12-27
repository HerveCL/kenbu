// Kenbu – un pays partout (Hervé, 23/12/2026) : un terrain domine sur le plateau et continue tout autour.
import { afterEach, test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import { PAYS_RELIEF, PROVINCES } from '../src/engine/campaign';
import { abordsDe } from '../src/ui/abords';
import { toWorld } from '../src/ui/hexmath';
import { LIEUX_BATAILLE } from '../src/ui/lieux';
import { natureBoard, vnoise } from '../src/ui/nature3d';
import { casesHors, hauteur, paysDe } from '../src/ui/pays';
import { setSaison } from '../src/ui/saisons';

afterEach(() => setSaison('ete'));
const SX = 1.2, AUTRES: S.TerrainKey[] = ['colline', 'bambou', 'riziere'];
const nombre = (t: Record<string, S.TerrainKey>, k: S.TerrainKey) => Object.values(t).filter(x => x === k).length;

test('plateau : le terrain du pays domine nettement, en miroir, hors des zones de départ, et un chemin de plaine serpente au milieu', () => {
  const chemins = new Set<string>();
  for (const pays of S.PAYS) for (let seed = 1; seed <= 150; seed++) {
    const g = S.newGame({ seed, shape: 'allonge', pays }), t = g.terrain; assert.strictEqual(g.pays, pays);
    for (const c of S.CELLS) { assert.strictEqual(t[S.key(c.q, c.r)], t[S.key(S.mirror(c.q, c.r).q, S.mirror(c.q, c.r).r)], 'miroir'); if (S.zoneOf(c.q, c.r) !== -1) assert.strictEqual(t[S.key(c.q, c.r)], 'plaine'); }
    const neutres = S.CELLS.filter(c => S.zoneOf(c.q, c.r) === -1).length, plaines = neutres - AUTRES.reduce((a, k) => a + nombre(t, k), 0);
    if (pays === 'plaine') { assert.ok(plaines >= neutres * 0.5, `plaine ${seed} : ${plaines}`); continue; }
    for (const k of AUTRES) if (k !== pays) assert.ok(nombre(t, pays) > nombre(t, k), `${pays} ${seed}`);
    assert.ok(nombre(t, pays) >= neutres * S.PAYS_PART - 1, `${pays} ${seed} : trop peu de ce terrain`); assert.ok(plaines >= 4, `${pays} ${seed} : ${plaines} cases de plaine`);
    // un seul chemin de plaine, large d'une case, qui serpente (Hervé, 23/12/2026 : une « autoroute de plaine » séparait toujours les biomes)
    const chemin = S.CELLS.filter(c => S.zoneOf(c.q, c.r) === -1 && t[S.key(c.q, c.r)] === 'plaine'), nom = `${pays} ${seed}`; assert.ok(chemin.length <= 8, `${nom} : ${chemin.length} cases de plaine`);
    const degres = chemin.map(c => chemin.filter(o => S.dist(o, c) === 1).length); assert.ok(degres.every(d => d <= 2) && degres.filter(d => d === 1).length === 2, nom + ' : chemin coupé, élargi ou à plusieurs branches');
    assert.ok(new Set(chemin.map(c => c.r)).size >= 3, nom + ' : chemin tout droit'); chemins.add(chemin.map(c => S.key(c.q, c.r)).join(' '));
  }
  assert.ok(chemins.size > 8, 'toujours le même chemin');
});
test('partie simple : pays fixe pour une partie, tous tirés ; sans terrains, plaine partout ; campagne : celui de la province', () => {
  const vus = new Set<string>(); for (let s = 1; s < 60; s++) { vus.add(S.paysPartie(s)); assert.deepStrictEqual(S.newGame({ seed: s, shape: 'allonge' }), S.newGame({ seed: s, shape: 'allonge' })); } assert.strictEqual(vus.size, 4);
  const nu = S.newGame({ seed: 3, terrain: false, shape: 'allonge' }); assert.ok(Object.values(nu.terrain).every(t => t === 'plaine')); assert.strictEqual(nu.pays, 'plaine');
  assert.strictEqual(new Set(PROVINCES.map(p => PAYS_RELIEF[p.relief])).size, 4);
});
test('ancienne sauvegarde sans pays : le terrain le plus présent', () => {
  assert.strictEqual(paysDe({ a: 'plaine', b: 'plaine', c: 'riziere', d: 'riziere', e: 'colline' }), 'riziere'); assert.strictEqual(paysDe({ a: 'plaine' }), 'plaine'); assert.strictEqual(paysDe({ a: 'riziere' }, 'colline'), 'colline');
});
test('dehors : le pays entoure le champ, jamais sur les cases, le chemin, le torrent ou un bâtiment ; soleil dégagé sur la zone de départ', () => {
  const grande: S.Hex[] = []; for (let r = -4; r <= 4; r++) for (let q = -5; q <= 5; q++) if (Math.abs(q + r) <= 5) grande.push({ q, r }); // 79 cases, pour plus tard
  S.setSize(5, 'allonge');
  for (const grille of [S.CELLS.slice(), grande]) for (const pays of S.PAYS) for (const lieu of LIEUX_BATAILLE) {
    const terrain = grille.length === 44 ? S.newGame({ seed: 7, shape: 'allonge', pays }).terrain : {};
    const cells = grille.map(c => ({ ...c, x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z, t: terrain[S.key(c.q, c.r)] || 'plaine' as S.TerrainKey })), xs = cells.map(c => c.x), zs = cells.map(c => c.z);
    const cadre = { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2, demi: (Math.max(...xs) - Math.min(...xs)) / 2, fond: Math.min(...zs), devant: Math.max(...zs) }, a = abordsDe(lieu, cadre, vnoise);
    const h = casesHors(cells, SX, pays, cadre, a, vnoise), nom = `${pays} ${lieu} ${grille.length}`; assert.deepStrictEqual(h, casesHors(cells, SX, pays, cadre, a, vnoise));
    for (const c of h) { assert.ok(!grille.some(o => o.q === c.q && o.r === c.r), nom); assert.ok(a.libre(c.x, c.z, 1.2), nom + ' : sur le chemin'); assert.notStrictEqual(c.t, 'plaine'); }
    if (pays === 'plaine') { assert.ok(h.length < 25, nom); continue; }
    const p = h.filter(c => c.t === pays); assert.ok(p.length >= 12 && p.length > h.length / 2 && h.length < grille.length * 2.6, `${nom} : ${p.length} sur ${h.length}`);
    for (const cote of [(c: { x: number }) => c.x < cadre.cx - cadre.demi, (c: { x: number }) => c.x > cadre.cx + cadre.demi]) assert.ok(p.some(cote), nom + ' : un côté sans pays');
    if (pays === 'bambou' && grille.length > 44) for (const c of p) if (c.x < cadre.cx && c.z > cadre.fond - 1) assert.ok(Math.min(...grille.map(o => S.dist(o, c))) > 1, nom + ' : bois collé à gauche');
  }
});
test('montagnes du dehors plus hautes en s’éloignant, jamais sur le plateau ni devant', () => {
  const b = { cx: 0, cz: 0, demi: 7, fond: -5, devant: 5 }; assert.strictEqual(hauteur(0, 0, b), 1); assert.strictEqual(hauteur(7, -5, b), 1); assert.strictEqual(hauteur(0, 8, b), 1); assert.ok(hauteur(0, -10, b) > 2); assert.ok(hauteur(12, 0, b) > 1.5);
});
test('paysage : cases du plateau à la même hauteur avec ou sans le dehors, rien de plus sur elles, objets au sol, étangs du dehors remplis', () => {
  for (const [i, pays] of S.PAYS.entries()) { setSaison((['printemps', 'ete', 'automne', 'hiver'] as const)[i]);
    const g = S.newGame({ seed: 7, shape: 'allonge', pays }), base = { cells: S.CELLS.slice(), terrain: g.terrain, pays, zone: S.zoneOf, sx: SX, objets: true }, avec = natureBoard({ ...base, lieu: 'torrent' }), sans = natureBoard(base);
    const l = S.CELLS.map(c => ({ x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z })), sur = (p: { x: number; z: number }) => l.some(c => Math.hypot(p.x - c.x, p.z - c.z) < 1.2);
    for (const c of l) assert.ok(Math.abs(avec.height(c.x, c.z) - sans.height(c.x, c.z)) < 1e-9, pays);
    const na = avec.poses.filter(sur).length, ns = sans.poses.filter(sur).length; assert.ok(pays === 'riziere' ? na <= ns && na > ns * 0.9 : na === ns, `${pays} : ${na} au lieu de ${ns}`); // un étang qui continue dehors a moins de rive, donc moins d'iris et de roseaux
    for (const p of avec.poses) assert.ok([p.x, p.y, p.z, p.h].every(Number.isFinite), pays + ' ' + p.k);
    if (pays === 'riziere') assert.ok(avec.poses.filter(p => p.k === 'roseaux' && !sur(p)).length > 15, 'pas de roseaux au-dehors');
    if (pays === 'bambou') assert.ok(avec.poses.filter(p => (p.k === 'cedre-loin' || p.k === 'cedre-jeune') && !sur(p)).length > 60);
    if (pays === 'colline') assert.ok(avec.poses.filter(p => ['rochers', 'dresse', 'falaise', 'dalle'].includes(p.k) && !sur(p)).length > 20);
  }
}, 60000);

test('pays de plaine : jamais un champ tout en plaine, quel que soit le tirage', () => {
  for (let seed = 1; seed <= 5000; seed++) assert.ok(new Set(Object.values(S.newGame({ seed, pays: 'plaine' }).terrain)).size > 1, 'tirage ' + seed);
});
