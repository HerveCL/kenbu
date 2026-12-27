import { describe, it, test, expect } from 'vitest';
import { WEAPON_KEYS } from '../src/engine/board';
import { SABRES, etiquetteHtml, type Etiquette } from '../src/ui/etiquettes';

// Repères des figurines dans l'arène (Hervé, 21/12/2026) : chevrons, arme, étoiles, à la place du rond blanc.
describe('repères des figurines', () => {
  it('trois lettres pour les sabres seulement', () => {
    expect(WEAPON_KEYS.map(k => SABRES[k] ?? '')).toEqual(['wak.', 'kat.', 'nod.', '', '']);
  });
  // deux rectangles séparés (Hervé, 25/12/2026) : à gauche ce qu'est le guerrier, à droite ce que le coup lui fait
  const base: Etiquette = { id: 1, x: 0, y: 0, qui: null, etat: [], coup: null };
  const qui: Etiquette['qui'] = { type: 'cavalier', owner: 1, weapon: 'wakizashi', etoiles: 2 };
  const rects = (e: Etiquette) => etiquetteHtml(e).split('<span class="figtip').slice(1);
  it('ennemi visé et survolé : la charge et les dégâts dans le même rectangle, à droite de qui il est', () => {
    const [g, d, ...reste] = rects({ ...base, qui, etat: ['garde'], coup: { pictos: ['charge'], texte: '−5' } });
    expect(reste).toEqual([]);
    expect(g).toMatch(/^ qui p1"/); expect(g).toContain('wak.'); expect(g).not.toContain('class="trp"'); expect(g).toContain('★★'); expect(g.match(/class="bonp"/g)).toHaveLength(1);
    expect(d).toMatch(/^ coup"/); expect(d).toContain('−5'); expect(d.match(/class="bonp"/g)).toHaveLength(1);
  });
  it('un seul rectangle quand il n\'y a qu\'une chose à dire, aucun sinon', () => {
    expect(rects({ ...base, etat: ['cote'] })).toHaveLength(1); expect(rects({ ...base, coup: { pictos: [], texte: '−2†' } })).toHaveLength(1); expect(etiquetteHtml(base)).toBe('');
  });
});

test('kit de soin : « +3 PV » dans le même petit rectangle noir, au-dessus de celui qu\'on soigne', () => {
  const h = etiquetteHtml({ id: 1, x: 0, y: 0, qui: null, etat: [], coup: null, soin: 3 });
  expect(h).toContain('+3 PV'); expect(h).toContain('figtip'); expect(etiquetteHtml({ id: 1, x: 0, y: 0, qui: null, etat: [], coup: null })).toBe('');
});
