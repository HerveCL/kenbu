import { afterEach, test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard, vnoise } from '../src/ui/nature3d';
import { bordDe, CREUX, relief } from '../src/ui/vallee';
import { orbitDir, regard, TILT_BAS, TILT_MIN } from '../src/ui/zoomPan';
import { setSaison } from '../src/ui/saisons';
import { toWorld } from '../src/ui/hexmath';

afterEach(() => setSaison('ete'));
const SX = 1.2;
const champ = (cells: S.Hex[]) => { const l = cells.map(c => ({ x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z })); return { l, b: bordDe(l.map(c => c.x), l.map(c => c.z)) }; };
const dmin = (l: { x: number; z: number }[], x: number, z: number) => Math.min(...l.map(c => Math.hypot(x - c.x, z - c.z)));
const poser = (vallee: boolean) => { S.setSize(5, 'allonge'); return natureBoard({ cells: S.CELLS.slice(), terrain: S.makeTerrain(42, true), zone: S.zoneOf, sx: SX, objets: true, vallee }); };
/** Grille plus grande qu'aujourd'hui (79 cases), pour les versions futures. */
const grande: S.Hex[] = []; for (let r = -4; r <= 4; r++) for (let q = -5; q <= 5; q++) if (Math.abs(q + r) <= 5) grande.push({ q, r });

test('versant : le sol ne descend qu’au fond, même avec une grille plus grande', () => {
  S.setSize(5, 'allonge');
  for (const cells of [S.CELLS.slice(), grande]) {
    const { l, b } = champ(cells), h = (x: number, z: number) => relief(b, vnoise, x, z, dmin(l, x, z)), zs = l.map(c => c.z), z1 = Math.max(...zs), z0 = Math.min(...zs), m = (z0 + z1) / 2;
    l.forEach(c => assert.strictEqual(Math.abs(h(c.x, c.z)), 0, 'aucune case ne bouge'));
    for (let k = 1; k <= 14; k++) for (const [x, z] of [[b.cx - b.demi - k, m], [b.cx + b.demi + k, m], [b.cx, z1 + k], [b.cx - 5, z1 + k]]) assert.ok(Math.abs(h(x, z)) < 1.2, `${cells.length} cases : à niveau en ${x.toFixed(1)}, ${z.toFixed(1)}`);
    for (const x of [-6, 0, 6]) assert.ok(h(b.cx + x, z0 - 13) < -CREUX * 0.6, `${cells.length} cases : la vallée est au fond`);
  }
});
test('versant : cinq dessins au plus, sans ombre portée ni clic, dans les quatre saisons', () => {
  for (const s of ['printemps', 'ete', 'automne', 'hiver'] as const) {
    setSaison(s); const v = poser(true).group.getObjectByName('vallee')!, l: THREE.Mesh[] = []; v.traverse(o => { if ((o as THREE.Mesh).isMesh) l.push(o as THREE.Mesh); });
    assert.ok(l.length >= 4 && l.length <= 5, s + ' : ' + l.length); assert.ok(l.every(m => !m.castShadow));
    const hits: THREE.Intersection[] = []; l.forEach(m => m.raycast(new THREE.Raycaster(new THREE.Vector3(0, 30, 0), new THREE.Vector3(0, -1, 0)), hits)); assert.strictEqual(hits.length, 0);
    let f = 0; l.forEach(m => { const g = m.geometry; f += (g.index ? g.index.count : g.attributes.position.count) / 3; for (const n of g.attributes.position.array) assert.ok(Number.isFinite(n)); });
    assert.ok(f < 330000, s + ' : ' + Math.round(f) + ' facettes'); // le lointain reste léger
  }
}, 30000);
test('sans vallée : le paysage d’avant', () => assert.ok(!poser(false).group.getObjectByName('vallee')));
test('caméra basse : le regard se relève jusqu’à voir l’horizon, et ne bouge pas à la vue habituelle', () => {
  const dir = { x: 0, y: Math.sin(50 * Math.PI / 180), z: Math.cos(50 * Math.PI / 180) };
  assert.ok(Math.abs(Math.asin(orbitDir(dir, 0, -2).y) - TILT_MIN) < 1e-9, 'arène : limite inchangée');
  const e = Math.asin(orbitDir(dir, 0, -2, TILT_BAS).y); assert.ok(Math.abs(e - TILT_BAS) < 1e-9);
  assert.ok(e - regard(e) - 15 * Math.PI / 180 < 0, 'haut de l’image (ouverture de 30°) au-dessus de l’horizon');
  assert.strictEqual(regard(50 * Math.PI / 180), 0); assert.strictEqual(regard(TILT_MIN), 0);
});
