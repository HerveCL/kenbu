import { expect, it, vi } from 'vitest';
vi.mock('../src/ui/gains.css', () => ({}));
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as A from '../src/engine/arena';
import { caracteristiques, bonusNiveaux, gainsKoku, gainsXp, jauge, kokuFinal, vie } from '../src/engine/gains';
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
  const { g, me, en, combat } = bataille(); me[0].xp = 1; me[0].xpMax = 4; const avant = JSON.stringify(g);
  const res = { attWin: true, deadIds: [me[2].id, ...en.map(u => u.id)], kills: { [me[0].id]: 2, [me[2].id]: 1 }, log: [] };
  expect(gainsXp(g, combat, res)).toEqual([{ id: me[0].id, xp: 3, niveau: 2, bonus: 'PV +2' }, { id: me[1].id, xp: 1 }]);
  expect(JSON.stringify(g)).toBe(avant);
});
it('trois points d\'expérience au plus par homme et par bataille (Hervé, 27/12/2026), tous combats compris ; pas de limite pour l\'ennemi ni en bataille rapide', () => {
  const { c, g, me, en, combat } = bataille(), libre = S.newGame({ seed: 5 }); S.autoPlace(libre, 0, clan, S.rng(1)); expect(libre.units.some(u => u.xpMax !== undefined)).toBe(false);
  S.applyCombat(g, { ...combat, def: [en[0]] }, { attWin: true, deadIds: [en[0].id], kills: { [me[0].id]: 1 }, log: [] });
  const r = { attWin: true, deadIds: [en[1].id], kills: { [me[0].id]: 5 }, log: [] }; expect(gainsXp(g, { ...combat, def: [en[1]] }, r)).toEqual([{ id: me[0].id, xp: 1 }, { id: me[1].id, xp: 1 }, { id: me[2].id, xp: 1 }]);
  S.applyCombat(g, { ...combat, def: [en[1]] }, r); expect(me.map(u => u.xp)).toEqual([3, 2, 2]); expect(gainsXp(g, { ...combat, def: [] }, { attWin: true, deadIds: [], kills: {}, log: [] }).map(x => x.id)).toEqual([me[1].id, me[2].id]);
  expect(c.clan.map(m => m.xp)).toEqual([0, 0, 0]); en[0].xp = 0; expect(en[0].xpMax).toBeUndefined();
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
it('texte d\'un guerrier', () => { expect(texteXp({ id: 1, xp: 1 })).toBe('+1 XP'); expect(texteXp({ id: 1, xp: 3, niveau: 2, bonus: 'PV +2' })).toMatch(/★<\/i> Brave, PV \+2/); expect(texteXp({ id: 1, xp: 1, niveau: 5, bonus: '' })).toMatch(/★★★★<\/i> Sans égal</); });
it('jauge du camp : segments déjà gagnés et à gagner jusqu\'à la prochaine étoile, rien au dernier niveau', () => {
  expect(jauge(0)).toEqual({ fait: 0, reste: 4 }); expect(jauge(9)).toEqual({ fait: 5, reste: 1 }); expect(jauge(10)).toEqual({ fait: 0, reste: 10 }); expect(jauge(25)).toEqual({ fait: 5, reste: 15 }); expect(jauge(40)).toBeNull();
  expect(bonusNiveaux(1, 3)).toBe('PV +2, ATT +1'); expect(bonusNiveaux(2, 2)).toBe(''); expect(bonusNiveaux(4, 5)).toBe('');
});
it('points de vie au camp : au maximum, avec ceux de l\'étoile, et ceux qu\'enlève une blessure', () => {
  const m = { type: 'roi', weapon: 'katana', xp: 4 } as const;
  expect(vie(m)).toEqual({ pv: 20, perdus: 0 }); expect(vie({ ...m, xp: 1 })).toEqual({ pv: 18, perdus: 0 });
  expect(vie({ ...m, wounds: ['cotes', 'bras'] })).toEqual({ pv: 18, perdus: 2 }); expect(vie({ type: 'soldat', weapon: 'yumi', xp: 1, wounds: ['cotes', 'cotes'] })).toEqual({ pv: 3, perdus: 4 });
});
it('caractéristiques au camp : type, étoiles, arme et blessures, comme au combat ; comparaison avec une autre arme', () => {
  const lire = (m: Parameters<typeof caracteristiques>[0], a?: S.WeaponKey) => caracteristiques(m, a).map(k => [k.v, k.base, k.arme, k.plaie].join());
  expect(lire({ type: 'roi', weapon: 'katana', xp: 12, wounds: ['jambe', 'cotes'] })).toEqual(['4,4,0,0', '2,2,0,0', '4,0,4,0', '3,3,0,0', '2,2,1,-1']); // katana du clan : +1 dégât pour le taishō
  expect(lire({ type: 'cavalier', weapon: 'wakizashi', xp: 0, wounds: ['oeil'] })).toEqual(['2,2,0,0', '2,1,1,0', '2,0,2,0', '5,4,2,-1', '4,3,1,0']);
  expect(lire({ type: 'roi', weapon: 'katana', xp: 12 }, 'nodachi')).toEqual(['4,4,0,0', '2,2,0,0', '4,0,4,0', '2,3,-1,0', '1,2,-1,0']);
  // jamais sous 1 pas : la blessure à la jambe n'enlève alors rien, le chiffre n'est pas rouge
  expect(lire({ type: 'soldat', weapon: 'nodachi', xp: 0, wounds: ['jambe'] })[4]).toBe('1,2,-1,0');
  // mêmes chiffres que ceux du combattant dans l'arène
  for (const type of ['roi', 'cavalier', 'soldat'] as const) for (const weapon of S.WEAPON_KEYS) for (const wounds of [[], ['bras', 'jambe'], ['oeil', 'jambe']] as S.WoundKey[][]) {
    const u = { id: 1, owner: 0, type, weapon, xp: 20, wounds, q: 0, r: 0, leftZone: true, name: 'A', portrait: 0 } as unknown as S.Unit, d = { ...u, id: 2, owner: 1 } as S.Unit;
    const f = A.create({ q: 0, r: 0, terrain: 'plaine', att: [u], def: [d] }).fighters.find(x => x.id === 1)!;
    expect(caracteristiques(u).map(k => k.v)).toEqual([f.s.att, f.s.def, f.s.dmg, f.s.init, f.move]);
  }
});
it('camp : de la dernière bataille, seuls les koku gagnés restent affichés, jusqu\'à la marche suivante', () => {
  const { c, g, me, en, combat } = bataille(), avant = c.koku, xp = c.clan.map(m => m.xp);
  const o = C.outcome(c, g, [S.applyCombat(g, combat, { attWin: true, deadIds: en.map(u => u.id), kills: { [me[0].id]: 2 }, log: [] })].filter(() => (g.winner = 0) === 0));
  C.accept(c, o); expect(c.koku).toBe(avant + o.koku); expect(c.clan.map((m, i) => m.xp - xp[i]).sort()).toEqual([1, 1, 3]); expect(c.gains).toEqual({ koku: o.koku, apres: c.koku });
  const n = C.choices(c)[0]; n.kind = 'bataille'; n.clan ||= c.nodes[0].clan; C.enter(c, n.id); expect(c.gains).toBeUndefined();
});
it('arme gagnée montrée sur le champ de bataille = celle que le clan reçoit ; rien après une défaite, un chef échappé ou aux trois provinces', () => {
  const { c, g, en } = bataille(); c.nodes[0].kind = 'chateau'; c.renoms = 2; const chef = C.chef(C.armeeEnnemie(c, c.nodes[0])), rep = (dead: S.Unit[], attWin = true) => [{ q: 0, r: 0, terrain: 'plaine', attackers: [], defenders: [], attWin, log: [], dead }] as unknown as S.CombatReport[];
  const lui = [{ ...en[0], name: chef.name! }], autres = en.filter(u => u.name !== chef.name); g.winner = 0; const avant = JSON.stringify(c);
  const armes = gainsKoku(c, g, rep(lui)).armes!; expect(armes).toHaveLength(1); expect(armes[0].porteurs[0].name).toBe(chef.name); expect(JSON.stringify(c)).toBe(avant);
  expect(gainsKoku(c, g, rep(autres)).armes).toBeUndefined(); expect(gainsKoku({ ...c, genre: 'provinces' }, g, rep(lui)).armes).toBeUndefined();
  // une lame perdue reprise au château : elle, puis la lame de renom, qui passe devant ; le chef garde alors la sienne
  c.renoms = 0; const a = S.clone(c.clan[1].arme!); a.id = 900; a.porteurs[0].fin = { quoi: 'mort', annee: 1 }; c.current!.lame = { arme: a, nom: 'Genzō', province: 'Mikawa', depuis: 100 };
  const tenu = [...lui, { ...en[1], name: C.lameEnFace(c, c.nodes[0])!.name! }], deux = gainsKoku(c, g, rep(tenu)).armes!; expect(deux.map(x => !!x.chateau)).toEqual([true, false]); expect(deux[1].id).toBe(900);
  C.accept(c, C.outcome(c, g, rep(tenu))); expect(c.ratelier!.filter(a => deux.some(d => d.id === a.id)).sort((a, b) => a.id - b.id)).toEqual([...deux].sort((a, b) => a.id - b.id));
  const p = bataille(); p.g.winner = 1; expect(gainsKoku(p.c, p.g, rep(p.en.filter(u => u.name === chef.name), false)).armes).toBeUndefined();
});
