import { describe, it, expect } from 'vitest';
import { RANK, rankIcon } from '../src/ui/pictos';
import { TYPES } from '../src/engine/board';

describe('chevrons de rang', () => {
  it('3 chevrons pour le daimyō, 2 pour le kiba-musha, 1 pour l\'ashigaru (même ordre que les points)', () => {
    expect(RANK).toEqual({ roi: 3, cavalier: 2, soldat: 1 });
    (['roi', 'cavalier', 'soldat'] as const).forEach(t => {
      const svg = rankIcon(t);
      expect(svg.match(/<path /g)!.length).toBe(RANK[t]);
      expect(svg).toContain(`Rang ${RANK[t]} sur 3`);
      expect(RANK[t]).toBe(TYPES[t].cost);
    });
  });
  it('les chevrons restent dans leur cadre', () => {
    (['roi', 'cavalier', 'soldat'] as const).forEach(t => {
      [...rankIcon(t).matchAll(/M[\d.]+ ([\d.]+) L[\d.]+ ([\d.]+)/g)].forEach(m => { expect(+m[1]).toBeLessThanOrEqual(17); expect(+m[2]).toBeGreaterThanOrEqual(1); });
    });
  });
});
