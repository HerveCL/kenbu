/* Pictogrammes des pions (blanc sur la couleur du clan). Les kamon restent définis mais ne sont plus posés sur les pions (choix d'Hervé : ils brouillaient la lecture). */
import { TRACE_BONUS, TRACE_TROUPES } from './pictosBonus';
import { SIGNE, TEAM } from './blason';
import type { UnitType, Player } from '../engine/board';
import { WEAPON_ICON } from './weaponArt';

/** Sigle d'une troupe (images d'Hervé, choisies le 25/12/2026) dans une boîte de 24×24. */
export const sigle = (t: UnitType) => { const { w, h, d } = TRACE_TROUPES[t], e = 24 / Math.max(w, h); return `<path fill-rule="evenodd" transform="translate(${((24 - w * e) / 2).toFixed(2)} ${((24 - h * e) / 2).toFixed(2)}) scale(${e.toFixed(4)})" d="${d}"/>`; };
/** Sigle d'une troupe, à la couleur du texte : le même que sur son fanion, à côté des chevrons dans les étiquettes de l'arène. */
export const troupeIcon = (t: UnitType, px: number) => `<svg xmlns="http://www.w3.org/2000/svg" class="trp" width="${px}" height="${px}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${sigle(t)}</svg>`;

// Dessinés dans une boîte de 24×24, centrés sur (12,12).
export const PICTO: Record<UnitType, string> = {
  // roi : casque kabuto à cornes (maedate)
  roi: '<path d="M6.5 7 Q12 12.5 17.5 7 Q16.8 10.8 12 11.4 Q7.2 10.8 6.5 7 Z"/><path d="M5.5 16 Q12 5.5 18.5 16 Z"/><path d="M3 16 H21 L19 19.5 H5 Z"/><rect x="11" y="10.5" width="2" height="3"/>',
  // cavalier : tête de cheval taillée en lignes droites
  cavalier: '<path d="M6.8 21.5 L7.8 13.4 L9.6 8.2 L10.8 3 L12.6 6.2 L14.2 6.6 L20.4 12.2 L18.8 15.2 L15.2 13.6 L16 21.5 Z"/><path d="M12.6 9 L14.2 8.6 L14 10.2 Z" fill="currentColor"/>',
  // soldat (ashigaru) : buste sous un large chapeau jingasa plat, sans arme
  soldat: '<path d="M1.6 11.4 L12 6.2 L22.4 11.4 L21.2 12.6 L2.8 12.6 Z"/><circle cx="12" cy="15.1" r="2.8"/><path d="M4.8 22 L6.8 18.4 L10.2 17.6 L13.8 17.6 L17.2 18.4 L19.2 22 Z"/>',
  monomi: sigle('monomi'), hatamoto: sigle('hatamoto'),
};

export { CLAN_NAME, TEAM } from './blason';

/** Bonus de défense : petit écusson crème au trait d'encre, du même poids que les étoiles d'expérience,
 *  posé juste devant elles au-dessus du pion (choix A d'Hervé le 21/12/2026 : le bouclier devant le pion était trop gros et mal placé).
 *  Trait affiné le 24/12/2026 (Hervé : contour noir trop épais). Boîte de 24×24 ; même dessin en 3D, en 2D et dans la légende. */
export const SHIELD = 'M5.5 3.5 H18.5 V11 Q18.5 17.5 12 21 Q5.5 17.5 5.5 11 Z';
export const SHIELD_FILL = '#E3D7BC', SHIELD_LINE = '#14110e', SHIELD_W = 1.4;
export function shield(x: number, y: number, size: number): string {
  const k = size / 24;
  return `<g class="shield" transform="translate(${x - size / 2} ${y - size / 2}) scale(${k})"><path d="${SHIELD}" fill="${SHIELD_FILL}" stroke="${SHIELD_LINE}" stroke-width="${SHIELD_W}" stroke-linejoin="round"/></g>`;
}
/** Même écusson sur un canevas (sprite 3D), boîte 24×24 déjà mise à l'échelle. */
export function drawShield(c: CanvasRenderingContext2D) {
  const o = new Path2D(SHIELD); c.fillStyle = SHIELD_FILL; c.fill(o); c.strokeStyle = SHIELD_LINE; c.lineWidth = SHIELD_W; c.lineJoin = 'round'; c.stroke(o);
}
/** Au-dessus d'un pion du plan 2D : écusson du bonus de défense puis étoiles d'expérience, sur une ligne centrée. */
export function topMarks(r: number, stars: number, guard: boolean): string {
  if (!stars && !guard) return '';
  const sw = stars * 10, w = sw + (guard ? 11 : 0), x0 = -w / 2;
  return (guard ? shield(x0 + 5, -r - 8.5, 11) : '') + (stars ? `<text class="xp" x="${x0 + (guard ? 11 : 0) + sw / 2}" y="${-r - 5}">${'★'.repeat(stars)}</text>` : '');
}
export const shieldIcon = (px = 16) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-3px;margin-right:5px">${shield(12, 12, 24)}</svg>`;

