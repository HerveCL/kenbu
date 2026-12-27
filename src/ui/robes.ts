/** Robe des chevaux (Hervé, 27/12/2026) : seulement les deux qu'il a faites dans Meshy, brun et pommelé, jamais teintes à la couleur du clan ;
 *  seul le harnais prend cette couleur. Un clan monte l'une, l'autre ou les deux. Affichage seulement, aucune règle ici. */
import type { Player, UnitType } from '../engine/board';
import { CLAN_NAME } from './blason';

export type Robe = 'brun' | 'pommele';
const DEUX: Robe[] = ['brun', 'pommele'];
/** Yukishiro n'a que des bruns : un pommelé se perdrait dans sa neige. */
export const ROBES: Record<string, Robe[]> = {
  Hishi: DEUX, Mitsuboshi: DEUX, Hayate: DEUX, Akagiri: DEUX, Mizuchi: DEUX,
  Kurogane: ['brun'], Yukishiro: ['brun'], Homura: ['brun'], Kagaribi: ['brun'], Karasuba: ['brun'],
  Shiranami: ['pommele'], Aonami: ['pommele'], Tsukikage: ['pommele'], Usugumo: ['pommele'],
};
/** Cheval de ce guerrier : il suit son visage, donc un même homme garde le même d'une bataille à l'autre. Rien pour une troupe à pied. */
export function robeDe(u: { id: number; type: UnitType; owner: Player; portrait?: number }): Robe | undefined {
  if (u.type !== 'cavalier') return undefined;
  const l = ROBES[CLAN_NAME[u.owner].replace('Clan ', '')] || DEUX; return l[(u.portrait ?? u.id) % l.length];
}
