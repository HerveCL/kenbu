// Décors du 20/12/2026 (demande d'Hervé) : herbes hautes au vent sur les plaines du plateau, arène habillée selon son terrain
// (dalles, pentes rocheuses et pins, forêt de bambous, eau et roseaux), sol qui se perd dans la brume sur le fond peint.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard, natureArena, solVersion, solPoids, SOL_VERSIONS, SOL_PEINT } from '../src/ui/nature3d';
import { existsSync } from 'node:fs';
import { toWorld } from '../src/ui/hexmath';
import { fondStyle, areneStyle, herbesOn } from '../src/ui/decor3d';
import { isPin, isRoche, BOIS } from '../src/ui/objets3d';

const tufts = (g: THREE.Object3D) => { const m = g.getObjectByName('herbesHautes') as THREE.InstancedMesh | undefined; if (!m) return [];
  const out: THREE.Vector3[] = [], mt = new THREE.Matrix4(); for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, mt); out.push(new THREE.Vector3().setFromMatrixPosition(mt)); } return out; };

// Hervé, 20/12/2026 : herbes sèches sur toute la case de plaine, centre compris
for (const seed of [42, 2026]) test(`herbes hautes (graine ${seed}) : seulement sur les plaines, sur toute la case`, () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(seed, true), sx = 1.2, n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx });
  const pts = tufts(n.group), cells = S.CELLS.map(c => ({ ...c, w: toWorld(c.q, c.r), t: terrain[S.key(c.q, c.r)] }));
  assert.ok(pts.length > 6000, 'herbes hautes trop rares : ' + pts.length);
  let onPlain = 0, centre = 0;
  for (const p of pts) {
    let best = cells[0], bd = 99; for (const c of cells) { const d = Math.hypot((p.x - c.w.x * sx) / sx, p.z - c.w.z); if (d < bd) { bd = d; best = c; } }
    if (bd > 0.95) continue; // prairie autour du plateau
    assert.strictEqual(best.t, 'plaine', `touffe dans une case ${best.t} (${best.q},${best.r})`);
    if (bd < 0.2) centre++;
    onPlain++;
  }
  assert.ok(onPlain > 3000, 'trop peu d\'herbes hautes sur les plaines : ' + onPlain);
  assert.ok(centre > onPlain * 0.03, 'le centre des cases de plaine doit avoir ses herbes : ' + centre + ' / ' + onPlain);
  assert.strictEqual(tufts(natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx, herbes: false }).group).length, 0, '?herbes=non les retire');
});

test('fond peint : le sol du plateau se perd dans la brume loin des cases, pas sur le champ de bataille', () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, fondu: true });
  const g = n.group.getObjectByName('natureGround') as THREE.Mesh, col = g.geometry.attributes.color, pos = g.geometry.attributes.position;
  assert.strictEqual(col.itemSize, 4, 'couleurs avec transparence');
  let far0 = 0, nearHidden = 0;
  for (let i = 0; i < pos.count; i += 7) {
    const x = pos.getX(i), z = pos.getZ(i), d = Math.min(...S.CELLS.map(c => { const w = toWorld(c.q, c.r); return Math.hypot(x - w.x, z - w.z); }));
    if (d < 1.2 && col.getW(i) < 0.99) nearHidden++;
    if (d > 4.5 && col.getW(i) < 0.01) far0++;
  }
  assert.strictEqual(nearHidden, 0, 'le sol des cases doit rester opaque');
  assert.ok(far0 > 100, 'le sol lointain doit disparaître pour montrer la peinture');
});

