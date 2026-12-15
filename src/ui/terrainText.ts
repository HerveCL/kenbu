/* Textes des terrains (validés par Hervé le 13/12/2026) : une ligne « Plateau » (déplacement sur l'échiquier) et une ligne
   « Combat » (effets dans l'arène), toujours dans le même ordre. Chiffres lus dans les règles : ils suivent tout changement. */
import { TERRAINS, type TerrainKey } from '../engine/board';
import { bowRange, type ArenaState } from '../engine/arena';

const pts = (n: number) => `${n} point${n > 1 ? 's' : ''}`;
const COMBAT: Record<TerrainKey, string> = {
  plaine: 'aucun bonus.',
  bambou: 'sabre court +1 Dégât, nodachi −1 Dégât.',
  colline: 'défenseurs +1 Défense.',
  riziere: 'Mouvement −1 (kiba-musha −2), kiba-musha Initiative −2.',
};

export function terrainPlateau(t: TerrainKey): string {
  const T = TERRAINS[t];
  return `traversée ${pts(T.cost)}` + (T.costCav && T.costCav !== T.cost ? ` (kiba-musha ${T.costCav})` : '') + '.';
}
/** Effets en combat ; le nombre d'obstacles n'est plus écrit (« pas nécessaire », Hervé le 15/12/2026). */
export function terrainCombat(t: TerrainKey): string {
  return `${COMBAT[t]} Arc : portée ${bowRange({ terrain: t } as ArenaState)}.`;
}
