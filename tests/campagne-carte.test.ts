// Carte de la campagne : chaque province a sa place sur la gravure, chaque route possible est tracée d'avance (vallées et côtes),
// et la marche suit une boucle crédible (provinces de chaque étape tirées dans leur liste).
import { describe, expect, it } from 'vitest';
import { type Campaign, choices, enter, isFight, newCampaign, outcome, accept, sanctuary, repair, visible, makeMap, PROVINCES, REPERES, STEP_PROVINCES, START_PROVINCE, CASTLE_PROVINCE, STEPS } from '../src/engine/campaign';
import ancienne from './fixtures/campagne-ancienne-carte.json';
import DATA from '../src/ui/carteRoutes.json';

const pos = DATA.pos as Record<string, [number, number]>, routes = DATA.routes as Record<string, [number, number][]>;

describe('carte de la campagne', () => {
  it('chaque province porte son indication, courte et sans doublon (Hervé, 26/12/2026)', () => {
    expect(Object.keys(REPERES).sort()).toEqual(PROVINCES.map(p => p.name).sort());
    const t = Object.values(REPERES);
    expect(new Set(t).size).toBe(t.length);
    for (const r of t) { expect(r.length).toBeLessThanOrEqual(45); expect(r).toMatch(/^[A-ZÉÀ].*[^.]$/); }
  });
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
    // chaque homme reçoit son arme du clan (26/12/2026) ; rien d'autre ne change : clan, koku, étape, chemin
    expect(c.clan.every(m => m.arme?.type === m.weapon)).toBe(true); c.clan.forEach(m => { delete m.arme; });
    expect([c.clan, c.koku, c.kits, c.step, c.path, c.results]).toEqual([avant.clan, avant.koku, avant.kits, avant.step, avant.path, avant.results]);
  });

  /** Une campagne entière qui choisit toujours une halte quand il y en a une ; `tour` est appelé à chaque étape. */
  const route = (seed: number, tour?: (c: Campaign) => void) => {
    const c = newCampaign({ seed, clan: [{ type: 'roi', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }] });
    const vus: string[] = [];
    while (c.status === 'en_cours' && !c.hiver) {
      tour?.(c);
      const l = choices(c), n = l.find(x => !isFight(x.kind)) || l[seed % l.length], prevu = n.kind, g = enter(c, n.id);
      expect(n.kind).toBe(prevu); // ce qui attendait dans la province ne change pas en y entrant
      if (g) { expect(n.clan, `graine ${seed}`).toBeTruthy(); if (n.kind !== 'chateau') expect(n.clan).not.toBe(c.nodes.find(x => x.kind === 'chateau')!.clan); g.winner = 0; accept(c, outcome(c, g, [])); }
      else { vus.push(c.rest!.event || 'village'); if (c.rest!.event) sanctuary(c, c.rest!.event !== 'ronin'); }
    }
    return { c, vus };
  };
  it('chaque rencontre une seule fois par campagne : village, offrande, rōnin, rumeur (Hervé, 25/12/2026)', () => {
    let quatre = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { c, vus } = route(seed);
      expect(new Set(vus).size, `graine ${seed} : ${vus}`).toBe(vus.length);
      expect(c.path.length).toBe(STEPS); if (vus.length === 4) quatre++;
    }
    expect(quatre).toBeGreaterThan(0); // le cas où tout a été vu est bien joué
  });
  it('après une rumeur, la route montrée est celle qu\'on trouve', () => {
    let rumeurs = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let montre: Record<number, string> | null = null;
      route(seed, c => {
        if (!c.scout) { montre = null; return; }
        if (!montre) { montre = Object.fromEntries(visible(c).map(n => [n.id, n.kind])); rumeurs++; }
        choices(c).forEach(n => { if (montre![n.id]) expect(n.kind, `graine ${seed}`).toBe(montre![n.id]); });
      });
    }
    expect(rumeurs).toBeGreaterThan(20);
  });
  it('une campagne commencée avant cette règle, avec un village et un sanctuaire déjà vus, ne les remontre plus', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const c = newCampaign({ seed, clan: [{ type: 'roi', weapon: 'katana' }] });
      const [a, b] = [c.nodes.find(n => n.step === 1)!, c.nodes.find(n => n.step === 2)!];
      a.kind = 'village'; b.kind = 'sanctuaire'; c.path = [c.nodes[0].id, a.id, b.id]; c.step = 3; // sans `event` : ancienne sauvegarde
      repair(c);
      expect(c.nodes.filter(n => n.kind === 'village').map(n => n.id)).toEqual([a.id]);
      expect(b.kind).toBe('sanctuaire');
    }
  });
});
