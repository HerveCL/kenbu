import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import { toWorld, toAxial, TOP, WATER_Y, markY, placeDuel, cacheParArbre } from '../src/ui/hexmath';
import { decide } from '../src/ui/pick';

test('relief 3D : chaque case se retrouve depuis sa position, même en touchant près du bord', () => {
  S.setSize(5);
  S.CELLS.forEach(c => {
    const w = toWorld(c.q, c.r);
    for (let a = 0; a < 6; a++) for (const d of [0, 0.4, 0.8]) {
      const h = toAxial(w.x + Math.cos(a) * d, w.z + Math.sin(a) * d);
      assert.deepStrictEqual(h, { q: c.q, r: c.r });
    }
  });
});

test('relief 3D : colline au-dessus de la plaine, marais creusé, marques jamais sous l\'eau', () => {
  assert.ok(TOP.colline > TOP.plaine && TOP.plaine > TOP.riziere);
  assert.ok(TOP.riziere < WATER_Y, 'les pions ont les pieds dans l\'eau du marais');
  (['plaine', 'bambou', 'colline', 'riziere'] as const).forEach(t => assert.ok(markY(t) > Math.max(TOP[t], WATER_Y)));
});

test('attaque : attaquant et défenseur face à face, chacun de son côté du bord, sans se chevaucher ni rétrécir', () => {
  const D = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([q, r]) => { const w = toWorld(q, r); return { x: w.x * 1.2, z: w.z }; });
  for (const s of D) {
    const l = Math.hypot(s.x, s.z), le = (o: { dx: number; dz: number }) => (o.dx * s.x + o.dz * s.z) / l;
    const a = placeDuel(true, s), d = placeDuel(false, s);
    assert.ok(le(a) > l / 2 && le(a) < l * 0.75, 'attaquant juste derrière le bord, de son côté');
    assert.ok(le(d) < 0 && le(d) > -0.4, 'défenseur dans sa case');
    assert.ok(le(a) - le(d) > 1.2, 'deux cavaliers (1,3 de long) nez à nez, sans se traverser');
  }
  const [a, b] = [0, 1].map(k => placeDuel(true, D[0], k, 2)); // deux attaquants venus du même côté : côte à côte
  assert.ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) > 0.5);
});

test('arbres : seuls ceux qui sont entre la caméra et le pion s\'effacent', () => {
  const vue = { x: 0, z: 1 }, arbre = { x: 0, z: 0, h: 1.4, l: 0.8 };
  assert.ok(cacheParArbre(arbre, { x: 0.2, z: -0.8 }, vue, 1.19), 'pion juste derrière');
  assert.ok(!cacheParArbre(arbre, { x: 0, z: 0.7 }, vue, 1.19), 'pion devant l\'arbre (même case)');
  assert.ok(!cacheParArbre(arbre, { x: 0, z: -2.2 }, vue, 1.19), 'pion trop loin derrière');
  assert.ok(!cacheParArbre(arbre, { x: 1.5, z: -0.8 }, vue, 1.19), 'pion à côté');
  assert.ok(cacheParArbre(arbre, { x: -0.8, z: 0 }, { x: 1, z: 0 }, 1.19), 'suit la caméra quand on la tourne');
});

function playing() {
  const g = S.newGame({ seed: 5, terrain: false });
  S.addUnit(g, 0, 'soldat', 'katana', 0, 4); S.addUnit(g, 0, 'roi', 'katana', 1, 3); S.addUnit(g, 1, 'soldat', 'katana', 0, -4);
  g.phase = 'play'; g.turn = 0;
  return g;
}

test('toucher : sélectionner, déplacer, désélectionner (même règle en 2D et en 3D)', () => {
  const g = playing();
  assert.deepStrictEqual(decide(g, null, 1, null), { kind: 'select', id: 1 });
  const mv = decide(g, 1, null, { q: 0, r: 3 });
  assert.strictEqual(mv.kind, 'move');
  assert.deepStrictEqual(decide(g, 1, null, { q: 0, r: -1 }), { kind: 'select', id: null }, 'case hors de portée : on désélectionne');
  assert.deepStrictEqual(decide(g, 1, 2, null), { kind: 'select', id: 2 }, 'toucher un autre pion le sélectionne');
  assert.deepStrictEqual(decide(g, 1, 3, null), { kind: 'select', id: 3 }, 'pion ennemi hors de portée : on l\'examine');
});

test('toucher : un ennemi à portée est attaqué, même touché par son pion plutôt que par sa case', () => {
  const g = playing();
  const foe = g.units.find(u => u.owner === 1)!; foe.q = 0; foe.r = 2;
  const a = decide(g, 1, foe.id, null);
  assert.strictEqual(a.kind, 'move');
  if (a.kind === 'move') { assert.ok(a.attack); assert.deepStrictEqual([a.q, a.r], [0, 2]); }
});

test('toucher : pendant le tour de l\'IA on ne déplace rien, au placement on pose', () => {
  const g = playing(); g.turn = 1;
  assert.strictEqual(decide(g, 1, null, { q: 0, r: 3 }).kind, 'select');
  const p = S.newGame({ seed: 5 }); p.phase = 'placement';
  assert.deepStrictEqual(decide(p, null, null, { q: 1, r: 4 }), { kind: 'place', q: 1, r: 4 });
});

