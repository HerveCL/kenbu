// Schémas des bonus de combat (Hervé, 25/12/2026) : le papier de l'arène parle de la bonne règle, au bon moment, et chaque schéma se dessine.
import { test, expect } from 'vitest';
import * as Arena from '../src/engine/arena';
import type { Combat, Unit, UnitType, WeaponKey, TerrainKey } from '../src/engine/board';
import { BONUS, bonusEnJeu, dessin, DUREE, ORDRE } from '../src/ui/schemas';

type Pose = [UnitType, WeaponKey, number, number];
function scene(moi: Pose[], lui: Pose[], terrain: TerrainKey = 'plaine') {
  const u = (p: Pose, id: number, owner: 0 | 1) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true, revealed: true }) as unknown as Unit;
  const A = Arena.create({ q: 0, r: 0, terrain, att: moi.map((p, i) => u(p, i + 1, 0)), def: lui.map((p, i) => u(p, i + 51, 1)) } as Combat, { seed: 3, kanabo: 'B' });
  A.obs.clear(); [...moi.map((p, i) => [i + 1, p] as const), ...lui.map((p, i) => [i + 51, p] as const)].forEach(([id, p]) => { const f = Arena.fighter(A, id)!; f.x = p[2]; f.y = p[3]; });
  A.active = 1; A.moved = false; return bonusEnJeu(A, Arena.fighter(A, 1)!);
}
const LOIN: Pose = ['soldat', 'katana', 5, 0];

test('la charge s\'explique dès qu\'elle est possible, jamais au marais ni avec un arc', () => {
  expect(scene([['cavalier', 'katana', 2, 6]], [['roi', 'wakizashi', 2, 2]])).toEqual(['charge']);
  expect(scene([['cavalier', 'katana', 2, 6]], [['roi', 'wakizashi', 2, 2]], 'riziere')).not.toContain('charge');
  expect(scene([['cavalier', 'yumi', 2, 6]], [['roi', 'wakizashi', 2, 2]])).not.toContain('charge');
  expect(scene([['roi', 'katana', 2, 6]], [['roi', 'wakizashi', 2, 2]])).toEqual([]);
});
test('un coup à craindre passe avant les bonus', () => {
  const r = scene([['soldat', 'katana', 2, 3], ['soldat', 'katana', 2, 5]], [['roi', 'katana', 2, 4], LOIN]);
  expect(r[0]).toBe('quitter'); expect(r).toContain('deux');
});
test('un pion plus vif que l\'ennemi collé à lui n\'a rien à craindre', () => {
  expect(scene([['cavalier', 'wakizashi', 2, 3]], [['roi', 'katana', 2, 4]])).not.toContain('quitter');
});
test('côte à côte : quand la cible est protégée, et quand ton ashigaru l\'est', () => {
  expect(scene([['roi', 'katana', 2, 3]], [['soldat', 'katana', 2, 4], ['soldat', 'katana', 1, 4]])).toContain('cote');
  expect(scene([['soldat', 'katana', 0, 7], ['soldat', 'katana', 0, 6]], [LOIN])).toEqual(['cote']);
});
test('le rempart : pour le hatamoto, pour l\'allié qu\'il touche, et face à un ennemi abrité', () => {
  expect(scene([['hatamoto', 'katana', 0, 7], ['roi', 'katana', 0, 6]], [LOIN])).toEqual(['rempart']); expect(scene([['roi', 'katana', 0, 7], ['hatamoto', 'katana', 0, 6]], [LOIN])).toEqual(['rempart']);
  expect(scene([['roi', 'katana', 2, 3]], [['roi', 'katana', 2, 4], ['hatamoto', 'katana', 2, 5]])).toContain('rempart'); expect(scene([['hatamoto', 'katana', 0, 7], ['roi', 'katana', 4, 7]], [LOIN])).not.toContain('rempart');
});
test('la garde s\'explique quand un ennemi peut venir et qu\'il n\'y a personne à frapper', () => {
  expect(scene([['soldat', 'nodachi', 2, 7]], [['cavalier', 'katana', 2, 3]])).toEqual(['garde']);
  expect(scene([['soldat', 'nodachi', 2, 7]], [LOIN])).not.toContain('garde');
});
test('chaque schéma se dessine, fixe et à chaque instant, sans nombre cassé', () => {
  for (const b of ORDRE) for (let t = -1; t <= DUREE * 10; t++) { const s = dessin(b, t < 0 ? null : t / 10); expect(s).not.toMatch(/NaN|undefined|Infinity/); expect(s).toContain('class="moi"'); }
  expect(ORDRE.map(b => BONUS[b].effet)).toEqual(['DÉG +1', 'DÉG +1', 'DÉF +1', 'Coup ÷ 2', 'Un coup reçu', 'Un tour de plus', 'DÉF +1', 'Insaisissable', 'Un homme sauvé']);
});
