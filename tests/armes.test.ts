import { describe, it, expect } from 'vitest';
import { WEAPON_KEYS } from '../src/engine/board';
import { WEAPON_PICTO, WEAPON_LEN, weaponPicto } from '../src/ui/weaponArt';

describe('art des armes', () => {
  it('chaque arme du jeu a un picto et une longueur d\'illustration', () => {
    for (const k of WEAPON_KEYS) {
      expect(WEAPON_PICTO[k].d.length).toBeGreaterThan(100);
      expect(WEAPON_LEN[k]).toBeGreaterThan(0.3);
      expect(WEAPON_LEN[k]).toBeLessThanOrEqual(1);
    }
  });
  it('les trois sabres se distinguent par leur longueur (remarque d\'Hervé), dans le picto comme dans l\'illustration', () => {
    expect(WEAPON_LEN.wakizashi).toBeLessThan(WEAPON_LEN.katana);
    expect(WEAPON_LEN.katana).toBeLessThan(WEAPON_LEN.nodachi);
    expect(WEAPON_PICTO.wakizashi.w).toBeLessThan(WEAPON_PICTO.katana.w);
    expect(WEAPON_PICTO.katana.w).toBeLessThan(WEAPON_PICTO.nodachi.w);
  });
  it('le picto est un SVG carré à la couleur du texte, cadre commun à toutes les armes', () => {
    const svg = weaponPicto('katana', 20);
    expect(svg).toMatch(/^<svg [^>]*width="20" height="20"/);
    expect(svg).toContain('fill="currentColor"');
    const box = (k: Parameters<typeof weaponPicto>[0]) => weaponPicto(k).match(/viewBox="[-\d.]+ [-\d.]+ (\d+) (\d+)"/)!.slice(1).map(Number);
    // les trois sabres partagent le même cadre, pour que leurs longueurs se comparent
    for (const k of ['wakizashi', 'katana'] as const) expect(box(k)).toEqual(box('nodachi'));
  });
  it('l\'arc est dessiné plus grand et plus épais que l\'échelle commune (il paraissait trop petit, remarque d\'Hervé)', () => {
    const size = (k: Parameters<typeof weaponPicto>[0]) => +weaponPicto(k).match(/viewBox="[-\d.]+ [-\d.]+ (\d+)/)![1];
    expect(size('yumi')).toBeLessThan(size('nodachi') * 0.9);
    expect(weaponPicto('yumi')).toMatch(/stroke-width="\d+"/);
  });
});
