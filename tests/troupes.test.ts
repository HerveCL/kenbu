// Les deux troupes de l'étape 3 (Hervé, 25/12/2026) : le monomi (éclaireur) et le hatamoto (garde du corps).
import { describe, expect, it } from 'vitest';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as C from '../src/engine/campaign';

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
  it('11 PV, solide et lent, pour 2 de renommée', () => {
    expect(S.TYPES.hatamoto).toMatchObject({ cost: 2, hp: 11, att: 2, def: 2, init: 1 }); expect(A.MOVE.hatamoto).toBe(2);
  });
  /** L'ennemi (11) frappe l'allié n° 2 ; le hatamoto (1) est à côté de lui, ou loin. */
  const rempart = (pres: boolean, arme: S.WeaponKey = 'katana', allie: S.UnitType = 'roi', plusLui: P[] = [], pos: [number, number] = [2, 3]) => scene([['hatamoto', 'katana', ...(pres ? [2, 5] : [5, 7]) as [number, number]], [allie, 'katana', 2, 4]], [['roi', arme, ...pos], ...plusLui], 11);
  const degats = (a: A.ArenaState, id = 2) => vise(a, id)!.dmg;
  it('rempart : DÉF +1 pour l\'allié qui le touche, face au sabre comme à la flèche, et à deux contre un', () => {
    expect(degats(rempart(false)) - degats(rempart(true))).toBe(1); expect(vise(rempart(true), 2)!.why).toContain('rempart'); expect(vise(rempart(false), 2)!.why).toBeUndefined();
    expect(degats(rempart(false, 'yumi', 'soldat', [], [2, 1])) - degats(rempart(true, 'yumi', 'soldat', [], [2, 1]))).toBe(1);
    const deux: P[] = [['soldat', 'katana', 1, 4]]; expect(degats(rempart(false, 'katana', 'roi', deux)) - degats(rempart(true, 'katana', 'roi', deux))).toBe(1);
  });
  it('rien contre un kanabō, qui ignore la DÉF ; jamais moins d\'un dégât', () => {
    const net = (pres: boolean) => { const t = vise(rempart(pres, 'kanabo'), 2)!; return t.dmg - (t.bump || 0); }; // sans le choc de celui qui ne peut pas reculer
    expect(net(true)).toBe(net(false));
    const a = rempart(true); f(a, 11).s.att = -9; expect(degats(a)).toBe(1);
  });
  it('lui-même n\'y gagne rien seul ; deux hatamoto côte à côte se renforcent, une seule fois chacun', () => {
    const a = rempart(true); expect(A.rempart(a, f(a, 1))).toBe(false); expect(A.rempart(a, f(a, 2))).toBe(true);
    const n = (k: number) => { const s = scene([['hatamoto', 'katana', 2, 4], ...([['hatamoto', 'katana', 2, 5], ['hatamoto', 'katana', 1, 4]] as P[]).slice(0, k)], [['roi', 'katana', 2, 3]], 11); return degats(s, 1); };
    expect([n(0) - n(1), n(0) - n(2)]).toEqual([1, 1]);
  });
  it('s\'ajoute au « côte à côte » des ashigaru', () => {
    const cote = (h: [number, number]) => degats(scene([['hatamoto', 'katana', ...h], ['soldat', 'katana', 2, 4], ['soldat', 'katana', 1, 4]], [['roi', 'nodachi', 2, 3]], 11));
    expect(cote([5, 7]) - cote([2, 5])).toBe(1);
  });
  it('ce qui est annoncé est ce qui arrive ; le bonus tombe avec le hatamoto', () => {
    const a = rempart(true), pv = f(a, 2).hp, d = degats(a), sans = degats(rempart(false)); f(a, 1).hp = 0; expect(degats(a)).toBe(sans); f(a, 1).hp = 11;
    A.doAttack(a, 2); expect(f(a, 2).hp).toBe(pv - d);
  });
  it('sans rien à frapper, celui de l\'adversaire reste à côté de son daimyō', () => {
    const a = scene([['roi', 'katana', 2, 7]], [['hatamoto', 'katana', 4, 1], ['roi', 'katana', 2, 1]], 11), act = A.aiChoose(a, 'normal')[0];
    expect(act).toMatchObject({ type: 'move' }); expect(A.dist(act as A.Pos & typeof act, f(a, 12))).toBe(1);
  });
});

describe('au camp', () => {
  it('les deux troupes se recrutent, un daimyō non ; mêmes prix que l\'ashigaru et le kiba-musha', () => {
    expect([C.PRICES.monomi, C.PRICES.hatamoto]).toEqual([C.PRICES.soldat, C.PRICES.cavalier]);
    const c = C.newCampaign({ seed: 4, clan: [{ type: 'roi', weapon: 'katana' }], ai: 'normal', mode: 'normal' }); c.koku = 40;
    expect(C.recruit(c, 'hatamoto', 'katana').type).toBe('hatamoto'); expect(C.recruit(c, 'monomi', 'yumi').type).toBe('monomi'); expect(C.clanPoints(c)).toBe(6);
  });
});
