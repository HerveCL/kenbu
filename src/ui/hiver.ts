/* Kenbu – l'hiver à Mikawa, entre deux années du clan (Hervé, 26 et 29/12/2026) : « Les adieux », s'il y en a, puis le village sous la neige ;
 * le choix de ceux qui partent est la page « Les hommes » du carnet (carnet.ts). Les règles sont dans src/engine/annees.ts ;
 * ici, seulement les écrans : campagne.ts reçoit les clics (`data-act`) et redessine. Le village est le vrai plateau en relief, vu de près
 * (`lieu` dans main.ts) ; tant qu'il n'est pas prêt, ou sans relief, l'image du même lieu tient sa place. */
import './hiver.css';
import * as A from '../engine/annees';
import { siteDe } from '../engine/sites';
import * as S from '../engine/board';
import { ADIEU } from '../engine/renommee';
import { renomTexte } from './affaires';
import { ANNEES, capFor, type Campaign, type Member } from '../engine/campaign';
import { titreArme } from './armeTexte';
import { anReel } from '../engine/chronique';
import { bande, boutonCarnet, sceauPartir, taches } from './carnet';
import { courte, nomArme } from './armesTexte';
import { armeSvg } from './dessinArmes';
import { boutonVisage } from './galerie';
import { bandeClan, dernier, esc, etoiles, parRang, plaies, plaiesCourtes, por, rang, rangSerre, reponseHommes } from './hommes';
import { chevIcon, rankIcon } from './pictos';
import { weaponPicto } from './weaponArt';
import imgVillage from '../assets/campagne/hiver-mikawa.webp';

// ---------- textes du carnet : Kamon écrit, à la première personne (directeur de la narration ; accord d'Hervé attendu) ----------
const NOMBRE = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const batailles = (n: number) => `${NOMBRE[n] || n} bataille${n > 1 ? 's' : ''}`;
/** Ce que Kamon a fait pour le mort : une phrase différente pour chacun des morts d'une même année. */
export const DERNIERS_SOINS = [
  'Ses compagnons ont rapporté une mèche de ses cheveux. Le temple de Mikawa la garde.',
  'Sa famille a reçu du riz pour l\'hiver.',
  'Il est enterré au bord de la route. Un moine a écrit son nom sur une planche.',
  'Son casque est revenu sans lui. Je l\'ai fait poser dans la grande salle, avec les autres.',
  'Nous n\'avons pas pu emporter son corps. Les paysans du lieu l\'ont enterré, et j\'ai payé les prières.',
  'J\'ai recopié son nom dans le registre du temple.',
];
export function texteMort(d: Campaign['memorial'][number], place: number): string {
  const n = d.batailles || 0;
  return [`${d.name} est tombé en ${d.province}.`, d.type === 'roi' ? 'Il menait mon armée.' : '', n === 1 ? 'C\'était sa première bataille.' : n > 1 ? `Il avait livré ${batailles(n)} sous mes couleurs.` : '', DERNIERS_SOINS[place % DERNIERS_SOINS.length]].filter(Boolean).join(' ');
}
const SUITES: Record<Exclude<S.WoundKey, 'cicatrice' | 'convalescence'>, string> = { bras: 'ne lève plus le bras droit', jambe: 'ne marche plus sans bâton', cotes: 'ne respire plus sans douleur', oeil: 'ne voit plus que d\'un œil' };
export function texteAdieu(m: Member, reponse?: 'oui' | 'non', eleve?: string): string {
  const plaie = m.wounds.find((w): w is Exclude<S.WoundKey, 'cicatrice' | 'convalescence'> => w !== 'cicatrice' && w !== 'convalescence'), n = m.batailles || 0;
  const debut = plaie ? `${m.name} ${SUITES[plaie]}. Il demande à quitter l'armée.` : `${m.name} ${n > 1 ? `a livré ${batailles(n)} sous mes couleurs` : 'me sert depuis longtemps'}. Il demande à quitter l'armée. Il ne l'a demandé qu'une fois.`;
  return debut + (reponse === 'oui' ? ` J'ai accepté. Il garde sa maison et sa part de riz.${eleve ? ` Cet hiver, il apprend son métier à ${eleve}.` : ''}` : reponse === 'non' ? ' J\'ai refusé. Il a salué, puis il est retourné à son poste.' : '');
}

// ---------- morceaux communs ----------
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
const date = (c: Campaign) => `Fin de l'année ${anReel(c)}, la ${A.ORDINAL[(c.annee || 1) - 1]} sur ${NOMBRE[ANNEES]}`;
const levee = (c: Campaign) => { const n = A.leveeDepart(c), cap = capFor(0); return `<span class="hlev"><span class="chevs" aria-hidden="true">${Array.from({ length: cap }, (_, i) => `<i class="${i >= n ? 'v' : ''}">${chevIcon(17)}</i>`).join('')}</span>Levée : <b>${n} sur ${cap}</b></span>`; };

