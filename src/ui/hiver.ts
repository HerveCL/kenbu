/* Kenbu – l'hiver à Mikawa, entre deux années du clan (Hervé, 26/12/2026) : on arrive dans le village sous la neige, puis trois pages du carnet
 * de Kamon, qu'on feuillette comme les règles (« Les morts », « Les adieux », « Le départ »). Les règles sont dans src/engine/annees.ts ;
 * ici, seulement les écrans : campagne.ts reçoit les clics (`data-act`) et redessine. Le village est le vrai plateau en relief, vu de près
 * (`village` dans main.ts) ; tant qu'il n'est pas prêt, ou sans relief, l'image du même lieu tient sa place. */
import './hiver.css';
import * as A from '../engine/annees';
import * as S from '../engine/board';
import { ANNEES, capFor, type Campaign, type Member } from '../engine/campaign';
import { titreArme } from './armeTexte';
import { anReel } from '../engine/chronique';
import { lienChronique } from './chronique';
import type { Arme } from '../engine/armesClan';
import { armeCarnet } from './armes';
import { courte, nomArme } from './armesTexte';
import { armeSvg } from './dessinArmes';
import { boutonVisage } from './galerie';
import { bandeClan, dernier, esc, histoire, parRang, plaies, plaiesCourtes, por, rang, rangSerre } from './hommes';
import { chevIcon, kokuIcon, rankIcon } from './pictos';
import { portraitHtml } from './portraits';
import { weaponPicto } from './weaponArt';
import imgVillage from '../assets/campagne/hiver-mikawa.webp';

export type Page = 'morts' | 'adieux' | 'depart';
export const PAGES: Page[] = ['morts', 'adieux', 'depart'];
const NOM_PAGE: Record<Page, string> = { morts: 'Les morts', adieux: 'Les adieux', depart: 'Le départ' };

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
const PERSONNE = { morts: 'Aucun homme n\'est mort cette année. Je n\'ai rien à écrire sur cette page.', adieux: 'Aucun homme n\'a demandé à quitter l\'armée cet hiver.' };

// ---------- morceaux communs ----------
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
const date = (c: Campaign) => `Fin de l'année ${anReel(c)}, la ${A.ORDINAL[(c.annee || 1) - 1]} sur ${NOMBRE[ANNEES]}`;
const levee = (c: Campaign) => { const n = A.leveeDepart(c), cap = capFor(0); return `<span class="hlev"><span class="chevs" aria-hidden="true">${Array.from({ length: cap }, (_, i) => `<i class="${i >= n ? 'v' : ''}">${chevIcon(17)}</i>`).join('')}</span>Levée : <b>${n} sur ${cap}</b></span>`; };
const PARTIE: Record<S.WoundKey, string> = { bras: 'le bras', jambe: 'la jambe', cotes: 'les côtes', oeil: 'l\'œil', cicatrice: '', convalescence: '' };

