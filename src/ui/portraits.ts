/* Portraits des pions. Chaque pion a son numéro de portrait, celui de son personnage (voir engine/personnages.ts) :
 *   src/assets/portraits/<clan>-<rang>-<numéro>.webp   ex. hishi-soldat-1.webp … hishi-soldat-19.webp, mitsuboshi-roi-3.webp
 * Deux cadrages du même dessin (Hervé, 22/12/2026 : casque entier et buste, sur tous les écrans), découpés par tools/portraits/personnages.py :
 *   portraits/ = tout le buste (fenêtres de papier) ; portraits-petits/ = plus serré sur le visage (bandeaux).
 * Tant qu'un portrait manque, on affiche le sceau du rang dans le même cadre (rien ne bouge quand l'image arrive). */
import type { Player, UnitType } from '../engine/board';
import { dessin } from '../engine/personnages';
import { sealHtml } from './pictos';

const FILES = import.meta.glob(['../assets/portraits/*.{webp,png,jpg}', '../assets/portraits-petits/*.{webp,png,jpg}'], { eager: true, import: 'default' }) as Record<string, string>;
export const CLAN_FILE = ['hishi', 'mitsuboshi'];

/** Adresse de l'image du portrait, ou null s'il n'est pas encore dessiné. */
export function portraitUrl(owner: Player, type: UnitType, n: number, buste = false): string | null {
  const d = dessin(type, n), base = `../assets/portraits${buste ? '' : '-petits'}/${CLAN_FILE[owner]}-${d.type}-${d.n + 1}.`;
  for (const ext of ['webp', 'png', 'jpg']) if (FILES[base + ext]) return FILES[base + ext];
  return null;
}

/* Portraits chargés une fois pour toutes au lancement, et gardés : les panneaux sont redessinés souvent (chaque coup de l'IA),
   et un portrait qui arrivait en retard ou dont le premier chargement échouait restait vide jusqu'au clic suivant
   (bug vu par Hervé le 19/12/2026 sur les portraits du clan adverse, qu'on ne voit qu'en partie). */
const kept = new Map<string, HTMLImageElement>();
/** Adresses sans doublon : un même dessin sert parfois aux deux clans (fantassin n° 19). */
const petits = [...new Set(Object.entries(FILES).filter(([f]) => f.includes('-petits/')).map(([, u]) => u))], bustes = [...new Set(Object.values(FILES))].filter(u => !petits.includes(u));
const MAX_TRIES = 4;
/** Nombre de portraits chargés (pour les tests du navigateur). */
export const portraitsLoaded = () => [...kept.values()].filter(i => i.complete && i.naturalWidth > 0).length;
export const portraitCount = () => petits.length + bustes.length;
function load(url: string, fini?: () => void, tries = 0) {
  const i = new Image();
  i.onerror = () => { if (tries + 1 < MAX_TRIES) setTimeout(() => load(url, fini, tries + 1), 300 * (tries + 1)); else fini?.(); };
  i.onload = () => { i.decode?.().catch(() => { /* rien */ }); fini?.(); };
  i.src = url; kept.set(url, i);
}
/** Les petits portraits (bandeaux) tout de suite ; les 60 grands bustes une fois la page prête, quelques-uns à la fois, pour ne pas ralentir le démarrage. */
export function preloadPortraits() {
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
  const url = u.portrait === undefined ? null : portraitUrl(u.owner, u.type, u.portrait, buste);
  const inner = url ? `<img src="${url}" alt="">` : sealHtml(u.type, u.owner, Math.round(size * 0.72));
  return `<span class="portrait p${u.owner}${url ? '' : ' empty'}${dim ? ' dim' : ''}" style="width:${size}px;height:${size}px" aria-hidden="true">${inner}</span>`;
}
