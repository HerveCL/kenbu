/** L'ouverture du jeu, « L'hiver d'avant » (Hervé, 26/12/2026) : au premier lancement seulement, puis à revoir depuis le menu principal.
 *  L'image, la voix japonaise et le gong du titre sont un seul film sans texte (recette : kenbu/sources/introduction/recette/ du dossier du projet) ; les phrases sont écrites par-dessus, à l'heure du film :
 *  elles seules se traduisent, la voix reste en japonais dans toutes les langues. Un clic ou une touche passe tout.
 *  Textes acceptés par Hervé : ne rien y changer sans son accord. */
import './ouverture.css';
import film from '../assets/ouverture/ouverture.webm?url&no-inline';
import planches from '../assets/ouverture/planches.webp?url&no-inline';
import titre from '../assets/accueil/titre-kenbu.svg';

/** Une phrase : début et fin (secondes du film), rang dans l'empilement de la première scène. */
export interface Phrase { a: number; b: number; html: string; cls?: string }
export const PHRASES: Phrase[] = [
  { a: 1, b: 4.6, html: 'Japon, XVI<sup>e</sup> siècle.', cls: 'epoque' },
  { a: 5.4, b: 15.6, html: 'Mon nom est Fujikawa Kamon.', cls: 'l1' },
  { a: 8.2, b: 15.6, html: 'Je dirige le clan Hishi.', cls: 'l2' },
  { a: 10.9, b: 15.6, html: 'Le shogun nous a confié la province de Mikawa.', cls: 'l3' },
  { a: 17, b: 25.7, html: 'Chaque automne, je lui envoie une part de notre riz.<br>Cette année encore, elle est arrivée au jour dit.' },
  { a: 27.1, b: 31, html: 'Mes samouraïs ont passé l\'hiver au village.' },
  { a: 32.5, b: 40.5, html: 'On a recousu le losange du clan sur leurs manches.<br>Tous ceux qui me servent le portent.' },
  { a: 41.3, b: 51, html: 'La neige fond depuis trois jours. Des hommes en armes montent vers ma maison.<br>Je n\'ai invité personne.' },
  { a: 52.9, b: 99, html: `<img src="${titre}" alt="剣舞">`, cls: 'kanji' },
  { a: 54.5, b: 99, html: '<b>Kenbu</b>La Guerre des clans', cls: 'titre' },
];
/** Début de chaque image fixe (joueur qui demande moins de mouvements) : carte, riz, village, manche, colonne, colonne sous le titre. */
export const PLANS = [0, 16.7, 26.4, 31.7, 40.8, 52.2];
/** Fin du film (s). */
export const FIN = 60;
const doux = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
/** Une phrase paraît en 0,8 s et s'efface en 0,6 s ; d'un coup si le joueur demande moins de mouvements. */
export const presence = (p: Phrase, t: number, calme = false) => calme ? +(t >= p.a && t < p.b) : doux((t - p.a) / .8) * doux((p.b - t) / .6);
export const planA = (t: number) => PLANS.reduce((n, a, i) => t >= a ? i : n, 0);

const CLE = 'kenbu.ouverture.v1';
/** Navigation privée : rien ne se retient, l'ouverture reviendrait à chaque fois ; on ne la montre donc pas. */
export const dejaVue = () => { try { return !!localStorage.getItem(CLE); } catch { return true; } };
const vue = () => { try { localStorage.setItem(CLE, '1'); } catch { /* navigation privée */ } };

/** Attente au plus longue sans rien recevoir (réseau coupé), comptée image par image pour qu'un ordinateur figé un moment ne la dépasse pas : on va au menu, et l'ouverture reviendra au prochain lancement. */
const PATIENCE_MS = 12000;
let enCours = false;
export function jouerOuverture(volume: number): void {
  if (enCours) return; enCours = true;
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches, petit = matchMedia('(max-width:1099px),(max-height:599px)');
  const el = document.createElement('div'); el.id = 'ouverture'; el.className = 'ouverture' + (calme ? ' calme' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ouverture du jeu');
  el.innerHTML = `<div class="ouvimg">${calme ? `<i style="background-image:url(${planches})"></i>` : ''}<video src="${film}" preload="auto" playsinline disablepictureinpicture></video></div>
    ${PHRASES.map(p => `<p class="${p.cls || ''}" style="opacity:0">${p.html}</p>`).join('')}<span class="ouvpasser">Un clic pour passer</span><span class="ouvdebut" hidden>Clique pour commencer</span>`;
  const v = el.querySelector('video')!, textes = [...el.querySelectorAll('p')], fixe = el.querySelector<HTMLElement>('.ouvimg i'), debut = el.querySelector<HTMLElement>('.ouvdebut')!, passer = el.querySelector<HTMLElement>('.ouvpasser')!;
  v.volume = volume; v.muted = volume === 0;
  let fini = false, bloque = false, tour = 0, attente = 0, avant = performance.now(), dernier = -1;
  const finir = (retenir: boolean) => {
    if (fini) return; fini = true; if (retenir) vue();
    removeEventListener('keydown', touche, true); document.removeEventListener('visibilitychange', veille); petit.removeEventListener('change', veille);
    el.classList.add('fini'); cancelAnimationFrame(tour);
    // la voix s'éteint avec l'image, sans coupure nette
    const v0 = v.volume, t0 = performance.now(), baisse = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 600); v.volume = v0 * (1 - k);
      if (k === 1) { clearInterval(baisse); v.pause(); v.removeAttribute('src'); v.load(); el.remove(); enCours = false; }
    }, 40);
  };
  const arrete = () => document.hidden || petit.matches;
  const lancer = () => {
    if (arrete()) return;
    void v.play().then(() => { bloque = false; debut.hidden = true; passer.hidden = false; attente = 0; }).catch((e: Error) => {
      if (fini || e.name === 'AbortError') return;
      // sans geste du joueur, le navigateur refuse la voix : on lui demande un clic
      if (e.name === 'NotAllowedError' && !bloque) { bloque = true; debut.hidden = false; passer.hidden = true; } else if (e.name !== 'NotAllowedError') finir(false);
    });
  };
  const geste = () => { if (bloque) lancer(); else finir(true); };
  function touche(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey || /^(F\d+|Shift|Control|Alt|Meta|AltGraph|CapsLock|Audio.*|Media.*)$/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) geste();
  }
  function veille() { if (arrete()) v.pause(); else if (!bloque) { attente = 0; lancer(); } }
  const dessiner = () => {
    tour = requestAnimationFrame(dessiner);
    const t = v.currentTime, n = performance.now();
    attente = t !== dernier || bloque || arrete() ? 0 : attente + Math.min(n - avant, 100); avant = n; dernier = t;
    if (attente > PATIENCE_MS) { finir(false); return; }
    textes.forEach((p, i) => { p.style.opacity = String(presence(PHRASES[i], t, calme)); });
    if (fixe) fixe.style.backgroundPositionY = `${planA(t) * 100 / (PLANS.length - 1)}%`;
    if (t >= PHRASES[PHRASES.length - 2].a) passer.hidden = true;
  };
  el.addEventListener('click', geste); addEventListener('keydown', touche, true); document.addEventListener('visibilitychange', veille); petit.addEventListener('change', veille);
  v.addEventListener('ended', () => finir(true)); v.addEventListener('error', () => finir(false));
  document.body.append(el); dessiner(); lancer();
}