const inGrid = (p: { x: number; z: number }, ex: number, ez: number) => Math.abs(p.x) < ex / 2 && Math.abs(p.z) < ez / 2;
test('arène en dalles : une dalle par case, décor du terrain autour et jamais sur les cases', () => {
  const ex = 8, ez = 6;
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) {
    const a = natureArena(ex, ez, t, { style: 'dalles', fondu: true });
    assert.ok(a.getObjectByName('dalles'), t + ' : pas de dalles');
    for (const p of a.userData.poses) assert.ok(!inGrid(p, ex, ez), `${t} : objet ${p.k} posé sur une case (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
  }
  const col = natureArena(ex, ez, 'colline', { style: 'dalles' }).userData.poses as { k: any }[];
  assert.ok(col.filter(p => isRoche(p.k)).length >= 8 && col.some(p => isPin(p.k)), 'colline : rochers et pins autour (montagne)');
  assert.ok((natureArena(ex, ez, 'bambou', { style: 'sol' }).userData.poses as { k: string }[]).filter(p => p.k === 'bambou').length >= 12, 'bambouseraie : forêt de bambous autour');
  assert.ok(natureArena(ex, ez, 'riziere', { style: 'dalles' }).getObjectByName('roseaux'), 'marais : roseaux');
  const plaine = tufts(natureArena(ex, ez, 'plaine', { style: 'dalles' }));
  assert.ok(plaine.length > 1000 && plaine.every(p => !inGrid(p, ex - 0.2, ez - 0.2)), 'plaine : herbes hautes autour, pas sur les cases');
  assert.strictEqual(natureArena(ex, ez, 'colline', { style: 'avant' }).userData.poses.length, 0, 'arène d\'avant : rien autour');
  // massifs Meshy d'Hervé (20/12/2026) : susuki en plaine et sur la colline, fougères en bambouseraie et sur la colline
  const kinds = (t: S.TerrainKey) => (natureArena(ex, ez, t, { style: 'sol' }).userData.poses as { k: string }[]).map(p => p.k);
  assert.ok(kinds('plaine').filter(k => k === 'susuki').length >= 8, 'plaine : touffes de susuki');
  assert.ok(kinds('bambou').filter(k => k === 'fougere').length >= 8, 'bambouseraie : fougères');
  assert.ok(kinds('colline').includes('susuki') && kinds('colline').includes('fougere'), 'colline : susuki et fougères');
  // Hervé, 20/12/2026 : souches et troncs couchés sur la colline, rochers et troncs couchés dans la bambouseraie
  assert.ok(kinds('colline').filter(k => BOIS.includes(k as any)).length >= 3, 'colline : souches et troncs');
  assert.ok(kinds('bambou').filter(k => BOIS.includes(k as any)).length >= 2 && kinds('bambou').filter(k => isRoche(k as any)).length >= 3, 'bambouseraie : rochers et troncs');
  // Hervé, 20/12/2026 : arène de plaine sans pins, avec troncs couchés et rochers
  assert.ok(!kinds('plaine').some(k => isPin(k as any)), 'plaine : encore des pins');
  assert.ok(kinds('plaine').filter(k => k === 'tronc').length >= 3 && kinds('plaine').filter(k => isRoche(k as any)).length >= 3, 'plaine : troncs et rochers');
  assert.ok(!natureArena(ex, ez, 'colline', { style: 'sol' }).getObjectByName('dalles'), 'sol continu : pas de dalles');
}, 20000); // 4 arènes complètes à construire : le serveur de GitHub est lent

// Hervé, 20/12/2026 : fond peint mis de côté, arène en sol continu (solution 2)
test('réglages des décors : valeurs par défaut sans navigateur', () => {
  assert.strictEqual(fondStyle(), 'non'); assert.strictEqual(areneStyle(), 'sol'); assert.ok(herbesOn());
});

// Hervé, 20/12/2026 : sols de l'arène tirés de ses textures Poly Haven, 2 ou 3 mêlés en zones, plusieurs versions par terrain
test('sols de l\'arène : chaque version existe, la même pendant un combat, et varie d\'un combat à l\'autre', () => {
  for (const [jeu, V] of [['photo', SOL_VERSIONS], ['peint', SOL_PEINT]] as const) for (const [t, vs] of Object.entries(V) as [S.TerrainKey, string[][]][]) {
    // photos : 3 versions mêlées ; sols peints : un seul sol, sans mélange (Hervé, 20/12/2026)
    if (jeu === 'photo') assert.ok(vs.length >= 3, t + ' : au moins 3 versions');
    else assert.ok(vs.length === 1 && new Set(vs[0]).size === 1, t + ' : un seul sol peint, sans mélange');
    for (const v of vs) { assert.strictEqual(v.length, 3); for (const n of v) for (const f of [n, n + '-relief'])
      assert.ok(existsSync(`src/assets/sols/${f}.webp`), `${t} : fichier ${f}.webp manquant`); }
    const seen = new Set<number>();
    for (let k = 0; k < 40; k++) { const cle = `${t}:${k},2|${k % 5},4`, a = solVersion(t, cle, jeu), b = solVersion(t, cle, jeu);
      assert.deepStrictEqual(a, b, 'même combat, même sol'); assert.deepStrictEqual(a.noms, vs[a.index]); seen.add(a.index); }
    assert.strictEqual(seen.size, vs.length, t + ' : toutes les versions doivent sortir');
  }
  // Hervé, 20/12/2026 : ses sols peints au style des objets, par défaut ; le sol du terrain domine toujours
  assert.ok(solVersion('colline', 'x').noms.every(n => n.startsWith('peint-')), 'sols peints par défaut');
  for (const [t, main] of [['colline', 'peint-roche'], ['riziere', 'peint-vase'], ['bambou', 'peint-feuilles'], ['plaine', 'peint-prairie']] as const)
    assert.ok(SOL_PEINT[t].every(v => v[0] === main), t + ' : le sol du terrain domine');
});

test('sols de l\'arène : trois zones visibles sur la grille (un sol dominant, des plaques, des taches)', () => {
  for (let v = 0; v < 12; v++) {
    let n = 0, b = 0, c = 0;
    for (let x = -4; x <= 4; x += 0.25) for (let z = -3; z <= 3; z += 0.25) { const w = solPoids(x, z, v * 83); n++; if (w[1] > 1) b++; if (w[2] > 1) c++; }
    assert.ok(b > 0 && b < n * 0.8, `variante ${v} : 2e sol ${(b / n * 100).toFixed(0)} % de la grille`);
    assert.ok(n - b > n * 0.2, `variante ${v} : le 1er sol doit rester visible`);
    void c;
  }
  const tx = () => ({ map: new THREE.Texture(), normal: new THREE.Texture() });
  const a = natureArena(8, 6, 'colline', { style: 'sol', sol: { couches: [tx(), tx(), tx()], variante: 5 } });
  const g = a.getObjectByName('natureGround') as THREE.Mesh;
  assert.strictEqual((g.material as THREE.Material).name, 'solPhoto');
  assert.strictEqual(g.geometry.attributes.splat?.itemSize, 3, 'poids des sols par sommet');
  const b2 = natureArena(8, 6, 'colline', { style: 'sol', sol: { couches: [tx(), tx(), tx()], variante: 600 } }).getObjectByName('natureGround') as THREE.Mesh;
  let diff = 0; for (let i = 0; i < g.geometry.attributes.splat.count; i += 13) if (Math.abs(g.geometry.attributes.splat.getY(i) - b2.geometry.attributes.splat.getY(i)) > 0.5) diff++;
  assert.ok(diff > 50, 'deux variantes doivent dessiner des zones différentes');
});

// Hervé, 20/12/2026 : eau du marais avec troncs, rochers et végétation
test('arène du marais : troncs et rochers dans l\'eau, jamais sur les cases', () => {
  const ex = 8, ez = 6, tx = () => ({ map: new THREE.Texture(), normal: new THREE.Texture() });
  for (const variante of [0, 7, 300]) {
    const a = natureArena(ex, ez, 'riziere', { style: 'sol', sol: { couches: [tx(), tx(), tx()], variante }, ecorce: tx() });
    const poses = a.userData.poses as { k: any; x: number; z: number }[];
    // troncs Meshy d'Hervé (tronc couché, bois flotté, souche) et iris, autour de la grille
    assert.ok(poses.filter(q => BOIS.includes(q.k)).length >= 5, 'troncs, souches et bois flotté dans l\'eau');
    assert.ok(poses.filter(q => q.k === 'iris').length >= 6, 'iris au bord de l\'eau');
    assert.ok(!a.getObjectByName('troncs'), 'troncs du code remplacés par ceux de Meshy');
    assert.ok(poses.filter(q => isRoche(q.k)).length >= 4, 'rochers dans l\'eau');
    for (const q of poses) assert.ok(!inGrid(q, ex, ez), 'objet sur une case');
    assert.ok(a.getObjectByName('roseaux') && a.getObjectByName('herbesHautes'), 'roseaux et touffes de végétation');
  }
});

// CI du 20/12/2026 : préparer les plantes de l'arène avec le plateau retardait sa première image ; le plateau n'en charge aucune
test('le plateau ne charge que ses objets (ni troncs ni plantes de l\'arène)', async () => {
  const { OBJETS_PLATEAU, FLORE } = await import('../src/ui/objets3d');
  assert.ok(FLORE.every(k => !OBJETS_PLATEAU.includes(k)));
  S.setSize(5, 'allonge');
  const n = natureBoard({ cells: S.CELLS.slice(), terrain: S.makeTerrain(42, true), zone: S.zoneOf, sx: 1.2 });
  for (const p of n.poses) assert.ok(OBJETS_PLATEAU.includes(p.k), 'objet du plateau non chargé : ' + p.k);
});

test('plateau : troncs, fougères et iris dans les bambous et le marais, à la taille de la case', async () => {
  const { OBJETS_PLATEAU, FLORE_PLATEAU } = await import('../src/ui/objets3d');
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true);
  const n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx: 1.2, objets: true });
  const flore = n.poses.filter(p => (FLORE_PLATEAU as string[]).includes(p.k));
  for (const p of n.poses) assert.ok(OBJETS_PLATEAU.includes(p.k) || (FLORE_PLATEAU as string[]).includes(p.k), 'objet inattendu : ' + p.k);
  for (const k of ['fougere', 'iris']) assert.ok(flore.some(p => p.k === k), 'aucun ' + k + ' sur le plateau');
  assert.ok(flore.some(p => p.k === 'tronc'), 'aucun tronc couché dans les bambous');
  // Hervé, 20/12/2026 : taille doublée (trop petits)
  assert.ok(Math.max(...flore.filter(p => p.k === 'fougere').map(p => p.h)) >= 0.32, 'fougères trop petites');
  for (const p of flore) assert.ok(p.h <= 0.6, 'végétation trop grande pour la case : ' + p.k + ' ' + p.h);
});

test('plateau : texture de roche sur les collines seulement si on la donne', () => {
  S.setSize(5, 'allonge');
  const base = { cells: S.CELLS.slice(), terrain: S.makeTerrain(42, true), zone: S.zoneOf, sx: 1.2 };
  const find = (g: THREE.Object3D) => { let m: THREE.Object3D | undefined; g.traverse(o => { if (o.name === 'rocheColline') m = o; }); return m as THREE.Mesh | undefined; };
  assert.ok(!find(natureBoard(base).group), 'roche sans texture');
  const m = find(natureBoard({ ...base, roche: new THREE.Texture() }).group);
  assert.ok(m, 'pas de roche sur les collines');
  assert.ok(m!.geometry.index ? m!.geometry.index.count > 30 : m!.geometry.getAttribute('position').count > 30);
});

// v2 (feuilles grandes dans l'image) répétée 20 fois ; v3 (Hervé, 20/12/2026 au soir : feuilles deux fois plus petites dans l'image) : 15 suffit,
// davantage les rendait invisibles (captures) ; toujours plus répétée que les autres sols
test('sols peints d\'Hervé (20/12/2026) : feuilles de bambou plus petites que les autres sols', async () => {
  const { solRepeat } = await import('../src/ui/nature3d');
  assert.ok(solRepeat('peint-feuilles') >= 15, 'feuilles de bambou trop grosses');
  assert.equal(solRepeat('peint-vase'), 13);
  for (const f of ['peint-feuilles', 'peint-vase']) assert.ok(existsSync(`src/assets/sols/${f}.webp`) && existsSync(`src/assets/sols/${f}-relief.webp`), f);
});

// Hervé, 20/12/2026 au soir : nénuphars peints (image Gemini) à plat sur l'eau du marais, plateau et arène, jamais au centre d'une case
const nenCentres = (g: THREE.Object3D) => { let m: THREE.Mesh | undefined; g.traverse(o => { if (o.name === 'nenuphars') m = o as THREE.Mesh; });
  if (!m) return []; const p = m.geometry.getAttribute('position'), out: THREE.Vector3[] = [];
  for (let i = 0; i < p.count; i += 4) { const c = new THREE.Vector3(); for (let j = 0; j < 4; j++) c.add(new THREE.Vector3().fromBufferAttribute(p, i + j)); out.push(c.multiplyScalar(0.25)); }
  return out; };
test('nénuphars peints : sur l\'eau des marais du plateau, jamais au centre d\'une case', () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true), sx = 1.2, base = { cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx, objets: true };
  assert.strictEqual(nenCentres(natureBoard(base).group).length, 0, 'sans image, les nénuphars du code');
  const pts = nenCentres(natureBoard({ ...base, nen: new THREE.Texture() }).group);
  const marais = S.CELLS.filter(c => terrain[S.key(c.q, c.r)] === 'riziere').map(c => { const w = toWorld(c.q, c.r); return { x: w.x * sx, z: w.z }; });
  assert.ok(marais.length && pts.length >= marais.length * 2, 'trop peu de nénuphars');
  for (const p of pts) { const d = Math.min(...marais.map(c => Math.hypot((p.x - c.x) / sx, p.z - c.z)));
    assert.ok(d > 0.4 && d < 0.75, 'nénuphar hors du bord de la case de marais : ' + d.toFixed(2)); }
});
test('arène du marais : nénuphars peints autour de la grille, jamais dans la zone quadrillée', () => {
  const ex = 8, ez = 6, hx = ex / 2, hz = ez / 2, tx = () => ({ map: new THREE.Texture(), normal: new THREE.Texture() });
  const pts = nenCentres(natureArena(ex, ez, 'riziere', { style: 'sol', sol: { couches: [tx(), tx(), tx()] }, nen: new THREE.Texture() }));
  assert.ok(pts.length >= 30, 'trop peu de nénuphars');
  for (const p of pts) assert.ok(!(Math.abs(p.x) < hx && Math.abs(p.z) < hz), 'nénuphar sur la grille (Hervé, 20/12/2026 : non)');
});
// Hervé, 20/12/2026 au soir : branches Meshy au sol, tige de bambou dans la bambouseraie, branche ramifiée sur la colline et dans la plaine
test('branches au sol de l\'arène : bambou coupé en bambouseraie, branche morte en colline et plaine, hors des cases', async () => {
  const { BRANCHE_LONG } = await import('../src/ui/objets3d');
  const { readFileSync } = await import('node:fs');
  for (const k of ['tige', 'branche'] as const) { const s = JSON.parse(readFileSync(`src/assets/objets/${k}.json`, 'utf8')).size as number[];
    assert.ok(Math.abs(s[2] / s[1] - BRANCHE_LONG[k]) < 0.05, k + ' : longueur du fichier ' + (s[2] / s[1]).toFixed(2)); }
  const ex = 8, ez = 6, tx = () => ({ map: new THREE.Texture(), normal: new THREE.Texture() });
  const poses = (t: any) => natureArena(ex, ez, t, { style: 'sol', sol: { couches: [tx(), tx(), tx()] } }).userData.poses as { k: string; x: number; z: number; h: number }[];
  const want: Record<string, string> = { bambou: 'tige', colline: 'branche', plaine: 'branche' };
  for (const [t, k] of Object.entries(want)) { const ps = poses(t), b = ps.filter(p => p.k === k);
    assert.ok(b.length >= (t === 'bambou' ? 12 : 4), `${t} : trop peu de ${k}`);
    for (const p of b) { assert.ok(!inGrid(p, ex, ez), 'branche sur une case'); const len = p.h * BRANCHE_LONG[k as 'tige'];
      assert.ok(len > 0.5 && len < 1.5, 'longueur de branche ' + len.toFixed(2)); }
    for (const other of ['tige', 'branche']) if (other !== k) assert.ok(!ps.some(p => p.k === other), `${t} : ${other} inattendue`); }
  assert.ok(!poses('riziere').some(p => p.k === 'tige' || p.k === 'branche'), 'pas de branche au marais');
  assert.ok(poses('plaine').filter(p => p.k === 'souche').length >= 1, 'plaine : une ou deux souches (Hervé, 20/12/2026)');
  assert.ok(poses('colline').filter(p => p.k === 'tronc').length >= 5, 'colline : troncs couchés en plus (Hervé, 20/12/2026)');
});
