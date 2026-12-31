/* Kenbu – la page standard des hommes du clan (choix A « La page à deux volets » d'Hervé, 31/12/2026) : tous les hommes à gauche, la fiche d'un seul à droite.
 * La même partout : « Les hommes » du carnet, composition du clan, départ au printemps, adieux, retraite.
 * La même case pour un homme partout ; choisi = la case entière en sépia ; la souris arrêtée sur un homme montre sa fiche, un clic choisit ou répond.
 * Les actions sont toujours des lignes sous sa vie : picto, mot, geste, prix. Chaque page garde ses propres `data-act`. */
import './fiche.css';
import * as S from '../engine/board';
import { caracteristiques, jauge, vie } from '../engine/gains';
import type { Member } from '../engine/campaign';
import { ABREGE } from './bandeau';
import { motArme, titreArme } from './armeTexte';
import { conval, esc, etoiles, histoire, por, titre } from './hommes';
import { kokuIcon, pansementIcon, rankIcon } from './pictos';
import { weaponPicto } from './weaponArt';

/** Ce qu'il faut d'un homme pour le montrer : ceux d'une composition n'ont encore ni expérience ni plaie. */
export type Homme = Pick<Member, 'type' | 'portrait' | 'name' | 'weapon'> & Partial<Pick<Member, 'xp' | 'wounds' | 'batailles' | 'neuf'>>;
const signe = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);
const complet = (m: Homme) => ({ ...m, xp: m.xp || 0, wounds: m.wounds || [] });
export const blesse = (m: Homme) => (m.wounds || []).some(w => w !== 'cicatrice' && w !== 'convalescence');

// ---------- à gauche ----------
/** Ce qui aide à choisir qui regarder : ses étoiles, sa vie, ses plaies. */
export const etat = (m: Homme, plus = '') => { const x = complet(m), n = conval(x as Member); return `${etoiles(x.xp)}<b>PV ${vie(x).pv}</b>${blesse(m) ? '<b class="hbl" title="Blessé"><i aria-hidden="true"></i><span>Blessé</span></b>' : ''}${n ? pansementIcon(18) : ''}${plus}`; };
export interface Case { /** clé de sa fiche, pour l'aperçu ; vide : page sans fiche */ cle: string; attrs?: string; on?: boolean; /** sa fiche est à droite, sans qu'il soit choisi */ vu?: boolean; pale?: boolean; /** toute la case est une réponse */ rep?: boolean; etat?: string; rang?: string; dit?: string; plus?: string }
/** La case d'un homme, la même sur toutes les pages. `pale` : on ne peut pas le choisir, mais sa fiche se lit. */
export const caseHomme = (m: Homme, o: Case) => `<button class="ho${o.on ? ' on' : ''}${o.vu ? ' vu' : ''}${o.pale ? ' non' : ''}${o.rep ? ' rep' : ''}" ${o.cle ? `data-vu="${o.cle}"` : ''} ${o.attrs || ''}${o.pale ? ' aria-disabled="true"' : ''}${o.on ? ' aria-current="true"' : ''}${o.dit ? ` title="${o.dit}"` : ''}>${por(m, 'cpor', o.plus)}<span class="hq"><b class="hn">${esc(m.name)}</b><span class="cr">${rankIcon(m.type, 13)}${o.rang || S.TYPES[m.type].name}</span><span class="het">${o.etat ?? etat(m)}</span></span></button>`;
export const caseLibre = '<div class="ho libre"><span class="hpor cpor"></span><span class="hq"><span class="cr">Place libre</span></span></div>';
/** Un groupe d'hommes : son titre, une note, ses cases sur `n` colonnes. `petit` : cases couchées ; `clair` : la feuille de ce qu'on est en train de composer. */
export const groupe = (cases: string[], n: number, o: { titre?: string; note?: string; cls?: string; vide?: string } = {}) => `<section class="gh ${o.cls || ''}">${o.titre ? `<h2>${o.titre}${o.note ? `<small>${o.note}</small>` : ''}</h2>` : ''}${cases.length ? `<div class="cgrille" style="--n:${n}">${cases.join('')}</div>` : `<p class="hrien">${o.vide || ''}</p>`}</section>`;
export const deuxVolets = (gauche: string, droite: string) => `<div class="cdeux"><div class="cgauche">${gauche}</div>${droite}</div>`;

