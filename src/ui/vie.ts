/* Kenbu – la vie d'un homme du clan, lisible depuis tous les écrans (demande d'Hervé, 30/12/2026) : la souris s'arrête sur son portrait, un petit papier la raconte.
 * Un seul geste partout, branché une fois pour toutes : `portraitHtml` marque chaque homme du clan qui a un nom (`data-vie`), un nouvel écran n'a donc rien à faire.
 * Le papier ne prend aucun clic et part au moindre geste. Il reprend la bulle d'aide de l'endroit, pour qu'il n'y en ait jamais deux l'une sur l'autre.
 * Jamais dans la file de l'arène : la souris y montre déjà où l'homme peut aller, et le papier couvrirait les cases ; un clic l'y met dans la fiche, à côté, où sa vie se lit. */
import './vie.css';
import { TYPES, type UnitType } from '../engine/board';
import { personnage } from '../engine/personnages';
import { ARRET } from './survolCase';

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
/** Ce que la bulle d'aide disait de plus que le papier : ni son nom, ni sa vie. */
export function reste(titre: string, nom: string, vie: string): string {
  if (titre === vie) return '';
  const r = (titre.startsWith(nom) ? titre.slice(nom.length) : titre).replace(/^[\s.,:;·]+/, '');
  return r.charAt(0).toUpperCase() + r.slice(1);
}
/** Place du papier : sous l'homme, sinon au-dessus ; toujours entier à l'écran. */
export function placer(h: { left: number; right: number; top: number; bottom: number }, w: number, ht: number, W: number, H: number): { x: number; y: number } {
  const bas = h.bottom + 8, haut = h.top - 8 - ht, x = Math.max(8, Math.min(W - w - 8, (h.left + h.right - w) / 2));
  if (bas + ht <= H - 8) return { x, y: bas };
  if (haut >= 8) return { x, y: haut };
  // ni dessous ni dessus : à côté
  return { x: h.right + 8 + w <= W - 8 ? h.right + 8 : Math.max(8, h.left - 8 - w), y: Math.max(8, Math.min(H - ht - 8, h.top)) };
}

let papier: HTMLElement | null = null, sur: Element | null = null, minuteur = 0, veille = 0, bulles: [Element, string][] = [], touche: { x: number; y: number } | null = null;
/** L'homme sous la souris : son portrait, ou le bouton qui ne montre que lui (portrait et nom). */
function homme(cible: Element): { hote: Element; por: HTMLElement } | null {
  if (cible.closest('.fpart,[data-vu]')) return null; // la page standard montre déjà sa fiche entière à droite (fiche.ts)
  const direct = cible.closest<HTMLElement>('[data-vie]'), b = cible.closest('.bvisage,.bvoir')?.parentElement || cible.closest('button');
  const dans = b ? b.querySelectorAll<HTMLElement>('[data-vie]') : [], por = dans.length === 1 ? dans[0] : direct;
  return por ? { hote: b && dans.length === 1 ? b : por, por } : null;
}
function effacer() {
  clearTimeout(minuteur); clearInterval(veille); sur = null; if (papier) { papier.hidden = true; papier.innerHTML = ''; }
  bulles.forEach(([e, t]) => { if (!e.hasAttribute('title')) e.setAttribute('title', t); }); bulles = [];
}
function montrer(hote: Element, por: HTMLElement) {
  if (!hote.isConnected) { effacer(); return; }
  const [type, n] = por.dataset.vie!.split('.') as [UnitType, string], nom = por.dataset.nom!, vie = personnage(0, type, +n)?.histoire; if (!vie) return;
  const page = [...document.body.children].find(e => e.contains(por)) as HTMLElement | undefined; if ((page || document.body).innerText.includes(vie)) return; // déjà écrite sur cette page (pas sur celle qu'elle recouvre) (sa fiche, la galerie)
  for (let e: Element | null = por; e && e !== hote.parentElement?.parentElement; e = e.parentElement) if (e.hasAttribute('title')) bulles.push([e, e.getAttribute('title')!]);
  hote.querySelectorAll(':is(.bvisage,.bvoir)[title]').forEach(e => bulles.push([e, e.getAttribute('title')!]));
  bulles.forEach(([e]) => e.removeAttribute('title'));
  const aide = [...new Set(bulles.map(([, t]) => reste(t, nom, vie)))].filter(Boolean);
  if (!papier) { papier = document.createElement('div'); papier.id = 'viepapier'; papier.setAttribute('role', 'tooltip'); document.body.append(papier); }
  papier.innerHTML = `<b>${esc(nom)}</b><small>${TYPES[type].long}</small><p>${esc(vie)}</p>${aide.map(t => `<em>${esc(t)}</em>`).join('')}`;
  papier.hidden = false;
  const p = placer(hote.getBoundingClientRect(), papier.offsetWidth, papier.offsetHeight, innerWidth, innerHeight);
  papier.style.left = p.x + 'px'; papier.style.top = p.y + 'px';
  veille = window.setInterval(() => { if (!hote.isConnected || !hote.getClientRects().length) effacer(); }, 150); // l'écran a changé sous la souris
}
function viser(cible: EventTarget | null) {
  const h = cible instanceof Element ? homme(cible) : null;
  if (h && h.hote === sur) return;
  effacer(); if (!h) return;
  sur = h.hote; minuteur = window.setTimeout(() => montrer(h.hote, h.por), ARRET);
}
/** À appeler une fois, au démarrage. */
export function viesAuSurvol() {
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || e.buttons) return;
    // juste après un clic, l'homme choisi reste visible : le papier ne revient que si la souris repart
    if (touche && Math.hypot(e.clientX - touche.x, e.clientY - touche.y) < 6) return;
    touche = null; viser(e.target);
  }, { capture: true, passive: true });
  document.addEventListener('focusin', e => { if (e.target instanceof Element && e.target.matches(':focus-visible')) viser(e.target); });
  window.addEventListener('pointerdown', e => { touche = { x: e.clientX, y: e.clientY }; effacer(); }, { capture: true, passive: true });
  ['wheel', 'keydown', 'blur', 'resize'].forEach(n => window.addEventListener(n, effacer, { capture: true, passive: true }));
  document.documentElement.addEventListener('pointerleave', effacer);
}
