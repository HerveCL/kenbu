// Forêt mêlée à la place de la bambouseraie (choix A d'Hervé, 23/12/2026) : arène, obstacles variés, plateau, noms.
import { test } from 'vitest';
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as S from '../src/engine/board';
import { COL, foret, natureBoard, obstacleForet, OBSTACLES_FORET } from '../src/ui/nature3d';
import type { Pose } from '../src/ui/objets3d';
import { forme, modele, PINS_REFAITS } from '../src/ui/decorfin';
import { TERRES } from '../src/ui/saisons';
import { AR_CASE, toWorld, voileCase } from '../src/ui/hexmath';

const taille = (k: string) => JSON.parse(readFileSync(modele(k) ? `src/assets/decor/${modele(k)}.json` : `src/assets/objets/${k}.json`, 'utf8')).size as number[];
const haut = (p: Pose) => ['pin2', 'pin3', 'arbre', 'bambou-loin'].includes(p.k);

test('forêt autour de l\'arène : plusieurs sortes d\'arbres et quelques bambous, jamais sur les cases ni devant, les mêmes quand on reprend le combat', () => {
  for (let v = 0; v < 200; v++) {
    const l = foret(4.6, 3, v); assert.deepStrictEqual(l, foret(4.6, 3, v));
    const n = (k: string) => l.filter(p => p.k === k).length;
    assert.ok(n('pin2') + n('pin3') + n('arbre') >= 14, `${v} : trop peu d'arbres`); for (const k of ['pin2', 'pin3', 'arbre', 'bambou-loin']) assert.ok(n(k) >= 1, `${v} : pas de ${k}`);
    assert.ok(n('bambou-loin') <= 12, 'les bambous ne dominent plus');
    for (const p of l) { assert.ok(Math.abs(p.x) > 4.6 || Math.abs(p.z) > 3, `${p.k} sur les cases`); if (haut(p)) assert.ok(p.z <= 2.4, `${p.k} devant les cases`); else assert.ok(p.h < 0.5, 'devant : plantes basses'); }
  }
});

test('obstacles de la forêt : deux souches, deux troncs couchés, rochers, bambous ; tous différents de leur voisin, à la taille de la case', () => {
  assert.strictEqual(new Set(OBSTACLES_FORET).size, 6);
  for (const k of ['souche', 'souche2', 'tronc', 'troncmousse', 'rochers', 'bambou']) assert.ok((OBSTACLES_FORET as readonly string[]).includes(k), k);
  for (let i = 0; i < 60; i++) {
    const t = (k: number) => ((i * 37 + k * 61) % 100) / 100, l = obstacleForet(i, 2, 1, t), gros = l.filter(p => p.k !== 'fougere');
    assert.strictEqual(gros[0].k, OBSTACLES_FORET[i % 6]); assert.notStrictEqual(gros[0].k, obstacleForet(i + 1, 2, 1, t)[0].k);
    for (const p of l) { assert.ok(existsSync(modele(p.k) ? `src/assets/decor/${modele(p.k)}.json` : `src/assets/objets/${p.k}.json`)); assert.ok(Math.hypot(p.x - 2, p.z - 1) < 0.5, 'dans sa case'); }
    if (gros.length === 1) { const s = taille(gros[0].k), large = Math.max(s[0], s[2]) * gros[0].h; assert.ok(large > 0.65 && large < AR_CASE * 1.15, `${gros[0].k} : ${large.toFixed(2)} de large`); }
    // les trois touffes de bambous étaient perdues depuis l'arène en hexagones : leur ligne était passée dans un commentaire
    else assert.ok(gros.length === 3 && gros.every(p => p.k === 'bambou'), 'trois touffes de bambous');
  }
});