/** L'en-tête des pages qui s'ouvrent seules : au-dessus du titre, d'où l'on vient (`avant`) ; dessous, une phrase. */
export const enTete = (o: { sceau?: string; avant?: string; titre: string; dit: string; droite?: string }) => `<div class="dxtete">${o.sceau || ''}<div>${o.avant ? `<small>${o.avant}</small>` : ''}<h1>${o.titre}</h1><p>${o.dit}</p></div>${o.droite ? `<span>${o.droite}</span>` : ''}</div>`;

// ---------- à droite ----------
/** Le chiffre final seul, rouge si une blessure le baisse, détail au survol ; `essai` = l'arme sous la souris, avec ce qu'elle changerait. */
export function chiffres(m0: Homme, essai?: S.WeaponKey): string {
  const m = complet(m0), avant = caracteristiques(m), arme = S.WEAPONS[m.weapon].name.toLowerCase();
  return caracteristiques(m, essai).map((k, i) => {
    const d = k.v - avant[i].v, detail = k.nom === 'Dégâts' ? `Donnés par l'arme : ${arme}` : `${k.base} de base${k.arme ? `, ${signe(k.arme)} avec l'arme (${arme})` : ''}${k.plaie ? `, ${signe(k.plaie)} à cause d'une blessure` : ''}`;
    return `<span class="ca${k.plaie ? ' bl' : ''}"><b>${k.v}${d ? `<i>${signe(d)}</i>` : ''}</b><small>${ABREGE[k.nom]}</small>${essai ? '' : `<span class="btip" role="tooltip"><b>${k.nom} ${k.v}</b>${detail}</span>`}</span>`;
  }).join('');
}
/** Une action, ou une remarque : picto, mot, geste. */
export const ligne = (ico: string, mot: string, g = '', cls = '', dit = '') => `<div class="cl ${cls}"><span class="ci">${ico}</span><span class="cm"${dit ? ` title="${dit}"` : ''}>${mot}</span>${g}</div>`;
/** Prix en koku : le chiffre et le picto, sans le mot (Hervé, 23/12/2026) ; l'infobulle du geste dit tout. */
export const prix = (n: number) => `<span class="px">${n}${kokuIcon(15)}</span>`;
/** Verbe souligné et prix, dans deux colonnes communes à toutes les lignes, avec son infobulle. `attrs` : ce que le clic fait. */
export const geste = (o: { attrs: string; verbe: string; prix?: number; titre: string; non?: string; cls?: string; /** ce que fait le geste, en une phrase */ dit?: string }) =>
  `<button class="cg ${o.cls || ''}" ${o.attrs} ${o.non ? 'disabled' : ''}><u>${o.verbe}</u>${o.prix ? prix(o.prix) : ''}<span class="btip" role="tooltip"><b>${o.titre}${o.prix ? ` : ${o.prix} koku` : ''}</b>${o.non || o.dit || ''}</span></button>`;
/** Les cinq armes, la sienne en sépia plein ; la souris sur une autre montre dans ses chiffres ce qu'elle changerait. */
export const cinqArmes = (m: Homme, attrs: (k: S.WeaponKey) => string, cher = false) => `<div class="cneuf"><div class="carmes" role="radiogroup" aria-label="Son arme">${S.WEAPON_KEYS.map(k => { const on = m.weapon === k, t = titreArme({ type: m.type, weapon: k }); return `<button class="wc${on ? ' on' : ''}" ${attrs(k)} data-wpn="${k}" role="radio" aria-checked="${on}" title="${t}" aria-label="${t}" ${!on && cher ? 'disabled' : ''}>${weaponPicto(k, 24)}</button>`; }).join('')}</div><span class="cr">${S.WEAPONS[m.weapon].name}${motArme(m) ? `, ${motArme(m).toLowerCase()}` : ''}</span></div>`;
export const batailles = (n = 0) => (n ? `${n} bataille${n > 1 ? 's' : ''} livrée${n > 1 ? 's' : ''}` : 'N\'a pas encore combattu');

