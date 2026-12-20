// Décors du 20/12/2026 (demande d'Hervé) : herbes hautes au vent sur les plaines du plateau, arène habillée selon son terrain
// (dalles, pentes rocheuses et pins, forêt de bambous, eau et roseaux), sol qui se perd dans la brume sur le fond peint.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard, natureArena } from '../src/ui/nature3d';
import { toWorld } from '../src/ui/hexmath';
import { fondStyle, areneStyle, herbesOn } from '../src/ui/decor3d';
import { isPin, isRoche } from '../src/ui/objets3d';

const tufts = (g: THREE.Object3D) => { const m = g.getObjectByName('herbesHautes') as THREE.InstancedMesh | undefined; if (!m) return [];
  const out: THREE.Vector3[] = [], mt = new THREE.Matrix4(); for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, mt); out.push(new THREE.Vector3().setFromMatrixPosition(mt)); } return out; };

for (const seed of [1, 42, 2026]) test(`herbes hautes (graine ${seed}) : seulement sur les plaines, jamais au centre d'une case`, () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(seed, true), sx = 1.2, n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx });
  const pts = tufts(n.group), cells = S.CELLS.map(c => ({ ...c, w: toWorld(c.q, c.r), t: terrain[S.key(c.q, c.r)] }));
  assert.ok(pts.length > 6000, 'herbes hautes trop rares : ' + pts.length);
  let onPlain = 0;
  for (const p of pts) {
    let best = cells[0], bd = 99; for (const c of cells) { const d = Math.hypot((p.x - c.w.x * sx) / sx, p.z - c.w.z); if (d < bd) { bd = d; best = c; } }
    if (bd > 0.95) continue; // prairie autour du plateau
    assert.strictEqual(best.t, 'plaine', `touffe dans une case ${best.t} (${best.q},${best.r})`);
    assert.ok(bd >= 0.36, `touffe au centre de la case ${best.q},${best.r} (${bd.toFixed(2)}) : elle cacherait le pion`);
    onPlain++;
  }
  assert.ok(onPlain > 3000, 'trop peu d\'herbes hautes sur les plaines : ' + onPlain);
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
  assert.ok(!natureArena(ex, ez, 'colline', { style: 'sol' }).getObjectByName('dalles'), 'sol continu : pas de dalles');
});

test('réglages des décors : valeurs par défaut sans navigateur', () => {
  assert.strictEqual(fondStyle(), 'A'); assert.strictEqual(areneStyle(), 'dalles'); assert.ok(herbesOn());
});
