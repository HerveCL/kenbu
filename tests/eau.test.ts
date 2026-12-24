// Eau vivante du marais (Hervé, 21/12/2026 : « des effets plus réels ») : A (vagues lentes, sans reflet miroir) choisie, ?eau=B|avant pour comparer.
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { existsSync } from 'node:fs';
import { natureArena } from '../src/ui/nature3d';
import { eauStyle, EAU_TEMPS, EAU_VITESSE_MAX } from '../src/ui/eau3d';

const ex = 6, ez = 8, couche = () => ({ map: new THREE.Texture() });

test('eau : A par défaut (choix d\'Hervé), vaguelettes très lentes, carte des vagues livrée', () => {
  assert.equal(eauStyle(), 'A');
  assert.ok(EAU_VITESSE_MAX < 0.025, 'vaguelettes trop rapides pour un marécage ' + EAU_VITESSE_MAX);
  assert.ok(existsSync('src/assets/sols/vagues.webp'), 'carte des vagues absente');
  const w = natureArena(ex, ez, 'riziere', { style: 'sol', sol: { couches: [couche()] } }).getObjectByName('eau') as THREE.Mesh;
  assert.ok(w && !w.userData.eau, 'sans carte des vagues, l\'eau d\'avant reste possible');
});

test('eau vivante : nappe animée, ombres reçues, claire sur les cases et sombre au large', () => {
  const vagues = new THREE.Texture();
  const w = natureArena(ex, ez, 'riziere', { style: 'sol', sol: { couches: [couche()] }, eau: { style: 'A', vagues } }).getObjectByName('eau') as THREE.Mesh;
  assert.ok(w, 'pas d\'eau dans l\'arène du marais');
  const m = w.material as THREE.ShaderMaterial;
  assert.equal(w.userData.eau, 'A');
  assert.ok(m.transparent && !m.depthWrite && m.lights && w.receiveShadow, 'eau transparente qui reçoit les ombres attendue');
  assert.equal(m.uniforms.uVagues.value, vagues);
  assert.equal(m.uniforms.uTemps, EAU_TEMPS, 'le temps de l\'eau doit suivre celui du jeu (vagues qui bougent)');
  assert.ok(Math.abs(w.rotation.x + Math.PI / 2) < 1e-6, 'nappe couchée à plat');
  // profondeur : 0 au centre de la grille (on voit la vase et les pions), 1 au large ; opacité nulle au bord de la nappe
  const g = w.geometry, pos = g.attributes.position, pr = g.attributes.aProf, ea = g.attributes.aEau;
  g.computeBoundingBox(); const bx = g.boundingBox!.max.x, bz = g.boundingBox!.max.y; // la nappe va jusqu'au bord de l'image depuis le 24/12/2026
  let centre = -1, large = -1, bord = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = -pos.getY(i);
    if (Math.abs(x) < 1 && Math.abs(z) < 1) centre = Math.max(centre, pr.getX(i));
    if (Math.abs(x) > ex / 2 + 2 && Math.abs(z) < 1) large = Math.max(large, pr.getX(i));
    if (Math.abs(x) > bx - 0.01 || Math.abs(z) > bz - 0.01) bord = Math.max(bord, ea.getW(i));
  }
  assert.ok(centre >= 0 && centre < 0.05, 'eau calme et claire sur les cases ' + centre);
  assert.ok(large > 0.9, 'eau profonde au large ' + large);
  assert.ok(bx > ex / 2 + 14, 'l\'eau doit continuer au loin ' + bx);
  assert.ok(bord < 0.01, 'bord de la nappe pas effacé ' + bord);
});

test('eau vivante : rien hors du marais', () => {
  for (const t of ['plaine', 'colline', 'bambou'] as const)
    assert.ok(!natureArena(ex, ez, t, { style: 'sol', sol: { couches: [couche()] }, eau: { style: 'A', vagues: new THREE.Texture() } }).getObjectByName('eau'), t);
});
