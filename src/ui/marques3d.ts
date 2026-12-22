/** Repères d'une figurine dans l'arène, PC (Hervé, 21/12/2026) : chevrons de rang, picto d'arme et étoiles d'expérience, à la place du rond blanc.
 *  Rien au repos : une fine étiquette au survol de la souris (`#figtip`, `arenaTip` dans main.ts ; choix d'Hervé). Ces repères dessinés
 *  au-dessus des têtes ne se montrent que tant que la touche Alt est tenue, sur tous les pions à la fois. */
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { RANK, SHIELD_FILL, SHIELD_LINE } from './pictos';
import { weaponPicto } from './weaponArt';

/** Hauteur de la ligne à l'écran, en cases à la vue d'ensemble (l'ancienne faisait 0,21 et grossissait avec le zoom). */
export const MARK_H = 0.115;
/** Trois lettres à côté du picto des sabres, qui se ressemblent en petit (Hervé, 21/12/2026) ; le kanabō et l'arc se reconnaissent seuls. */
export const SABRES: Partial<Record<WeaponKey, string>> = { wakizashi: 'wak.', katana: 'kat.', nodachi: 'nod.' };
export type Mark = { k: 'rang'; type: UnitType; owner: Player } | { k: 'arme'; weapon: WeaponKey } | { k: 'etoiles'; n: number };
/** Côté d'un repère en points du dessin, et largeur de chaque repère. */
export const MARK_PX = 64;
const wide = (m: Mark) => (m.k === 'rang' ? 0.8 : m.k === 'arme' ? 1.15 : m.n * 0.78);
export const marksWidth = (ms: Mark[]) => Math.round(MARK_PX * (ms.reduce((a, m) => a + wide(m), 0) + 0.2));

const chevrons = (t: UnitType) => { const n = RANK[t], y0 = 16 + (n - 1) * 4 + 3.4; // centrés dans une boîte de 32
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 32 32"><g fill="none" stroke="COL" stroke-width="4.2" stroke-linejoin="miter">${[...Array(n)].map((_, i) => `<path d="M6.5 ${y0 - i * 8} L16 ${y0 - i * 8 - 6.6} L25.5 ${y0 - i * 8}"/>`).join('')}</g></svg>`; };
const arme = (w: WeaponKey) => weaponPicto(w, 128).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="color:COL" ');
const image = (svg: string, col: string) => new Promise<HTMLImageElement>(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replaceAll('COL', col)); });

/** Chevrons à la couleur du clan, version claire (design system : bengara et aigo sur fond sombre). */
const RANG_COL = ['#e08b74', '#93abc9'];
/** Dessine les repères en ligne, cernés d'encre comme l'écusson de défense et les étoiles. */
export async function drawMarks(c: CanvasRenderingContext2D, ms: Mark[], stars: (c: CanvasRenderingContext2D, n: number) => void) {
  const S = MARK_PX, e = 5;
  const imgs = await Promise.all(ms.map(m => (m.k === 'etoiles' ? null : Promise.all([SHIELD_LINE, m.k === 'rang' ? RANG_COL[m.owner] : SHIELD_FILL].map(col => image(m.k === 'rang' ? chevrons(m.type) : arme(m.weapon), col))))));
  let x = S * 0.1;
  ms.forEach((m, i) => {
    const w = wide(m) * S, im = imgs[i], s = S * (m.k === 'arme' ? 0.92 : 0.84), X = x + (w - s) / 2, Y = (S - s) / 2;
    if (im) { for (let a = 0; a < 16; a++) c.drawImage(im[0], X + e * Math.cos(a * Math.PI / 8), Y + e * Math.sin(a * Math.PI / 8), s, s); c.drawImage(im[1], X, Y, s, s); }
    else if (m.k === 'etoiles') { c.save(); c.translate(x, S * 0.1); const k = w / (32 * m.n); c.scale(k, k); c.translate(0, (S * 0.8 / k - 34) / 2); stars(c, m.n); c.restore(); }
    x += w;
  });
}
