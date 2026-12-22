import { expect, it, vi } from 'vitest';
vi.mock('../src/ui/etendard.css', () => ({}));
import { bilanCombat } from '../src/ui/etendard';

it('étendard de fin de combat : ennemis tombés et pertes, au singulier et au pluriel', () => {
  const f = (owner: number, hp: number) => ({ owner, hp });
  expect(bilanCombat([f(0, 3), f(1, 0), f(1, -1)])).toEqual(['2 ennemis tombés', 'Aucune perte']);
  expect(bilanCombat([f(0, 0), f(1, 0), f(1, 2)])).toEqual(['1 ennemi tombé', '1 perte dans ton clan']);
  expect(bilanCombat([f(0, 0), f(0, 0), f(1, 2)])).toEqual(['Aucun ennemi tombé', '2 pertes dans ton clan']);
});