// ---------- le village ----------
/** Tout est décidé : le sceau « Partir au printemps » peut paraître. */
export const pretAPartir = (c: Campaign) => !!c.hiver!.vu && !A.empeche(c);
/** Mikawa, un lieu comme les autres (Hervé, 29/12/2026) : le sceau fait partir, le carnet prépare ; tant qu'il manque une décision, une phrase tient sa place. */
export function villageHtml(c: Campaign): string {
  const h = c.hiver!, non = A.empeche(c);
  const bilan = h.gagnee ? `Année gagnée : ${siteDe(c.chroniques?.at(-1)?.but).le} est ${siteDe(c.chroniques?.at(-1)?.but).feminin ? 'prise' : 'pris'}.` : `Année perdue : ${fr((h.why || '').charAt(0).toLowerCase() + (h.why || '').slice(1))} Encore une, et le shogun reprend les terres du clan.`;
  const dit = h.vu && non ? fr(non) : 'Choisis qui part<br>au printemps';
  return `<div class="hvue" style="background-image:url(${imgVillage})"></div>
    <div class="lititre"><h1>L'hiver à Mikawa <span class="kj">冬</span></h1><p>${date(c)}</p><p>${bilan}</p></div>
    <div class="limenu"><button class="cbtn hmenu" data-act="home" title="Retour à l'accueil (la campagne est sauvegardée)">‹ Accueil</button></div>
    ${bande(taches(c), boutonCarnet() + (pretAPartir(c) ? sceauPartir('printemps', 'Partir au printemps') : `<span class="cbdit">${dit}</span>`))}`;
}

// ---------- le carnet ----------
const grand = (m: { type: S.UnitType; portrait?: number; name: string; xp?: number }, texte: string, cls = '') => `<div class="hgrand">${por(m, 'geant ' + cls)}<div><h2 class="hnom">${esc(m.name)}</h2>${rang(m)}<p class="hrecit">${fr(texte)}</p></div></div>`;

/** « Les adieux », avant d'arriver au village : une question, un seul clic (Hervé, 29/12/2026). Le jeune qu'on désigne vaut réponse. */
export function adieuxHtml(c: Campaign): string {
  const a = c.hiver!.adieu!, jeunes = A.eleves(c), seul = dernier(c, a.homme), part = 'Il ne combattra plus, et son arme reste au clan. Avant le printemps, il forme un jeune.' + ` ${renomTexte(ADIEU.oui)}.`;
  const oui = jeunes.length ? reponseHommes(jeunes, 'Le laisser partir', part, seul ? `<span class="hseul">${seul}</span>` : '', 'data-act="adieu" data-r="oui"', n => `Le laisser partir, il forme ${n}`)
    : `<button class="hrep" data-act="adieu" data-r="oui"><b>Le laisser partir</b><span>Il ne combattra plus, et son arme reste au clan. Il formera le premier homme que le domaine t'enverra. ${renomTexte(ADIEU.oui)}.</span>${seul ? `<span class="hseul">${seul}</span>` : ''}</button>`;
  return `<div class="carnet recit p-adieux"><div class="hhaut"><h1>L'hiver à Mikawa <span class="kj">冬</span></h1><span>Fin de l'année ${anReel(c)}</span></div>
    <div class="hpage"><div class="hdeux">${grand(a.homme, texteAdieu(a.homme))}<div class="hcote rtxt"><h2>Ta réponse</h2><div class="hreps" role="group" aria-label="Ta réponse">${oui}<button class="hrep" data-act="adieu" data-r="non"><b>Le garder dans l'armée</b><span>Il garde ses étoiles et pourra repartir au printemps. ${renomTexte(ADIEU.non)}.</span></button></div></div></div></div>
    ${bandeClan(c, a.cid)}<div class="foot"><span class="ped"></span></div></div>`;
}
/** Le départ (choix B d'Hervé, 27/12/2026 : « L'armée au milieu », les trois blocs bien séparés) : ceux qui restent, l'armée sur sa feuille claire, les prétendants.
 * Un clic fait passer un homme d'un bloc à l'autre. `--c`, `--r`, `--t` : colonnes, rangées et hauteur des textes d'une carte ; la taille des portraits s'en déduit (hiver.css). */