test('toucher : la case d\'un pion sélectionne ce pion (cible plus grande)', () => {
  const g = playing();
  assert.deepStrictEqual(decide(g, null, null, { q: 1, r: 3 }), { kind: 'select', id: 2 });
  assert.deepStrictEqual(decide(g, null, null, { q: 0, r: -4 }), { kind: 'select', id: 3 }, 'pion ennemi : on l\'examine');
  assert.deepStrictEqual(decide(g, null, null, { q: 0, r: 0 }), { kind: 'select', id: null });
});

test('pions : plus d\'emblème de clan, soldat sans lance, terrain « Marais » (choix d\'Hervé)', async () => {
  const { token, PICTO } = await import('../src/ui/pictos');
  for (const t of ['roi', 'cavalier', 'soldat'] as const) for (const o of [0, 1] as const) {
    const svg = token(t, o, 18);
    assert.ok(!svg.includes('#E3D7BC'), 'pastille du kamon encore présente');
    assert.strictEqual((svg.match(/<circle/g) || []).length, 2 + (PICTO[t].match(/<circle/g) || []).length, 'éléments en trop sur le pion');
  }
  assert.ok(!/V22|L20\.2 22/.test(PICTO.soldat), 'la hampe de la lance est revenue');
  const d = [...PICTO.cavalier.matchAll(/ d="([^"]*)"/g)].map(m => m[1]).join(' ');
  assert.ok(d.length > 20 && !/[QqCcSsTtAa]/.test(d), 'le cavalier doit être en lignes droites');
  assert.strictEqual(S.TERRAINS.riziere.name, 'Marais');
});

test('pions : même hauteur pour tous, rang lisible aux lignes (roi 3, cavalier 2, soldat 1)', async () => {
  const { PAWN_H, RANK_LINES, rankLineY } = await import('../src/ui/hexmath');
  assert.strictEqual(new Set(Object.values(PAWN_H)).size, 1);
  for (const t of S.TYPE_KEYS) {
    assert.strictEqual(RANK_LINES[t], S.TYPES[t].cost, t);
    const ys = rankLineY(RANK_LINES[t]);
    ys.forEach(y => assert.ok(y > 0.09 && y < 0.3, 'ligne hors de la base évasée du pion'));
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 0.065, 'lignes collées');
  }
});

test('bonus de défense (choix A d\'Hervé, 21/12/2026) : petit écusson devant les étoiles, au-dessus du pion, plus rien sur le pion', async () => {
  const { token, shieldIcon, topMarks, SHIELD, SHIELD_W } = await import('../src/ui/pictos');
  assert.ok(!token('roi', 0, 18).includes(SHIELD), 'plus de bouclier dans le pion');
  assert.ok(shieldIcon().includes(SHIELD), 'légende');
  const both = topMarks(18, 2, true);
  assert.ok(both.includes(SHIELD) && both.includes('★★'));
  assert.ok(both.indexOf(SHIELD) < both.indexOf('★'), 'écusson avant les étoiles');
  const sc = Number(/scale\(([\d.]+)\)/.exec(both)![1]) * 24, ty = Number(/translate\(([-\d.]+) ([-\d.]+)\)/.exec(both)![2]);
  assert.ok(sc <= 12, 'écusson trop grand : ' + sc);
  assert.ok(ty + sc <= -18, 'écusson pas au-dessus du pion');
  assert.ok(SHIELD_W <= 2.4, 'trait plus épais que celui des étoiles');
  assert.ok(topMarks(18, 0, true).includes(SHIELD) && !topMarks(18, 0, true).includes('★'));
  assert.strictEqual(topMarks(18, 0, false), '');
});

test('plateau allongé en relief : le socle entoure toutes les cases sans déborder exagérément', async () => {
  const { outline } = await import('../src/ui/hexmath');
  S.setSize(5, 'allonge');
  const poly = outline(S.CELLS, 1.3);
  const inside = (x: number, z: number) => poly.every((p, i) => { const n = poly[(i + 1) % poly.length]; return (n.x - p.x) * (z - p.z) - (n.z - p.z) * (x - p.x) >= -1e-9; })
    || poly.every((p, i) => { const n = poly[(i + 1) % poly.length]; return (n.x - p.x) * (z - p.z) - (n.z - p.z) * (x - p.x) <= 1e-9; });
  S.CELLS.forEach(c => { const w = toWorld(c.q, c.r); for (let a = 0; a < 6; a++) assert.ok(inside(w.x + Math.cos(Math.PI / 2 + a * Math.PI / 3), w.z + Math.sin(Math.PI / 2 + a * Math.PI / 3)), 'coin de case hors du socle'); });
  const xs = poly.map(p => p.x), zs = poly.map(p => p.z);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 8 * Math.sqrt(3) + 3, 'socle trop large');
  assert.ok(Math.max(...zs) - Math.min(...zs) < 9 + 2 + 3, 'socle trop profond');
  S.setSize(5);
});
