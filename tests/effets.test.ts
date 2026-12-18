import { describe, it, expect } from 'vitest';
import { WEAPONS, WEAPON_KEYS } from '../src/engine/board';
import { EFFET_PICTO, WEAPON_EFFET, EFFET_NAME, effetPicto } from '../src/ui/effetPictos';
import type { EffetKey } from '../src/ui/effetPictos';
import { readFileSync } from 'node:fs';

describe('pictos des effets d\'armes (planche d\'Hervé)', () => {
  it('portée, recul et double coup : un picto carré, à la couleur du texte, avec un nom', () => {
    for (const k of ['range', 'push', 'double'] as EffetKey[]) {
      expect(EFFET_PICTO[k].d).toMatch(/^M /);
      expect(EFFET_NAME[k].length).toBeGreaterThan(3);
      expect(effetPicto(k, 20)).toMatch(/width="20" height="20"[^>]*><path fill="currentColor"/);
    }
  });
  it('seuls l\'arc, le kanabō et le nodachi ont un effet, et ces armes existent', () => {
    expect(Object.keys(WEAPON_EFFET).sort()).toEqual(['kanabo', 'nodachi', 'yumi']);
    for (const w of Object.keys(WEAPON_EFFET)) expect(WEAPON_KEYS).toContain(w);
    expect(WEAPONS.yumi).toBeTruthy();
  });
  it('le titre 剣舞 calligraphié est rouge #c3362b, comme le titre du jeu', () => {
    const svg = readFileSync(new URL('../src/assets/accueil/titre-kenbu.svg', import.meta.url), 'utf8');
    expect(svg).toContain('fill="#c3362b"');
    expect(svg).toMatch(/viewBox="0 0 \d+ \d+"/);
  });
});
