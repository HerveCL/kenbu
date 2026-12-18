// Objets modélisés Meshy (18/12/2026) : fichiers allégés, placement au fond des cases (jamais au centre, où se pose le pion),
// rien autour du plateau sans l'accord d'Hervé (le torii n'apparaît qu'en essai), outils de géométrie.
import { test } from 'vitest';
import assert from 'node:assert';
import { statSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard } from '../src/ui/nature3d';
import { toWorld } from '../src/ui/hexmath';
import { OBJETS, nearestInk, trim, toFloat, moussu, stoneOf, stoneTone } from '../src/ui/objets3d';
import { INK } from '../src/ui/estampe3d';

test('objets : les cinq fichiers sont là et allégés (moins de 1 Mo chacun)', () => {
  const files = readdirSync('src/assets/objets');
  for (const k of OBJETS) { assert.ok(files.includes(k + '.glb'), k); assert.ok(statSync('src/assets/objets/' + k + '.glb').size < 1_000_000, k + ' trop lourd'); }
});

for (const seed of [1, 42, 2026]) test(`objets (graine ${seed}) : posés au fond des collines et bambouseraies, loin du centre des cases`, () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(seed, true), cells = S.CELLS.slice();
  const off = natureBoard({ cells, terrain, zone: S.zoneOf, sx: 1.2 }), on = natureBoard({ cells, terrain, zone: S.zoneOf, sx: 1.2, objets: true });
  assert.strictEqual(off.poses.length, 0, 'sans objets : tout dessiné par le code');
  const hills = cells.filter(c => terrain[c.q + ',' + c.r] === 'colline').length, bams = cells.filter(c => terrain[c.q + ',' + c.r] === 'bambou').length;
  const pins = on.poses.filter(p => p.k === 'pin'), rocks = on.poses.filter(p => p.k === 'rochers');
  assert.ok(pins.length <= hills && (hills < 3 || pins.length >= 1), 'un pin sur la plupart des collines, pas toutes');
  assert.ok(rocks.length >= hills * 2, 'au moins deux amas de rochers par colline');
  // variété (remarque d'Hervé le 18/12/2026 : trop répétitif) : tailles et étirements différents
  const sig = (p: { h: number; sx?: number }) => p.h.toFixed(2) + '/' + (p.sx || 1).toFixed(2);
  assert.ok(new Set(rocks.map(sig)).size === rocks.length, 'chaque amas de rochers a sa forme');
  if (pins.length > 1) assert.ok(new Set(pins.map(sig)).size === pins.length, 'chaque pin a sa forme');
  assert.strictEqual(on.poses.filter(p => p.k === 'bambou').length, bams * 3, 'trois touffes par bambouseraie');
  assert.ok(!on.poses.some(p => p.k === 'torii' || p.k === 'lanterne'), 'torii et lanternes : seulement en essai, en attendant Hervé');
  for (const p of on.poses) {
    const near = cells.map(c => { const w = toWorld(c.q, c.r); return { d: Math.hypot((p.x - w.x * 1.2) / 1.2, p.z - w.z), z: w.z }; }).sort((a, b) => a.d - b.d)[0];
    assert.ok(near.d > 0.5, `${p.k} trop près du centre d'une case (${near.d.toFixed(2)})`);
    assert.ok(p.z < near.z, `${p.k} devant le pion (côté caméra)`);
    const gy = on.height(p.x, p.z); assert.ok(p.y <= gy + 0.05 && p.y > gy - 0.1 - 0.35 * p.h, `${p.k} posé sur le sol (ou un peu enfoncé)`);
  }
});

test('objets : essai (proposer) = lanternes dans les zones de départ et un torii au bout de chacune', () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, objets: true, proposer: true });
  assert.strictEqual(n.poses.filter(p => p.k === 'torii').length, 2);
  assert.ok(n.poses.filter(p => p.k === 'lanterne').length >= 2);
});

test('objets : peinture estampe = couleurs de la palette ; socle retiré ; attributs compressés recopiés sans écrêtage', () => {
  assert.strictEqual(nearestInk(new THREE.Color(INK.moss)).getHex(), INK.moss);
  assert.strictEqual(nearestInk(new THREE.Color(0xc23a2a)).getHex(), 0x9a3b2c, 'rouge du torii');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 1], 3));
  assert.strictEqual(trim(g, 0.03).attributes.position.count, 3, 'triangle du socle retiré, l\'autre gardé');
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Int16Array([32767, 0, -32767]), 3, true));
  const f = toFloat(q); f.scale(3, 3, 3); assert.ok(Math.abs(f.attributes.position.getX(0) - 3) < 1e-3, 'mise à l\'échelle après décompression');
});

test('objets : peinture « estampe » par défaut (choix d\'Hervé le 18/12/2026)', async () => {
  const { peinture } = await import('../src/ui/objets3d');
  assert.strictEqual(peinture(), 'estampe');
});

test('objets : peu de mousse (remarque d\'Hervé le 18/12/2026) ; aiguilles du pin gardées', () => {
  let kept = 0; for (let i = 0; i < 300; i += 3) if (!moussu('rochers', 0.5, 0.95, i)) kept++;
  assert.ok(kept > 0 && kept < 60, 'un peu de mousse sur le dessus seulement : ' + kept + '/100');
  for (let i = 0; i < 30; i += 3) assert.ok(moussu('rochers', 0.5, 0.3, i), 'pas de mousse sur les flancs');
  assert.ok(!moussu('pin', 0.7, 0.2, 0), 'aiguilles du pin vertes'); assert.ok(moussu('pin', 0.1, 0.9, 0), 'mousse du rocher du pin en pierre');
  for (const ny of [-0.5, 0.2, 0.95]) { const t = stoneTone(ny, 0.4, 7); assert.ok(Math.abs(t.r - t.g) < 0.05 && Math.abs(t.g - t.b) < 0.05, 'pierre grise'); }
  assert.ok(stoneTone(0.95, 0.4, 0).r > stoneTone(-0.5, 0.4, 0).r, 'dessus plus clair que les flancs');
  const s = stoneOf(new THREE.Color(INK.moss)); assert.ok(Math.abs(s.r - s.g) < 0.05 && Math.abs(s.g - s.b) < 0.05, 'ton de pierre gris');
});