/** La fiche d'un homme : qui il est, sa vie, puis ce qu'on peut faire pour lui (`actes`). `nom` : à la composition, un champ qu'on remplit. */
export function fiche(m0: Homme, o: { cle: string; rang?: string; nom?: string; plus?: string; situation?: string; coin?: string; actes?: string } = { cle: '' }): string {
  const m = complet(m0), J = jauge(m.xp), P = vie(m), seg = (n: number, k = '') => `<i class="${k}"></i>`.repeat(n);
  const avancee = J ? `<div class="gx"><span class="lib">XP</span><span class="seg" style="--n:${J.fait + J.reste}" title="Encore ${J.reste} XP pour la prochaine étoile">${seg(J.fait, 'v') + seg(J.reste)}<span class="but">★</span></span></div>` : '';
  // points de vie en lames d'armure, une par PV, de même largeur pour toutes les troupes : la longueur se compare ; en gris, ceux qu'enlève une blessure
  const pv = `<div class="gx vie"><span class="lib">PV</span><span class="lam" role="img" aria-label="${P.pv} points de vie" title="${P.pv} points de vie${P.perdus ? `, ${P.perdus} de moins à cause d'une blessure` : ''}">${seg(P.pv) + seg(P.perdus, 'p')}</span><b>${P.pv}</b></div>`;
  return `<aside class="ct" data-fiche="${o.cle}"${/^\d+$/.test(o.cle) ? ` data-cid="${o.cle}"` : ''}><div class="chaut">${por(m, 'cpor', o.plus)}<div class="cinf">${o.nom || `<span class="cn">${esc(m.name)}</span>`}
      <div class="crt"><span class="cr" title="${m.xp} XP">${rankIcon(m.type, 14)}${o.rang || S.TYPES[m.type].name}</span></div>${titre(m.xp)}${o.situation ? `<span class="csit">${o.situation}</span>` : ''}${pv}${avancee}</div></div>
    <div class="car">${chiffres(m)}</div><p class="cvie">${esc(histoire(m as Member))}</p>${o.actes ? `<div class="cac">${o.actes}</div>` : ''}${o.coin || ''}</aside>`;
}

// ---------- la souris ----------
/** La souris arrêtée sur une case montre sa fiche ; elle revient à l'homme choisi dès qu'on quitte les cases. Passer au-dessus sans s'arrêter ne change rien.
 * `garder` : la page n'a pas d'homme choisi (l'hiver, un clic fait partir) ; la dernière fiche montrée reste donc, pour qu'on puisse atteindre ses gestes. */
const REPOS = 90;
export function brancher(el: HTMLElement, lire: (cle: string) => { m: Homme; html: string } | null, garder: (cle: string) => boolean = () => false) {
  let t = 0, vraie: Element | null = null, clic = '';
  const laFiche = () => el.querySelector('.cdeux>.ct'), ou = (e: MouseEvent) => `${e.clientX},${e.clientY}`;
  const montrer = (cle: string) => {
    const f = laFiche(), x = f && (f as HTMLElement).dataset.fiche !== cle ? lire(cle) : null; if (!f || !x) return;
    const d = document.createElement('div'); d.innerHTML = x.html; const n = d.firstElementChild!;
    if (garder(cle)) el.querySelectorAll<HTMLElement>('[data-vu]').forEach(b => b.classList.toggle('vu', b.dataset.vu === cle));
    else { if (!f.classList.contains('apercu')) vraie = f; n.classList.add('apercu'); }
    f.replaceWith(n);
  };
  const rendre = () => { clearTimeout(t); const f = laFiche(); if (f?.classList.contains('apercu') && vraie) f.replaceWith(vraie); vraie = null; };
  el.addEventListener('click', e => { clearTimeout(t); clic = ou(e); }, true);
  el.addEventListener('pointermove', e => {
    if (ou(e) === clic) return; clic = ''; // la page vient de changer sous une souris immobile
    const b = (e.target as Element).closest<HTMLElement>('[data-vu]'); clearTimeout(t);
    if (b) t = window.setTimeout(() => { if (b.isConnected) montrer(b.dataset.vu!); }, REPOS);
    else if ((e.target as Element).closest('.ct')) rendre(); else t = window.setTimeout(rendre, REPOS);
  });
  el.addEventListener('pointerleave', rendre);
  el.addEventListener('focusin', e => { const b = (e.target as Element).closest<HTMLElement>('[data-vu]'); if (b?.matches(':focus-visible')) montrer(b.dataset.vu!); else if (!b) rendre(); });
  // la souris ou le clavier sur une autre arme : ce qu'elle changerait, avant de la prendre
  const essayer = (e: Event, sur: boolean) => {
    const b = (e.target as Element).closest<HTMLElement>('.ct .wc[data-wpn]'), f = b?.closest<HTMLElement>('.ct'), x = f && lire(f.dataset.fiche!), l = f?.querySelector('.car');
    if (x && l) l.innerHTML = chiffres(x.m, sur && b!.dataset.wpn !== x.m.weapon ? b!.dataset.wpn as S.WeaponKey : undefined);
  };
  for (const [ev, sur] of [['pointerover', true], ['pointerout', false], ['focusin', true], ['focusout', false]] as const) el.addEventListener(ev, e => essayer(e, sur));
}
