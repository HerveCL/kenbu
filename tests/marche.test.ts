// Marche des pions de case en case (Hervé, 20/12/2026 : les pions sautaient d'une case à l'autre sans se tourner dans le sens de la marche).
import { test } from 'vitest';
import assert from 'node:assert';
import { gridPath, walkAt, walkMs, turnToward, STEP_MS } from '../src/ui/marche';

type C = { x: number; y: number };
const k = (c: C) => c.x + ',' + c.y, around = (c: C) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy })).filter(n => n.x >= 0 && n.y >= 0 && n.x < 6 && n.y < 8);

test('chemin : contourne un obstacle, case par case, sans diagonale', () => {
  const obs = new Set(['1,1']), p = gridPath<C>({ x: 0, y: 1 }, { x: 2, y: 1 }, k, around, c => (obs.has(k(c)) ? Infinity : 1));
  assert.strictEqual(p.length, 5, JSON.stringify(p));
  assert.ok(!p.some(c => obs.has(k(c))));
  for (let i = 1; i < p.length; i++) assert.strictEqual(Math.abs(p[i].x - p[i - 1].x) + Math.abs(p[i].y - p[i - 1].y), 1);
  assert.deepStrictEqual(gridPath<C>({ x: 3, y: 3 }, { x: 3, y: 3 }, k, around, () => 1), [{ x: 3, y: 3 }]);
});

test('chemin : la case d\'arrivée est toujours accessible (ennemi attaqué), et un coût plus fort est évité', () => {
  const p = gridPath<C>({ x: 0, y: 0 }, { x: 2, y: 0 }, k, around, c => (k(c) === '2,0' ? Infinity : k(c) === '1,0' ? 5 : 1));
  assert.deepStrictEqual(p[p.length - 1], { x: 2, y: 0 });
  assert.ok(!p.some(c => k(c) === '1,0'), 'case chère traversée');
});

test('marche : passe par le centre de chaque case, plus lente qu\'avant (380 ms pour tout le trajet), regarde vers la case suivante', () => {
  const pts = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 1 }], w = { pts, t0: 0, step: STEP_MS };
  assert.ok(STEP_MS >= 450 && walkMs(w) === 2 * STEP_MS);
  const mid = walkAt(w, walkMs(w) / 2);
  assert.ok(Math.abs(mid.pos.x - 1) < 0.02 && Math.abs(mid.pos.z) < 0.02, 'pas au centre de la case du milieu ' + JSON.stringify(mid.pos));
  assert.ok(Math.abs(walkAt(w, 100).yaw! - Math.PI / 2) < 1e-6, 'premier pas vers +x');
  assert.ok(Math.abs(walkAt(w, walkMs(w) - 100).yaw!) < 1e-6, 'second pas vers +z');
  assert.ok(walkAt(w, walkMs(w)).done && !walkAt(w, walkMs(w) - 1).done);
  // vitesse régulière au milieu, départ et arrivée en douceur
  const v = (t: number) => Math.hypot(walkAt(w, t + 10).pos.x - walkAt(w, t).pos.x, walkAt(w, t + 10).pos.z - walkAt(w, t).pos.z);
  assert.ok(v(0) < v(walkMs(w) / 2) / 3 && v(walkMs(w) - 11) < v(walkMs(w) / 2) / 3);
  let prev = -1; for (let t = 0; t <= walkMs(w); t += 20) { const s = walkAt(w, t).steps; assert.ok(s >= prev - 1e-9); prev = s; }
});

test('tourner : par le plus court, sans dépasser', () => {
  assert.ok(Math.abs(turnToward(3, -3, 0.1) - 3.1) < 1e-9, 'tourne par le plus court (à travers π)');
  assert.strictEqual(turnToward(0, 0.05, 0.1), 0.05);
});
