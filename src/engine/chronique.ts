/* Kenbu – la chronique du clan (Hervé, 26/12/2026), sans affichage. Chaque étape de l'année laisse un fait (bataille, village, sanctuaire) et une phrase
 * de Kamon ; à la fin de l'année, tout est rangé dans `c.chroniques`, car le printemps efface la route et les résultats (partir, annees.ts).
 * Vraies années : 1538 à 1541 ; une année perdue fait avancer le calendrier elle aussi. « Les trois provinces » n'ont pas de chronique.
 * Les phrases sont acceptées par Hervé (https://claude.ai/artifact/VRBHbXFTCb5eVfVtpCt2WG) : ne pas les réécrire sans son accord. */
import { type ObjectiveKind, type UnitType, rng } from './board';
import { type Arme, toutes } from './armesClan';
import { type Moment, moments } from './moments';
import { ALLIE } from './recit';
import { siteDe } from './sites';
import type { Campaign, MapNode, NodeKind } from './campaign';
import { dit as ditRencontre, titre as titreRencontre, type Reponse } from './rencontres';

export const AN_1 = 1538;
export type Homme = { name: string; type: UnitType; portrait?: number; province?: string };
export interface Fait {
  step: number; province: string; kind: NodeKind;
  /** Bataille : clan affronté, issue, objectif rempli, morts, nombre de blessés, chef ennemi tué, taishō mort. */
  clan?: string; won?: boolean; goal?: ObjectiveKind; morts: Homme[]; blesses: number; chef?: string; taisho?: string;
  /** Celui de nos hommes qui a donné le coup décisif, et s'il en reste une image. */
  heros?: string; image?: boolean;
  /** Morts dans une embuscade, en marchant vers cette province. */
  enRoute?: Homme[];
  /** Dernière bataille de l'année : le château, ou l'armée morte. */
  fin?: boolean;
  /** Armes entrées au clan ce jour-là. */
  armes?: number[];
  /** Ce que la bataille, ou le riz laissé aux moines, a changé à la renommée. */
  renom?: number;
  phrase?: string;
  /** Rencontre sur la route (rencontres.ts) : ce que Kamon a répondu, et l'homme dont il parle. */
  reponse?: Reponse; homme?: string;
}
export interface Chronique { an: number; gagnee: boolean; faits: Fait[]; partis: number; rentres: number; /** hommes encore gardés en otage quand l'armée rentre */ otages?: number; armes: Arme[]; /** chaque homme parti cette année, et ce qu'il est devenu (absent avant le 28/12/2026) */ hommes?: Bilan; /** pages d'histoire de l'année, et signatures retirées quand l'année avait son histoire (absents avant le 29/12/2026) */ moments?: Moment[]; /** province du dernier site */ but?: string; retirees?: string[] }
/** Rentrés avec l'armée, blessés renvoyés plus tôt à Mikawa, otages, morts (avec la province, celle où ils allaient s'ils sont tombés en route). */
export interface Bilan { rentres: Homme[]; blesses: Homme[]; otages: Homme[]; morts: Homme[]; /** laissés en garde dans un village */ gardes?: Homme[] }

/** Première année de la marche en cours, ou de celle qui vient de finir quand le clan passe l'hiver ou que la partie est finie. */
export const anReel = (c: Campaign) => { const n = (c.annees || []).length; return AN_1 + (n && (c.hiver || c.status !== 'en_cours') ? n - 1 : n); };
/** Nom de l'image du coup décisif d'une étape. */
export const cleImage = (c: Campaign, an: number, step: number) => `${c.cle ?? c.seed}/${an}/${step}`;

