import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';

const U = (id, owner, type, weapon, extra) => Object.assign({ id, owner, type, weapon, q: 0, r: 0, xp: 0, leftZone: true, revealed: false }, extra || {});
const combat = (att, def, terrain) => ({ q: 0, r: 0, terrain: terrain || 'plaine', att, def });

test('arène 6×10 : défenseurs en haut, attaquants en bas, obstacles jamais sur les rangées de départ, passage toujours possible', () => {
  for (const t of ['plaine', 'bambou', 'colline', 'riziere']) for (let seed = 1; seed < 40; seed++) {
    const a = A.create(combat([U(1, 0, 'soldat', 'katana'), U(2, 0, 'soldat', 'katana'), U(3, 0, 'soldat', 'katana')], [U(9, 1, 'roi', 'katana')], t), { seed });
    a.obs.forEach(k => { const [x, y] = k.split(',').map(Number); assert.ok(y >= 1 && y <= A.H - 2 && x >= 0 && x < 6); });
    assert.ok(a.fighters.filter(f => f.side === 'def').every(f => f.y === 0));
    assert.ok(a.fighters.filter(f => f.side === 'att').every(f => f.y === A.H - 1));
    if (t === 'bambou') assert.ok(a.obs.size >= 5);
  }
});

test('arène de 6 cases de large et 10 de long (choix d\'Hervé, 26/12/2026) : jusqu\'à 4 combattants par camp sur leur rangée, sans doublon ni sortie', () => {
  assert.strictEqual(A.W, 6); assert.strictEqual(A.H, 10);
  for (let n = 1; n <= 4; n++) {
    const att = Array.from({ length: n }, (_, i) => U(10 + i, 0, 'soldat', 'katana')), def = Array.from({ length: n }, (_, i) => U(20 + i, 1, 'soldat', 'katana'));
    const a = A.create(combat(att, def), { seed: n });
    for (const side of ['att', 'def']) { const xs = a.fighters.filter(f => f.side === side).map(f => f.x); assert.strictEqual(new Set(xs).size, n); assert.ok(xs.every(x => x >= 0 && x < A.W)); }
    assert.ok(a.fighters.every(f => !a.obs.has(f.x + ',' + f.y)));
  }
  // un pion peut traverser toute la longueur jusqu'à l'autre bout
  const a = A.create(combat([U(1, 0, 'cavalier', 'katana')], [U(2, 1, 'soldat', 'katana')]), { seed: 3 });
  a.obs.clear(); const f = A.fighter(a, 1); f.x = 0; f.y = A.H - 1; f.move = 20;
  assert.ok(A.reach(a, f).has('5,0'));
  assert.ok(!A.reach(a, f).has('6,0') && !A.reach(a, f).has('0,' + A.H));
});

test('arène de 10 de long : les obstacles gardent leur densité, et un cavalier au katana met au moins deux tours entiers à atteindre l\'archer d\'en face', () => {
  for (const t of ['plaine', 'bambou', 'colline', 'riziere']) {
    let n = 0; for (let seed = 1; seed <= 300; seed++) n += A.create(combat([U(1, 0, 'soldat', 'katana')], [U(9, 1, 'roi', 'katana')], t), { seed }).obs.size;
    const [lo, hi] = A.OBST[t], prevu = (lo + hi) / 2 * A.W * A.H / 48; assert.ok(Math.abs(n / 300 - prevu) < 0.45, `${t} : ${n / 300} obstacles, ${prevu} prévus`);
  }
  const a = A.create(combat([U(1, 0, 'soldat', 'yumi')], [U(2, 1, 'cavalier', 'katana')]), { seed: 1 }); a.obs.clear();
  const archer = A.fighter(a, 1), cav = A.fighter(a, 2); assert.ok(A.dist(archer, cav) - 1 >= cav.move * 2, 'il lui faut toute la longueur de deux marches (sur 8 de long, il lui en restait)');
});

