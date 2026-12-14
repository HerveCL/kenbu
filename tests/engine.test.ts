import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';

function game(opts) { const g = S.newGame(Object.assign({ seed: 5, terrain: false }, opts)); g.phase = 'play'; return g; }

test('plateau de 5 cases de côté : 61 cases, zones de 11 cases, 39 neutres', () => {
  assert.strictEqual(S.CELLS.length, 61);
  assert.strictEqual(S.CELLS.filter(c => S.zoneOf(c.q, c.r) === 0).length, 11);
  assert.strictEqual(S.CELLS.filter(c => S.zoneOf(c.q, c.r) === 1).length, 11);
  assert.strictEqual(S.CELLS.filter(c => S.zoneOf(c.q, c.r) === -1).length, 39);
});

test('terrains seulement en zone neutre et symétriques', () => {
  const t = S.makeTerrain(42, true);
  let special = 0;
  S.CELLS.forEach(c => {
    const k = t[S.key(c.q, c.r)];
    if (S.zoneOf(c.q, c.r) !== -1) assert.strictEqual(k, 'plaine');
    assert.strictEqual(k, t[S.key(-c.q, -c.r)]);
    if (k !== 'plaine') special++;
  });
  assert.ok(special > 4);
});

test('coût du clan : 6 points', () => {
  assert.strictEqual(S.clanCost(['roi', 'cavalier', 'soldat']), 6);
  assert.strictEqual(S.clanCost(['soldat', 'soldat', 'soldat', 'soldat', 'soldat', 'soldat']), 6);
  const rand = S.rng(3);
  for (let i = 0; i < 50; i++) assert.strictEqual(S.clanCost(S.randomClan(rand).map(c => c.type)), 6);
});

test('placement interdit hors zone de départ', () => {
  const g = game();
  assert.throws(() => S.addUnit(g, 0, 'soldat', 'katana', 0, 0));
  S.addUnit(g, 0, 'soldat', 'katana', 0, 4);
  assert.throws(() => S.addUnit(g, 0, 'soldat', 'katana', 0, 4));
});

test('3 mouvements obligatoires : fin de tour impossible avant', () => {
  const g = game();
  const a = S.addUnit(g, 0, 'soldat', 'katana', 0, 4);
  S.addUnit(g, 1, 'soldat', 'katana', 0, -4);
  assert.strictEqual(S.canEndTurn(g), false);
  S.move(g, a.id, 0, 3);
  assert.strictEqual(g.movesLeft, 2);
  assert.throws(() => S.endTurn(g));
  S.move(g, a.id, 0, 1);
  assert.strictEqual(g.movesLeft, 0);
  assert.strictEqual(S.canEndTurn(g), true);
  S.endTurn(g);
  assert.strictEqual(g.turn, 1);
});

test('bonus de défense perdu définitivement en quittant la zone', () => {
  const g = game();
  const a = S.addUnit(g, 0, 'soldat', 'katana', 0, 4);
  S.addUnit(g, 1, 'roi', 'katana', 0, -4);
  S.move(g, a.id, 0, 2); // sort de la zone
  assert.strictEqual(a.leftZone, true);
  S.move(g, a.id, 0, 3); // revient
  assert.strictEqual(a.leftZone, true);
});

test('le terrain bambou coûte 2 points', () => {
  const g = game();
  g.terrain[S.key(0, 2)] = 'bambou';
  const a = S.addUnit(g, 0, 'soldat', 'katana', 0, 3);
  S.addUnit(g, 1, 'soldat', 'katana', 0, -4);
  assert.strictEqual(S.reachable(g, a).get(S.key(0, 2)).cost, 2);
});

test('impossible de traverser un ennemi ; entrer sur sa case = attaque', () => {
  const g = game();
  const a = S.addUnit(g, 0, 'roi', 'katana', 0, 4);
  g.units.push({ id: 80, owner: 1, type: 'soldat', weapon: 'katana', q: 0, r: 3, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 });
  const reach = S.reachable(g, a);
  assert.strictEqual(reach.get(S.key(0, 3)).attack, true);
  S.move(g, a.id, 0, 3);
  assert.strictEqual(a.attacking, true);
  assert.strictEqual(S.reachable(g, a).size, 0, 'un pion qui attaque ne bouge plus');
});

test('au plus 3 attaquants sur une même case', () => {
  const g = game();
  g.units.push({ id: 90, owner: 1, type: 'roi', weapon: 'katana', q: 0, r: 0, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 });
  const ids = [[1, -1], [-1, 1], [1, 0], [-1, 0]].map(([q, r], i) => { const u = { id: i + 1, owner: 0, type: 'soldat', weapon: 'katana', q, r, xp: 0, leftZone: true, attacking: false, moved: 0 }; g.units.push(u); return u; });
  S.move(g, 1, 0, 0); S.move(g, 2, 0, 0); S.move(g, 3, 0, 0);
  assert.strictEqual(S.reachable(g, ids[3]).has(S.key(0, 0)), false);
});

