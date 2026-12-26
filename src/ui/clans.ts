/* « Les clans » (choix B « La carte des clans » d'Hervé, 26/12/2026, avec la bannière du clan en plus) : à gauche, la carte ancienne où chaque clan
 * est posé sur sa terre ; à droite, la bannière du clan choisi, son histoire et ses seigneurs (Hishi : Kamon, puis les taishō qu'on peut choisir). Ouverte depuis le menu principal ; rien à décider, donc aucun sceau. */
import './clans.css';
import { CLANS_DU_JEU } from '../engine/clansHistoires';
import { KAMON, personnage, reserve } from '../engine/personnages';
import imgCarte from '../assets/campagne/carte.webp';
import hishi from '../assets/clans/hishi.webp';
import mitsuboshi from '../assets/clans/mitsuboshi.webp';
import kurogane from '../assets/clans/kurogane.webp';
import yukishiro from '../assets/clans/yukishiro.webp';
import { emblemeDe } from './bandeau';
import { aspectDe, BLASONS, ZONE } from './blason';
import { portraitHtml } from './portraits';
import { lisse, TERRES } from './provinces';

const BANNIERES: Record<string, string> = { Hishi: hishi, Mitsuboshi: mitsuboshi, Kurogane: kurogane, Yukishiro: yukishiro };
/** Partie de la carte toujours montrée en entier : les quatre terres et un peu de pays autour, en pixels de l'image (2000 × 1125). */
const VUE = { x: 596, y: 170, w: 830, h: 730 }, IMG = { w: 2000, h: 1125 };
export function cadrageClans(W: number, H: number) {
  const k = Math.max(Math.min(W / VUE.w, H / VUE.h), H / IMG.h), borne = (v: number, max: number) => Math.max(0, Math.min(max, v));
  return { k, x: borne(VUE.x - (W / k - VUE.w) / 2, IMG.w - W / k), y: borne(VUE.y - (H / k - VUE.h) / 2, IMG.h - H / k) };
}
const blason = (nom: string) => (nom === 'Hishi' ? null : aspectDe(nom));
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

let page: HTMLElement | null = null, choisi = 0, retour: string | null = null;

function carte() {
  const el = page!.querySelector<HTMLElement>('.clcarte')!, W = el.clientWidth, H = el.clientHeight, v = cadrageClans(W, H), X = ([x, y]: [number, number]): [number, number] => [(x - v.x) * v.k, (y - v.y) * v.k];
  const terres = CLANS_DU_JEU.map((c, i) => {
    const b = blason(c.nom), fond = b ? BLASONS[b].zone : ZONE[0], neige = b === 'yukishiro', d = lisse(TERRES[c.province].bord.map(X));
    return `<g class="terre" data-clan="${i}" filter="url(#clbord)"><path class="lavis${neige ? ' neige' : ''}" d="${d}" fill="${fond}"/><path class="trait" d="${d}" stroke="${neige ? BLASONS.yukishiro.cerne : fond}"/></g>`;
  }).join('');
  const noms = CLANS_DU_JEU.map((c, i) => { const [x, y] = X(TERRES[c.province].nom); return `<button class="clnom" data-clan="${i}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"><b>${emblemeDe(blason(c.nom))}${c.nom}</b><span>${c.province}</span></button>`; }).join('');
  el.innerHTML = `<div class="clfondu"><img src="${imgCarte}" alt="" style="left:${(-v.x * v.k).toFixed(1)}px;top:${(-v.y * v.k).toFixed(1)}px;width:${(IMG.w * v.k).toFixed(1)}px">
    <svg width="${W}" height="${H}" aria-hidden="true"><defs><filter id="clbord" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${(20 * v.k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/></filter></defs>${terres}</svg></div>${noms}`;
  marquer();
}
function marquer() {
  page!.querySelectorAll<HTMLElement>('.clcarte [data-clan]').forEach(e => { const on = +e.dataset.clan! === choisi; e.classList.toggle('on', on); if (e.tagName === 'BUTTON') e.setAttribute('aria-pressed', String(on)); });
}
function fiche() {
  const c = CLANS_DU_JEU[choisi], owner = c.nom === 'Hishi' ? 0 : 1;
  const seigneurs = [...(owner ? [] : [KAMON]), ...reserve(owner, 'roi', c.nom)].map(n => `<div><span class="dpor">${portraitHtml({ owner, type: 'roi', portrait: n }, 128, false, true)}</span><b>${personnage(owner, 'roi', n).nom}</b></div>`).join('');
  page!.style.setProperty('--clan', owner ? BLASONS[aspectDe(c.nom)].papier : '#8f4536');
  page!.querySelector('.clban')!.innerHTML = `<img src="${BANNIERES[c.nom]}" alt="Bannière du clan ${c.nom} : ${c.embleme}">`;
  page!.querySelector('.clfiche')!.innerHTML = `<p class="cllieu">${c.province} <span class="kj">${c.kanji}</span></p><h1>${c.nom}, ${c.embleme}</h1>
    <div class="clhist">${c.histoire.map(p => `<p>${esc(p)}</p>`).join('')}</div><h2>${owner ? 'Ses seigneurs' : 'Son seigneur et ses taishō'}</h2><div class="clsei">${seigneurs}</div>`;
}
function choisir(i: number) { if (i === choisi) return; choisi = i; marquer(); fiche(); }
function fermer() {
  if (!page) return;
  page.remove(); page = null; document.removeEventListener('keydown', touche, true); removeEventListener('resize', carte);
  if (retour) document.querySelector<HTMLElement>(retour)?.focus();
}
/** Clavier : les flèches passent d'un clan à l'autre, Échap ferme ; rien n'arrive au jeu derrière. */
function touche(e: KeyboardEvent) {
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
  const pas = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!pas) return;
  e.preventDefault(); choisir((choisi + pas + CLANS_DU_JEU.length) % CLANS_DU_JEU.length); page!.querySelector<HTMLElement>('.clnom.on')!.focus();
}
/** `origine` : le bouton cliqué, à qui on rend la main en fermant. */
export function ouvrirClans(origine?: string) {
  if (page) return;
  choisi = 0; retour = origine || null;
  page = document.createElement('div'); page.id = 'clans'; page.className = 'depart';
  page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Les clans');
  page.innerHTML = '<div class="clcarte"></div><div class="clban"></div><div class="clfiche" aria-live="polite"></div><button class="clfermer" data-fermer>Fermer</button>';
  page.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-clan],[data-fermer]'); if (!b) return;
    if (b.dataset.fermer !== undefined) fermer(); else choisir(+b.dataset.clan!);
  });
  document.addEventListener('keydown', touche, true); addEventListener('resize', carte);
  document.body.append(page); carte(); fiche(); page.querySelector<HTMLElement>('.clnom.on')!.focus({ preventScroll: true });
}
