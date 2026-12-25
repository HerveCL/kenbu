// Nouvelles règles de combat, étape 1 (Hervé, 24/12/2026) : PV, deux contre un, charge, côte à côte, quitter un ennemi, PV récupérés, armes.
import { describe, expect, it } from 'vitest';
import * as S from '../src/engine/board';
import * as A from '../src/engine/arena';
import * as C from '../src/engine/campaign';
import { ARME_CLAN, CARACTERES } from '../src/engine/clans';

type P = [type: S.UnitType, arme: S.WeaponKey, x: number, y: number];
/** Arène sans obstacle ; ton clan (0) numéroté 1, 2…, l'ennemi 11, 12… ; c'est au n° `actif` de jouer. */
function scene(moi: P[], lui: P[], o: { terrain?: S.TerrainKey; actif?: number; clan?: string } = {}) {
  const u = (id: number, owner: S.Player, p: P) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true, ...(owner && o.clan ? { clan: o.clan } : {}) }) as S.Unit;
  const a = A.create({ q: 0, r: 0, terrain: o.terrain || 'plaine', att: moi.map((p, i) => u(i + 1, 0, p)), def: lui.map((p, i) => u(i + 11, 1, p)) }, { seed: 1, kanabo: 'B' });
  a.obs.clear(); moi.forEach((p, i) => Object.assign(A.fighter(a, i + 1)!, { x: p[2], y: p[3] })); lui.forEach((p, i) => Object.assign(A.fighter(a, i + 11)!, { x: p[2], y: p[3] }));
  a.active = o.actif ?? 1; a.idx = a.order.indexOf(a.active); return a;
}
const vise = (a: A.ArenaState, id: number) => A.targets(a, A.fighter(a, a.active)!).find(t => t.id === id);
/** Case à `n` pas de (x, y) dans la direction `k`. */
const pas = (x: number, y: number, k: number, n = 1) => { let c = { x, y }; for (let i = 0; i < n; i++) c = A.neighbors(c)[k]; return c; };

describe('points de vie', () => {
  it('18, 12 et 7 ; un ashigaru en pleine forme survit à tout coup ordinaire', () => {
    expect(S.TYPE_KEYS.map(t => S.stats({ type: t, weapon: 'katana' }).hp)).toEqual(expect.arrayContaining([18, 12, 7]));
    const a = scene([['cavalier', 'nodachi', 2, 3]], [['soldat', 'katana', 2, 4]]); expect(vise(a, 11)!.kill).toBe(false);
  });
});

describe('deux contre un', () => {
  it('+1 dégât au contact si un allié touche la cible, pour toute troupe ; pas pour une flèche', () => {
    const seul = scene([['soldat', 'katana', 2, 3], ['soldat', 'katana', 5, 0]], [['roi', 'katana', 2, 4]]), d = vise(seul, 11)!.dmg;
    const deux = scene([['soldat', 'katana', 2, 3], ['soldat', 'katana', 2, 5]], [['roi', 'katana', 2, 4]]);
    expect(vise(deux, 11)).toMatchObject({ dmg: d + 1, why: ['deux'] });
    const loin = scene([['roi', 'yumi', 2, 1], ['soldat', 'katana', 2, 5]], [['roi', 'katana', 2, 4]]); expect(vise(loin, 11)!.why).toBeUndefined();
  });
});

describe('ashigaru côte à côte', () => {
  const eux: P[] = [['soldat', 'katana', 2, 4], ['soldat', 'katana', 1, 4]];
  it('+1 en Défense, perdu à deux contre un ; le kanabō passe outre ; seul, rien', () => {
    const seul = scene([['roi', 'nodachi', 2, 3]], [eux[0], ['soldat', 'katana', 5, 7]]), d = vise(seul, 11)!.dmg;
    expect(vise(scene([['roi', 'nodachi', 2, 3]], eux), 11)).toMatchObject({ dmg: d - 1, why: ['cote'] });
    expect(vise(scene([['roi', 'nodachi', 2, 3], ['soldat', 'katana', 2, 5]], eux), 11)).toMatchObject({ dmg: d + 1, why: ['deux'] });
    expect(vise(scene([['roi', 'kanabo', 2, 3]], eux), 11)!.why).toBeUndefined();
  });
  it('un cavalier ou un daimyō voisin ne compte pas', () => { expect(vise(scene([['roi', 'nodachi', 2, 3]], [eux[0], ['roi', 'katana', 1, 4]]), 11)!.why).toBeUndefined(); });
});

