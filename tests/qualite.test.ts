// Modes d'affichage « Normal » et « Élevé » (Hervé, 27/12/2026) : « Élevé » est l'image complète, « Normal » n'enlève que de l'herbe, de la brume et des ombres de feuilles.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import * as Q from '../src/ui/qualite';
import { tallGrass } from '../src/ui/estampe3d';
import { brancherBrume } from '../src/ui/brume3d';

afterEach(() => { Q.essayerQualite(null); Q.reglerQualite('elevee'); Q.poserQualite('arene'); Q.guetterLenteur(null); });
const dessine = (m: THREE.InstancedMesh, l: Q.Lieu) => { Q.poserQualite(l); (m.onBeforeRender as () => void)(); return m.count; };

describe('qualité de l’affichage', () => {
  it('« Élevé » au départ, et pour tout réglage illisible', () => { expect(Q.qualiteOn()).toBe('elevee'); for (const v of [null, '', 'x', '{}']) expect(Q.lireQualite(v)).toBe('elevee'); expect(Q.lireQualite('normale')).toBe('normale'); });
  it('« Élevé » ne retire rien : toute l’herbe, à sa largeur, la brume et les ombres de feuilles entières', () => {
    for (const l of ['arene', 'plateau'] as const) { expect(Q.LEVIERS.elevee[l]).toEqual({ herbe: 1, large: 1, brume: 2, feuilles: 1 }); Q.poserQualite(l); expect([...Q.QUALITE]).toEqual([1, 2]); }
  });
  it('« Normal » : un tiers de l’herbe dans l’arène, 60 % sur le plateau, tout de suite et sans rien reconstruire', () => {
    const m = tallGrass(1000, r => [r(), 0, r(), 1]); expect(dessine(m, 'arene')).toBe(1000);
    let vu = 0; Q.surQualite(() => vu++); Q.reglerQualite('normale'); expect(vu).toBe(1);
    expect(dessine(m, 'arene')).toBe(350); expect(dessine(m, 'plateau')).toBe(600); expect(Q.QUALITE[1]).toBe(1);
    Q.reglerQualite('elevee'); expect(dessine(m, 'arene')).toBe(1000);
  });
  it('deux semis dans le même dessin : « Normal » éclaircit les deux, jamais un seul', () => {
    const m = tallGrass(1000, r => [r(), 0, 0, 1], 1, [0xffffff], { count: 1000, place: r => [100 + r(), 0, 0, 1], seed: 2, tones: [0xffffff] }), M = new THREE.Matrix4();
    Q.reglerQualite('normale'); const n = dessine(m, 'plateau'); let loin = 0; for (let i = 0; i < n; i++) { m.getMatrixAt(i, M); if (M.elements[12] > 50) loin++; }
    expect(loin / n).toBeGreaterThan(.44); expect(loin / n).toBeLessThan(.56);
  });
  it('un seul tableau partagé par toutes les matières, sinon la brume garderait l’ancien mode', () => {
    brancherBrume(); for (const n of ['toon', 'standard', 'basic'] as const) expect(THREE.UniformsUtils.clone(THREE.ShaderLib[n].uniforms).uQualite.value).toBe(Q.QUALITE);
  });
  it('l’atelier montre un mode sans toucher au choix du joueur', () => { Q.essayerQualite('normale'); expect(Q.qualiteOn()).toBe('normale'); Q.essayerQualite(null); expect(Q.qualiteOn()).toBe('elevee'); });
});
describe('jeu lent', () => {
  const joue = (ms: number, n: number, t = 1000) => { for (let i = 0; i < n; i++) Q.noterImage(t += ms, true); return t; };
  const total = Q.CHAUFFE + Q.MESUREES + 1;
  it('« Normal » est proposé une seule fois si les mouvements restent lents', () => { const f = vi.fn(); Q.guetterLenteur(f); joue(40, total - 1); expect(f).not.toHaveBeenCalled(); joue(40, total * 3, 1e6); expect(f).toHaveBeenCalledTimes(1); });
  it('jamais à la fluidité mesurée par Hervé (49 images par seconde), ni après un début lent', () => { const f = vi.fn(); Q.guetterLenteur(f); joue(20.4, joue(60, Q.CHAUFFE) && total * 4, 1e6); expect(f).not.toHaveBeenCalled(); });
  it('l’écran au repos et une page cachée ne comptent pas', () => { const f = vi.fn(); Q.guetterLenteur(f); let t = 1000; for (let i = 0; i < total * 2; i++) { Q.noterImage(t += 100, true); Q.noterImage(t += 100, false); } joue(1000, total * 2, t); expect(f).not.toHaveBeenCalled(); });
  it('rien à proposer quand « Normal » est déjà choisi', () => { const f = vi.fn(); Q.reglerQualite('normale'); Q.guetterLenteur(f); joue(60, total * 2); expect(f).not.toHaveBeenCalled(); });
});