// ---------- les phrases de Kamon ----------
const de = (p: string) => (/^[aeiouyâêîôûéèāēīōū]/i.test(p) ? 'd\'' : 'de ') + p;
const liste = (l: string[]) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0]);
type Phrase = { /** ordre de préférence : la plus petite valeur d'abord */ rang: number; quand: (f: Fait) => boolean; dit: (f: Fait) => string };
const enRoute = (f: Fait) => f.kind !== 'chateau' && f.step > 0;
const gagneeSansMort = (f: Fait) => !!f.won && !f.morts.length;
/** Bataille perdue : les morts sont nommés à la suite. */
const restes = (f: Fait) => (f.morts.length ? ` ${liste(f.morts.map(m => m.name))} ${f.morts.length > 1 ? 'sont restés' : 'est resté'} là-bas.` : '');
export const PHRASES: Record<string, Phrase> = {
  taisho: { rang: 0, quand: f => !!f.taisho, dit: f => `${f.taisho} menait mon armée. Il est mort en ${f.province}.${f.fin ? '' : ' Un autre a pris sa place le soir même.'}` },
  un1: { rang: 1, quand: f => !!f.won && f.morts.length === 1 && enRoute(f), dit: f => `Nous avons pris le passage. ${f.morts[0].name} n'est pas rentré.` },
  un2: { rang: 1, quand: f => !!f.won && f.morts.length === 1, dit: f => `Le rapport tenait en trois lignes. La dernière portait le nom ${de(f.morts[0].name)}.` },
  un3: { rang: 1, quand: f => !!f.won && f.morts.length === 1, dit: f => `Ce soir, il restait un bol de riz. C'était celui ${de(f.morts[0].name)}.` },
  des1: { rang: 1, quand: f => !!f.won && f.morts.length > 1, dit: f => `La bataille est gagnée. ${liste(f.morts.map(m => m.name))} ne sont pas rentrés.` },
  des2: { rang: 1, quand: f => !!f.won && f.morts.length > 1 && !f.taisho, dit: f => `Le taishō m'a donné les noms avant de s'asseoir : ${f.morts.map(m => m.name).join(', ')}.` },
  col: { rang: 2, quand: f => f.goal === 'col', dit: () => 'L\'ordre était de tenir le col. Ils l\'ont tenu.' },
  escorte: { rang: 2, quand: f => f.goal === 'escorte', dit: () => 'Le taishō est passé. Les autres ont tenu la route derrière lui.' },
  chef1: { rang: 3, quand: f => !!f.won && !!f.chef, dit: f => `${f.chef} commandait en face. J'ai fait rendre son corps aux siens.` },
  chef2: { rang: 3, quand: f => !!f.won && !!f.chef, dit: f => `${f.chef} est mort au milieu de ses hommes. Ils ont demandé à l'emporter. J'ai accepté.` },
  coup1: { rang: 3, quand: f => !!f.won && !!f.heros, dit: f => `C'est ${f.heros} qui a mis fin au combat. Il n'en a pas parlé, les autres me l'ont dit.` },
  coup2: { rang: 3, quand: f => !!f.won && !!f.heros, dit: f => `${f.heros} a mis fin au combat. Il a nettoyé son arme, puis il a dormi jusqu'au matin.` },
  tous1: { rang: 3, quand: gagneeSansMort, dit: () => 'Tous les hommes sont rentrés. Je les ai comptés deux fois.' },
  tous2: { rang: 3, quand: gagneeSansMort, dit: () => 'Le taishō m\'a fait son rapport debout. Il n\'avait aucun nom à me donner.' },
  tous3: { rang: 3, quand: f => gagneeSansMort(f) && f.blesses > 1 && enRoute(f), dit: f => `La route ${de(f.province)} est ouverte. Les blessés suivront dans les chariots.` },
  perdue1: { rang: 4, quand: f => f.won === false, dit: f => 'J\'ai donné l\'ordre de repli trop tard.' + restes(f) },
  perdue2: { rang: 4, quand: f => f.won === false && enRoute(f) && !f.fin, dit: f => `Nous avons quitté ${f.province} de nuit, sans allumer de feux.` + restes(f) },
  perdue3: { rang: 4, quand: f => f.won === false, dit: f => 'La bataille est perdue. L\'ordre d\'attaquer était le mien.' + restes(f) },
  village: { rang: 5, quand: f => f.kind === 'village', dit: () => 'Nous nous sommes arrêtés dans un village. Des guérisseurs y vivaient.' },
  sanctuaire: { rang: 5, quand: f => f.kind === 'sanctuaire', dit: () => 'Nous nous sommes arrêtés au sanctuaire. Les hommes ont dormi à l\'abri.' },
};
/** Jamais deux fois la même phrase dans l'année ; tout dit : les morts sont montrés, sans phrase. */
export function choisirPhrase(f: Fait, dites: (string | undefined)[], rand: () => number): string | undefined {
  const l = Object.entries(PHRASES).filter(([k, p]) => !dites.includes(k) && p.quand(f)), r = Math.min(...l.map(([, p]) => p.rang)), t = l.filter(([, p]) => p.rang === r);
  return t.length ? t[Math.floor(rand() * t.length)][0] : undefined;
}
export const texteFait = (f: Fait) => (f.kind === 'rencontre' ? ditRencontre(f) : f.phrase && PHRASES[f.phrase] ? PHRASES[f.phrase].dit(f) : '');
/** Site où l'année a fini ; perdue plus tôt, on ne le connaît que par son histoire. */
const site = (a: Chronique) => siteDe(a.faits.find(f => f.kind === 'chateau')?.province ?? a.but);
/** Dernière ligne de l'année. */
export const texteFin = (a: Chronique) => (a.gagnee ? `${maj(site(a).le)} est à nous. Nous rentrons à Mikawa pour y passer l'hiver.` : a.rentres ? `${maj(site(a).le)} a tenu. Nous rentrons à Mikawa. J'écrirai au shogun moi-même.` : 'Aucun homme n\'est rentré. J\'ai refermé le registre et j\'ai fait appeler les familles.');