test('combat : 3 soldats battent un roi isolé, le roi bat un soldat seul', () => {
  const mk = (id, owner, type, q, r) => ({ id, owner, type, weapon: 'katana', q, r, xp: 0, leftZone: true });
  const roi = mk(1, 1, 'roi', 0, 0);
  assert.strictEqual(S.simulate([mk(2, 0, 'soldat', 0, 0), mk(3, 0, 'soldat', 0, 0), mk(4, 0, 'soldat', 0, 0)], [roi], 'plaine').attWin, true);
  assert.strictEqual(S.simulate([mk(2, 0, 'soldat', 0, 0)], [roi], 'plaine').attWin, false);
});

test('combat déterministe, ordre par initiative', () => {
  const mk = (id, owner, type, w) => ({ id, owner, type, weapon: w, q: 0, r: 0, xp: 0, leftZone: true });
  const r1 = S.simulate([mk(1, 0, 'cavalier', 'katana')], [mk(2, 1, 'cavalier', 'katana')], 'plaine');
  const r2 = S.simulate([mk(1, 0, 'cavalier', 'katana')], [mk(2, 1, 'cavalier', 'katana')], 'plaine');
  assert.deepStrictEqual(r1.log, r2.log);
  // à initiative égale, le défenseur frappe en premier à chaque round : il gagne le duel miroir, et les camps alternent
  assert.match(r1.log[0], /^Le kiba-musha ennemi/); // le défenseur (IA) frappe d'abord
  assert.strictEqual(r1.attWin, false);
  const sides = r1.log.map(l => l.startsWith('Ton ') ? 'A' : 'D').join('');
  assert.ok(!sides.includes('DD'), sides);
});

test('sabre court +1 dégât en bambouseraie, nodachi -1', () => {
  assert.strictEqual(S.stats({ type: 'soldat', weapon: 'wakizashi', xp: 0 }, 'bambou').dmg, 3);
  assert.strictEqual(S.stats({ type: 'soldat', weapon: 'nodachi', xp: 0 }, 'bambou').dmg, 3);
  assert.strictEqual(S.stats({ type: 'soldat', weapon: 'nodachi', xp: 0 }, 'plaine').dmg, 4);
});

test('fin de tour : combat résolu, XP gagnée, armes révélées, victoire', () => {
  const g = game();
  const a = S.addUnit(g, 0, 'roi', 'katana', 0, 4);
  g.units.push({ id: 50, owner: 1, type: 'soldat', weapon: 'yumi', q: 0, r: 3, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 });
  S.move(g, a.id, 0, 3);
  // il reste 2 points mais le seul pion attaque : fin de tour autorisée
  assert.strictEqual(S.canEndTurn(g), true);
  const rep = S.endTurn(g);
  assert.strictEqual(rep.length, 1);
  assert.strictEqual(g.winner, 0);
  assert.strictEqual(a.xp, 2);
  assert.strictEqual(a.revealed, true);
});

test('dernier pion bloqué : il doit attaquer', () => {
  const g = game();
  const a = S.addUnit(g, 0, 'soldat', 'katana', 0, 4); // coin bas : voisins (1,3) (0,3) (-1,4) (1,4)? on bloque tous
  S.neighbors(0, 4).forEach((n, i) => g.units.push({ id: 100 + i, owner: 1, type: 'soldat', weapon: 'katana', q: n.q, r: n.r, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 }));
  const reach = [...S.reachable(g, a).values()];
  assert.ok(reach.length > 0 && reach.every(d => d.attack));
  assert.strictEqual(S.canEndTurn(g), false);
});

test('partie nulle après 30 tours sans combat', () => {
  const g = game();
  const a = S.addUnit(g, 0, 'soldat', 'katana', 0, 4);
  const b = S.addUnit(g, 1, 'soldat', 'katana', 0, -4);
  for (let i = 0; i < 30; i++) {
    const u = g.turn === 0 ? a : b; const back = g.turn === 0 ? 4 : -4; const step = g.turn === 0 ? 3 : -3;
    S.move(g, u.id, 0, step); S.move(g, u.id, 0, back); S.move(g, u.id, 0, step);
    S.endTurn(g);
    if (g.winner !== null) break;
    // replace pour le tour suivant
    u.r = back;
  }
  assert.strictEqual(g.draw, true);
});

