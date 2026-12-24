import { describe, expect, it } from 'vitest';
import { dansContour } from '../src/ui/hexmath';

describe('nom du terrain : la souris est-elle encore sur la case ?', () => {
  const hex = Array.from({ length: 6 }, (_, i) => ({ x: 100 + Math.cos(i * Math.PI / 3) * 50, y: 80 + Math.sin(i * Math.PI / 3) * 30 }));
  it('dedans et dehors, quel que soit le sens du contour', () => {
    for (const p of [hex, [...hex].reverse()]) {
      expect(dansContour(p, 100, 80)).toBe(true); expect(dansContour(p, 145, 80)).toBe(true);
      expect(dansContour(p, 155, 80)).toBe(false); expect(dansContour(p, 100, 108)).toBe(false); expect(dansContour(p, 146, 100)).toBe(false);
    }
  });
});
