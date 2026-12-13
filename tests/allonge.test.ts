import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';

// Numérotation de l'image d'Hervé : rangées de haut en bas, cases de gauche à droite, de 1 à 44.
function numbered() {
  S.setSize(5, 'allonge');
  return S.CELLS.slice().sort((a, b) => (a.r - b.r) || (a.q - b.q));
}
const RED = [6, 12, 13, 19, 20, 27, 28, 34], BLUE = [11, 17, 18, 25, 26, 32, 33, 39];

test('plateau allongé : 44 cases en rangées de 5, 6, 7, 8, 7, 6, 5', () => {
  const cells = numbered();
  assert.strictEqual(cells.length, 44);
  const rows = [-3, -2, -1, 0, 1, 2, 3].map(r => cells.filter(c => c.r === r).length);
  assert.deepStrictEqual(rows, [5, 6, 7, 8, 7, 6, 5]);
  S.setSize(5);
  assert.strictEqual(S.CELLS.length, 61, 'retour au plateau de 61 cases');
});

test('plateau allongé : 4 faces de 4 cases et 2 faces de 5 ', () => {
  const cells = numbered();
  const n = (i: number) => cells[i - 1];
  const line = (from: number, to: number) => S.dist(n(from), n(to)) + 1;
  // haut 1→5, bas 40→44 : 5 cases ; côtés 5→26, 26→44, 40→19, 19→1 : 4 cases
  assert.strictEqual(line(1, 5), 5);
  assert.strictEqual(line(40, 44), 5);
  assert.deepStrictEqual([line(5, 26), line(26, 44), line(40, 19), line(19, 1)], [4, 4, 4, 4]);
});

test('plateau allongé : zones de départ de l\'image (rouge à gauche, bleu à droite, 8 cases chacune)', () => {
  const cells = numbered();
  const of = (p: number) => cells.map((c, i) => (S.zoneOf(c.q, c.r) === p ? i + 1 : 0)).filter(Boolean);
  assert.deepStrictEqual(of(0), RED);
  assert.deepStrictEqual(of(1), BLUE);
  assert.strictEqual(of(-1).length, 44 - 16);
});

test('plateau allongé : terrains en miroir, jamais dans les zones de départ, symétrie sans case centrale', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = S.newGame({ seed, terrain: true, shape: 'allonge' });
    assert.strictEqual(g.shape, 'allonge');
    S.CELLS.forEach(c => {
      const m = S.mirror(c.q, c.r);
      assert.ok(S.inBoard(m.q, m.r), 'le miroir reste sur le plateau');
      assert.notDeepStrictEqual(m, { q: c.q, r: c.r }, 'pas de case centrale');
      assert.strictEqual(g.terrain[S.key(c.q, c.r)], g.terrain[S.key(m.q, m.r)], 'seed ' + seed);
      if (S.zoneOf(c.q, c.r) !== -1) assert.strictEqual(g.terrain[S.key(c.q, c.r)], 'plaine');
      if (S.zoneOf(c.q, c.r) === 0) assert.strictEqual(S.zoneOf(m.q, m.r), 1, 'la zone rouge est le miroir de la bleue');
    });
  }
});

test('plateau allongé : placement auto en première ligne, au centre d\'abord', () => {
  const g = S.newGame({ seed: 3, terrain: false, shape: 'allonge' });
  S.autoPlace(g, 0, [{ type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }]);
  const cells = numbered();
  const idx = g.units.map(u => cells.findIndex(c => c.q === u.q && c.r === u.r) + 1).sort((a, b) => a - b);
  // 13 et 28 avancent d'une demi-case de plus que 20 (rangées décalées) : ce sont les plus proches de l'adversaire
  assert.deepStrictEqual(idx, [13, 28]);
});

test('plateau allongé : une partie se sauvegarde et se recharge sur la bonne forme', () => {
  const g = S.newGame({ seed: 5, shape: 'allonge' });
  const back = JSON.parse(JSON.stringify(g));
  S.setSize(5);
  S.useGame(back);
  assert.strictEqual(S.CELLS.length, 44);
  S.useGame({ size: 5 }); // ancienne sauvegarde sans forme
  assert.strictEqual(S.CELLS.length, 61);
});

/** Parties IA contre IA : renvoie le nombre de combats et de combats à plusieurs pions. */
function playMany(shape: S.BoardShape, seeds: number[]) {
  let fights = 0, multi = 0, turns = 0, done = 0;
  for (const seed of seeds) {
    const g = S.newGame({ seed, terrain: true, shape });
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand);
    S.autoPlace(g, 1, S.randomClan(rand), rand);
    g.phase = 'play';
    let guard = 0;
    while (g.winner === null && guard++ < 200) {
      S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r));
      assert.ok(S.canEndTurn(g), 'plan incomplet seed ' + seed);
      const pend = S.combatsPending(g);
      fights += pend.length; multi += pend.filter(c => c.att.length + c.def.length >= 3).length;
      S.endTurn(g);
    }
    turns += g.turnCount; if (g.winner !== null) done++;
  }
  return { fights, multi, turns, done };
}

test('plateau allongé : l\'IA joue des parties complètes contre elle-même', () => {
  const seeds = [1, 2, 3, 7, 11, 13];
  const r = playMany('allonge', seeds);
  assert.strictEqual(r.done, seeds.length, 'toutes les parties se terminent');
  assert.ok(r.fights > 0);
});
