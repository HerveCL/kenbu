import { describe, it, expect } from 'vitest';
import { licences } from '../vite.config';

// Les licences des polices (OFL) et de three.js (MIT) demandent que leur texte accompagne le jeu.
describe('licences livrées avec le jeu', () => {
  it('les textes entiers des deux polices et de three.js', () => {
    const t = licences();
    expect(t.match(/SIL OPEN FONT LICENSE Version 1\.1/g)?.length).toBe(2);
    expect(t).toContain('Faustina Project Authors'); expect(t).toContain('Shippori'); expect(t).toMatch(/three\.js authors/i);
    expect(t).toContain('The above copyright notice and this permission notice shall be included');
  });
});
