/* Kenbu – batailles à objectif (campagne) : textes et rouleau de papier posé sur le plateau (maquette A choisie par Hervé le 21/12/2026).
 * Les règles sont dans src/engine (Objective, closeTurn) ; l'étendard et les cases marquées, dans board3d.ts. */
import { aTenir, escortLeft, holds, type Game, type ObjectiveKind } from '../engine/board';
import { HOLD, OBJECTIVE_KOKU } from '../engine/campaign';
import imgRouleau from '../assets/campagne/cartouche.webp';

export const GOAL: Record<ObjectiveKind, { name: string; kanji: string; /** rouleau */ short: string; /** fenêtre d'arrivée et aide */ long: string }> = {
  col: { name: 'Tenir le col', kanji: '峠', short: 'Garde les deux cases du col',
    long: `Garde un pion sur chacune des deux montagnes du milieu, même après le tour de l'ennemi, pendant ${HOLD.col} tours, pas forcément de suite. Tu peux finir ton tour sans bouger. S'il ne te reste qu'un guerrier, une montagne suffit, si l'ennemi n'est pas sur l'autre.` },
  escorte: { name: 'Escorte', kanji: '道', short: 'Mène ton seigneur au bord opposé',
    long: 'L\'ennemi barre la route au milieu du plateau. Mène ton seigneur sur une case du bord opposé.' },
};
export const GOAL_ALT = 'Vaincre toute l\'armée ennemie gagne aussi la bataille.';
export const GOAL_BONUS = `+${OBJECTIVE_KOKU} koku si l'objectif est rempli`;

const n = (k: number, w: string) => `${k} ${w}${k > 1 ? 's' : ''}`;
/** Où en est l'objectif, en une phrase courte. */
export function goalState(g: Game): string {
  const o = g.objective!;
  if (o.kind === 'col') return holds(o, g.units) ? 'Le col est à toi' : g.phase === 'placement' ? GOAL.col.short : aTenir(o, g.units) === 1 ? 'Une seule case suffit' : '';
  const lord = g.units.find(u => u.owner === 0 && u.cid === o.lord), left = escortLeft(o, g.units);
  if (g.phase === 'placement' && !lord) return 'Place ton seigneur à l\'avant';
  return left === null || !lord ? 'Ton seigneur est tombé : bats l\'ennemi' : left === 0 ? `${lord.name} est arrivé au bord` : `Encore ${n(left, 'case')} pour ${lord.name}`;
}
/** Rouleau de l'objectif, réduit d'un tiers (Hervé, 23/12/2026) : titre, tours tenus (ronds), où on en est ; la consigne entière au survol. */
export function goalScroll(g: Game, esc: (s: string) => string): string {
  const o = g.objective!, t = GOAL[o.kind];
  const dots = o.need ? `<div class="odots" role="img" aria-label="${o.done} sur ${o.need} tours tenus">${Array.from({ length: o.need }, (_, i) => `<i class="${i < o.done ? 'd' : ''}"></i>`).join('')}</div>` : '';
  return `<span class="opap"></span><img src="${imgRouleau}" alt=""><div class="otx"><div class="ot">${t.name} <span>${t.kanji}</span></div>${dots}<div class="oe">${esc(goalState(g))}</div></div><span class="btip" role="tooltip"><b>${t.name}</b>${t.long}</span>`;
}
