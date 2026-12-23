/** Couleurs et emblème de l'adversaire (Hervé, 23/12/2026 : clans Kurogane et Yukishiro, choix A « Fer et neige »).
 *  Ton camp est toujours Hishi. Le camp adverse prend l'aspect du clan rencontré ; les clans sans dessin à eux gardent celui de Mitsuboshi.
 *  Les tableaux ci-dessous sont partagés par tout l'affichage et changés sur place par `poserAdversaire`. Aucune règle ici. */
export type Aspect = 'mitsuboshi' | 'kurogane' | 'yukishiro';
export interface Blason {
  /** couleur du clan (toile, fond de l'emblème, anneau au sol) et signes posés dessus */
  fond: string; signe: string;
  /** repères et textes sur l'encre ; textes sur le papier */
  clair: string; papier: string;
  /** trait de la zone de départ, lignes de rang laquées */
  zone: string; rang: string;
  /** bord de l'anneau et de la zone : encre autour du blanc, qui se perdrait dans la neige (remarque d'Hervé, 23/12/2026) ; ocre autour du noir, qui se perdrait la nuit */
  cerne?: string;
  /** emblème en petit (20 × 20), et trait du rond quand le fond se perd dans le bandeau noir */
  mon: string; bord?: string;
  /** armure reteinte (rouge, vert, bleu de 0 à 1) : cordons et tissus bleus, puis vêtements ocre, puis robe des chevaux (sombre : un cheval blanc disparaissait dans la neige) ; absent = peinture d'origine */
  armure?: { cordons: [number, number, number]; toile: [number, number, number]; robe: [number, number, number]; /** peinture assombrie sur le plateau, pour se détacher de la neige */ plateau?: number };
}
const BRANCHES = [0, 60, 120, 180, 240, 300].map(a => `<path d="M10 10V3.4M7.7 4.6 10 6.9 12.3 4.6"${a ? ` transform="rotate(${a} 10 10)"` : ''}/>`).join('');
export const BLASONS: Record<Aspect, Blason> = {
  mitsuboshi: { fond: '#3E4D62', signe: '#F1E8D4', clair: '#93abc9', papier: '#3E4D62', zone: '#3d5f8f', rang: '#3d5f8f',
    mon: '<g fill="#f3ead2"><circle cx="10" cy="6.3" r="2.7"/><circle cx="6.3" cy="12.6" r="2.7"/><circle cx="13.7" cy="12.6" r="2.7"/></g>' },
  kurogane: { fond: '#35312f', signe: '#d09b55', clair: '#c9a35a', papier: '#6e5120', zone: '#2f2b29', rang: '#8a6a34', cerne: '#b98a45', bord: '#d09b55',
    mon: '<path fill="#d09b55" fill-rule="evenodd" d="M4.9 4.9H15.1V15.1H4.9ZM8.2 8.2V11.8H11.8V8.2Z"/>', armure: { cordons: [0.74, 0.53, 0.27], toile: [0.36, 0.33, 0.31], robe: [0.46, 0.34, 0.26] } },
  yukishiro: { fond: '#e4e4dc', signe: '#2a2b30', clair: '#e4e4dc', papier: '#4b545a', zone: '#e6e6de', rang: '#b9bfbd', cerne: '#1c1613',
    mon: `<g fill="none" stroke="#2a2b30" stroke-width="1.5">${BRANCHES}</g>`, armure: { cordons: [0.93, 0.93, 0.89], toile: [0.36, 0.39, 0.44], robe: [0.27, 0.285, 0.315], plateau: 0.66 } },
};
export const aspectDe = (clan?: string): Aspect => { const k = (clan || '').toLowerCase(); return k in BLASONS ? k as Aspect : 'mitsuboshi'; };

const M = BLASONS.mitsuboshi;
export const CLAN_NAME = ['Clan Hishi', 'Clan Mitsuboshi'];
/** Couleur de chaque camp ; signes posés dessus ; version claire pour l'encre ; traits de zone ; lignes de rang. */
export const TEAM = ['#8F4536', M.fond], SIGNE = ['#F1E8D4', M.signe], CLAIR = ['#e08b74', M.clair], ZONE = ['#9a3b2c', M.zone], RANK_COL = ['#b3352a', M.rang];
let aspect: Aspect = 'mitsuboshi';
export const aspectAdverse = () => aspect;
export const cerne = (owner: number) => (owner === 1 ? BLASONS[aspect].cerne : undefined);
/** Bord d'un anneau de cette couleur. */
export const cerneDe = (fond: number) => Object.values(BLASONS).find(b => parseInt(b.fond.slice(1), 16) === fond)?.cerne;
export const estPale = (owner: number) => owner === 1 && aspect === 'yukishiro';
const suite: ((a: Aspect) => void)[] = [];
/** Prévient quand l'aspect de l'adversaire change (toiles, armures, portraits), et tout de suite pour l'aspect en cours. */
export function auChangement(f: (a: Aspect) => void) { suite.push(f); f(aspect); }
/** Adversaire de la bataille : son nom et son aspect. `clan` absent (partie simple) : Mitsuboshi. */
export function poserAdversaire(clan?: string) {
  CLAN_NAME[1] = 'Clan ' + (clan || 'Mitsuboshi');
  const a = aspectDe(clan); if (a === aspect) return;
  const b = BLASONS[aspect = a];
  TEAM[1] = b.fond; SIGNE[1] = b.signe; CLAIR[1] = b.clair; ZONE[1] = b.zone; RANK_COL[1] = b.rang;
  if (typeof document !== 'undefined') { const s = document.documentElement.style; s.setProperty('--aigo', b.papier); s.setProperty('--lui', b.clair); s.setProperty('--p1line', b.clair); }
  suite.forEach(f => f(a));
}
