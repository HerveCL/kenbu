/* Kenbu – gains d'un combat, avant de les appliquer (Hervé, 23/12/2026 : les montrer sur le champ de bataille). Aucun affichage, rien n'est modifié. */
import * as S from './board';
import type { Combat, CombatReport, CombatResult, Game, Unit } from './board';
import * as C from './campaign';
import { MOVE, mvtArme } from './arena';
import { type Arme, prisA, repriseA, toutes } from './armesClan';

/** Ce que rapporte chaque niveau (rien au niveau 1). */
export const LEVEL_GAIN = ['', '', 'PV +2', 'ATT +1', 'DÉF +1'];
/** Bonus gagnés en passant d'un niveau à un autre (parfois deux d'un coup), vide si le niveau n'a pas changé. */
export const bonusNiveaux = (avant: number, apres: number) => LEVEL_GAIN.slice(avant + 1, apres + 1).filter(Boolean).join(', ');
/** Avancée vers le niveau suivant, un segment par point : déjà là, à gagner. Null au dernier niveau. */
export function jauge(xp: number): { fait: number; reste: number } | null {
  const n = S.level(xp), haut = S.LEVELS[n]; return haut === undefined ? null : { fait: xp - S.LEVELS[n - 1], reste: haut - xp };
}
/** Points de vie d'une troupe au camp, au maximum après chaque bataille, et ceux que lui enlèvent ses blessures. */
export function vie(m: Parameters<typeof S.stats>[0]): { pv: number; perdus: number } {
  const pv = S.stats(m).hp; return { pv, perdus: S.stats({ ...m, wounds: [] }).hp - pv };
}
export interface Carac { nom: 'Attaque' | 'Défense' | 'Dégâts' | 'Initiative' | 'Mouvement'; /** valeur au combat, hors terrain */ v: number; /** type et étoiles */ base: number; arme: number; /** ce que les blessures enlèvent vraiment */ plaie: number }
/** Caractéristiques d'une troupe au camp avec son arme, ou avec une autre pour comparer. Les dégâts viennent tous de l'arme. */
export function caracteristiques(m: Parameters<typeof S.stats>[0], arme: S.WeaponKey = m.weapon): Carac[] {
  const W = S.WEAPONS[arme], d = (v: number) => S.malus(m.type, arme, v), s = S.stats({ ...m, weapon: arme }), sain = S.stats({ ...m, weapon: arme, wounds: [] });
  const jambe = (m.wounds || []).filter(w => w === 'jambe').length, wm = mvtArme(m.type, arme), mvt = Math.max(1, MOVE[m.type] + wm), mvtBlesse = Math.max(1, MOVE[m.type] + wm - jambe);
  const c = (nom: Carac['nom'], v: number, sans: number, bonus: number): Carac => ({ nom, v, base: sans - bonus, arme: bonus, plaie: v - sans });
  return [c('Attaque', s.att, sain.att, 0), c('Défense', s.def, sain.def, d(W.defMod || 0)), c('Dégâts', s.dmg, sain.dmg, sain.dmg), c('Initiative', s.init, sain.init, d(W.init)), c('Mouvement', mvtBlesse, mvt, wm)];
}
export interface GainXp { id: number; xp: number; /** nouveau niveau, s'il vient d'être atteint */ niveau?: number; /** ce qu'il apporte */ bonus?: string }
export interface GainKoku { total: number; /** koku par ennemi tombé (0 après une défaite) */ parEnnemi: number; /** armes de valeur gagnées, s'il y en a */ armes?: Arme[] }

/** La partie telle qu'elle sera une fois ce combat compté. */
function apres(g: Game, c: Combat, res: CombatResult): { g: Game; report: CombatReport } {
  const h = S.clone(g), de = (l: Unit[]) => l.map(u => h.units.find(x => x.id === u.id)!);
  return { g: h, report: S.applyCombat(h, { ...c, att: de(c.att), def: de(c.def) }, res) };
}
/** Expérience gagnée par chacun de tes guerriers encore debout ; rien pour celui qui s'est replié. */
export function gainsXp(g: Game, c: Combat, res: CombatResult): GainXp[] {
  const h = apres(g, c, res).g;
  return c.att.concat(c.def).filter(u => u.owner === 0 && !res.deadIds.includes(u.id) && !res.replies?.includes(u.id)).map(u => {
    const xp = h.units.find(x => x.id === u.id)!.xp, n = S.level(xp);
    return { id: u.id, xp: xp - u.xp, ...(n > S.level(u.xp) ? { niveau: n, bonus: bonusNiveaux(S.level(u.xp), n) } : {}) };
  }).filter(x => x.xp > 0); // rien à montrer pour celui qui a déjà tout gagné dans cette bataille
}
/** Koku d'une bataille de campagne finie (`g.winner` connu). */
export function gainsKoku(camp: C.Campaign, g: Game, reports: CombatReport[]): GainKoku {
  const o = C.outcome(camp, g, reports), armes = armesGagnees(camp, o);
  return { total: o.koku, parEnnemi: g.winner === 0 ? C.primeEnnemi(camp) : 0, ...(armes.length ? { armes } : {}) };
}
/** Armes de valeur que cette bataille apporte au clan (Hervé, 27/12/2026) : la lame de renom d'un château pris, puis l'arme du chef tué et la lame perdue qu'on reprend. Le résultat est appliqué à une copie : ce sont exactement celles que le clan recevra. */
export function armesGagnees(camp: C.Campaign, o: ReturnType<typeof C.outcome>): Arme[] {
  if (!o.won || camp.genre) return [];
  const c = S.clone(camp), avant = new Set(toutes(c).map(a => a.id)); C.accept(c, S.clone(o));
  return toutes(c).filter(a => !avant.has(a.id) && (a.chateau || prisA(a) || repriseA(a))).sort((a, b) => +!!b.chateau - +!!a.chateau);
}
/** Koku si ce combat, le dernier du tour, finit la bataille ; null si elle continue : on ne promet rien, une défaite ne rapporte que sa retraite.
 *  `avant` : combats déjà comptés dans `g` ; `duTour` : combien d'entre eux sont de ce tour. */
export function kokuFinal(camp: C.Campaign, g: Game, c: Combat, res: CombatResult, avant: CombatReport[], duTour: number): GainKoku | null {
  const a = apres(g, c, res); S.closeTurn(a.g, duTour + 1);
  return a.g.winner === null ? null : gainsKoku(camp, a.g, [...avant, a.report]);
}
