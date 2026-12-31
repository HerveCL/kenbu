/* Kenbu – les cinq troupes se présentent sur la page du clan (choix A d'Hervé, 26/12/2026 : un joueur qui n'a jamais joué arrive droit ici
   et ne sait pas ce qu'est un taishō ou un ashigaru). Clan vide : cinq colonnes, chacune sous sa tuile ; ensuite, un petit papier au survol d'une tuile. */
import * as S from '../engine/board';
import { KAMON, PROPRE } from '../engine/personnages';
import { portraitHtml } from './portraits';

/** Le visage qui représente chaque troupe : dans les règles. */
export const VISAGE: Record<S.UnitType, number> = { roi: 0, cavalier: 1, hatamoto: PROPRE, soldat: 1, monomi: PROPRE };
/** Le métier en français, puis ce qui rend la troupe différente, sans chiffre. */
export const PRESENTE: Record<S.UnitType, [string, string]> = {
  roi: ['Le général', 'Le plus fort et le plus solide. Une fois par combat, il donne un ordre et un allié rejoue.'],
  cavalier: ['Le cavalier', 'Rapide, il frappe plus fort quand il charge. Les marais le ralentissent.'],
  soldat: ['Le fantassin', 'Fragile quand il est seul. Deux ashigaru côte à côte se protègent.'],
  monomi: ['L\'éclaireur', 'Il découvre les armes cachées et s\'écarte d\'un ennemi sans être frappé.'],
  hatamoto: ['Le garde du corps', 'Lent mais résistant. Il protège les alliés qui le touchent.'],
};
/** Le nom japonais, celui des tuiles, puis le métier en petit : on fait le lien entre les deux (Hervé, 26/12/2026). */
const texte = (t: S.UnitType) => `<b>${S.TYPES[t].name}</b><small>${PRESENTE[t][0]}</small><span>${PRESENTE[t][1]}</span>`;

/** Clan encore vide : la consigne, puis les cinq troupes, dans l'ordre des tuiles ; sans visage non plus, pour la même raison que le petit papier. */
export const presentation = (consigne: string) => `<p class="pvide">${consigne}</p><div class="dpres">${S.TYPE_KEYS.map(t => `<div data-pres="${t}">${texte(t)}</div>`).join('')}</div>`;
/** Petit papier sous une tuile, sans visage : l'homme qu'on recrute en aura un autre (Hervé, 28/12/2026) ; `raison` : pourquoi on ne peut pas recruter cette troupe. */
export const papierTroupe = (t: S.UnitType, raison: string) => `<div class="dbulle" role="tooltip" id="bulle-${t}"><div>${texte(t)}${raison ? `<em>${raison}</em>` : ''}</div></div>`;

export const portraitKamon = () => `<span class="dpor">${portraitHtml({ owner: 0, type: 'roi', portrait: KAMON }, 120, false, true)}</span>`;
/** Kamon, le seigneur du clan, en grand sur la première page des deux campagnes, en petit sur la composition du clan (choix A d'Hervé, 27/12/2026) : on comprend qu'il commande et que le taishō est son général.
 *  Ne jamais écrire qu'il « ne combat pas » : il dirige la bataille. */
export const seigneur = () => `<div class="dkamon">${portraitKamon()}<div><b>Fujikawa Kamon</b><small>Daimyō, le seigneur du clan</small><span>Il commande et dirige la bataille. Le taishō mène ses hommes au combat.</span></div></div>`;
