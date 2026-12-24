// Kenbu – montagnes du plateau (Hervé, 23/12/2026, « Grandes dalles ») : une seule pierre, un relief qui se lit, des rochers ancrés dans le sol.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { toWorld, voileCase } from '../src/ui/hexmath';
import { natureBoard, profilMontagne } from '../src/ui/nature3d';
import { EMPRISE } from '../src/ui/objets3d';
import { forme, MONT } from '../src/ui/decorfin';
import { isRoche } from '../src/ui/objets3d';

const SX = 1.2;
const plateau = (seed: number) => { S.setSize(5, 'allonge'); const terrain = S.makeTerrain(seed, true), cells = S.CELLS.slice();
  return { terrain, monts: cells.filter(c => terrain[c.q + ',' + c.r] === 'colline').map(c => { const w = toWorld(c.q, c.r); return { x: w.x * SX, z: w.z }; }),
    nat: natureBoard({ cells, terrain, zone: S.zoneOf, sx: SX, objets: true, roche: new THREE.Texture(), relief: new THREE.Texture(), foret: { mousse: new THREE.Texture(), aig: new THREE.Texture() } }) }; };

test('profil : sommet plat pour les pions, puis une marche franche, puis la plaine (Hervé : on ne distinguait pas bien le relief)', () => {
  for (let i = 0; i < 60; i++) { const a = i * 0.61, x = Math.cos(a) * 7 + i, z = Math.sin(a) * 5 - i;
    assert.ok(profilMontagne(0, x, z) > 0.999 && profilMontagne(0.55, x, z) > 0.99, 'sommet');
    assert.ok(profilMontagne(0.6, x, z) - profilMontagne(0.9, x, z) > 0.4, 'marche de roche trop douce');
    assert.ok(profilMontagne(1.5, x, z) < 0.01, 'déborde sur la plaine'); }
});

for (const seed of [1, 8, 42]) test(`rochers des montagnes (graine ${seed}) : ancrés sur toute leur emprise, jamais à moitié dans l'air, encore bien visibles`, () => {
  const { nat, monts } = plateau(seed), rocs = nat.poses.filter(p => isRoche(p.k)); assert.ok(rocs.length >= monts.length * 2);
  for (const p of rocs) { const [ex, ez] = EMPRISE[p.k]!, a = ex * p.h * (p.sx || 1), b = ez * p.h * (p.sz || 1), co = Math.cos(p.rot), si = Math.sin(p.rot);
    for (let i = 0; i < 24; i++) for (const f of [0, 0.5, 0.9]) { const u = Math.cos(i * Math.PI / 12) * a * f, w = Math.sin(i * Math.PI / 12) * b * f, y = nat.height(p.x + u * co + w * si, p.z - u * si + w * co);
      assert.ok(p.y <= y + 0.03, `${p.k} : ${(p.y - y).toFixed(3)} au-dessus du sol`); }
    assert.ok(p.y + p.h > nat.height(p.x, p.z) + 0.08, `${p.k} : entièrement enterré`); }
  for (const c of monts) for (let i = 0; i < 8; i++) { const d = Math.abs(nat.height(c.x, c.z) - nat.height(c.x + Math.cos(i * 0.785) * 0.28, c.z + Math.sin(i * 0.785) * 0.28)); assert.ok(d < 0.03, 'sommet pas plat sous le pion : ' + d.toFixed(3)); }
});

test('une seule pierre : le sol peint donne sa roche et sa hauteur aux rochers, qui s\'y fondent', () => {
  const { nat } = plateau(1); assert.ok(nat.group.getObjectByName('rocheColline') && nat.group.getObjectByName('mousseColline'));
  assert.ok(MONT.sol.value && MONT.roche.value); assert.ok(MONT.ton.value.x < 0.8, 'sol ramené au gris des rochers');
});

test('« pin sur rocher » : l\'arbre seul, sans le rocher de Meshy (Hervé, 23/12/2026)', () => {
  assert.ok(!existsSync('src/assets/decor/pinroche.webp'), 'ancienne peinture encore là');
  const g = forme(JSON.parse(readFileSync('src/assets/decor/pinroche.json', 'utf8'))), p = g.attributes.position; g.computeBoundingBox();
  const b = g.boundingBox!, H = b.max.y - b.min.y, l = [99, -99, 99, -99];
  for (let i = 0; i < p.count; i++) if (p.getY(i) < b.min.y + H * 0.15) { l[0] = Math.min(l[0], p.getX(i)); l[1] = Math.max(l[1], p.getX(i)); l[2] = Math.min(l[2], p.getZ(i)); l[3] = Math.max(l[3], p.getZ(i)); }
  const w = b.max.x - b.min.x; assert.ok(l[1] - l[0] < w * 0.45 && l[3] - l[2] < w * 0.5, `pied trop large, reste de rocher ? ${l.map(v => (v / w).toFixed(2))}`);
});

test('case choisie sur une montagne : le cadre doré suit la marche de roche sans être percé', () => {
  const { nat, monts } = plateau(1);
  for (const c of monts) { const { pos, idx } = voileCase(c.x, c.z, SX, 0.72, 0.9, (x, z) => nat.height(x, z) + 0.035, true); let perce = 0;
    for (let i = 0; i < idx.length; i += 3) { const m = [0, 1, 2].map(o => (pos[idx[i] * 3 + o] + pos[idx[i + 1] * 3 + o] + pos[idx[i + 2] * 3 + o]) / 3); if (m[1] < nat.height(m[0], m[2])) perce++; }
    assert.ok(perce <= idx.length / 3 * 0.005, `${perce} facettes percées sur ${idx.length / 3}`); }
});
