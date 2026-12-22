/* Portraits des pions (dessins d'Hervé, générés avec Gemini). Chaque pion a son numéro de portrait (voir engine/names.ts).
 * Il suffit de déposer un fichier dans src/assets/portraits/ pour qu'il apparaisse dans le jeu :
 *   <clan>-<rang>-<numéro>.webp   ex. hishi-soldat-1.webp … hishi-soldat-6.webp, mitsuboshi-roi-2.webp
 * Deux cadrages du même dessin (Hervé, 22/12/2026 : casque entier et buste, sur tous les écrans), découpés par tools/portraits/decouper.py :
 *   portraits/ = tout le buste (fenêtres de papier) ; portraits-petits/ = plus serré sur le visage (bandeaux, listes du téléphone).
 * Tant qu'un portrait manque, on affiche le sceau du rang dans le même cadre (rien ne bouge quand l'image arrive). */
import type { Player, UnitType } from '../engine/board';
import { sealHtml } from './pictos';

const FILES = import.meta.glob(['../assets/portraits/*.{webp,png,jpg}', '../assets/portraits-petits/*.{webp,png,jpg}'], { eager: true, import: 'default' }) as Record<string, string>;
export const CLAN_FILE = ['hishi', 'mitsuboshi'];

/** Adresse de l'image du portrait, ou null s'il n'est pas encore dessiné. */
export function portraitUrl(owner: Player, type: UnitType, n: number, buste = false): string | null {
  const base = `../assets/portraits${buste ? '' : '-petits'}/${CLAN_FILE[owner]}-${type}-${n + 1}.`;
  for (const ext of ['webp', 'png', 'jpg']) if (FILES[base + ext]) return FILES[base + ext];
  return null;
}

/* Portraits chargés une fois pour toutes au lancement, et gardés : les panneaux sont redessinés souvent (chaque coup de l'IA),
   et un portrait qui arrivait en retard ou dont le premier chargement échouait restait vide jusqu'au clic suivant
   (bug vu par Hervé le 19/12/2026 sur les portraits du clan adverse, qu'on ne voit qu'en partie). */
const kept: HTMLImageElement[] = [];
const MAX_TRIES = 4;
/** Nombre de portraits chargés (pour les tests du navigateur). */
export const portraitsLoaded = () => kept.filter(i => i.complete && i.naturalWidth > 0).length;
export const portraitCount = () => Object.keys(FILES).length;
function load(url: string, tries = 0) {
  const i = new Image();
  i.onerror = () => { if (tries + 1 < MAX_TRIES) setTimeout(() => load(url, tries + 1), 300 * (tries + 1)); };
  i.onload = () => { i.decode?.().catch(() => { /* rien */ }); };
  i.src = url; kept[Object.values(FILES).indexOf(url)] = i;
}
export function preloadPortraits() { Object.values(FILES).forEach(u => load(u)); }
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
