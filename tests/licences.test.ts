import { describe, it, expect } from 'vitest';
import { auteurs, licences } from '../vite.config';
import { pageApropos, pageLicences } from '../src/ui/apropos';

// Les licences des polices (OFL) et de three.js (MIT) demandent que leur texte accompagne le jeu.
describe('licences livrées avec le jeu', () => {
  it('les textes entiers des deux polices et de three.js', () => {
    const t = licences();
    expect(t.match(/SIL OPEN FONT LICENSE Version 1\.1/g)?.length).toBe(2);
    expect(t).toContain('Faustina Project Authors'); expect(t).toContain('Shippori'); expect(t).toMatch(/three\.js authors/i);
    expect(t).toContain('The above copyright notice and this permission notice shall be included');
  });
  it('« À propos » et « Licences » : fiction, IA, tous les auteurs, textes de licence', () => {
    expect(auteurs.sons.length).toBe(73); expect(auteurs.decors.length).toBe(13);
    expect(pageApropos()).toContain('œuvre de fiction'); expect(pageApropos()).toContain('intelligences artificielles'); expect(pageApropos()).toContain('73 auteurs'); expect(pageApropos()).toContain('Hervé Clairet');
    const l = pageLicences(); for (const a of [...auteurs.sons, ...auteurs.decors]) expect(l).toContain(a.replace(/&/g, '&amp;'));
    expect(l).toContain('SIL OPEN FONT LICENSE'); expect(l).toMatch(/three\.js authors/i); expect(licences()).toContain(auteurs.sons[0]);
  });
});