test('le clan du joueur commence toujours en bas, même quand il défend', () => {
  for (let seed = 1; seed < 40; seed++) {
    const a = A.create(combat([U(9, 1, 'roi', 'katana')], [U(1, 0, 'soldat', 'katana', { q: 0, r: 0, leftZone: false }), U(2, 0, 'soldat', 'katana')]), { seed });
    assert.ok(a.fighters.filter(f => f.owner === 0).every(f => f.y === A.H - 1), 'joueur en bas');
    assert.ok(a.fighters.filter(f => f.owner === 1).every(f => f.y === 0), 'IA en haut');
    a.obs.forEach(k => { const y = +k.split(',')[1]; assert.ok(y >= 1 && y <= A.H - 2); });
  }
});

test('ordre par initiative, défenseur d\'abord à égalité', () => {
  const a = A.create(combat([U(1, 0, 'cavalier', 'katana')], [U(2, 1, 'cavalier', 'katana')]), { seed: 1 });
  assert.strictEqual(a.active, 2);
  const b = A.create(combat([U(1, 0, 'soldat', 'wakizashi')], [U(2, 1, 'roi', 'katana')]), { seed: 1 });
  assert.strictEqual(b.active, 1, 'wakizashi (Init 4) avant roi katana (Init 3)');
});

test('cases hexagonales (choix d\'Hervé, 22/12/2026) : 6 voisines, distance et recul cohérents partout', () => {
  const C = []; for (let x = 0; x < A.W; x++) for (let y = 0; y < A.H; y++) C.push({ x, y });
  for (const c of C) {
    const n = A.neighbors(c); assert.strictEqual(new Set(n.map(p => p.x + ',' + p.y)).size, 6);
    for (const o of C) { assert.strictEqual(A.dist(c, o), A.dist(o, c)); assert.strictEqual(A.dist(c, o) === 1, n.some(p => p.x === o.x && p.y === o.y), `${c.x},${c.y} → ${o.x},${o.y}`); }
    for (const p of n) { assert.ok(A.neighbors(p).some(q => q.x === c.x && q.y === c.y), 'voisines dans les deux sens'); const b = A.behind(c, p); assert.strictEqual(A.dist(p, b), 1); assert.strictEqual(A.dist(c, b), 2, 'recul tout droit'); }
  }
  // distance = nombre de pas du plus court chemin, sans obstacle
  const a = A.create(combat([U(1, 0, 'cavalier', 'katana')], [U(2, 1, 'soldat', 'katana')]), { seed: 1 }); a.obs.clear();
  const f = A.fighter(a, 1); A.fighter(a, 2).x = 5; A.fighter(a, 2).y = 0; f.x = 2; f.y = 5; f.move = 3;
  const r = A.reach(a, f); for (const c of C) if (c !== f && A.dist(f, c) > 0) assert.strictEqual(r.has(c.x + ',' + c.y), A.dist(f, c) <= 3, c.x + ',' + c.y);
  r.forEach(c => assert.strictEqual(c.d, A.dist(f, c)));
});

test('déplacement de case en case, limité au Mouvement', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'kanabo')], [U(2, 1, 'soldat', 'kanabo')]), { seed: 1 });
  a.obs.clear();
  const f = A.fighter(a, a.active);
  const r = A.reach(a, f);
  assert.strictEqual(f.move, 2);
  r.forEach(c => assert.ok(A.dist(c, f) <= f.move));
  assert.ok([...r.values()].some(c => A.dist(c, f) === 2));
});

test('mouvement : roi et soldat 2, cavalier 3, wakizashi +1, katana +1, nodachi −1, rizière −1 (cavalier −2), minimum 1', () => {
  const a = A.create(combat([U(1, 0, 'cavalier', 'kanabo'), U(2, 0, 'soldat', 'wakizashi'), U(3, 0, 'roi', 'nodachi')], [U(9, 1, 'soldat', 'katana')]), { seed: 1 });
  assert.deepStrictEqual([1, 2, 3].map(id => A.fighter(a, id).move), [3, 3, 1]);
  const b = A.create(combat([U(1, 0, 'cavalier', 'kanabo'), U(2, 0, 'soldat', 'yumi')], [U(9, 1, 'soldat', 'katana')], 'riziere'), { seed: 1 });
  assert.deepStrictEqual([1, 2].map(id => A.fighter(b, id).move), [1, 1]);
  // katana +1 déplacement (Hervé, 21/12/2026), y compris au marais
  const c = A.create(combat([U(1, 0, 'cavalier', 'katana'), U(2, 0, 'soldat', 'katana')], [U(9, 1, 'roi', 'katana')]), { seed: 1 });
  assert.deepStrictEqual([1, 2, 9].map(id => A.fighter(c, id).move), [4, 3, 3]);
  const d = A.create(combat([U(1, 0, 'cavalier', 'katana'), U(2, 0, 'soldat', 'katana')], [U(9, 1, 'soldat', 'kanabo')], 'riziere'), { seed: 1 });
  assert.deepStrictEqual([1, 2].map(id => A.fighter(d, id).move), [2, 2]);
});

