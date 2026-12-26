// Les deux troupes de l'étape 3 (Hervé, 25/12/2026) : le monomi (éclaireur) et le hatamoto (garde du corps).
import { describe, expect, it } from 'vitest';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as C from '../src/engine/campaign';
import { partEcart } from '../src/ui/arena3d';

type P = [type: S.UnitType, arme: S.WeaponKey, x: number, y: number];
/** Arène sans obstacle ; ton clan (0) numéroté 1, 2…, l'ennemi 11, 12… ; c'est au n° `actif` de jouer. */
function scene(moi: P[], lui: P[], actif = 1) {
  const u = (id: number, owner: S.Player, p: P) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true }) as S.Unit;
  const a = A.create({ q: 0, r: 0, terrain: 'plaine', att: moi.map((p, i) => u(i + 1, 0, p)), def: lui.map((p, i) => u(i + 11, 1, p)) }, { seed: 1, kanabo: 'B' });
  a.obs.clear(); moi.forEach((p, i) => Object.assign(A.fighter(a, i + 1)!, { x: p[2], y: p[3] })); lui.forEach((p, i) => Object.assign(A.fighter(a, i + 11)!, { x: p[2], y: p[3] }));
  a.active = actif; a.idx = a.order.indexOf(actif); return a;
}
const f = (a: A.ArenaState, id: number) => A.fighter(a, id)!;
const vise = (a: A.ArenaState, id: number) => A.targets(a, f(a, a.active)).find(t => t.id === id);

describe('le monomi', () => {
  it('7 PV, vif, sans défense, pour 1 de renommée ; à l\'arc, sa DÉF ne passe pas sous zéro', () => {
    expect(S.TYPES.monomi).toMatchObject({ cost: 1, hp: 7, att: 1, def: 0, init: 4 }); expect(A.MOVE.monomi).toBe(3);
    expect(S.stats({ type: 'monomi', weapon: 'yumi' }).def).toBe(0);
  });
  it('quitte un ennemi sans être frappé ; un ashigaru à sa place le serait', () => {
    const essai = (t: S.UnitType) => { const a = scene([[t, 'katana', 2, 4]], [['cavalier', 'wakizashi', 2, 3]]), pv = f(a, 1).hp; A.doMove(a, 2, 6); return pv - f(a, 1).hp; };
    expect(essai('soldat')).toBeGreaterThan(0); expect(essai('monomi')).toBe(0);
  });
  const partie = () => { const g = S.newGame({ seed: 3, terrain: false }); g.phase = 'play'; g.turn = 0; g.movesLeft = 3; g.units = []; return g; };
  const pose = (g: S.Game, owner: S.Player, type: S.UnitType, weapon: S.WeaponKey, c: S.Hex) => { const u = { id: g.units.length + 1, owner, type, weapon, q: c.q, r: c.r, xp: 0, moved: 0, leftZone: true } as unknown as S.Unit; g.units.push(u); return u; };
  it('sur le plateau, il découvre l\'arme des ennemis voisins, et elle reste connue', () => {
    const g = partie(); S.useGame(g); const m = pose(g, 0, 'monomi', 'katana', { q: -1, r: 0 }), e = pose(g, 1, 'cavalier', 'nodachi', { q: 2, r: 0 }), loin = pose(g, 1, 'soldat', 'yumi', { q: 3, r: -2 });
    expect(S.aReperer(g)).toEqual([]); S.move(g, m.id, 1, 0); expect(e.revealed).toBe(true); expect(loin.revealed).toBeFalsy();
    S.move(g, m.id, 0, 0); expect(e.revealed).toBe(true);
  });
  it('un autre guerrier ne découvre rien en passant', () => {
    const g = partie(); S.useGame(g); const m = pose(g, 0, 'soldat', 'katana', { q: -1, r: 0 }), e = pose(g, 1, 'cavalier', 'nodachi', { q: 2, r: 0 });
    S.move(g, m.id, 1, 0); expect(e.revealed).toBeFalsy();
  });
  it('l\'adversaire ne triche pas : son plan ne dépend pas d\'une arme que son monomi n\'a pas encore vue', () => {
    for (const lvl of ['normal', 'difficile'] as const) {
      const plan = (arme: S.WeaponKey) => { const g = partie(); g.turn = 1; S.useGame(g); pose(g, 1, 'monomi', 'katana', { q: 1, r: 0 }); pose(g, 1, 'roi', 'katana', { q: 2, r: 0 }); pose(g, 0, 'cavalier', arme, { q: -2, r: 0 }); pose(g, 0, 'soldat', arme, { q: -2, r: 1 }); return S.aiPlan(g, lvl); };
      expect(plan('kanabo')).toEqual(plan('yumi'));
    }
  });
});

