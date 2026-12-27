import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ASPECTS, aspectDe, campDe, ombrageDoux, REGLAGES, setAspect } from '../src/ui/aspectFig';
import { FIG_RAMP, figMaterial, RELIEF, weaponMesh } from '../src/ui/figurines3d';
import { duoDepart, echanger, TROUPES } from '../src/ui/essaiFigurines';
import { TYPE_KEYS } from '../src/engine/board';

afterEach(() => { setAspect(0, 'actuel'); setAspect(1, 'actuel'); });
const contour = (camp: 0 | 1) => (weaponMesh('katana', camp).children[0] as THREE.Mesh).material as THREE.Material;
describe('aspect des figurines (atelier)', () => {
  it('le jeu garde l’aspect actuel tant que l’atelier n’y touche pas', () => {
    expect([aspectDe(0), aspectDe(1)]).toEqual(['actuel', 'actuel']);
    for (const r of REGLAGES) { expect(r.uTrait.value.toArray()).toEqual([1, 0]); expect(r.uPlateau.value.toArray()).toEqual([0.72, 1]); }
    const m = figMaterial(null); expect(m.gradientMap!.image.width).toBe(FIG_RAMP.length); expect(m.normalScale.x).toBe(RELIEF); expect(contour(0).visible).toBe(true);
  });
  it('chaque camp a le sien, matières déjà créées ou non, et « actuel » remet tout', () => {
    const a = figMaterial(null), b = figMaterial(null, null, 'homme'), rampe = a.gradientMap;
    setAspect(0, 'meshy'); const c = figMaterial(null);
    for (const m of [a, c]) { expect(m.gradientMap).toBe(ombrageDoux()); expect(m.normalScale.x).toBe(RELIEF * ASPECTS.meshy.relief); }
    expect(b.gradientMap).toBe(rampe); expect([contour(0).visible, contour(1).visible]).toEqual([false, true]); expect(REGLAGES[1].uTrait.value.x).toBe(1);
    setAspect(0, 'actuel'); for (const m of [a, c]) { expect(m.gradientMap).toBe(rampe); expect(m.normalScale.x).toBe(RELIEF); } expect(contour(0).visible).toBe(true);
  });
  it('reconnaît le camp d’une figurine et d’un cheval', () => {
    expect(['roi-hishi', 'cheval-mitsuboshi', 'brun-0', 'pommele-0', 'brun-1', 'pommele-1'].map(campDe)).toEqual([0, 1, 0, 0, 1, 1]);
  });
  it('propose les cinq troupes ; au départ, l’aspect actuel est à côté de la figurine Meshy', () => {
    expect(new Set(TROUPES.map(t => t[0]))).toEqual(new Set(TYPE_KEYS));
    const d = duoDepart(); expect(d.map(h => h.aspect)).toEqual(['meshy', 'actuel']); echanger(d); expect(d.map(h => h.aspect)).toEqual(['actuel', 'meshy']);
  });
});
