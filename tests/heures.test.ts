import { describe, expect, it } from 'vitest';
import { HEURES, REGLAGES, heureOn, lireHeure } from '../src/ui/heures';
import { INK } from '../src/ui/estampe3d';
import { versSoleil } from '../src/ui/ambiance3d';
import { avis } from '../src/ui/essaiHeures';

describe('heures de la journée (essai, PC)', () => {
  it('sans ?heure=, le jeu garde sa lumière habituelle', () => {
    expect(heureOn()).toBeNull(); expect(lireHeure('')).toBeNull(); expect(lireHeure('?heure=midi')).toBeNull(); expect(lireHeure('?seed=5&heure=Nuit')).toBe('nuit');
  });
  it('« plein jour » est exactement la lumière validée du jeu', () => {
    const j = REGLAGES.jour;
    expect([j.soleil, j.force, j.ciel, j.sol, j.ambiance, j.fond, j.brume]).toEqual([INK.sun, INK.sunI, INK.hemiS, INK.hemiG, INK.hemiI, INK.bg, INK.fog]);
    expect(j.figurines).toBe(0); expect(j.air).toBeUndefined(); expect(j.lanternes).toBeFalsy();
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
