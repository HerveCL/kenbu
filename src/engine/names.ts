/* Noms et portraits des pions (demande d'Hervé, déc. 2026) : chaque pion choisi reçoit un nom japonais de 3 à 6 lettres
 * et un portrait propre à son clan et à son rang. Aucun affichage ici : seulement les listes, le tirage et les contrôles. */
import type { Player, UnitType } from './board';

/** Prénoms japonais de 3 à 6 lettres, sans accent (lisibles partout, comptés simplement). */
export const NAMES = [
  'Ren', 'Kai', 'Ryo', 'Jin', 'Sho', 'Ken', 'Rei', 'Gen', 'Tadao', 'Hiro', 'Taro', 'Isao', 'Kenji', 'Daiki', 'Haru',
  'Yuto', 'Sota', 'Riku', 'Akio', 'Goro', 'Ichiro', 'Jiro', 'Saburo', 'Shiro', 'Kazuo', 'Masao', 'Noboru', 'Osamu',
  'Rokuro', 'Satoru', 'Takeo', 'Toshio', 'Yasuo', 'Yoshi', 'Kenta', 'Daigo', 'Hideo', 'Kaoru', 'Makoto', 'Minoru',
  'Nobu', 'Raiden', 'Ryota', 'Seiji', 'Shinji', 'Tetsu', 'Torao', 'Yuki', 'Kota', 'Genji', 'Hayato', 'Ikki', 'Juzo',
  'Kanbei', 'Kohei', 'Mamoru', 'Naoki', 'Masa', 'Sakon', 'Senta', 'Shin', 'Tokuma', 'Ukyo', 'Yahei', 'Zenbei',
];

/** Taille de la réserve de portraits par clan : autant que le plus grand nombre de pions d'un rang dans un clan de 6 points
 *  (6 soldats, 3 cavaliers, 2 rois), pour qu'aucun portrait ne revienne deux fois dans un même clan. */
export const PORTRAITS: Record<UnitType, number> = { soldat: 6, cavalier: 3, roi: 2 };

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

/** Tire un portrait libre pour ce rang (numéros 0 à PORTRAITS[type]-1) parmi ceux que le clan n'utilise pas encore. */
export function pickPortrait(type: UnitType, taken: number[], rand: () => number): number {
  const all = Array.from({ length: PORTRAITS[type] }, (_, i) => i);
  const free = all.filter(i => !taken.includes(i));
  const pool = free.length ? free : all;
  return pool[Math.floor(rand() * pool.length)];
}

export interface Identity { owner?: Player; type: UnitType; name?: string; portrait?: number }

/** Donne un nom et un portrait à ceux qui n'en ont pas, sans doublon : nom unique dans la partie, portrait unique par clan et rang. */
export function fillIdentities<T extends Identity>(list: T[], rand: () => number): T[] {
  list.forEach(u => {
    if (!u.name) u.name = pickName(list.filter(o => o !== u && o.name).map(o => o.name!), rand);
    if (u.portrait === undefined || u.portrait < 0 || u.portrait >= PORTRAITS[u.type]) {
      const taken = list.filter(o => o !== u && o.owner === u.owner && o.type === u.type && o.portrait !== undefined).map(o => o.portrait!);
      u.portrait = pickPortrait(u.type, taken, rand);
    }
  });
  return list;
}
