/* Ce qu'une arme a de particulier pour un guerrier (Hervé, 24/12/2026) : arme du clan pour son taishō, arme familière d'une troupe. Tout est lu dans les règles. */
import { armeDuClan, FAMILIERE, maitre, WEAPONS, type Player, type UnitType, type WeaponKey } from '../engine/board';
import { ARME_CLAN } from '../engine/clans';

type Porteur = { type: UnitType; weapon: WeaponKey; owner?: Player; clan?: string };
/** Mots à la suite du nom de l'arme, ou rien. */
export const motArme = (u: Porteur) => (maitre(u) ? 'arme du clan' : FAMILIERE[u.type] === u.weapon ? 'arme familière' : '');
const SANS: Partial<Record<UnitType, string>> = { cavalier: 'MVT et INI jamais réduits', soldat: 'DÉF jamais réduite' };
/** Infobulle d'une arme : son nom, et ce que ce guerrier y gagne. */
export const titreArme = (u: Porteur) => WEAPONS[u.weapon].name + (maitre(u) ? ' : arme du clan, DÉG +1 pour un taishō' : FAMILIERE[u.type] === u.weapon ? ' : arme familière, ' + SANS[u.type] : '');
export const LE: Record<WeaponKey, string> = { wakizashi: 'le wakizashi', katana: 'le katana', nodachi: 'le nodachi', kanabo: 'le kanabō', yumi: 'le yumi' };
/** « le nodachi » : l'arme d'un clan ennemi. */
export const armeDe = (clan?: string) => LE[ARME_CLAN[clan || 'Mitsuboshi'] || armeDuClan({ owner: 1 })];
export const phraseClan = (clan?: string) => `Son taishō manie ${armeDe(clan)} : DÉG +1.`;
