import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';

const U = (id, owner, type, weapon, extra) => Object.assign({ id, owner, type, weapon, q: 0, r: 0, xp: 0, leftZone: true, revealed: false }, extra || {});
const combat = (att, def, terrain) => ({ q: 0, r: 0, terrain: terrain || 'plaine', att, def });

test('arène 7×7 : défenseurs en haut, attaquants en bas, obstacles jamais sur les rangées de départ, passage toujours possible', () => {
  for (const t of ['plaine', 'bambou', 'colline', 'riziere']) for (let seed = 1; seed < 40; seed++) {
    const a = A.create(combat([U(1, 0, 'soldat', 'katana'), U(2, 0, 'soldat', 'katana'), U(3, 0, 'soldat', 'katana')], [U(9, 1, 'roi', 'katana')], t), { seed });
    a.obs.forEach(k => { const y = +k.split(',')[1]; assert.ok(y >= 1 && y <= 5); });
    assert.ok(a.fighters.filter(f => f.side === 'def').every(f => f.y === 0));
    assert.ok(a.fighters.filter(f => f.side === 'att').every(f => f.y === 6));
    if (t === 'bambou') assert.ok(a.obs.size >= 5);
  }
});

test('ordre par initiative, défenseur d\'abord à égalité', () => {
  const a = A.create(combat([U(1, 0, 'cavalier', 'katana')], [U(2, 1, 'cavalier', 'katana')]), { seed: 1 });
  assert.strictEqual(a.active, 2);
  const b = A.create(combat([U(1, 0, 'soldat', 'wakizashi')], [U(2, 1, 'roi', 'katana')]), { seed: 1 });
  assert.strictEqual(b.active, 1, 'sabre court (Init 4) avant roi katana (Init 3)');
});

test('déplacement orthogonal seulement, limité au Mouvement', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(2, 1, 'soldat', 'katana')]), { seed: 1 });
  a.obs.clear();
  const f = A.fighter(a, a.active);
  const r = A.reach(a, f);
  r.forEach(c => assert.ok(Math.abs(c.x - f.x) + Math.abs(c.y - f.y) <= f.move));
  assert.ok(!r.has((f.x + 1) + ',' + (f.y + (f.y === 0 ? 1 : -1))) || f.move >= 2);
  assert.strictEqual(f.move, 2);
  assert.ok([...r.values()].some(c => Math.abs(c.x - f.x) + Math.abs(c.y - f.y) === 2));
});

test('mouvement : roi et soldat 2, cavalier 3, sabre court +1, nodachi −1, rizière −1 (cavalier −2), minimum 1', () => {
  const a = A.create(combat([U(1, 0, 'cavalier', 'katana'), U(2, 0, 'soldat', 'wakizashi'), U(3, 0, 'roi', 'nodachi')], [U(9, 1, 'soldat', 'katana')]), { seed: 1 });
  assert.deepStrictEqual([1, 2, 3].map(id => A.fighter(a, id).move), [3, 3, 1]);
  const b = A.create(combat([U(1, 0, 'cavalier', 'katana'), U(2, 0, 'soldat', 'katana')], [U(9, 1, 'soldat', 'katana')], 'riziere'), { seed: 1 });
  assert.deepStrictEqual([1, 2].map(id => A.fighter(b, id).move), [1, 1]);
});

test('attaque au contact dans les 8 directions (diagonale comprise)', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(2, 1, 'soldat', 'katana')]), { seed: 1 });
  a.obs.clear();
  const d = A.fighter(a, 2), t = A.fighter(a, 1);
  d.x = 3; d.y = 3; t.x = 4; t.y = 4;
  assert.strictEqual(A.targets(a, d).length, 1);
});

test('arc : portée 2 à 4, bloqué par les obstacles, portée max 2 en bambouseraie, 1 dégât au contact', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'yumi')], [U(2, 1, 'soldat', 'katana')]), { seed: 1 });
  a.obs.clear();
  const ar = A.fighter(a, 1), t = A.fighter(a, 2);
  ar.x = 3; ar.y = 6; t.x = 3; t.y = 2;
  assert.strictEqual(A.targets(a, ar)[0].melee, false);
  a.obs.add('3,4');
  assert.strictEqual(A.targets(a, ar).length, 0, 'obstacle bloque le tir');
  a.obs.clear(); t.y = 1; // distance 5
  assert.strictEqual(A.targets(a, ar).length, 0);
  t.y = 2; // distance 4
  assert.strictEqual(A.targets(a, ar).length, 1);
  t.y = 5;
  assert.deepStrictEqual(A.targets(a, ar)[0], { id: 2, dmg: 1, kill: false, melee: true });
  const b = A.create(combat([U(1, 0, 'soldat', 'yumi')], [U(2, 1, 'soldat', 'katana')], 'bambou'), { seed: 1 });
  b.obs.clear(); A.fighter(b, 1).x = 3; A.fighter(b, 1).y = 6; A.fighter(b, 2).x = 3; A.fighter(b, 2).y = 3;
  assert.strictEqual(A.targets(b, A.fighter(b, 1)).length, 0);
});

test('nodachi balaie deux ennemis au contact', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'katana'), U(3, 0, 'soldat', 'katana')], [U(2, 1, 'roi', 'nodachi')]), { seed: 1 });
  a.obs.clear();
  const r = A.fighter(a, 2); r.x = 3; r.y = 3;
  A.fighter(a, 1).x = 3; A.fighter(a, 1).y = 4; A.fighter(a, 3).x = 4; A.fighter(a, 3).y = 3;
  assert.strictEqual(a.active, 2);
  A.doAttack(a, 1);
  assert.ok(A.fighter(a, 1).hp < 6 && A.fighter(a, 3).hp < 6);
  assert.match(a.log[0], /balaie/);
});