/** Ce qui s'est passé, puis contre qui ou où : le lieu est toujours une province, l'ennemi toujours « le clan … » (Hervé, 28/12/2026 : « Ōmi contre Kurogane » mélangeait tout). */
export function titres(f: Fait): [string, string] {
  if (f.kind === 'village') return ['Halte dans un village', `en ${f.province}`];
  if (f.kind === 'sanctuaire') return ['Halte au sanctuaire', `en ${f.province}`];
  if (f.kind === 'rencontre') return [titreRencontre(f), `en ${f.province}`];
  const clan = `le clan ${f.clan}`;
  if (f.kind === 'chateau') return [f.won ? `Prise ${siteDe(f.province).du}` : `Échec ${siteDe(f.province).au}`, `tenu par ${clan}`];
  return [`${!f.won ? 'Bataille perdue' : f.goal === 'col' ? 'Col tenu' : f.goal === 'escorte' ? 'Escorte réussie' : f.goal === 'messager' ? 'Messager arrêté' : f.goal === 'riz' ? 'Riz sauvé' : f.kind === 'elite' ? 'Camp pris' : 'Bataille'} en ${f.province}`, `contre ${clan}`];
}
/** Les morts de l'année, dans l'ordre ; une chronique d'avant le 28/12/2026 ne connaît que ceux-là. */
export const mortsDe = (a: Chronique): Homme[] => a.hommes?.morts ?? a.faits.flatMap(f => [...(f.enRoute || []), ...f.morts].map(m => ({ ...m, province: f.province })));

const N = ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const nb = (n: number, fem = false) => (n === 1 && fem ? 'une' : N[n] ?? String(n)), maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), s = (n: number) => (n > 1 ? 's' : '');
/** « Sept batailles gagnées, une perdue. » et « Six hommes partis, quatre rentrés, un laissé en otage. » */
export function resume(a: Chronique): [string, string] {
  const g = a.faits.filter(f => f.won).length, p = a.faits.filter(f => f.won === false).length;
  const b = g ? `${maj(nb(g, true))} bataille${s(g)} gagnée${s(g)}${p ? `, ${nb(p, true)} perdue${s(p)}` : ''}.` : `${maj(nb(p, true))} bataille${s(p)} perdue${s(p)}.`;
  return [b, `${maj(nb(a.partis))} homme${s(a.partis)} parti${s(a.partis)}, ${a.rentres === a.partis && a.partis > 1 ? 'tous' : nb(a.rentres)} rentré${s(a.rentres)}${a.otages ? `, ${nb(a.otages)} laissé${s(a.otages)} en otage` : ''}.`];
}

