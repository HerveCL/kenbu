import { describe, it, expect } from 'vitest';
import { turnTagText } from '../src/ui/turnTag';

describe('coin du plateau (n° du tour)', () => {
  it('affiche seulement le tour tant que la nulle est loin', () => {
    expect(turnTagText(6, 0, 30)).toBe('Tour 6');
    expect(turnTagText(12, 19, 30)).toBe('Tour 12');
  });
  it('prévient à 10 tours sans combat de la nulle', () => {
    expect(turnTagText(12, 20, 30)).toBe('Tour 12 · nulle dans 10 tours sans combat');
    expect(turnTagText(16, 29, 30)).toBe('Tour 16 · nulle dans 1 tour sans combat');
  });
});
