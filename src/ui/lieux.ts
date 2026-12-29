/** Lieu où se livre la bataille, autour du plateau (choix d'Hervé, 23/12/2026) : temple, hameau ou torrent. Décor seulement, aucune règle.
 *  Un lieu fixe par bataille, comme la saison et l'heure. Dessin : `abords.ts`. ?lieu=temple|hameau|torrent|aucun en impose un. */
import { rng } from '../engine/board';

export type Lieu = 'temple' | 'hameau' | 'torrent' | 'fort' | 'barriere';
export type Fond = Lieu | 'aucun';
/** Décors autour du plateau. Un nouveau lieu (Fuji, mer, château…) s'ajoute ici : l'atelier des décors (F9) le propose alors tout seul. */
export const FONDS: { id: Fond; nom: string }[] = [{ id: 'temple', nom: 'Temple' }, { id: 'hameau', nom: 'Hameau' }, { id: 'torrent', nom: 'Torrent' }, { id: 'fort', nom: 'Fort' }, { id: 'barriere', nom: 'Barrière' }, { id: 'aucun', nom: 'Aucun' }];
/** Lieux tirés au hasard. Le fort et la barrière n'en sont pas : chacun est réservé à la dernière bataille de son année (Hervé, 26 et 29/12/2026). */
export const LIEUX_BATAILLE = FONDS.map(f => f.id).filter((f): f is Lieu => f !== 'aucun' && f !== 'fort' && f !== 'barriere');
export function lireLieu(search: string): Fond | null {
  const v = new URLSearchParams(search).get('lieu') as Fond | null;
  return v && FONDS.some(f => f.id === v) ? v : null;
}
const impose = typeof location === 'undefined' ? null : lireLieu(location.search);
let fond: Fond = impose || 'temple';
export const fondOn = () => fond;
export function setFond(f: Fond) { fond = f; }
/** Lieu d'une bataille qui commence ou se reprend (?lieu= garde la main). */
export function poserLieu(l: Lieu) { setFond(impose || l); }
export const lieuOn = (): Lieu | null => (fond === 'aucun' ? null : fond);
/** Partie simple : lieu tiré de la partie, le même du début à la fin et quand on la reprend. */
export function lieuPartie(seed: number): Lieu { return LIEUX_BATAILLE[Math.floor(rng(seed * 4621 + 11)() * LIEUX_BATAILLE.length)]; }
/** Campagne : les lieux se succèdent, jamais deux fois le même de suite. */
export function lieuProvince(seed: number, etape: number): Lieu { const n = LIEUX_BATAILLE.length, d = LIEUX_BATAILLE.indexOf(lieuPartie(seed)), pas = seed % 2 ? 1 : n - 1; return LIEUX_BATAILLE[(d + etape * pas) % n]; }
