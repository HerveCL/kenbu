/* Kenbu – dessin des armes du clan (Hervé, 26/12/2026) : on reconnaît un sabre à la trempe de sa forge et à sa garde, un yumi à sa laque et à son rotin,
 * un kanabō à sa ferrure. Les lames sont dessinées ici, trempe par trempe ; poignées, gardes, yumi et kanabō viennent des planches d'Hervé
 * (tools/armes/planches.py). Tout est en SVG, dans le repère de la planche : la jonction de la lame et de la poignée est en (0, 0). */
import type { Arme, Forge } from '../engine/armesClan';
import { estLame } from '../engine/armesClan';
import { rng } from '../engine/board';
import P from './armesPieces.json';

const IMG = import.meta.glob('../assets/armes-clan/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
type Genre = keyof typeof P;
/** Hauteur et largeur de chaque planche ; tous les objets d'un genre y sont rangés l'un sous l'autre (le jeu en ligne n'accepte que 512 fichiers). */
const PLANCHE = Object.fromEntries((Object.keys(P) as Genre[]).map(g => [g, { w: Math.max(...P[g].map(p => p.w)), h: Math.max(...P[g].map(p => p.t + p.h)) + 4 }])) as Record<Genre, { w: number; h: number }>;
/** Un objet de la planche, découpé et posé en (x, y) à l'échelle k. */
const piece = (g: Genre, i: number, x = 0, y = 0, k = 1) => { const p = P[g][i], s = PLANCHE[g]; return `<svg x="${x}" y="${y}" width="${p.w * k}" height="${p.h * k}" viewBox="0 ${p.t} ${p.w} ${p.h}"><image href="${IMG[`../assets/armes-clan/${g}.webp`]}" width="${s.w}" height="${s.h}"/></svg>`; };
const YUMI = ['nu', 'noire', 'shigeto', 'nurigome', 'rouge', 'spirale'], KANABO = ['bandes', 'ruban', 'tete', 'pointes', 'barre', 'clous'];

/** Longueur et hauteur de la lame, selon l'arme. */
const LAME: Record<string, { L: number; h: number }> = { katana: { L: 520, h: 30 }, wakizashi: { L: 350, h: 30 }, nodachi: { L: 800, h: 33 } };
const s = Math.sin;
/** Ligne de trempe de chaque forge : épaisseur de la bande claire du tranchant, le long de la lame. */
const TREMPE: Record<Forge, (x: number) => number> = {
  shimada: x => 9 + 4 * s(x / 27) + (Math.floor(x / 90) % 3 === 1 ? 2 * Math.abs(s(x / 10)) : 0), // vagues lentes, quelques demi-cercles
  seki: x => 6 + Math.max(0, ...[[13, 6], [28, 11], [43, 6]].map(([m, H]) => H * (1 - Math.abs((x % 60) - m) / 9))), // les trois cèdres
  osafune: x => { const t = (x % 46) / 46; return 6 + 10 * s(Math.PI * t) ** 0.6 - 6 * Math.exp(-(((t - 0.5) / 0.09) ** 2)); }, // pinces de crabe
  odawara: x => 8 + 3 * s(x / 14) + 2 * s(x / 6), // des taches en plus sur toute la lame
  dotanuki: x => 7 + 0.6 * s(x / 50), // droite, sans ornement
  muramasa: x => 9 + 5 * Math.tanh(3 * s(x / 24)),
  norishige: x => 7 + 0.8 * s(x / 40), // l'acier veiné fait tout
};
let n = 0; // un numéro par dessin : deux armes à l'écran ne partagent ni découpe ni dégradé
/** Lame vue de côté, tranchant en haut, pointe à droite. */
function lame(forge: Forge, L: number, h: number): string {
  const id = `la${++n}`, r = rng(5 + L), de = (a: number, b: number) => a + r() * (b - a), f1 = (v: number) => v.toFixed(1);
  const y0 = -h / 2, c = (x: number) => -0.06 * x + 0.00009 * x * x, bout = h * 1.5, haut = (x: number) => y0 + c(x) + (x < L - bout ? 0 : h * 0.86 * ((x - L + bout) / bout) ** 2);
  const suite = (a: number, b: number, pas: number, y: (x: number) => number) => { const l: string[] = []; for (let x = a; pas > 0 ? x <= b : x >= b; x += pas) l.push(f1(x - 1) + ' ' + f1(y(x))); return l; };
  const large = forge === 'dotanuki' ? 1.12 : 1, corps = `M${suite(0, L, 2, haut).join('L')}L${suite(Math.floor(L - h * 0.35), 0, -3, x => y0 + c(x) + h * large).join('L')}Z`;
  const ligne = suite(0, L, 1, x => haut(x) + (h / 30) * TREMPE[forge](x) * (x < L - bout ? 1 : 1 - 0.5 * (x - L + bout) / bout));
  let plus = '';
  if (forge === 'odawara') for (let k = 0; k < L / 15; k++) { const x = de(8, L - bout), y = y0 + c(x) + h * de(0.5, 0.9), w = de(9, 22); plus += `<path d="M${f1(x)} ${f1(y)}q${f1(w * 0.3)} ${f1(-h * 0.13)} ${f1(w)} 0t${f1(-w)} ${f1(h * 0.08)}z" fill="#eceae3" opacity=".9"/>`; }
  if (forge === 'norishige') for (let k = 0; k < 9; k++) { const ph = r() * 6; plus += `<path d="M${suite(0, L, 3, x => y0 + c(x) + h * (0.12 + k * 0.1) + 1.6 * s(x / 13 + ph) + 1.1 * s(x / 5 + ph * 2)).join('L')}" fill="none" stroke="${k % 2 ? '#c9cac6' : '#4d5154'}"/>`; }
  let plume = ''; // traits de plume le long du dos
  for (let k = 0; k < L / 20; k++) { const x = de(0, L - 120), l = de(30, 90); plume += `<path d="M${x.toFixed(0)} ${f1(y0 + c(x) + h * de(0.74, 0.95))}q${(l / 2).toFixed(0)} ${f1(-0.03 * l + 0.4)} ${l.toFixed(0)} ${f1(c(x + l) - c(x))}" fill="none" stroke="#3a3e41" stroke-width=".6" opacity=".45"/>`; }
  return `<clipPath id="${id}c"><path d="${corps}"/></clipPath><linearGradient id="${id}g"><stop offset="0" stop-color="#7d8285"/><stop offset=".3" stop-color="#a4a8a9"/><stop offset=".55" stop-color="#777c80"/><stop offset=".8" stop-color="#9fa3a4"/><stop offset="1" stop-color="#83888b"/></linearGradient>
    <path d="${corps}" fill="url(#${id}g)"/><g clip-path="url(#${id}c)">${plus}<path d="M${suite(0, L, 4, x => haut(x) - 2).join('L')}L${ligne.slice().reverse().join('L')}Z" fill="#f4f2ec"/><path d="M${ligne.join('L')}" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M${ligne.join('L')}" fill="none" stroke="#5e6366" stroke-width=".7" transform="translate(0 1.3)" opacity=".8"/>${plume}<path d="M${suite(0, L - bout * 0.8, 5, x => y0 + c(x) + h * 0.68).join('L')}" fill="none" stroke="#33373a"/></g><path d="${corps}" fill="none" stroke="#1d1a17" stroke-width="1.9" stroke-linejoin="round"/>`;
}
/** L'arme entière, dans son repère. */
function corps(a: Arme): string {
  if (!estLame(a.type)) { const g = a.type === 'yumi' ? 'yumi' : 'kanabo', i = (g === 'yumi' ? YUMI : KANABO).indexOf(a.facture); return piece(g, i); }
  const { L, h } = LAME[a.type], p = P.poignees[a.poignee!], k = 0.6;
  return `<g transform="rotate(-2)"><g transform="rotate(3.43)">${lame(a.facture as Forge, L, h)}</g>${piece('poignees', a.poignee!, 1 - p.w * k, -p.y * k, k)}</g>`;
}
type Cadre = [number, number, number, number];
/** Cadre serré sur l'arme, et cadre commun à tous les sabres (même échelle dans une liste). */
const SERRE: Record<string, Cadre> = { katana: [-306, -44, 836, 96], wakizashi: [-262, -42, 622, 90], nodachi: [-578, -58, 1392, 134] };
const ENSEMBLE: Record<string, Cadre> = { katana: [-592, -62, 1400, 138], wakizashi: [-650, -62, 1400, 138], nodachi: [-582, -62, 1400, 138] };
/** `centre` : au milieu ; `gauche` : tous les pommeaux alignés. */
type Rang = 'centre' | 'gauche';
const cadre = (a: Arme, rang?: Rang): Cadre => { if (estLame(a.type)) return rang === 'gauche' ? [SERRE[a.type][0], -62, 1400, 138] : (rang ? ENSEMBLE : SERRE)[a.type]; const g = a.type === 'yumi' ? 'yumi' : 'kanabo', p = P[g][(g === 'yumi' ? YUMI : KANABO).indexOf(a.facture)]; return [-4, -4, p.w + 8, p.h + 12]; };
/** Largeur de l'arme en grand, à 1920 px d'écran : agrandie d'un quart au plus, sinon les poignées peintes deviennent floues (Hervé, 28/12/2026). */
export const largeurGrande = (a: Arme) => Math.round(Math.min(1100, cadre(a)[2] * 1.25));
/** L'arme entière ; `rang` : tous les sabres à la même échelle, pour une liste. */
export const armeSvg = (a: Arme, rang?: Rang) => `<svg class="armec" viewBox="${cadre(a, rang).join(' ')}" aria-hidden="true">${corps(a)}</svg>`;
/** Ce qui la fait reconnaître, agrandi : la trempe, le rotin ou la ferrure. */
export function loupeSvg(a: Arme): string {
  const g = a.type === 'yumi' ? 'yumi' : 'kanabo', p = estLame(a.type) ? null : P[g][(g === 'yumi' ? YUMI : KANABO).indexOf(a.facture)];
  const x = a.type === 'wakizashi' ? 120 : 180, v: Cadre = !p ? (a.type === 'nodachi' ? [300, -26, 150, 48] : [x, -24, 150, 48]) : a.type === 'yumi' ? [455, p.h - 58, 190, 61] : [p.w - 330, p.h / 2 - 52, 325, 104];
  return `<svg class="loupe" viewBox="${v.join(' ')}" aria-hidden="true">${corps(a)}</svg>`;
}
export const gardeImg = (a: Arme) => { if (a.garde === undefined) return ''; const p = P.gardes[a.garde]; return `<svg class="garde" viewBox="0 0 ${p.w} ${p.h}" aria-hidden="true">${piece('gardes', a.garde)}</svg>`; };
