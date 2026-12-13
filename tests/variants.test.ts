import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';

// petit plateau de test sur l'hexagone : attaquant 0 en (0,1) qui attaque (0,0) ; voisins de (0,0) pour les renforts
function setup(rules: S.Variants) {
  const g = S.newGame({ seed: 1, terrain: false }); g.rules = rules; g.phase = 'play'; g.turn = 0;
  const mk = (owner: S.Player, type: S.UnitType, q: number, r: number) => { const u = { id: g.nextId++, owner, type, weapon: 'katana' as S.WeaponKey, q, r, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }; g.units.push(u); return u; };
  return { g, mk };
}

test('renforts : les pions collés à la case attaquée se joignent au combat, des deux camps', () => {
  const { g, mk } = setup({ renfort: true });
  const a = mk(0, 'soldat', 0, 1), friend = mk(0, 'cavalier', 1, 0), d = mk(1, 'soldat', 0, 0), foeFriend = mk(1, 'roi', -1, 0);
  mk(1, 'soldat', 3, -3); // loin : ne vient pas
  S.move(g, a.id, 0, 0);
  const [c] = S.combatsPending(g);
  assert.deepStrictEqual(c.att.map(u => u.id).sort(), [a.id, friend.id].sort());
  assert.deepStrictEqual(c.def.map(u => u.id).sort(), [d.id, foeFriend.id].sort());
  g.movesLeft = 0; // le reste du tour n'importe pas ici
  const rep = S.endTurn(g);
  assert.strictEqual(rep[0].attackers.length + rep[0].defenders.length, 4);
  const f = g.units.find(u => u.id === friend.id);
  if (f) assert.deepStrictEqual([f.q, f.r], [1, 0], 'le renfort reste sur sa case');
});

test('renforts : sans la règle, combat de la case seulement ; 3 par camp au plus ; un pion ne rejoint qu\'un combat', () => {
  const off = setup({});
  const a0 = off.mk(0, 'soldat', 0, 1); off.mk(0, 'soldat', 1, 0); off.mk(1, 'soldat', 0, 0);
  S.move(off.g, a0.id, 0, 0);
  assert.strictEqual(S.combatsPending(off.g)[0].att.length, 1);

  const { g, mk } = setup({ renfort: true });
  const a = mk(0, 'soldat', 0, 1); mk(1, 'soldat', 0, 0);
  [[1, 0], [1, -1], [0, -1], [-1, 0]].forEach(([q, r]) => mk(0, 'soldat', q, r)); // 4 alliés autour
  S.move(g, a.id, 0, 0);
  assert.strictEqual(S.combatsPending(g)[0].att.length, 3, '3 attaquants au plus');

  // deux combats côte à côte : le pion entre les deux n'est compté qu'une fois
  const t = setup({ renfort: true });
  const x = t.mk(0, 'soldat', 0, 2), y = t.mk(0, 'soldat', 2, 1);
  t.mk(1, 'soldat', 0, 1); t.mk(1, 'soldat', 2, 0); const mid = t.mk(0, 'roi', 1, 1);
  t.g.movesLeft = 3; S.move(t.g, x.id, 0, 1); S.move(t.g, y.id, 2, 0);
  const all = S.combatsPending(t.g).flatMap(c => c.att.concat(c.def)).filter(u => u.id === mid.id);
  assert.strictEqual(all.length, 1);
});

test('désengagement : quitter une case collée à un ennemi coûte 1 point de plus', () => {
  const free = setup({}), eng = setup({ engage: true });
  for (const t of [free, eng]) { t.mk(0, 'soldat', 0, 0); t.mk(1, 'soldat', 0, -1); }
  const d = (t: typeof free) => S.reachable(t.g, t.g.units[0]).get(S.key(0, 1))!.cost;
  assert.strictEqual(d(free), 1);
  assert.strictEqual(d(eng), 2);
});

