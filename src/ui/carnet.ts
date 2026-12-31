/* Kenbu – « Des lieux et un seul carnet » (maquettes validées par Hervé, 29/12/2026) : morceaux communs à la carte, au camp, au village, à Mikawa et aux trois provinces.
 * Un lieu : une image, un bandeau en trois colonnes, deux gros boutons au milieu ; le sceau en fait toujours partir, « Le carnet » prépare.
 * Le carnet : une feuille de papier par-dessus le lieu, trois onglets en bas, « Fermer » en haut à droite. Rien ici ne lit l'écran. */
import './carnet.css';
import * as C from '../engine/campaign';
import * as S from '../engine/board';
import type { Campaign, Member } from '../engine/campaign';
import { aDonner } from '../engine/annees';
import { rankIcon, troupeIcon } from './pictos';
import { portraitHtml } from './portraits';
import { weaponPicto } from './weaponArt';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
export type Onglet = 'hommes' | 'armes' | 'chronique';
const LIVRE = '<svg viewBox="0 0 30 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M15 5C11 2 6 2 2 3.5V20c4-1.5 9-1.5 13 1.5C19 18.5 24 18.5 28 20V3.5C24 2 19 2 15 5zM15 5v16"/></svg>';
const SOIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C9 7 5 11 5 15.5a7 7 0 0 0 14 0C19 11 15 7 12 2z" fill="currentColor"/></svg>';
const PLACE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke-dasharray="3.4 2.57"/><path d="M12 7.5v9M7.5 12h9"/></svg>';

// ---------- le bandeau d'un lieu ----------
/** Le bandeau : à gauche les hommes ou ce qu'il reste à faire, au milieu les deux boutons, à droite le lieu choisi. */
export const bande = (gauche: string, centre: string, droite = '') => `<div class="cband cblieu"><div class="cbg">${gauche}</div><div class="cbc">${centre}</div><div class="cbd">${droite}</div></div>`;
export const boutonCarnet = () => `<button class="tcarnet" data-act="carnet">${LIVRE}<span>Le carnet</span></button>`;
/** Le sceau : il fait toujours partir d'ici. */
export const sceauPartir = (act: string, mot: string, data = '') => `<button class="go cbgo" data-act="${act}" ${data}>${mot}</button>`;
/** Blessures qui gênent encore : ni cicatrice, ni blessure déjà soignée. */
export const aSoigner = (m: Member) => m.wounds.some(w => w !== 'cicatrice' && w !== 'convalescence');
/** Kiba-musha assez aguerri pour devenir taishō. */
export const promouvable = (m: Member) => m.type === 'cavalier' && S.level(m.xp) >= C.PROMO_LEVEL;
/** Les hommes en marche, sur les deux cartes, où on ne les voit pas ; un clic ouvre leur page. */
export const enMarche = (c: Campaign) => `<div class="cbhommes"><i>En marche</i><div>${c.clan.map(m => `<button data-act="hommes" data-cid="${m.cid}" title="${esc(m.name)}. Un clic : le voir de près">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 56)}<b>${esc(m.name)}</b>${aSoigner(m) ? '<em class="cbal">Blessé</em>' : `<em>${rankIcon(m.type, 12)}</em>`}</button>`).join('')}</div></div>`;

// ---------- ce qu'il reste à faire ----------
export interface Tache { cle: 'taisho' | 'soigner' | 'place' | 'arme' | 'promouvoir'; n: number; mot: string; /** l'onglet où cela se fait */ onglet: Onglet; alerte?: boolean }
const MOTS = { taisho: ['taishō à nommer', 'taishō à nommer'], soigner: ['homme à soigner', 'hommes à soigner'], place: ['place libre', 'places libres'], arme: ['arme sans porteur', 'armes sans porteur'], promouvoir: ['homme à promouvoir', 'hommes à promouvoir'] } as const;
/** Des nombres et des mots simples, sans aucun nom (choix A d'Hervé, 29/12/2026) ; ce qui vaut zéro n'est pas montré. */
export function aFaire(c: Campaign): Tache[] {
  const t = (cle: Tache['cle'], n: number, onglet: Onglet = 'hommes', alerte = false): Tache[] => (n > 0 ? [{ cle, n, mot: MOTS[cle][n > 1 ? 1 : 0], onglet, ...(alerte ? { alerte } : {}) }] : []);
  if (c.hiver) return t('arme', aDonner(c).length, 'armes');
  if (C.sansTaisho(c)) return t('taisho', 1, 'hommes', true);
  const libres = Math.max(0, C.nextCap(c) - C.clanPoints(c));
  return [...t('soigner', c.clan.filter(aSoigner).length, 'hommes', true), ...t('place', libres),
    ...t('promouvoir', libres > 0 && c.koku >= C.PRICES.promotion ? c.clan.filter(promouvable).length : 0)];
}
const PICTO: Record<Tache['cle'], () => string> = { taisho: () => troupeIcon('roi', 26), soigner: () => SOIN, place: () => PLACE, arme: () => weaponPicto('katana', 26), promouvoir: () => rankIcon('roi', 20) };
export const taches = (c: Campaign) => { const l = aFaire(c); return l.length ? `<div class="cbfaire">${l.map(t => `<button data-act="carnet" data-o="${t.onglet}" data-t="${t.cle}"${t.alerte ? ' class="cbal"' : ''}><i>${PICTO[t.cle]()}</i><b>${t.n}</b><span>${t.mot}</span></button>`).join('')}</div>` : ''; };

// ---------- le carnet ----------
const ONGLETS: [Onglet, string][] = [['hommes', 'Les hommes'], ['armes', 'Les armes'], ['chronique', 'La chronique du clan']];
/** « Les trois provinces » n'ont ni armes qui se transmettent, ni chronique : le carnet n'y a qu'une page. */
export const onglets = (c: Campaign) => (c.genre ? ONGLETS.slice(0, 1) : ONGLETS);
/** La feuille : `droite` porte ce qu'on peut dépenser sur cette page, et rien d'autre. */
export function cadreCarnet(c: Campaign, o: Onglet, droite: string, corps: string, fermer = 'Fermer'): string {
  const l = onglets(c);
  return `<div class="lvtete"><h1>${ONGLETS.find(x => x[0] === o)![1]}</h1>${droite}<button class="lvlien" data-act="carnetFermer">${fermer}</button></div><div class="lvcorps lv-${o}">${corps}</div>${l.length > 1 ? `<nav class="lvnav" aria-label="Pages du carnet">${l.map(([k, n]) => `<button data-act="onglet" data-o="${k}"${k === o ? ' class="on" aria-current="page"' : ''}>${n}</button>`).join('')}</nav>` : ''}`;
}
/** Ceux qui ne marchent pas avec l'armée : au bas des hommes. */
export function loinDeLArmee(c: Campaign): string {
  const l = c.village || []; if (!l.length) return '';
  return `<div class="lvloin"><b>Loin de l'armée</b>${l.map(m => `<button data-act="hommes" data-cid="${m.cid}" title="${esc(m.name)}. Un clic : le voir de près">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 72, false, true)}<span><b>${esc(m.name)}</b><small>${m.otage ? 'En otage jusqu\'à l\'hiver' : m.garde ? 'En garde au village jusqu\'à l\'hiver' : m.repos ? 'À Mikawa, il se soigne' : 'À Mikawa'}</small></span></button>`).join('')}</div>`;
}
