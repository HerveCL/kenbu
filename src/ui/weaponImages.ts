/* Illustrations des armes (dessins d'Hervé, générés avec Gemini, fond blanc fondu dans le papier washi par « multiply »). */
import type { WeaponKey } from '../engine/board';
import { WEAPON_LEN } from './weaponArt';
import wakizashi from '../assets/armes/wakizashi.webp';
import katana from '../assets/armes/katana.webp';
import nodachi from '../assets/armes/nodachi.webp';
import kanabo from '../assets/armes/kanabo.webp';
import yumi from '../assets/armes/yumi.webp';

export const WEAPON_IMG: Record<WeaponKey, string> = { wakizashi, katana, nodachi, kanabo, yumi };

/** Illustration à la bonne longueur relative (largeur en % du conteneur). */
export function weaponImg(k: WeaponKey, name: string, cls = 'wart'): string {
  return `<img class="${cls}${k === 'yumi' ? ' yumi' : ''}" src="${WEAPON_IMG[k]}" alt="${name}" style="width:${Math.round(WEAPON_LEN[k] * 100)}%" decoding="async">`;
}
