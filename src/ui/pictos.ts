/* Pictogrammes des pions (blanc sur la couleur du clan). Les kamon restent définis mais ne sont plus posés sur les pions (choix d'Hervé : ils brouillaient la lecture). */
import type { UnitType, Player } from '../engine/board';

// Dessinés dans une boîte de 24×24, centrés sur (12,12).
export const PICTO: Record<UnitType, string> = {
  // roi : casque kabuto à cornes (maedate)
  roi: '<path d="M6.5 7 Q12 12.5 17.5 7 Q16.8 10.8 12 11.4 Q7.2 10.8 6.5 7 Z"/><path d="M5.5 16 Q12 5.5 18.5 16 Z"/><path d="M3 16 H21 L19 19.5 H5 Z"/><rect x="11" y="10.5" width="2" height="3"/>',
  // cavalier : tête de cheval taillée en lignes droites
  cavalier: '<path d="M6.8 21.5 L7.8 13.4 L9.6 8.2 L10.8 3 L12.6 6.2 L14.2 6.6 L20.4 12.2 L18.8 15.2 L15.2 13.6 L16 21.5 Z"/><path d="M12.6 9 L14.2 8.6 L14 10.2 Z" fill="currentColor"/>',
  // soldat (ashigaru) : buste sous un large chapeau jingasa plat, sans arme
  soldat: '<path d="M1.6 11.4 L12 6.2 L22.4 11.4 L21.2 12.6 L2.8 12.6 Z"/><circle cx="12" cy="15.1" r="2.8"/><path d="M4.8 22 L6.8 18.4 L10.2 17.6 L13.8 17.6 L17.2 18.4 L19.2 22 Z"/>',
};

export function kamon(t: Player, x: number, y: number, r: number, col: string): string {
  if (t === 0) return `<g transform="translate(${x} ${y})"><path d="M0 ${-r} L${r * .8} 0 L0 ${r} L${-r * .8} 0 Z" fill="none" stroke="${col}" stroke-width="${r * .22}"/><line x1="${-r * .55}" y1="0" x2="${r * .55}" y2="0" stroke="${col}" stroke-width="${r * .22}"/></g>`;
  return `<g transform="translate(${x} ${y})" fill="${col}"><circle cx="0" cy="${-r * .5}" r="${r * .3}"/><circle cx="${-r * .5}" cy="${r * .38}" r="${r * .3}"/><circle cx="${r * .5}" cy="${r * .38}" r="${r * .3}"/></g>`;
}

export const CLAN_NAME = ['Clan Hishi', 'Clan Mitsuboshi'];
export const TEAM = ['#8F4536', '#3E4D62'];

/** Bouclier droit (bonus de défense), dessiné dans une boîte de 24×24. Même dessin dans la légende, en 2D et en 3D. */
export const SHIELD = 'M4.5 3 H19.5 V13.5 L12 21 L4.5 13.5 Z';
export const SHIELD_FILL = '#E3D7BC', SHIELD_LINE = '#14110e';
export function shield(x: number, y: number, size: number): string {
  const k = size / 24;
  return `<g class="shield" transform="translate(${x - size / 2} ${y - size / 2}) scale(${k})"><path d="${SHIELD}" fill="${SHIELD_FILL}" stroke="${SHIELD_LINE}" stroke-width="2" stroke-linejoin="round"/><path d="M12 6.5 V16.5" stroke="${SHIELD_LINE}" stroke-width="1.6" opacity=".55"/></g>`;
}
export const shieldIcon = (px = 16) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-3px;margin-right:5px">${shield(12, 12, 24)}</svg>`;

/** Pion rond : couleur du clan et pictogramme de classe. */
export function token(type: UnitType, owner: Player, r: number, opts: { guard?: boolean; dim?: boolean } = {}): string {
  const s = (r * 0.95) / 12; // pictogramme entièrement dans le rond
  return `<circle r="${r}" fill="${TEAM[owner]}" stroke="#14110e" stroke-width="1.4"${opts.dim ? ' opacity=".4"' : ''}/>`
    + `<circle r="${r - 2.2}" fill="none" stroke="#ffffff30" stroke-width="1"/>`
    + `<g transform="translate(${-12 * s} ${-12 * s}) scale(${s})" fill="#F1E8D4" color="${TEAM[owner]}">${PICTO[type]}</g>`
    + (opts.guard ? shield(r * 0.78, r * 0.72, Math.max(9, r * 0.8)) : '');
}

/** Petit pion en HTML (listes, fiches). */
export function sealHtml(type: UnitType, owner: Player, size = 34, dim = false): string {
  const r = size / 2 - 3;
  return `<svg class="seal" width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" aria-hidden="true"${dim ? ' style="opacity:.4"' : ''}>${token(type, owner, r)}</svg>`;
}
