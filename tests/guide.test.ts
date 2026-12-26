import { describe, expect, it } from 'vitest';
import * as S from '../src/engine/board';
import * as Arena from '../src/engine/arena';
import { BATAILLE, EN_FACE, ETAPES, Guide, TON_CLAN, attaquants, papierGuide, type Etape, type Situation } from '../src/ui/guide';

const partie = () => { const g = S.newGame({ seed: BATAILLE.seed, shape: 'allonge', pays: BATAILLE.pays }); g.rules = { renfort: true }; S.autoPlace(g, 0, TON_CLAN()); S.autoPlace(g, 1, EN_FACE(), S.rng(1)); g.phase = 'play'; return g; };
const vue = (g: S.Game, o: Partial<Situation> = {}): Situation => ({ g, aPlacer: 0, choisi: false, busy: false, arene: null, ...o });
/** Amène un ennemi à côté d'un pion du joueur. */
const approche = (g: S.Game) => { const u = g.units.find(x => x.owner === 0)!, e = g.units.find(x => x.owner === 1)!, c = S.CELLS.find(c => S.dist(c, u) === 1 && !S.unitsAt(g, c.q, c.r).length)!; e.q = c.q; e.r = c.r; };

describe('première bataille guidée (choix C d\'Hervé, 26/12/2026)', () => {
  it('la bataille : 6 de renommée contre trois ashigaru, dans une plaine', () => {
    expect(S.clanCost(TON_CLAN().map(c => c.type))).toBe(6);
    expect(EN_FACE().map(c => c.type)).toEqual(['soldat', 'soldat', 'soldat']);
    expect(partie().pays).toBe('plaine');
  });
  it('poser, puis avancer : chaque papier part quand son geste est fait et ne revient pas', () => {
    const g = partie(), G = new Guide(); g.phase = 'placement';
    expect(G.suivre(vue(g, { aPlacer: 3 }))).toBe('pose'); expect(G.suivre(vue(g, { aPlacer: 1 }))).toBe('pose'); expect(G.suivre(vue(g))).toBeNull();
    g.phase = 'play'; expect(G.suivre(vue(g))).toBe('avance'); g.movesLeft = 1; expect(G.suivre(vue(g))).toBe('avance'); g.movesLeft = 0; expect(G.suivre(vue(g))).toBeNull();
    g.movesLeft = 3; expect(G.suivre(vue(g))).toBeNull(); // déplacements annulés au premier tour : rien ne revient
    g.turnCount = 2; expect(G.suivre(vue(g))).toBe('groupe'); g.movesLeft = 2; expect(G.suivre(vue(g))).toBeNull();
  });
  it('un ennemi à portée : « Reste groupé » laisse la place à « Attaque » dès qu\'un pion est choisi', () => {
    const g = partie(), G = new Guide(); G.vues.add('avance'); approche(g); g.turnCount = 2;
    expect(attaquants(g).length).toBeGreaterThan(0);
    expect(G.suivre(vue(g))).toBe('groupe'); expect(G.suivre(vue(g, { choisi: true }))).toBe('attaque');
    expect(G.suivre(vue(g, { busy: true }))).toBeNull(); expect(G.suivre(vue(g))).toBe('attaque'); // pas encore attaqué : le papier revient
    const u = attaquants(g)[0], c = [...S.reachable(g, u).values()].find(x => x.attack)!; S.move(g, u.id, c.q, c.r);
    expect(G.suivre(vue(g))).toBeNull(); expect(G.vues.has('attaque')).toBe(true);
  });
  it('dans l\'arène : garde quand personne n\'est à portée, frappe sinon, puis la fin du combat', () => {
    const g = partie(), G = new Guide(), moi = g.units.filter(u => u.owner === 0), eux = g.units.filter(u => u.owner === 1);
    const A = Arena.create({ q: 0, r: 0, terrain: 'plaine', att: moi, def: eux } as unknown as S.Combat, { seed: 3 }), arene = { A, done: false };
    A.active = A.fighters.find(f => f.owner === 1)!.id; expect(G.suivre(vue(g, { arene }))).toBeNull();
    const f = A.fighters.find(f => f.owner === 0)!, e = A.fighters.find(f => f.owner === 1)!; A.active = f.id;
    expect(G.suivre(vue(g, { arene }))).toBe('garde');
    const c = [...Arena.reach(A, f).values()][0]; e.x = c.x; e.y = c.y; expect(G.suivre(vue(g, { arene }))).toBe('frappe');
    e.hp -= 2; expect(G.suivre(vue(g, { arene }))).not.toBe('frappe'); expect(G.vues.has('frappe')).toBe(true);
    arene.done = true; e.hp = 0; expect(G.suivre(vue(g, { arene }))).toBe('fin');
    A.fighters.forEach(x => { if (x.owner === 1) x.hp = 0; }); expect(new Guide().suivre(vue(g, { arene }))).toBeNull(); // plus aucun ennemi : c'est la victoire
  });
  it('« Jouer sans aide » : plus aucun papier', () => { const G = new Guide(); G.muet = true; expect(G.suivre(vue(partie()))).toBeNull(); });
  it('chaque papier a son dessin, son texte et la sortie', () => {
    for (const e of Object.keys(ETAPES) as Etape[]) { const h = papierGuide(e, { type: 'roi', weapon: 'katana', portrait: 1 }); expect(h).toContain(ETAPES[e][0]); expect(h).toContain('guideMuet'); expect(h).not.toContain('<div class="gdes" aria-hidden="true"></div>'); }
  });
});
