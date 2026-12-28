/* Kenbu – la chronique du clan (Hervé, 26/12/2026), sans affichage. Chaque étape de l'année laisse un fait (bataille, village, sanctuaire) et une phrase
 * de Kamon ; à la fin de l'année, tout est rangé dans `c.chroniques`, car le printemps efface la route et les résultats (partir, annees.ts).
 * Vraies années : 1538 à 1541 ; une année perdue fait avancer le calendrier elle aussi. « Les trois provinces » n'ont pas de chronique.
 * Les phrases sont acceptées par Hervé (https://claude.ai/artifact/VRBHbXFTCb5eVfVtpCt2WG) : ne pas les réécrire sans son accord. */
import { type ObjectiveKind, type UnitType, rng } from './board';
import { type Arme, toutes } from './armesClan';
import type { Campaign, MapNode, NodeKind } from './campaign';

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
  phrase?: string;
}
export interface Chronique { an: number; gagnee: boolean; faits: Fait[]; partis: number; rentres: number; /** hommes encore gardés en otage quand l'armée rentre */ otages?: number; armes: Arme[]; /** chaque homme parti cette année, et ce qu'il est devenu (absent avant le 28/12/2026) */ hommes?: Bilan }
/** Rentrés avec l'armée, blessés renvoyés plus tôt à Mikawa, otages, morts (avec la province, celle où ils allaient s'ils sont tombés en route). */
export interface Bilan { rentres: Homme[]; blesses: Homme[]; otages: Homme[]; morts: Homme[] }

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
export const texteFait = (f: Fait) => (f.phrase && PHRASES[f.phrase] ? PHRASES[f.phrase].dit(f) : '');
/** Dernière ligne de l'année. */
export const texteFin = (a: Chronique) => (a.gagnee ? 'Le fort d\'Ōmi est à nous. Nous rentrons à Mikawa pour y passer l\'hiver.' : a.rentres ? 'Le fort d\'Ōmi a tenu. Nous rentrons à Mikawa. J\'écrirai au shogun moi-même.' : 'Aucun homme n\'est rentré. J\'ai refermé le registre et j\'ai fait appeler les familles.');

/** Ce qui s'est passé, puis contre qui ou où : le lieu est toujours une province, l'ennemi toujours « le clan … » (Hervé, 28/12/2026 : « Ōmi contre Kurogane » mélangeait tout). */
export function titres(f: Fait): [string, string] {
  if (f.kind === 'village') return ['Halte dans un village', `en ${f.province}`];
  if (f.kind === 'sanctuaire') return ['Halte au sanctuaire', `en ${f.province}`];
  const clan = `le clan ${f.clan}`;
  if (f.kind === 'chateau') return [f.won ? `Prise du fort ${de(f.province)}` : `Échec au fort ${de(f.province)}`, `tenu par ${clan}`];
  return [`${!f.won ? 'Bataille perdue' : f.goal === 'col' ? 'Col tenu' : f.goal === 'escorte' ? 'Escorte réussie' : f.kind === 'elite' ? 'Camp pris' : 'Bataille'} en ${f.province}`, `contre ${clan}`];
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

// ---------- tenir la chronique ----------
export function noter(c: Campaign, n: MapNode, x: Partial<Fait> = {}) {
  if (c.genre) return;
  const l = c.chronique ||= [], f: Fait = { step: n.step, province: n.province, kind: n.kind, ...(n.kind === 'village' || n.kind === 'sanctuaire' ? {} : { clan: n.clan }), morts: [], blesses: 0, ...x }, pieges = (c.embuscades || []).filter(e => e.step === n.step).flatMap(e => e.morts);
  if (pieges.length) f.enRoute = pieges;
  f.phrase = choisirPhrase(f, l.map(y => y.phrase), rng(c.seed * 233 + n.id * 41)); l.push(f);
}
/** Fin de l'année, avant l'hiver : `c.annees` ne la compte pas encore. */
export function clore(c: Campaign, gagnee: boolean) {
  const faits = c.chronique || [], ids = faits.flatMap(f => f.armes || []), prix = (a: Arme) => (a.qualite === 'renom' ? 2 : a.surnom ? 1 : 0), morts = faits.reduce((n, f) => n + f.morts.length, 0) + (c.embuscades || []).reduce((n, e) => n + e.morts.length, 0);
  const armes = toutes(c).filter(a => ids.includes(a.id)).sort((a, b) => prix(b) - prix(a) || ids.indexOf(b.id) - ids.indexOf(a.id)).slice(0, 2);
  // un otage est parti avec l'armée et n'est pas encore rentré ; un blessé renvoyé à Mikawa est déjà rentré (on ne le compte pas si personne d'autre ne rentre : la dernière ligne de l'année le dit)
  const otages = (c.village || []).filter(m => m.otage).length, rentres = c.clan.length && c.clan.length + (c.village || []).filter(m => m.repos).length;
  const h = ({ name, type, portrait }: Homme, province?: string): Homme => ({ name, type, portrait, ...(province ? { province } : {}) }), ou = (step: number) => c.nodes.find(n => n.step === step && c.path.includes(n.id))?.province, village = c.village || [];
  const hommes: Bilan = { rentres: c.clan.map(m => h(m)), blesses: village.filter(m => m.repos).map(m => h(m)), otages: village.filter(m => m.otage).map(m => h(m)),
    morts: [...(c.embuscades || []).map(e => ({ step: e.step - 0.5, l: e.morts, p: ou(e.step) })), ...faits.map(f => ({ step: f.step, l: f.morts, p: f.province }))].sort((a, b) => a.step - b.step).flatMap(x => x.l.map(m => h(m, x.p))) };
  (c.chroniques ||= []).push(JSON.parse(JSON.stringify({ an: AN_1 + (c.annees || []).length, gagnee, faits, partis: morts + rentres + otages, rentres, ...(otages ? { otages } : {}), armes, hommes })));
  c.chronique = undefined;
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
