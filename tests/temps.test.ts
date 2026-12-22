// Temps de la campagne (Hervé, 22/12/2026) : une année, deux étapes par saison ; et tracé des routes (l'étendard ne marche pas sur la mer).
import { expect, it } from 'vitest';
import { jourEtape, saisonDu, SAISONS } from '../src/engine/temps';
import { STEPS } from '../src/engine/campaign';
import DATA from '../src/ui/carteRoutes.json';

it('deux étapes par saison, du printemps à l\'hiver, quelle que soit la longueur des routes', () => {
  for (const km of [0, 60, 300, 2000]) {
    const s = Array.from({ length: STEPS }, (_, k) => saisonDu(jourEtape(k, STEPS, km)).key);
    expect(s).toEqual(SAISONS.flatMap(x => [x.key, x.key]));
  }
  expect(jourEtape(0, STEPS)).toBe(1);
});
it('les jours avancent toujours, et la campagne tient dans l\'année (anciennes campagnes en 6 étapes comprises)', () => {
  for (const n of [6, STEPS]) for (let k = 1; k < n; k++) {
    expect(jourEtape(k, n, 0)).toBeGreaterThan(jourEtape(k - 1, n, 2000) + 5); expect(jourEtape(k, n, 2000)).toBeLessThanOrEqual(365);
  }
});
it('saisons : bornes', () => { expect(saisonDu(1).nom).toBe('Printemps'); expect(saisonDu(91).nom).toBe('Printemps'); expect(saisonDu(92).nom).toBe('Été'); expect(saisonDu(365).nom).toBe('Hiver'); });
it('aucune route au large de la côte nord ni au bord de la feuille (22/12/2026 : Etchū–Echigo passait en pleine mer)', () => {
  // la côte, d'ouest en est ; la mer est au-dessus
  const cote = [[665, 113], [700, 104], [735, 95], [770, 91], [812, 72], [850, 69], [892, 47], [925, 27], [945, 8]];
  for (const [k, r] of Object.entries(DATA.routes as unknown as Record<string, [number, number][]>)) for (const [x, y] of r) {
    expect(y > 10 && y < 746, k).toBe(true);
    const i = cote.findIndex(p => p[0] > x); if (i < 1) continue;
    const [a, b] = [cote[i - 1], cote[i]], lim = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    expect(y, `${k} en mer à ${x},${y}`).toBeGreaterThan(lim - 4);
  }
});
