import { describe, it, expect } from 'vitest';
import { WEAPON_KEYS } from '../src/engine/board';
import { SABRES, marksWidth, MARK_H, MARK_PX } from '../src/ui/marques3d';

// Repères des figurines dans l'arène (Hervé, 21/12/2026) : chevrons, arme, étoiles, à la place du rond blanc.
describe('repères des figurines', () => {
  it('trois lettres pour les sabres seulement', () => {
    expect(WEAPON_KEYS.map(k => SABRES[k] ?? '')).toEqual(['wak.', 'kat.', 'nod.', '', '']);
  });
  it('trois étoiles, le rang et l\'arme tiennent dans les deux tiers d\'une case', () => {
    const w = marksWidth([{ k: 'rang', type: 'roi' }, { k: 'arme', weapon: 'nodachi' }, { k: 'etoiles', n: 3 }]) / MARK_PX * MARK_H;
    expect(w).toBeLessThan(0.65);
  });
});
