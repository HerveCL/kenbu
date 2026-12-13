import { describe, it, expect } from 'vitest';
import { KAMON, kamon, kamonIcon, TEAM } from '../src/ui/pictos';

describe('kamon des clans (planche d\'Hervé)', () => {
  it('deux blasons différents, dessinés en tracé', () => {
    expect(KAMON[0].d).not.toEqual(KAMON[1].d);
    for (const k of KAMON) expect(k.d.length).toBeGreaterThan(200);
  });
  it('kamon() se place dans un dessin SVG à la bonne taille et couleur', () => {
    expect(kamon(0, 50, 40, 10, '#fff')).toMatch(/^<svg x="40" y="30" width="20" height="20"[^>]*><path fill="#fff"/);
  });
  it('l\'icône HTML prend la couleur du clan par défaut', () => {
    expect(kamonIcon(1, 20)).toContain(`fill="${TEAM[1]}"`);
    expect(kamonIcon(0)).toContain('aria-label="Kamon du Clan Hishi"');
  });
});
