/* Kenbu – gains d'un combat, avant de les appliquer (Hervé, 23/12/2026 : les montrer sur le champ de bataille). Aucun affichage, rien n'est modifié. */
import * as S from './board';
import type { Combat, CombatReport, CombatResult, Game, Unit } from './board';
import * as C from './campaign';

/** Ce que rapporte chaque niveau (rien au niveau 1). */
export const LEVEL_GAIN = ['', '', '+2 PV', '+1 ATT', '+1 DÉF'];
/** Bonus gagnés en passant d'un niveau à un autre (parfois deux d'un coup), vide si le niveau n'a pas changé. */
export const bonusNiveaux = (avant: number, apres: number) => LEVEL_GAIN.slice(avant + 1, apres + 1).join(', ');
/** Avancée vers le niveau suivant, un segment par point : déjà là, gagnés à la dernière bataille, à gagner. Null au dernier niveau. */
export function jauge(xp: number, gain = 0): { avant: number; neufs: number; reste: number } | null {
  const n = S.level(xp), bas = S.LEVELS[n - 1], haut = S.LEVELS[n]; if (haut === undefined) return null;
  const neufs = Math.min(gain, xp - bas); return { avant: xp - bas - neufs, neufs, reste: haut - xp };
}
/** Points de vie d'une troupe au camp, au maximum après chaque bataille : total, dont ceux du niveau qui vient d'être gagné, et ceux qu'enlèvent ses blessures. */
export function vie(m: Parameters<typeof S.stats>[0] & { xp: number }, gain = 0): { pv: number; neufs: number; perdus: number } {
  const max = (xp: number, wounds?: S.WoundKey[]) => S.stats({ ...m, xp, wounds }).hp, pv = max(m.xp, m.wounds);
  return { pv, neufs: Math.min(pv, max(m.xp) - max(m.xp - gain)), perdus: max(m.xp) - pv };
}
export interface GainXp { id: number; xp: number; /** nouveau niveau, s'il vient d'être atteint */ niveau?: number; /** ce qu'il apporte */ bonus?: string }
export interface GainKoku { total: number; /** koku par ennemi tombé (0 après une défaite) */ parEnnemi: number }

/** La partie telle qu'elle sera une fois ce combat compté. */
function apres(g: Game, c: Combat, res: CombatResult): { g: Game; report: CombatReport } {
  const h = S.clone(g), de = (l: Unit[]) => l.map(u => h.units.find(x => x.id === u.id)!);
  return { g: h, report: S.applyCombat(h, { ...c, att: de(c.att), def: de(c.def) }, res) };
}
/** Expérience gagnée par chacun de tes guerriers encore debout. */
export function gainsXp(g: Game, c: Combat, res: CombatResult): GainXp[] {
  const h = apres(g, c, res).g;
  return c.att.concat(c.def).filter(u => u.owner === 0 && !res.deadIds.includes(u.id)).map(u => {
    const xp = h.units.find(x => x.id === u.id)!.xp, n = S.level(xp);
    return { id: u.id, xp: xp - u.xp, ...(n > S.level(u.xp) ? { niveau: n, bonus: bonusNiveaux(S.level(u.xp), n) } : {}) };
  });
}
/** Koku d'une bataille de campagne finie (`g.winner` connu). */
export function gainsKoku(camp: C.Campaign, g: Game, reports: CombatReport[]): GainKoku {
  return { total: C.outcome(camp, g, reports).koku, parEnnemi: g.winner === 0 ? C.primeEnnemi(camp) : 0 };
}
/** Koku si ce combat, le dernier du tour, finit la bataille ; null si elle continue : on ne promet rien, une défaite ne rapporte que sa retraite.
 *  `avant` : combats déjà comptés dans `g` ; `duTour` : combien d'entre eux sont de ce tour. */
export function kokuFinal(camp: C.Campaign, g: Game, c: Combat, res: CombatResult, avant: CombatReport[], duTour: number): GainKoku | null {
  const a = apres(g, c, res); S.closeTurn(a.g, duTour + 1);
  return a.g.winner === null ? null : gainsKoku(camp, a.g, [...avant, a.report]);
}
