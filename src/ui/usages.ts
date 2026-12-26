/* Usages du temps des samouraïs (Hervé, 26/12/2026 ; textes et moments dans src/engine/usages.ts) : discrets, pour qui veut en savoir plus.
 * Une petite ligne soulignée au bas du papier, « Au temps des samouraïs : la corde qui se mange » : rien ne s'ouvre tout seul, rien n'est à fermer. Un clic montre la note,
 * le clic suivant, n'importe où, la fait partir et compte normalement. Toutes celles qu'on a croisées, lues ou non, se retrouvent dans la page du même nom, au menu.
 * Aucun réglage pour les masquer (Hervé, 26/12/2026 au soir) : personne n'est obligé de les lire. */
import './usages.css';
import { USAGES, type Usage, type UsageKey } from '../engine/usages';

const CLE = 'kenbu.usages.v1';
/** Le même nom partout : menu, page et petite ligne. */
export const TITRE = 'Au temps des samouraïs';
interface Garde { vus: UsageKey[] }
function lire(): Garde { try { const g = JSON.parse(localStorage.getItem(CLE) || 'null') as Garde | null; return g && Array.isArray(g.vus) ? g : { vus: [] }; } catch { return { vus: [] }; } }
function garder(g: Garde) { try { localStorage.setItem(CLE, JSON.stringify(g)); } catch { /* stockage indisponible : on continue sans */ } }
/** Notes déjà croisées, dans n'importe quelle campagne, dans l'ordre de la page. */
export const usagesVus = () => { const { vus } = lire(); return USAGES.filter(u => vus.includes(u.cle)); };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Espaces insécables : jamais un signe seul en début de ligne. */
const fr = (s: string) => esc(s).replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

// ---------- la petite ligne et sa note ----------
export function poserLigne(la: Element | null, u: Usage) {
  if (!la) return;
  const { vus } = lire(); if (!vus.includes(u.cle)) garder({ vus: [...vus, u.cle] });
  la.insertAdjacentHTML('beforeend', `<button class="usage" data-act="usage" data-usage="${u.cle}" aria-expanded="false">${TITRE}\u00a0: ${u.titre.charAt(0).toLowerCase() + u.titre.slice(1)}</button>`);
}
let note: HTMLElement | null = null, ligne: HTMLElement | null = null;
export function retirerNote() {
  if (!note) return;
  note.remove(); note = null; ligne?.setAttribute('aria-expanded', 'false'); ligne = null;
  document.removeEventListener('pointerdown', dehors, true); document.removeEventListener('keydown', touche, true);
}
/** Un clic ailleurs fait partir la note sans rien bloquer ; sur la ligne elle-même, c'est `ouvrirNote` qui la referme. */
function dehors(e: Event) { if (!ligne?.contains(e.target as Node)) retirerNote(); }
function touche(e: KeyboardEvent) { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); retirerNote(); }
export function ouvrirNote(b: HTMLElement) {
  if (note) { retirerNote(); return; }
  const u = USAGES.find(x => x.cle === b.dataset.usage)!, q = b.getBoundingClientRect();
  note = document.createElement('div'); note.className = 'unote'; note.setAttribute('role', 'status');
  note.innerHTML = `<h3>${u.titre}</h3><p>${fr(u.texte)}</p>`;
  document.getElementById('campagne')!.append(note);
  note.style.left = `${Math.max(12, Math.min(q.left - 22, innerWidth - note.offsetWidth - 12))}px`; note.style.bottom = `${innerHeight - q.top + 8}px`;
  ligne = b; b.setAttribute('aria-expanded', 'true');
  document.addEventListener('pointerdown', dehors, true); document.addEventListener('keydown', touche, true);
}

// ---------- la page du menu ----------
let page: HTMLElement | null = null, liste: Usage[] = [], choisi = 0, retour: string | null = null;
function fiche() {
  const u = liste[choisi];
  page!.querySelectorAll<HTMLElement>('[data-u]').forEach((b, i) => { b.classList.toggle('on', i === choisi); b.setAttribute('aria-pressed', String(i === choisi)); });
  page!.querySelector('.usfiche')!.innerHTML = `<span class="kj" aria-hidden="true">${u.kanji}</span><h1>${u.titre}</h1><p>${fr(u.texte)}</p>`;
}
function choisir(i: number) { if (i !== choisi) { choisi = i; fiche(); } }
function fermer() {
  if (!page) return;
  page.remove(); page = null; document.removeEventListener('keydown', clavier, true);
  if (retour) document.querySelector<HTMLElement>(retour)?.focus();
}
/** Clavier : les flèches passent d'une note à l'autre, Échap ferme ; rien n'arrive au jeu derrière. */
function clavier(e: KeyboardEvent) {
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
  const pas = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!pas) return;
  e.preventDefault(); choisir((choisi + pas + liste.length) % liste.length); page!.querySelector<HTMLElement>('[data-u].on')!.focus();
}
/** `origine` : le bouton cliqué, à qui on rend la main en fermant ; `toutes` : même celles qu'on n'a pas croisées (atelier, F9). */
export function ouvrirUsages(origine?: string, toutes = false) {
  if (page) return;
  liste = toutes ? USAGES : usagesVus(); if (!liste.length) return;
  choisi = 0; retour = origine || null; const reste = USAGES.length - liste.length;
  page = document.createElement('div'); page.id = 'usages'; page.className = 'depart';
  page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', TITRE);
  page.innerHTML = `<div class="usliste"><h2>${TITRE}</h2>${liste.map((u, i) => `<button data-u="${i}">${u.titre}</button>`).join('')}${reste ? `<p>${reste > 1 ? `${reste} autres se rencontrent` : 'Un autre se rencontre'} en campagne.</p>` : ''}</div><div class="usfiche" aria-live="polite"></div><button class="usfermer" data-fermer>Fermer</button>`;
  page.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-u],[data-fermer]'); if (!b) return;
    if (b.dataset.fermer !== undefined) fermer(); else choisir(+b.dataset.u!);
  });
  document.addEventListener('keydown', clavier, true);
  document.body.append(page); fiche(); page.querySelector<HTMLElement>('[data-u].on')!.focus({ preventScroll: true });
}
