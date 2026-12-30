import { expect, test } from 'vitest';
import { dehors, noterAppui } from '../src/ui/dehors';
const el = (dans: boolean) => ({ closest: () => (dans ? {} : null) }) as unknown as EventTarget;
test('un clic en dehors ferme, un clic dans la feuille non', () => {
  noterAppui(el(false)); expect(dehors({ target: el(false) }, '.x')).toBe(true);
  noterAppui(el(true)); expect(dehors({ target: el(true) }, '.x')).toBe(false);
});
test('un geste commencé dans la feuille et lâché dehors ne la ferme pas', () => { noterAppui(el(true)); expect(dehors({ target: el(false) }, '.x')).toBe(false); });
test('une petite note ouverte part d\'abord, la feuille reste', () => { noterAppui(el(false), true); expect(dehors({ target: el(false) }, '.x')).toBe(false); });
