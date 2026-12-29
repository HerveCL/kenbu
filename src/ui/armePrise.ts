/* Kenbu – l'arme de valeur gagnée, en grand au milieu du champ de bataille (choix A d'Hervé, 27/12/2026) : celle du chef ennemi tué, la lame de renom d'un
 * château pris. Elle vient avec l'étendard de victoire et reste jusqu'à « Continuer », sans clic de plus. Règles : armesGagnees (gains.ts). */
import './armePrise.css';
import { type Arme, repriseA } from '../engine/armesClan';
import { armeSvg } from './dessinArmes';
import * as T from './armesTexte';

const fr = (s: string) => s.replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
/** Une arme : d'où elle vient, son dessin, son nom, ce qui la distingue. */
export const priseHtml = (a: Arme) => `<figure><p>${repriseA(a) ? 'Arme perdue, revenue au clan' : a.chateau ? `Lame de renom trouvée ${a.site || 'au château'}` : 'Arme prise au chef ennemi'}</p><div>${armeSvg(a, 'centre')}</div><figcaption><b>${T.nomArme(a)}</b><span>${fr([T.sens(a), T.effet(a)].filter(Boolean).join(' \u00a0') || T.titreFacture(a))}</span></figcaption></figure>`;

let pour: object | null = null;
/** `combat` : le combat fini, ou null pour ranger ; ne se rejoue pas quand l'écran se redessine. `attente` : temps restant du dernier geste (ms). */
export function armePrise(combat: object | null, armes: () => Arme[], attente = 0) {
  if (combat === pour) return;
  pour = combat;
  const el = document.getElementById('prise')!, l = combat ? armes() : [];
  el.hidden = !l.length; el.className = 'prise' + (l.length > 1 ? ' deux' : ''); el.style.setProperty('--attente', Math.round(attente) + 'ms');
  el.innerHTML = l.map(priseHtml).join('');
}
