// Paysage PC (demande d'Hervé, 14/12/2026) : le sol naturel doit garder, au centre de chaque case, la hauteur où les pions
// et les marques sont posés ; sinon un pion flotterait ou s'enfoncerait. Bambous et roseaux « devant » existent pour être écartés.
import { test } from 'vitest';
import assert from 'node:assert';
import * as S from '../src/engine/board';
import { natureBoard, natureArena } from '../src/ui/nature3d';
import { toWorld, TOP, WATER_Y } from '../src/ui/hexmath';
import { isBig } from '../src/ui/decor3d';

for (const seed of [1, 42, 7, 2026]) test(`paysage (graine ${seed}) : sol à la bonne hauteur au centre de chaque case`, () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(seed, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf });
  for (const c of S.CELLS) {
    const t = terrain[S.key(c.q, c.r)], w = toWorld(c.q, c.r), h = n.height(w.x, w.z);
    if (t === 'riziere') assert.ok(h < WATER_Y - 0.02, `marais ${c.q},${c.r} : sol ${h} pas sous l'eau`);
    else assert.ok(Math.abs(h - TOP[t]) < 0.01, `${t} ${c.q},${c.r} : sol ${h.toFixed(3)} au lieu de ${TOP[t]}`);
    // autour du centre (là où se pose le pied du pion) le sol reste plat
    for (const [dx, dz] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) if (t !== 'riziere') assert.ok(Math.abs(n.height(w.x + dx, w.z + dz) - TOP[t]) < 0.03, `${t} ${c.q},${c.r} : sol pas plat sous le pion`);
  }
  const want = S.CELLS.filter(c => ['bambou', 'riziere'].includes(terrain[S.key(c.q, c.r)])).length;
  assert.strictEqual(n.fronts.size, want, 'chaque bambouseraie et chaque marais a ses tiges « devant » à écarter');
});

test('paysage de l\'arène : construit pour chaque terrain', () => {
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) assert.ok(natureArena(8, 6, t).children.length >= 2);
});

test('grand écran : PC en paysage oui, téléphone non', () => {
  assert.ok(isBig(1500, 900)); assert.ok(isBig(1240, 700));
  assert.ok(!isBig(390, 800)); assert.ok(!isBig(800, 700)); assert.ok(!isBig(1000, 1000));
});

test('paysage étiré en largeur (PC) : sol toujours à la bonne hauteur au centre des cases', () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true), sx = 1.2, n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx });
  for (const c of S.CELLS) {
    const t = terrain[S.key(c.q, c.r)], w = toWorld(c.q, c.r), h = n.height(w.x * sx, w.z);
    if (t !== 'riziere') assert.ok(Math.abs(h - TOP[t]) < 0.01, `${t} ${c.q},${c.r} : sol ${h.toFixed(3)} au lieu de ${TOP[t]}`);
  }
});

// Estampe à l'encre (choix d'Hervé le 16/12/2026) : collines plus hautes (crête rocheuse au fond), marais aux bords irréguliers, aplats.
test('estampe : collines plus hautes au fond de la case, centre plat', () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf });
  const hills = S.CELLS.filter(c => terrain[S.key(c.q, c.r)] === 'colline'); assert.ok(hills.length);
  for (const c of hills) {
    const w = toWorld(c.q, c.r);
    let top = 0; for (let a = 0.2; a < Math.PI - 0.2; a += 0.1) top = Math.max(top, n.height(w.x + Math.cos(a) * 0.65, w.z - Math.sin(a) * 0.65));
    assert.ok(top > TOP.colline + 0.2, `colline ${c.q},${c.r} : crête trop basse (${top.toFixed(2)})`);
  }
});
test('estampe : bords des marais irréguliers (pas des ronds)', () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(42, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf });
  const m = S.CELLS.filter(c => terrain[S.key(c.q, c.r)] === 'riziere'); assert.ok(m.length);
  let spread = 0;
  for (const c of m) {
    const w = toWorld(c.q, c.r), radii: number[] = [];
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) { let d = 0.3; while (d < 1.6 && n.height(w.x + Math.cos(a) * d, w.z + Math.sin(a) * d) < WATER_Y) d += 0.02; radii.push(d); }
    spread = Math.max(spread, Math.max(...radii) - Math.min(...radii));
  }
  assert.ok(spread > 0.15, `rive du marais trop régulière (écart ${spread.toFixed(2)})`);
});
test('estampe : sol et objets en aplats (ombrage à 3 tons), rochers cernés d\'encre', () => {
  S.setSize(5, 'allonge');
  const n = natureBoard({ cells: S.CELLS.slice(), terrain: S.makeTerrain(42, true), zone: S.zoneOf });
  const ground = n.group.getObjectByName('natureGround') as any; assert.ok(ground.material.isMeshToonMaterial);
  assert.ok(n.group.getObjectByName('ink'), 'contour à l\'encre absent');
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) { const a = natureArena(8, 6, t); let toon = false; a.traverse((o: any) => { if (o.material?.isMeshToonMaterial) toon = true; }); assert.ok(toon, t); }
});

test('marais : plus de roseaux (Hervé, 18/12/2026), autour de l\'arène et aux coins des cases, jamais au centre d\'une case', () => {
  const a = natureArena(8, 6, 'riziere'), m = a.getObjectByName('roseaux') as any;
  assert.ok(m, 'roseaux dans l\'arène du marais'); assert.ok(!natureArena(8, 6, 'plaine').getObjectByName('roseaux'), 'pas de roseaux en plaine');
  const p = m.geometry.attributes.position; let tufts = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (Math.abs(x) < 4 && Math.abs(z) < 3) {
    const fx = x + 4 - Math.floor(x + 4) - 0.5, fz = z + 3 - Math.floor(z + 3) - 0.5; assert.ok(Math.hypot(fx, fz) > 0.3, 'roseau au centre d\'une case'); tufts++; } }
  assert.ok(tufts > 0, 'quelques touffes aux coins des cases');
});
