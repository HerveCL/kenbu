/* Coin du plateau : n° du tour ; le compteur de nulle n'apparaît qu'à 10 tours sans combat de la fin (choix d'Hervé, remplace la carte « À toi de jouer »). */
import { DRAW_TURNS } from '../engine/board';

export const DRAW_WARN = 10;
export function turnTagText(turn: number, calm: number, drawAt = DRAW_TURNS): string {
  const left = drawAt - calm;
  return `Tour ${turn}` + (left <= DRAW_WARN ? ` · nulle dans ${left} tour${left > 1 ? 's' : ''} sans combat` : '');
}
