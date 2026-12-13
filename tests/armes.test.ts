import { describe, it, expect } from 'vitest';
import { WEAPON_KEYS } from '../src/engine/board';
import { WEAPON_ICON, SWORD_LEN, WEAPON_LEN, weaponPicto } from '../src/ui/weaponArt';

describe('art des armes', () => {
  it('chaque arme du jeu a un picto et une longueur d\'illustration', () => {
    for (const k of WEAPON_KEYS) {
      expect(WEAPON_ICON[k].length).toBeGreaterThan(80);
      expect(WEAPON_LEN[k]).toBeGreaterThan(0.3);
      expect(WEAPON_LEN[k]).toBeLessThanOrEqual(1);
    }
  });
  it('les trois sabres se distinguent par leur longueur (remarque d\'Hervé), dans le picto comme dans l\'illustration', () => {
    expect(WEAPON_LEN.wakizashi).toBeLessThan(WEAPON_LEN.katana);
    expect(WEAPON_LEN.katana).toBeLessThan(WEAPON_LEN.nodachi);
    expect(SWORD_LEN.katana - SWORD_LEN.wakizashi).toBeGreaterThanOrEqual(5);
    expect(SWORD_LEN.nodachi - SWORD_LEN.katana).toBeGreaterThanOrEqual(5);
  });
  it('le picto est un SVG carré à la couleur du texte, même cadre pour toutes les armes', () => {
    const svg = weaponPicto('katana', 20);
    expect(svg).toMatch(/^<svg [^>]*width="20" height="20"/);
    expect(svg).toContain('fill="currentColor"');
    for (const k of WEAPON_KEYS) expect(weaponPicto(k)).toContain('viewBox="-16 -16 32 32"');
  });
  it('pictos lisibles en petit : traits épais, le plus long sabre et l\'arc occupent presque tout le cadre (remarque d\'Hervé : trop fins, surtout l\'arc)', () => {
    expect(SWORD_LEN.nodachi).toBeGreaterThanOrEqual(30);
    const sw = [...WEAPON_ICON.yumi.matchAll(/stroke-width="([\d.]+)"/g)].map(m => +m[1]);
    expect(Math.max(...sw)).toBeGreaterThanOrEqual(2.5);
    expect(WEAPON_ICON.yumi).toMatch(/M-15\.5 .* 15\.5 /);
  });
});