// ---------- le village ----------
export function villageHtml(c: Campaign): string {
  const h = c.hiver!, tous = A.hommes(c), pret = !!h.vu && !A.empeche(c), part = pret ? A.partants(c) : [], reste = pret ? A.disponibles(c).filter(m => !part.includes(m)) : [];
  const gens = (titre: string, l: Member[], cls = '') => (l.length ? `<div class="hgens ${cls}"><h3>${titre}</h3><div>${l.map(m => `<div class="hg">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 60)}<b>${esc(m.name)}</b>${rankIcon(m.type, 13)}</div>`).join('')}</div></div><div class="sep"></div>` : '');
  // un nom par homme guéri, et la blessure s'il n'en avait qu'une encore ouverte ; au-delà de trois, le compte
  const soignes = tous.filter(m => h.gueris.some(g => g.cid === m.cid)), partie = (m: Member) => { const l = h.gueris.filter(g => g.cid === m.cid && PARTIE[g.wound]); return l.length === 1 ? ` (${PARTIE[l[0].wound]})` : ''; };
  const gueris = soignes.length > 3 ? [`${soignes.length} hommes`] : soignes.map(m => esc(m.name) + partie(m));
  // au-delà de trois hommes, le compte suffit : la liste déborderait du bandeau
  const appris = (h.entraines || []).flatMap(x => { const m = tous.find(y => y.cid === x.cid); return m ? [{ nom: esc(m.name), xp: x.xp }] : []; }), points = [...new Set(appris.map(x => x.xp))].sort().join(' ou +');
  const faits = [appris.length ? `<dt>Entraînés</dt><dd>${appris.length > 3 ? appris.length + ' hommes' : appris.map(x => x.nom).join(', ')} (+${points} XP)</dd>` : '', gueris.length ? `<dt>Guéris</dt><dd>${gueris.join(', ')}</dd>` : '', `<dt>Trésor</dt><dd>${h.garde} koku ${kokuIcon(15)}${h.donne ? `, ${h.donne} donnés au village` : ''}</dd>`].join('');
  const bilan = h.gagnee ? `Année gagnée : le château du clan ${esc(c.annees!.at(-1)!.rival)} est pris.` : `Année perdue : ${fr((h.why || '').charAt(0).toLowerCase() + (h.why || '').slice(1))}<br>Encore une, et le shogun reprend les terres du clan.`;
  const aDonner = pret ? A.aConfier(c).filter(a => A.confieeA(c, a.id) === null) : [], tete = aDonner.find(a => a.surnom) || aDonner[0];
  return `<div class="hvue" style="background-image:url(${imgVillage})"></div>
    <div class="htitre"><h1>L'hiver à Mikawa <span class="kj">冬</span></h1><p>${date(c)}</p><p>${bilan}</p>${lienChronique(c)}</div>
    <div class="cband hband">${pret ? gens('Partent au printemps', part) + gens('Restent à Mikawa', reste, 'reste') : gens('De retour à Mikawa', tous) || '<div class="hgens"><h3>De retour à Mikawa</h3><p>Aucun homme n\'est rentré.</p></div><div class="sep"></div>'}
      ${tete ? `<div class="hgens harmev"><h3>${aDonner.length > 1 ? `${aDonner.length} armes à confier` : 'Arme à confier'}</h3><div><button class="hatouche" data-act="armes" data-arme="${tete.id}" aria-label="Voir ${esc(nomArme(tete))}">${armeSvg(tete)}</button><p><b>${esc(nomArme(tete))}</b><button class="camp" data-act="armes" data-arme="${tete.id}">${aDonner.length > 1 ? 'Les confier' : 'La confier'}</button></p></div></div><div class="sep"></div>` : ''}
      <div class="hgens faits"><h3>Pendant l'hiver</h3><dl>${faits}</dl></div>
      <div class="hfin">${pret ? levee(c) + '<button class="camp" data-act="carnet">Le carnet</button><button class="go" data-act="printemps">Partir au printemps</button>' : '<button class="go" data-act="carnet">Ouvrir le carnet</button>'}</div></div>
    <button class="cbtn hmenu" data-act="home" title="Retour à l'accueil (la campagne est sauvegardée)">‹ Accueil</button>`;
}

// ---------- le carnet ----------
const grand = (m: { type: S.UnitType; portrait?: number; name: string; xp?: number }, texte: string, cls = '') => `<div class="hgrand">${por(m, 'geant ' + cls)}<div><h2 class="hnom">${esc(m.name)}</h2>${rang(m)}<p class="hrecit">${fr(texte)}</p></div></div>`;
const vide = (t: string) => `<p class="hrecit seul">${fr(t)}</p>`;
/** Choix d'un homme parmi plusieurs : petit portrait et nom, le choisi en sépia plein. */
const parmi = (l: { type: S.UnitType; portrait?: number; name: string }[], on: (i: number) => boolean, data: (i: number) => string, sous: (i: number) => string, dit: string, cls = '') => `<div class="hparmi" role="radiogroup" aria-label="${dit}">${l.map((m, i) => `<button class="${on(i) ? 'on' : ''}" ${data(i)} role="radio" aria-checked="${on(i)}">${por(m, cls)}<b>${esc(m.name)}</b><small>${sous(i)}</small></button>`).join('')}</div>`;

