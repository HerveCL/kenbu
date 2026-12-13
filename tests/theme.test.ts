import { test, expect } from 'vitest';
import { pickTheme, THEMES } from '../src/ui/theme';
test('ambiance : lue dans l\'adresse, sinon celle gardée, sinon bois brûlé ; valeur inconnue ignorée', () => {
  expect(pickTheme('?theme=encre', 'laque')).toBe('encre');
  expect(pickTheme('', 'pierre')).toBe('pierre');
  expect(pickTheme('', null)).toBe('brun');
  expect(pickTheme('?theme=rose', null)).toBe('brun');
  for (const t of Object.values(THEMES)) expect(t.bg3d).toBeLessThan(0x404040);
});
