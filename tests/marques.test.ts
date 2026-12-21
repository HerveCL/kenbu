import { describe, it, expect } from 'vitest';
import { markStyle, marksWidth, MARK_PX } from '../src/ui/marques3d';

// Repères des figurines dans l'arène (Hervé, 21/12/2026) : chevrons, arme, étoiles, à la place du rond blanc.
describe('repères des figurines', () => {
  it('maquette choisie par l\'adresse, A sinon', () => {
    expect(markStyle('')).toBe('A'); expect(markStyle('?marques=B')).toBe('B'); expect(markStyle('?marques=rond')).toBe('rond'); expect(markStyle('?marques=x')).toBe('A');
  });
  it('trois étoiles, le rang et l\'arme tiennent dans la largeur d\'une case', () => {
    const w = marksWidth([{ k: 'rang', type: 'roi' }, { k: 'arme', weapon: 'nodachi' }, { k: 'etoiles', n: 3 }]) / MARK_PX * 0.21;
    expect(w).toBeLessThan(1);
  });
});
