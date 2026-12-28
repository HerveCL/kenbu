/* Kenbu – « Les armes du clan » (choix C « Une arme en grand » d'Hervé, 27/12/2026) : le trésor, les dix plus précieuses au plus. Une seule en grand, avec son
 * histoire ; les autres en bande au bas de la page. On feuillette avec les flèches de la marge. Un lien ouvre une petite fenêtre avec toutes les armes. L'hiver, on y confie celles du râtelier
 * (`confierHtml`, commun aux pages du carnet). Règles : src/engine/armesClan.ts et annees.ts ; dessins : dessinArmes.ts ; mots : armesTexte.ts.
 * campagne.ts reçoit les clics (`data-act`) et redessine. */
import './armes.css';
import * as A from '../engine/annees';
import { type Arme, type Porteur, VIEILLE, aGarder, parValeur, porteurActuel, toutes, tresor } from '../engine/armesClan';
import type { Campaign } from '../engine/campaign';
import { armeSvg, gardeImg, largeurGrande, loupeSvg } from './dessinArmes';
import * as T from './armesTexte';
import { portraitHtml } from './portraits';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
/** Espaces insécables devant la ponctuation double, et à l'intérieur des guillemets. */
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'));

/** L'arme sur une page du carnet : un clic ouvre celles du clan. */
export const armeVue = (a: Arme, cls = '') => `<button class="arvue ${cls}" data-act="armes" data-arme="${a.id}" aria-label="Voir ${esc(T.nomArme(a))} de près">${armeSvg(a)}</button>`;
export const voirDePres = (a: Arme) => `<button class="btn arpres" data-act="armes" data-arme="${a.id}">Voir de près</button>`;
const visage = (p: Porteur) => `<span class="hpor${['mort', 'pris', 'repris'].includes(p.fin?.quoi || '') ? ' mort' : ''}">${portraitHtml({ owner: p.clan ? 1 : 0, type: p.type, portrait: p.portrait, name: p.name }, 120, false, true)}</span>`;
/** Ceux qui l'ont portée, le dernier en bas ; au-delà de `max`, les plus anciens sont comptés. */
function porteurs(c: Campaign, a: Arme, max: number): string {
  const l = a.porteurs.slice(-max), avant = a.porteurs.length - l.length;
  if (!l.length) return `<p>${fr(a.chateau ? 'Personne dans ton clan ne l\'a encore portée.' : 'Personne ne l\'a encore portée.')}</p>`;
  return `<div class="arpor">${avant ? `<p>${avant > 1 ? `${avant === 2 ? 'Deux' : avant === 3 ? 'Trois' : avant} hommes l'ont portée avant eux.` : 'Un autre homme l\'a portée avant eux.'}</p>` : ''}${l.map(p => `<div>${visage(p)}<p><b>${esc(p.name)}</b><span>${fr(T.vieAvec(c, p))}</span></p></div>`).join('')}</div>`;
}

/** L'arme que laisserait un homme en recevant celle-ci : son nom, ou ce qu'elle devient s'il vient de la recevoir. */
export function laisse(c: Campaign, a: Arme, m: ReturnType<typeof A.disponibles>[number]): string {
  const x = A.armeDe(c, m)?.id === a.id ? m.arme : A.armeDe(c, m); return !x ? '' : m.cid === A.confieeA(c, a.id) && aGarder(x, m.xp) ? `${T.leur(x)} ira au râtelier` : x.surnom || T.courteAvecNom(x);
}
/** À qui confier une arme cet hiver : chaque homme avec l'arme qu'il quitterait, ou le râtelier ; le choix en sépia plein, repris autant qu'on veut. */
export function confierHtml(c: Campaign, a: Arme): string {
  const l = A.disponibles(c), pour = A.confieeA(c, a.id), qui = `data-act="confier" data-arme="${a.id}"`;
  const petit = (t: string) => fr(t).replace(/, (.*)/, '<span>, $1</span>'); // sur un petit écran, le nom de l'arme seul
  return `<div class="artete"><h3>À qui la confier ?</h3><button class="argarde${pour === null ? ' on' : ''}" ${qui} aria-pressed="${pour === null}">La garder au râtelier</button></div><div class="hparmi arqui" role="radiogroup" aria-label="À qui la confier">${l.map(m => `<button class="${m.cid === pour ? 'on' : ''}" ${qui} data-cid="${m.cid}" role="radio" aria-checked="${m.cid === pour}"><span class="hpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 120, false, true)}</span><b>${esc(m.name)}</b><small>${petit(laisse(c, a, m))}</small></button>`).join('')}</div>`;
}
/** Une arme à transmettre, sur une page du carnet : son dessin, ce qui la fait reconnaître, son nom. */
export const armeCarnet = (a: Arme, plus = '') => `<div class="arcarnet"><div>${armeVue(a)}<h3>${esc(T.nomArme(a))}</h3><p>${a.surnom ? fr(T.sens(a)) + ', ' + T.mot(a) : fr(T.raison(a))}</p>${T.effet(a) ? `<p><b>${T.effet(a)}</b></p>` : ''}<div class="arliens">${voirDePres(a)}${plus}</div></div><figure>${loupeSvg(a)}<figcaption>${fr(T.titreFacture(a))}</figcaption></figure></div>`;

