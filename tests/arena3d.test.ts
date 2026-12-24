import { describe, it, expect } from 'vitest';
import { arWorld, arCell, arSize, arCoins, tirets } from '../src/ui/hexmath';
import { dist } from '../src/engine/arena';

const G = { w: 6, h: 8 };
const toutes = Array.from({ length: 48 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) }));
describe('arène en relief : cases hexagonales ↔ positions', () => {
  it('chaque case revient à elle-même, du centre jusque près de ses six coins', () => {
    for (const { x, y } of toutes) { const w = arWorld(x, y, G); for (const p of [{ x: 0, z: 0 }, ...arCoins(0.95)]) expect(arCell(w.x + p.x, w.z + p.z, G)).toEqual({ x, y }); }
  });
  it('deux cases voisines dans les règles se touchent à l\'écran, les autres non', () => {
    for (const a of toutes) for (const b of toutes) { const p = arWorld(a.x, a.y, G), q = arWorld(b.x, b.y, G), d = Math.hypot(p.x - q.x, p.z - q.z);
      expect(dist(a, b) === 1).toBe(d > 0.1 && d < 1.2); }
  });
  it('arène centrée, en longueur, ton clan (y = 7) à gauche, l\'adversaire (y = 0) à droite', () => {
    const { ex, ez } = arSize(G), pts = toutes.flatMap(c => { const w = arWorld(c.x, c.y, G); return arCoins().map(p => ({ x: w.x + p.x, z: w.z + p.z })); });
    expect(ex).toBeGreaterThan(ez);
    expect(Math.min(...pts.map(p => p.x))).toBeCloseTo(-ex / 2); expect(Math.max(...pts.map(p => p.x))).toBeCloseTo(ex / 2);
    expect(Math.min(...pts.map(p => p.z))).toBeCloseTo(-ez / 2); expect(Math.max(...pts.map(p => p.z))).toBeCloseTo(ez / 2);
    expect(arWorld(0, 7, G).x).toBeLessThan(-3); expect(arWorld(0, 0, G).x).toBeGreaterThan(3);
  });
  it('hors de l\'arène : aucune case, même dans les creux du bord', () => {
    const { ex, ez } = arSize(G); for (const [x, z] of [[-ex / 2 - 0.1, 0], [ex / 2 + 0.1, 0], [0, -ez / 2 - 0.1], [0, ez / 2 + 0.1], [-ex / 2 + 0.05, -2.5]]) expect(arCell(x, z, G)).toBeNull();
  });
});
describe('zone d\'un adversaire survolé : contour en tirets', () => {
  it('deux tirets par bord, égaux, séparés aussi au coin des cases', () => {
    const [p, q] = tirets([{ a: { x: 0, z: 0 }, b: { x: 1, z: 2 } }]);
    expect(p.b.x - p.a.x).toBeCloseTo(q.b.x - q.a.x); expect(q.a.x - p.b.x).toBeCloseTo(p.a.x + (1 - q.b.x)); expect(p.a.x).toBeGreaterThan(0); expect(q.b.z).toBeCloseTo(1.84);
  });
});