/** Sceau d'attaque du plateau : cachet vermillon aux bords usés, deux lames croisées crème (choix B d'Hervé, 23/12/2026). Le trait
 *  vermillon de la lame du dessus la détache de l'autre ; les gardes sont cernées avec elle, pour rester lisibles en petit. */
const lameCroisee = (sens: string, trait: number) => `<g transform="${sens}rotate(-48) scale(.98)" fill="#f3ead2">${trait ? `<g stroke="#b8332a" stroke-width="${trait}" stroke-linejoin="round">${WEAPON_ICON.katana}</g>` : ''}${WEAPON_ICON.katana}</g>`;
export const SCEAU_ATTAQUE = '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="-17 -17 34 34">'
  + '<path d="M-14.5 -13.8 L-3 -14.6 L6 -14 L14.3 -14.5 L14.7 -4 L14.1 5 L14.6 14.2 L4 14.7 L-6 14 L-14.2 14.5 L-14.7 3 L-14 -6Z" fill="#b8332a" stroke="#1c1613" stroke-opacity=".55" stroke-width=".8"/>'
  + lameCroisee('', 0) + lameCroisee('scale(-1 1) ', 3) + '</svg>';

/** Pion rond : couleur du clan et pictogramme de classe. */
export function token(type: UnitType, owner: Player, r: number, opts: { dim?: boolean } = {}): string {
  const s = (r * 0.95) / 12; // pictogramme entièrement dans le rond
  return `<circle r="${r}" fill="${TEAM[owner]}" stroke="#14110e" stroke-width="1.4"${opts.dim ? ' opacity=".4"' : ''}/>`
    + `<circle r="${r - 2.2}" fill="none" stroke="#ffffff30" stroke-width="1"/>`
    + `<g transform="translate(${-12 * s} ${-12 * s}) scale(${s})" fill="${SIGNE[owner]}" color="${TEAM[owner]}">${PICTO[type]}</g>`;
}

/** Petit pion en HTML (listes, fiches). */
export function sealHtml(type: UnitType, owner: Player, size = 34, dim = false): string {
  const r = size / 2 - 3;
  return `<svg class="seal" width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" aria-hidden="true"${dim ? ' style="opacity:.4"' : ''}>${token(type, owner, r)}</svg>`;
}

/** Rang des pions (choix d'Hervé le 14/12/2026 : chevrons militaires), pour les joueurs qui ne lisent pas les noms japonais :
 *  taishō 3, kiba-musha et hatamoto 2, ashigaru et monomi 1 chevron (autant que la levée demandée). */
export const RANK: Record<UnitType, number> = { roi: 3, cavalier: 2, hatamoto: 2, soldat: 1, monomi: 1 };
export function rankIcon(t: UnitType, px = 14): string {
  const n = RANK[t], y0 = (18 - (5 * (n - 1) + 6)) / 2 + 5.5;
  const paths = [...Array(n)].map((_, i) => `<path d="M1.5 ${y0 + i * 5} L7 ${y0 + i * 5 - 4.6} L12.5 ${y0 + i * 5}"/>`).join('');
  return `<svg class="rank" width="${px}" height="${Math.round(px * 18 / 14)}" viewBox="0 0 14 18" role="img" aria-label="Rang ${n} sur 3"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="miter">${paths}</g></svg>`;
}

/** Levée du clan (Hervé, 26/12/2026, à la place de la « renommée ») : elle dit combien de troupes te suivent ;
 *  chaque troupe en demande autant que ses chevrons (`TYPES` dans board.ts). Son signe : un chevron seul, `px` de large. */
export function chevIcon(px = 14): string {
  return `<svg class="chev" width="${px}" height="${Math.round(px * 9 / 14)}" viewBox="0 0 14 9" role="img" aria-label="Levée"><path d="M1.5 7 L7 2.4 L12.5 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="miter"/></svg>`;
}
/** « 3 de levée ». */
export const levee = (n: number) => `${n} de levée`;

