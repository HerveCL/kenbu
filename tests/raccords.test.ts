// Kenbu – raccords entre cases du même terrain (Hervé, 23/12/2026 : vus de haut, les terrains ressemblaient à des boules indépendantes) et rives du marais.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import type { TerrainKey } from '../src/engine/board';
import { toWorld, TOP, WATER_Y } from '../src/ui/hexmath';
import { nappe } from '../src/ui/nappes';
import { natureBoard } from '../src/ui/nature3d';

const SX = 1.2, T = () => new THREE.Texture();
S.setSize(5, 'allonge'); const cells = S.CELLS.slice(), pos = (c: { q: number; r: number }) => { const w = toWorld(c.q, c.r); return { x: w.x * SX, z: w.z }; };
/** Plateau de plaine avec ce terrain sur la case du milieu et ses voisines `n`. */
const plateau = (t: TerrainKey, dirs: number[][]) => { const terrain = Object.fromEntries(cells.map(c => [c.q + ',' + c.r, 'plaine'])) as Record<string, TerrainKey>;
  const m = cells.find(c => [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].every(([q, r]) => terrain[(c.q + q) + ',' + (c.r + r)]))!, l = [m, ...dirs.map(([q, r]) => ({ q: m.q + q, r: m.r + r }))];
  l.forEach(c => { terrain[c.q + ',' + c.r] = t; });
  return { l: l.map(pos), nat: natureBoard({ cells, terrain, zone: S.zoneOf, sx: SX, objets: true, roche: T(), relief: T(), foret: { mousse: T(), aig: T() }, marais: { vase: T(), vagues: T() } }) }; };
const TOUTES = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

test('nappe : une case seule garde sa distance au centre ; deux voisines sont reliées ; pas de trou entre trois', () => {
  const seule = nappe([{ x: 0, z: 0 }], SX); assert.ok(Math.abs(seule(0.6, 0.8) - 1) < 1e-9); assert.equal(seule(5, 5), 99);
  const [a, b, c] = [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 0, r: 1 }].map(pos), mi = { x: (a.x + b.x) / 2, z: a.z };
  assert.ok(nappe([a, b], SX)(mi.x, mi.z) < 1e-9); assert.ok(Math.abs(nappe([a, b], SX, () => 0.3)(mi.x, mi.z) - 0.3) < 1e-9, 'passage resserré');
  assert.equal(nappe([a, b, c], SX, () => 0.3)((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3), 0);
  const loin = pos({ q: 2, r: 0 }); assert.ok(nappe([a, loin], SX)((a.x + loin.x) / 2, a.z) > 1.5, 'cases séparées : jamais reliées');
});

for (const d of TOUTES) test(`voisines vers ${d} : l'eau passe d'une case à l'autre, la roche relie les sommets sans les confondre`, () => {
  const eau = plateau('riziere', [d]), [a, b] = eau.l, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; assert.ok(eau.nat.height(mx, mz) < WATER_Y - 0.03, 'bande de terre entre deux marais');
  // le long de la limite commune ; au fond des cases, le sol remonte vers les rochers et les sépare lui-même
  const m = plateau('colline', [d]), A = toWorld(0, 0), B = toWorld(d[0], d[1]), L = Math.hypot(B.x - A.x, B.z - A.z), h = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map(t => m.nat.height(mx - (B.z - A.z) / L * t * SX, mz + (B.x - A.x) / L * t));
  assert.ok(Math.min(...h) > TOP.plaine + 0.12, `creux jusqu'à la plaine entre deux montagnes : ${h.map(v => v.toFixed(2))}`); assert.ok(Math.min(...h) < TOP.colline - 0.08, `sommets confondus : ${h.map(v => v.toFixed(2))}`);
});

test('marais : le pion garde les pieds dans l\'eau ; la rive s\'arrête avant le centre des plaines voisines ; aucun iris en pleine eau', () => {
  const { l, nat } = plateau('riziere', TOUTES); assert.ok(nat.group.getObjectByName('rive') && nat.group.getObjectByName('eau'));
  for (const c of l) assert.ok(nat.height(c.x, c.z) < WATER_Y - 0.05);
  for (const c of cells.map(pos)) if (!l.some(m => Math.hypot(m.x - c.x, m.z - c.z) < 0.01)) for (let i = 0; i < 8; i++) assert.ok(nat.height(c.x + Math.cos(i) * 0.4, c.z + Math.sin(i) * 0.4) > WATER_Y, 'plaine inondée');
  const iris = nat.poses.filter(p => p.k === 'iris'); assert.ok(iris.length > 0);
  for (const p of iris) assert.ok(Array.from({ length: 12 }, (_, i) => nat.height(p.x + Math.cos(i / 2) * 0.35, p.z + Math.sin(i / 2) * 0.35)).some(h => h > WATER_Y), 'iris loin de la rive');
});

test('les traits des cases et des zones passent sur l\'eau, jamais dessous', () => {
  const { l, nat } = plateau('riziere', TOUTES), g = (nat.group.getObjectByName('grille') as THREE.Mesh).geometry.attributes.position; let n = 0;
  for (let i = 0; i < g.count; i++) if (Math.hypot((g.getX(i) - l[0].x) / SX, g.getZ(i) - l[0].z) < 1.02) { n++; assert.ok(g.getY(i) > WATER_Y); } assert.ok(n > 50);
});
