/* Pictogrammes des pions (blanc sur la couleur du clan). Les kamon restent définis mais ne sont plus posés sur les pions (choix d'Hervé : ils brouillaient la lecture). */
import { TRACE_BONUS, TRACE_TROUPES } from './pictosBonus';
import { CLAN_NAME, SIGNE, TEAM } from './blason';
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

// Kamon des clans, vectorisés d'après la planche Gemini d'Hervé (kamon-clans.png) : losanges Hishi, trois étoiles Mitsuboshi, dans un cercle.
// Jamais sur les pions (choix d'Hervé) : écrans, fiches et aide seulement.
export const KAMON: [{ s: number; d: string }, { s: number; d: string }] = [
  { s: 576, d: 'M 272.5 4.7 C 147.5 12.2, 43.6 97.2, 12.6 217.4 C 2.1 257.9, 1.2 306.1, 10.2 348 C 33.4 456.4, 120.0 542.4, 228.7 565.4 C 281.0 576.4, 338.1 572.1, 387.0 553.5 C 425.7 538.8, 458.5 517.5, 488.0 488 C 583.5 392.7, 598.4 243.2, 523.5 131.0 C 511.2 112.5, 504.2 104.0, 487.1 87.0 C 430.2 30.3, 351.0 -0.1, 272.5 4.7 M 255 15.6 C 157.8 27.3, 72.7 91.1, 35.0 180.5 C 20.1 215.6, 13.5 248.7, 13.5 288 C 13.5 333.4, 22.2 370.3, 42.0 410.1 C 104.6 535.6, 251.8 593.8, 383 544.8 C 452.3 519.0, 510.8 463.3, 539.5 396 C 583.6 292.6, 560.5 173.3, 481.0 94 C 437.1 50.1, 380.3 22.8, 318.5 15.5 C 302.5 13.6, 270.9 13.7, 255 15.6 M 264.4 125.9 C 251.8 135.1, 229.8 151.1, 215.5 161.6 C 201.2 172.1, 185.8 183.3, 181.3 186.6 C 176.8 189.8, 173.1 192.8, 173.1 193.1 C 173.0 193.6, 285.4 276.2, 287.0 276.8 C 287.4 276.9, 296.4 270.7, 307.1 262.8 C 317.8 255.0, 343.4 236.3, 364 221.2 C 384.6 206.2, 401.6 193.5, 401.7 193.2 C 401.9 192.7, 345.0 150.8, 293.1 113.3 L 287.4 109.1 264.4 125.9 M 115 235.1 C 91.6 252.2, 65.8 271.1, 57.7 277.1 L 42.9 288.0 54.7 296.7 C 61.2 301.4, 82.9 317.3, 103 332.0 C 123.1 346.6, 143.6 361.7, 148.7 365.4 L 157.9 372.1 215.0 330.4 C 246.4 307.4, 271.9 288.2, 271.7 287.6 C 271.5 287.1, 256.3 275.7, 237.9 262.2 C 219.5 248.8, 194.1 230.2, 181.3 220.9 C 168.5 211.6, 158.0 204.0, 157.8 204.0 C 157.6 204.0, 138.4 218.0, 115 235.1 M 389 224.1 C 373.9 235.1, 348.1 253.9, 331.8 265.8 C 315.4 277.7, 302.1 287.7, 302.1 288 C 302.1 288.3, 309.4 293.8, 318.3 300.2 C 327.2 306.6, 342.6 317.8, 352.5 325.1 C 362.4 332.4, 380.4 345.5, 392.5 354.3 C 404.6 363.1, 415.0 370.7, 415.7 371.2 C 416.5 371.8, 428.3 363.7, 452.7 345.9 C 472.4 331.5, 498.1 312.7, 509.8 304.1 C 521.4 295.6, 531 288.3, 531 287.9 C 531 287.5, 510.4 272.2, 485.3 253.8 C 460.1 235.4, 434.5 216.7, 428.4 212.2 C 422.3 207.7, 417.1 204.0, 416.9 204.0 C 416.7 204.0, 404.1 213.0, 389 224.1 M 271.5 310.1 C 263.3 316.2, 237.7 334.9, 214.8 351.7 C 191.8 368.5, 173.0 382.6, 173.0 382.9 C 173.0 383.2, 176.3 385.8, 180.3 388.7 C 184.2 391.5, 210.0 410.3, 237.5 430.4 L 287.5 466.9 290.5 464.6 C 292.1 463.3, 317.1 445.1, 346 424.0 C 374.9 403.0, 399.3 385.0, 400.3 384.1 C 401.9 382.5, 401.6 382.1, 393.8 376.4 C 355.9 348.7, 304.8 311.4, 297.1 305.8 C 292.0 302.1, 287.5 299.0, 287.1 299.1 C 286.8 299.1, 279.8 304.1, 271.5 310.1' },
  { s: 576, d: 'M 273.5 4.7 C 198.9 9.3, 134.8 38.4, 84.0 90.7 C 29.8 146.3, 2.1 217.7, 4.3 295.9 C 5.5 338.8, 14.2 374.5, 32.9 412.5 C 87.7 523.9, 207.0 586.6, 329.5 568.4 C 446.9 551.0, 542.2 460.4, 565.4 344 C 569.9 321.5, 570.5 314.7, 570.4 287 C 570.4 264.7, 570.0 258.2, 568.2 246.1 C 554.4 157.7, 502.1 82.7, 423.6 39.1 C 379.3 14.5, 323.0 1.6, 273.5 4.7 M 259 15.1 C 145.3 26.7, 49.5 109.7, 21.6 220.9 C 15.5 245.3, 13.7 260.2, 13.6 287 C 13.5 331.9, 22.0 368.8, 41.4 408.5 C 81.6 490.4, 158.1 545.8, 250.3 559.8 C 264.7 561.9, 309.0 562.2, 322.5 560.2 C 386.7 550.5, 439.5 523.9, 483.6 478.9 C 515.6 446.2, 537.2 409.6, 550.5 365.6 C 563.2 323.4, 565.1 274.8, 555.9 231 C 533.3 124.5, 447.2 39.5, 340.8 18.9 C 316.9 14.3, 282.9 12.7, 259 15.1 M 109.2 128.0 C 104.0 131.2, 103 134.9, 103.0 151.7 C 103.0 168.7, 104.1 172.3, 110 175.2 C 113.3 176.9, 123.8 177.0, 287.5 177.0 C 482.1 177.0, 466.4 177.6, 470.3 170 C 473.1 164.5, 472.4 135.4, 469.4 131.3 C 465.2 125.7, 475.9 126.0, 287.5 126.0 C 113.7 126.0, 112.5 126.0, 109.2 128.0 M 274.5 199.4 C 258.7 202.6, 247.3 208.6, 236 220.0 C 226.4 229.6, 221.2 237.9, 217.3 249.5 C 213.5 260.8, 213.3 280.7, 216.8 292 C 223.2 312.3, 235.8 327.4, 254.2 337.0 C 290.8 356.1, 336.2 340.4, 354.1 302.5 C 376.2 255.5, 343.0 201.3, 290.3 198.5 C 284.9 198.2, 278.8 198.6, 274.5 199.4 M 362.5 343.1 C 342.3 345.4, 321.8 358.0, 310.6 374.9 C 282.7 416.8, 303.4 472.7, 351.8 486.6 C 364.6 490.2, 382.1 489.8, 394.5 485.6 C 423.4 475.8, 442.9 450.2, 444.7 420.0 C 447.4 374.5, 408.1 337.7, 362.5 343.1 M 186.3 344.5 C 150.6 354.4, 128.2 384.6, 130.3 420.0 C 132.6 459.0, 164.8 489.5, 203.5 489.2 C 232.9 489.0, 257.5 473.2, 270.1 446.5 C 288.6 407.3, 268.3 360.8, 226.5 346.4 C 216.7 343.0, 195.3 342.0, 186.3 344.5' },
];
/** Kamon dans un dessin SVG, centré en (x, y), rayon r. */
export function kamon(t: Player, x: number, y: number, r: number, col: string): string {
  const k = KAMON[t];
  return `<svg x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" viewBox="0 0 ${k.s} ${k.s}"><path fill="${col}" fill-rule="evenodd" d="${k.d}"/></svg>`;
}
/** Kamon en icône HTML, à la couleur du clan par défaut. */
export const kamonIcon = (t: Player, px = 28, col = TEAM[t]) => `<svg class="kamon" width="${px}" height="${px}" viewBox="0 0 ${KAMON[t].s} ${KAMON[t].s}" role="img" aria-label="Kamon du ${CLAN_NAME[t]}"><path fill="${col}" fill-rule="evenodd" d="${KAMON[t].d}"/></svg>`;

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
export const kokuIcon = (px = 16) => `<svg class="kokp" width="${Math.round(px * 1.5)}" height="${px}" viewBox="0 0 240 160" role="img" aria-label="koku"><path fill="currentColor" fill-rule="evenodd" d="M56.5 1.1C47 2.5 37.6 6.5 26.3 14.2C21.4 17.5 8.6 35 6 41.9C5 44.4 3.3 52 2.1 58.7C-3.5 90.3 8.2 114.7 35.5 128.7C47.6 135 75.2 144.3 91.4 147.6C98 148.9 105 150.5 107 151C112.3 152.4 140.1 156.6 157.1 158.5C186.4 161.8 207 154.6 223.6 135.2C236.4 120.2 242.4 91.6 237.6 68.4C231.1 37 219.5 27 174 13.5C136.6 2.4 85.3 -3 56.5 1.1M69.5 5.9C64.9 8 55.8 16 51.5 21.8L48.5 25.9 35.5 25.4L22.5 24.9 20.7 27.4C17.9 31.4 19.2 32 31 32C37.4 32 42.1 32.4 42.5 33C42.9 33.6 41.6 37.8 39.6 42.3C35.7 51.5 33.4 60.2 32.4 70.3C32 74 31.4 77.2 31.1 77.5C30.5 77.8 22.6 74.8 8.3 69C6.2 68.1 6 68.3 6 71.5C6 75.3 10.8 78.4 25.7 84.1L31.8 86.4 33 94.5C36.1 115.9 43.6 128.9 54.3 131.5L57 132.2 53.6 127.2C48.2 119.1 39.9 92.7 42.1 90.5C42.4 90.3 45.3 90.9 48.5 91.9C51.8 92.9 61.7 95.4 70.5 97.5C89.7 101.9 87.6 100.7 88.4 107.7C89.5 117.1 92.8 128 97.3 136.5C101.4 144.3 101.6 144.5 106.5 145.7C113.2 147.4 113.5 147.2 110.3 142.5C104.6 134.1 98 114.3 98 105.5C98 103.1 98.3 103 101.3 103.5C103 103.8 109.3 104.7 115.3 105.4L126 106.7 126 102.9C126 98.6 126 98.6 116 97.5C113 97.2 107.6 96.4 104.1 95.8L97.7 94.7 98.3 87.1C99.1 76.9 103.2 61.1 107.4 52.3L110.8 45.1 122.2 48.6C139 53.7 138.5 53.6 140.6 50.6C142.9 47 142.5 46.8 128.8 42.5C122.3 40.5 117 38.3 117 37.7C117 35 133.9 20.4 142.1 16L150.5 11.6 144.5 10.3C138.8 9.2 138.2 9.2 133.3 11.6C125.8 15.2 116.8 22.2 110.8 29.1C104.9 35.9 105.8 35.7 91.5 32.5C85.4 31.2 76.1 29.5 70.7 28.7C65.3 27.9 60.7 27 60.4 26.7C58.6 25 74.1 10.6 82.2 6.4C83.7 5.6 85 4.7 85 4.5C85 3.2 73.1 4.2 69.5 5.9M181.5 27.4C158.8 34.6 141.2 54.2 134.4 79.7C126.9 108.3 139.3 143.8 159.5 151.6C164.1 153.3 167.2 152.7 163.5 150.8C149.9 143.6 139 119.9 139 97.4C139 61.7 166.1 29.7 196.5 29.7L204.5 29.7 200.5 27.9C195.8 25.8 187.4 25.5 181.5 27.4M52.2 37.3C47 45.9 42.4 62.8 41.8 75.4L41.5 81.4 49 83.7C57.5 86.4 81.7 92 84.9 92C87.2 92 87.6 90.9 88.4 81.3C89.1 73.1 92.3 61.3 96.6 51.5C98.5 47 100 43.1 100 42.8C100 41.5 62.3 34 55.8 34C54.9 34 53.3 35.5 52.2 37.3M188.4 44.3C189.7 58 190 59 192.6 59C195.9 59 196 58.4 195.3 47.1L194.7 37 191.2 37L187.7 37 188.4 44.3M214.5 55.1C209.9 63.2 209.8 63.3 211.7 65.2C214.7 68.2 225.4 52.2 222.5 49C219.8 46.1 219.6 46.3 214.5 55.1M158 59C155.4 62.6 155.4 62.7 164.1 69.6C170.7 74.9 171.2 75.1 172.5 73.3C174.9 70.2 173.3 67.5 164.4 59.7L160.2 56 158 59M191.3 64.9C178.6 68.1 169.1 85.5 171.9 100.5C175.6 120.4 192.3 127.2 206.1 114.3C225.1 96.5 214 59.3 191.3 64.9M189.5 74.8C171.4 86.3 180.4 120.1 199 110.5C210 104.8 212.5 83.9 203.2 75.6C200.1 72.9 193.2 72.5 189.5 74.8M224.8 83.6C220.5 84.9 220 85.4 220 88C220 89.7 220.3 91 220.7 91C221 91 224.2 90.5 227.7 89.9C234 88.8 234 88.8 234 85.4C234 81.4 232.6 81.2 224.8 83.6M162 96.7C145.2 99.3 146 99.1 146 101.5C146 105.2 147.1 107 149.2 107C151.6 107 165.2 103.1 166.2 102.2C167 101.4 166 95.9 165.1 96.1C164.8 96.2 163.4 96.4 162 96.7M213.6 113.1C212.2 115.2 212.3 115.5 214.9 118.9C220.3 125.7 221.8 126.7 223.5 124.4C226.2 120.8 225.5 119.5 217.4 112.7C215.3 110.9 215.2 110.9 213.6 113.1M167.2 129.1C160.6 138.6 160.4 139.5 165.1 142.1C166.9 143 168.9 140.4 176 127.2C178.3 123.1 178.3 123 176.4 121.5C173.7 119.5 174.1 119.1 167.2 129.1M193.9 130.3C193.7 132.6 193.6 137.5 193.8 141.2L194.2 147.8 197.1 146.8C200.3 145.7 200.9 141.6 199.4 130.6C198.5 124 194.4 123.7 193.9 130.3"/></svg>`;
