import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { ROBES, robeDe } from '../src/ui/robes';
import { BLASONS, poserAdversaire } from '../src/ui/blason';
import { CARACTERES } from '../src/engine/clans';
import { buildAnimFigure, pairHorses, pickAnim, prepareAnim } from '../src/ui/anim3d';

const cav = (portrait: number, owner: 0 | 1 = 1) => ({ id: 1, type: 'cavalier' as const, owner, portrait });
describe('robe des chevaux (Hervé, 27/12/2026) : brun ou pommelé, jamais la couleur du clan', () => {
  afterEach(() => poserAdversaire());
  it('chaque clan a une ou deux robes, les deux servent, et un homme garde son cheval', () => {
    for (const c of ['Hishi', ...Object.keys(CARACTERES)]) expect(ROBES[c]?.length, c).toBeGreaterThan(0);
    expect(new Set(Object.values(ROBES).flat())).toEqual(new Set(['brun', 'pommele']));
    for (const c of Object.keys(CARACTERES)) {
      poserAdversaire(c); const vues = Array.from({ length: 9 }, (_, n) => robeDe(cav(n)));
      expect(new Set(vues), c).toEqual(new Set(ROBES[c])); expect(robeDe({ ...cav(4), id: 77 })).toBe(vues[4]);
    }
    expect(new Set([0, 1].map(n => robeDe(cav(n, 0))))).toEqual(new Set(['brun', 'pommele']));
    expect(robeDe({ ...cav(0), type: 'soldat' })).toBeUndefined();
  });
  it('aucun clan ne reteint une robe ; seul le harnais change', () => {
    for (const b of Object.values(BLASONS)) expect(b.armure || {}).not.toHaveProperty('robe');
    const lire = (k: string) => prepareAnim(k, JSON.parse(readFileSync(`src/assets/figurines-anim/${k}.json`, 'utf8')), new THREE.Texture());
    const lib = pairHorses(Object.fromEntries(['cavalier-hishi', 'cheval-hishi', 'cavalier-mitsuboshi', 'cheval-mitsuboshi'].map(k => [k, lire(k)])));
    for (const o of [0, 1] as const) for (const [r, modele] of [['brun', 'cheval-hishi'], ['pommele', 'cheval-mitsuboshi']] as const) {
      const af = pickAnim(lib, 'cavalier', o, r)!; expect(af.horse!.key).toBe(modele); expect(af.horse!.teinte).toBe(`${r}-${o}`);
      const g = buildAnimFigure(af, { type: 'cavalier', owner: o, radius: 0.4, lines: 2, lacquer: 0, top: 0, plateau: true }); expect(g.userData.anim.horse()).toBe('idle');
      for (const m of [af.horse!.mat, af.horse!.matPlateau!] as THREE.MeshToonMaterial[]) {
        const sh = { uniforms: {} as Record<string, unknown>, fragmentShader: THREE.ShaderLib.toon.fragmentShader, vertexShader: '' }; m.onBeforeCompile(sh as never, null as never);
        expect(sh.fragmentShader.includes('float cuir'), 'harnais').toBe(true); expect(sh.fragmentShader).not.toMatch(/uRobe|uToile|uSombre/); expect(Object.keys(sh.uniforms).sort()).toEqual(m === af.horse!.matPlateau ? ['uCordons', 'uPart', 'uPlateau'] : ['uCordons', 'uPart']); // uPlateau : clarté de la peinture sur le plateau, pas une couleur
      }
    }
  });
});
