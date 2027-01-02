/* Kenbu – batailles à objectif (campagne) : textes et rouleau de papier posé sur le plateau (maquette A choisie par Hervé le 21/12/2026).
 * Les règles sont dans src/engine (Objective, closeTurn) ; l'étendard et les cases marquées, dans board3d.ts. */
import { aTenir, dist, escortLeft, holds, type Game, type ObjectiveKind } from '../engine/board';
import { HOLD, OBJECTIVE_KOKU } from '../engine/campaign';
import imgRouleau from '../assets/campagne/cartouche.webp';

export const GOAL: Record<ObjectiveKind, { name: string; kanji: string; /** rouleau ouvert en grand, pendant le placement */ grand: string; /** au survol du rouleau */ long: string }> = {
  col: { name: 'Tenir le col', kanji: '峠', grand: `Garde un guerrier sur chaque montagne du col <b>pendant ${HOLD.col} tours</b>`,
    long: `Garde un pion sur chacune des deux montagnes du milieu, même après le tour de l'ennemi, pendant ${HOLD.col} tours, pas forcément de suite. Tu peux finir ton tour sans bouger. S'il ne te reste qu'un guerrier, une montagne suffit, si l'ennemi n'est pas sur l'autre.` },
  messager: { name: 'Le messager', kanji: '使', grand: 'Abats le messager <b>avant qu\'il sorte</b> par ton bord',
    long: 'Le cavalier à l\'étendard blanc porte une lettre à l\'armée suivante. Abats-le avant qu\'il quitte le champ par ton bord. S\'il passe, la bataille continue et la prochaine armée ennemie a une levée de plus.' },
  riz: { name: 'Le riz du village', kanji: '米', grand: `Sauve <b>deux réserves sur trois</b> pendant ${HOLD.riz} tours`,
    long: `Un ennemi qui finit son tour sur une réserve y met le feu. Garde deux réserves sur trois pendant ${HOLD.riz} tours.` },
  escorte: { name: 'Escorte', kanji: '道', grand: 'Mène ton taishō <b>jusqu\'au bord opposé</b>. Place-le à l\'avant.',
    long: 'L\'ennemi barre la route au milieu du plateau. Mène ton taishō sur une case du bord opposé.' },
};
export const GOAL_ALT = 'Vaincre toute l\'armée ennemie gagne aussi la bataille.';
export const GOAL_BONUS = `+${OBJECTIVE_KOKU} koku si l'objectif est rempli`;

const n = (k: number, w: string) => `${k} ${w}${k > 1 ? 's' : ''}`;
/** Où en est l'objectif, en une phrase courte. */
export function goalState(g: Game): string {
  const o = g.objective!;
  if (o.kind === 'col') return holds(o, g.units) ? 'Le col est à toi' : aTenir(o, g.units) === 1 ? 'Une seule case suffit' : '';
  if (o.kind === 'riz') return o.manque ? 'Le riz a brûlé : bats l\'ennemi' : o.brule?.length ? 'Plus une seule à perdre' : 'Les trois sont intactes';
  if (o.kind === 'messager') { const m = g.units.find(u => u.id === o.cible); return o.manque || !m ? 'Il est passé : bats l\'ennemi' : `À ${n(Math.min(...o.cells.map(k => { const [q, r] = k.split(',').map(Number); return dist({ q, r }, m); })), 'case')} de ton bord`; }
  const lord = g.units.find(u => u.owner === 0 && u.cid === o.lord), left = escortLeft(o, g.units);
  return left === null || !lord ? 'Ton taishō est tombé\u00a0: bats l\'ennemi' : left === 0 ? `${lord.name} est arrivé au bord` : `Encore ${n(left, 'case')}`;
}
/** Rouleau de l'objectif, réduit d'un tiers (Hervé, 23/12/2026) : titre, tours tenus (ronds), où on en est ; la consigne entière au survol.
 *  Ouvert en grand tant qu'il reste un homme à placer, où il remplace l'explication de la fenêtre d'arrivée (choix A d'Hervé, 26/12/2026). */
export function goalScroll(g: Game, esc: (s: string) => string, grand = false): string {
  const o = g.objective!, t = GOAL[o.kind];
  const dots = o.need ? `<div class="odots" role="img" aria-label="${o.done} sur ${o.need} tours tenus">${Array.from({ length: o.need }, (_, i) => `<i class="${i < o.done ? 'd' : ''}"></i>`).join('')}</div>` : '';
  return `<span class="opap"></span><img src="${imgRouleau}" alt=""><div class="otx"><div class="ot">${t.name} <span>${t.kanji}</span></div>${grand ? '' : dots}<div class="oe">${grand ? t.grand : esc(goalState(g))}</div></div><span class="btip" role="tooltip"><b>${t.name}</b>${t.long} ${GOAL_ALT} ${GOAL_BONUS}.</span>`;
}
