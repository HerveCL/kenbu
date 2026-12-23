/* Pictogrammes des pions (blanc sur la couleur du clan). Les kamon restent définis mais ne sont plus posés sur les pions (choix d'Hervé : ils brouillaient la lecture). */
import type { UnitType, Player } from '../engine/board';
import { WEAPON_ICON } from './weaponArt';

// Dessinés dans une boîte de 24×24, centrés sur (12,12).
export const PICTO: Record<UnitType, string> = {
  // roi : casque kabuto à cornes (maedate)
  roi: '<path d="M6.5 7 Q12 12.5 17.5 7 Q16.8 10.8 12 11.4 Q7.2 10.8 6.5 7 Z"/><path d="M5.5 16 Q12 5.5 18.5 16 Z"/><path d="M3 16 H21 L19 19.5 H5 Z"/><rect x="11" y="10.5" width="2" height="3"/>',
  // cavalier : tête de cheval taillée en lignes droites
  cavalier: '<path d="M6.8 21.5 L7.8 13.4 L9.6 8.2 L10.8 3 L12.6 6.2 L14.2 6.6 L20.4 12.2 L18.8 15.2 L15.2 13.6 L16 21.5 Z"/><path d="M12.6 9 L14.2 8.6 L14 10.2 Z" fill="currentColor"/>',
  // soldat (ashigaru) : buste sous un large chapeau jingasa plat, sans arme
  soldat: '<path d="M1.6 11.4 L12 6.2 L22.4 11.4 L21.2 12.6 L2.8 12.6 Z"/><circle cx="12" cy="15.1" r="2.8"/><path d="M4.8 22 L6.8 18.4 L10.2 17.6 L13.8 17.6 L17.2 18.4 L19.2 22 Z"/>',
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

export const CLAN_NAME = ['Clan Hishi', 'Clan Mitsuboshi'];
export const TEAM = ['#8F4536', '#3E4D62'];

/** Bonus de défense : petit écusson crème au trait d'encre, du même poids que les étoiles d'expérience,
 *  posé juste devant elles au-dessus du pion (choix A d'Hervé le 21/12/2026 : le bouclier devant le pion était trop gros et mal placé).
 *  Boîte de 24×24 ; même dessin en 3D, en 2D et dans la légende. */
export const SHIELD = 'M5.5 3.5 H18.5 V11 Q18.5 17.5 12 21 Q5.5 17.5 5.5 11 Z';
export const SHIELD_FILL = '#E3D7BC', SHIELD_LINE = '#14110e', SHIELD_W = 2.2;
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
    + `<g transform="translate(${-12 * s} ${-12 * s}) scale(${s})" fill="#F1E8D4" color="${TEAM[owner]}">${PICTO[type]}</g>`;
}

/** Petit pion en HTML (listes, fiches). */
export function sealHtml(type: UnitType, owner: Player, size = 34, dim = false): string {
  const r = size / 2 - 3;
  return `<svg class="seal" width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" aria-hidden="true"${dim ? ' style="opacity:.4"' : ''}>${token(type, owner, r)}</svg>`;
}

/** Rang des pions (choix d'Hervé le 14/12/2026 : chevrons militaires), pour les joueurs qui ne lisent pas les noms japonais :
 *  daimyō 3, kiba-musha 2, ashigaru 1 chevron (autant que la renommée demandée). */
export const RANK: Record<UnitType, number> = { roi: 3, cavalier: 2, soldat: 1 };
export function rankIcon(t: UnitType, px = 14): string {
  const n = RANK[t], y0 = (18 - (5 * (n - 1) + 6)) / 2 + 5.5;
  const paths = [...Array(n)].map((_, i) => `<path d="M1.5 ${y0 + i * 5} L7 ${y0 + i * 5 - 4.6} L12.5 ${y0 + i * 5}"/>`).join('');
  return `<svg class="rank" width="${px}" height="${Math.round(px * 18 / 14)}" viewBox="0 0 14 18" role="img" aria-label="Rang ${n} sur 3"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="miter">${paths}</g></svg>`;
}

/** Renommée du clan (Hervé, 23/12/2026, à la place des « bannières ») : elle dit combien de troupes te suivent ;
 *  chaque troupe en demande autant que ses chevrons (daimyō 3, kiba-musha 2, ashigaru 1). Son signe : un chevron seul, `px` de large. */
export function chevIcon(px = 14): string {
  return `<svg class="chev" width="${px}" height="${Math.round(px * 9 / 14)}" viewBox="0 0 14 9" role="img" aria-label="Renommée"><path d="M1.5 7 L7 2.4 L12.5 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="miter"/></svg>`;
}
/** « 3 de renommée ». */
export const renommee = (n: number) => `${n} de renommée`;
