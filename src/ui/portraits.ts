/* Portraits des pions. Chaque pion a son numéro de portrait, celui de son personnage (voir engine/personnages.ts) :
 *   src/assets/portraits/<clan>-<rang>-<numéro>.webp   ex. hishi-soldat-1.webp … hishi-soldat-19.webp, mitsuboshi-roi-3.webp
 * Deux cadrages du même dessin (Hervé, 22/12/2026 : casque entier et buste, sur tous les écrans), découpés par tools/portraits/personnages.py :
 *   portraits/ = tout le buste (fenêtres de papier) ; portraits-petits/<clan>.webp = plus serré sur le visage (bandeaux), une planche par clan :
 *   le jeu en ligne n'accepte que 512 fichiers. Un petit portrait est une image vide dont le fond montre sa case de la planche (places : portraitsPlaces.json).
 * Grands bustes de Shiranami, Akagiri et Homura : portraits-reunis/<clan>-<rang>.webp ; leur seigneur, seul de son rang, reste dans portraits/.
 * Tant qu'un portrait manque, on affiche le sceau du rang dans le même cadre (rien ne bouge quand l'image arrive). */
import type { Player, UnitType } from '../engine/board';
import { dessin } from '../engine/personnages';
import { CLANS_ADVERSES, SEIGNEURS_PAR } from '../engine/personnages';
import { aspectAdverse, auChangement } from './blason';
import { sealHtml } from './pictos';
import planche from './portraitsPlaces.json';

