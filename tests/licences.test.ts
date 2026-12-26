import { readFileSync } from 'node:fs';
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
    const csv = readFileSync('tools/sons/licences.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split(';')[4].trim()); // compté dans la liste : elle grandit avec les sons
    expect(auteurs.sons.length).toBeGreaterThan(50); expect(auteurs.sons.length).toBe(new Set(csv).size); expect(auteurs.decors.length).toBe(13);
    expect(pageApropos()).toContain('œuvre de fiction'); expect(pageApropos()).toContain('intelligences artificielles'); expect(pageApropos()).toContain(`${auteurs.sons.length} auteurs`); expect(pageApropos()).toContain('Hervé Clairet');
    const l = pageLicences(); for (const a of [...auteurs.sons, ...auteurs.decors]) expect(l).toContain(a.replace(/&/g, '&amp;'));
    expect(l).toContain('SIL OPEN FONT LICENSE'); expect(l).toMatch(/three\.js authors/i); expect(licences()).toContain(auteurs.sons[0]);
  });
});
