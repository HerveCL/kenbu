// Carte de la campagne : chaque province a sa place sur la gravure, chaque route possible est tracée d'avance (vallées et côtes),
// et la marche suit une boucle crédible (provinces de chaque étape tirées dans leur liste).
import { describe, expect, it } from 'vitest';
import { type Campaign, repair, visible, makeMap, PROVINCES, STEP_PROVINCES, START_PROVINCE, CASTLE_PROVINCE, STEPS } from '../src/engine/campaign';
import ancienne from './fixtures/campagne-ancienne-carte.json';
import DATA from '../src/ui/carteRoutes.json';

const pos = DATA.pos as Record<string, [number, number]>, routes = DATA.routes as Record<string, [number, number][]>;

describe('carte de la campagne', () => {
  it('chaque province est placée sur la carte (1344 × 756)', () => {
    for (const p of PROVINCES) {
      expect(pos[p.name], p.name).toBeDefined();
      const [x, y] = pos[p.name];
      expect(x > 0 && x < 1344 && y > 0 && y < 756, p.name).toBe(true);
    }
  });
  it('les provinces sont assez loin les unes des autres pour que leurs dessins ne se touchent pas (Hervé, 21/12/2026)', () => {
    for (const a of PROVINCES) for (const b of PROVINCES) if (a.name < b.name) {
      const [x1, y1] = pos[a.name], [x2, y2] = pos[b.name];
      expect(Math.hypot(x1 - x2, y1 - y2), a.name + ' / ' + b.name).toBeGreaterThanOrEqual(140);
    }
  });
  it('chaque province du milieu appartient à une seule étape, départ et château à part', () => {
    const all = STEP_PROVINCES.flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toContain(START_PROVINCE); expect(all).not.toContain(CASTLE_PROVINCE);
    expect(all.length + 2).toBe(PROVINCES.length);
    STEP_PROVINCES.slice(1).forEach(l => expect(l.length).toBeGreaterThanOrEqual(3));
  });
  it('sur 200 cartes, chaque route empruntable est tracée et chaque province est dans la liste de son étape', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const nodes = makeMap(seed);
      expect(nodes.filter(n => n.step === 0)[0].province).toBe(START_PROVINCE);
      expect(nodes.filter(n => n.step === STEPS - 1)[0].province).toBe(CASTLE_PROVINCE);
      for (const n of nodes) {
        if (n.step > 0 && n.step < STEPS - 1) expect(STEP_PROVINCES[n.step]).toContain(n.province);
        for (const id of n.next) {
          const b = nodes.find(m => m.id === id)!;
          const r = routes[n.province + '|' + b.province] || routes[b.province + '|' + n.province];
          expect(r && r.length >= 2, n.province + ' → ' + b.province).toBe(true);
        }
      }
      expect(new Set(nodes.map(n => n.province)).size).toBe(nodes.length);
    }
  });
  it('une campagne commencée avec l\'ancienne carte (Owari, Mino, Iga) se reprend : toutes ses provinces ont une place (Hervé, 22/12/2026)', () => {
    const c = JSON.parse(JSON.stringify(ancienne)) as Campaign, avant = JSON.parse(JSON.stringify(ancienne)) as Campaign;
    expect(c.nodes.some(n => !pos[n.province])).toBe(true); // la sauvegarde d'essai a bien des provinces disparues
    repair(c);
    c.nodes.forEach(n => expect(pos[n.province], n.province).toBeDefined());
    expect(new Set(c.nodes.map(n => n.province)).size).toBe(c.nodes.length);
    expect(c.log.join()).not.toMatch(/Owari|Mino|Iga/);
    expect(visible(c).length).toBeGreaterThan(0);
    // rien d'autre ne change : clan, koku, étape, chemin
    expect([c.clan, c.koku, c.kits, c.step, c.path, c.results]).toEqual([avant.clan, avant.koku, avant.kits, avant.step, avant.path, avant.results]);
  });
});
