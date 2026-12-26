/* Textes des terrains (validés par Hervé le 13/12/2026) : une ligne « Plateau » (déplacement sur l'échiquier) et une ligne
   « Combat » (effets dans l'arène), toujours dans le même ordre. Chiffres lus dans les règles : ils suivent tout changement. */
import { TERRAINS, type TerrainKey } from '../engine/board';
import { bowRange, type ArenaState } from '../engine/arena';

const pts = (n: number) => `${n} point${n > 1 ? 's' : ''}`;
const COMBAT: Record<TerrainKey, string[]> = {
  plaine: [],
  bambou: ['Wakizashi : DÉG +1', 'Nodachi : DÉG −1'],
  colline: ['Défenseurs : DÉF +1'],
  riziere: ['MVT −1', 'Kiba-musha : MVT −2', 'Kiba-musha : INI −2', 'Pas de charge'],
};

/** Un effet par ligne (Hervé, 24/12/2026) : jamais deux effets à la suite dans une phrase. */
export function terrainPlateau(t: TerrainKey): string[] {
  const T = TERRAINS[t];
  return [`À traverser : ${pts(T.cost)}`, ...(T.costCav && T.costCav !== T.cost ? [`Kiba-musha : ${pts(T.costCav)}`] : [])];
}
/** Effets en combat ; le nombre d'obstacles n'est plus écrit (« pas nécessaire », Hervé le 15/12/2026). */
export function terrainCombat(t: TerrainKey): string[] {
  return [...COMBAT[t], `Yumi : portée ${bowRange({ terrain: t } as ArenaState)}`];
}