/** L'arme que laisse le mort qu'on regarde. */
function armeDuMort(c: Campaign, choisi: number): Arme | undefined { const l = A.mortsDeLAnnee(c), m = l[Math.min(choisi, l.length - 1)]; return m && (c.ratelier || []).find(x => x.id === m.arme); }
function pageMorts(c: Campaign, choisi: number) {
  const l = A.mortsDeLAnnee(c); if (!l.length) return vide(PERSONNE.morts);
  const k = Math.min(choisi, l.length - 1), a = armeDuMort(c, choisi);
  const arme = a ? `<h2>Son arme</h2>${armeCarnet(a)}` : '';
  return `<div class="hdeux${l.length > 1 || arme ? '' : ' un'}${arme ? ' haut' : ''}">${grand(l[k], texteMort(l[k], k + c.seed), 'mort')}${l.length > 1 || arme ? `<div class="hcote">${l.length > 1 ? `<div class="hmorts"><h2>Tombés cette année</h2>${parmi(l, i => i === k, i => `data-act="mort" data-i="${i}"`, i => esc(l[i].province), 'Les morts de l\'année', 'mort')}</div>` : ''}${arme}</div>` : ''}</div>`;
}
function pageAdieux(c: Campaign) {
  const a = c.hiver!.adieu; if (!a) return vide(PERSONNE.adieux);
  const jeunes = A.eleves(c), e = a.eleve != null ? A.homme(c, a.eleve) : null;
  const reponse = (r: 'oui' | 'non', t: string, x: string, seul = '') => `<button class="hrep${a.reponse === r ? ' on' : ''}" data-act="adieu" data-r="${r}" role="radio" aria-checked="${a.reponse === r}"><b>${t}</b><span>${x}</span>${seul ? `<span class="hseul">${seul}</span>` : ''}</button>`;
  const arme = A.armeAdieu(c), pour = arme && A.confieeA(c, arme.id), lui = pour ? A.homme(c, pour).name : '';
  return `<div class="hdeux">${grand(a.homme, texteAdieu(a.homme, a.reponse, e?.name))}<div class="hcote"><h2>Ta réponse</h2><div class="hreps" role="radiogroup" aria-label="Ta réponse">
      ${reponse('oui', 'Le laisser partir', 'Il ne combattra plus. Avant le printemps, il forme un jeune, qui sera plus près de sa première étoile.', a.reponse === 'oui' ? '' : dernier(c, a.homme))}${reponse('non', 'Le garder dans l\'armée', a.raison === 'blesse' ? 'Il garde ses étoiles, et sa blessure.' : 'Il garde ses étoiles et pourra repartir au printemps.')}</div>
      ${a.reponse === 'oui' ? `<h2>Qui forme-t-il ?</h2>${jeunes.length ? parmi(jeunes, i => jeunes[i].cid === a.eleve, i => `data-act="eleve" data-cid="${jeunes[i].cid}"`, i => S.TYPES[jeunes[i].type].name, 'Celui qu\'il forme') : '<p>Tous tes hommes ont déjà une étoile, ou presque. Il formera le premier homme que le domaine t\'enverra.</p>'}` : ''}
      ${arme ? `<h2>Son arme reste au clan</h2>${armeCarnet(arme, `<button class="btn" data-act="armes" data-arme="${arme.id}">${lui ? 'La confier à un autre' : 'La confier'}</button>${lui ? `<span>Confiée à ${esc(lui)}</span>` : ''}`)}` : ''}</div></div>`;
}
/** Le départ (choix B d'Hervé, 27/12/2026 : « L'armée au milieu », les trois blocs bien séparés) : ceux qui restent, l'armée sur sa feuille claire, les prétendants.
 * Un clic fait passer un homme d'un bloc à l'autre. `--c`, `--r`, `--t` : colonnes, rangées et hauteur des textes d'une carte ; la taille des portraits s'en déduit (hiver.css). */