// ---------- l'année en quelques lignes (« L'enjeu », essai validé par Hervé le 29/12/2026) ----------
/** Un événement de l'année : une bataille (son issue), une halte, ou une page d'histoire qu'on peut relire (`page` : sa place dans `moments`). */
export interface Evenement { titre: string; texte: string; issue?: 'victoire' | 'defaite'; page?: number; /** ce qu'il a changé à la renommée */ renom?: number }
const morts = (l: Homme[], fin = '') => (l.length ? `${liste(l.map(m => m.name))} ${l.length > 1 ? 'sont morts' : 'est mort'}${fin}.` : '');
/** Résumés écrits par Claude, à corriger par Hervé dans le jeu. */
function page(m: Moment, tous: Moment[]): [string, string] | null {
  const r = m.reponse;
  switch (m.scene) {
    case 'ordre': return ['L\'ordre', 'Un officier est venu m\'arrêter. L\'ordre ne portait pas le sceau de mon maître. Je n\'ai pas suivi cet homme.'];
    case 'sceaux': return ['L\'acte', 'Douze clans m\'accusent d\'avoir voulu faire tuer le shogun. Un clan peut retirer sa signature. L\'un des douze garde l\'acte : s\'il le rend, l\'accusation tombe.'];
    case 'lettres': return ['Les lettres', 'J\'ai écrit aux douze clans.' + (tous.some(x => x.scene === 'rendues') ? ' Les lettres sont revenues sans avoir été ouvertes.' : '')];
    case 'comptes': return ['Les comptes', r === 'nous' ? 'J\'ai donné tout le riz aux familles des Hishi.' : r === 'deux' ? 'J\'ai partagé le riz entre nos familles et celles d\'en face.' : 'J\'ai compté le riz dû aux familles.'];
    case 'insigne': return ['L\'insigne', 'L\'homme qui a voulu tuer le shogun portait notre insigne. Il a été cousu dans nos ateliers.'];
    case 'ami': return ['Le vieil ami', 'Le seigneur de Yukishiro a signé pour que ma peine soit l\'exil et non la mort. Il m\'a dit où est l\'acte : au fort d\'Ōmi.'];
    case 'remis': return ['L\'acte remis', 'Le clan Kurogane m\'a rendu l\'acte. Les douze signatures ne valent plus rien.'];
    case 'envoye': return ['L\'envoyé du shogun', 'Il a brûlé l\'acte devant moi. Je ne suis plus accusé de rien.'];
    case 'pont': return ['Le pont', `La crue a emporté un pont à Mikawa. ${r === 'oui' ? 'J\'ai envoyé des hommes pour le rebâtir.' : 'Je n\'ai envoyé personne.'}`];
    case 'recolte': return ['La récolte', `À Mikawa, un grain sur trois est vide. ${r === 'oui' ? 'J\'ai rendu une part du riz.' : 'J\'ai gardé le riz pour l\'armée.'}`];
    // les pages de la renommée
    case 'lame': return ['La lame de renom', r === 'oui' ? 'J\'ai gardé la lame du clan vaincu.' : 'J\'ai rendu la lame à la famille du clan vaincu.'];
    case 'corps': return ['Le corps du seigneur', r === 'oui' ? `J'ai fait ramener le seigneur du clan ${m.clan} chez lui.` : `J'ai laissé le corps du seigneur du clan ${m.clan} au temple voisin.`];
    case 'appel': return ['L\'appel d\'un clan', `Le clan ${m.clan} a demandé des hommes contre ses voisins. ${r === 'oui' ? 'J\'en ai envoyé.' : 'J\'ai refusé.'}`];
    case 'refugies': return ['Les réfugiés', `Une trentaine de personnes se cachaient dans un bois. ${r === 'oui' ? 'Mes hommes les ont escortées jusqu\'à la vallée.' : 'Je leur ai montré le chemin le plus sûr.'}`];
    // deuxième année, « L'ordre »
    case 'mandat': return ['L\'ordre du shogun', 'Je dois soumettre les Mitsuboshi. Leur loi interdit un impôt qui n\'a pas été annoncé dans les villages.'];
    case 'treve': return ['La trêve', 'Gyobu a demandé une trêve pour relever les morts. Il l\'a respectée.'];
    case 'lettre': return ['La lettre à Doan', 'J\'ai prévenu Doan de notre arrivée, parce qu\'il avait refusé de m\'accuser. Il nous a indiqué où l\'eau est bonne.'];
    case 'vivres': return ['Le riz de l\'armée', r === 'oui' ? 'J\'ai acheté du riz aux villages.' : 'J\'ai réduit les rations.'];
    case 'offre': return ['L\'offre de Doan', 'Doan propose de payer cet hiver, comme sa loi le demande. Le shogun refuse.'];
    case 'moisson': return ['La moisson', r === 'oui' ? 'Nous avons attendu la fin de la moisson. Doan a reçu des hommes.' : 'J\'ai emmené les porteurs avant la fin de la moisson. Les villages ont fermé leurs portes.'];
    case 'exigence': return ['La deuxième lettre', 'Le shogun exige la mort de Doan. J\'ai promis qu\'il mourrait seul.'];
    case 'sel': return ['Le marchand de sel', r === 'oui' ? 'Je l\'ai payé pour qu\'il nous montre un sentier derrière la falaise.' : 'Il voulait 12 koku pour nous montrer un sentier derrière la falaise. J\'ai refusé.'];
    case 'doan': return ['La mort de Doan', 'Il s\'est fait seppuku pour que ses hommes gardent la vie. J\'ai rendu son corps aux siens.'];
    case 'impot': return ['L\'impôt', 'Gyobu l\'a fait lire dans chaque village, puis il l\'a payé en entier.'];
    default: return null; // « Ceux qui rentrent » et l'héritier se lisent avec leur bataille, « Les lettres rendues » avec les lettres
  }
}
/** Toute l'année, dans l'ordre. `signes` : l'année a son histoire de signatures. */
export function evenements(faits: Fait[], l: Moment[], signes: boolean): Evenement[] {
  const out: Evenement[] = [], pages = (k: number) => l.forEach((m, i) => { if (m.apres !== k) return; const t = page(m, l); if (t) out.push({ titre: t[0], texte: t[1], ...(m.renom ? { renom: m.renom } : {}), ...(m.vue ? { page: i } : {}) }); });
  faits.forEach((f, k) => {
    pages(k);
    if (f.won === undefined) { out.push({ titre: f.kind === 'rencontre' ? titreRencontre(f) : `Halte en ${f.province}`, texte: [morts(f.enRoute || [], ' en route'), f.kind === 'rencontre' ? ditRencontre(f) : f.kind === 'village' ? 'Des guérisseurs y soignaient les blessés.' : 'Les hommes ont dormi à l\'abri, au sanctuaire.'].filter(Boolean).join(' '), ...(f.renom ? { renom: f.renom } : {}) }); return; }
    const h = l.find(m => (m.scene === 'heritier' || (m.scene === 'corps' && m.apres === k + 1)) && m.clan === f.clan), ami = f.clan === ALLIE && l.some(m => m.scene === 'ami'), clan = `Le clan ${f.clan}`, chemin = f.step > 0 && f.kind !== 'chateau';
    const suite = f.kind === 'chateau' ? `${clan} ${f.won ? 'tenait' : 'garde'} ${siteDe(f.province).feminin ? 'la barrière' : 'le fort'}.` : signes && f.step === 0 ? (f.won ? 'Sa troupe est repoussée.' : 'Nous avons dû quitter la place.')
      : signes && chemin && ami && f.won ? `${clan} retire sa signature.`
      : signes && chemin && (h || !f.won) ? (h?.mort || h?.scene === 'corps' ? `${f.chef ? `${f.chef}, le seigneur du clan ${f.clan},` : `Le seigneur du clan ${f.clan}`} est mort. Son héritier garde la signature.` : h?.reponse === 'oui' ? `${clan} retire sa signature.${h.otage ? ` ${h.otage} reste chez lui en otage.` : ''}` : `${clan} garde sa signature.`)
        : `C'était contre le clan ${f.clan}.`;
    out.push({ titre: titres(f)[0], texte: [morts(f.enRoute || [], ' en route'), morts(f.morts), suite].filter(Boolean).join(' '), issue: f.won ? 'victoire' : 'defaite', ...(f.renom ? { renom: f.renom } : {}) });
  });
  for (let k = faits.length; k <= Math.max(faits.length, ...l.map(m => m.apres)); k++) pages(k);
  return out;
}
/** L'année en cours, vue comme une chronique pas encore close : pour relire ses batailles sans attendre l'hiver. */
export function enCours(c: Campaign): Chronique {
  const faits = c.chronique || [], ids = faits.flatMap(f => f.armes || []), nu = ({ name, type, portrait }: Homme, province?: string): Homme => ({ name, type, portrait, ...(province ? { province } : {}) });
  return { an: AN_1 + (c.annees || []).length, gagnee: false, faits, partis: 0, rentres: 0, armes: toutes(c).filter(a => ids.includes(a.id)).slice(-2), moments: moments(c), ...(c.recit ? { retirees: c.recit.retirees } : {}),
    hommes: { rentres: [], blesses: [], otages: [], morts: c.memorial.filter(d => !d.vieux).map(d => nu(d, d.province)) } };
}

