import { describe, expect, it } from 'vitest';
import { HEURES, REGLAGES, heureOn, heurePartie, heureProvince, lireHeure } from '../src/ui/heures';
import { INK } from '../src/ui/estampe3d';
import { versSoleil } from '../src/ui/ambiance3d';
import { avis } from '../src/ui/essaiHeures';
import { makeMap } from '../src/engine/campaign';

describe('heures de la journée (PC)', () => {
  it('sans ?heure=, le jeu démarre en plein jour', () => {
    expect(heureOn()).toBe('jour'); expect(lireHeure('')).toBeNull(); expect(lireHeure('?heure=midi')).toBeNull(); expect(lireHeure('?seed=5&heure=Nuit')).toBe('nuit');
  });
  it('« plein jour » est exactement la lumière validée du jeu', () => {
    const j = REGLAGES.jour;
    expect([j.soleil, j.force, j.ciel, j.sol, j.ambiance, j.fond, j.brume]).toEqual([INK.sun, INK.sunI, INK.hemiS, INK.hemiG, INK.hemiI, INK.bg, INK.fog]);
    expect(j.figurines).toBe(0); expect(j.lanternes).toBeFalsy();
  });
  it('lucioles la nuit seulement, brume à l’aube et la nuit seulement (Hervé, 22/12/2026)', () => {
    expect(HEURES.filter(h => REGLAGES[h].lucioles)).toEqual(['nuit']); expect(HEURES.filter(h => REGLAGES[h].brumeForce > 0)).toEqual(['aube', 'nuit']);
  });
  it('partie simple : la même heure pour la même partie, et les quatre heures sortent', () => {
    const vues = Array.from({ length: 200 }, (_, s) => heurePartie(s + 1)); expect(heurePartie(42)).toBe(heurePartie(42));
    for (const h of HEURES) expect(vues.filter(v => v === h).length).toBeGreaterThan(25);
  });
  it('campagne : plein jour à la 1re bataille, puis l’heure change à chaque province traversée', () => {
    const vues = new Set<string>();
    for (let s = 1; s <= 30; s++) { const ns = makeMap(s);
      for (const n of ns) { const h = heureProvince(s, n.step, n.id); vues.add(h); if (!n.step) expect(h).toBe('jour');
        for (const k of n.next) expect(heureProvince(s, ns[k].step, ns[k].id)).not.toBe(h); } }
    expect(vues.size).toBe(4);
  });
  it('le soleil se lève à gauche, se couche à droite et reste au-dessus de l’horizon', () => {
    expect(versSoleil(REGLAGES.aube.cap, REGLAGES.aube.hauteur).x).toBeLessThan(-0.5);
    expect(versSoleil(REGLAGES.crepuscule.cap, REGLAGES.crepuscule.hauteur).x).toBeGreaterThan(0.5);
    for (const h of HEURES) { const v = versSoleil(REGLAGES[h].cap, REGLAGES[h].hauteur); expect(v.y).toBeGreaterThan(0.25); expect(v.z).toBeLessThan(0); expect(v.length()).toBeCloseTo(1); }
  });
  it('avis de fluidité : 60 images par seconde = 16,7 ms', () => {
    expect(avis(8)).toMatch(/marge/); expect(avis(16)).toMatch(/juste/); expect(avis(25)).toMatch(/un peu/); expect(avis(50)).toBe('saccadé');
  });
});
