/* Kenbu – « Les armes du clan » (choix B « Le râtelier » d'Hervé, 26/12/2026) : à gauche toutes les armes, dessinées ; à droite celle qu'on choisit.
 * Un clic sur l'arme dessinée, à droite, ouvre sa fiche en pleine page, qu'on feuillette. L'hiver, c'est aussi là qu'on confie celles du râtelier
 * (`confierHtml`, commun aux pages du carnet). Règles : src/engine/armesClan.ts et annees.ts ; dessins : dessinArmes.ts ; mots : armesTexte.ts.
 * campagne.ts reçoit les clics (`data-act`) et redessine. */
import './armes.css';
import * as A from '../engine/annees';
import { type Arme, type Porteur, aGarder, porteurActuel, toutes } from '../engine/armesClan';
import type { Campaign } from '../engine/campaign';
import { armeSvg, gardeImg, loupeSvg } from './dessinArmes';
import * as T from './armesTexte';
import { portraitHtml } from './portraits';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
/** Espaces insécables devant la ponctuation double, et à l'intérieur des guillemets. */
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'));

/** Les armes de la page : les lames de renom, celles qui ont un surnom, celles du râtelier, puis les autres. L'hiver, l'arme de celui qui part en est déjà. */
export function lesArmes(c: Campaign): Arme[] {
  const adieu = c.hiver ? A.armeAdieu(c) : null, l = toutes(c).map(a => (adieu?.id === a.id ? adieu : a)), rang = (a: Arme) => (a.qualite === 'renom' ? 0 : a.surnom ? 1 : porteurActuel(a) ? 3 : 2);
  return l.map((a, i) => ({ a, i })).sort((x, y) => rang(x.a) - rang(y.a) || x.i - y.i).map(x => x.a);
}
const auRatelier = (a: Arme) => !porteurActuel(a);
/** L'arme en grand : un clic ouvre sa fiche. */
export const armeVue = (a: Arme, cls = '') => `<button class="arvue ${cls}" data-act="fiche" data-arme="${a.id}" aria-label="Voir ${esc(T.nomArme(a))} de près">${armeSvg(a)}</button>`;
export const voirDePres = (a: Arme) => `<button class="btn arpres" data-act="fiche" data-arme="${a.id}">Voir de près</button>`;
const visage = (p: Porteur) => `<span class="hpor${p.fin?.quoi === 'mort' || p.fin?.quoi === 'pris' ? ' mort' : ''}">${portraitHtml({ owner: p.clan ? 1 : 0, type: p.type, portrait: p.portrait, name: p.name }, 120, false, true)}</span>`;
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
export const armeCarnet = (a: Arme, plus = '') => `<div class="arcarnet"><div>${armeVue(a)}<h3>${esc(T.nomArme(a))}</h3><p>${a.surnom ? fr(T.sens(a)) + ', ' + T.mot(a) : ''}</p>${T.effet(a) ? `<p><b>${T.effet(a)}</b></p>` : ''}<div class="arliens">${voirDePres(a)}${plus}</div></div><figure>${loupeSvg(a)}<figcaption>${fr(T.titreFacture(a))}</figcaption></figure></div>`;

/** Fermé : retour là d'où l'on vient (camp, village ou carnet). */
export function ratelierHtml(c: Campaign, choisie: number | null): string {
  const l = lesArmes(c), a = l.find(x => x.id === choisie) || l[0], confie = !!c.hiver && A.aConfier(c).some(x => x.id === a?.id);
  const tete = '<div class="arhaut"><h1>Les armes du clan</h1><button class="btn" data-act="armesFermer">Fermer</button></div>';
  if (!a) return `<div class="armes">${tete}<p class="hrecit seul">Le clan n'a plus d'arme.</p></div>`;
  const liste = l.map(x => `<button class="arl${x === a ? ' on' : ''}" data-act="arme" data-arme="${x.id}" role="radio" aria-checked="${x === a}">${armeSvg(x, 'gauche')}<span><b>${esc(T.nomArme(x))}</b><small>${fr(T.courte(x))}${auRatelier(x) ? ', au\u00a0râtelier' : ''}</small></span></button>`).join('');
  return `<div class="armes">${tete}<div class="ardeux"><div class="arliste${l.length > 14 ? ' deux serre' : l.length > 7 ? ' deux' : ''}" style="--r:${Math.max(7, l.length > 7 ? Math.ceil(l.length / 2) : l.length)}" role="radiogroup" aria-label="Les armes du clan">${liste}</div>
    <div class="arfiche${confie ? ' confie' : ''}"><h2 class="hnom">${esc(T.nomArme(a))}</h2><p class="arsens">${fr(T.sens(a))}</p>${armeVue(a)}${voirDePres(a)}
      <p>${fr(T.quoi(a))}</p>${T.effet(a) ? `<p class="areffet">${T.effet(a)}</p>` : ''}
      <div class="arforge"><h3>${fr(T.titreFacture(a))}</h3>${loupeSvg(a)}<p>${fr(T.signe(a))}</p></div>
      <div class="arpors"><h3>Ceux qui l'ont portée</h3>${porteurs(c, a, confie ? 2 : 3)}</div>
      ${confie ? confierHtml(c, a) : ''}</div></div></div>`;
}
const FLECHE = { avant: 'M31 6C23 20 15 31 7 40 16 50 24 61 32 74', apres: 'M9 6C17 20 25 31 33 40 24 50 16 61 8 74' };
/** La fiche d'une arme en pleine page (maquette A) : on la feuillette avec les flèches de la marge, ou par les noms du bas. */
export function ficheHtml(c: Campaign, choisie: number | null): string {
  const l = lesArmes(c), i = Math.max(0, l.findIndex(x => x.id === choisie)), a = l[i], n = l.length, de = Math.max(0, Math.min(i - 2, n - 5));
  const fl = (k: 'avant' | 'apres', x?: Arme) => (x ? `<button class="hfl ${k}" data-act="arme" data-arme="${x.id}" aria-label="${esc(T.nomArme(x))}"><svg viewBox="0 0 40 80" aria-hidden="true"><path d="${FLECHE[k]}"/></svg></button>` : '');
  return `<div class="armes seule"><div class="arhaut"><h1>${esc(T.nomArme(a))}</h1><button class="btn" data-act="armesListe">Retour aux armes</button></div><p class="arsens">${fr(T.sens(a))}</p>
    <div class="argrand">${armeSvg(a)}</div><p class="arquoi">${fr(T.quoi(a))}${T.effet(a) ? ` <b>${T.effet(a)}.</b>` : ''}</p>
    <div class="artrois"><section><h2>${fr(T.titreFacture(a))}</h2>${loupeSvg(a)}<p>${fr(T.signe(a))}</p></section>
      ${a.garde === undefined ? '' : `<section><h2>Garde</h2>${gardeImg(a)}<p>${fr(T.garde(a))}</p></section>`}
      <section><h2>Ceux qui l'ont portée</h2>${porteurs(c, a, 3)}</section></div>
    <div class="hnoms">${l.slice(de, de + 5).map(x => `<button class="${x === a ? 'on' : ''}" data-act="arme" data-arme="${x.id}" ${x === a ? 'aria-current="page"' : ''}>${esc(T.nomArme(x))}</button>`).join('')}</div></div>${fl('avant', l[i - 1])}${fl('apres', l[i + 1])}`;
}
