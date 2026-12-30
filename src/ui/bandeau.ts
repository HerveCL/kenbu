/* Kenbu – bandeaux « lavis d'encre » du plateau et de l'arène sur PC (choix d'Hervé le 22/12/2026).
   La forme dit la fonction : s'informer = texte nu, consulter = chip arrondie, décider = le seul sceau de l'écran, gestes secondaires = pictos avec infobulle. */
import { aspectAdverse, BLASONS, TEAM, type Aspect } from './blason';
import { type Player, TITRES } from '../engine/board';

/** « Annuler » : flèche retour, collée à ce qu'elle annule. */
export const ANNULER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 4.2 9.8 9 14.6"/><path d="M4.6 9.8H14a5.4 5.4 0 0 1 0 10.8H9.5"/></svg>';
export const AUTO = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.2 12 12 3 18.8Z"/><path d="M12 5.2 21 12 12 18.8Z"/></svg>';
export const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4.4v14H6zM13.6 5H18v14h-4.4z"/></svg>';
/** Kit de soin : gourde à remèdes (hyōtan) pleine, croix découpée (Hervé, 23/12/2026 : la boîte d'avant ressemblait à une dynamite). */
export const SOIN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10.8.5h2.4v2.6h-2.4z"/><path fill-rule="evenodd" d="M12 2.6c2.5 0 4.1 1.6 4.1 3.6 0 1.2-.5 2.1-1.2 2.8 3.2 1 5.4 3.6 5.4 7 0 4.4-3.5 7.4-8.3 7.4S3.7 20.4 3.7 16c0-3.4 2.2-6 5.4-7-.7-.7-1.2-1.6-1.2-2.8 0-2 1.6-3.6 4.1-3.6ZM10.6 11.6v3h-3v2.8h3v3h2.8v-3h3v-2.8h-3v-3Z"/></svg>';
const COCHE = '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#8f4536"/><path d="M6.4 12.6 10.4 16.6 17.8 8.2" fill="none" stroke="#f3ead2" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Infobulle d'un picto : titre, phrase, raccourci clavier. */
export const bulle = (titre: string, texte: string, touche = '') => `<span class="btip" role="tooltip"><b>${titre}${touche ? `<kbd>${touche}</kbd>` : ''}</b>${texte}</span>`;
/** Geste secondaire : picto seul, son nom dans l'infobulle. */
export const picto = (id: string, dessin: string, titre: string, texte: string, touche = '', cls = '') => `<button id="${id}" class="bpi ${cls}" aria-label="${titre}">${dessin}${bulle(titre, texte, touche)}</button>`;
/** Décider : le sceau bengara, un seul par écran, montré seulement quand l'action est possible. */
export const sceau = (id: string, texte: string) => `<button id="${id}" class="bsc ready">${texte}</button>`;

/** État d'une étape de l'arène : possible, à venir, faite, hors de portée. */
export type Signe = 'on' | 'wait' | 'done' | 'non';
export const signe = (dessin: string, etat: Signe, mot: string) => `<span class="sg ${etat}"><span class="g">${dessin}${etat === 'done' ? COCHE : ''}</span><small>${mot}</small></span>`;
/** « Annuler » : un signe comme les autres, avec son mot, et qui se clique sur toute sa surface (Hervé, 30/12/2026 : la petite flèche entre deux signes disparaissait sous eux sur un portable). */
export const signeAnnuler = (id: string, texte: string) => `<button id="${id}" class="sg soin annuler on" aria-label="Annuler le déplacement"><span class="g">${ANNULER}</span><small>Annuler</small>${bulle('Annuler le déplacement', texte, 'Retour arrière')}</button>`;
/** Les deux signes (choix A d'Hervé) : ce que disent les sandales et l'arme selon le déplacement fait, la marche possible et les ennemis à portée. */
export function etapes(marche: { fait: boolean; possible: boolean }, cible: boolean): { pas: Signe; arme: Signe } {
  return { pas: marche.fait ? 'done' : marche.possible ? 'on' : 'non', arme: cible ? 'on' : marche.fait || !marche.possible ? 'non' : 'wait' };
}

/** Vie en lames d'armure : une lame par PV. */
export function lames(owner: Player, hp: number, max: number): string {
  let h = '';
  for (let i = 0; i < max; i++) h += `<i class="${i < hp ? 'on' : ''}"></i>`;
  return `<span class="hpbar p${owner}${max > 12 ? ' fine' : ''}" role="img" aria-label="${hp} PV sur ${max}">${h}</span>`;
}
/** Emblème du clan sur les portraits de la file (losange Hishi, trois points Mitsuboshi, carré de fer Kurogane, cristal de neige Yukishiro, lune sur la mer Shiranami, renard Akagiri, langues de feu Homura) : on reconnaît les camps sans la couleur. */
export const embleme = (t: Player) => `<svg class="mon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="${TEAM[t]}"/>${t ? BLASONS[aspectAdverse()].mon + (BLASONS[aspectAdverse()].bord ? `<circle cx="10" cy="10" r="9.3" fill="none" stroke="${BLASONS[aspectAdverse()].bord}" stroke-width="1.4"/>` : '') : '<path d="M10 3.6 15.6 10 10 16.4 4.4 10Z" fill="#f3ead2"/>'}</svg>`;
/** Emblème d'un clan précis, sans toucher à l'adversaire de la bataille ; `null` : les Hishi. */
export const emblemeDe = (a: Aspect | null) => { const b = a && BLASONS[a]; return b ? `<svg class="mon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="${b.cerne ? 9.3 : 10}" fill="${b.fond}"${b.cerne ? ` stroke="${b.cerne}" stroke-width="1.2"` : ''}/>${b.mon}</svg>` : embleme(0); };
/** Emblème devant « Ton clan » et « Ton adversaire » : le même dessin simple que partout. Jamais le blason d'une vraie famille (26/12/2026 : l'ancien reprenait ceux des Takeda et des Mōri). */
export const emblemeTitre = (t: Player, px: number) => embleme(t).replace('class="mon"', `class="kamon" width="${px}" height="${px}"`);
/** Expérience : les étoiles gagnées seulement (4 au plus), leur titre et les points au survol ; rien sans étoile (Hervé, 27/12/2026). */
export const etoiles = (niveau: number, xp: number) => (niveau < 2 ? '' : `<span class="bxp" title="${TITRES[niveau - 1][0]}, ${xp} XP">${'★'.repeat(niveau - 1)}</span>`);
/** Chiffres du pion : texte nu, valeur puis abréviation (ATT, DÉF, DÉG… : choix d'Hervé, 22/12/2026) ; le mot entier au survol. */
export const ABREGE: Record<string, string> = { Attaque: 'ATT', 'Défense': 'DÉF', 'Dégâts': 'DÉG', Initiative: 'INI', Mouvement: 'MVT' };
export const chiffres = (l: [string | number, string, string?][]) => `<span class="bst">${l.map(([v, n, plus]) => `<span class="sst" title="${n}"><b>${v}${plus || ''}</b><small>${ABREGE[n] || n}</small></span>`).join('')}</span>`;
