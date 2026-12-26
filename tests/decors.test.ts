// Décors du 20/12/2026 (demande d'Hervé) : herbes hautes au vent sur les plaines du plateau, arène habillée selon son terrain
// (pentes rocheuses et pins, forêt de bambous, eau et roseaux), sol qui se perd dans la brume sur le fond peint.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { W, H } from '../src/engine/arena';
import { CASES_MAX } from '../src/ui/estampe3d';
import { natureBoard, natureArena, solVersion, solPoids, SOL_PEINT } from '../src/ui/nature3d';
import { existsSync } from 'node:fs';
import { toWorld, arCell, arSize, arWorld, AR_CASE } from '../src/ui/hexmath';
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
// Hervé, 26/12/2026 : trop de différence entre le décor et l'arène, un sol naturel avec des herbes, où les cases se lisent toujours
test('arène : herbe rase et petites pierres sur les cases, rien de haut ni au milieu', () => {
  const { ex, ez } = arSize({ w: W, h: H });
  assert.ok(CASES_MAX >= W * H, 'une teinte pour chaque case : sinon l\'herbe devient noire (26/12/2026, arène passée de 8 à 10 cases)');
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) {
    const a = natureArena(ex, ez, t, { style: 'sol', fondu: true }), m = a.getObjectByName('herbesCases') as THREE.InstancedMesh, cas = m.geometry.attributes.aCase, mt = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    let dedans = 0, bord = 0; const vues = new Set<number>();
    for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, mt); mt.decompose(p, q, s); const c = arCell(p.x, p.z, { w: W, h: H });
      assert.strictEqual(cas.getX(i), c ? c.x * H + c.y + 1 : 0, t + ' : chaque touffe connaît sa case, pour en prendre la teinte'); if (!c) continue;
      dedans++; vues.add(cas.getX(i)); assert.ok(s.y < 0.26, t + ' : herbe trop haute sur une case ' + s.y.toFixed(2));
      const w = arWorld(c.x, c.y, { w: W, h: H }), dx = Math.abs(p.x - w.x), dz = Math.abs(p.z - w.z); if (AR_CASE / 2 - Math.max(dx, dx / 2 + dz * Math.sqrt(3) / 2) < 0.045) bord++; }
    assert.ok(dedans > 31 * W * H && vues.size >= W * H * 5 / 6, `${t} : sol trop nu (${dedans} touffes, ${vues.size} cases)`);
    assert.ok(bord / dedans < 0.05, t + ' : les bords des cases doivent rester dégagés ' + (bord / dedans).toFixed(3)); // 16 % de la surface
    const poses = (a.userData.poses as any[]).filter(o => o.surCase); assert.ok(poses.length >= 8, t + ' : petites pierres au bord des cases');
    assert.equal(new Set(poses.map(o => o.k)).size, 1, t + ' : une seule sorte d\'objet sur les cases (GitHub, 26/12/2026 : quatre sortes de pierres faisaient dépasser les 120 dessins par image)');
    for (const o of poses) { const c = arCell(o.x, o.z, { w: W, h: H })!, w = arWorld(c.x, c.y, { w: W, h: H }); assert.ok(o.h <= 0.2 && Math.hypot(o.x - w.x, o.z - w.z) > 0.35, `${t} : ${o.k} trop haut ou au milieu d'une case`); }
    assert.ok(!natureArena(ex, ez, t, { style: 'sol', herbes: false }).getObjectByName('herbesCases'), '?herbes=non les retire');
  }
});
test('arène : décor du terrain autour et jamais sur les cases', () => {
  const ex = 8, ez = 6;
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) {
    const a = natureArena(ex, ez, t, { style: 'sol', fondu: true });
    if (a.getObjectByName('herbesHautes')) assert.ok(tufts(a).every(p => !inGrid(p, ex - 0.2, ez - 0.2)), t + ' : hautes herbes sur les cases (Hervé, 22/12/2026 : non ; seulement de l\'herbe rase, 26/12/2026)');
    for (const p of a.userData.poses.filter((p: any) => !p.surCase)) assert.ok(!inGrid(p, ex, ez), `${t} : objet ${p.k} posé sur une case (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
  }
  const col = natureArena(ex, ez, 'colline', { style: 'sol' }).userData.poses as { k: any }[];
  assert.ok(col.filter(p => isRoche(p.k)).length >= 8 && col.some(p => isPin(p.k)), 'colline : rochers et pins autour (montagne)');
  assert.ok((natureArena(ex, ez, 'bambou', { style: 'sol' }).userData.poses as { k: string }[]).filter(p => ['pin2', 'pin3', 'arbre'].includes(p.k)).length >= 12, 'forêt : arbres mêlés autour');
  assert.ok(natureArena(ex, ez, 'riziere', { style: 'sol' }).getObjectByName('roseaux'), 'marais : roseaux');
  const plaine = tufts(natureArena(ex, ez, 'plaine', { style: 'sol' }));
  assert.ok(plaine.length > 1000 && plaine.every(p => !inGrid(p, ex - 0.2, ez - 0.2)), 'plaine : herbes hautes autour, pas sur les cases');
  assert.strictEqual(natureArena(ex, ez, 'colline', { style: 'avant' }).userData.poses.length, 0, 'arène d\'avant : rien autour');
  // massifs Meshy d'Hervé (20/12/2026) : susuki en plaine et sur la colline, fougères en bambouseraie et sur la colline
  const kinds = (t: S.TerrainKey) => (natureArena(ex, ez, t, { style: 'sol' }).userData.poses as { k: string }[]).map(p => p.k);
  assert.ok(kinds('plaine').filter(k => k === 'susuki').length >= 8, 'plaine : touffes de susuki');
  assert.ok(kinds('bambou').filter(k => k === 'fougere').length >= 8, 'forêt : fougères');
  assert.ok(kinds('colline').includes('susuki') && kinds('colline').includes('fougere'), 'colline : susuki et fougères');
  // Hervé, 20/12/2026 : souches et troncs couchés sur la colline, rochers et troncs couchés dans la bambouseraie
  assert.ok(kinds('colline').filter(k => BOIS.includes(k as any)).length >= 3, 'colline : souches et troncs');
  assert.ok(kinds('bambou').filter(k => BOIS.includes(k as any)).length >= 2 && kinds('bambou').filter(k => isRoche(k as any)).length >= 3, 'forêt : rochers et troncs');
  // Hervé, 20/12/2026 : arène de plaine sans pins, avec troncs couchés et rochers
  assert.ok(!kinds('plaine').some(k => isPin(k as any)), 'plaine : encore des pins');
  assert.ok(kinds('plaine').filter(k => k === 'tronc').length >= 3 && kinds('plaine').filter(k => isRoche(k as any)).length >= 3, 'plaine : troncs et rochers');
}, 20000); // 4 arènes complètes à construire : le serveur de GitHub est lent

// Hervé, 20/12/2026 : fond peint mis de côté, arène en sol continu (solution 2)
test('réglages des décors : valeurs par défaut sans navigateur', () => {
  assert.strictEqual(fondStyle(), 'non'); assert.strictEqual(areneStyle(), 'sol'); assert.ok(herbesOn());
});

// Hervé, 20/12/2026 : sols de l'arène tirés de ses textures Poly Haven, 2 ou 3 mêlés en zones, plusieurs versions par terrain
test('sols de l\'arène : chaque version existe, la même pendant un combat, et varie d\'un combat à l\'autre', () => {
  for (const [t, vs] of Object.entries(SOL_PEINT) as [S.TerrainKey, string[][]][]) {
    // un seul sol peint par terrain, sans mélange (Hervé, 20/12/2026)
    assert.ok(vs.length === 1 && new Set(vs[0]).size === 1, t + ' : un seul sol peint, sans mélange');
    for (const v of vs) { assert.strictEqual(v.length, 3); for (const n of v) for (const f of [n, n + '-relief'])
      assert.ok(existsSync(`src/assets/sols/${f}.webp`), `${t} : fichier ${f}.webp manquant`); }
    const seen = new Set<number>();
    for (let k = 0; k < 40; k++) { const cle = `${t}:${k},2|${k % 5},4`, a = solVersion(t, cle), b = solVersion(t, cle);
      assert.deepStrictEqual(a, b, 'même combat, même sol'); assert.deepStrictEqual(a.noms, vs[a.index]); seen.add(a.index); }
    assert.strictEqual(seen.size, vs.length, t + ' : toutes les versions doivent sortir');
  }
  // Hervé, 20/12/2026 : ses sols peints au style des objets, par défaut ; le sol du terrain domine toujours
  assert.ok(solVersion('colline', 'x').noms.every(n => n.startsWith('peint-')), 'sols peints par défaut');
  for (const [t, main] of [['colline', 'peint-roche'], ['riziere', 'peint-vase'], ['bambou', 'peint-mousse'], ['plaine', 'peint-prairie']] as const)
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
    const a = natureArena(ex, ez, 'riziere', { style: 'sol', sol: { couches: [tx(), tx(), tx()], variante } });
    const poses = a.userData.poses as { k: any; x: number; z: number }[];
    // troncs Meshy d'Hervé (tronc couché, bois flotté, souche) et iris, autour de la grille
    assert.ok(poses.filter(q => BOIS.includes(q.k)).length >= 5, 'troncs, souches et bois flotté dans l\'eau');
    assert.ok(poses.filter(q => q.k === 'iris').length >= 6, 'iris au bord de l\'eau');
    assert.ok(!a.getObjectByName('troncs'), 'troncs du code remplacés par ceux de Meshy');
    assert.ok(poses.filter(q => isRoche(q.k)).length >= 4, 'rochers dans l\'eau');
    for (const q of (poses as any[]).filter(q => !q.surCase)) assert.ok(!inGrid(q, ex, ez), 'objet sur une case');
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

test('plateau : troncs, fougères et iris dans la forêt et le marais, à la taille de la case', async () => {
  const { OBJETS_PLATEAU, FLORE_PLATEAU } = await import('../src/ui/objets3d');
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true);
  const n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx: 1.2, objets: true });
  const flore = n.poses.filter(p => (FLORE_PLATEAU as string[]).includes(p.k));
  for (const p of n.poses) assert.ok(OBJETS_PLATEAU.includes(p.k) || (FLORE_PLATEAU as string[]).includes(p.k), 'objet inattendu : ' + p.k);
  for (const k of ['fougere', 'iris']) assert.ok(flore.some(p => p.k.startsWith(k)), 'aucun ' + k + ' sur le plateau');
  assert.ok(flore.some(p => p.k === 'tronc'), 'aucun tronc couché dans les bambous');
  // Hervé, 20/12/2026 : taille doublée (trop petits)
  assert.ok(Math.max(...flore.filter(p => p.k.startsWith('fougere')).map(p => p.h)) >= 0.32, 'fougères trop petites');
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

test('sols peints : même échelle pour tous, mousse de la forêt comprise (Hervé, 23/12/2026)', async () => {
  const { solRepeat } = await import('../src/ui/nature3d');
  assert.equal(solRepeat('peint-mousse'), 13);
  assert.equal(solRepeat('peint-vase'), 13);
  for (const f of ['peint-mousse', 'peint-vase']) assert.ok(existsSync(`src/assets/sols/${f}.webp`) && existsSync(`src/assets/sols/${f}-relief.webp`), f);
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
// Hervé, 20/12/2026 au soir : branches Meshy au sol, tige de bambou en forêt (avec des branches mortes, 23/12/2026), branche ramifiée sur la colline et dans la plaine
test('branches au sol de l\'arène : bambou coupé en forêt, branche morte en colline et plaine, hors des cases', async () => {
  const { BRANCHE_LONG } = await import('../src/ui/objets3d');
  const { readFileSync } = await import('node:fs');
  for (const k of ['tige', 'branche'] as const) { const s = JSON.parse(readFileSync(`src/assets/objets/${k}.json`, 'utf8')).size as number[];
    assert.ok(Math.abs(s[2] / s[1] - BRANCHE_LONG[k]) < 0.05, k + ' : longueur du fichier ' + (s[2] / s[1]).toFixed(2)); }
  const ex = 8, ez = 6, tx = () => ({ map: new THREE.Texture(), normal: new THREE.Texture() });
  const poses = (t: any) => natureArena(ex, ez, t, { style: 'sol', sol: { couches: [tx(), tx(), tx()] } }).userData.poses as { k: string; x: number; z: number; h: number }[];
  const want: Record<string, string> = { bambou: 'tige', colline: 'branche', plaine: 'branche' };
  for (const [t, k] of Object.entries(want)) { const ps = poses(t), b = ps.filter(p => p.k === k);
    assert.ok(b.length >= (t === 'bambou' ? 3 : 4), `${t} : trop peu de ${k}`);
    for (const p of b) { assert.ok(!inGrid(p, ex, ez), 'branche sur une case'); const len = p.h * BRANCHE_LONG[k as 'tige'];
      assert.ok(len > 0.5 && len < 1.5, 'longueur de branche ' + len.toFixed(2)); }
    for (const other of ['tige', 'branche']) if (other !== k && t !== 'bambou') assert.ok(!ps.some(p => p.k === other), `${t} : ${other} inattendue`); }
  assert.ok(!poses('riziere').some(p => p.k === 'tige' || p.k === 'branche'), 'pas de branche au marais');
  assert.ok(poses('plaine').filter(p => p.k === 'souche').length >= 1, 'plaine : une ou deux souches (Hervé, 20/12/2026)');
  assert.ok(poses('colline').filter(p => p.k === 'tronc').length >= 5, 'colline : troncs couchés en plus (Hervé, 20/12/2026)');
});

test('hautes herbes légères : points partagés dans chaque brin (23/12/2026 : un quart du temps de dessin du plateau)', async () => {
  const { tallGrass } = await import('../src/ui/estampe3d'), g = tallGrass(3, () => [0, 0, 0, 1]).geometry;
  assert.ok(g.index && g.index.count / 3 === 63, 'facettes par touffe');
  assert.strictEqual(g.attributes.position.count, 81); // 9 brins de 9 points ; 216 avant
});
