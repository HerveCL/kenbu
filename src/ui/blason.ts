/** Couleurs et emblème de l'adversaire (Hervé, 23/12/2026 : clans Kurogane et Yukishiro, choix A « Fer et neige »).
 *  Shiranami, Akagiri et Homura (Hervé, 26/12/2026) : lune sur la mer, renard, trois langues de feu ; signes de kenbu/sources/etendards/signes-<clan>.png.
 *  Ton camp est toujours Hishi. Le camp adverse prend l'aspect du clan rencontré ; les clans sans dessin à eux gardent celui de Mitsuboshi.
 *  Les tableaux ci-dessous sont partagés par tout l'affichage et changés sur place par `poserAdversaire`. Aucune règle ici. */
/** `bandits` : les hommes sans clan des embuscades (Hervé, 27/12/2026) ; toile écrue sale, aucun emblème, un simple trait. */
export type Aspect = 'mitsuboshi' | 'kurogane' | 'yukishiro' | 'shiranami' | 'akagiri' | 'homura' | 'bandits';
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
  shiranami: { fond: '#33524f', signe: '#F1E8D4', clair: '#86bdb8', papier: '#2c5350', zone: '#2f6f6a', rang: '#2f6f6a',
    mon: '<g transform="translate(3.5 3.5) scale(.13)"><circle cx="50" cy="50" r="47" fill="#F1E8D4"/><path d="M-6 42 q15.7 12.6 37.3 0 q15.7 12.6 37.3 0 q15.7 12.6 37.3 0 l0 7.9 q-21.7 11.6 -37.3 0 q-21.7 11.6 -37.3 0 q-21.7 11.6 -37.3 0Z" fill="#33524f"/><path d="M-18 63 q19 12.6 45.3 0 q19 12.6 45.3 0 q19 12.6 45.3 0 l0 7.9 q-26.3 11.6 -45.3 0 q-26.3 11.6 -45.3 0 q-26.3 11.6 -45.3 0Z" fill="#33524f"/><path d="M-6 83 q15.7 12.6 37.3 0 q15.7 12.6 37.3 0 q15.7 12.6 37.3 0 l0 7.9 q-21.7 11.6 -37.3 0 q-21.7 11.6 -37.3 0 q-21.7 11.6 -37.3 0Z" fill="#33524f"/></g>', armure: { cordons: [0.27, 0.5, 0.48], toile: [0.6, 0.62, 0.57], robe: [0.46, 0.44, 0.42] } },
  akagiri: { fond: '#553947', signe: '#F1E8D4', clair: '#c79ab4', papier: '#5d3a50', zone: '#6d4561', rang: '#6d4561',
    mon: '<g transform="translate(3.5 3.5) scale(.13)"><path fill="#F1E8D4" d="M50.4 100C42 96 38 88 34 78C22 74 10 62 5 46C6 30 6 14 9 0C20 6 30 16 36 28C41 26 46 25 50.4 25Z"/><g transform="translate(100 0) scale(-1 1)"><path fill="#F1E8D4" d="M50.4 100C42 96 38 88 34 78C22 74 10 62 5 46C6 30 6 14 9 0C20 6 30 16 36 28C41 26 46 25 50.4 25Z"/></g><path fill="#553947" d="M14 13C20 18 25 24 28 31C23 34 18 38 14 43C13 33 13 23 14 13Z"/><g transform="translate(100 0) scale(-1 1)"><path fill="#553947" d="M14 13C20 18 25 24 28 31C23 34 18 38 14 43C13 33 13 23 14 13Z"/></g><path fill="#553947" d="M16 51C24 50 34 54 41 64C31 65 21 61 16 51Z"/><g transform="translate(100 0) scale(-1 1)"><path fill="#553947" d="M16 51C24 50 34 54 41 64C31 65 21 61 16 51Z"/></g><path fill="#553947" d="M50.4 84C46 84 43 86 41 89C44 93 47 95 50.4 95Z"/><g transform="translate(100 0) scale(-1 1)"><path fill="#553947" d="M50.4 84C46 84 43 86 41 89C44 93 47 95 50.4 95Z"/></g><path fill="#553947" d="M50 32L55 44L50 56L45 44Z"/></g>', armure: { cordons: [0.43, 0.28, 0.37], toile: [0.42, 0.39, 0.41], robe: [0.25, 0.22, 0.22] } },
  // signes à l'encre sur toile claire ; cerné d'encre : le brun se perdrait dans l'herbe dorée
  homura: { fond: '#b57b43', signe: '#1c1513', clair: '#d9a866', papier: '#74471c', zone: '#b5702c', rang: '#b5702c', cerne: '#241c1a',
    mon: '<g transform="translate(3.5 3.5) scale(.13)"><path fill="#1c1513" d="M22 98C49 88.1 47.9 68.2 26.3 57.1C16.2 50.9 14.8 43.4 21.3 36C-3.9 44.7 -0.3 59.6 4 70.1C8.3 81.3 7.6 91.8 22 98Z"/><path fill="#1c1513" d="M50 100C17 83.7 18.3 51 44.7 32.7C57 22.5 58.8 10.2 50.9 -2C81.7 12.3 77.3 36.8 72 54.1C66.7 72.5 67.6 89.8 50 100Z"/><path fill="#1c1513" d="M80 98C53 88.7 54.1 70.2 75.7 59.7C85.8 53.9 87.2 47 80.7 40C105.9 48.1 102.3 62 98 71.9C93.7 82.3 94.4 92.2 80 98Z"/></g>', armure: { cordons: [0.74, 0.42, 0.18], toile: [0.27, 0.23, 0.21], robe: [0.27, 0.22, 0.19] } },
  bandits: { fond: '#544d44', signe: '#cfc3aa', clair: '#cfc3aa', papier: '#544d44', zone: '#544d44', rang: '#6b6256', cerne: '#241c16', bord: '#cfc3aa',
    mon: '<path d="M4.6 10H15.4" stroke="#cfc3aa" stroke-width="2.4" stroke-linecap="round"/>', armure: { cordons: [0.47, 0.42, 0.34], toile: [0.42, 0.36, 0.28], robe: [0.46, 0.34, 0.26] } },
};
/** Nom d'emprunt des hommes sans clan dans une partie (`Game.clan`). */
export const SANS_CLAN = 'Bandits';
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
/** Toile claire aux signes sombres : l'or des étoiles s'y perdrait. */
export const signesEncre = (owner: number) => estPale(owner) || (owner === 1 && aspect === 'homura');
const suite: ((a: Aspect) => void)[] = [];
/** Prévient quand l'aspect de l'adversaire change (toiles, armures, portraits), et tout de suite pour l'aspect en cours. */
export function auChangement(f: (a: Aspect) => void) { suite.push(f); f(aspect); }
/** Adversaire de la bataille : son nom et son aspect. `clan` absent (partie simple) : Mitsuboshi. */
export function poserAdversaire(clan?: string) {
  CLAN_NAME[1] = clan === SANS_CLAN ? 'Sans clan' : 'Clan ' + (clan || 'Mitsuboshi');
  const a = aspectDe(clan); if (a === aspect) return;
  const b = BLASONS[aspect = a];
  TEAM[1] = b.fond; SIGNE[1] = b.signe; CLAIR[1] = b.clair; ZONE[1] = b.zone; RANK_COL[1] = b.rang;
  if (typeof document !== 'undefined') { const s = document.documentElement.style; s.setProperty('--aigo', b.papier); s.setProperty('--lui', b.clair); s.setProperty('--p1line', b.clair); }
  suite.forEach(f => f(a));
}