function kanaboSetup(mode, blockedBehind) {
  const a = A.create(combat([U(1, 0, 'roi', 'kanabo')], [U(2, 1, 'roi', 'katana')]), { seed: 1, kanabo: mode });
  a.obs.clear();
  const k = A.fighter(a, 1), t = A.fighter(a, 2);
  k.x = 3; k.y = 4; t.x = 3; t.y = 3;
  if (blockedBehind) a.obs.add('3,2');
  a.active = 1; a.moved = true;
  A.doAttack(a, 2);
  return { a, t };
}
test('kanabō A : recul de 2 cases sans dégât de choc', () => {
  const { t } = kanaboSetup('A', false);
  assert.strictEqual(t.y, 1);
  const hp = t.hp;
  const r2 = kanaboSetup('A', true);
  assert.strictEqual(r2.t.y, 3, 'bloqué tout de suite');
  assert.strictEqual(r2.t.hp, hp, 'pas de dégât de choc');
});
test('kanabō B : recul d\'1 case, 1 PV si bloqué', () => {
  const { t } = kanaboSetup('B', false);
  assert.strictEqual(t.y, 2);
  const hp = t.hp;
  const r2 = kanaboSetup('B', true);
  assert.strictEqual(r2.t.y, 3);
  assert.strictEqual(r2.t.hp, hp - 1);
});

test('bonus de défense en zone de départ et en colline', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(2, 1, 'soldat', 'katana', { q: 0, r: -4, leftZone: false })], 'colline'), { seed: 1 });
  assert.strictEqual(A.fighter(a, 2).s.def, 3);
});

test('IA contre IA : tous les combats se terminent, résultat cohérent', () => {
  const types = ['roi', 'cavalier', 'soldat'], ws = Object.keys(S.WEAPONS), terr = ['plaine', 'bambou', 'colline', 'riziere'];
  let n = 0, attWins = 0;
  for (let i = 0; i < 300; i++) {
    const att = [], k = 1 + (i % 3);
    for (let j = 0; j < k; j++) att.push(U(10 + j, 0, types[(i + j) % 3], ws[(i * 3 + j) % 5]));
    const def = [U(1, 1, types[(i * 7) % 3], ws[(i * 11) % 5])];
    const a = A.autoResolve(A.create(combat(att, def, terr[i % 4]), { seed: i + 1, kanabo: i % 2 ? 'A' : 'B' }));
    assert.notStrictEqual(a.winner, null);
    const r = A.result(a);
    if (r.attWin) { attWins++; assert.ok(r.deadIds.includes(1)); } else assert.ok(att.every(u => r.deadIds.includes(u.id)));
    n++;
  }
  assert.ok(attWins > 0 && attWins < n);
});

test('branchement plateau : une partie complète IA contre IA avec l\'arène comme résolution', () => {
  for (const seed of [3, 8]) {
    const g = S.newGame({ seed, terrain: true }); g.kanabo = 'B';
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play';
    let guard = 0;
    while (g.winner === null && guard++ < 300) { S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r)); S.endTurn(g, A.resolver()); }
    assert.notStrictEqual(g.winner, null);
  }
});

test('pas de contact au premier tour : un cavalier ne peut pas frapper dès sa première action', () => {
  const a = A.create(combat([U(1, 0, 'cavalier', 'wakizashi')], [U(2, 1, 'soldat', 'kanabo')]), { seed: 1 });
  a.obs.clear();
  const f = A.fighter(a, 1);
  assert.strictEqual(a.active, 1);
  assert.ok([...A.reach(a, f).values()].every(c => A.targets(a, f, c).length === 0));
});

test('frise : l\'ordre commence par le pion actif, et se vide quand le combat est fini', () => {
  const mk = (id: number, owner: S.Player, type: S.UnitType) => ({ id, owner, type, weapon: 'katana', q: 0, r: 0, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }) as S.Unit;
  const st = A.create({ q: 0, r: 0, terrain: 'plaine', att: [mk(1, 0, 'cavalier')], def: [mk(2, 1, 'soldat')] }, { seed: 3 });
  const o = A.turnOrder(st);
  assert.strictEqual(o.now[0], st.active);
  assert.strictEqual(o.next.length, 2);
  A.autoResolve(st);
  assert.deepStrictEqual(A.turnOrder(st).now, []);
});

test('déroulé lisible : « ton … » pour tes pions, « le … ennemi » pour ceux de l\'IA, jamais attaquant / défenseur', () => {
  const mk = (id: number, owner: S.Player, type: S.UnitType) => ({ id, owner, type, weapon: 'katana', q: 0, r: 0, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }) as S.Unit;
  const st = A.create({ q: 0, r: 0, terrain: 'plaine', att: [mk(1, 0, 'cavalier')], def: [mk(2, 1, 'roi')] }, { seed: 4 });
  A.autoResolve(st);
  assert.ok(st.log.length > 0);
  st.log.filter(l => / frappe /.test(l)).forEach(l => assert.match(l, /^(Ton cavalier frappe le roi ennemi|Le roi ennemi frappe ton cavalier)/, l));
  assert.ok(!st.log.some(l => /attaquant|défenseur/.test(l)));
});
