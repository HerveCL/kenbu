/* Armes : pictogrammes et longueurs relatives des illustrations.
   Données pures, sans import d'image : testables sans navigateur. Les illustrations elles-mêmes sont dans weaponImages.ts. */
import type { WeaponKey } from '../engine/board';

// Pictos dessinés à la main pour les petites tailles (14-24 px) : formes pleines et épaisses, centrées, dessinées à l'horizontale
// (poignée à gauche) puis tournées de 45°. Les premiers pictos, tracés d'après la planche Gemini, étaient trop fins et peu lisibles
// sur les pions (remarque d'Hervé, surtout l'arc). Les trois sabres ont la même échelle : seule la longueur change.
export const SWORD_LEN: Record<'wakizashi' | 'katana' | 'nodachi', number> = { wakizashi: 19, katana: 25, nodachi: 31 };
const sword = (L: number, t = 2.6) => {
  const x0 = -L / 2, hl = Math.max(5.5, L * 0.27), g = x0 + hl, b0 = g + 1.8, x1 = L / 2, c = -(x1 - b0) * 0.07, m = (b0 + x1) / 2;
  const f = (n: number) => +n.toFixed(2);
  const blade = `M${f(b0)} ${f(-t / 2)} Q${f(m)} ${f(-t / 2 + c)} ${f(x1 - 0.5)} ${f(2 * c - t / 2 + 0.2)} L${f(x1)} ${f(2 * c - t / 2)} L${f(x1 - 3.2)} ${f(2 * c + t / 2)} Q${f(m)} ${f(t / 2 + c)} ${f(b0)} ${f(t / 2)} Z`;
  return `<rect x="${f(x0)}" y="-1.6" width="${f(hl)}" height="3.2" rx="1"/><rect x="${f(g)}" y="-3.3" width="1.8" height="6.6" rx="0.6"/><path d="${blade}"/>`;
};
export const WEAPON_ICON: Record<WeaponKey, string> = {
  wakizashi: sword(SWORD_LEN.wakizashi),
  katana: sword(SWORD_LEN.katana),
  nodachi: sword(SWORD_LEN.nodachi),
  // kanabō : manche, massue qui s'élargit, clous de chaque côté
  kanabo: '<rect x="-15" y="-1.4" width="10" height="2.8" rx="1"/><path d="M-5.5 -2 L13 -3.8 Q15.5 -3.8 15.5 -1.5 L15.5 1.5 Q15.5 3.8 13 3.8 L-5.5 2 Z"/>'
    + [-1, 3.5, 8, 12].map(x => `<circle cx="${x}" cy="${-(2.6 + (x + 5) * 0.08).toFixed(2)}" r="1"/><circle cx="${x + 2.2}" cy="${(2.6 + (x + 7) * 0.08).toFixed(2)}" r="1"/>`).join(''),
  // arc : arc épais sur toute la largeur, corde fine, flèche encochée
  yumi: '<path d="M-15.5 2 Q0 -14 15.5 2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><line x1="-15.5" y1="2" x2="15.5" y2="2" stroke="currentColor" stroke-width="1"/><path d="M0 8 L0 -8" stroke="currentColor" stroke-width="1.7"/><path d="M-3 -7 L0 -12.5 L3 -7 Z"/>',
};

/** Picto d'arme en SVG, couleur = couleur du texte (currentColor) ; cadre commun 32×32 pour toutes les armes. */
export function weaponPicto(k: WeaponKey, px = 22, cls = 'wpic'): string {
  return `<svg class="${cls}" width="${px}" height="${px}" viewBox="-16 -16 32 32" aria-hidden="true"><g fill="currentColor" transform="rotate(-45)">${WEAPON_ICON[k]}</g></svg>`;
}

/** Longueur affichée de chaque illustration, en part de la plus longue : les trois sabres viennent d'un même dessin à l'échelle. */
export const WEAPON_LEN: Record<WeaponKey, number> = { wakizashi: 0.51, katana: 0.75, nodachi: 1, kanabo: 0.72, yumi: 1 };

// ---------- pointeurs de la souris (Hervé, 25/12/2026) : sur un ennemi qu'on peut attaquer, un petit sabre, ou une flèche si on tire ----------
/** Dessins couchés, pointe à droite, tournés ensuite pour que la pointe soit en haut à gauche, là où l'on clique, comme la flèche habituelle. */
const POINTEURS = {
  sabre: { x: 17, y: -4.4, d: '<rect x="-18" y="-2.3" width="11" height="4.6" rx="1.6" fill="#8f4536"/><path d="M-4.6 -2.1Q7 -2.6 17 -4.4Q14.6 .4 8 1.6Q2 2.4 -4.6 2.3Z" fill="#fbf4e2"/><rect x="-7.4" y="-5" width="3" height="10" rx="1.2" fill="#d9c79c"/>' },
  fleche: { x: 17, y: 0, d: '<path d="M-13 -1.1H9V1.1H-13Z" fill="#d9c79c"/><path d="M-18 -4.4H-10L-6.6 0L-10 4.4H-18L-14.6 0Z" fill="#8f4536"/><path d="M17 0L7.4 -4.6L9.4 0L7.4 4.6Z" fill="#fbf4e2"/>' },
};
export type Pointeur = keyof typeof POINTEURS;
export function curseurArme(k: Pointeur): string {
  const p = POINTEURS[k], c = Math.SQRT1_2, tx = -(p.x + p.y) * c, ty = (p.y - p.x) * c, m = 2.5; // la pointe, une fois le dessin tourné et retourné
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="${(tx - m).toFixed(2)} ${(ty - m).toFixed(2)} 32 32"><g transform="scale(-1 1) rotate(-45)" stroke="#171513" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke">${p.d}</g></svg>`, h = Math.round(m * 40 / 32);
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${h} ${h}, crosshair`;
}
