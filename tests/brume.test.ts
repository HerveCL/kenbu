// Brume vivante (Hervé, 24/12/2026) : branchée sur le brouillard de three.js, partagée par toutes les matières, éteinte hors de l'aube et de la nuit.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { BRUME, BRUME_GLSL, NAPPES, brancherBrume, reglerBrume } from '../src/ui/brume3d';
import { BRUIT } from '../src/ui/bruit';
import '../src/ui/ombres3d';
import { WIND } from '../src/ui/estampe3d';

const champ = { y: 0.16, x: 1, z: 2, rx: 8, rz: 5, couleur: 0xff8000, force: 1 };
test('brume : branchée sur three.js (à revoir s\'il change), une seule fois, valeurs partagées par toutes les matières', () => {
  assert.ok(brancherBrume(), 'three.js a changé : les lignes du brouillard à compléter n\'existent plus');
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  assert.strictEqual(C.fog_pars_fragment.split('float brumeVue').length, 2); assert.strictEqual(C.fog_fragment.split('brumeVue(').length, 2); assert.ok(C.fog_vertex.includes('vBrumeP ='));
  for (const n of ['toon', 'standard', 'basic', 'sprite', 'points'] as const) assert.strictEqual(THREE.UniformsUtils.clone(THREE.ShaderLib[n].uniforms).uBrume.value, BRUME, n + ' : valeur recopiée, la brume ne bougerait plus');
});
test('brume : réglée avant chaque dessin, suit le vent, éteinte sans champ', () => {
  WIND.uTime.value = 12; reglerBrume(champ);
  assert.ok(BRUME[0] > 0); assert.strictEqual(BRUME[1], 12); assert.strictEqual(BRUME[4], 1); assert.ok(Math.abs(BRUME[5] - 128 / 255) < 1e-6); assert.deepStrictEqual([...BRUME.slice(8, 12)], [1, 2, 8, 5]);
  reglerBrume(null); assert.strictEqual(BRUME[0], 0); reglerBrume({ ...champ, force: 0 }); assert.strictEqual(BRUME[0], 0);
});
test('brume : toujours légère au-dessus des cases, plus basse que les figurines du plateau et leur fanion', () => {
  assert.ok(NAPPES.champ <= 0.25, 'cases illisibles'); assert.ok(NAPPES.haut <= 1, 'trop haute : elle couvrirait les figurines'); assert.ok(NAPPES.vent < 0.3, 'elle glisse, elle ne file pas');
});
test('brume et ombres de feuilles : hasard lu dans une seule petite image, jamais recopiée ni recalculée à chaque point (Hervé, 26/12/2026 : 38 à 57 images par seconde à l\'aube et la nuit)', () => {
  for (const n of ['toon', 'standard', 'basic'] as const) assert.strictEqual(THREE.UniformsUtils.clone(THREE.ShaderLib[n].uniforms).uBruit.value, BRUIT, n + ' : une image par matière');
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  for (const k of ['fog_pars_fragment', 'shadowmap_pars_fragment']) { assert.ok(C[k].includes('texture2D( uBruit'), k); assert.ok(!/float \w*[hH]asard/.test(C[k]), k + ' : hasard recalculé'); }
  assert.ok(BRUME_GLSL.includes('uniform sampler2D uBruit'), 'eau et torrent');
  const d = BRUIT.image.data as Uint8Array, m = d.reduce((a, v) => a + v, 0) / d.length; assert.ok(Math.abs(m - 127.5) < 2, 'autant de brume qu\'avant'); assert.strictEqual(BRUIT.wrapS, THREE.RepeatWrapping);
});
