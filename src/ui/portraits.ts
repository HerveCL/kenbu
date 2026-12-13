/* Portraits des pions (dessins d'Hervé, générés avec Gemini). Chaque pion a son numéro de portrait (voir engine/names.ts).
 * Il suffit de déposer un fichier dans src/assets/portraits/ pour qu'il apparaisse dans le jeu :
 *   <clan>-<rang>-<numéro>.webp   ex. hishi-soldat-1.webp … hishi-soldat-6.webp, mitsuboshi-roi-2.webp
 * Tant qu'un portrait manque, on affiche le sceau du rang dans le même cadre (rien ne bouge quand l'image arrive). */
import type { Player, UnitType } from '../engine/board';
import { sealHtml } from './pictos';

const FILES = import.meta.glob('../assets/portraits/*.{webp,png,jpg}', { eager: true, import: 'default' }) as Record<string, string>;
export const CLAN_FILE = ['hishi', 'mitsuboshi'];

/** Adresse de l'image du portrait, ou null s'il n'est pas encore dessiné. */
export function portraitUrl(owner: Player, type: UnitType, n: number): string | null {
  const base = `../assets/portraits/${CLAN_FILE[owner]}-${type}-${n + 1}.`;
  for (const ext of ['webp', 'png', 'jpg']) if (FILES[base + ext]) return FILES[base + ext];
  return null;
}

/** Portrait carré encadré aux couleurs du clan. */
export function portraitHtml(u: { owner: Player; type: UnitType; portrait?: number; name?: string }, size = 56, dim = false): string {
  const url = u.portrait === undefined ? null : portraitUrl(u.owner, u.type, u.portrait);
  const inner = url ? `<img src="${url}" alt="" decoding="async">` : sealHtml(u.type, u.owner, Math.round(size * 0.72));
  return `<span class="portrait p${u.owner}${url ? '' : ' empty'}${dim ? ' dim' : ''}" style="width:${size}px;height:${size}px" aria-hidden="true">${inner}</span>`;
}
