import assert from 'node:assert';
import { test } from 'vitest';
import { volume, coupe, aEffacer, CACHE } from '../src/ui/cache3d';

// arbre simple : tronc nu de 0 à 1, large tête de 1 à 1,6 (deux boîtes)
function boite(x: number, y0: number, y1: number, pos: number[], idx: number[]) {
  const n = pos.length / 3; for (const y of [y0, y1]) for (const [a, b] of [[-x, -x], [x, -x], [x, x], [-x, x]]) pos.push(a, y, b);
  for (const [a, b, c, d] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) idx.push(n + a, n + b, n + c, n + a, n + c, n + d);
}
const pos: number[] = [], idx: number[] = []; boite(0.05, 0, 1, pos, idx); boite(0.5, 1, 1.6, pos, idx);
const arbre = volume(pos, idx), oeil = { x: 0, y: 12, z: 10 };
const cache = (x: number, z: number, y = 0.3, o = oeil) => coupe(arbre, { x, y, z }, o);

test('arbres : caché derrière la tête ou le tronc, visible devant, à côté, sous les branches ou plus loin', () => {
  assert.ok(cache(0, -0.8), 'derrière la tête de l\'arbre');
  assert.ok(cache(0, -0.2), 'derrière le tronc');
  assert.ok(!cache(0, 0.7), 'devant l\'arbre');
  assert.ok(!cache(0.9, -0.8), 'à côté');
  assert.ok(!cache(0.3, 0.1 - 0.1, 0.1, { x: 6, y: 1, z: 0 }), 'sous les branches, vue rasante : le tronc nu ne cache rien');
  assert.ok(!cache(0, -3), 'trop loin derrière');
});
test('arbres : la perspective et la caméra tournée comptent', () => {
  assert.ok(cache(-0.8, 0, 0.3, { x: 10, y: 12, z: 0 }), 'caméra tournée d\'un quart de tour');
  // même pion, même arbre : au bord de l'écran, le regard arrive de côté (avant, une seule direction servait pour tout le plateau)
  assert.ok(!cache(-0.9, -0.8) && cache(-0.9, -0.8, 0.3, { x: 11, y: 12, z: 10 }));
});
test('arbres : effacé à partir du quart d\'un pion, sans clignoter, jamais pour rien', () => {
  assert.ok(aEffacer(CACHE.des, false) && !aEffacer(0.2, false) && aEffacer(0.2, true) && !aEffacer(0.05, true) && !aEffacer(0, false));
});
test('arbres : le jour entre deux branches laisse voir le pion (23/12/2026 : bouché, un pin s\'effaçait pour rien)', () => {
  const P: number[] = [], I: number[] = []; for (const cote of [-1, 1]) { const n = P.length; boite(0.24, 0, 1, P, I); for (let i = n; i < P.length; i += 3) P[i] += cote * 0.26; } // deux branches, 4 % de vide au milieu
  const v = volume(P, I), regard = (x: number) => coupe(v, { x, y: 0.5, z: -2 }, { x, y: 0.5, z: 2 });
  assert.ok(!regard(0.001), 'vide bouché'); assert.ok(regard(0.1) && regard(-0.1), 'branches');
});
