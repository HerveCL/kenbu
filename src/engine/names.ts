/* Noms et portraits des pions (demande d'Hervé, déc. 2026) : chaque pion est un personnage (visage, nom, histoire : personnages.ts),
 * dont le joueur peut changer le nom (3 à 6 lettres). Aucun affichage ici : seulement le tirage et les contrôles. */
import type { Player, UnitType } from './board';
import { cleVisage, personnage, portraitValide, PROMU, reserve, secours } from './personnages';

/** Prénoms du XVIe siècle, de 3 à 6 lettres, sans accent : de secours, quand le nom d'un personnage est déjà pris par un pion que le joueur a renommé.
 * Noms de rang (Jiro), noms en -bei, -suke, -zo, titres de cour devenus noms (Sakon) ; jamais de prénom moderne (Hervé, 26/12/2026). */
export const NAMES = [
  'Taro', 'Jiro', 'Saburo', 'Shiro', 'Goro', 'Rokuro', 'Kuro', 'Juro', 'Yoichi', 'Genta', 'Genji', 'Heita', 'Senta',
  'Isuke', 'Kisuke', 'Kasuke', 'Yasuke', 'Tosuke', 'Jinbei', 'Zenbei', 'Kanbei', 'Seibei', 'Tobei', 'Kihei', 'Rihei',
  'Yahei', 'Gohei', 'Jihei', 'Kahei', 'Sahei', 'Mohei', 'Juzo', 'Genzo', 'Heizo', 'Shozo', 'Kyuzo', 'Shinza', 'Mataza',
  'Gonza', 'Sakon', 'Ukon', 'Ukyo', 'Sakyo', 'Hyogo', 'Geki', 'Tanomo', 'Shuri', 'Kamon', 'Shuzen', 'Genba', 'Danjo',
  'Gyobu', 'Oribe', 'Jibu', 'Mondo',
];

export const NAME_MIN = 3, NAME_MAX = 6;

/** Nom saisi par le joueur : lettres seulement (accents permis), 3 à 6, première lettre en majuscule. null si refusé. */
export function cleanName(s: string): string | null {
  const t = (s || '').trim();
  if (!/^\p{L}+$/u.test(t)) return null;
  const n = [...t].length;
  if (n < NAME_MIN || n > NAME_MAX) return null;
  return t.charAt(0).toLocaleUpperCase('fr') + t.slice(1).toLocaleLowerCase('fr');
}

const same = (a: string, b: string) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr');

/** Tire un nom qui n'est pas déjà pris (les deux clans confondus). */
export function pickName(taken: string[], rand: () => number): string {
  const free = NAMES.filter(n => !taken.some(t => same(t, n)));
  const pool = free.length ? free : NAMES;
  return pool[Math.floor(rand() * pool.length)];
}

/** Tire un visage de ce rang que personne ne porte (`pris`), de préférence jamais vu non plus parmi les morts du clan (`evites`). */
export function pickPortrait(owner: Player, type: UnitType, pris: Set<string>, rand: () => number, evites: Set<string> = new Set(), clan?: string): number {
  const all = reserve(owner, type, clan), libres = all.filter(i => !pris.has(cleVisage(owner, type, i)));
  const neufs = libres.filter(i => !evites.has(cleVisage(owner, type, i)));
  // plus aucun seigneur nouveau pour l'ennemi : un kiba-musha promu mène l'armée, plutôt qu'un mort qui revient (Hervé, 24/12/2026)
  if (owner === 1 && type === 'roi' && !neufs.length && evites.size) {
    const promus = reserve(owner, 'cavalier').filter(i => { const k = cleVisage(owner, 'cavalier', i); return !pris.has(k) && !evites.has(k); });
    if (promus.length) return PROMU + promus[Math.floor(rand() * promus.length)];
  }
  // les six éclaireurs (ou gardes du corps) sont pris ou morts : un visage de fantassin (ou de cavalier) prend la relève
  const releve = neufs.length ? [] : secours(type).filter(i => { const k = cleVisage(owner, type, i); return !pris.has(k) && !evites.has(k); });
  const pool = neufs.length ? neufs : releve.length ? releve : libres.length ? libres : all;
  return pool[Math.floor(rand() * pool.length)];
}

export interface Identity { owner?: Player; type: UnitType; name?: string; portrait?: number }
/** Clé du visage d'un pion, ou null s'il n'en a pas encore. */
export const visageDe = (u: Identity): string | null => (portraitValide(u.owner ?? 0, u.type, u.portrait) ? cleVisage(u.owner ?? 0, u.type, u.portrait) : null);
export const visages = (l: Identity[]): Set<string> => new Set(l.map(visageDe).filter((k): k is string => !!k));

/** Nom d'un personnage, ou un autre s'il est déjà pris. */
export function nomLibre(owner: Player, type: UnitType, portrait: number, taken: string[], rand: () => number): string {
  const n = personnage(owner, type, portrait).nom;
  return taken.some(t => same(t, n)) ? pickName(taken, rand) : n;
}

/** Donne un visage et un nom à ceux qui n'en ont pas, sans doublon : aucun homme deux fois dans la partie, les deux clans confondus. `clan` : clan ennemi de la campagne, pour tirer ses propres seigneurs. */
export function fillIdentities<T extends Identity>(list: T[], rand: () => number, evites?: Set<string>, clan?: string): T[] {
  list.forEach(u => {
    if (!portraitValide(u.owner ?? 0, u.type, u.portrait)) u.portrait = pickPortrait(u.owner ?? 0, u.type, visages(list.filter(o => o !== u)), rand, evites, clan);
    if (!u.name) u.name = nomLibre(u.owner ?? 0, u.type, u.portrait!, list.filter(o => o !== u && o.name).map(o => o.name!), rand);
  });
  return list;
}

/** Le joueur choisit un autre visage (page « La galerie ») : le nom du personnage suit, sauf si le joueur l'avait changé. */
export function changerVisage(u: Identity, portrait: number, autres: Identity[], rand: () => number) {
  const own = u.owner ?? 0;
  if (!portraitValide(u.owner ?? 0, u.type, portrait) || visages(autres).has(cleVisage(own, u.type, portrait))) throw new Error('Ce guerrier est déjà dans ton clan');
  const sien = !u.name || portraitValide(u.owner ?? 0, u.type, u.portrait) && same(personnage(own, u.type, u.portrait).nom, u.name);
  u.portrait = portrait;
  if (sien) u.name = nomLibre(own, u.type, portrait, autres.flatMap(o => (o.name ? [o.name] : [])), rand);
}
/** Nom tapé par le joueur ; vide : le personnage reprend le sien. Renvoie la raison du refus, ou une chaîne vide. */
export function renommer(u: Identity, raw: string, autres: Identity[]): string {
  const vide = !raw.trim() && portraitValide(u.owner ?? 0, u.type, u.portrait), n = vide ? personnage(u.owner ?? 0, u.type, u.portrait!).nom : cleanName(raw);
  if (!n) return `« ${raw.trim()} » : un nom doit avoir de ${NAME_MIN} à ${NAME_MAX} lettres, sans chiffre ni espace.`;
  if (autres.some(o => o.name && same(o.name, n))) return `${n} est déjà pris dans ton clan.`;
  u.name = n; return '';
}