const FILES = import.meta.glob('../assets/portraits/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const PLANCHES = import.meta.glob('../assets/portraits-petits/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const GRANDES = import.meta.glob('../assets/portraits-reunis/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const PLACES: Record<string, number> = planche.places, VIDE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const plancheDe = (clan: string) => PLANCHES[`../assets/portraits-petits/${clan}.webp`];
/** Nom du fichier d'un portrait, sans son dossier : les hommes du camp adverse portent les cordons du clan rencontré ; ses seigneurs sont à lui. */
export function portraitFichier(owner: Player, type: UnitType, n: number): string {
  if (owner && aspectAdverse() === 'bandits') return `bandits-bande-${n + 1}`; // hommes sans clan : neuf visages à eux
  const d = dessin(type, n);
  if (d.type !== 'roi') return `${owner ? aspectAdverse() : 'hishi'}-${d.type}-${d.n + 1}`;
  return `${owner ? CLANS_ADVERSES[Math.floor(d.n / SEIGNEURS_PAR)].toLowerCase() : 'hishi'}-roi-${d.n % SEIGNEURS_PAR + 1}`;
}

/** Adresse du grand buste, ou null s'il n'est pas encore dessiné. */
export const portraitUrl = (owner: Player, type: UnitType, n: number): string | null => FILES[`../assets/portraits/${portraitFichier(owner, type, n)}.webp`] || null;
/** Fond qui montre la case d'un petit portrait, en pourcentages : juste à toutes les tailles. */
export function caseDe(fichier: string): { url: string; position: string; taille: string } | null {
  const [clan] = fichier.split('-', 1), bandit = clan === 'bandits', k = bandit ? +fichier.split('-')[2] - 1 : PLACES[fichier.slice(clan.length + 1)], url = plancheDe(clan); if (k === undefined || !url) return null;
  const { case: c, marge, cols } = planche, lignes = bandit ? 2 : planche.lignes, pas = c + 2 * marge, pc = (x: number) => +(x * 100).toFixed(4) + '%';
  return { url, position: `${pc((k % cols * pas + marge) / (cols * pas - c))} ${pc((Math.floor(k / cols) * pas + marge) / (lignes * pas - c))}`, taille: `${pc(cols * pas / c)} ${pc(lignes * pas / c)}` };
}

/** Grands bustes de Shiranami, Akagiri et Homura : une planche par rang, cinq par rangée, cases jointives (même limite de 512 fichiers). */
const GRAND_COLS = 5, EN_RANG: Partial<Record<string, number>> = { soldat: 19, cavalier: 9, monomi: 6, hatamoto: 6, /** hommes sans clan */ bande: 9 };
export function grandeCase(fichier: string): { url: string; position: string; taille: string } | null {
  const [clan, rang, no] = fichier.split('-'), url = GRANDES[`../assets/portraits-reunis/${clan}-${rang}.webp`], k = +no - 1, n = EN_RANG[rang]; if (!url || !n || k >= n) return null;
  const lignes = Math.ceil(n / GRAND_COLS), pc = (x: number) => +(x * 100).toFixed(4) + '%';
  return { url, position: `${pc(k % GRAND_COLS / (GRAND_COLS - 1))} ${pc(Math.floor(k / GRAND_COLS) / Math.max(1, lignes - 1))}`, taille: `${pc(GRAND_COLS)} ${pc(lignes)}` };
}

/* Portraits chargés une fois pour toutes au lancement, et gardés : les panneaux sont redessinés souvent (chaque coup de l'IA),
   et un portrait qui arrivait en retard ou dont le premier chargement échouait restait vide jusqu'au clic suivant
   (bug vu par Hervé le 19/12/2026 sur les portraits du clan adverse, qu'on ne voit qu'en partie). */
const kept = new Map<string, HTMLImageElement>();
/** Adresses sans doublon : un même dessin sert parfois aux deux clans (fantassin n° 19). */
const LANCEMENT = /\/(hishi|mitsuboshi)-/;
const petits = ['hishi', 'mitsuboshi'].map(plancheDe), bustes = [...new Set(Object.entries(FILES).filter(([f]) => LANCEMENT.test(f)).map(([, u]) => u))];
const MAX_TRIES = 4;
/** Nombre de portraits chargés, et attendus : ceux du lancement et ceux du clan rival rencontré (pour les tests du navigateur). */
export const portraitsLoaded = () => [...kept.values()].filter(i => i.complete && i.naturalWidth > 0).length;
export const portraitCount = () => new Set([...petits, ...bustes, ...kept.keys()]).size;
/** Planche arrivée après un échec : les portraits déjà affichés la redemandent. */
function refaireFonds(url: string) {
  document.querySelectorAll<HTMLElement>('.portrait img[data-planche]').forEach(i => { const f = i.style.backgroundImage; if (f.includes(url)) { i.style.backgroundImage = 'none'; void i.offsetWidth; i.style.backgroundImage = f; } });
}
function load(url: string, fini?: () => void, tries = 0) {
  const i = new Image();
  i.onerror = () => { if (tries + 1 < MAX_TRIES) setTimeout(() => load(url, fini, tries + 1), 300 * (tries + 1)); else fini?.(); };
  i.onload = () => { if (tries) refaireFonds(url); i.decode?.().catch(() => { /* rien */ }); fini?.(); };
  i.src = url; kept.set(url, i);
}
/** Les petits portraits (bandeaux) tout de suite ; les grands bustes une fois la page prête, quelques-uns à la fois, pour ne pas ralentir le démarrage. */
export function preloadPortraits() {
  // petits portraits d'un clan rencontré en campagne : chargés quand sa bataille commence (le grand buste de son chef l'est par la fenêtre d'arrivée)
  auChangement(a => { const u = plancheDe(a); if (u && !kept.has(u)) load(u); });
  petits.forEach(u => load(u));
  const file = bustes.slice(), suivant = () => { const u = file.shift(); if (u) load(u, suivant); };
  const lancer = () => { for (let k = 0; k < 6; k++) suivant(); };
  if (document.readyState === 'complete') lancer(); else addEventListener('load', lancer, { once: true });
}
/** Un portrait affiché qui n'a pas pu se charger est redemandé (quelques fois, de plus en plus tard). */
export function retryBrokenPortraits(root: Document = document) {
  root.addEventListener('error', e => {
    const img = e.target as HTMLImageElement;
    if (!(img instanceof HTMLImageElement) || !img.closest('.portrait')) return;
    const n = +(img.dataset.try || 0); if (n + 1 >= MAX_TRIES) return;
    img.dataset.try = String(n + 1);
    const src = img.getAttribute('src')!;
    setTimeout(() => { if (img.isConnected) { img.removeAttribute('src'); img.setAttribute('src', src); } }, 300 * (n + 1));
  }, true);
}

/** Portrait carré encadré aux couleurs du clan ; `buste` : le dessin entier, casque et plastron (fenêtres de papier). */
export function portraitHtml(u: { owner: Player; type: UnitType; portrait?: number; name?: string }, size = 56, dim = false, buste = false): string {
  const url = u.portrait === undefined || !buste ? null : portraitUrl(u.owner, u.type, u.portrait), fichier = u.portrait === undefined || url ? null : portraitFichier(u.owner, u.type, u.portrait), petit = fichier && ((buste && grandeCase(fichier)) || caseDe(fichier));
  const inner = url ? `<img src="${url}" alt="">` : petit ? `<img data-planche src="${VIDE}" alt="" style="background:url(${petit.url}) ${petit.position}/${petit.taille} no-repeat">` : sealHtml(u.type, u.owner, Math.round(size * 0.72));
  const vie = u.owner || u.portrait === undefined || !u.name ? '' : ` data-vie="${u.type}.${u.portrait}" data-nom="${u.name.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`; // sa vie au survol, partout (vie.ts)
  return `<span class="portrait p${u.owner}${url || petit ? '' : ' empty'}${dim ? ' dim' : ''}" style="width:${size}px;height:${size}px"${vie} aria-hidden="true">${inner}</span>`;
}