function pageDepart(c: Campaign) {
  const l = A.disponibles(c), part = A.partants(c), reste = l.filter(m => !part.includes(m)), libre = A.placeDepart(c), chef = A.sansChef(c), non = A.empeche(c);
  const arme = (m: Member) => { const a = A.armeDe(c, m); return a ? `<button class="harmeb" data-act="armes" data-arme="${a.id}" title="${esc(nomArme(a))} : voir les armes du clan"><span class="harme">${armeSvg(a, 'centre')}</span><span class="hanom"><b>${esc(a.surnom || S.WEAPONS[a.type].name)}</b><small>${esc(courte(a))}</small></span></button>` : ''; };
  const carte = (m: Member, court = false, sigle = false) => {
    const on = part.includes(m), qui = `data-cid="${m.cid}"`, trop = !on && S.TYPES[m.type].cost > libre, wc = (k: S.WeaponKey) => `<button class="wc${m.weapon === k ? ' on' : ''}" data-act="armeNeuf" ${qui} data-wpn="${k}" title="${titreArme({ type: m.type, weapon: k })}" aria-label="${titreArme({ type: m.type, weapon: k })}">${weaponPicto(k, 22)}</button>`;
    return `<div class="hc${on ? ' part' : ''}">${m.neuf ? `<div class="hqui">${por(m, '', boutonVisage(`data-act="visage" ${qui}`, m.name))}<button class="hrend" data-act="rendre" ${qui} title="Un clic : ${esc(m.name)} redevient prétendant"><b class="on">${esc(m.name)}</b></button></div>`
      : `<button class="hqui" data-act="choisir" ${qui} aria-pressed="${on}" title="${trop ? 'La levée ne suffit pas : laisse d\'abord un homme à Mikawa' : on ? 'Il part. Un clic : il reste à Mikawa' : 'Il reste. Un clic : il part'}">${por(m)}<b class="${on ? 'on' : ''}">${esc(m.name)}</b></button>`}
      <div class="hinfos">${sigle ? rangSerre(m) : rang(m)}${arme(m)}${m.neuf ? `<div class="harmes">${S.WEAPON_KEYS.map(wc).join('')}</div>` : ''}${court ? plaiesCourtes(m) : plaies(m)}
      ${chef && !m.neuf ? `<button class="hnomme" data-act="nommerHiver" ${qui}>Nommer taishō</button>` : ''}</div></div>`;
  };
  const neufs = A.pretendants(c).map(p => { const trop = S.TYPES[p.type].cost > libre;
    return `<div class="hc${trop ? ' non' : ''}"><button class="hqui" data-act="appeler" data-type="${p.type}" ${trop ? 'disabled title="La levée ne suffit pas"' : `title="${esc(histoire(p))}"`}>${por(p)}<b>${esc(p.name)}</b></button><div class="hinfos"><span class="hrang">${rankIcon(p.type, 14)}${S.TYPES[p.type].name}</span></div></div>`; });
  const bloc = (cls: string, titre: string, aCote: string, cartes: string[], rien: string, col: number, t: number) => `<section class="hbloc ${cls}"><div class="htete"><h2>${titre}</h2>${aCote}</div>${cartes.length ? `<div class="hcadre"><div class="hcartes" style="--c:${col};--r:${Math.ceil(cartes.length / col)};--t:${t}">${cartes.join('')}</div></div>` : `<p class="hrien">${rien}</p>`}</section>`;
  const n = part.length, foule = reste.length > 4, serre = reste.length > 7;
  return `<p class="hintro">${chef ? 'Ton armée n\'a plus de taishō : nomme un de tes hommes, ou prends celui qui se propose.' : 'Un clic sur un homme : il part, ou il reste à Mikawa.'}</p>
    <div class="htrois${serre ? ' serre' : ''}">${bloc('reste' + (foule ? ' foule' : ''), 'Restent à Mikawa', '', parRang(reste).map(m => carte(m, foule, serre)), l.length ? 'Tous tes hommes partent.' : 'Aucun homme n\'est rentré.', foule ? (serre ? 2 : 1) : reste.length > 1 ? 2 : 1, 3)}
      ${bloc('armee', 'Partent au printemps', levee(c), part.map(m => carte(m)), 'Personne ne part encore.', n > 4 ? 3 : n === 4 ? 2 : Math.max(2, n), part.some(m => m.neuf) ? 5 : 4)}
      ${bloc('neufs', 'Les prétendants', '<span>N\'ont jamais combattu</span>', neufs, '', 2, 2)}</div>
    <div class="foot"><span class="ped${non ? ' manque' : ''}">${c.hiver!.adieu && !c.hiver!.adieu.reponse ? `<button class="btn" data-act="page" data-p="adieux">${fr(non)}</button>` : non ? fr(non) : libre ? `Il te reste ${libre} de levée.` : ''}</span><button class="btn harmc" data-act="armes">Les armes du clan</button><button class="btn main" data-act="printemps" ${non ? 'disabled' : ''}>Partir au printemps</button></div>`;
}
const FLECHE = { avant: 'M31 6C23 20 15 31 7 40 16 50 24 61 32 74', apres: 'M9 6C17 20 25 31 33 40 24 50 16 61 8 74' };
export function carnetHtml(c: Campaign, page: Page, mort: number): string {
  const i = PAGES.indexOf(page), fl = (k: 'avant' | 'apres', p?: Page) => (p ? `<button class="hfl ${k}" data-act="page" data-p="${p}" aria-label="${NOM_PAGE[p]}"><svg viewBox="0 0 40 80" aria-hidden="true"><path d="${FLECHE[k]}"/></svg></button>` : '');
  return `<div class="carnet p-${page}"><div class="hhaut"><h1>L'hiver à Mikawa <span class="kj">冬</span></h1><span>${date(c)}</span><button class="btn" data-act="village">Retour au village</button></div>
    <div class="hpage">${page === 'morts' ? pageMorts(c, mort) : page === 'adieux' ? pageAdieux(c) : pageDepart(c)}</div>
    ${page === 'depart' ? '' : bandeClan(c, page === 'adieux' ? c.hiver!.adieu?.cid : undefined, page === 'morts' ? armeDuMort(c, mort) : undefined)}
    <div class="hnoms">${PAGES.map(p => `<button class="${p === page ? 'on' : ''}" data-act="page" data-p="${p}" ${p === page ? 'aria-current="page"' : ''}>${NOM_PAGE[p]}</button>`).join('')}</div></div>${fl('avant', PAGES[i - 1])}${fl('apres', PAGES[i + 1])}`;
}
