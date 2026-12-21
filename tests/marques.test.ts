import { describe, it, expect } from 'vitest';
import { markShown, marksWidth, MARK_H, MARK_PX } from '../src/ui/marques3d';

// Repères des figurines dans l'arène (Hervé, 21/12/2026) : chevrons, arme, étoiles, à la place du rond blanc.
describe('repères des figurines', () => {
  it('montrés selon la maquette ; Alt les montre tous ; l\'étiquette du survol les remplace', () => {
    const joue = { active: true }, cible = { active: false, target: { dmg: 1 } }, autre = { active: false };
    expect([joue, cible, autre].map(f => markShown('mini', f, false, false))).toEqual([true, true, true]);
    expect([joue, cible, autre].map(f => markShown('moment', f, false, false))).toEqual([true, true, false]);
    expect([joue, cible, autre].map(f => markShown('survol', f, false, false))).toEqual([false, false, false]);
    expect(markShown('survol', autre, true, false)).toBe(true); expect(markShown('mini', joue, true, true)).toBe(false);
  });
  it('trois étoiles, le rang et l\'arme tiennent dans les deux tiers d\'une case', () => {
    const w = marksWidth([{ k: 'rang', type: 'roi' }, { k: 'arme', weapon: 'nodachi' }, { k: 'etoiles', n: 3 }]) / MARK_PX * MARK_H;
    expect(w).toBeLessThan(0.65);
  });
});