describe('le hatamoto', () => {
  it('11 PV, solide et lent, pour 2 de renommée ; il ne protège qu\'un allié voisin', () => {
    expect(S.TYPES.hatamoto).toMatchObject({ cost: 2, hp: 11, att: 2, def: 2, init: 1 }); expect(A.MOVE.hatamoto).toBe(2);
    const a = scene([['hatamoto', 'katana', 2, 5], ['roi', 'katana', 2, 6], ['soldat', 'katana', 5, 7]], [['soldat', 'katana', 0, 0]]);
    expect(A.aProteger(a, f(a, 1)).map(o => o.id)).toEqual([2]); expect(A.aProteger(a, f(a, 2))).toEqual([]);
    expect(() => A.doProteger(a, 3)).toThrow(); A.doProteger(a, 2); expect(f(a, 1).protege).toBe(2); expect(a.active).not.toBe(1);
  });
  /** Le hatamoto (1) garde un ashigaru (2), que l'ennemi (11) va frapper. */
  const garde = (arme: S.WeaponKey, plus: P[] = [], pos: [number, number] = [2, 3]) => { const a = scene([['hatamoto', 'katana', 2, 5], ['soldat', 'katana', 2, 4], ...plus], [['cavalier', arme, ...pos]], 11); f(a, 1).protege = 2; return a; };
  it('reçoit le coup au contact avec sa propre DÉF ; l\'allié n\'a rien ; un seul coup', () => {
    const a = garde('katana'), sans = garde('katana'); delete f(sans, 1).protege; const t = vise(a, 2)!;
    expect(t.pour).toBe(1); expect(t.dmg).toBeLessThan(vise(sans, 2)!.dmg); const pv = [f(a, 1).hp, f(a, 2).hp];
    A.doAttack(a, 2); expect([f(a, 1).hp, f(a, 2).hp]).toEqual([pv[0] - t.dmg, pv[1]]); expect(a.bouclier).toEqual({ par: 1, de: 2 }); expect(f(a, 1).protege).toBeUndefined();
  });
  it('au kanabō, personne ne recule ; au nodachi, le second coup porte sur l\'allié d\'à côté, jamais deux fois sur lui', () => {
    const k = garde('kanabo'), ou = [f(k, 1), f(k, 2)].map(o => [o.x, o.y]); A.doAttack(k, 2); expect([f(k, 1), f(k, 2)].map(o => [o.x, o.y])).toEqual(ou);
    const n = garde('nodachi'); expect(vise(n, 2)!.also?.id).not.toBe(1);
  });
  it('s\'il ne touche plus son allié, il ne le protège plus', () => {
    const a = garde('katana'); Object.assign(f(a, 1), { x: 5, y: 7 }); expect(vise(a, 2)!.pour).toBeUndefined();
  });
  it('la protection finit au début de son prochain tour', () => {
    const a = scene([['hatamoto', 'katana', 2, 6], ['soldat', 'katana', 2, 7]], [['soldat', 'katana', 0, 0]]); A.doProteger(a, 2);
    for (let i = 0; i < 6 && a.active !== 1; i++) { expect(f(a, 1).protege).toBe(2); A.pass(a); } expect(a.active).toBe(1); expect(f(a, 1).protege).toBeUndefined();
  });
  it('l\'adversaire protège son daimyō blessé quand il n\'a rien de mieux à faire ; jamais en Facile', () => {
    const a = () => { const s = scene([['cavalier', 'nodachi', 2, 5]], [['hatamoto', 'katana', 4, 1], ['roi', 'katana', 3, 1]], 11); f(s, 12).hp = 3; return s; };
    expect(A.aiChoose(a(), 'normal').at(-1)).toMatchObject({ type: 'protege', id: 12 });
    for (let k = 0; k < 5; k++) expect(A.aiChoose(a(), 'facile').at(-1)!.type).not.toBe('protege');
  });
  it('à l\'image : il s\'avance, tient sa place le temps du coup, puis revient', () => {
    const e = { t0: 0, arrive: 100, repart: 200, fin: 300 };
    expect(partEcart(e, 0)).toBe(0); expect(partEcart(e, 150)).toBe(1); expect(partEcart(e, 300)).toBe(0); expect(partEcart(e, 50)).toBeGreaterThan(0);
  });
});

describe('au camp', () => {
  it('les deux troupes se recrutent, un daimyō non ; mêmes prix que l\'ashigaru et le kiba-musha', () => {
    expect([C.PRICES.monomi, C.PRICES.hatamoto]).toEqual([C.PRICES.soldat, C.PRICES.cavalier]);
    const c = C.newCampaign({ seed: 4, clan: [{ type: 'roi', weapon: 'katana' }], ai: 'normal', mode: 'normal' }); c.koku = 40;
    expect(C.recruit(c, 'hatamoto', 'katana').type).toBe('hatamoto'); expect(C.recruit(c, 'monomi', 'yumi').type).toBe('monomi'); expect(C.clanPoints(c)).toBe(6);
  });
});