/** Bonus de combat (images d'Hervé, choisies le 25/12/2026) : cavalier au galop, buste entre deux sabres, deux chapeaux épaule contre épaule ; ordre = main qui lève l'éventail de guerre, repli = homme qui s'en va, courbé.
 *  Silhouette à la couleur du texte. */
const TRACES = { ...TRACE_BONUS, /** lame de renom : une garde de sabre, la fente de la lame au milieu et une ouverture de chaque côté */ renom: { w: 100, h: 100, d: 'M50 1A49 49 0 1 1 49.9 1ZM50 24C45 24 44 28 43.5 34L40 72H60L56.5 34C56 28 55 24 50 24ZM30 32C16 38 16 62 30 68C34 60 34 40 30 32ZM70 32C84 38 84 62 70 68C66 60 66 40 70 32Z' }, /** rempart, à côté d'un hatamoto : l'écusson du bonus de défense ; le sigle du hatamoto ferait prendre cet allié pour l'un d'eux */ rempart: { w: 26, h: 35, d: 'M0 0H26V15Q26 28 13 35Q0 28 0 15Z' }, /** l'éclaireur : son sigle aussi */ monomi: TRACE_TROUPES.monomi };
export type BonusPicto = keyof typeof TRACES;
export function bonusIcon(k: BonusPicto, px: number): string {
  const { w, h, d } = TRACES[k];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="bonp" width="${Math.round(px * w / h)}" height="${px}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
}

