// Marche des pions de case en case (Hervé, 20/12/2026 : les pions sautaient d'une case à l'autre sans se tourner dans le sens de la marche).
import { test } from 'vitest';
import assert from 'node:assert';
import { appendFileSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { gridPath, walkAt, walkMs, turnToward, STEP_MS, ELAN_MS } from '../src/ui/marche';
import { buildAnimFigure, prepareAnim, type AnimCtl } from '../src/ui/anim3d';
import { AR_CASE, ARENA_PAWN } from '../src/ui/hexmath';
import type { UnitType } from '../src/engine/board';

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

// Hervé, 26/12/2026 : dans l'arène, les figurines donnaient parfois l'impression de surfer.
test('arène : jamais plus vite que son pas de croisière, même pour une seule case', () => {
  for (const n of [1, 2, 4]) {
    const w = { pts: Array.from({ length: n + 1 }, (_, i) => ({ x: i, y: 0, z: 0 })), t0: 0, step: STEP_MS, elan: ELAN_MS };
    assert.strictEqual(walkMs(w), n * STEP_MS + ELAN_MS);
    let max = 0; for (let t = 0; t < walkMs(w); t += 10) max = Math.max(max, (walkAt(w, t + 10).pos.x - walkAt(w, t).pos.x) / 10 * STEP_MS);
    assert.ok(max < 1.02, `${n} case(s) : ${max.toFixed(2)} fois la vitesse de croisière`);
    assert.ok(Math.abs(walkAt(w, walkMs(w)).pos.x - n) < 1e-6);
  }
});

const DOSSIER = 'src/assets/figurines-anim/', lire = (n: string) => prepareAnim(n, JSON.parse(readFileSync(DOSSIER + n + '.json', 'utf8')), null);
const FIGS: [string, UnitType][] = [['soldat', 'soldat'], ['monomi', 'monomi'], ['hatamoto', 'hatamoto'], ['roi', 'roi'], ['cavalier', 'cavalier']];
/** Glissade moyenne du pied qui tient le mieux au sol pendant une marche, en part du chemin fait. */
function glissade(type: UnitType, nom: string, clan: string, cases: number, avant?: (c: AnimCtl) => void) {
  const af = lire(nom + '-' + clan); if (type === 'cavalier') af.horse = lire('cheval-' + clan);
  const fig = buildAnimFigure(af, { type, owner: 0, radius: 0.4, lines: 1, lacquer: 0, top: 0, sansRond: true }), ctl = fig.userData.anim as AnimCtl, o = new THREE.Group(); o.add(fig); o.scale.setScalar(ARENA_PAWN);
  const pieds: THREE.Object3D[] = []; fig.traverse(b => { if (/^(Left|Right)ToeBase$|^(front|rear)Toe/.test(b.name) && !(type === 'cavalier' && /Base/.test(b.name))) pieds.push(b); });
  const w = { pts: Array.from({ length: cases + 1 }, (_, i) => ({ x: 0, y: 0, z: i * AR_CASE })), t0: 1000, step: STEP_MS, elan: ELAN_MS };
  for (let t = 500; t <= 1000; t += 20) { ctl.loop('idle'); ctl.update(t); if (t === 900) avant?.(ctl); }
  const P: THREE.Vector3[][] = []; for (let t = 1000; t < 1000 + walkMs(w); t += 10) { const p = walkAt(w, t); o.position.z = p.pos.z; ctl.loop('prudent'); ctl.avancer(p.steps * AR_CASE); ctl.update(t); o.updateMatrixWorld(true); P.push(pieds.map(b => b.getWorldPosition(new THREE.Vector3()))); }
  let g = 0, tot = 0;
  for (let i = 21; i < P.length; i++) { g += Math.min(...pieds.map((_, j) => Math.abs(P[i][j].z - P[i - 1][j].z))); tot += walkAt(w, 1000 + i * 10).pos.z - walkAt(w, 990 + i * 10).pos.z; }
  return g / tot;
}
test('arène : le pied posé reste au sol pendant la marche, pour chaque troupe des deux clans', () => {
  for (const clan of ['hishi', 'mitsuboshi']) for (const [nom, type] of FIGS) for (const n of [1, 3]) { const g = glissade(type, nom, clan, n); if (process.env.VOIR) appendFileSync('/tmp/gliss.txt', `${nom} ${clan} ${n} ${g.toFixed(2)}\n`); assert.ok(g < 0.3, `${nom} ${clan}, ${n} case(s) : glisse de ${Math.round(g * 100)} % du chemin`); }
});
test('arène : un pion qui part juste après un coup reçu lève les jambes, il ne glisse pas figé dans son geste', () => {
  const g = glissade('soldat', 'soldat', 'hishi', 3, c => c.play('hit'));
  assert.ok(g < 0.3, `glisse de ${Math.round(g * 100)} % du chemin`);
});