test('bonus de nombre : +1 en Attaque par allié en plus (résolution automatique)', () => {
  const mk = (id: number, owner: S.Player) => ({ id, owner, type: 'soldat', weapon: 'katana', q: 0, r: 0, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }) as S.Unit;
  const a = S.simulate([mk(1, 0), mk(2, 0)], [mk(3, 1)], 'plaine', { nombre: true });
  const b = S.simulate([mk(1, 0), mk(2, 0)], [mk(3, 1)], 'plaine');
  assert.strictEqual(a.fighters[0].s.att, b.fighters[0].s.att + 1);
  assert.strictEqual(a.fighters[2].s.att, b.fighters[2].s.att, 'le défenseur seul ne gagne rien');
});

test('renforts : l\'IA joue des parties complètes sur les deux plateaux, et les mêlées à 3 pions ou plus deviennent courantes', () => {
  let fights = 0, multi = 0;
  for (const shape of ['hex', 'allonge'] as S.BoardShape[]) for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = S.newGame({ seed, terrain: true, shape }); g.rules = { renfort: true };
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play';
    let guard = 0;
    while (g.winner === null && guard++ < 300) {
      S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r));
      assert.ok(S.canEndTurn(g));
      const pend = S.combatsPending(g); fights += pend.length; multi += pend.filter(c => c.att.length + c.def.length >= 3).length;
      S.endTurn(g);
    }
    assert.notStrictEqual(g.winner, null, shape + ' seed ' + seed);
  }
  assert.ok(multi / fights > 0.3, `mêlées : ${multi} sur ${fights} combats`);
}, 120000);

test('sans retour : un pion ne revient pas sur une case quittée pendant le tour, et repart à neuf au tour suivant', () => {
  const free = setup({}), nb = setup({ noBack: true });
  for (const t of [free, nb]) { const u = t.mk(0, 'soldat', 0, 0); t.mk(1, 'soldat', 3, -3); S.move(t.g, u.id, 1, 0); }
  assert.ok(S.reachable(free.g, free.g.units[0]).has(S.key(0, 0)), 'règle actuelle : aller-retour permis');
  assert.ok(!S.reachable(nb.g, nb.g.units[0]).has(S.key(0, 0)), 'aller-retour interdit');
  assert.ok(S.reachable(nb.g, nb.g.units[0]).size > 0, 'il peut encore aller ailleurs');
  nb.g.movesLeft = 0; S.endTurn(nb.g); nb.g.turn = 0; nb.g.movesLeft = 3;
  assert.ok(S.reachable(nb.g, nb.g.units[0]).has(S.key(0, 0)), 'au tour suivant il peut revenir');
});

test('sans retour : l\'IA joue des parties complètes sans jamais faire d\'aller-retour', () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = S.newGame({ seed, terrain: true, shape: 'allonge' }); g.rules = { renfort: true, noBack: true };
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play';
    let guard = 0;
    while (g.winner === null && guard++ < 300) {
      const start = new Map(g.units.map(u => [u.id, S.key(u.q, u.r)]));
      const plan = S.aiPlan(g);
      plan.forEach(p => S.move(g, p.id, p.q, p.r));
      assert.ok(S.canEndTurn(g));
      plan.forEach(p => { const u = g.units.find(x => x.id === p.id); if (u && u.moved) assert.notStrictEqual(S.key(u.q, u.r), start.get(u.id), 'retour à la case de départ seed ' + seed); });
      S.endTurn(g);
    }
    assert.notStrictEqual(g.winner, null);
  }
}, 120000);

test('finir ailleurs : un pion ne peut pas revenir sur sa case de départ du tour, mais les petites boucles restent possibles', () => {
  const t = setup({ noHome: true });
  const u = t.mk(0, 'soldat', 0, 0); t.mk(1, 'soldat', 3, -3);
  S.move(t.g, u.id, 1, 0);
  assert.ok(!S.reachable(t.g, u).has(S.key(0, 0)));
  S.move(t.g, u.id, 1, -1);
  assert.ok(S.reachable(t.g, u).has(S.key(1, 0)), 'revenir sur une case intermédiaire reste permis');
});