describe('charge du kiba-musha', () => {
  const t = pas(2, 6, 1, 3); // trois cases tout droit
  const essai = (type: S.UnitType, arme: S.WeaponKey, terrain?: S.TerrainKey) => { const a = scene([[type, arme, 2, 6]], [['roi', 'katana', t.x, t.y]], { terrain }), c = pas(2, 6, 1, 2); const f = A.fighter(a, 1)!; f.move = 4; A.doMove(a, c.x, c.y); return vise(a, 11)!; };
  it('+1 après deux cases en ligne droite, ennemi devant ; ni daimyō, ni arc, ni marais', () => {
    expect(essai('cavalier', 'katana').why).toEqual(['charge']); expect(essai('roi', 'katana').why).toBeUndefined();
    expect(essai('cavalier', 'yumi').why).toBeUndefined(); expect(essai('cavalier', 'katana', 'riziere').why).toBeUndefined();
  });
  it('rien sans élan, ni après une seule case', () => {
    const a = scene([['cavalier', 'katana', 2, 6]], [['roi', 'katana', pas(2, 6, 1).x, pas(2, 6, 1).y]]); expect(vise(a, 11)!.why).toBeUndefined();
    const c = pas(2, 6, 1), b = scene([['cavalier', 'katana', 2, 6]], [['roi', 'katana', pas(2, 6, 1, 2).x, pas(2, 6, 1, 2).y]]); A.doMove(b, c.x, c.y); expect(vise(b, 11)!.why).toBeUndefined();
  });
  it('la course montrée à l\'écran est bien en ligne droite, au bout d\'un plus court chemin', () => {
    const a = scene([['cavalier', 'katana', 2, 6]], [['roi', 'katana', 2, 1]]), c = pas(2, 6, 1, 3); A.doMove(a, c.x, c.y); expect(A.course(A.fighter(a, 1)!)).toEqual([pas(2, 6, 1), pas(2, 6, 1, 2)]);
  });
  it('l\'aperçu avant de bouger dit la même chose que le coup après', () => {
    const a = scene([['cavalier', 'katana', 2, 6]], [['roi', 'katana', 2, 3], ['soldat', 'katana', 4, 3]]), f = A.fighter(a, 1)!;
    for (const c of A.reach(a, f).values()) { const b = A.cloneArena(a), avant = JSON.stringify(A.targets(b, A.fighter(b, 1)!, c)); A.doMove(b, c.x, c.y); if (b.moved) expect(JSON.stringify(A.targets(b, A.fighter(b, 1)!))).toBe(avant); }
  });
});

describe('quitter un ennemi', () => {
  // Initiative : cavalier wakizashi 6, roi katana 3, soldat katana (la plus faible)
  it('il frappe au passage s\'il est aussi vif ou plus vif ; plus vif que lui, on s\'en va sans rien', () => {
    const lent = scene([['soldat', 'katana', 2, 3]], [['roi', 'katana', 2, 4]]), f = A.fighter(lent, 1)!, coup = A.auPassage(lent, f, { x: 2, y: 1 });
    expect(coup).toHaveLength(1); A.doMove(lent, 2, 1); expect(f).toMatchObject({ x: 2, y: 1, hp: 7 - coup[0].dmg }); expect(lent.passage).toEqual({ id: 1, par: [11] });
    const vif = scene([['cavalier', 'wakizashi', 2, 3]], [['roi', 'katana', 2, 4]]); A.doMove(vif, 2, 1); expect(A.fighter(vif, 1)!.hp).toBe(12);
  });
  it('rien tant qu\'on reste à son contact', () => { const a = scene([['soldat', 'katana', 2, 3]], [['roi', 'katana', 2, 4]]), c = [...A.reach(a, A.fighter(a, 1)!).values()].find(c => A.dist(c, { x: 2, y: 4 }) === 1)!; A.doMove(a, c.x, c.y); expect(A.fighter(a, 1)!.hp).toBe(7); });
  it('« Annuler » rend la case, les PV et la ligne du journal', () => {
    const a = scene([['soldat', 'katana', 2, 3]], [['roi', 'katana', 2, 4]]), n = a.log.length; A.doMove(a, 2, 1); expect(a.log.length).toBe(n + 1);
    A.undoMove(a, 2, 3); expect(A.fighter(a, 1)).toMatchObject({ x: 2, y: 3, hp: 7 }); expect(a.log.length).toBe(n); expect(a.moved).toBe(false); expect(a.passage).toBeUndefined();
  });
  it('tombé en partant : la main passe, l\'ennemi compte sa victoire, le reste de son action n\'a pas lieu', () => {
    const a = scene([['soldat', 'katana', 2, 3], ['roi', 'katana', 0, 7]], [['roi', 'katana', 2, 4]]); A.fighter(a, 1)!.hp = 1;
    A.jouer(a, [{ type: 'move', x: 2, y: 1 }, { type: 'pass' }]); expect(A.fighter(a, 1)!.hp).toBeLessThanOrEqual(0); expect(A.fighter(a, 11)!.kills).toBe(1); expect(a.active).not.toBe(1); expect(a.moved).toBe(false);
  });
});