test('IA : utilise ses 3 points, attaque une cible facile, ne se suicide pas', () => {
  const g = game({ first: 1 });
  S.addUnit(g, 1, 'roi', 'katana', 0, -4);
  S.addUnit(g, 1, 'cavalier', 'katana', 1, -4);
  g.units.push({ id: 70, owner: 0, type: 'soldat', weapon: 'katana', q: 0, r: -2, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 });
  const plan = S.aiPlan(g);
  plan.forEach(p => S.move(g, p.id, p.q, p.r));
  assert.ok(S.canEndTurn(g));
  S.endTurn(g);
  assert.strictEqual(g.units.filter(u => u.owner === 0).length, 0, 'le soldat isolé est éliminé');
});

test('IA : joue une partie complète contre elle-même sans erreur', () => {
  for (const seed of [1, 2, 3, 7, 11]) {
    const g = S.newGame({ seed, terrain: true });
    const rand = S.rng(seed);
    S.autoPlace(g, 0, S.randomClan(rand), rand);
    S.autoPlace(g, 1, S.randomClan(rand), rand);
    g.phase = 'play';
    let guard = 0;
    while (g.winner === null && guard++ < 200) {
      S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r));
      assert.ok(S.canEndTurn(g), 'plan incomplet seed ' + seed);
      S.endTurn(g);
    }
    assert.notStrictEqual(g.winner, null, 'partie terminée seed ' + seed);
  }
}, 60000); // 5 parties IA complètes : ~4 s, trop près de la limite de 5 s quand les tests tournent en parallèle

test('le plus rapide frappe en premier : sabre court (+2 Init) devance le katana', () => {
  const mk = (id, owner, w) => ({ id, owner, type: 'soldat', weapon: w, q: 0, r: 0, xp: 0, leftZone: true });
  const r = S.simulate([mk(1, 0, 'wakizashi')], [mk(2, 1, 'katana')], 'plaine');
  assert.match(r.log[0], /^Ton ashigaru/); // l'attaquant (joueur) frappe d'abord
});

test('journal lisible : le nodachi touche deux cibles en une seule ligne, les tirs sont signalés', () => {
  const mk = (id, owner, type, w) => ({ id, owner, type, weapon: w, q: 0, r: 0, xp: 0, leftZone: true });
  const r = S.simulate([mk(1, 0, 'soldat', 'katana'), mk(2, 0, 'cavalier', 'katana')], [mk(3, 1, 'cavalier', 'nodachi')], 'plaine');
  assert.ok(r.log.some(l => /balaie d'un seul coup de nodachi .* et /.test(l)), r.log.join('\n'));
  const b = S.simulate([mk(1, 0, 'soldat', 'katana')], [mk(3, 1, 'cavalier', 'yumi')], 'plaine');
  assert.match(b.log[0], /tire à l'arc avant le contact/);
});

test("tirs d'arc avant le contact : plaine 1, colline 2, rizière 2, bambouseraie 0", () => {
  assert.deepStrictEqual(['plaine', 'colline', 'riziere', 'bambou'].map(t => S.TERRAINS[t].volleys), [1, 2, 2, 0]);
});

test('plateau de 4 cases de côté : 37 cases, zones de 9, 19 neutres, partie IA complète', () => {
  const g = S.newGame({ seed: 9, terrain: true, size: 4 });
  assert.strictEqual(S.CELLS.length, 37);
  assert.strictEqual(S.CELLS.filter(c => S.zoneOf(c.q, c.r) === 0).length, 9);
  assert.strictEqual(S.CELLS.filter(c => S.zoneOf(c.q, c.r) === -1).length, 19);
  const rand = S.rng(9);
  S.autoPlace(g, 0, [{ type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'yumi' }, { type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'kanabo' }, { type: 'soldat', weapon: 'katana' }], rand);
  S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play';
  let guard = 0;
  while (g.winner === null && guard++ < 300) { S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r)); S.endTurn(g); }
  assert.notStrictEqual(g.winner, null);
  S.newGame({ seed: 1 });
  assert.strictEqual(S.CELLS.length, 61, 'retour à 5 cases de côté');
});

test('bilan de fin de partie : les pions tombés gardent leur camp, leur type et le nom du chef', () => {
  const g = game();
  const u = S.addUnit(g, 0, 'soldat', 'katana', 0, 4, { name: 'Ren' });
  S.applyCombat(g, { q: u.q, r: u.r, terrain: 'plaine', att: [u], def: [] }, { attWin: false, deadIds: [u.id], kills: {}, log: [] });
  assert.deepStrictEqual(g.fallen, [{ owner: 0, type: 'soldat', name: 'Ren' }]);
  assert.strictEqual(g.units.length, 0);
});