test('forêt du plateau : quatre arbres au moins, de tailles différentes (Hervé, 23/12/2026), et bambous bas au fond de la case, qui s\'effacent devant un pion ; rien de haut devant lui', () => {
  S.setSize(5, 'allonge'); const terrain = S.makeTerrain(42, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx: 1.2, objets: true });
  const cases = S.CELLS.filter(c => terrain[S.key(c.q, c.r)] === 'bambou'); assert.ok(cases.length);
  for (const c of cases) { const l = n.poses.filter(p => p.front === S.key(c.q, c.r)), z = toWorld(c.q, c.r).z;
    assert.deepStrictEqual(l.map(p => p.k).sort(), ['bambou', 'bambou', 'cedre-jeune', 'pin2', 'pin3', 'pin3']);
    assert.ok(l.every(p => p.z < z - (p.k === 'bambou' || p.h < 1.15 ? 0.1 : 0.3)), 'grand arbre pas au fond de la case, petit arbre ou bambou devant');
    const h = l.filter(p => p.k !== 'bambou').map(p => p.h).sort((a, b) => a - b); assert.ok(h[3] > h[0] * 1.5, 'arbres tous de la même taille'); }
  // sous la neige, les fougères disparaissent : les pousses de cèdre restent, trois par case
  assert.strictEqual(n.poses.filter(p => p.k === 'cedre-loin' && !p.front && p.h < 0.45 && Math.min(...cases.map(c => Math.hypot(p.x - toWorld(c.q, c.r).x * 1.2, p.z - toWorld(c.q, c.r).z))) < 1).length, cases.length * 3);
  const bois = (k: string) => n.poses.filter(p => p.k === k).length; assert.ok(cases.length < 4 || bois('tronc') + bois('troncmousse') < cases.length * 1.5, 'bois mort sur toutes les cases : il doit rester discret');
  assert.ok(!n.poses.some(p => p.k === 'arbre'), 'un arbre large cache le pion de la case derrière');
});

test('nom du terrain : « Forêt » partout, plus de bambouseraie dans les textes du jeu (règles inchangées)', () => {
  assert.strictEqual(S.TERRAINS.bambou.name, 'Forêt'); assert.strictEqual(S.TERRAINS.bambou.cost, 2);
  for (const f of ['src/main.ts', 'src/ui/campagne.ts', 'src/ui/terrainText.ts', 'src/engine/board.ts']) assert.ok(!/bambouseraie|Bambous/i.test(readFileSync(f, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), f);
});

test('forêt sans cerisier, sans saule et sans arbre en fleurs, même au printemps (Hervé, 23/12/2026)', () => {
  for (let v = 0; v < 200; v++) for (const p of foret(4.6, 3, v)) {
    assert.ok(!['cerisier', 'saule'].includes(p.k), p.k); if (p.k === 'arbre') assert.ok(p.vert, 'arbre en fleurs dans la forêt'); }
});

test('case de forêt : plus verte que la vase et la rive du marais, en toute saison (Hervé, 23/12/2026 : on les confondait)', () => {
  const vert = (h: number) => { const [r, g, b] = [h >> 16, h >> 8 & 255, h & 255]; return (g - r) + (g - b) * 0.2; };
  const cas = Object.entries(TERRES).map(([s, t]) => [s, t!.sousBois, t!.vase, t!.rive] as const); cas.push(['ete', COL.bambooFloor.getHex(), COL.mud.getHex(), COL.shore.getHex()]);
  for (const [s, bois, vase, rive] of cas) if (s === 'hiver') { const l = (h: number) => (h >> 8) & 255; assert.ok(l(bois) - l(vase) > 40, 'neige claire, vase sombre'); }
    else for (const x of [vase, rive]) assert.ok(vert(bois) - vert(x) > 10, `${s} : sous-bois #${bois.toString(16)}, marais #${x.toString(16)}`);
});

test('voile des cases où aller : suit le relief, rien du sol ne le perce (Hervé, 23/12/2026 : plaques brunes sur la forêt)', () => {
  const h = (x: number, z: number) => Math.sin(x * 3) * 0.05 + Math.cos(z * 4) * 0.05, { pos, idx } = voileCase(2, 1, 1.2, 0, 0.9, (x, z) => h(x, z) + 0.02);
  for (let i = 0; i < idx.length; i += 3) { const p = [0, 1, 2].map(k => idx[i + k] * 3), m = (o: number) => p.reduce((s, q) => s + pos[q + o], 0) / 3; // milieu de chaque triangle
    assert.ok(m(1) > h(m(0), m(2)), 'le sol perce le voile'); assert.ok(Math.abs(m(0) - 2) <= 0.9 * 1.2 && Math.abs(m(2) - 1) <= 0.9); }
  const nz = (i: number) => { const [a, b, c] = [0, 1, 2].map(k => idx[i + k] * 3); return (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]); };
  for (let i = 0; i < idx.length; i += 3) assert.ok(nz(i) >= -1e-9, 'triangle tourné vers le bas : invisible');
});

