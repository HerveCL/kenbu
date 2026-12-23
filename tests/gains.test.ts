import { expect, it, vi } from 'vitest';
vi.mock('../src/ui/gains.css', () => ({}));
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import { bonusNiveaux, gainsXp, jauge, kokuFinal, vie } from '../src/engine/gains';
import { ecarter, texteXp } from '../src/ui/gains';

const clan: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'katana' }, { type: 'soldat', weapon: 'yumi' }];
/** Bataille de campagne prête, tous les ennemis dans un même combat. */
function bataille(elite = false) {
  const c = C.newCampaign({ seed: 5, clan }); if (elite) c.nodes[0].kind = 'elite';
  const g = C.enter(c, c.nodes[0].id)!; g.phase = 'play';
  const me = g.units.filter(u => u.owner === 0), en = g.units.filter(u => u.owner === 1);
  return { c, g, me, en, combat: { q: 0, r: 0, terrain: 'plaine' as const, att: me, def: en } };
}
it('expérience : +1 par combat survécu, +1 par ennemi achevé, niveau annoncé, rien pour un pion tombé ; la partie ne change pas', () => {
  const { g, me, en, combat } = bataille(), avant = JSON.stringify(g);
  const res = { attWin: true, deadIds: [me[2].id, ...en.map(u => u.id)], kills: { [me[0].id]: 2, [me[2].id]: 1 }, log: [] };
  expect(gainsXp(g, combat, res)).toEqual([{ id: me[0].id, xp: 3, niveau: 2, bonus: '+2 PV' }, { id: me[1].id, xp: 1 }]);
  expect(JSON.stringify(g)).toBe(avant);
});
it('koku annoncés sur le champ de bataille = koku du bilan, camp retranché compris', () => {
  for (const elite of [false, true]) {
    const { c, g, en, combat } = bataille(elite), res = { attWin: true, deadIds: en.map(u => u.id), kills: {}, log: [] };
    const k = kokuFinal(c, g, combat, res, [], 0)!, rep = S.applyCombat(g, combat, res); S.closeTurn(g, 1);
    expect(k.total).toBe(C.outcome(c, g, [rep]).koku); expect(k.total).toBe((10 + 2 * en.length) * (elite ? 2 : 1)); expect(k.parEnnemi).toBe(elite ? 4 : 2);
  }
});
it('bataille qui continue : aucun koku promis ; défaite : la retraite seule, rien par ennemi tombé', () => {
  const { c, g, me, en, combat } = bataille();
  expect(kokuFinal(c, g, combat, { attWin: true, deadIds: [en[0].id], kills: {}, log: [] }, [], 0)).toBeNull();
  expect(kokuFinal(c, g, combat, { attWin: false, deadIds: [en[0].id, ...me.map(u => u.id)], kills: {}, log: [] }, [], 0)).toEqual({ total: 8, parEnnemi: 0 });
});
it('étiquettes : jamais l\'une sur l\'autre, la plus basse ne bouge pas', () => {
  const l = ecarter([{ x: 0, y: 100, w: 100, h: 30 }, { x: 40, y: 110, w: 100, h: 30 }, { x: 60, y: 90, w: 100, h: 30 }, { x: 400, y: 100, w: 100, h: 30 }]);
  expect(l[1].y).toBe(110); expect(l[3].y).toBe(100);
  l.forEach((a, i) => l.slice(i + 1).forEach(b => expect(Math.abs(a.x - b.x) >= 100 || Math.abs(a.y - b.y) >= 30).toBe(true)));
});
it('texte d\'un guerrier', () => { expect(texteXp({ id: 1, xp: 1 })).toBe('+1 XP'); expect(texteXp({ id: 1, xp: 3, niveau: 2, bonus: '+2 PV' })).toMatch(/Niveau 2, \+2 PV.*★<\/i> \+2 PV/); });
it('jauge du camp : segments vers la prochaine étoile, gains de la dernière bataille à part, rien au dernier niveau', () => {
  expect(jauge(0)).toEqual({ avant: 0, neufs: 0, reste: 2 }); expect(jauge(4, 1)).toEqual({ avant: 1, neufs: 1, reste: 1 });
  expect(jauge(3, 3)).toEqual({ avant: 0, neufs: 1, reste: 2 }); expect(jauge(5, 2)).toEqual({ avant: 0, neufs: 0, reste: 4 }); expect(jauge(9, 1)).toBeNull();
  expect(bonusNiveaux(1, 3)).toBe('+2 PV, +1 ATT'); expect(bonusNiveaux(2, 2)).toBe('');
});
it('points de vie au camp : total, ceux de la nouvelle étoile, ceux qu\'enlève une blessure', () => {
  const m = { type: 'roi', weapon: 'katana', xp: 3 } as const;
  expect(vie(m)).toEqual({ pv: 16, neufs: 0, perdus: 0 }); expect(vie(m, 3)).toEqual({ pv: 16, neufs: 2, perdus: 0 }); expect(vie({ ...m, xp: 6 }, 2)).toEqual({ pv: 16, neufs: 0, perdus: 0 });
  expect(vie({ ...m, wounds: ['cotes', 'bras'] }, 3)).toEqual({ pv: 14, neufs: 2, perdus: 2 }); expect(vie({ type: 'soldat', weapon: 'yumi', xp: 1, wounds: ['cotes', 'cotes'] }, 1)).toEqual({ pv: 2, neufs: 0, perdus: 4 });
});
it('camp : les gains de la dernière bataille sont ceux du bilan, renommée comprise, et s\'effacent à la marche suivante', () => {
  const { c, g, me, en, combat } = bataille(), avant = c.koku;
  const o = C.outcome(c, g, [S.applyCombat(g, combat, { attWin: true, deadIds: en.map(u => u.id), kills: { [me[0].id]: 2 }, log: [] })].filter(() => (g.winner = 0) === 0));
  C.accept(c, o); expect(c.gains!.koku).toBe(c.koku - avant); expect(c.gains!.apres).toBe(c.koku); expect(c.gains!.renommee).toBe(0);
  expect(me.map(u => c.gains!.xp[u.cid!])).toEqual([3, 1, 1]);
  const n = C.choices(c)[0]; n.kind = 'bataille'; n.clan ||= c.nodes[0].clan; C.enter(c, n.id); expect(c.gains).toBeUndefined();
  C.accept(c, { ...o, members: c.clan }); expect(c.gains!.renommee).toBe(1);
});
