// L'ordre du taishō et le repli (Hervé, 25/12/2026).
import { describe, expect, it } from 'vitest';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';

type P = [type: S.UnitType, arme: S.WeaponKey, x: number, y: number];
/** Arène sans obstacle, dont chacun a le droit de se replier ; ton clan (0) numéroté 1, 2… part de la rangée 7, l'ennemi 11, 12… de la rangée 0. */
function scene(moi: P[], lui: P[], actif = 1) {
  const u = (id: number, owner: S.Player, p: P) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true }) as S.Unit;
  const a = A.create({ q: 0, r: 0, terrain: 'plaine', att: moi.map((p, i) => u(i + 1, 0, p)), def: lui.map((p, i) => u(i + 11, 1, p)) }, { seed: 1, kanabo: 'B', repli: [1, 2, 3, 11, 12, 13] });
  a.obs.clear(); moi.forEach((p, i) => Object.assign(A.fighter(a, i + 1)!, { x: p[2], y: p[3] })); lui.forEach((p, i) => Object.assign(A.fighter(a, i + 11)!, { x: p[2], y: p[3] }));
  a.active = actif; a.idx = a.order.indexOf(actif); return a;
}
const f = (a: A.ArenaState, id: number) => A.fighter(a, id)!;

describe('l\'ordre du taishō', () => {
  const trois = () => scene([['roi', 'katana', 0, 7], ['soldat', 'katana', 2, 4], ['cavalier', 'katana', 5, 7]], [['roi', 'katana', 2, 0]]);
  it('l\'allié choisi joue tout de suite un tour entier, où qu\'il soit, puis garde son propre tour', () => {
    const a = trois(); expect(A.aOrdonner(a, f(a, 1)).map(o => o.id)).toEqual([2, 3]);
    const apres = a.order.slice(a.idx + 1);
    A.doMove(a, 1, 7); A.doOrdre(a, 2); expect(a.active).toBe(2); expect(a.moved).toBe(false); expect(a.ordre).toEqual({ par: 1, a: 2 });
    expect(A.turnOrder(a).now).toEqual([...new Set([2, ...apres])]);
    A.pass(a); expect(a.ordre).toBeUndefined(); expect(a.order.slice(a.idx)).toEqual(apres);
  });
  it('une seule fois par combat, et pour un taishō seulement', () => {
    const a = trois(); A.doOrdre(a, 3); expect(A.aOrdonner(a, f(a, 1))).toEqual([]); expect(A.aOrdonner(a, f(a, 3))).toEqual([]);
    a.active = 1; expect(() => A.doOrdre(a, 2)).toThrow();
  });
  it('l\'adversaire s\'en sert quand un allié peut frapper et pas lui ; jamais en Facile', () => {
    const a = () => scene([['soldat', 'katana', 2, 3]], [['roi', 'katana', 5, 0], ['cavalier', 'nodachi', 2, 1]], 11);
    expect(A.aiChoose(a(), 'normal').at(-1)).toEqual({ type: 'ordre', id: 12 });
    expect(A.aiChoose(a(), 'facile').some(x => x.type === 'ordre')).toBe(false);
  });
});

