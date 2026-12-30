import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { Chauffe, matieresDe, peinturesDe } from '../src/ui/chauffe';
import { distanceLigne, longueur } from '../src/ui/distances';

test('distances : mêmes valeurs que le calcul d’origine, plus lent', () => {
  const l: [number, number][] = [[-3, -15], [-4.4, -11.5], [-6.6, -9], [-7.6, -6.8], [-8.2, -4.8]], d = distanceLigne(l);
  for (let x = -14; x < 6; x += 0.37) for (let z = -20; z < 5; z += 0.41) {
    let m = 99; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], ux = l[i + 1][0] - ax, uz = l[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); }
    assert.ok(Math.abs(d(x, z) - m) < 1e-9); assert.ok(Math.abs(longueur(x, z) - Math.hypot(x, z)) < 1e-9);
  }
  assert.strictEqual(distanceLigne([])(0, 0), 99);
});

/** Faux moteur : note les peintures envoyées, et l'image où chacune part. */
const moteur = (prets: () => boolean) => {
  let images = 0; const envois: number[] = [], programs: { isReady: () => boolean }[] = [];
  (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = (f: () => void) => setTimeout(() => { images++; f(); }, 1);
  const r = { info: { programs }, compile: () => { if (!programs.length) programs.push({ isReady: prets }); return new Set(); }, initTexture: () => { envois.push(images); const t = performance.now(); while (performance.now() - t < 5); } };
  return { r: r as unknown as ConstructorParameters<typeof Chauffe>[0], envois };
};
const objet = (n: number) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const t = new THREE.Texture({ width: 4, height: 4 } as unknown as HTMLImageElement); t.needsUpdate = true; g.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: t }))); } return g; };

test('un décor est préparé par petits bouts avant d’être montré (saccades signalées par Hervé, 30/12/2026)', async () => {
  let pret = false; const { r, envois } = moteur(() => pret), c = new Chauffe(r), o = objet(8), cam = new THREE.PerspectiveCamera(), sc = new THREE.Scene();
  assert.strictEqual(matieresDe(o).size, 8); assert.strictEqual([...matieresDe(o)].flatMap(peinturesDe).length, 8);
  let fini = false; const p = c.objet(o, cam, sc); assert.ok(p); p!.then(() => { fini = true; });
  await new Promise(k => setTimeout(k, 150)); assert.strictEqual(envois.length, 8);
  for (const i of new Set(envois)) assert.ok(envois.filter(e => e === i).length <= 2, 'jamais tout dans la même image');
  assert.ok(!fini, 'attend que les effets soient fabriqués'); pret = true; await p; assert.ok(fini);
  assert.strictEqual(c.objet(o, cam, sc), null, 'déjà prêt : montré tout de suite');
});