/** Koku (monnaie de la campagne) : une balle de riz, image Gemini vectorisée (Hervé, 23/12/2026 : un picto à la place du mot, sauf en haut du camp). `px` de haut. */
/** Pansement : une blessure soignée, pas encore guérie (Hervé, 30/12/2026, à la place de « Soigné PV −1 »). */
export const pansementIcon = (px = 18) => `<svg class="pansp" width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-45 12 12)" fill="currentColor"><path d="M7.4 7H4.5a5 5 0 0 0 0 10h2.9zM16.6 7h2.9a5 5 0 0 1 0 10h-2.9z"/><path fill-rule="evenodd" d="M8.6 7h6.8v10H8.6zM10.3 9.2h1.2v1.2h-1.2zM12.5 9.2h1.2v1.2h-1.2zM10.3 13.6h1.2v1.2h-1.2zM12.5 13.6h1.2v1.2h-1.2zM11.4 11.4h1.2v1.2h-1.2z"/></g></svg>`;
export const kokuIcon = (px = 16) => `<svg class="kokp" width="${Math.round(px * 1.5)}" height="${px}" viewBox="0 0 240 160" role="img" aria-label="koku"><path fill="currentColor" fill-rule="evenodd" d="M56.5 1.1C47 2.5 37.6 6.5 26.3 14.2C21.4 17.5 8.6 35 6 41.9C5 44.4 3.3 52 2.1 58.7C-3.5 90.3 8.2 114.7 35.5 128.7C47.6 135 75.2 144.3 91.4 147.6C98 148.9 105 150.5 107 151C112.3 152.4 140.1 156.6 157.1 158.5C186.4 161.8 207 154.6 223.6 135.2C236.4 120.2 242.4 91.6 237.6 68.4C231.1 37 219.5 27 174 13.5C136.6 2.4 85.3 -3 56.5 1.1M69.5 5.9C64.9 8 55.8 16 51.5 21.8L48.5 25.9 35.5 25.4L22.5 24.9 20.7 27.4C17.9 31.4 19.2 32 31 32C37.4 32 42.1 32.4 42.5 33C42.9 33.6 41.6 37.8 39.6 42.3C35.7 51.5 33.4 60.2 32.4 70.3C32 74 31.4 77.2 31.1 77.5C30.5 77.8 22.6 74.8 8.3 69C6.2 68.1 6 68.3 6 71.5C6 75.3 10.8 78.4 25.7 84.1L31.8 86.4 33 94.5C36.1 115.9 43.6 128.9 54.3 131.5L57 132.2 53.6 127.2C48.2 119.1 39.9 92.7 42.1 90.5C42.4 90.3 45.3 90.9 48.5 91.9C51.8 92.9 61.7 95.4 70.5 97.5C89.7 101.9 87.6 100.7 88.4 107.7C89.5 117.1 92.8 128 97.3 136.5C101.4 144.3 101.6 144.5 106.5 145.7C113.2 147.4 113.5 147.2 110.3 142.5C104.6 134.1 98 114.3 98 105.5C98 103.1 98.3 103 101.3 103.5C103 103.8 109.3 104.7 115.3 105.4L126 106.7 126 102.9C126 98.6 126 98.6 116 97.5C113 97.2 107.6 96.4 104.1 95.8L97.7 94.7 98.3 87.1C99.1 76.9 103.2 61.1 107.4 52.3L110.8 45.1 122.2 48.6C139 53.7 138.5 53.6 140.6 50.6C142.9 47 142.5 46.8 128.8 42.5C122.3 40.5 117 38.3 117 37.7C117 35 133.9 20.4 142.1 16L150.5 11.6 144.5 10.3C138.8 9.2 138.2 9.2 133.3 11.6C125.8 15.2 116.8 22.2 110.8 29.1C104.9 35.9 105.8 35.7 91.5 32.5C85.4 31.2 76.1 29.5 70.7 28.7C65.3 27.9 60.7 27 60.4 26.7C58.6 25 74.1 10.6 82.2 6.4C83.7 5.6 85 4.7 85 4.5C85 3.2 73.1 4.2 69.5 5.9M181.5 27.4C158.8 34.6 141.2 54.2 134.4 79.7C126.9 108.3 139.3 143.8 159.5 151.6C164.1 153.3 167.2 152.7 163.5 150.8C149.9 143.6 139 119.9 139 97.4C139 61.7 166.1 29.7 196.5 29.7L204.5 29.7 200.5 27.9C195.8 25.8 187.4 25.5 181.5 27.4M52.2 37.3C47 45.9 42.4 62.8 41.8 75.4L41.5 81.4 49 83.7C57.5 86.4 81.7 92 84.9 92C87.2 92 87.6 90.9 88.4 81.3C89.1 73.1 92.3 61.3 96.6 51.5C98.5 47 100 43.1 100 42.8C100 41.5 62.3 34 55.8 34C54.9 34 53.3 35.5 52.2 37.3M188.4 44.3C189.7 58 190 59 192.6 59C195.9 59 196 58.4 195.3 47.1L194.7 37 191.2 37L187.7 37 188.4 44.3M214.5 55.1C209.9 63.2 209.8 63.3 211.7 65.2C214.7 68.2 225.4 52.2 222.5 49C219.8 46.1 219.6 46.3 214.5 55.1M158 59C155.4 62.6 155.4 62.7 164.1 69.6C170.7 74.9 171.2 75.1 172.5 73.3C174.9 70.2 173.3 67.5 164.4 59.7L160.2 56 158 59M191.3 64.9C178.6 68.1 169.1 85.5 171.9 100.5C175.6 120.4 192.3 127.2 206.1 114.3C225.1 96.5 214 59.3 191.3 64.9M189.5 74.8C171.4 86.3 180.4 120.1 199 110.5C210 104.8 212.5 83.9 203.2 75.6C200.1 72.9 193.2 72.5 189.5 74.8M224.8 83.6C220.5 84.9 220 85.4 220 88C220 89.7 220.3 91 220.7 91C221 91 224.2 90.5 227.7 89.9C234 88.8 234 88.8 234 85.4C234 81.4 232.6 81.2 224.8 83.6M162 96.7C145.2 99.3 146 99.1 146 101.5C146 105.2 147.1 107 149.2 107C151.6 107 165.2 103.1 166.2 102.2C167 101.4 166 95.9 165.1 96.1C164.8 96.2 163.4 96.4 162 96.7M213.6 113.1C212.2 115.2 212.3 115.5 214.9 118.9C220.3 125.7 221.8 126.7 223.5 124.4C226.2 120.8 225.5 119.5 217.4 112.7C215.3 110.9 215.2 110.9 213.6 113.1M167.2 129.1C160.6 138.6 160.4 139.5 165.1 142.1C166.9 143 168.9 140.4 176 127.2C178.3 123.1 178.3 123 176.4 121.5C173.7 119.5 174.1 119.1 167.2 129.1M193.9 130.3C193.7 132.6 193.6 137.5 193.8 141.2L194.2 147.8 197.1 146.8C200.3 145.7 200.9 141.6 199.4 130.6C198.5 124 194.4 123.7 193.9 130.3"/></svg>`;
