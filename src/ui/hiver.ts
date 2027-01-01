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
import { anReel } from '../engine/chronique';
import { bande, boutonCarnet, sceauPartir, taches } from './carnet';
import { courte } from './armesTexte';
import { boutonVisage } from './galerie';
import { dernier, esc, etoiles, parRang, reponseHommes } from './hommes';
import { type Homme, batailles, caseHomme, caseLibre, cinqArmes, deuxVolets, enTete, fiche, geste, groupe, ligne } from './fiche';
import { chevIcon, kokuIcon, rankIcon } from './pictos';
import * as M from '../engine/maison';
import { levee as leveeNote, titreMarche, titreMikawa } from './maison';
import { weaponPicto } from './weaponArt';
import imgVillage from '../assets/campagne/hiver-mikawa.webp';

// ---------- textes du carnet : Kamon écrit, à la première personne (directeur de la narration ; accord d'Hervé attendu) ----------
const NOMBRE = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const combien = (n: number) => `${NOMBRE[n] || n} bataille${n > 1 ? 's' : ''}`;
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
  return [`${d.name} est tombé en ${d.province}.`, d.type === 'roi' ? 'Il menait mon armée.' : '', n === 1 ? 'C\'était sa première bataille.' : n > 1 ? `Il avait livré ${combien(n)} sous mes couleurs.` : '', DERNIERS_SOINS[place % DERNIERS_SOINS.length]].filter(Boolean).join(' ');
}
const SUITES: Record<Exclude<S.WoundKey, 'cicatrice' | 'convalescence'>, string> = { bras: 'ne lève plus le bras droit', jambe: 'ne marche plus sans bâton', cotes: 'ne respire plus sans douleur', oeil: 'ne voit plus que d\'un œil' };
export function texteAdieu(m: Member, reponse?: 'oui' | 'non', eleve?: string): string {
  const plaie = m.wounds.find((w): w is Exclude<S.WoundKey, 'cicatrice' | 'convalescence'> => w !== 'cicatrice' && w !== 'convalescence'), n = m.batailles || 0;
  const debut = plaie ? `${m.name} ${SUITES[plaie]}. Il demande à quitter l'armée.` : `${m.name} ${n > 1 ? `a livré ${combien(n)} sous mes couleurs` : 'me sert depuis longtemps'}. Il demande à quitter l'armée. Il ne l'a demandé qu'une fois.`;
  return debut + (reponse === 'oui' ? ` J'ai accepté. Il garde sa maison et sa part de riz.${eleve ? ` Cet hiver, il apprend son métier à ${eleve}.` : ''}` : reponse === 'non' ? ' J\'ai refusé. Il a salué, puis il est retourné à son poste.' : '');
}