// ---------- tenir la chronique ----------
export function noter(c: Campaign, n: MapNode, x: Partial<Fait> = {}) {
  if (c.genre) return;
  const l = c.chronique ||= [], f: Fait = { step: n.step, province: n.province, kind: n.kind, ...(n.kind === 'village' || n.kind === 'sanctuaire' || n.kind === 'rencontre' ? {} : { clan: n.clan }), morts: [], blesses: 0, ...x }, pieges = (c.embuscades || []).filter(e => e.step === n.step).flatMap(e => e.morts);
  if (pieges.length) f.enRoute = pieges;
  f.phrase = choisirPhrase(f, l.map(y => y.phrase), rng(c.seed * 233 + n.id * 41)); l.push(f);
}
/** Fin de l'année, avant l'hiver : `c.annees` ne la compte pas encore. */
export function clore(c: Campaign, gagnee: boolean) {
  const faits = c.chronique || [], ids = faits.flatMap(f => f.armes || []), prix = (a: Arme) => (a.qualite === 'renom' ? 2 : a.surnom ? 1 : 0), morts = faits.reduce((n, f) => n + f.morts.length, 0) + (c.embuscades || []).reduce((n, e) => n + e.morts.length, 0);
  const armes = toutes(c).filter(a => ids.includes(a.id)).sort((a, b) => prix(b) - prix(a) || ids.indexOf(b.id) - ids.indexOf(a.id)).slice(0, 2);
  // un otage est parti avec l'armée et n'est pas encore rentré ; un blessé renvoyé à Mikawa est déjà rentré (on ne le compte pas si personne d'autre ne rentre : la dernière ligne de l'année le dit)
  const otages = (c.village || []).filter(m => m.otage).length, rentres = c.clan.length && c.clan.length + (c.village || []).filter(m => m.repos || m.garde).length;
  const h = ({ name, type, portrait }: Homme, province?: string): Homme => ({ name, type, portrait, ...(province ? { province } : {}) }), ou = (step: number) => c.nodes.find(n => n.step === step && c.path.includes(n.id))?.province, village = c.village || [];
  const hommes: Bilan = { rentres: c.clan.map(m => h(m)), blesses: village.filter(m => m.repos).map(m => h(m)), otages: village.filter(m => m.otage).map(m => h(m)), ...(village.some(m => m.garde) ? { gardes: village.filter(m => m.garde).map(m => h(m)) } : {}),
    morts: [...(c.embuscades || []).map(e => ({ step: e.step - 0.5, l: e.morts, p: ou(e.step) })), ...faits.map(f => ({ step: f.step, l: f.morts, p: f.province }))].sort((a, b) => a.step - b.step).flatMap(x => x.l.map(m => h(m, x.p))) };
  (c.chroniques ||= []).push(JSON.parse(JSON.stringify({ an: AN_1 + (c.annees || []).length, gagnee, faits, but: c.nodes.find(n => n.kind === 'chateau')?.province, partis: morts + rentres + otages, rentres, ...(otages ? { otages } : {}), armes, hommes, moments: moments(c), ...(c.recit ? { retirees: c.recit.retirees } : {}) })));
  c.chronique = undefined; c.moments = undefined;
}
/** Campagne commencée avant la chronique : ce qu'on sait encore de l'année en cours. */
export function retrouver(c: Campaign) {
  if (c.genre || c.chronique || c.hiver || c.status !== 'en_cours') return;
  c.chronique = [];
  c.path.forEach(id => {
    const n = c.nodes.find(x => x.id === id)!, r = c.results[id]; if (!r) return;
    const morts = c.memorial.filter(d => !d.vieux && d.province === n.province).map(({ name, type, portrait }) => ({ name, type, portrait }));
    noter(c, n, r === 'halte' ? {} : { won: r === 'victoire', morts });
  });
}
