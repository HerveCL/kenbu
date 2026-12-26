import { readdirSync, readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { embleme, emblemeTitre } from '../src/ui/bandeau';
import { TEAM } from '../src/ui/blason';

describe('emblèmes des clans', () => {
  it('deux emblèmes différents, à la couleur de leur clan et à la taille demandée', () => {
    expect(emblemeTitre(0, 26)).not.toEqual(emblemeTitre(1, 26));
    for (const t of [0, 1] as const) { expect(emblemeTitre(t, 26)).toContain(`fill="${TEAM[t]}"`); expect(emblemeTitre(t, 26)).toContain('class="kamon" width="26" height="26"'); }
  });
  it('le même dessin que sur les portraits de la file', () => {
    const dessin = (s: string) => s.slice(s.indexOf('>') + 1);
    for (const t of [0, 1] as const) expect(dessin(emblemeTitre(t, 26))).toBe(dessin(embleme(t)));
  });
  it('les anciens blasons, ceux de vraies familles, ne reviennent dans aucun écran', () => {
    for (const f of readdirSync('src/ui').filter(f => f.endsWith('.ts'))) expect(readFileSync('src/ui/' + f, 'utf8')).not.toMatch(/M 272\.5 4\.7|M 273\.5 4\.7/);
  });
});