describe('entre deux combats', () => {
  const pose = () => { const g = S.newGame({ seed: 4, shape: 'allonge' }); S.useGame(g); S.autoPlace(g, 0, [{ type: 'roi', weapon: 'katana' }]); S.autoPlace(g, 1, [{ type: 'roi', weapon: 'wakizashi' }]); return g; };
  it('un survivant garde la moitié de ses PV perdus, l\'arrondi pour lui', () => {
    const g = pose(), [u, e] = g.units, c = { q: 0, r: 0, terrain: 'plaine' as const, att: [u], def: [e] };
    S.applyCombat(g, c, { attWin: true, deadIds: [e.id], kills: { [u.id]: 1 }, log: [], perdus: { [u.id]: 9 } });
    expect(u.perdu).toBe(4); const max = S.stats(u).hp; expect(S.pvDe(u)).toBe(max - 4);
    expect(A.create({ ...c, def: [{ ...e, id: 99 }] }).fighters.find(f => f.id === u.id)).toMatchObject({ hp: max - 4, max });
  });
  it('indemne : rien à récupérer', () => { const g = pose(), [u, e] = g.units; S.applyCombat(g, { q: 0, r: 0, terrain: 'plaine', att: [u], def: [e] }, { attWin: true, deadIds: [e.id], kills: {}, log: [], perdus: { [u.id]: 1 } }); expect(u.perdu).toBeUndefined(); });
  it('l\'arène dit les PV perdus de ceux qui restent debout', () => { const a = scene([['roi', 'katana', 2, 3]], [['soldat', 'katana', 2, 4]]); A.autoResolve(a); const r = A.result(a); A.alive(a).forEach(f => expect(r.perdus![f.id]).toBe(f.max - f.hp)); expect(Object.keys(r.perdus!)).toHaveLength(A.alive(a).length); });
});

describe('armes', () => {
  it('l\'arme familière perd son défaut, pour sa troupe seulement', () => {
    expect(S.stats({ type: 'cavalier', weapon: 'nodachi' }).init).toBe(S.TYPES.cavalier.init); expect(A.mvtArme('cavalier', 'nodachi')).toBe(0); expect(A.mvtArme('roi', 'nodachi')).toBe(-1);
    expect(S.stats({ type: 'soldat', weapon: 'yumi' }).def).toBe(S.TYPES.soldat.def); expect(S.stats({ type: 'cavalier', weapon: 'yumi' }).def).toBe(S.TYPES.cavalier.def - 1);
    expect(A.mvtArme('cavalier', 'katana')).toBe(1); // un avantage reste
  });
  it('l\'arme du clan : +1 dégât, pour son daimyō seulement', () => {
    const d = (type: S.UnitType, weapon: S.WeaponKey, owner: S.Player, clan?: string) => S.stats({ type, weapon, owner, clan }).dmg;
    expect(d('roi', 'katana', 0)).toBe(4); expect(d('cavalier', 'katana', 0)).toBe(3); expect(d('roi', 'nodachi', 0)).toBe(4);
    expect(d('roi', 'katana', 1)).toBe(3); expect(d('roi', 'nodachi', 1, 'Kurogane')).toBe(5); expect(d('roi', 'wakizashi', 1)).toBe(3);
  });
  it('chaque clan a son arme, une de ses préférées ; ses daimyō la portent, en campagne comme en bataille rapide', () => {
    for (const [nom, k] of Object.entries(CARACTERES)) expect(k.armes, nom).toContain(ARME_CLAN[nom]);
    for (let s = 1; s < 30; s++) S.randomClan(S.rng(s), 'Kurogane').filter(e => e.type === 'roi').forEach(e => expect(e.weapon).toBe('nodachi'));
    let vus = 0; for (let s = 1; s < 12; s++) { const c = C.newCampaign({ seed: s, clan: [{ type: 'roi', weapon: 'katana' }] }); for (const n of c.nodes.filter(n => n.clan)) C.armeeEnnemie(c, n).filter(e => e.type === 'roi').forEach(e => { vus++; expect(e.weapon, n.clan).toBe(ARME_CLAN[n.clan!]); }); }
    expect(vus).toBeGreaterThan(5);
  });
  it('portée de l\'arc : 4 partout, sauf 2 en forêt', () => { expect((['plaine', 'colline', 'riziere', 'bambou'] as const).map(terrain => A.bowRange({ terrain } as A.ArenaState))).toEqual([4, 4, 4, 2]); });
});

