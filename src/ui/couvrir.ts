/* Kenbu – « Qui couvre la retraite ? » (idée 21 de « Évolution de la campagne », acceptée par Hervé, 27/12/2026) : page de papier entre une défaite et son bilan.
 * On choisit avant de savoir qui est mort : l'homme désigné reste, tous les autres rentrent. N'en choisir aucun est permis. Règles : couvreurs, COUVRE (campaign.ts). */
import './couvrir.css';
import { COUVRE, type Campaign, type MapNode, type Member } from '../engine/campaign';
import { COUVERTE } from '../engine/renommee';
import { renomTexte } from './affaires';
import { leur } from './armesTexte';
import { esc, parRang, plaies, plaiesCourtes, por, rang } from './hommes';

/** `hommes` : ceux de la bataille, avec leur expérience d'après ; `peuvent` : ceux qu'on peut désigner ; `choix` : celui qui reste (null : personne). */
export function couvrirHtml(c: Campaign, n: MapNode, o: { hommes: Member[]; peuvent: number[]; choix: number | null; sceau: string; encore: boolean }): string {
  const lui = o.hommes.find(m => m.cid === o.choix), chef = lui?.cid === c.lord, foule = o.hommes.length > 5;
  const homme = (m: Member) => { const ok = o.peuvent.includes(m.cid);
    return `<button class="${m === lui ? 'on' : ''}" data-act="couvre" data-cid="${m.cid}" aria-pressed="${m === lui}" ${ok ? '' : 'disabled title="Il faut au moins une étoile pour tenir le passage"'}>${por(m)}<b>${esc(m.name)}</b>${rang(m)}${ok ? (foule ? plaiesCourtes(m) : plaies(m)) : '<small>Sans étoile</small>'}</button>`; };
  const sort = lui ? `<b>${esc(lui.name)} reste.</b> Tous les autres rentrent. Lui n'a qu'une chance sur ${COUVRE === 0.25 ? 'quatre' : Math.round(1 / COUVRE)} de revenir.` : '<b>Personne ne reste.</b> Chaque homme tombé a une chance sur deux de rentrer.';
  const prix = !lui ? '' : [chef ? 'C\'est ton taishō : s\'il meurt, un autre devra prendre sa place.' : '', lui.arme ? `S'il meurt, ${lui.arme.surnom ? esc(leur(lui.arme)) : 'son arme'} reste là-bas avec lui.` : ''].filter(Boolean).join(' ');
  return `<div class="couvrir"><div class="res"><img class="sealbig" src="${o.sceau}" alt="Défaite"><div><h1>Défaite en ${esc(n.province)}</h1><p>Un homme aguerri peut tenir le passage pendant que les autres se retirent.</p></div></div>
    <h2>Qui couvre la retraite ?</h2><div class="hparmi${foule ? ' foule' : ''}">${parRang(o.hommes).map(homme).join('')}</div>
    <div class="csort" aria-live="polite"><p>${sort}</p><p>${[prix, lui && !c.genre ? `${renomTexte(COUVERTE)}.` : ''].filter(Boolean).join(' ') || '\u00a0'}</p></div></div>
    <div class="foot"><span class="ped"></span><span class="fb">${o.encore ? '<button class="btn" data-act="retry">Recommencer la bataille</button>' : ''}<button class="btn main" data-act="rentrer">Voir qui rentre</button></span></div>`;
}
