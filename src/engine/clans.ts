/* Kenbu – caractère des clans ennemis de la campagne (choix B d'Hervé le 22/12/2026 : « leur armée et leur façon de jouer »). Aucun affichage ici.
 * Chaque clan a ses troupes et ses armes préférées, et une manière de se battre. Aucun bonus : même renommée, mêmes règles que les autres.
 * Les armes de chaque pion restent cachées ; la phrase du clan ne dit que ses habitudes. */
import type { Style, WeaponKey } from './board';

export interface Caractere {
  /** absente : il joue sans manière particulière */
  style?: Style;
  /** chance qu'un daimyō mène l'armée (toujours au château), et chance de prendre un cavalier quand il reste 2 de renommée */
  roi: number; cavalier: number;
  /** armes préférées : portées par sept pions sur dix, les autres au hasard */
  armes: WeaponKey[];
  /** troupes et armes, à la suite de « Le clan Untel » */
  texte: string;
}
export const CARACTERES: Record<string, Caractere> = {
  // le clan rival des parties simples : aucune manière particulière
  Mitsuboshi: { roi: 0.5, cavalier: 0.4, armes: ['katana', 'yumi', 'wakizashi', 'nodachi', 'kanabo'], texte: 'a des troupes et des armes de toute sorte' },
  // ils chargent
  Hayate: { style: 'charge', roi: 0.4, cavalier: 0.95, armes: ['katana', 'wakizashi'], texte: 'vient surtout à cheval, le sabre à la main' },
  Shiranami: { style: 'charge', roi: 0.3, cavalier: 0.1, armes: ['katana', 'wakizashi'], texte: 'lance une foule de fantassins armés de sabres' },
  Aonami: { style: 'charge', roi: 0.6, cavalier: 0.3, armes: ['nodachi', 'katana'], texte: 'aime les grands sabres nodachi' },
  Homura: { style: 'charge', roi: 0.5, cavalier: 0.5, armes: ['kanabo', 'nodachi'], texte: 'frappe avec des massues et de grands sabres' },
  // ils attendent
  Kagaribi: { style: 'garde', roi: 0.5, cavalier: 0.2, armes: ['yumi'], texte: 'compte beaucoup d\'archers' },
  Yukishiro: { style: 'garde', roi: 1, cavalier: 0.3, armes: ['katana', 'yumi'], texte: 'suit toujours un daimyō, avec des sabres et des arcs' },
  Kurogane: { style: 'garde', roi: 0.4, cavalier: 0.4, armes: ['kanabo', 'nodachi', 'katana'], texte: 'aime les armes lourdes, massues et grands sabres' },
  Mizuchi: { style: 'garde', roi: 0.5, cavalier: 0.6, armes: ['nodachi', 'yumi'], texte: 'mêle grands sabres et archers' },
  // ils visent le seigneur
  Tsukikage: { style: 'chasse', roi: 0.4, cavalier: 0.6, armes: ['wakizashi', 'yumi'], texte: 'préfère les wakizashi et les arcs' },
  Akagiri: { style: 'chasse', roi: 0.4, cavalier: 0.3, armes: ['wakizashi'], texte: 'se bat au wakizashi, au plus près' },
  Karasuba: { style: 'chasse', roi: 0.5, cavalier: 0.85, armes: ['wakizashi', 'katana'], texte: 'envoie des cavaliers aux lames rapides' },
  Usugumo: { style: 'chasse', roi: 0.5, cavalier: 0.7, armes: ['yumi', 'katana'], texte: 'aime les cavaliers archers' },
};
export const STYLE_TEXTE: Record<Style, string> = {
  charge: 'Il attaque sans attendre.',
  garde: 'Il attend que tu viennes à lui.',
  chasse: 'Il cherche d\'abord ton seigneur.',
};
