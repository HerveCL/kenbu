/* Pictogrammes des pions (blanc sur la couleur du clan) et kamon originaux des deux clans. */
import type { UnitType, Player } from '../engine/board';

// Dessinés dans une boîte de 24×24, centrés sur (12,12).
export const PICTO: Record<UnitType, string> = {
  // roi : casque kabuto à cornes (maedate)
  roi: '<path d="M6.5 7 Q12 12.5 17.5 7 Q16.8 10.8 12 11.4 Q7.2 10.8 6.5 7 Z"/><path d="M5.5 16 Q12 5.5 18.5 16 Z"/><path d="M3 16 H21 L19 19.5 H5 Z"/><rect x="11" y="10.5" width="2" height="3"/>',
  // cavalier : tête de cheval
  cavalier: '<path d="M7.5 21 L8.6 14.6 Q6.6 11.6 8.4 8 L11.6 3.4 L12.6 6.2 Q17.6 7.2 20 12.4 L18.6 14.6 Q17.6 15.2 16.4 14.4 L14.6 12.8 L15.4 21 Z"/><circle cx="13.6" cy="9.4" r="0.9" fill="currentColor"/>',
  // soldat (ashigaru) : chapeau jingasa et lance yari
  soldat: '<path d="M3.5 11.5 L11 5.2 L18.5 11.5 Z"/><path d="M7.6 12.6 H14.4 L13.6 21 H8.4 Z"/><path d="M19.6 2.2 L20.8 5.4 L20.2 5.4 L20.2 22 L19 22 L19 5.4 L18.4 5.4 Z"/>',
};

export function kamon(t: Player, x: number, y: number, r: number, col: string): string {
  if (t === 0) return `<g transform="translate(${x} ${y})"><path d="M0 ${-r} L${r * .8} 0 L0 ${r} L${-r * .8} 0 Z" fill="none" stroke="${col}" stroke-width="${r * .22}"/><line x1="${-r * .55}" y1="0" x2="${r * .55}" y2="0" stroke="${col}" stroke-width="${r * .22}"/></g>`;
  return `<g transform="translate(${x} ${y})" fill="${col}"><circle cx="0" cy="${-r * .5}" r="${r * .3}"/><circle cx="${-r * .5}" cy="${r * .38}" r="${r * .3}"/><circle cx="${r * .5}" cy="${r * .38}" r="${r * .3}"/></g>`;
}

export const CLAN_NAME = ['Clan Hishi', 'Clan Mitsuboshi'];
export const TEAM = ['#8F4536', '#3E4D62'];

/** Pion rond : couleur du clan, pictogramme de classe, petit kamon. */
export function token(type: UnitType, owner: Player, r: number, opts: { guard?: boolean; dim?: boolean } = {}): string {
  const s = (r * 1.25) / 12;
  const ring = opts.guard ? `<circle r="${r + 2.6}" fill="none" stroke="#E3D7BC" stroke-width="2"/>` : '';
  const kr = Math.max(4.2, r * 0.34);
  return `${ring}<circle r="${r}" fill="${TEAM[owner]}" stroke="#14110e" stroke-width="1.4"${opts.dim ? ' opacity=".4"' : ''}/>`
    + `<circle r="${r - 2.2}" fill="none" stroke="#ffffff30" stroke-width="1"/>`
    + `<g transform="translate(${-12 * s} ${-12 * s - r * 0.06}) scale(${s})" fill="#F1E8D4" color="${TEAM[owner]}">${PICTO[type]}</g>`
    + `<g transform="translate(${r * 0.72} ${r * 0.72})"><circle r="${kr}" fill="#E3D7BC" stroke="#14110e" stroke-width=".8"/>${kamon(owner, 0, 0, kr * 0.62, '#2A2623')}</g>`;
}

/** Petit pion en HTML (listes, fiches). */
export function sealHtml(type: UnitType, owner: Player, size = 34, dim = false): string {
  const r = size / 2 - 3;
  return `<svg class="seal" width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" aria-hidden="true"${dim ? ' style="opacity:.4"' : ''}>${token(type, owner, r)}</svg>`;
}
