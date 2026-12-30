import { expect, it } from 'vitest';
import { portraitHtml } from '../src/ui/portraits';
import { placer, reste } from '../src/ui/vie';

it('chaque portrait d\'un homme du clan porte de quoi raconter sa vie, jamais celui d\'un ennemi ni d\'un inconnu', () => {
  expect(portraitHtml({ owner: 0, type: 'soldat', portrait: 3, name: 'A"<b' })).toContain('data-vie="soldat.3" data-nom="A&quot;&lt;b"');
  expect(portraitHtml({ owner: 1, type: 'soldat', portrait: 3, name: 'Kai' })).not.toContain('data-vie');
  expect(portraitHtml({ owner: 0, type: 'soldat', portrait: 3 })).not.toContain('data-vie');
});
it('l\'aide de l\'endroit passe dans le papier, sans répéter le nom ni la vie', () => {
  expect(reste('Zenbei. Un clic : le voir de près', 'Zenbei', 'v')).toBe('Un clic : le voir de près');
  expect(reste('Zenbei, mort en Kai', 'Zenbei', 'v')).toBe('Mort en Kai');
  expect(reste('Zenbei', 'Zenbei', 'v')).toBe(''); expect(reste('v', 'Zenbei', 'v')).toBe('');
});
it('le papier reste entier à l\'écran et ne couvre jamais l\'homme', () => {
  for (const [W, H] of [[1920, 1080], [1100, 620]]) for (const x of [0, 300, W - 90]) for (const y of [0, 250, H - 90]) for (const c of [66, 200]) {
    const h = { left: x, right: Math.min(W, x + c), top: y, bottom: Math.min(H, y + c) }, p = placer(h, 430, 260, W, H);
    expect(p.x).toBeGreaterThanOrEqual(8); expect(p.y).toBeGreaterThanOrEqual(8); expect(p.x + 430).toBeLessThanOrEqual(W - 8); expect(p.y + 260).toBeLessThanOrEqual(H - 8);
    expect(p.x < h.right && h.left < p.x + 430 && p.y < h.bottom && h.top < p.y + 260).toBe(false);
  }
});
