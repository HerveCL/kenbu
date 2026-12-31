/* Kenbu – « Qui couvre la retraite ? » (idée 21 de « Évolution de la campagne », acceptée par Hervé, 27/12/2026) : la page standard des hommes (fiche.ts), entre une défaite et son bilan.
 * On choisit avant de savoir qui est mort : l'homme désigné reste, tous les autres rentrent. N'en choisir aucun est permis. Règles : couvreurs, COUVRE (campaign.ts). */
import './couvrir.css';
import { COUVRE, type Campaign, type MapNode, type Member } from '../engine/campaign';
import { COUVERTE } from '../engine/renommee';
import { renomTexte } from './affaires';
import { leur } from './armesTexte';
import { batailles, caseHomme, deuxVolets, enTete, fiche, groupe } from './fiche';
import { esc, parRang } from './hommes';

/** `hommes` : ceux de la bataille, avec leur expérience d'après ; `peuvent` : ceux qu'on peut désigner ; `choix` : celui qui reste (null : personne). */
export function couvrirHtml(c: Campaign, n: MapNode, o: { hommes: Member[]; peuvent: number[]; choix: number | null; sceau: string; encore: boolean }): string {
  const lui = o.hommes.find(m => m.cid === o.choix), chef = lui?.cid === c.lord;
  const tuile = (m: Member) => { const ok = o.peuvent.includes(m.cid);
    return caseHomme(m, { cle: String(m.cid), attrs: ok ? `data-act="couvre" data-cid="${m.cid}" aria-pressed="${m === lui}"` : '', on: m === lui, pale: !ok, etat: ok ? undefined : '<b>Sans étoile</b>', dit: ok ? '' : 'Il faut au moins une étoile pour tenir le passage' }); };
  const sort = lui ? `<b>${esc(lui.name)} reste.</b> Tous les autres rentrent. Lui n'a qu'une chance sur ${COUVRE === 0.25 ? 'quatre' : Math.round(1 / COUVRE)} de revenir.` : '<b>Personne ne reste.</b> Chaque homme tombé a une chance sur deux de rentrer.';
  const prix = !lui ? '' : [chef ? 'C\'est ton taishō : s\'il meurt, un autre devra prendre sa place.' : '', lui.arme ? `S'il meurt, ${lui.arme.surnom ? esc(leur(lui.arme)) : 'son arme'} reste là-bas avec lui.` : ''].filter(Boolean).join(' ');
  const l = parRang(o.hommes);
  return `<div class="couvrir deux${l.length > 6 ? ' serre' : ''}">${enTete({ sceau: `<img src="${o.sceau}" alt="">`, avant: `Défaite en ${esc(n.province)}`, titre: 'Qui couvre la retraite ?', dit: 'Un homme aguerri peut tenir le passage pendant que les autres se retirent.' })}
    ${deuxVolets(groupe(l.map(tuile), l.length > 6 ? 4 : 3), ficheCouvrir(c, lui || l[0]))}
    <div class="cbas"><div class="csort" aria-live="polite"><p>${sort}</p><p>${[prix, lui && !c.genre ? `${renomTexte(COUVERTE)}.` : ''].filter(Boolean).join(' ') || '\u00a0'}</p></div>
    <span class="fb">${o.encore ? '<button class="btn" data-act="retry">Recommencer la bataille</button>' : ''}<button class="btn main" data-act="rentrer">Voir qui rentre</button></span></div></div>`;
}
/** La fiche d'un homme de la bataille : on la lit pour savoir qui l'on laisse derrière. */
export const ficheCouvrir = (c: Campaign, m: Member) => fiche(m, { cle: String(m.cid), rang: m.cid === c.lord && m.type === 'roi' ? 'Ton taishō' : undefined, situation: batailles(m.batailles) });