test('wakizashi : parade +1 Défense (Hervé, 21/12/2026), aussi dans l\'arène et contre les coups reçus', () => {
  for (const t of ['roi', 'cavalier', 'soldat']) assert.strictEqual(S.stats({ type: t, weapon: 'wakizashi' }).def, S.TYPES[t].def + 1);
  assert.strictEqual(S.stats({ type: 'soldat', weapon: 'katana' }).def, S.TYPES.soldat.def);
  const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(9, 1, 'soldat', 'wakizashi')]), { seed: 1 });
  assert.strictEqual(A.fighter(a, 9).s.def, 2);
});

test('attaque au contact dans les 6 directions, et seulement là', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(2, 1, 'soldat', 'katana')]), { seed: 1 });
  a.obs.clear();
  const d = A.fighter(a, 2), t = A.fighter(a, 1);
  for (const x of [2, 3]) { // rangée paire et rangée décalée
    d.x = x; d.y = 3; let n = 0;
    for (t.x = 0; t.x < A.W; t.x++) for (t.y = 0; t.y < A.H; t.y++) if (A.dist(d, t) && A.targets(a, d).length) n++;
    assert.strictEqual(n, 6);
  }
});

test('ligne de tir : la même dans les deux sens, sur toute l\'arène', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const a = A.create(combat([U(1, 0, 'soldat', 'yumi')], [U(2, 1, 'soldat', 'yumi')], 'bambou'), { seed });
    for (let i = 0; i < A.W * A.H; i++) for (let j = 0; j < A.W * A.H; j++) { const p = { x: i % 6, y: i / 6 | 0 }, q = { x: j % 6, y: j / 6 | 0 }; assert.strictEqual(A.los(a, p, q), A.los(a, q, p), `${p.x},${p.y} ↔ ${q.x},${q.y}`); }
  }
});

