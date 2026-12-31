/* Kenbu – les hommes du clan (Hervé, 27/12/2026 : « pouvoir visualiser les hommes du clan systématiquement afin de s'y attacher ») :
 * les petits morceaux communs (portrait, rang, étoiles, titre, plaies), et la réponse où l'on désigne un homme.
 * La page elle-même, à deux volets, est dans fiche.ts. */
import './hommes.css';
import * as A from '../engine/annees';
import * as S from '../engine/board';
import type { Campaign, Member } from '../engine/campaign';
import { personnage } from '../engine/personnages';
import { portraitHtml } from './portraits';

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
export const por = (m: { type: S.UnitType; portrait?: number; name: string }, cls = '', plus = '') => `<span class="hpor ${cls}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 120, false, true)}${plus}</span>`;
/** Étoiles gagnées seulement, leur titre au survol ; rien sans étoile (Hervé, 27/12/2026). */
/** Répondre en désignant un homme : le même bouton que les autres réponses, toute la zone se remplit (Hervé, 30/12/2026 : tantôt la zone, tantôt le nom sous le portrait).
    Un seul homme possible : la zone entière est le bouton. Plusieurs : celui qu'on pointe remplit la zone et porte son nom en clair. */
export function reponseHommes(l: { cid: number; type: S.UnitType; portrait: number; name: string }[], titre: string, texte: string, plus: string, attrs: string, dit: (nom: string) => string): string {
  const homme = (m: typeof l[0]) => `${por(m)}<b>${esc(m.name)}</b><small>${S.TYPES[m.type].name}</small>`, geste = (m: typeof l[0]) => `${attrs} data-cid="${m.cid}" aria-label="${dit(esc(m.name))}"`;
  if (l.length === 1) return `<button class="hrep" ${geste(l[0])}><b>${titre}</b><span>${texte}</span>${plus}<span class="hparmi seul"><span class="hun">${homme(l[0])}</span></span></button>`;
  return `<div class="hrep qui"><b>${titre}</b><span>${texte} Lequel ?</span>${plus}<div class="hparmi">${l.map(m => `<button ${geste(m)}>${homme(m)}</button>`).join('')}</div></div>`;
}
export const etoiles = (xp: number) => { const n = S.level(xp) - 1; return n ? `<span class="et" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''}, ${S.TITRES[n][0]}" title="${S.TITRES[n][0]}">${'<i>★</i>'.repeat(n)}</span>` : ''; };
/** Titre d'un guerrier sur sa propre ligne : le mot français, le mot japonais en petit, puis ses étoiles ; rien sans étoile. */
export const titre = (xp: number) => { const [fr, jp] = S.TITRES[S.level(xp) - 1]; return fr ? `<span class="titre" title="${fr} (${jp})"><b>${fr}</b><small>${jp}</small>${etoiles(xp)}</span>` : ''; };
/** Combien de blessures soignées, pas encore guéries. */
export const conval = (m: Member) => m.wounds.filter(w => w === 'convalescence').length;
/** Un pansement et « −1 », l'explication au survol ; « Convalescent » se dit seulement d'un homme rentré à Mikawa (Hervé, 30/12/2026). */
export const ditSoin = (n: number) => `${n > 1 ? n + ' blessures soignées' : 'Blessure soignée'} : PV −${n} jusqu'à l'hiver`;
/** La vie d'un homme, telle que la galerie la raconte. */
export const histoire = (m: { type: S.UnitType; portrait: number }) => personnage(0, m.type, m.portrait).histoire;

/** Du plus haut rang au plus bas, puis du plus aguerri au plus jeune. */
export const parRang = (l: Member[]) => [...l].sort((a, b) => S.TYPES[b.type].cost - S.TYPES[a.type].cost || S.TYPE_KEYS.indexOf(a.type) - S.TYPE_KEYS.indexOf(b.type) || b.xp - a.xp);
/** L'homme qui part est-il le seul de sa troupe ? */
export const dernier = (c: Campaign, m: Member) => (A.hommes(c).filter(x => x.type === m.type).length < 2 ? `C'est ton seul ${S.TYPES[m.type].name.toLowerCase()}.` : '');
/** Ceux qui ne marchent pas avec l'armée, par groupe : un otage ou un homme en garde n'est jamais montré comme resté à Mikawa (Hervé, 28/12/2026). */
export function loinDeLArmee(c: Campaign): { titre: string; note?: string; hommes: Member[] }[] {
  const l = c.village || [], ot = parRang(l.filter(m => m.otage));
  return [{ titre: 'Retenus en otage', note: ot.length > 1 ? 'Ils reviennent l\'hiver' : 'Il revient l\'hiver', hommes: ot }, { titre: 'En garde au village', note: 'Il revient l\'hiver', hommes: parRang(l.filter(m => m.garde)) },
    { titre: 'À Mikawa', hommes: parRang(l.filter(m => !m.otage && !m.garde)) }].filter(g => g.hommes.length);
}
/** Où il est, sur sa fiche. */
export const absence = (m: Member) => (m.otage ? `En otage ${m.chez ? `chez le clan ${esc(m.chez)} ` : ''}jusqu'à l'hiver` : m.garde ? `En garde dans un village en ${esc(m.garde)} jusqu'à l'hiver` : m.repos ? 'À Mikawa, il se soigne jusqu\'à l\'hiver' : 'À Mikawa jusqu\'au printemps');