describe('le repli', () => {
  const duel = () => { const a = scene([['soldat', 'katana', 2, A.H - 2], ['roi', 'katana', 5, A.H - 1]], [['cavalier', 'katana', 2, A.H - 3]]); f(a, 1).engage = true; return a; };
  it('seulement après avoir frappé ou été touché, et par le bord de son camp', () => {
    const a = duel(); delete f(a, 1).engage; expect(A.repliDe(a, f(a, 1))).toBeNull();
    A.doAttack(a, 11); expect(f(a, 1).engage && f(a, 11).engage).toBe(true);
    const loin = scene([['soldat', 'katana', 2, 2]], [['cavalier', 'katana', 2, 1]]); f(loin, 1).engage = true; expect(A.repliDe(loin, f(loin, 1))).toEqual({});
  });
  it('quitter un ennemi se paie ; il sort vivant, et n\'est ni une cible ni un obstacle', () => {
    const a = duel(), s = A.repliDe(a, f(a, 1))!.sortie!; expect(s.y).toBe(A.H - 1); expect(s.va).toBe(true); expect(s.prix).toBeGreaterThan(0);
    const pv = f(a, 1).hp; A.doMove(a, s.x, s.y); A.doRepli(a);
    expect(f(a, 1)).toMatchObject({ replie: true, hp: pv - s.prix }); expect(A.occupant(a, s.x, s.y)).toBeUndefined(); expect(a.active).not.toBe(1); expect(a.winner).toBeNull();
    const r = A.result(a); expect(r.deadIds).toEqual([]); expect(r.replies).toEqual([1]); expect(r.perdus![1]).toBe(s.prix);
  });
  it('un seul homme par camp ; l\'autre camp garde le sien', () => {
    const a = duel(); f(a, 2).engage = f(a, 11).engage = true; a.active = 1; Object.assign(f(a, 1), { y: A.H - 1 }); A.doRepli(a);
    expect(A.repliDe(a, f(a, 2))).toBeNull(); expect(A.repliDe(a, f(a, 11))).not.toBeNull();
  });
  it('le coup reçu en partant peut tuer : annoncé, et il ne compte alors pas comme replié', () => {
    const a = duel(); f(a, 1).hp = 1; const r = A.repliDe(a, f(a, 1))!; expect(r.mortel).toBe(true);
    A.jouer(a, [{ type: 'move', x: r.sortie!.x, y: r.sortie!.y }, { type: 'repli' }]); expect(A.result(a).deadIds).toEqual([1]); expect(A.result(a).replies).toEqual([]);
  });
  it('le dernier homme qui se replie laisse la case', () => { const a = scene([['soldat', 'katana', 2, A.H - 1]], [['roi', 'katana', 2, 2]]); f(a, 1).engage = true; A.doRepli(a); expect(a.winner).toBe('def'); });
  it('annuler un déplacement efface aussi le premier coup reçu', () => { const a = duel(); delete f(a, 1).engage; const { x, y } = f(a, 1); A.doMove(a, 2, A.H - 1); expect(f(a, 1).engage).toBe(true); A.undoMove(a, x, y); expect(f(a, 1).engage).toBeUndefined(); });
  it('l\'adversaire sauve un homme en danger de mort ; jamais en Facile', () => {
    const a = () => { const s = scene([['roi', 'nodachi', 2, 3], ['cavalier', 'nodachi', 4, 3]], [['cavalier', 'wakizashi', 2, 0], ['roi', 'katana', 5, 0]], 11); Object.assign(f(s, 11), { engage: true, hp: 3 }); return s; };
    expect(A.aiChoose(a(), 'normal').at(-1)).toEqual({ type: 'repli' }); expect(A.aiChoose(a(), 'facile').some(x => x.type === 'repli')).toBe(false);
  });
});

describe('après le combat, sur le plateau', () => {
  const partie = () => {
    const g = S.newGame({ seed: 3 }); g.units = []; g.phase = 'play'; g.turn = 0; S.addUnit(g, 0, 'soldat', 'katana', 0, 0, { anywhere: true }); S.addUnit(g, 1, 'roi', 'katana', 1, 0, { anywhere: true }); g.units[1].q = 0;
    g.units[0].attacking = true; const venu = S.neighbors(0, 0)[2]; g.units[0].trail = [S.key(venu.q, venu.r), '0,0']; return { g, venu };
  };
  const res = (o: Partial<S.CombatResult> = {}): S.CombatResult => ({ attWin: false, deadIds: [], kills: {}, log: [], perdus: { 1: 5 }, replies: [1], ...o });
  it('case perdue : il revient d\'où il attaquait, sans expérience ; une seule fois par bataille', () => {
    const { g, venu } = partie(), c = S.combatsPending(g)[0]; expect(S.replisOuverts(g, c).length).toBe(2);
    S.applyCombat(g, c, res()); const u = g.units.find(x => x.owner === 0)!;
    expect(u).toMatchObject({ q: venu.q, r: venu.r, xp: 0, perdu: 5 }); expect(g.units.find(x => x.owner === 1)!.xp).toBe(1); expect(g.replis).toEqual([0]);
    expect(S.replisOuverts(g, { ...c, q: 0, r: 0 })).toEqual([g.units.find(x => x.owner === 1)!.id]);
  });
  it('case gardée par les siens : il reste avec eux', () => { const { g } = partie(); S.applyCombat(g, S.combatsPending(g)[0], res({ attWin: true })); expect(g.units.find(x => x.owner === 0)).toMatchObject({ q: 0, r: 0 }); });
  it('cerné de toutes parts, il ne peut pas se replier', () => {
    const { g } = partie(); S.neighbors(0, 0).forEach(h => S.addUnit(g, 1, 'soldat', 'katana', h.q, h.r, { anywhere: true })); const c = { ...S.combatsPending(g)[0], att: g.units.slice(0, 1), def: g.units.slice(1, 2) };
    expect(S.replisOuverts(g, c)).toEqual([]);
  });
});