describe('picto « côte à côte »', () => {
  it('montré tant que le bonus compte : perdu au loin, ou quand deux ennemis touchent l\'ashigaru', () => {
    const eux: P[] = [['soldat', 'katana', 2, 4], ['soldat', 'katana', 1, 4]], a = scene([['roi', 'katana', 2, 3]], eux);
    expect([11, 12].map(i => A.coteActif(a, A.fighter(a, i)!))).toEqual([true, true]); expect(A.coteActif(a, A.fighter(a, 1)!)).toBe(false);
    const deux = scene([['roi', 'katana', 2, 3], ['roi', 'katana', 2, 5]], eux); expect(A.coteActif(deux, A.fighter(deux, 11)!)).toBe(false);
    const loin = scene([['roi', 'katana', 2, 3]], [eux[0], ['soldat', 'katana', 5, 7]]); expect(A.coteActif(loin, A.fighter(loin, 11)!)).toBe(false);
  });
});

describe('attaquer en un seul geste (Hervé, 25/12/2026)', () => {
  const coups = (a: A.ArenaState) => A.assauts(a, A.fighter(a, a.active)!);
  it('ennemi à portée : frappé sur place ; plus loin : les cases d\'où on l\'atteint ; trop loin : rien', () => {
    const a = scene([['roi', 'katana', 2, 3]], [['roi', 'katana', 2, 4], ['roi', 'katana', 2, 1], ['roi', 'katana', 5, 7]]), m = coups(a);
    expect(m.get(11)).toMatchObject([{ x: 2, y: 3, va: false, prix: 0 }]); expect(m.has(13)).toBe(false);
    const l = m.get(12)!; expect(l.length).toBeGreaterThan(1); l.forEach(c => { expect(c.va).toBe(true); expect(A.dist(c, { x: 2, y: 1 })).toBe(1); expect(A.reach(a, A.fighter(a, 1)!).has(c.x + ',' + c.y)).toBe(true); });
  });
  it('les dégâts annoncés sont ceux qu\'il reçoit, charge comprise, et la charge passe d\'abord', () => {
    const neuf = () => scene([['cavalier', 'katana', 2, 6]], [['roi', 'katana', 2, 2]]); expect(coups(neuf()).get(11)![0].t.why).toEqual(['charge']);
    coups(neuf()).get(11)!.forEach(c => { const a = neuf(); A.doMove(a, c.x, c.y); A.doAttack(a, 11); expect(A.fighter(a, 11)!.hp, c.x + ',' + c.y).toBe(18 - c.t.dmg); });
  });
  it('après un déplacement, seulement ce qui est à portée ; un archer n\'a qu\'une case', () => {
    const a = scene([['roi', 'katana', 2, 6]], [['roi', 'katana', 2, 3]]); expect(coups(a).has(11)).toBe(true); A.doMove(a, 2, 7); expect(coups(a).size).toBe(0);
    const arc = coups(scene([['roi', 'yumi', 2, 7]], [['roi', 'katana', 2, 1]])).get(11)!; expect(arc).toHaveLength(1); expect(arc[0]).toMatchObject({ va: true, t: { melee: false } });
  });
  it('le prix pour quitter un ennemi est compté, et on n\'est jamais envoyé à la mort', () => {
    const mk = () => scene([['soldat', 'katana', 2, 3]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 2, 0]]), a = mk(), l = coups(a).get(12)!; l.forEach(c => { const b = mk(); A.doMove(b, c.x, c.y); expect(7 - A.fighter(b, 1)!.hp).toBe(c.prix); });
    expect(l.some(c => c.prix > 0)).toBe(true); const b = mk(); A.fighter(b, 1)!.hp = 1; (coups(b).get(12) || []).forEach(c => expect(c.prix).toBe(0));
  });
});