test('arc : portée 2 à 4, bloqué par les obstacles, portée max 2 en forêt, 1 dégât au contact', () => {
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
test('kanabō : la cible recule tout droit, dans les 6 directions', () => {
  for (let i = 0; i < 6; i++) {
    const a = A.create(combat([U(1, 0, 'roi', 'kanabo')], [U(2, 1, 'roi', 'katana')]), { seed: 1, kanabo: 'B' }); a.obs.clear();
    const k = A.fighter(a, 1), t = A.fighter(a, 2); k.x = 3; k.y = 4; const p = A.neighbors(k)[i]; t.x = p.x; t.y = p.y;
    a.active = 1; a.moved = true; A.doAttack(a, 2); assert.strictEqual(A.dist(k, t), 2); assert.strictEqual(A.dist(p, t), 1);
  }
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
  st.log.filter(l => / frappe /.test(l)).forEach(l => assert.match(l, /^(Ton kiba-musha frappe le taishō ennemi|Le taishō ennemi frappe ton kiba-musha)/, l));
  assert.ok(!st.log.some(l => /attaquant|défenseur/.test(l)));
});

// demande d'Hervé : le chiffre rouge de l'arène doit donner exactement les PV perdus (choc du kanabō et 2e cible du nodachi compris)
test('aperçu des dégâts = PV réellement perdus, dans des centaines de combats', () => {
  const W = ['kanabo', 'nodachi', 'katana', 'wakizashi', 'yumi'];
  let checked = 0, bumps = 0, cleaves = 0, ripostes = 0;
  for (let seed = 1; seed < 160; seed++) {
    const w = (i) => W[(seed + i) % W.length];
    const a = A.create(combat([U(1, 0, 'roi', w(0)), U(2, 0, 'cavalier', w(1)), U(3, 0, 'soldat', w(2))],
      [U(4, 1, 'roi', w(3)), U(5, 1, 'cavalier', w(4)), U(6, 1, 'soldat', w(0))], ['plaine', 'bambou', 'colline', 'riziere'][seed % 4]), { seed, kanabo: 'B' });
    let guard = 0;
    while (a.winner === null && guard++ < 300) {
      const f = A.fighter(a, a.active);
      const acts = A.aiChoose(a);
      for (const act of acts) {
        if (a.active !== f.id) break; // tombé en quittant un ennemi : son attaque n'a pas lieu
        if (act.type === 'attack') {
          const t = A.targets(a, f).find(x => x.id === act.id);
          const before = new Map(a.fighters.map(o => [o.id, Math.max(0, o.hp)]));
          A.apply(a, act);
          const lost = (id) => before.get(id) - Math.max(0, A.fighter(a, id).hp);
          assert.strictEqual(lost(t.id), Math.min(t.dmg, before.get(t.id)), 'cible principale');
          assert.strictEqual(t.kill, A.fighter(a, t.id).hp <= 0, '† juste');
          if (t.also) { cleaves++; assert.strictEqual(lost(t.also.id), Math.min(t.also.dmg, before.get(t.also.id)), '2e cible du nodachi'); }
          // (fin au round limite : les attaquants épuisés tombent, ce n'est pas un effet du coup)
          if (!a.log[a.log.length - 1].includes('épuisent')) a.fighters.filter(o => o.id !== t.id && o.id !== t.also?.id).forEach(o => assert.strictEqual(lost(o.id), o.id === f.id ? Math.min(t.riposte || 0, before.get(o.id)) : 0, 'personne d\'autre touché, sauf l\'attaquant par la riposte annoncée'));
          if (t.riposte) ripostes++;
          if (t.bump) bumps++;
          checked++;
        } else A.apply(a, act);
      }
    }
  }
  assert.ok(checked > 300 && bumps > 0 && cleaves > 0 && ripostes > 0, `${checked} attaques, ${bumps} chocs, ${cleaves} balayages, ${ripostes} ripostes`);
});

test('fiche de l\'arène : bonus et malus du terrain et de la zone notés à part, et égaux à l\'écart avec les chiffres de base', () => {
  const plain = (u, side) => { const s = S.stats(u); return { ...s, move: Math.max(1, A.MOVE[u.type] + A.WMOVE[u.weapon]) }; };
  const check = (f, u) => { const b = plain(u); for (const k of ['att', 'def', 'dmg', 'init', 'move']) assert.strictEqual((k === 'move' ? f.move : f.s[k]) - b[k], f.mods[k] ? f.mods[k].v : 0, k + ' ' + u.type + ' ' + u.weapon); };
  // bambous : wakizashi +1 dégât, nodachi −1
  const wak = U(1, 0, 'soldat', 'wakizashi'), noda = U(2, 0, 'roi', 'nodachi'), kat = U(9, 1, 'soldat', 'katana');
  const b = A.create(combat([wak, noda], [kat], 'bambou'), { seed: 1 });
  assert.deepStrictEqual(A.fighter(b, 1).mods.dmg, { v: 1, why: 'Forêt' });
  assert.strictEqual(A.fighter(b, 2).mods.dmg.v, -1);
  assert.deepStrictEqual(A.fighter(b, 9).mods, {});
  check(A.fighter(b, 1), wak); check(A.fighter(b, 2), noda); check(A.fighter(b, 9), kat);
  // marais : cavalier −2 en Mouvement et en Initiative
  const cav = U(3, 0, 'cavalier', 'katana');
  const m = A.create(combat([cav], [U(8, 1, 'soldat', 'katana')], 'riziere'), { seed: 1 });
  assert.strictEqual(A.fighter(m, 3).mods.init.v, -2); assert.ok(A.fighter(m, 3).mods.move.v < 0);
  check(A.fighter(m, 3), cav);
  // colline + défenseur resté dans sa zone de départ : +2 en Défense, avec les deux raisons
  S.newGame({ seed: 1, shape: 'allonge' });
  let cell = null; for (let q = -8; q <= 8 && !cell; q++) for (let r = -8; r <= 8; r++) if (S.zoneOf(q, r) === 1) { cell = { q, r }; break; }
  const guard = U(7, 1, 'soldat', 'katana', { leftZone: false, ...cell });
  const c = A.create(combat([U(4, 0, 'soldat', 'katana')], [guard], 'colline'), { seed: 1 });
  assert.strictEqual(A.fighter(c, 7).mods.def.v, 2); assert.match(A.fighter(c, 7).mods.def.why, /zone de départ/); assert.match(A.fighter(c, 7).mods.def.why, /Colline/);
  check(A.fighter(c, 7), guard);
});

// Hervé, 27/12/2026 : l'ennemi, surtout le cavalier, faisait le tour de sa cible alors qu'il pouvait déjà frapper (à score égal, l'IA prenait la case la plus lointaine)
test('IA : déjà au contact, elle frappe sur place quand bouger ne rapporte rien, à tous les niveaux et depuis chaque côté', () => {
  for (const lv of ['facile', 'normal', 'difficile'] as const) for (const type of ['cavalier', 'soldat', 'roi']) {
    let coups = 0;
    for (const n of A.neighbors({ x: 2, y: 5 })) for (const seed of [1, 2, 3, 4]) {
      const a = A.create(combat([U(1, 0, 'roi', 'katana')], [U(2, 1, type, 'katana')]), { seed, ai: { 0: lv, 1: lv } }); a.obs.clear();
      const moi = A.fighter(a, 1), e = A.fighter(a, 2); Object.assign(moi, { x: 2, y: 5 }); Object.assign(e, n); a.active = 2; a.moved = false; a.round = seed;
      const acts = A.aiChoose(a); if (!acts.some(o => o.type === 'attack')) continue; // il peut préférer la garde
      coups++; assert.ok(!acts.some(o => o.type === 'move'), `${lv}, ${type} en ${n.x},${n.y} : ${JSON.stringify(acts)}`);
    }
    assert.ok(coups >= 6, `${lv}, ${type} : ${coups} coups seulement`);
  }
});
test('IA : elle arrive au contact par la case la plus proche, pas de l\'autre côté de sa cible', () => {
  for (const lv of ['facile', 'normal', 'difficile'] as const) for (let seed = 1; seed <= 12; seed++) {
    const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(2, 1, 'soldat', 'katana')]), { seed, ai: { 0: lv, 1: lv } }); a.obs.clear();
    const e = A.fighter(a, 2); Object.assign(A.fighter(a, 1), { x: 2, y: 5 }); Object.assign(e, { x: 2, y: 3 }); a.active = 2; a.moved = false; a.round = seed;
    const mv: any = A.aiChoose(a).find(o => o.type === 'move'); if (!mv || !A.aiChoose(a).some(o => o.type === 'attack')) continue;
    assert.strictEqual(A.reach(a, e).get(mv.x + ',' + mv.y)!.d, 1, lv + ' ' + JSON.stringify(mv));
  }
});
test('IA : elle bouge encore quand elle y gagne (un archer au contact recule pour tirer, un cavalier prend son élan)', () => {
  const a = A.create(combat([U(1, 0, 'soldat', 'katana')], [U(2, 1, 'monomi', 'yumi')]), { seed: 1 }); a.obs.clear();
  Object.assign(A.fighter(a, 1), { x: 2, y: 6 }); Object.assign(A.fighter(a, 2), { x: 2, y: 5 }); a.active = 2; a.moved = false;
  assert.ok(A.aiChoose(a).some(o => o.type === 'move'), 'archer');
  const b = A.create(combat([U(1, 0, 'roi', 'katana')], [U(2, 1, 'cavalier', 'katana')]), { seed: 1 }); b.obs.clear();
  Object.assign(A.fighter(b, 1), { x: 2, y: 6 }); Object.assign(A.fighter(b, 2), { x: 2, y: 3 }); b.active = 2; b.moved = false;
  const mv: any = A.aiChoose(b).find(o => o.type === 'move'); assert.ok(mv); assert.ok(A.targets(b, A.fighter(b, 2), mv)[0].why?.includes('charge'), 'charge ' + JSON.stringify(mv));
});
