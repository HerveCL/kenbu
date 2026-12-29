/* Kenbu – les parties gardées (règles acceptées par Hervé, 27/12/2026) : l'enregistrement est automatique, sans bouton ; trois campagnes, trois conquêtes
 * des « Trois provinces » et une bataille rapide ; pas de retour en arrière. Ici : où chaque campagne est rangée, et les mots qui la décrivent à l'accueil.
 * La première place garde l'ancienne clé : une campagne commencée avant le 27/12/2026 s'y retrouve telle quelle. */
import * as C from '../engine/campaign';
import type { Campaign, Member } from '../engine/campaign';
import type { Game, Unit } from '../engine/board';
import { TYPES } from '../engine/board';
import { ORDINAL } from '../engine/annees';
import { anReel } from '../engine/chronique';
import { SAISONS } from '../engine/temps';

export type Genre = Campaign['genre'];
export const CAMP_KEY = 'kenbu.campagne.v1';
/** « Les trois provinces » ont leurs propres sauvegardes : les deux jeux se mènent côte à côte. */
export const PROV_KEY = 'kenbu.provinces.v1';
/** Parties gardées par jeu (Hervé, 27/12/2026). */
export const PLACES = 3;
/** Place de l'essai d'une année (F9, 29/12/2026) : hors des trois places, donc jamais à l'accueil, et aucune partie n'est touchée. */
export const ESSAI = PLACES, ESSAI_KEY = 'kenbu.campagne.essai.v1';
export const cle = (g: Genre, place = 0) => !g && place === ESSAI ? ESSAI_KEY : (g ? PROV_KEY : CAMP_KEY) + (place ? '.' + (place + 1) : '');

const lire = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
/** La campagne d'une place ; null si la place est vide, ou illisible (elle n'est alors jamais effacée d'ici). */
export function lireCampagne(genre?: Genre, place = 0): Campaign | null {
  try { const c = JSON.parse(lire(cle(genre, place)) || 'null') as Campaign | null; return c && c.version === 1 && c.genre === genre && c.status === 'en_cours' ? C.repair(c) : null; } catch { return null; }
}
export function garderCampagne(c: Campaign, place: number) { c.date = Date.now(); try { localStorage.setItem(cle(c.genre, place), JSON.stringify(c)); } catch { /* stockage indisponible */ } }
export function effacerCampagne(genre: Genre, place: number) { try { localStorage.removeItem(cle(genre, place)); } catch { /* idem */ } }

export interface Partie { place: number; c: Campaign }
/** Les parties d'un jeu, la dernière jouée d'abord ; celles d'avant le 27/12/2026, sans date, à la fin. */
export function parties(genre?: Genre): Partie[] {
  return Array.from({ length: PLACES }, (_, place) => ({ place, c: lireCampagne(genre, place) })).filter((p): p is Partie => !!p.c).sort((a, b) => (b.c.date || 0) - (a.c.date || 0));
}
/** Où ranger une nouvelle partie : une place vide, sinon une place illisible, jamais une partie en cours (null : il n'y a plus de place). */
export function placeLibre(genre?: Genre): number | null {
  const l = Array.from({ length: PLACES }, (_, i) => i), i = l.find(k => lire(cle(genre, k)) === null) ?? l.find(k => !lireCampagne(genre, k));
  return i ?? null;
}

// ---------- mots (rassemblés pour les traductions à venir) ----------
const NOMBRE = ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const nb = (n: number) => NOMBRE[n] || String(n), maj = (s: string) => s[0].toUpperCase() + s.slice(1);
export const min = (s: string) => s[0].toLowerCase() + s.slice(1);
const hommes = (n: number) => `${nb(n)} homme${n > 1 ? 's' : ''}`;
/** Ce qu'une ligne de la liste montre : où on en est, qui mène, et son portrait. */
export interface Resume { titre: string; detail: string; chef: { type: Member['type']; portrait?: number; name?: string } | null }

export function resumeCampagne(c: Campaign): Resume {
  const chef = c.clan.find(m => m.cid === c.lord) || null, autres = c.clan.length - 1;
  const mene = !chef ? 'Ton taishō est mort, un homme est à nommer.' : autres > 0 ? `${chef.name} mène ${hommes(autres)}.` : `${chef.name} est seul.`;
  const fin = c.mode === 'honneur' ? ' Mode Honneur.' : '', visage = chef || c.clan[0] || null;
  if (c.genre) {
    const p = C.prises(c).map(n => n.province), n = p.length;
    return { titre: n ? `${n > 1 ? maj(nb(n)) + ' provinces prises' : 'Une province prise'} sur trois` : 'Aucune province prise', detail: `${n ? `${p.join(' et ')} ${n > 1 ? 'sont' : 'est'} à toi. ` : ''}${mene}${fin}`, chef: visage };
  }
  const steps = C.stepsOf(c), etape = Math.min(c.step, steps - 1), annee = c.annee || 1;
  const an = annee > 1 ? `${maj(ORDINAL[annee - 1])} année. ` : '';
  if (c.hiver) return { titre: `Hiver ${anReel(c)}, à ${C.START_PROVINCE}`, detail: an + mene + fin, chef: visage };
  const lieu = c.nodes.find(n => n.id === c.path.at(-1))?.province || C.START_PROVINCE;
  return { titre: `${SAISONS.find(s => s.key === C.saisonEtape(c, etape))!.nom} ${anReel(c)}, étape ${etape + 1} sur ${steps}`, detail: `${an}En ${lieu}. ${mene}${fin}`, chef: visage };
}
export function resumeBataille(g: Game): Resume {
  const n = (o: number) => g.units.filter(u => u.owner === o).length, chef = g.units.filter(u => u.owner === 0).reduce<Unit | null>((a, u) => (a && TYPES[a.type].cost >= TYPES[u.type].cost ? a : u), null);
  return { titre: `Tour ${Math.floor(g.turnCount / 2) + 1}, ${hommes(n(0))} contre ${nb(n(1))}`, detail: `Contre le clan ${g.clan || 'Mitsuboshi'}.`, chef };
}
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « aujourd'hui, 14 h 05 », « hier, 21 h 40 », « 24 décembre » ; rien pour une partie d'avant le 27/12/2026. */
export function quand(date: number | undefined, maintenant = Date.now()): string {
  if (!date) return '';
  const d = new Date(date), m = new Date(maintenant), jour = (x: Date, dec = 0) => new Date(x.getFullYear(), x.getMonth(), x.getDate() + dec).getTime();
  const heure = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
  if (jour(d) === jour(m)) return `aujourd'hui, ${heure}`;
  if (jour(d) === jour(m, -1)) return `hier, ${heure}`;
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}${d.getFullYear() === m.getFullYear() ? '' : ' ' + d.getFullYear()}`;
}
