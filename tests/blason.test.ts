import { afterEach, describe, expect, it } from 'vitest';
import { aspectAdverse, BLASONS, CLAIR, CLAN_NAME, poserAdversaire, TEAM, ZONE } from '../src/ui/blason';
import { embleme } from '../src/ui/bandeau';
import { portraitFichier, portraitHtml } from '../src/ui/portraits';
import { nbVisages } from '../src/engine/personnages';
import * as C from '../src/engine/campaign';

const lum = (h: string) => { const v = [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('couleurs et emblème du clan affronté', () => {
  afterEach(() => poserAdversaire());
  it('l’adversaire change d’aspect, jamais ton clan ; un clan sans dessin garde celui de Mitsuboshi, avec son vrai nom', () => {
    const moi = [TEAM[0], CLAIR[0], ZONE[0], embleme(0), portraitFichier(0, 'soldat', 2)], mitsu = embleme(1);
    for (const c of ['Kurogane', 'Yukishiro', 'Shiranami', 'Akagiri', 'Homura'] as const) {
      poserAdversaire(c); const k = c.toLowerCase() as keyof typeof BLASONS;
      expect(aspectAdverse()).toBe(k); expect(TEAM[1]).toBe(BLASONS[k].fond); expect(CLAN_NAME[1]).toBe('Clan ' + c); expect(embleme(1)).not.toBe(mitsu);
      expect(portraitFichier(1, 'soldat', 2)).toBe(k + '-soldat-3'); if (c === 'Kurogane' || c === 'Yukishiro') expect(portraitFichier(1, 'roi', c === 'Kurogane' ? 11 : 21)).toBe(k + '-roi-2');
      for (const t of ['soldat', 'cavalier', 'monomi', 'hatamoto'] as const) for (let n = 0; n < nbVisages(1, t); n++) for (const buste of [false, true]) expect(portraitHtml({ owner: 1, type: t, portrait: n }, 56, false, buste), `${c} ${t} ${n}`).not.toContain('empty');
      expect([TEAM[0], CLAIR[0], ZONE[0], embleme(0), portraitFichier(0, 'soldat', 2)]).toEqual(moi);
    }
    poserAdversaire('Hayate'); expect(aspectAdverse()).toBe('mitsuboshi'); expect(CLAN_NAME[1]).toBe('Clan Hayate'); expect(embleme(1)).toBe(mitsu);
  });
  it('signes, repères et textes lisibles sur leur fond ; blanc et noir bordés pour la neige et la nuit', () => {
    for (const b of Object.values(BLASONS)) { expect(contraste(b.fond, b.signe)).toBeGreaterThan(4.5); expect(contraste(b.clair, '#171513')).toBeGreaterThan(4.5); expect(contraste(b.papier, '#e6d6b4')).toBeGreaterThan(4.5); }
    for (const k of ['kurogane', 'yukishiro'] as const) expect(contraste(BLASONS[k].zone, BLASONS[k].cerne!)).toBeGreaterThan(4);
  });
  it('en campagne, la bataille porte le nom du clan ennemi et son seigneur est à lui', () => {
    let vus = 0;
    for (let seed = 1; seed < 60; seed++) {
      const c = C.newCampaign({ seed, clan: [{ type: 'roi', weapon: 'katana' }] }), n = c.nodes[0]; n.clan = 'Yukishiro'; // suit toujours un taishō
      const g = C.enter(c, n.id)!; expect(g.clan).toBe('Yukishiro');
      g.units.filter(u => u.owner === 1 && u.type === 'roi').forEach(u => { vus++; expect(portraitFichier(1, 'roi', u.portrait!)).toMatch(/^yukishiro-roi-[123]$/); });
    }
    expect(vus).toBeGreaterThan(50);
  });
});