// ---------- morceaux communs ----------
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
const date = (c: Campaign) => `Fin de l'année ${anReel(c)}, la ${A.ORDINAL[(c.annee || 1) - 1]} sur ${NOMBRE[ANNEES]}`;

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
/** « Les adieux », avant d'arriver au village : une question, un seul clic (Hervé, 29/12/2026). Le jeune qu'on désigne vaut réponse ; à droite, la fiche de l'homme qui demande à partir. */
export function adieuxHtml(c: Campaign): string {
  const a = c.hiver!.adieu!, jeunes = A.eleves(c), seul = dernier(c, a.homme), part = 'Il ne combattra plus, et son arme reste au clan. Avant le printemps, il forme un jeune.' + ` ${renomTexte(ADIEU.oui)}.`;
  const oui = jeunes.length ? reponseHommes(jeunes, 'Le laisser partir', part, seul ? `<span class="hseul">${seul}</span>` : '', 'data-act="adieu" data-r="oui"', n => `Le laisser partir, il forme ${n}`)
    : `<button class="hrep" data-act="adieu" data-r="oui"><b>Le laisser partir</b><span>Il ne combattra plus, et son arme reste au clan. ${c.maison ? '' : 'Il formera le premier homme que le domaine t\'enverra. '}${renomTexte(ADIEU.oui)}.</span>${seul ? `<span class="hseul">${seul}</span>` : ''}</button>`;
  return `<div class="carnet p-adieux deux">${enTete({ titre: `${esc(a.homme.name)} demande à quitter l'armée`, dit: fr(texteAdieu(a.homme).replace(' Il demande à quitter l\'armée.', '')), droite: `Fin de l'année ${anReel(c)}` })}
    ${deuxVolets(`<div class="hreps" role="group" aria-label="Ta réponse">${oui}<button class="hrep" data-act="adieu" data-r="non"><b>Le garder dans l'armée</b><span>Il garde ses étoiles et pourra repartir au printemps. ${renomTexte(ADIEU.non)}.</span></button></div>`, ficheAdieu(a.homme))}</div>`;
}
export const ficheAdieu = (m: Member) => fiche(m, { cle: String(m.cid), situation: batailles(m.batailles) });

/** Clé d'un prétendant : il n'est pas encore du clan, donc sans numéro. */
export const cleP = (t: S.UnitType) => 'p-' + t;
/** Un homme de la page « Le départ », prétendants compris, avec l'arme qu'il portera au printemps. */
export function homme(c: Campaign, cle: string): Homme | null {
  const j = c.hiver?.jeune; if (cle === 'jeune') return j && !j.cid ? { ...j, portrait: j.portrait!, weapon: 'katana' } : null;
  const p = A.pretendants(c).find(x => cleP(x.type) === cle); if (p) return { ...p, portrait: p.portrait!, weapon: 'katana' };
  const m = A.disponibles(c).find(x => String(x.cid) === cle), a = m && A.armeDe(c, m); return m ? { ...m, weapon: a?.type || m.weapon } : null;
}
/** Sa fiche : à l'hiver, changer d'arme ne coûte rien, on puise au râtelier. `ouvert` : l'homme dont on regarde les armes possibles. */
export function ficheDepart(c: Campaign, cle: string, ouvert: number | null): string {
  const h = homme(c, cle); if (!h) return '<aside class="ct"></aside>';
  const m = A.disponibles(c).find(x => String(x.cid) === cle), trop = S.TYPES[h.type].cost > A.placeDepart(c);
  if (cle === 'jeune') return fiche(h, { cle, situation: h.xp ? 'A déjà combattu' : batailles(0), actes: ligne(kokuIcon(20), 'Aider sa famille', geste({ attrs: 'data-act="accueillir"', verbe: 'Accueillir', prix: M.JEUNES.prix, titre: `Accueillir ${esc(h.name)}`, non: c.koku < M.JEUNES.prix ? `Il te manque ${M.JEUNES.prix - c.koku} koku.` : '', dit: 'Il rejoint ton clan pour de bon.' })) });
  if (!m) return fiche(h, { cle, situation: (h.xp ? 'A déjà combattu' : batailles(0)) + (trop ? '<br>La levée ne suffit pas pour le prendre' : '') });
  const qui = `data-cid="${m.cid}"`, a = A.armeDe(c, m), l = A.aConfier(c), recue = a && l.some(x => x.id === a.id), part = c.hiver!.partent.includes(m.cid);
  const nom = a ? `${esc(a.surnom || S.WEAPONS[a.type].name)}<small>${esc(courte(a))}</small>` : S.WEAPONS[h.weapon].name;
  const changer = geste({ attrs: `data-act="arms" ${qui}`, verbe: 'Changer', titre: 'Prendre une arme du râtelier', non: l.length ? '' : 'Aucune autre arme au râtelier.' });
  const ratelier = ouvert === m.cid && l.length ? `<div class="crat" role="group" aria-label="Armes du râtelier">${recue ? `<button data-act="confier" data-arme="${a!.id}"><b>Reprendre la sienne</b></button>` : ''}${l.map(x => { const chez = A.confieeA(c, x.id), lui = chez === m.cid, autre = chez !== null && !lui ? A.disponibles(c).find(y => y.cid === chez) : null;
    return `<button${lui ? ' class="on" aria-pressed="true"' : ''} data-act="confier" data-arme="${x.id}" ${qui}>${weaponPicto(x.type, 22)}<b>${esc(x.surnom || S.WEAPONS[x.type].name)}</b><small>${autre ? `Confiée à ${esc(autre.name)}` : esc(courte(x))}</small></button>`; }).join('')}</div>` : '';
  const arme = m.neuf && !recue ? cinqArmes(h, () => `data-act="armeNeuf" ${qui}`) : ligne(weaponPicto(h.weapon, 22), nom, changer);
  const taisho = A.sansChef(c) && !m.neuf ? ligne(rankIcon('roi', 15), 'Taishō', `<button class="cg confier" data-act="nommerHiver" ${qui}>Nommer taishō</button>`) : '';
  return fiche(h, { cle, plus: m.neuf ? boutonVisage(`data-act="visage" ${qui}`, m.name) : '', situation: [part ? 'Part au printemps' : trop ? 'Reste à Mikawa : la levée ne suffit pas' : 'Reste à Mikawa', batailles(m.batailles)].join('<br>'), actes: arme + ratelier + taisho + (c.hiver!.jeune?.cid === m.cid ? ligne(kokuIcon(20), 'Il vient d\'arriver', geste({ attrs: 'data-act="rendreJeune"', verbe: 'Le rendre aux siens', titre: `${esc(m.name)} rentre chez lui`, dit: 'Tes koku te sont rendus.' })) : '') });
}
const levee = (c: Campaign) => { const n = A.leveeDepart(c), cap = capFor(0); return `<span class="hlev"><span class="chevs" aria-hidden="true">${Array.from({ length: cap }, (_, i) => `<i class="${i >= n ? 'v' : ''}">${chevIcon(17)}</i>`).join('')}</span>Levée : <b>${n} sur ${cap}</b></span>`; };
/** Le départ : l'armée sur sa feuille claire, ceux qui restent, les prétendants ; un clic fait passer un homme d'un groupe à l'autre, sa fiche est à droite. */
export function departHtml(c: Campaign, vue: string | null, ouvert: number | null): string {
  const l = A.disponibles(c), part = A.partants(c), reste = parRang(l.filter(m => !part.includes(m))), pr = A.pretendants(c), libre = A.placeDepart(c), chef = A.sansChef(c), vu = vue && homme(c, vue) ? vue : String((part[0] || reste[0])?.cid ?? (pr[0] ? cleP(pr[0].type) : 'jeune'));
  const tuile = (m: Member) => { const on = part.includes(m), trop = !on && S.TYPES[m.type].cost > libre;
    return caseHomme(m, { cle: String(m.cid), attrs: m.neuf && !c.maison ? `data-act="rendre" data-cid="${m.cid}"` : `data-act="${trop ? 'voir' : 'choisir'}" data-cid="${m.cid}" aria-pressed="${on}"`, vu: String(m.cid) === vu, pale: trop,
      dit: trop ? 'La levée ne suffit pas : laisse d\'abord un homme à Mikawa' : m.neuf && !c.maison ? `Un clic : ${esc(m.name)} redevient prétendant` : on ? 'Il part. Un clic : il reste à Mikawa' : 'Il reste. Un clic : il part' }); };
  const neufs = pr.map(p => { const trop = S.TYPES[p.type].cost > libre;
    return caseHomme({ ...p, portrait: p.portrait!, weapon: 'katana' }, { cle: cleP(p.type), attrs: trop ? `data-act="voir" data-cid="${cleP(p.type)}"` : `data-act="appeler" data-type="${p.type}"`, vu: cleP(p.type) === vu, pale: trop, etat: p.xp ? etoiles(p.xp) : '', dit: trop ? 'La levée ne suffit pas' : 'Un clic : il part avec l\'armée' }); });
  const j = c.hiver!.jeune, seul = j && !j.cid ? [caseHomme({ ...j, portrait: j.portrait!, weapon: 'katana' }, { cle: 'jeune', attrs: 'data-act="voir" data-cid="jeune"', vu: vu === 'jeune', etat: j.xp ? etoiles(j.xp) : undefined, dit: 'Un clic : sa fiche' })] : [];
  const foule = reste.length > 5, mi = !!c.maison;
  return `<div class="carnet p-depart deux${part.length > 4 || foule ? ' serre' : ''}"><p class="hintro">${chef ? `Ton armée n'a plus de taishō : nomme un de tes hommes, ${c.maison ? 'ou choisis ton second général' : 'ou prends celui qui se propose'}.` : 'Choisis qui part au printemps. Un clic sur un homme : il part, ou il reste à Mikawa.'}</p>
    ${deuxVolets(groupe([...part.map(tuile), ...(libre ? [caseLibre] : [])], 5, { titre: mi ? titreMarche('Partent au printemps') : 'Partent au printemps', note: mi ? leveeNote(A.leveeDepart(c), capFor(0)) : levee(c), cls: 'clair' })
      + (seul.length ? groupe(seul, 5, { titre: 'Un jeune du village se présente', cls: 'petit' }) : '')
      + groupe(reste.map(tuile), foule ? 4 : 5, { titre: mi ? titreMikawa('Restent à Mikawa') : 'Restent à Mikawa', cls: foule ? 'petit' : '', vide: l.length ? 'Tous tes hommes partent.' : 'Aucun homme n\'est rentré.' })
      + (mi ? '' : groupe(neufs, 5, { titre: 'Les prétendants', note: pr.some(p => p.xp) ? 'Un seul a déjà combattu' : 'N\'ont jamais combattu', cls: 'neufs' })), ficheDepart(c, vu, ouvert))}</div>`;
}
