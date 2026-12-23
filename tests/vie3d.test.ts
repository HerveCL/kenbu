// Un peu de vie sans squelette (Hervé, 18/12/2026) : élan, recul, chute, respiration ; tout revient à la pose de départ.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { pose, animPart, FX_MS, souffle, SOUFFLE_MS } from '../src/ui/vie3d';

const fig = () => { const g = new THREE.Group(), c = new THREE.Group(); c.name = 'corps'; c.scale.setScalar(1.7); g.add(c); return { g, c: animPart(g)! }; };

test("vie : l'attaquant s'élance vers l'ennemi (+z) puis revient à sa place", () => {
  const { c } = fig();
  assert.ok(pose(c, 100, 0, false, { kind: 'frappe', t0: 0 }, null) && c.position.z > 0.2 && c.rotation.x > 0.1, 'pas d\'élan');
  assert.strictEqual(pose(c, FX_MS.frappe + 1, 0, false, { kind: 'frappe', t0: 0 }, null), false);
  assert.ok(Math.abs(c.position.z) < 1e-6 && Math.abs(c.rotation.x) < 1e-6, 'pas revenu');
});

test('vie : le pion touché recule puis revient ; le coup reçu attend son départ', () => {
  const { c } = fig();
  assert.ok(pose(c, 0, 0, false, { kind: 'touche', t0: 200 }, null) && c.position.z === 0, 'recule avant le coup');
  pose(c, 200 + FX_MS.touche / 2, 0, false, { kind: 'touche', t0: 200 }, null); assert.ok(c.position.z < -0.1);
  pose(c, 200 + FX_MS.touche + 1, 0, false, { kind: 'touche', t0: 200 }, null); assert.ok(Math.abs(c.position.z) < 1e-6);
});

test('vie : le pion tué tombe à la renverse et y reste', () => {
  const { c } = fig();
  assert.strictEqual(pose(c, FX_MS.mort + 1, 0, false, { kind: 'mort', t0: 0 }, null), false);
  assert.ok(c.rotation.x < -1.2, 'pas tombé');
});

test('vie : respiration légère, marche balancée, sans déformer la figurine', () => {
  const { c } = fig(); let lo = 9, hi = 0;
  for (let t = 0; t < 4000; t += 50) { pose(c, t, 1, true, undefined, null); lo = Math.min(lo, c.scale.y); hi = Math.max(hi, c.scale.y); }
  assert.ok(hi > 1.7 && lo < 1.7 && hi / lo < 1.04, 'respiration ' + lo + ' ' + hi);
  assert.strictEqual(c.scale.x, 1.7);
  pose(c, 0, 0, false, undefined, 0.125); assert.ok(Math.abs(c.rotation.z) > 0.05, 'pas de balancement');
  pose(c, 0, 0, false, undefined, null); assert.strictEqual(c.rotation.z, 0);
});

test("arène : écart d'angle le plus court, pour se tourner vers la cible sans faire un tour complet", async () => {
  const { angleDiff } = await import('../src/ui/arena3d');
  assert.ok(Math.abs(angleDiff(0, Math.PI / 2) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(angleDiff(3, -3) - (2 * Math.PI - 6)) < 1e-9, 'passe par le côté court');
  assert.ok(Math.abs(angleDiff(-Math.PI / 2, Math.PI / 2 + 4 * Math.PI)) <= Math.PI + 1e-9);
});

test('la case du pion qui joue respire lentement, sans saut (jamais un clignotement)', () => {
  assert.ok(SOUFFLE_MS > 1000);
  assert.ok(souffle(0) < 1e-9 && souffle(SOUFFLE_MS) < 1e-9 && Math.abs(souffle(SOUFFLE_MS / 2) - 1) < 1e-9);
  for (let t = 0; t < SOUFFLE_MS; t += 1000 / 24) assert.ok(Math.abs(souffle(t + 1000 / 24) - souffle(t)) < 0.1);
});
