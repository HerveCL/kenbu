// Ombres qui bougent (Hervé, 23/12/2026) : branchées sur three.js, propres à chaque terrain, balancement des arbres et de leur ombre.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { balancer, brancherOmbres, OMBRE, ombreArene, ombreAuVent, reglerOmbre, SOUPLE } from '../src/ui/ombres3d';
import { WIND } from '../src/ui/estampe3d';

test('ombre des feuilles : branchée sur la lumière du soleil (à revoir si three.js change), valeur partagée par toutes les matières', () => {
  assert.ok(brancherOmbres(), 'three.js a changé : la ligne de lumière à compléter n\'existe plus');
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  assert.strictEqual(C.lights_fragment_begin.split('ombreFeuilles').length, 2); assert.strictEqual(C.shadowmap_pars_fragment.split('float ombreFeuilles').length, 2);
  for (const n of ['toon', 'standard'] as const) assert.strictEqual(THREE.UniformsUtils.clone(THREE.ShaderLib[n].uniforms).uOmbre.value, OMBRE, n + ' : valeur recopiée, l\'ombre ne bougerait plus');
  WIND.uTime.value = 12; reglerOmbre(0.5, 1); assert.deepStrictEqual([...OMBRE], [0.5, 12, 1]); reglerOmbre(); assert.strictEqual(OMBRE[0], 0, 'plateau : aucune tache');
});
test('ombre des feuilles : là où il y a des arbres, plus légère quand ils sont nus', () => {
  assert.ok(ombreArene('bambou', 'ete')[0] > ombreArene('colline', 'ete')[0]); assert.ok(ombreArene('plaine', 'ete')[0] > ombreArene('plaine', 'hiver')[0]);
  assert.strictEqual(ombreArene('riziere', 'ete')[0], 0); assert.ok(ombreArene('bambou', 'ete')[0] <= 0.6, 'les cases doivent rester lisibles');
});
test('vent : arbres et plantes balancent, pierres et bois mort non ; l\'ombre portée suit le même mouvement ; rien n\'est perdu de la matière', () => {
  for (const k of ['pin', 'pin2', 'pin3', 'matsu', 'pinroche', 'arbre', 'saule', 'cerisier', 'bambou', 'bambou-loin']) assert.ok(SOUPLE[k] > 0 && SOUPLE[k] < 0.06, k);
  for (const k of ['rochers', 'dalle', 'souche', 'souche2', 'tronc', 'troncmousse', 'lanterne', 'torii']) assert.ok(!SOUPLE[k], k);
  const lire = (m: THREE.Material) => { const sh = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <begin_vertex>\n', fragmentShader: 'a' }; m.onBeforeCompile(sh as never, null as never); return sh; };
  const m = new THREE.MeshToonMaterial(); m.onBeforeCompile = sh => { sh.fragmentShader += 'b'; }; m.customProgramCacheKey = () => 'cle';
  balancer(balancer(m, 0.02), 0.02); const a = lire(m), b = lire(ombreAuVent(0.02));
  assert.strictEqual(a.fragmentShader, 'ab'); assert.strictEqual(a.vertexShader.split('SOUPLESSE').length, 1); assert.strictEqual(a.vertexShader.split('uniform float uVent').length, 2, 'une seule fois');
  assert.strictEqual(a.vertexShader, b.vertexShader, 'l\'ombre doit bouger comme l\'arbre'); assert.strictEqual(a.uniforms.uVent, WIND.uTime);
  assert.ok(m.customProgramCacheKey().startsWith('cle|vent'));
});
