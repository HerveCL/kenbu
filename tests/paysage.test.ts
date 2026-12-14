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