test('pins refaits : bois, cœur et bouquets d\'aiguilles, assez fournis et sans excès de facettes', () => {
  for (const n of PINS_REFAITS) { const d = JSON.parse(readFileSync(`src/assets/decor/${n}.json`, 'utf8')), g = forme(d), t = g.attributes.teinte, sortes = [0, 0, 0];
    assert.strictEqual(t.count, g.attributes.position.count); for (let i = 0; i < t.count; i++) sortes[Math.round(t.getW(i) * 2)]++;
    const loin = n === 'cedre-loin', petit = n === 'cedre-jeune'; // jeune arbre, posé en nombre : trois fois plus léger ; arbre du dehors : huit fois
    assert.ok(loin ? sortes[0] > 100 && sortes[1] > 40 && sortes[2] > 1200 : petit ? sortes[0] > 400 && sortes[1] > 100 && sortes[2] > 3000 : sortes[0] > 800 && sortes[1] > 300 && sortes[2] > 4000, `${n} : ${sortes}`); assert.ok(g.index!.count / 3 < (loin ? 2000 : petit ? 5000 : 16000), n);
    let r = 0, b = 0, v = 0; for (let i = 0; i < t.count; i++) if (t.getW(i) < 0.25) { r += t.getX(i); v += t.getY(i); b += t.getZ(i); } assert.ok(r > v && v > b, `${n} : écorce brune, pas violette`); }
  for (const f of ['aiguilles', 'ecorce']) assert.ok(existsSync(`src/assets/decor/${f}.webp`));
});

test('plateau : sol « Sous-bois vivant » sur les cases de forêt seulement, milieu libre (Hervé, 23/12/2026)', async () => {
  const S = await import('../src/engine/board'), THREE = await import('three'), { solForet } = await import('../src/ui/saisons');
  S.setSize(5, 'allonge');
  const base = { cells: S.CELLS.slice(), terrain: S.makeTerrain(42, true), zone: S.zoneOf, sx: 1.2, objets: true };
  const sols = (g: InstanceType<typeof THREE.Object3D>) => { const l: InstanceType<typeof THREE.Mesh>[] = []; g.traverse(o => { if (o.name.startsWith('solForet')) l.push(o as never); }); return l; };
  assert.equal(sols(natureBoard(base).group).length, 0, 'sol de forêt sans image');
  const nat = natureBoard({ ...base, foret: { mousse: new THREE.Texture(), aig: new THREE.Texture() } }), l = sols(nat.group);
  assert.deepStrictEqual(l.map(m => m.name), ['solForet', 'solForetAiguilles']);
  const centres = base.cells.map(c => ({ t: base.terrain[c.q + ',' + c.r], x: Math.sqrt(3) * (c.q + c.r / 2) * 1.2, z: c.r * 1.5 }));
  const proche = (x: number, z: number) => centres.map(c => ({ ...c, d: Math.hypot((x - c.x) / 1.2, z - c.z) })).sort((a, b) => a.d - b.d)[0];
  let vus = 0;
  for (const m of l) { const P = m.geometry.getAttribute('position'), C = m.geometry.getAttribute('color');
    for (let i = 0; i < P.count; i++) if (C.getW(i) > 0.5) { const c = proche(P.getX(i), P.getZ(i)); vus++; assert.ok(c.t === 'bambou' || c.d > 0.7, 'sol de forêt au milieu d\'une case de ' + c.t); } }
  assert.ok(vus > 100, 'sol de forêt absent');
  for (const p of nat.poses.filter(p => p.k === 'pierres-petit' || p.k === 'fougere-petite')) assert.ok(proche(p.x, p.z).d > 0.4, p.k + ' au milieu de la case');
  const h = solForet('hiver').mousse; assert.ok(Math.max(...h) - Math.min(...h) < 0.06, 'mousse menthe sous la neige');
});
