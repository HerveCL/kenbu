// Version allégée pour les tests et les captures (Hervé, 21/12/2026) : seulement avec ?leger dans l'adresse ;
// sans ce mot, le jeu publié garde ombres, lissage, figurines fines et contours à l'encre.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { legerOn, rendu } from '../src/ui/leger';
import { poser, type Lib } from '../src/ui/objets3d';

test('leger : seulement quand ?leger est dans l\'adresse', () => {
  assert.strictEqual(legerOn(''), false);
  assert.strictEqual(legerOn('?seed=5&notuto'), false);
  assert.strictEqual(legerOn('?leger'), true);
  assert.strictEqual(legerOn('?leger&seed=5'), true);
  assert.strictEqual(legerOn('?seed=5&leger=1'), true);
  assert.strictEqual(legerOn('?leger=non'), false);
  assert.strictEqual(legerOn('?leger=0'), false);
});

test('leger : le jeu complet garde tout, la version allégée retire ombres, lissage et contours des objets', () => {
  const c = rendu(false), l = rendu(true);
  assert.deepStrictEqual([c.ombres, c.antialias, c.contourObjets], [true, true, true]);
  assert.deepStrictEqual([l.ombres, l.antialias, l.contourObjets, l.pixelRatio], [false, false, false, 1]);
});

test('leger : objets posés sans contour à l\'encre, mais aux mêmes places', () => {
  const geo = new THREE.BoxGeometry(), o = { geo, mat: new THREE.MeshBasicMaterial(), outline: geo, size: new THREE.Vector3(1, 1, 1) };
  const lib = { rochers: o } as unknown as Lib, poses = [{ k: 'rochers' as const, x: 1, y: 0, z: 2, h: 1, rot: 0 }, { k: 'rochers' as const, x: 3, y: 0, z: 1, h: 1, rot: 0, front: '0,0' }];
  const avec = poser(lib, poses, true), sans = poser(lib, poses, false);
  const names = (g: THREE.Object3D) => g.children.map(c => c.name);
  assert.strictEqual(names(avec.group).filter(n => n === 'ink').length, 2);
  assert.strictEqual(names(sans.group).filter(n => n === 'ink').length, 0);
  assert.deepStrictEqual(names(sans.group), ['objet-rochers', 'objet-rochers']);
  assert.strictEqual(sans.fronts.get('0,0')!.length, 1);
});

test('objets de près et du loin : un seul dessin par sorte, mais seuls ceux de près portent une ombre', () => {
  const geo = new THREE.BoxGeometry(), o = { geo, mat: new THREE.MeshBasicMaterial(), outline: geo, size: new THREE.Vector3(1, 1, 1) };
  const pose = (x: number, loin = false) => ({ k: 'rochers' as const, x, y: 0, z: 0, h: 1, rot: 0, loin }), lib = { rochers: o } as unknown as Lib;
  const lots = (...p: ReturnType<typeof pose>[]) => poser(lib, p, false).group.children as THREE.InstancedMesh[];
  const [m, ...reste] = lots(pose(9, true), pose(1), pose(8, true), pose(2)), n = m.count, args = [] as unknown as Parameters<typeof m.onBeforeShadow>;
  assert.strictEqual(reste.length, 0); assert.strictEqual(n, 4); assert.strictEqual(m.castShadow, true);
  const x = (i: number) => { const t = new THREE.Matrix4(); m.getMatrixAt(i, t); return t.elements[12]; };
  m.onBeforeShadow(...args); assert.deepStrictEqual(Array.from({ length: m.count }, (_, i) => x(i)), [1, 2]); // l'ombre : ceux de près
  m.onAfterShadow(...args); assert.strictEqual(m.count, 4);
  assert.strictEqual(lots(pose(9, true))[0].castShadow, false); // rien que du loin : aucune ombre
});
