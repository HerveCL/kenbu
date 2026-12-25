/* Kenbu – caractère des clans ennemis de la campagne (choix B d'Hervé le 22/12/2026 : « leur armée et leur façon de jouer »). Aucun affichage ici.
 * Chaque clan a ses troupes et ses armes préférées, une manière de se battre, et l'arme de son daimyō (ARME_CLAN). Même renommée, mêmes règles que les autres.
 * Les armes de chaque pion restent cachées ; la phrase du clan ne dit que ses habitudes. */
import type { Style, WeaponKey } from './board';

export interface Caractere {
  /** absente : il joue sans manière particulière */
  style?: Style;
  /** chance qu'un daimyō mène l'armée (toujours au château), et chance de prendre un cavalier quand il reste 2 de renommée */
  roi: number; cavalier: number;
  /** chance qu'un hatamoto garde ce daimyō (un seul), et chance qu'un fantassin soit un monomi (deux au plus) */
  hatamoto: number; monomi: number;
  /** armes préférées : portées par sept pions sur dix, les autres au hasard */
  armes: WeaponKey[];
  /** troupes et armes, à la suite de « Le clan Untel » */
  texte: string;
}
export const CARACTERES: Record<string, Caractere> = {
  // le clan rival des parties simples : aucune manière particulière
  Mitsuboshi: { roi: 0.5, cavalier: 0.4, hatamoto: 0.4, monomi: 0.25, armes: ['katana', 'yumi', 'wakizashi', 'nodachi', 'kanabo'], texte: 'a des troupes et des armes de toute sorte' },
  // ils chargent
  Hayate: { style: 'charge', roi: 0.4, cavalier: 0.95, hatamoto: 0.1, monomi: 0.2, armes: ['katana', 'wakizashi'], texte: 'vient surtout à cheval, le sabre à la main' },
  Shiranami: { style: 'charge', roi: 0.3, cavalier: 0.1, hatamoto: 0.2, monomi: 0.2, armes: ['katana', 'wakizashi'], texte: 'lance une foule de fantassins armés de sabres' },
  Aonami: { style: 'charge', roi: 0.6, cavalier: 0.3, hatamoto: 0.4, monomi: 0.1, armes: ['nodachi', 'katana'], texte: 'aime les grands sabres nodachi' },
  Homura: { style: 'charge', roi: 0.5, cavalier: 0.5, hatamoto: 0.4, monomi: 0.1, armes: ['kanabo', 'nodachi'], texte: 'frappe avec des massues et de grands sabres' },
  // ils attendent
  Kagaribi: { style: 'garde', roi: 0.5, cavalier: 0.2, hatamoto: 0.5, monomi: 0.3, armes: ['yumi'], texte: 'compte beaucoup d\'archers' },
  Yukishiro: { style: 'garde', roi: 1, cavalier: 0.3, hatamoto: 0.8, monomi: 0.1, armes: ['katana', 'yumi'], texte: 'suit toujours un daimyō bien gardé, avec des sabres et des arcs' },
  Kurogane: { style: 'garde', roi: 0.4, cavalier: 0.4, hatamoto: 0.6, monomi: 0.1, armes: ['kanabo', 'nodachi', 'katana'], texte: 'aime les armes lourdes, massues et grands sabres' },
  Mizuchi: { style: 'garde', roi: 0.5, cavalier: 0.6, hatamoto: 0.4, monomi: 0.2, armes: ['nodachi', 'yumi'], texte: 'mêle grands sabres et archers' },
  // ils visent le seigneur
  Tsukikage: { style: 'chasse', roi: 0.4, cavalier: 0.6, hatamoto: 0.2, monomi: 0.7, armes: ['wakizashi', 'yumi'], texte: 'envoie des éclaireurs, au wakizashi ou à l\'arc' },
  Akagiri: { style: 'chasse', roi: 0.4, cavalier: 0.3, hatamoto: 0.2, monomi: 0.5, armes: ['wakizashi'], texte: 'se bat au wakizashi, au plus près' },
  Karasuba: { style: 'chasse', roi: 0.5, cavalier: 0.85, hatamoto: 0.2, monomi: 0.5, armes: ['wakizashi', 'katana'], texte: 'envoie des cavaliers aux lames rapides' },
  Usugumo: { style: 'chasse', roi: 0.5, cavalier: 0.7, hatamoto: 0.2, monomi: 0.4, armes: ['yumi', 'katana'], texte: 'aime les cavaliers archers' },
};
/** L'arme de chaque clan (Hervé, 24/12/2026) : son daimyō, et lui seul, fait +1 dégât avec elle. Un daimyō ennemi la porte toujours : le joueur peut s'y préparer.
 *  Hishi est le clan du joueur, Mitsuboshi le rival des batailles sans nom de clan. */
export const ARME_CLAN: Record<string, WeaponKey> = {
  Hishi: 'katana', Mitsuboshi: 'wakizashi', Kurogane: 'nodachi', Yukishiro: 'yumi', Hayate: 'katana', Karasuba: 'katana', Shiranami: 'wakizashi', Akagiri: 'wakizashi',
  Tsukikage: 'yumi', Kagaribi: 'yumi', Usugumo: 'yumi', Aonami: 'nodachi', Mizuchi: 'nodachi', Homura: 'kanabo',
};
export const STYLE_TEXTE: Record<Style, string> = {
  charge: 'Il attaque sans attendre.',
  garde: 'Il attend que tu viennes à lui.',
  chasse: 'Il cherche d\'abord ton seigneur.',
};