export function departHtml(c: Campaign): string {
  const l = A.disponibles(c), part = A.partants(c), reste = l.filter(m => !part.includes(m)), libre = A.placeDepart(c), chef = A.sansChef(c);
  const arme = (m: Member) => { const a = A.armeDe(c, m); return a ? `<button class="harmeb" data-act="armes" data-arme="${a.id}" title="${esc(nomArme(a))} : voir les armes du clan"><span class="harme">${armeSvg(a, 'centre')}</span><span class="hanom"><b>${esc(a.surnom || S.WEAPONS[a.type].name)}</b><small>${esc(courte(a))}</small></span></button>` : ''; };
  const carte = (m: Member, court = false, sigle = false) => {
    const on = part.includes(m), qui = `data-cid="${m.cid}"`, trop = !on && S.TYPES[m.type].cost > libre, wc = (k: S.WeaponKey) => `<button class="wc${m.weapon === k ? ' on' : ''}" data-act="armeNeuf" ${qui} data-wpn="${k}" title="${titreArme({ type: m.type, weapon: k })}" aria-label="${titreArme({ type: m.type, weapon: k })}">${weaponPicto(k, 22)}</button>`;
    return `<div class="hc${on ? ' part' : ''}">${m.neuf ? `<div class="hqui">${por(m, '', boutonVisage(`data-act="visage" ${qui}`, m.name))}<button class="hrend" data-act="rendre" ${qui} title="Un clic : ${esc(m.name)} redevient prétendant"><b class="on">${esc(m.name)}</b></button></div>`
      : `<button class="hqui" data-act="choisir" ${qui} aria-pressed="${on}" title="${trop ? 'La levée ne suffit pas : laisse d\'abord un homme à Mikawa' : on ? 'Il part. Un clic : il reste à Mikawa' : 'Il reste. Un clic : il part'}">${por(m)}<b class="${on ? 'on' : ''}">${esc(m.name)}</b></button>`}
      <div class="hinfos">${sigle ? rangSerre(m) : rang(m)}${arme(m)}${m.neuf ? `<div class="harmes">${S.WEAPON_KEYS.map(wc).join('')}</div>` : ''}${court ? plaiesCourtes(m) : plaies(m)}
      ${chef && !m.neuf ? `<button class="hnomme" data-act="nommerHiver" ${qui}>Nommer taishō</button>` : ''}</div></div>`;
  };
  const neufs = A.pretendants(c).map(p => { const trop = S.TYPES[p.type].cost > libre;
    return `<div class="hc${trop ? ' non' : ''}"><button class="hqui" data-act="appeler" data-type="${p.type}" ${trop ? 'disabled title="La levée ne suffit pas"' : ''}>${por(p)}<b>${esc(p.name)}</b></button><div class="hinfos"><span class="hrang">${rankIcon(p.type, 14)}${S.TYPES[p.type].name}${etoiles(p.xp || 0)}</span></div></div>`; });
  const bloc = (cls: string, titre: string, aCote: string, cartes: string[], rien: string, col: number, t: number) => `<section class="hbloc ${cls}"><div class="htete"><h2>${titre}</h2>${aCote}</div>${cartes.length ? `<div class="hcadre"><div class="hcartes" style="--c:${col};--r:${Math.ceil(cartes.length / col)};--t:${t}">${cartes.join('')}</div></div>` : `<p class="hrien">${rien}</p>`}</section>`;
  const n = part.length, foule = reste.length > 4, serre = reste.length > 7;
  return `<div class="carnet p-depart"><p class="hintro">${chef ? 'Ton armée n\'a plus de taishō : nomme un de tes hommes, ou prends celui qui se propose.' : 'Choisis qui part au printemps. Un clic sur un homme : il part, ou il reste à Mikawa.'}</p>
    <div class="htrois${serre ? ' serre' : ''}">${bloc('reste' + (foule ? ' foule' : ''), 'Restent à Mikawa', '', parRang(reste).map(m => carte(m, foule, serre)), l.length ? 'Tous tes hommes partent.' : 'Aucun homme n\'est rentré.', foule ? (serre ? 2 : 1) : reste.length > 1 ? 2 : 1, 3)}
      ${bloc('armee' + (n > 3 ? ' deux' : ''), 'Partent au printemps', levee(c), part.map(m => carte(m)), 'Personne ne part encore.', n > 4 ? 3 : n === 4 ? 2 : Math.max(2, n), part.some(m => m.neuf) ? 5 : 4)}
      ${bloc('neufs', 'Les prétendants', A.pretendants(c).some(p => p.xp) ? '<span>Un seul a déjà combattu</span>' : '<span>N\'ont jamais combattu</span>', neufs, '', 2, 2)}</div></div>`;
}
