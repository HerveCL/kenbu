/** Repères d'une figurine dans l'arène, PC (Hervé, 21/12/2026 : remplacer le rond blanc de l'arme par des repères plus discrets et plus beaux ;
 *  chaque figurine montre ses chevrons de rang, le picto de son arme et ses étoiles d'expérience).
 *  Trois maquettes à comparer (`?marques=A|B|C`) : A ligne sans fond au-dessus de la tête, B la même sur un petit bandeau du clan,
 *  C chevrons et arme au sol de chaque côté de la barre de PV, étoiles au-dessus de la tête. `?marques=rond` : le rond d'avant. */
import type { UnitType, WeaponKey } from '../engine/board';
import { RANK, SHIELD_FILL, SHIELD_LINE } from './pictos';
import { weaponPicto } from './weaponArt';

export type MarkStyle = 'A' | 'B' | 'C' | 'rond';
export function markStyle(search = typeof location === 'undefined' ? '' : location.search): MarkStyle {
  const v = new URLSearchParams(search).get('marques'); return v === 'B' || v === 'C' || v === 'rond' ? v : 'A';
}
export type Mark = { k: 'rang'; type: UnitType } | { k: 'arme'; weapon: WeaponKey } | { k: 'etoiles'; n: number };
/** Côté d'un repère en points du dessin, et largeur de chaque repère. */
export const MARK_PX = 64;
const wide = (m: Mark) => (m.k === 'rang' ? 0.8 : m.k === 'arme' ? 1.15 : m.n * 0.78);
export const marksWidth = (ms: Mark[]) => Math.round(MARK_PX * (ms.reduce((a, m) => a + wide(m), 0) + 0.2));

const chevrons = (t: UnitType) => { const n = RANK[t], y0 = 16 + (n - 1) * 4 + 3.4; // centrés dans une boîte de 32
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 32 32"><g fill="none" stroke="COL" stroke-width="4.2" stroke-linejoin="miter">${[...Array(n)].map((_, i) => `<path d="M6.5 ${y0 - i * 8} L16 ${y0 - i * 8 - 6.6} L25.5 ${y0 - i * 8}"/>`).join('')}</g></svg>`; };
const arme = (w: WeaponKey) => weaponPicto(w, 128).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="color:COL" ');
const image = (svg: string, col: string) => new Promise<HTMLImageElement>(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replaceAll('COL', col)); });

/** Dessine les repères en ligne : crème cerné d'encre, comme l'écusson de défense et les étoiles ; `fond` = petit bandeau aux couleurs du clan. */
export async function drawMarks(c: CanvasRenderingContext2D, ms: Mark[], stars: (c: CanvasRenderingContext2D, n: number) => void, fond?: string) {
  const S = MARK_PX, W = marksWidth(ms), e = fond ? 0 : 5;
  const imgs = await Promise.all(ms.map(m => (m.k === 'etoiles' ? null : Promise.all([SHIELD_LINE, SHIELD_FILL].map(col => image(m.k === 'rang' ? chevrons(m.type) : arme(m.weapon), col))))));
  if (fond) { c.fillStyle = fond; c.fillRect(0, 2, W, S - 4); c.strokeStyle = SHIELD_LINE; c.lineWidth = 4; c.strokeRect(2, 4, W - 4, S - 8); }
  let x = S * 0.1;
  ms.forEach((m, i) => {
    const w = wide(m) * S, im = imgs[i], s = S * (m.k === 'arme' ? (fond ? 0.86 : 0.92) : fond ? 0.78 : 0.84), X = x + (w - s) / 2, Y = (S - s) / 2;
    if (im) { if (e) for (let a = 0; a < 16; a++) c.drawImage(im[0], X + e * Math.cos(a * Math.PI / 8), Y + e * Math.sin(a * Math.PI / 8), s, s); c.drawImage(im[1], X, Y, s, s); }
    else if (m.k === 'etoiles') { c.save(); c.translate(x, S * 0.1); const k = w / (32 * m.n); c.scale(k, k); c.translate(0, (S * 0.8 / k - 34) / 2); stars(c, m.n); c.restore(); }
    x += w;
  });
}
