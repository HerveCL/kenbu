/** Essai des figurines de l'atelier (F9 ; demande d'Hervé, 27/12/2026) : deux hommes face à face, chacun avec l'aspect de son choix,
 *  dans l'arène ou sur le plateau. Tout se joue pour de vrai ; combat fini, les deux hommes sont reposés. */
import type { Player, UnitType, WeaponKey } from '../engine/board';
import type { Aspect } from './aspectFig';

export interface Homme { type: UnitType; aspect: Aspect }
export type Duo = [Homme, Homme];
/** Noms courts : les cinq tiennent sur une ligne du panneau. */
export const TROUPES: [UnitType, string][] = [['roi', 'Taishō'], ['cavalier', 'Kiba'], ['hatamoto', 'Hatamoto'], ['monomi', 'Monomi'], ['soldat', 'Ashigaru']];
export const ARME_ESSAI: Record<UnitType, WeaponKey> = { roi: 'katana', cavalier: 'katana', hatamoto: 'nodachi', monomi: 'wakizashi', soldat: 'katana' };
/** Au départ : le même homme des deux côtés, la figurine de Meshy à gauche, celle du jeu à droite. */
export const duoDepart = (): Duo => [{ type: 'roi', aspect: 'meshy' }, { type: 'roi', aspect: 'actuel' }];
/** Échange les deux aspects, pour les comparer à la même place. */
export function echanger(d: Duo) { [d[0].aspect, d[1].aspect] = [d[1].aspect, d[0].aspect]; }
export const CAMPS: { camp: Player; titre: string }[] = [{ camp: 0, titre: 'À gauche' }, { camp: 1, titre: 'À droite' }];
