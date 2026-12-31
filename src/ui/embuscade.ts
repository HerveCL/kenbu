/* Kenbu – l'ouverture d'une embuscade (choix B « Vus par ceux qui attendent » d'Hervé, 27/12/2026) : la caméra de l'arène est derrière les bandits (`guet`, arena3d.ts) ;
 * ici, ce qui se lit par-dessus : le chef, le mot « Embuscade » et une phrase, à même l'encre du bas. Rien à fermer : tout s'efface quand la caméra revient vers le joueur. */
import './embuscade.css';
import { BANDES, type Bande } from '../engine/embuscades';
import { portraitHtml } from './portraits';

/** « de Hida », « d'Ise ». */
export const versProvince = (p: string) => (/^[AEIOUYŌŪ]/.test(p) ? 'd\'' : 'de ') + p;
export const phraseEmbuscade = (b: Bande, province: string) => `${BANDES[b].des} barrent la route ${versProvince(province)}.`;
/** Encre noire sur tout l'écran tant que l'arène n'est pas dessinée, le texte déjà lisible. */
export function poserEmbuscade(b: Bande | 'mikawa', province: string) {
  const chez = b === 'mikawa', bande: Bande = chez ? 'nobushi' : b; // l'attaque du village (version 0.5) se présente de la même façon
  retirerEmbuscade();
  const el = document.createElement('div'); el.id = 'guet'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="gbande">${portraitHtml({ owner: 1, type: 'soldat', portrait: BANDES[bande].visage }, 128, false, true)}<div><h2>${chez ? 'Mikawa attaqué' : 'Embuscade'}</h2><p>${chez ? 'Des pillards entrent dans le village.' : phraseEmbuscade(bande, province)}</p></div></div>`;
  document.body.append(el);
}
/** L'arène est là : l'encre s'ouvre sur elle. */
export const ouvrirEmbuscade = () => document.getElementById('guet')?.classList.add('ouvert');
/** La caméra revient vers le joueur : le bandeau s'efface. */
export function effacerEmbuscade() { const el = document.getElementById('guet'); if (el) { el.classList.add('ouvert', 'parti'); setTimeout(() => el.remove(), 700); } }
export const retirerEmbuscade = () => document.getElementById('guet')?.remove();
