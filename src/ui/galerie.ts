/* « La galerie » (maquette A choisie par Hervé, 23/12/2026) : la page d'un guerrier. À gauche son grand portrait, son nom (modifiable) et son histoire ;
 * à droite tous les visages de son rang. Ouverte d'un clic sur un portrait, à la composition du clan et au camp pour une recrue.
 * La page se pose par-dessus l'écran et ne connaît pas le jeu : elle rend le visage ou le nom choisi à celui qui l'a ouverte. */
import './galerie.css';
import { TYPES, type Player, type UnitType } from '../engine/board';
import { NAME_MAX } from '../engine/names';
import { cleVisage, personnage, reserve, secours } from '../engine/personnages';
import { rankIcon } from './pictos';
import { portraitHtml } from './portraits';
import { dehors } from './dehors';

export interface Galerie {
  owner: Player; type: UnitType;
  /** état actuel du guerrier, relu après chaque choix */
  lire(): { name: string; portrait: number };
  /** visages déjà pris (clé du personnage) et la raison, montrée au survol */
  pris: Map<string, string>;
  visage(portrait: number): void;
  /** renvoie la raison du refus, ou une chaîne vide */
  nom(n: string): string;
  fermer(): void;
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const CRAYON = '<svg class="crayon" viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="M2.5 13.5l.8-3L10.8 3l2.2 2.2-7.5 7.5z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
/** Bouton posé sur un portrait : ouvre la galerie ; un petit crayon dit que le visage se choisit. */
export const boutonVisage = (attr: string, nom: string) => `<button class="bvisage" ${attr} title="Un clic : choisir son visage" aria-label="Choisir le visage de ${esc(nom)}">${CRAYON}</button>`;

let page: HTMLElement | null = null, ouverte: Galerie | null = null, refus = '', retour: string | null = null;

function dessiner() {
  const o = ouverte!, { name, portrait } = o.lire(), T = TYPES[o.type], por = (n: number, taille: number) => `<span class="dpor">${portraitHtml({ owner: o.owner, type: o.type, portrait: n }, taille, false, true)}</span>`;
  // les hommes de sa troupe ; ceux de secours seulement s'il en porte déjà un, ou si plus aucun n'est libre
  const siens = reserve(o.owner, o.type), libre = siens.some(n => n !== portrait && !o.pris.has(cleVisage(o.owner, o.type, n)));
  const visages = (libre && siens.includes(portrait) ? siens : [...siens, ...secours(o.type)]).map(n => {
    const p = personnage(o.owner, o.type, n), on = n === portrait, raison = on ? '' : o.pris.get(cleVisage(o.owner, o.type, n)) || '';
    return `<button class="vis${on ? ' on' : ''}${raison ? ' pris' : ''}" data-n="${n}" role="radio" aria-checked="${on}" ${raison ? 'disabled' : ''} title="${esc(raison || p.histoire)}">${por(n, 120)}<b>${p.nom}</b></button>`;
  }).join('');
  page!.innerHTML = `<div class="dfond"></div><div class="dpage"><div class="dreg un">${por(portrait, 400)}
      <label class="gnom"><span class="gn" data-v="${esc(name)}"><input class="nmin" value="${esc(name)}" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" title="Changer le nom" aria-label="Nom du ${T.name.toLowerCase()} (3 à 6 lettres)"></span>${CRAYON}</label>
      <span class="drang">${rankIcon(o.type, 15)}${T.name}</span><p class="recit">${esc(personnage(o.owner, o.type, portrait).histoire)}</p></div>
    <div class="dclan"><div class="dtete"><h3 id="galTitre">Choisis son visage</h3></div><div class="gal g-${o.type}" role="radiogroup" aria-labelledby="galTitre">${visages}</div></div>
    <div class="dpied">${refus ? `<span class="manque" role="alert">${esc(refus)}</span>` : ''}<button data-fermer>Retour au clan</button></div></div>`;
}
function fermer() {
  if (!page) return;
  const o = ouverte!, r = retour; page.remove(); page = ouverte = null; document.removeEventListener('keydown', touche, true); o.fermer();
  if (r) document.querySelector<HTMLElement>(r)?.focus();
}
/** Nom tapé, enregistré avant de choisir un autre visage ou de fermer ; vrai s'il est accepté. */
function garderNom(): boolean {
  const i = page!.querySelector<HTMLInputElement>('.nmin')!; if (i.value === ouverte!.lire().name) { refus = ''; return true; }
  refus = ouverte!.nom(i.value); return !refus;
}
/** Clavier, tant que la page est ouverte (même si rien n'y est sélectionné) : les touches du jeu ne jouent pas derrière. */
function touche(e: KeyboardEvent) {
  const t = e.target as HTMLElement, saisie = !!t.matches?.('.nmin'); e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); if (saisie) t.blur(); fermer(); }
  else if (e.key === 'Enter' && saisie) t.blur();
  else if (!saisie && /^Arrow(Left|Right)$/.test(e.key)) { // d'un visage libre au suivant
    const L = [...page!.querySelectorAll<HTMLElement>('.vis:not(:disabled)')], k = L.indexOf(document.activeElement as HTMLElement); if (k < 0) return;
    e.preventDefault(); L[(k + (e.key === 'ArrowRight' ? 1 : L.length - 1)) % L.length].focus();
  }
}
/** `origine` : le bouton cliqué, à qui on rend la main en fermant. */
export function ouvrirGalerie(o: Galerie, origine?: string) {
  page?.remove(); ouverte = o; refus = ''; retour = origine || null;
  page = document.createElement('div'); page.id = 'galerie'; page.className = 'depart';
  page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Choisir le visage d\'un guerrier');
  page.addEventListener('click', e => {
    if (dehors(e, '.dpage')) { fermer(); return; }
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
    if (b.dataset.fermer !== undefined) { fermer(); return; }
    if (b.dataset.n === undefined) return;
    ouverte!.visage(+b.dataset.n); refus = ''; dessiner(); page!.querySelector<HTMLElement>('.vis.on')?.focus();
  });
  page.addEventListener('input', e => { const i = e.target as HTMLInputElement; if (i.matches('.nmin')) i.parentElement!.dataset.v = i.value; }); // la largeur suit le nom, le crayon reste contre lui
  page.addEventListener('change', e => { const i = e.target as HTMLInputElement; if (!i.matches('.nmin')) return; garderNom(); setTimeout(() => { if (page && i.isConnected) majNom(i); }); }); // page redessinée entre-temps : rien à refaire
  document.addEventListener('keydown', touche, true);
  document.body.append(page); dessiner(); page.querySelector<HTMLElement>('.vis.on')?.focus({ preventScroll: true });
}
/** Après un nom accepté ou refusé : le nom et la raison seulement, sans redessiner les boutons sous le clic en cours. */
function majNom(i: HTMLInputElement) {
  if (document.activeElement !== i) i.value = i.parentElement!.dataset.v = ouverte!.lire().name;
  const pied = page!.querySelector('.dpied')!; pied.querySelector('.manque')?.remove();
  if (refus) pied.insertAdjacentHTML('afterbegin', `<span class="manque" role="alert">${esc(refus)}</span>`);
}
