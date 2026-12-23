// Caractère des clans ennemis (choix B d'Hervé le 22/12/2026) : leur armée et leur façon de jouer, sans bonus ni renommée de plus.
import { describe, expect, it } from 'vitest';
import * as A from '../src/engine/arena';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import { CARACTERES, STYLE_TEXTE } from '../src/engine/clans';

const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'katana' }];
/** Toutes les armées d'un clan sur 150 cartes. */
const armees = (clan: string) => Array.from({ length: 150 }, (_, i) => C.newCampaign({ seed: i + 1, clan: CLAN }))
  .flatMap(c => c.nodes.filter(n => n.clan === clan).map(n => ({ n, e: C.enemyClan(c, n) })));
/** Partie sans terrain, pions posés à la main. */
function partie(style: S.Style | undefined, moi: [S.UnitType, number, number][], lui: [S.UnitType, number, number][]) {
  const g = S.newGame({ seed: 5, terrain: false, shape: 'allonge' }); g.rules = { renfort: true };
  const pose = (o: S.Player) => ([t, q, r]: [S.UnitType, number, number]) => { S.placeOn(g, o, [{ type: t, weapon: 'katana' }], [{ q, r }]); };
  moi.forEach(pose(0)); lui.forEach(pose(1)); g.phase = 'play'; g.turn = 1; if (style) g.style = style;
  return g;
}
const zone = (o: S.Player) => S.CELLS.filter(c => S.zoneOf(c.q, c.r) === o);

describe('clans ennemis', () => {
  it('chaque clan de la campagne a un caractère, et les trois manières de se battre sont partagées', () => {
    C.CLANS.forEach(k => expect(CARACTERES[k], k).toBeTruthy());
    (Object.keys(STYLE_TEXTE) as S.Style[]).forEach(s => expect(C.CLANS.filter(k => CARACTERES[k].style === s).length).toBe(4));
  });
  it('armée : ses armes préférées dominent, mais pas de renommée en plus', () => {
    C.CLANS.forEach(k => {
      const l = armees(k), car = CARACTERES[k], pions = l.flatMap(x => x.e);
      l.forEach(x => expect(x.e.reduce((a, e) => a + S.TYPES[e.type].cost, 0)).toBe(C.enemyPoints(x.n)));
      expect(pions.filter(e => car.armes.includes(e.weapon)).length / pions.length, k).toBeGreaterThan(0.6);
    });
    const part = (k: string) => { const p = armees(k).flatMap(x => x.e); return p.filter(e => e.type === 'cavalier').length / p.length; };
    expect(part('Hayate')).toBeGreaterThan(part('Shiranami') + 0.3);
  });
  it('la bataille reçoit la manière de se battre du clan', () => {
    const c = C.newCampaign({ seed: 3, clan: CLAN }), n = C.choices(c)[0];
    expect(C.enter(c, n.id)!.style).toBe(CARACTERES[n.clan!].style);
  });
  it('un clan qui attend reste dans sa zone, un clan qui charge en sort, et l\'attente a une fin', () => {
    const z0 = zone(0), z1 = zone(1);
    const jouer = (style: S.Style, tour = 0) => {
      const g = partie(style, [['roi', z0[0].q, z0[0].r], ['soldat', z0[2].q, z0[2].r]], [['cavalier', z1[1].q, z1[1].r], ['soldat', z1[4].q, z1[4].r], ['soldat', z1[6].q, z1[6].r]]);
      g.turnCount = tour; S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r));
      return g.units.filter(u => u.owner === 1 && S.zoneOf(u.q, u.r) !== 1).length;
    };
    expect(jouer('garde')).toBe(0);
    expect(jouer('charge')).toBeGreaterThan(0);
    expect(jouer('garde', S.GARDE_TOURS)).toBeGreaterThan(0);
  });
  it('un clan qui vise le seigneur s\'en approche plutôt que du pion faible', () => {
    const roi = { q: -4, r: 2 }, sol = { q: 1, r: -3 }, dep: [S.UnitType, number, number][] = [['cavalier', 2, 1]];
    const d = (style?: S.Style) => { const g = partie(style, [['roi', roi.q, roi.r], ['soldat', sol.q, sol.r]], dep); S.aiPlan(g).forEach(p => S.move(g, p.id, p.q, p.r)); return S.dist(g.units.find(u => u.owner === 1)!, roi); };
    expect(d('chasse')).toBeLessThan(d());
  });
  it('le caractère ne joue que pour l\'ennemi : ton camp en résolution automatique ne change pas', () => {
    const z0 = zone(0), z1 = zone(1), plan = (style?: S.Style) => { const g = partie(style, [['roi', z0[0].q, z0[0].r]], [['roi', z1[0].q, z1[0].r]]); g.turn = 0; return S.aiPlan(g); };
    expect(plan('charge')).toEqual(plan());
    const g = partie('chasse', [['roi', z0[0].q, z0[0].r]], [['cavalier', z1[0].q, z1[0].r]]);
    const c = { q: 0, r: 0, terrain: 'plaine', att: [g.units[0]], def: [g.units[1]] } as S.Combat;
    const a = A.create(c, { seed: 4 }), b = A.create(c, { seed: 4, style: 'chasse' });
    while (a.active !== g.units[0].id) A.pass(a); while (b.active !== g.units[0].id) A.pass(b);
    expect(A.aiChoose(b)).toEqual(A.aiChoose(a));
  });
});
