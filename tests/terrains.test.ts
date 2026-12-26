import { test, expect } from 'vitest';
import * as S from '../src/engine/board';
import { terrainPlateau, terrainCombat } from '../src/ui/terrainText';

test('marais : 2 points pour le cavalier, 1 pour les autres (choix d\'Hervé)', () => {
  expect(S.moveCost('riziere', 'cavalier')).toBe(2);
  expect(S.moveCost('riziere', 'soldat')).toBe(1);
  expect(S.moveCost('riziere', 'roi')).toBe(1);
  expect(S.moveCost('bambou', 'cavalier')).toBe(2);
  expect(S.moveCost('plaine', 'cavalier')).toBe(1);
});

test('le déplacement sur le plateau applique ce coût : un cavalier entre dans un marais voisin pour 2 points', () => {
  const g = S.newGame({ seed: 1, terrain: false, shape: 'allonge' });
  const mk = (id: number, type: S.UnitType, q: number, r: number): S.Unit => ({ id, owner: 0, type, weapon: 'katana', q, r, xp: 0, leftZone: true, revealed: false, attacking: false, moved: 0 });
  const cav = mk(1, 'cavalier', 0, 0), sol = mk(2, 'soldat', 0, 1); g.units.push(cav, sol);
  g.phase = 'play'; g.turn = 0; g.movesLeft = 3;
  g.terrain[S.key(1, 0)] = 'riziere'; g.terrain[S.key(1, 1)] = 'riziere';
  expect(S.reachable(g, cav).get(S.key(1, 0))!.cost).toBe(2);
  expect(S.reachable(g, sol).get(S.key(1, 1))!.cost).toBe(1);
});

test('textes des terrains : une ligne Plateau, une ligne Combat, chiffres lus dans les règles', () => {
  expect(terrainPlateau('riziere')).toEqual(['À traverser : 1 point', 'Kiba-musha : 2 points']);
  expect(terrainPlateau('bambou')).toEqual(['À traverser : 2 points']);
  expect(terrainCombat('bambou')).toEqual(['Wakizashi : DÉG +1', 'Nodachi : DÉG −1', 'Yumi : portée 2']);
  expect(terrainCombat('plaine')).toEqual(['Yumi : portée 4']);
  for (const t of ['plaine', 'bambou', 'colline', 'riziere'] as const) expect(terrainCombat(t).join(' ')).not.toMatch(/traversée|point|obstacle/); // nombre d'obstacles retiré (Hervé, 15/12/2026)
});

test('étiquette du terrain de l\'arène ouverte : texte clair sur fond sombre (Hervé, 20/12/2026 : illisible sur le décor)', async () => {
  const { readFileSync } = await import('node:fs');
  // PC : même encre que le bandeau du bas (lavis d'encre, Hervé 22/12/2026), presque opaque, et une largeur qui fait passer à la ligne
  const css = readFileSync('src/ui/bandeau.css', 'utf8'), rule = css.match(/html\[data-pc=N\] \.atip\{([^}]*)\}/)?.[1] || '';
  const encre = css.match(/--encre:(#[0-9a-f]{6})/)?.[1];
  if (!encre || !rule.includes('background:' + encre + 'f0')) throw new Error('.atip pas sur la même encre que le bandeau du bas');
  if (!/width:\d+px/.test(rule)) throw new Error('.atip sans largeur');
});