const FLECHE = { avant: 'M31 6C23 20 15 31 7 40 16 50 24 61 32 74', apres: 'M9 6C17 20 25 31 33 40 24 50 16 61 8 74' };
/** Toutes les armes du clan, comme on les voit : l'hiver, celle de l'homme qui part a déjà son surnom. */
function lesArmes(c: Campaign): Arme[] { const adieu = c.hiver ? A.armeAdieu(c) : null; return toutes(c).map(a => (adieu?.id === a.id ? adieu : a)); }
/** Le trésor : une arme en grand, les autres en bande. Une arme ordinaire, choisie dans la petite fenêtre, s'y regarde aussi. « Fermer » ramène là d'où l'on vient (camp, village ou carnet). */
export function armesHtml(c: Campaign, choisie: number | null): string {
  const tout = lesArmes(c), l = tresor(tout), a = tout.find(x => x.id === choisie) || l[0], file = !a || l.includes(a) ? l : parValeur(tout), i = file.indexOf(a);
  const lien = tout.length ? `<button class="btn" data-act="toutes">Toutes les armes (${tout.length})</button>` : '';
  const tete = (t: string) => `<div class="arhaut"><h1>${esc(t)}</h1><span>${lien}<button class="btn" data-act="armesFermer">Fermer</button></span></div>`;
  if (!a) return `<div class="armes">${tete('Le trésor du clan')}<div class="arvide"><p>Ton clan n'a pas encore d'arme précieuse.</p><p>${fr(`Le trésor réunit celles qu'on prend aux chefs ennemis, celles qui gagnent un surnom, les lames anciennes, et celles qui ont livré ${VIEILLE} batailles.`)}</p></div></div>`;
  const confie = !!c.hiver && A.aConfier(c).some(x => x.id === a.id);
  const fl = (k: 'avant' | 'apres', x?: Arme) => (x ? `<button class="hfl ${k}" data-act="arme" data-arme="${x.id}" aria-label="${esc(T.nomArme(x))}"><svg viewBox="0 0 40 80" aria-hidden="true"><path d="${FLECHE[k]}"/></svg></button>` : '');
  return `<div class="armes">${tete(T.nomArme(a))}<p class="arsens">${[T.sens(a), T.raison(a)].filter(Boolean).map(fr).join(' \u00a0') || '\u00a0'}</p>
    <div class="argrand" style="--l:${largeurGrande(a)}">${armeSvg(a)}</div><p class="arquoi">${fr(T.quoi(a))}${T.effet(a) ? ` <b>${T.effet(a)}.</b>` : ''}</p>
    <div class="artrois${confie ? ' confie' : ''}"><section><h2>${fr(T.titreFacture(a))}</h2>${loupeSvg(a)}<p>${fr(T.signe(a))}</p></section>
      ${a.garde === undefined || confie ? '' : `<section><h2>Garde</h2>${gardeImg(a)}<p>${fr(T.garde(a))}</p></section>`}
      <section><h2>Ceux qui l'ont portée</h2>${porteurs(c, a, confie ? 2 : 3)}</section>
      ${confie ? `<section class="arqui2">${confierHtml(c, a)}</section>` : ''}</div>
    ${l.length ? `<h2 class="artresor">Le trésor du clan</h2><div class="arbande${l.length > 7 ? ' serre' : ''}" style="--n:${Math.max(6, l.length)}">${l.map(y => `<button class="arv${y === a ? ' on' : ''}" data-act="arme" data-arme="${y.id}" ${y === a ? 'aria-current="true"' : ''}>${armeSvg(y, 'centre')}<b>${esc(T.nomArme(y))}</b></button>`).join('')}</div>` : ''}</div>${fl('avant', file[i - 1])}${fl('apres', file[i + 1])}`;
}
/** La petite fenêtre : toutes les armes du clan, celle de chaque homme comprise ; un clic montre la sienne en grand. */
export function toutesHtml(c: Campaign, choisie: number | null): string {
  const l = parValeur(lesArmes(c)), t = tresor(l), ou = (a: Arme) => { const p = porteurActuel(a), pour = c.hiver ? A.confieeA(c, a.id) : null; return pour !== null ? `Confié à ${A.homme(c, pour)!.name}` : p ? `Porté par ${p.name}` : 'Au râtelier'; };
  const bloc = (titre: string, x: Arme[]) => (x.length ? `<h2>${titre}</h2><div class="artas">${x.map(a => `<button class="arv${a.id === choisie ? ' on' : ''}" data-act="armesRetour" data-arme="${a.id}">${armeSvg(a, 'centre')}<b>${esc(T.nomArme(a))}</b><small>${esc(ou(a))}</small></button>`).join('')}</div>` : '');
  return `<div class="armes artoutes"><div class="arhaut"><h1>Toutes les armes du clan</h1><button class="btn" data-act="armesRetour">Retour au trésor</button></div><div class="ardefile">${bloc('Le trésor', t)}${bloc('Les autres', l.filter(a => !t.includes(a)))}</div></div>`;
}
