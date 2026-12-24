import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard } from '../src/ui/nature3d';
import { carteDuCourant, coursDuTorrent, pierresDuTorrent } from '../src/ui/torrent3d';
import { EAU_TEMPS } from '../src/ui/eau3d';
import { rng } from '../src/ui/estampe3d';

test('torrent : l’eau descend, reste au-dessus de son lit, les pierres sortent de l’eau et sont hors des cases et du pont', () => {
  S.setSize(5, 'allonge'); const cells = S.CELLS.slice(), n = natureBoard({ cells, terrain: S.makeTerrain(42, true), zone: S.zoneOf, sx: 1.2, objets: true, lieu: 'torrent' });
  const eau = n.group.getObjectByName('torrent')!.getObjectByName('eau') as THREE.Mesh, p = eau.geometry.attributes.position, f = eau.geometry.attributes.aFlot;
  let milieu = 0, noye = 0, av = -1, dernier = 0; for (let i = 0; i < p.count; i++) { if (Math.abs(f.getY(i)) > 0.01) continue; milieu++; if (p.getY(i) < n.height(p.getX(i), p.getZ(i)) + 0.02) noye++; if (av < 0) av = p.getY(i); dernier = p.getY(i); }
  assert.ok(milieu > 200); assert.strictEqual(noye, 0, 'lit à sec au milieu'); assert.ok(av - dernier > 1, 'le torrent ne descend pas');
  assert.ok((eau.geometry.index!.array as ArrayLike<number>).length); const N = new THREE.Vector3(), t = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, eau.geometry.index!.getX(k))); new THREE.Triangle(t[0], t[1], t[2]).getNormal(N); assert.ok(N.y > 0.5, 'eau tournée vers le bas : invisible');
  assert.strictEqual((eau.material as THREE.ShaderMaterial).uniforms.uTemps, EAU_TEMPS, 'l’eau ne suit pas le temps du jeu (immobile si le joueur demande moins de mouvements)');
});
test('torrent : pierres dégagées les unes des autres, remous seulement derrière elles', () => {
  const pente = (x: number, z: number) => Math.abs(z) < 1.6 ? -0.07 * x - 0.4 : 0.4, c = coursDuTorrent([[0, 0], [5, 0], [10, 0], [15, 0]], pente);
  for (let i = 1; i <= c.n; i++) assert.ok(c.y[i] <= c.y[i - 1] + 1e-6, 'l’eau remonte');
  const { poses, obs } = pierresDuTorrent(c, pente, x => x < 6 || x > 8, rng(3)); assert.ok(poses.length > 4); assert.strictEqual(poses.length, obs.length);
  poses.forEach(q => { assert.ok(q.x < 6 || q.x > 8, 'pierre à une place réservée'); const i = Math.round(q.x / c.S); assert.ok(q.y + q.h > c.y[i], 'pierre noyée'); });
  const t = carteDuCourant(10, [{ s: 5, w: 0, r: 0.3 }], 200, 40), v = (s: number, w: number, k: number) => (t.image.data as Uint8Array)[(Math.floor((w / 3.8 + 0.5) * 40) * 200 + Math.floor(s / 10 * 200)) * 4 + k];
  assert.ok(v(5.6, 0, 1) > 150, 'pas de remous derrière la pierre'); assert.strictEqual(v(4, 0, 1), 0, 'remous devant la pierre'); assert.ok(v(4.65, 0, 0) > 100, 'l’eau ne bute pas sur la pierre'); assert.ok(v(5, 0.6, 2) < 120 && v(5, -0.6, 2) > 135, 'le courant ne contourne pas la pierre');
});
