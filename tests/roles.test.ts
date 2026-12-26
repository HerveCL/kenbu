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
  it('un cavalier ou un taishō voisin ne compte pas', () => { expect(vise(scene([['roi', 'nodachi', 2, 3]], [eux[0], ['roi', 'katana', 1, 4]]), 11)!.why).toBeUndefined(); });
});

describe('charge du kiba-musha', () => {
  const t = pas(2, 6, 1, 3); // trois cases tout droit
  const essai = (type: S.UnitType, arme: S.WeaponKey, terrain?: S.TerrainKey) => { const a = scene([[type, arme, 2, 6]], [['roi', 'katana', t.x, t.y]], { terrain }), c = pas(2, 6, 1, 2); const f = A.fighter(a, 1)!; f.move = 4; A.doMove(a, c.x, c.y); return vise(a, 11)!; };
  it('+1 après deux cases en ligne droite, ennemi devant ; ni taishō, ni arc, ni marais', () => {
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
  it('un survivant garde tous ses PV perdus jusqu\'à la fin de la bataille (Hervé, 25/12/2026)', () => {
    const g = pose(), [u, e] = g.units, c = { q: 0, r: 0, terrain: 'plaine' as const, att: [u], def: [e] };
    S.applyCombat(g, c, { attWin: true, deadIds: [e.id], kills: { [u.id]: 1 }, log: [], perdus: { [u.id]: 9 } });
    expect(u.perdu).toBe(9); const max = S.stats(u).hp; expect(S.pvDe(u)).toBe(max - 9);
    expect(A.create({ ...c, def: [{ ...e, id: 99 }] }).fighters.find(f => f.id === u.id)).toMatchObject({ hp: max - 9, max });
    // au combat suivant, les pertes s'ajoutent ; rien ne revient en route
    S.applyCombat(g, { ...c, def: [] }, { attWin: true, deadIds: [], kills: {}, log: [], perdus: { [u.id]: 12 } }); expect(S.pvDe(u)).toBe(max - 12);
  });
  it('indemne, ou soigné en entier : rien à récupérer', () => { const g = pose(), [u, e] = g.units; S.applyCombat(g, { q: 0, r: 0, terrain: 'plaine', att: [u], def: [e] }, { attWin: true, deadIds: [e.id], kills: {}, log: [], perdus: { [u.id]: 0 } }); expect(u.perdu).toBeUndefined(); });
  it('bataille rapide : deux kits par clan, aux hommes les plus précieux, et jamais plus si on recommence le placement', () => {
    const k = (l: S.UnitType[]) => S.avecKits(S.avecKits(l.map(type => ({ type, weapon: 'katana' as const })))).map(e => e.kit || 0);
    expect(k(['soldat', 'cavalier', 'roi'])).toEqual([0, 1, 1]); expect(k(['soldat', 'soldat', 'soldat'])).toEqual([1, 1, 0]); expect(k(['roi'])).toEqual([2]);
  });
  it('l\'arène dit les PV perdus de ceux qui restent debout', () => { const a = scene([['roi', 'katana', 2, 3]], [['soldat', 'katana', 2, 4]]); A.autoResolve(a); const r = A.result(a); A.alive(a).forEach(f => expect(r.perdus![f.id]).toBe(f.max - f.hp)); expect(Object.keys(r.perdus!)).toHaveLength(A.alive(a).length); });
});

describe('armes', () => {
  it('l\'arme familière perd son défaut, pour sa troupe seulement', () => {
    expect(S.stats({ type: 'cavalier', weapon: 'nodachi' }).init).toBe(S.TYPES.cavalier.init); expect(A.mvtArme('cavalier', 'nodachi')).toBe(0); expect(A.mvtArme('roi', 'nodachi')).toBe(-1);
    expect(S.stats({ type: 'soldat', weapon: 'yumi' }).def).toBe(S.TYPES.soldat.def); expect(S.stats({ type: 'cavalier', weapon: 'yumi' }).def).toBe(S.TYPES.cavalier.def - 1);
    expect(A.mvtArme('cavalier', 'katana')).toBe(1); // un avantage reste
  });
  it('l\'arme du clan : +1 dégât, pour son taishō seulement', () => {
    const d = (type: S.UnitType, weapon: S.WeaponKey, owner: S.Player, clan?: string) => S.stats({ type, weapon, owner, clan }).dmg;
    expect(d('roi', 'katana', 0)).toBe(4); expect(d('cavalier', 'katana', 0)).toBe(3); expect(d('roi', 'nodachi', 0)).toBe(4);
    expect(d('roi', 'katana', 1)).toBe(3); expect(d('roi', 'nodachi', 1, 'Kurogane')).toBe(5); expect(d('roi', 'wakizashi', 1)).toBe(3);
  });
  it('chaque clan a son arme, une de ses préférées ; ses taishō la portent, en campagne comme en bataille rapide', () => {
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

describe('la garde (Hervé, 24 et 25/12/2026)', () => {
  /** Le n° 11 se met en garde, puis c'est au n° 1 de jouer. */
  const enGarde = (moi: P[], lui: P[], o: { terrain?: S.TerrainKey } = {}) => { const a = scene(moi, lui, { ...o, actif: 11 }); A.apply(a, { type: 'garde' }); a.order = [11, 1, ...a.order.filter(i => i !== 11 && i !== 1)]; a.active = 1; a.idx = 1; a.moved = false; return a; };
  const perdu = (a: A.ArenaState, id: number) => A.fighter(a, id)!.max - A.fighter(a, id)!.hp;
  it('premier coup au contact divisé par deux, puis riposte : exactement ce qui est annoncé', () => {
    const moi: P[] = [['cavalier', 'katana', 2, 3]], lui: P[] = [['roi', 'katana', 2, 4]];
    const plein = vise(scene(moi, lui), 11)!.dmg, a = enGarde(moi, lui), t = vise(a, 11)!;
    expect(t.dmg).toBe(Math.max(1, Math.floor(plein / 2))); expect(t.why).toContain('garde'); expect(t.riposte).toBeGreaterThan(0);
    A.doAttack(a, 11); expect(perdu(a, 11)).toBe(t.dmg); expect(perdu(a, 1)).toBe(t.riposte); expect(a.riposte).toEqual({ par: 11, sur: 1, dmg: t.riposte });
    expect(A.fighter(a, 11)!.garde).toBeFalsy(); // elle ne vaut que pour ce coup
  });
  it('ni flèche, ni nodachi, ni deux contre un : le coup est entier, sans riposte', () => {
    for (const [moi, lui] of [[[['soldat', 'yumi', 2, 2]], [['roi', 'katana', 2, 4]]], [[['soldat', 'nodachi', 2, 3]], [['roi', 'katana', 2, 4]]], [[['soldat', 'katana', 2, 3], ['soldat', 'katana', 2, 5]], [['roi', 'katana', 2, 4]]]] as [P[], P[]][]) {
      const t = vise(enGarde(moi, lui), 11)!; expect(t.dmg).toBe(vise(scene(moi, lui), 11)!.dmg); expect(t.riposte).toBeUndefined(); expect(t.why || []).not.toContain('garde');
    }
  });
  it('une flèche ne fait pas tomber la garde ; un nodachi, si', () => {
    const f = enGarde([['soldat', 'yumi', 2, 2], ['soldat', 'katana', 5, 0]], [['roi', 'katana', 2, 4]]); A.doAttack(f, 11); expect(A.fighter(f, 11)!.garde).toBe(true);
    const n = enGarde([['soldat', 'nodachi', 2, 3]], [['roi', 'katana', 2, 4]]); A.doAttack(n, 11); expect(A.fighter(n, 11)!.garde).toBeFalsy(); expect(perdu(n, 1)).toBe(0);
  });
  it('arrête la charge', () => {
    const a = scene([['cavalier', 'katana', 0, 0]], [['roi', 'katana', 5, 7]]), f = A.fighter(a, 1)!, el = [...A.elans(a, f)][0], [x, y] = el[0].split(',').map(Number);
    const c = A.neighbors({ x, y }).find(p => p.x >= 0 && p.y >= 0 && p.x < A.W && p.y < A.H && A.targets((Object.assign(A.fighter(a, 11)!, p), a), f, { x, y }).some(t => t.why?.includes('charge')))!;
    Object.assign(A.fighter(a, 11)!, c, { garde: true }); const t = A.targets(a, f, { x, y }).find(o => o.id === 11)!;
    expect(t.why).toContain('garde'); expect(t.why).not.toContain('charge');
  });
  it('kanabō : il recule, revient au contact et riposte', () => {
    const a = enGarde([['soldat', 'kanabo', 2, 3]], [['roi', 'katana', 2, 4]]), t = vise(a, 11)!; A.doAttack(a, 11);
    expect(A.fighter(a, 11)).toMatchObject({ x: 2, y: 4 }); expect(perdu(a, 11)).toBe(t.dmg); expect(perdu(a, 1)).toBe(t.riposte); expect(a.log.join(' ')).toContain('revient au contact');
  });
  it('tombe à son tour suivant, et jamais deux tours de suite', () => {
    const a = scene([['roi', 'katana', 2, 0]], [['roi', 'katana', 2, 7]], { actif: 11 }), f = A.fighter(a, 11)!; a.order = [11, 1]; a.idx = 0; a.round = 1;
    expect(A.peutGarder(a, f)).toBe(true); A.doGarde(a); expect(f.garde).toBe(true); A.pass(a);
    expect(a.active).toBe(11); expect(f.garde).toBeFalsy(); expect(A.peutGarder(a, f)).toBe(false); expect(() => A.doGarde(a)).toThrow();
    A.pass(a); A.pass(a); expect(a.active).toBe(11); expect(A.peutGarder(a, f)).toBe(true);
  });
  it('l\'IA normale s\'en sert ; l\'IA facile, jamais', () => {
    const gardes = (lv: S.AiLevel) => { let n = 0; for (let i = 1; i <= 25; i++) { const a = scene([['roi', 'katana', 1, 0], ['soldat', 'katana', 3, 0]], [['roi', 'wakizashi', 1, 7], ['soldat', 'katana', 3, 7]], { terrain: (['plaine', 'colline'] as const)[i % 2] }); a.ai = { 0: lv, 1: lv }; a.round += i; A.autoResolve(a); n += a.log.filter(l => l.includes('se met en garde')).length; } return n; };
    expect(gardes('normal')).toBeGreaterThan(0); expect(gardes('facile')).toBe(0);
  }, 20000);
});
