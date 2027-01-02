/* Kenbu – moteur de la campagne (sans affichage). Fiche « Kenbu – Mode campagne (proposition) », choix d'Hervé le 21/12/2026 :
 * 8 étapes (6 au départ, 8 depuis le 21/12/2026 au soir : trop court) sur une carte mixte (1re bataille et château fixes, provinces du milieu tirées au hasard), vraies provinces et clans inventés,
 * clan qui dure (XP, blessures, mort définitive), koku, un taishō qui la mène et qu'un survivant remplace s'il meurt, mode Honneur en option.
 * Les règles d'une bataille ne changent pas : la campagne prépare la partie (newGame) et en tire les conséquences (settle). */
import type { Moment } from './moments';
import type { LieuUsage, UsageKey } from './usages';
import {
  type AiLevel, type ClanEntry, type CombatReport, type Game, type Hex, type Objective, type ObjectiveKind, type Player, type TerrainKey, type UnitType, type WeaponKey, type WoundKey,
  TYPES, VALEUR, WEAPON_KEYS, WOUND_KEYS, CELLS, autoPlace, dist, key, level, newGame, placeOn, rng, zoneOf,
} from './board';
import { ARME_CLAN, CARACTERES } from './clans';
import { changerVisage, fillIdentities, nomLibre, pickPortrait, renommer, visageDe, visages, type Identity } from './names';
import { cleVisage, portraitPromu, portraitValide } from './personnages';
import { entrerHiver } from './annees';
import { equiper, forger, lameDuChateau, MAX_RENOM, porteurActuel, precieuse, prisA, ranger, rendre, surnommer, surnomPour, toutes, type Arme } from './armesClan';
import { type Affaires, COUVERTE, DEFAITE, OFFRANDE, RECRUE, REPLI, SOIN, VICTOIRE, bouger, corpsAttendu, niveau, trouverLame } from './renommee';
import { ALLIE, GARDIEN, ROUTE_RECIT, affaibli, apresBataille, enRoute, moinsDeLevee, nouveauRecit, resteALaFerme, sansDoublon, seigneurMort, type Demandes, type Recit } from './recit';
import { DOAN, GYOBU, ROUTE_ORDRE, SOUMIS, contournee, meneurDe, garnison, villagesFermes, type Ordre } from './ordre';
import { siteDe } from './sites';
import { egarer, tenant, tirerLame, type LamePerdue } from './lamePerdue';
import { type Chronique, type Fait, clore, noter, retrouver } from './chronique';
import { jourEtape, saisonDu, type Saison } from './temps';
import type { Embuscade, EmbuscadePassee } from './embuscades';
import { SANCTUAIRE, epuisees, estRoute, tirer, vues, type Rencontre, type Route, type Sanctuaire } from './rencontres';

export const STEPS = 8;
/** Nombre d'étapes d'une campagne : celui de sa carte (les campagnes commencées avec 6 étapes se finissent en 6). */
export const stepsOf = (c: { nodes: MapNode[]; genre?: 'provinces' }) => (c.genre ? CONQUETE.length : Math.max(...c.nodes.map(n => n.step)) + 1);
/** Plafond de points du clan selon l'étape (à partir de 0) : 6, puis 7 après la 2e bataille, puis 8 au château. « Les trois provinces » : 6, puis 1 de plus par province prise. */
export const capFor = (step: number, steps = STEPS) => (steps === CONQUETE.length ? 6 + Math.min(step, 2) : step < 2 ? 6 : step < steps - 1 ? 7 : 8);
/** Chances de survie d'un pion tombé, selon que son camp a gagné ou perdu le combat où il est tombé (Hervé : 75 % / 25 %, puis 50 % en cas de défaite, règle « retraite » du 21/12/2026). */
export const SURVIVE = { won: 0.75, lost: 0.5 };
/** Chance de revenir pour l'homme qui couvre la retraite ; tous les autres rentrent (Hervé, 27/12/2026). */
export const COUVRE = 0.25;
export const MAX_WOUNDS = 2;
/** Blessures ouvertes : celles qui comptent pour la troisième, mortelle. Une blessure soignée n'en est plus une. */
export const ouvertes = (m: { wounds: WoundKey[] }) => m.wounds.filter(w => w !== 'convalescence').length;
/** Kits de soin offerts : le clan en a au moins 2 au début de chaque bataille (Hervé, 25/12/2026 : les PV perdus ne reviennent plus entre deux combats). */
export const KITS_START = 2;
/** Un de plus que les kits offerts : en acheter un au camp garde un sens. */
export const MAX_KITS = 3;
/** Étapes où l'ennemi n'a aucune expérience (Hervé, 21/12/2026 : campagne trop dure). */
export const GREEN_STEPS = 2;
/** Prix au camp, en koku. */
export const PRICES = { soldat: 5, monomi: 5, cavalier: 10, hatamoto: 10, promotion: 15, soin: 8, soinVillage: 4, arme: 4, kit: 6 };
/** Gains : victoire, ennemi achevé, défaite (8 depuis la retraite, Hervé le 21/12/2026) ; doublés en bataille d'élite. */
export const GAINS = { victoire: 10, ennemi: 2, defaite: 8 };
/** Koku en plus quand la bataille est gagnée en remplissant son objectif (Hervé, 21/12/2026). */
export const OBJECTIVE_KOKU = 5;
/** Tours à tenir pour chaque objectif (l'escorte se gagne en arrivant). */
export const HOLD: Record<ObjectiveKind, number> = { col: 6, escorte: 0, messager: 0, riz: 6 };
/** Part des batailles ordinaires (hors 1re bataille et camps retranchés) qui ont un objectif, réglée pour qu'un combat livré sur trois, tous combats compris, en ait un (Hervé, 21/12/2026). */
export const OBJECTIVE_SHARE = 0.8;
export const PROMO_LEVEL = 3;
/** Expérience de plus des ennemis, de la première à la quatrième année (accord d'Hervé, 26/12/2026 : l'année 2 ni plus facile ni beaucoup plus dure). */
export const XP_ANNEE = [0, 1, 2, 3];
/** Expérience des ennemis dans l'année : ce qu'elle monte de la première étape à la dernière, ce qu'ont de plus un camp retranché et le château, et l'écart entre deux hommes. */
export const XP_ENNEMIS = { montee: 4, bonus: 3, ecart: 3 };
export const ANNEES = 4;

export type NodeKind = 'bataille' | 'elite' | 'village' | 'sanctuaire' | 'rencontre' | 'chateau';
export type Relief = 'plaine' | 'montagne' | 'foret' | 'delta';
export interface Province { name: string; relief: Relief }
/** Provinces réelles de l'époque Sengoku ; le relief donne plus de collines, de forêts ou de marais. */
export const PROVINCES: Province[] = [
  { name: 'Kai', relief: 'montagne' }, { name: 'Shinano', relief: 'montagne' }, { name: 'Hida', relief: 'montagne' }, { name: 'Sagami', relief: 'montagne' },
  { name: 'Echigo', relief: 'delta' }, { name: 'Settsu', relief: 'delta' }, { name: 'Etchū', relief: 'delta' }, { name: 'Ise', relief: 'delta' },
  { name: 'Kii', relief: 'foret' }, { name: 'Echizen', relief: 'foret' }, { name: 'Kōzuke', relief: 'foret' },
  { name: 'Mikawa', relief: 'plaine' }, { name: 'Musashi', relief: 'plaine' }, { name: 'Ōmi', relief: 'plaine' },
  { name: 'Suruga', relief: 'plaine' }, { name: 'Harima', relief: 'plaine' },
  { name: 'Shimotsuke', relief: 'montagne' }, { name: 'Tamba', relief: 'montagne' }, { name: 'Kazusa', relief: 'delta' }, { name: 'Izu', relief: 'foret' },
  { name: 'Tōtōmi', relief: 'plaine' },
];
/** Ce que chaque province a de connu, en quelques mots (accord d'Hervé, 26/12/2026) : une simple indication écrite, sans décor ni règle.
 *  Faits vérifiés pour 1538 à 1541, les années de la campagne. */
export const REPERES: Record<string, string> = {
  Mikawa: 'Sur les terres de ton clan', Shinano: 'Au cœur des hautes montagnes', Kai: 'Près d\'une mine d\'or', Suruga: 'Au pied du mont Fuji',
  Sagami: 'Près du Grand Bouddha de Kamakura', Kazusa: 'Au bord du grand océan', Izu: 'Près des sources chaudes de Shuzenji',
  Shimotsuke: 'Près des sanctuaires de Nikkō', Kōzuke: 'Au pied du volcan Asama', Musashi: 'Dans la grande plaine de l\'est',
  Echigo: 'Sur la côte des grandes neiges', Etchū: 'Au pied du mont Tateyama', Hida: 'Au pays des charpentiers',
  Echizen: 'Près de la vallée fortifiée d\'Ichijōdani', Tamba: 'Sur la route de Kyōto', Ise: 'Près du grand sanctuaire d\'Ise',
  Harima: 'Au bord de la mer Intérieure', Settsu: 'Près du port de Hyōgo', Kii: 'Près des monastères du mont Kōya', Ōmi: 'Au bord du lac Biwa',
  Tōtōmi: 'Au bord du fleuve Ōi',
};
/** Clans inventés (aucun clan historique). */
export const CLANS = ['Kurogane', 'Shiranami', 'Akagiri', 'Tsukikage', 'Mizuchi', 'Hayate', 'Kagaribi', 'Usugumo', 'Aonami', 'Yukishiro', 'Karasuba', 'Homura'];
/** Histoire fixe : départ et château (carte mixte). */
export const START_PROVINCE = 'Mikawa', CASTLE_PROVINCE = 'Ōmi';
/** Provinces possibles à chaque étape du milieu (1 à 6) : la marche fait une boucle crédible sur la carte, de Mikawa vers l'est et le nord,
 *  puis redescend sur Ōmi par l'ouest. Chaque liste est rangée du nord au sud, pour que les routes relient des voisines ; les provinces trop proches d'Ōmi ou l'une de l'autre (Owari, Mino, Iga) sont écartées pour que leurs dessins ne se touchent pas (Hervé, 21/12/2026). */
export const STEP_PROVINCES: string[][] = [[], ['Shinano', 'Kai', 'Suruga'], ['Sagami', 'Kazusa', 'Izu'], ['Shimotsuke', 'Kōzuke', 'Musashi'], ['Echigo', 'Etchū', 'Hida'], ['Echizen', 'Tamba', 'Ise'], ['Harima', 'Settsu', 'Kii']];

/** « Les trois provinces » (Hervé, 24/12/2026) : une campagne courte. Le clan tient Mikawa et prend les trois provinces voisines, dans l'ordre qu'il veut.
 *  `koku` : la récolte. Chaque province tenue donne la sienne après chaque victoire, en plus du butin : l'ordre des conquêtes compte.
 *  Tout le reste suit les règles de la campagne ; une bataille perdue laisse la province à l'ennemi, on peut y revenir. */
export const CONQUETE: { province: string; clan: string; koku: number }[] = [
  { province: 'Suruga', clan: 'Mitsuboshi', koku: 6 }, { province: 'Shinano', clan: 'Yukishiro', koku: 8 }, { province: 'Ise', clan: 'Kurogane', koku: 12 },
];
/** Expérience moyenne des ennemis selon le nombre de provinces déjà prises. */
export const XP_CONQUETE = [0, 2, 4];
export const recolteDe = (province: string) => CONQUETE.find(p => p.province === province)?.koku || 0;

export interface MapNode { id: number; step: number; kind: NodeKind; province: string; relief: Relief; next: number[]; clan?: string; /** objectif de la bataille (absent : battre l'ennemi) */ goal?: ObjectiveKind; /** une partie de l'armée ennemie se cache */ caches?: boolean; /** rencontre faite au sanctuaire ou sur la route (absente : pas encore visité) */ event?: Sanctuaire | Route }
export interface Member { cid: number; type: UnitType; weapon: WeaponKey; name: string; portrait: number; xp: number; wounds: WoundKey[]; /** ce qu'est son arme (armesClan.ts) ; absente dans « Les trois provinces » */ arme?: Arme; /** batailles livrées pour ce clan (absent dans une campagne commencée avant le 26/12/2026) */ batailles?: number; /** gardé en otage jusqu'à l'hiver : il ne s'entraîne pas */ otage?: boolean; /** le clan qui le garde (absent dans une campagne commencée avant le 28/12/2026) */ chez?: string; /** blessé renvoyé à Mikawa jusqu'à l'hiver : il se remet, il ne s'entraîne pas */ repos?: boolean; /** en garde dans un village de cette province jusqu'à l'hiver (rencontres.ts) */ garde?: string; /** recrue qui n'a pas encore combattu : son visage et son nom se choisissent encore au camp */ neuf?: boolean }
export interface Pretendant { type: UnitType; name: string; portrait: number; /** déjà une étoile, quand le clan a bonne renommée */ xp?: number }
export interface Hiver {
  gagnee: boolean; /** pourquoi l'année est perdue */ why?: string;
  /** Une blessure guérie par homme pendant l'hiver. */
  gueris: { cid: number; wound: WoundKey }[];
  /** Ce qu'ont appris les hommes restés l'année à Mikawa. */
  entraines?: { cid: number; xp: number }[];
  /** Koku gardés (20 au plus) et koku donnés au village. */
  garde: number; donne: number;
  /** Le seul homme de l'hiver qui demande à quitter l'armée ; `reponse` absente : le joueur n'a pas encore répondu. `eleve` : celui qu'il forme (null : la première recrue du domaine). */
  adieu?: { cid: number; raison: 'veteran' | 'blesse'; reponse?: 'oui' | 'non'; eleve?: number | null; homme: Member; /** renommée du clan avant la réponse, qu'on peut reprendre */ avant?: number };
  /** Ceux qui partent au printemps (cid). */
  partent: number[];
  /** Armes que le joueur a choisi de laisser au râtelier cet hiver. */
  laissees?: number[];
  /** Armes du râtelier confiées cet hiver : chacune à un homme (cid) ; appliqué au départ. */
  armes?: { arme: number; cid: number }[];
  /** Les hommes neufs que le domaine propose, un par troupe, avec leur visage et leur nom (Hervé, 27/12/2026). */
  pretendants?: Partial<Record<UnitType, Pretendant>>; /** la troupe du prétendant aguerri, un seul par hiver ; `pris` : il a rejoint l'armée */ aguerri?: UnitType | 'pris';
  /** Le joueur a vu la page du départ : le village montre ceux qui partent et ceux qui restent. */
  vu?: boolean;
}
export interface Campaign {
  version: 1; /** « Les trois provinces » ; absent : la grande campagne */ genre?: 'provinces'; seed: number; mode: 'normal' | 'honneur'; ai: AiLevel;
  nodes: MapNode[]; path: number[]; step: number;
  clan: Member[]; /** celui qui mène l'armée (cid) ; absent du clan : il est mort, un survivant doit être nommé (sansTaisho) */ lord: number; nextCid: number; koku: number; kits: number;
  /** Troupes à qui le joueur a confié un kit (cid) ; voir porteurs(), qui complète et corrige cette liste. */
  porteurs?: number[];
  /** `annee` : année de sa mort (absente : la première) ; `xp`, `cid` : pour la page « Les morts » de l'hiver */
  memorial: { name: string; type: UnitType; province: string; portrait?: number; annee?: number; xp?: number; weapon?: WeaponKey; batailles?: number; /** son arme, si elle est revenue au clan (numéro) */ arme?: number; /** mort une année d'avant */ vieux?: boolean }[];
  /** Armes du clan que personne ne porte (armesClan.ts) ; numéro de la dernière forgée, lames de renom gagnées et surnoms déjà donnés. */
  ratelier?: Arme[]; nextArme?: number; renoms?: number; surnoms?: string[];
  /** Lames perdues dans une défaite, qui peuvent reparaître (lamePerdue.ts) ; dernière année où l'une d'elles a reparu. */
  egarees?: LamePerdue[]; lameVue?: number;
  /** Les années du clan (Hervé, 26/12/2026 ; annees.ts). Année en cours, de 1 à 4 (absente : la première). */
  annee?: number;
  /** Années perdues à la suite : à la deuxième, le shogun reprend les terres. */
  perdues?: number;
  /** Hommes restés à Mikawa : ils gardent étoiles, arme et nom, et peuvent partir une autre année. */
  village?: Member[];
  /** Hommes qui ont quitté l'armée : ils ne combattent plus et ne se recrutent plus. */
  retires?: { name: string; type: UnitType; portrait?: number }[];
  /** Fin d'année : le clan passe l'hiver à Mikawa jusqu'au départ. */
  hiver?: Hiver;
  /** L'histoire de la première année (recit.ts) ; absente des campagnes commencées avant, des autres années et des trois provinces. */
  recit?: Recit; /** histoire de la deuxième année, « L'ordre » (absente des autres, et d'une deuxième année rejouée) */ ordre?: Ordre;
  /** Ce que Mikawa a demandé cette année (recit.ts). */
  demandes?: Demandes;
  /** La renommée du clan, de 0 à 10 (absente : 5), et les pages qu'elle a amenées, pour toute la partie (renommee.ts). */
  renommee?: number; affaires?: Affaires;
  /** Bilan des années finies, clans rivaux et chefs ennemis déjà rencontrés les années d'avant. */
  annees?: { annee: number; gagnee: boolean; rival: string }[]; anciensChefs?: string[];
  /** La chronique (chronique.ts) : faits de l'année en cours, années finies, et nom sous lequel les images des coups décisifs sont rangées. */
  /** Pages d'histoire tournées cette année, pour les relire (moments.ts) ; rangées avec l'année dans `chroniques`. */
  moments?: Moment[];
  chronique?: Fait[]; chroniques?: Chronique[]; cle?: number;
  status: 'en_cours' | 'gagnee' | 'perdue'; lostWhy?: string;
  /** Dernier enregistrement (absent : avant le 27/12/2026) : l'accueil range les parties de la plus récente à la plus ancienne. */
  date?: number;
  /** Bataille en cours : nœud, clan avant la bataille (pour la recommencer en mode normal) et si elle a déjà été recommencée. */
  current?: { node: number; before: Member[]; beforeKoku: number; beforeKits: number; retried: boolean; /** homme resté à la ferme pendant cette bataille (cid) */ absent?: number; /** lame perdue qu'un ennemi porte dans cette bataille */ lame?: LamePerdue; /** dernier coup décisif de la bataille : une image en reste ; `heros` : celui de nos hommes qui a mis fin à ce combat */ coup?: { nous: boolean; heros?: string } };
  /** Lieu sans combat où le clan se trouve (prix du village, événement du sanctuaire, rencontre sur la route). */
  rest?: { node: number; kind: 'village' | 'sanctuaire' | 'rencontre'; event?: Sanctuaire | Route; used?: boolean };
  /** Rencontres déjà faites, toutes années confondues (rencontres.ts) ; le détour par la montagne (levée ennemie +1) et les nouvelles du marchand (armes connues) valent pour la prochaine bataille. */
  rencontres?: Rencontre[]; detour?: boolean; nouvelles?: boolean;
  /** Rumeur du sanctuaire : on connaît l'armée ennemie de la prochaine bataille et la carte d'une étape plus loin. */
  scout?: boolean;
  /** Étape au départ de laquelle la redevance du shogun a été prise. */
  verse?: number;
  /** Chefs ennemis déjà rencontrés (province → visages) : ils ne reviennent plus dans la campagne (Hervé, 24/12/2026). */
  chefs?: Record<number, string[]>;
  /** Embuscade en route (embuscades.ts), jusqu'à la reprise de la marche ; celles de cette année. */
  embuscade?: Embuscade; embuscades?: EmbuscadePassee[];
  /** Usages du temps déjà présentés dans cette partie, avec l'étape et l'écran (usages.ts). */
  usages?: { cle: UsageKey; etape: string; ou: LieuUsage }[];
  /** Traces de la campagne sur la carte : résultat de chaque province traversée. */
  results: Record<number, 'victoire' | 'defaite' | 'halte'>;
  log: string[];
}

const cost = (t: UnitType) => TYPES[t].cost;
export const clanPoints = (c: Campaign) => c.clan.reduce((a, m) => a + cost(m.type), 0);
const node = (c: Campaign, id: number) => c.nodes.find(n => n.id === id)!;
const pick = <T>(arr: T[], rand: () => number) => arr[Math.floor(rand() * arr.length)];

// ---------- objectifs de l'année ----------
/** Les quatre objectifs (les deux premiers : Hervé, 21/12/2026 ; le messager et le riz : 01/01/2027). */
export const OBJECTIFS: ObjectiveKind[] = ['col', 'escorte', 'messager', 'riz'];
/** Étapes où des hommes peuvent se cacher, une seule par année : ni la première bataille, ni la dernière, ni celle du vieil ami (étape 7). */
export const ETAPES_CACHES = [2, 3, 4, 5];
/** Deux objectifs par année, d'abord ceux que l'année d'avant n'a pas montrés : le même ne revient donc qu'une année sur deux. */
export function objectifsDe(seed: number, dejaVus: ObjectiveKind[] = []): ObjectiveKind[] {
  const r = rng(seed * 7907 + 5);
  return OBJECTIFS.map(k => ({ k, v: r() + (dejaVus.includes(k) ? 1 : 0) })).sort((a, b) => a.v - b.v).slice(0, 2).map(x => x.k);
}

// ---------- carte ----------
/** Carte mixte : étape 0 = bataille fixe, étapes 1 à 6 = 2 ou 3 provinces tirées au hasard, étape 7 = château. Chaque province a au moins une entrée et une sortie. */
export function makeMap(seed: number, /** clans rivaux des années d'avant : jamais deux fois le même au château */ rivaux: string[] = [], /** la carte de la première année, avec son histoire : Kurogane au bout, Yukishiro en Shinano à l'étape 7 */ recit = false, /** la carte de la deuxième année, « L'ordre » : les Mitsuboshi au fleuve et à la barrière */ ordre = false, /** objectifs de l'année d'avant */ dejaVus: ObjectiveKind[] = []): MapNode[] {
  const rand = rng(seed * 4241 + 7);
  const clans = CLANS.slice().sort(() => rand() - 0.5);
  if (recit) clans.splice(0, clans.length, GARDIEN, ...clans.filter(k => k !== GARDIEN && k !== ALLIE));
  if (ordre) clans.splice(0, clans.length, SOUMIS, ...clans.filter(k => k !== ALLIE));
  const neuf = ordre ? 0 : clans.findIndex(k => !rivaux.includes(k)); if (neuf > 0) [clans[0], clans[neuf]] = [clans[neuf], clans[0]];
  const nodes: MapNode[] = [];
  const prov = (name: string) => PROVINCES.find(p => p.name === name)!;
  let id = 0;
  const rows: MapNode[][] = [];
  for (let step = 0; step < STEPS; step++) {
    const band = (ordre ? ROUTE_ORDRE : recit ? ROUTE_RECIT : STEP_PROVINCES)[step] || [];
    const n = step === 0 || step === STEPS - 1 ? 1 : Math.min(band.length, 2 + (rand() < 0.5 ? 1 : 0));
    const row: MapNode[] = [];
    // une bataille au moins par étape : on ne traverse pas la campagne sans combattre
    const kinds: NodeKind[] = step === 0 ? ['bataille'] : step === STEPS - 1 ? ['chateau']
      : [rand() < 0.35 && step >= 2 ? 'elite' : 'bataille', ...Array.from({ length: n - 1 }, () => pick<NodeKind>(['bataille', 'elite', 'village', 'sanctuaire', 'village', 'sanctuaire'], rand))];
    kinds.sort(() => rand() - 0.5);
    // provinces de l'étape tirées au hasard dans sa liste, puis remises dans l'ordre du nord au sud
    const names = band.slice().sort(() => rand() - 0.5).slice(0, n).sort((x, y) => band.indexOf(x) - band.indexOf(y));
    kinds.forEach((kind, i) => {
      const p = step === 0 ? prov(ordre ? ROUTE_ORDRE[0][0] : START_PROVINCE) : step === STEPS - 1 ? prov(ordre ? ROUTE_ORDRE[STEPS - 1][0] : CASTLE_PROVINCE) : prov(names[i]);
      const fight = kind === 'bataille' || kind === 'elite' || kind === 'chateau';
      row.push({ id: id++, step, kind, province: p.name, relief: p.relief, next: [], ...(fight ? { clan: clans[1 + (id - 1) % (clans.length - 1)] } : {}) });
    });
    if (recit && step === STEPS - 2) Object.assign(row[0], { kind: 'bataille', clan: ALLIE });
    if (step === STEPS - 1 || (ordre && step === 0)) row[0].clan = clans[0]; // le clan rival du château ne se rencontre qu'à la fin
    rows.push(row); nodes.push(...row);
  }
  // liens : chaque province mène à 1 ou 2 provinces voisines (rangées vues de haut en bas), chaque province suivante a une entrée
  for (let s = 0; s < STEPS - 1; s++) {
    const a = rows[s], b = rows[s + 1];
    a.forEach((n, i) => {
      const at = a.length === 1 ? (b.length - 1) / 2 : i * (b.length - 1) / (a.length - 1);
      const lo = Math.floor(at), hi = Math.ceil(at);
      n.next = Array.from(new Set([lo, hi, ...(a.length === 1 ? b.map((_, j) => j) : [])])).map(j => b[j].id);
      if (n.next.length === 1 && b.length > 1 && rand() < 0.5) { const j = Math.min(b.length - 1, lo + 1); if (!n.next.includes(b[j].id)) n.next.push(b[j].id); }
    });
    b.forEach(m => { if (!a.some(n => n.next.includes(m.id))) a[a.length - 1].next.push(m.id); });
  }
  // objectifs et hommes cachés : tirages à part, pour que les provinces d'une campagne ne changent pas ; les deux objectifs de l'année alternent d'une étape à l'autre
  const rg = rng(seed * 6007 + 11), kinds = objectifsDe(seed, dejaVus);
  const rn = rng(seed * 7919 + 3), surprise = ETAPES_CACHES[Math.floor(rn() * ETAPES_CACHES.length)];
  nodes.forEach(n => {
    if (n.kind !== 'bataille' || n.step === 0) return;
    if (rg() < OBJECTIVE_SHARE) n.goal = kinds[n.step % kinds.length];
    if (n.step === surprise) { delete n.goal; n.caches = true; } // jamais une surprise et un objectif ensemble
  });
  return nodes;
}

/** Les trois provinces à prendre ; `step` = provinces déjà prises, fixé en y entrant. */
const provincesAPrendre = (): MapNode[] => CONQUETE.map((p, id) => ({ id, step: 0, kind: 'bataille', province: p.province, relief: PROVINCES.find(x => x.name === p.province)!.relief, next: [], clan: p.clan }));
/** Provinces prises (« Les trois provinces »). */
export const prises = (c: Campaign) => c.nodes.filter(n => c.results[n.id] === 'victoire');

// ---------- début ----------
/** Nouvelle campagne. Le clan doit valoir 6 points au plus et compter au moins un taishō : le premier mène l'armée ; s'il meurt, un survivant le remplace. */
/** Morts et retirés : leur visage ne revient plus, ni dans le clan ni en face. */
export const partis = (c: Campaign) => [...c.memorial, ...(c.retires || [])];
export function newCampaign(opts: { seed?: number; mode?: 'normal' | 'honneur'; ai?: AiLevel; clan: ClanEntry[]; genre?: 'provinces'; /** avec l'histoire de la première année */ recit?: boolean }): Campaign {
  const seed = opts.seed || 1, recit = !!opts.recit && !opts.genre;
  const pts = opts.clan.reduce((a, e) => a + cost(e.type), 0);
  if (pts > capFor(0)) throw new Error('Clan trop grand pour la campagne');
  if (!opts.clan.some(e => e.type === 'roi')) throw new Error('Il faut un taishō pour mener l\'armée');
  const c: Campaign = {
    version: 1, seed, mode: opts.mode || 'normal', ai: opts.ai || 'normal', nodes: opts.genre ? provincesAPrendre() : makeMap(seed, [], recit), path: [], step: 0,
    clan: [], lord: 0, nextCid: 1, koku: 0, kits: KITS_START, memorial: [], status: 'en_cours', log: [], results: {}, ...(opts.genre ? { genre: opts.genre } : {}), ...(recit ? { recit: nouveauRecit() } : {}), ...(opts.genre ? {} : { rencontres: [] }),
  };
  const rand = rng(seed * 613 + 1);
  opts.clan.forEach(e => join(c, e.type, e.weapon, rand, e.name, e.portrait));
  c.lord = c.clan.find(m => m.type === 'roi')!.cid;
  return c;
}
export function join(c: Campaign, type: UnitType, weapon: WeaponKey, rand: () => number, name?: string, portrait?: number, xp = 0): Member {
  const siens = [...c.clan, ...(c.village || [])], pris = visages(siens), noms = siens.map(m => m.name);
  const p = portraitValide(0, type, portrait) && !pris.has(cleVisage(0, type, portrait)) ? portrait : pickPortrait(0, type, pris, rand, visages(partis(c)));
  const n = name && !noms.some(m => m.toLowerCase() === name.toLowerCase()) ? name : nomLibre(0, type, p, noms, rand);
  const m: Member = { cid: c.nextCid++, type, weapon, name: n, portrait: p, xp, wounds: [], batailles: 0 };
  c.clan.push(m); equiper(c);
  return m;
}

/** Provinces retirées de la carte le 21/12/2026, et celle qui prend leur place dans une campagne commencée avant (jamais déjà présente dans ces campagnes-là). */
const REPLACED: Record<string, string> = { Owari: 'Ise', Mino: 'Echizen', Iga: 'Tamba' };
/** Remet à jour une campagne sauvegardée avec une ancienne carte : sans cela, elle ne pouvait plus être dessinée ni reprise (Hervé, 22/12/2026). */
export function repair(c: Campaign): Campaign {
  const ancienne = !c.rencontres; if (!c.genre) vues(c);
  sansRepetition(c); objectifsUniques(c); equiper(c); if (!c.genre) c.cle ??= c.seed; retrouver(c); // campagne commencée avant les armes transmises (26/12/2026)
  if (!c.current && ancienne) c.kits = kitsApres(c.kits); // campagne commencée avant les kits offerts (25/12/2026)
  const old = Object.keys(REPLACED).filter(p => c.nodes.some(n => n.province === p));
  if (!old.length) return c;
  const now = (t: string) => old.reduce((a, p) => a.split(p).join(REPLACED[p]), t);
  c.nodes.forEach(n => { n.province = now(n.province); });
  c.memorial.forEach(m => { m.province = now(m.province); });
  c.log = c.log.map(now);
  return c;
}

// ---------- carte : où aller ----------
/** Provinces où l'on peut aller maintenant. */
export function choices(c: Campaign): MapNode[] {
  if (c.status !== 'en_cours' || c.hiver || c.current || c.step >= stepsOf(c)) return [];
  if (c.genre) return c.nodes.filter(n => c.results[n.id] !== 'victoire');
  if (!c.path.length) return c.nodes.filter(n => n.step === 0);
  return node(c, c.path[c.path.length - 1]).next.map(id => node(c, id));
}
export const isFight = (k: NodeKind) => k === 'bataille' || k === 'elite' || k === 'chateau';

/** Points de l'armée ennemie : le plafond de l'étape, +1 au camp retranché, pour tenir un col, arrêter un messager, sauver le riz, et quand des hommes se cachent. */
export const enemyPoints = (n: MapNode, steps = STEPS) => capFor(n.step, steps) + (n.kind === 'elite' || n.caches || (n.goal && n.goal !== 'escorte') ? 1 : 0);
/** Levée de l'armée qui attend dans une province : assez de signatures retirées, et le dernier ennemi a moins d'hommes. */
export const leveeEnnemie = (c: Campaign, n: MapNode) => enemyPoints(n, stepsOf(c)) - ((n.kind === 'chateau' && affaibli(c)) || garnison(c, n) ? 1 : 0) + (c.detour ? 1 : 0);
/** Cases de la zone de départ. */
const PLACES_ENNEMI = 8;
/** Armée ennemie d'une bataille (toujours la même pour une campagne donnée) : troupes et armes selon le caractère du clan, points du plafond, au plus un taishō, des vétérans au fil des étapes. */
export function enemyClan(c: Campaign, n: MapNode): ClanEntry[] {
  const rand = rng(c.seed * 9173 + n.id * 31 + 5);
  const steps = stepsOf(c);
  let pts = leveeEnnemie(c, n);
  const out: ClanEntry[] = [], car = CARACTERES[n.clan!];
  const arme = () => pick(rand() < 0.7 ? car.armes : WEAPON_KEYS, rand);
  if (n.kind === 'chateau' || meneurDe(c, n) || rand() < car.roi) { arme(); out.push({ type: 'roi', weapon: ARME_CLAN[n.clan!] }); pts -= 3; }
  if (n.goal === 'messager') { out.push({ type: 'cavalier', weapon: arme() }); pts -= 2; } // le messager
  while (pts > 0) {
    // un hatamoto au plus, et seulement s'il a un taishō à garder ; deux monomi au plus
    const garde = out[0]?.type === 'roi' && !out.some(e => e.type === 'hatamoto'), vus = out.filter(e => e.type === 'monomi').length;
    const serre = pts > PLACES_ENNEMI - out.length; // un homme par case de départ : une grande levée prend des cavaliers (détour par la montagne, 31/12/2026)
    const type: UnitType = serre ? 'cavalier' : pts >= 2 && garde && rand() < car.hatamoto ? 'hatamoto' : pts >= 2 && rand() < car.cavalier ? 'cavalier' : vus < 2 && rand() < car.monomi ? 'monomi' : 'soldat';
    out.push({ type, weapon: arme() }); pts -= cost(type);
  }
  if (c.genre) { out.forEach(e => { e.xp = Math.max(0, Math.round(XP_CONQUETE[n.step] + (n.step ? (rand() - 0.5) * XP_ENNEMIS.ecart : 0))); }); return out; }
  // expérience : aucune aux 2 premières étapes, puis de 2 à 5 XP environ jusqu'au château (même force finale quel que soit le nombre d'étapes), +2 en élite et au château
  const bonus = n.kind === 'elite' || n.kind === 'chateau' ? XP_ENNEMIS.bonus : 0;
  const an = XP_ANNEE[(c.annee || 1) - 1];
  out.forEach(e => { e.xp = n.step < GREEN_STEPS && !an ? 0 : Math.max(0, Math.round((n.step < GREEN_STEPS ? 0 : n.step * XP_ENNEMIS.montee / (steps - 1)) + bonus + an + (rand() - 0.5) * XP_ENNEMIS.ecart)); });
  return out;
}

/** Pays d'une bataille : le terrain de la province domine sur le plateau et tout autour (« Un pays partout », Hervé, 23/12/2026). */
export const PAYS_RELIEF: Record<Relief, TerrainKey> = { plaine: 'plaine', montagne: 'colline', foret: 'bambou', delta: 'riziere' };

/** Ancien tirage des sanctuaires : sert aux campagnes commencées avant que la rencontre soit gardée dans la province. */
const ancienEvent = (c: Campaign, id: number) => pick(SANCTUAIRE, rng(c.seed * 71 + id));
/** Haltes déjà faites cette année : leur nombre, et ce qu'on y a rencontré. Des rōnin tombés sur nous en route comptent pour celui du sanctuaire (Hervé, 28/12/2026 : des rōnin deux fois la même année). */
export function haltes(c: Campaign) {
  const faites = c.path.map(id => node(c, id)), events = new Set<Sanctuaire | Route>(faites.filter(n => n.event || n.kind === 'sanctuaire').map(n => n.event || ancienEvent(c, n.id)));
  if (c.embuscades?.some(e => e.bande === 'ronin')) events.add('ronin');
  return { nombre: faites.filter(n => !isFight(n.kind)).length, events };
}
/** Provinces où plus aucune rencontre n'attend : on s'y bat, contre un clan que la campagne n'a pas encore sur sa carte, sinon n'importe lequel sauf le rival du château. */
function enBatailles(c: Campaign, nodes: MapNode[]) {
  nodes.forEach(n => {
    if (isFight(n.kind) || c.path.includes(n.id)) return;
    const pris = new Set(c.nodes.map(x => x.clan)), rival = c.nodes.find(x => x.kind === 'chateau')?.clan, libres = enRoute(c).filter(k => !pris.has(k));
    n.kind = 'bataille'; n.clan = pick(libres.length ? libres : enRoute(c).filter(k => k !== rival), rng(c.seed * 83 + n.id));
  });
}
/** Deux rencontres par année au plus, jamais deux fois la même dans toute la campagne (Hervé, 29/12/2026). Dès que la deuxième est faite, les provinces
 *  pas encore traversées qui en cachaient une autre cachent une bataille : la carte et la rumeur montrent toujours ce qui attend vraiment. */
function sansRepetition(c: Campaign) { if (!c.genre && epuisees(c)) enBatailles(c, c.nodes); }
/** Une rencontre attend la réponse du joueur (sanctuaire ou route) ; le village, lui, ne demande rien. */
export const aRepondre = (c: Campaign) => !!c.rest && c.rest.kind !== 'village' && !c.rest.used;

/** Chaque objectif une seule fois par année (Hervé, 27/12/2026 : trois fois « Tenir le col » dans la même) : dès qu'il est joué, gagné ou perdu,
 *  les provinces pas encore traversées qui l'auraient répété prennent l'autre, puis redeviennent des batailles simples quand les deux ont été joués. */
export function objectifsUniques(c: Campaign) {
  const faits = new Set(c.path.map(id => node(c, id).goal).filter(Boolean));
  c.nodes.forEach(n => {
    if (!n.goal || !faits.has(n.goal) || c.path.includes(n.id)) return;
    const autre = [...new Set(c.nodes.map(x => x.goal))].find(k => k && !faits.has(k));
    if (autre) n.goal = autre; else delete n.goal;
  });
}

/** La redevance du shogun (choix d'Hervé, 27/12/2026 : les koku s'accumulaient) : à la fin de chaque saison, au départ vers la suivante,
 *  il prend la moitié de ce qui dépasse 15 koku. Annoncée dès le camp : ce qui est dépensé avant ne lui est pas dû. L'hiver a sa propre règle (`TRESOR_HIVER`). */
export const REDEVANCE = { seuil: 15, part: 2 };
/** Koku que le shogun prendra au prochain départ ; 0 si aucune saison ne finit, si le trésor est petit, ou dans « Les trois provinces ». */
export function redevance(c: Campaign): number {
  if (c.genre || c.current || c.status !== 'en_cours' || c.verse === c.step || ![2, 4, 6].includes(c.step)) return 0;
  return Math.max(0, Math.floor((c.koku - REDEVANCE.seuil) / REDEVANCE.part));
}
/** Elle se prend une seule fois par départ, au montant annoncé : ce que rapporte la route (une embuscade) vient après. */
export function verser(c: Campaign): void {
  const du = redevance(c); c.verse = c.step;
  if (du) { c.koku -= du; c.log.push('Redevance du shogun : ' + du + ' koku'); }
}

/** Choisit une province. Bataille : renvoie la partie prête à jouer (ton clan à gauche, camp 0). Village ou sanctuaire : on s'y arrête. */
export function enter(c: Campaign, id: number): Game | null {
  const n = choices(c).find(x => x.id === id);
  if (!n) throw new Error('Province hors du chemin');
  if (sansTaisho(c)) throw new Error('Nomme d\'abord un taishō');
  if (c.genre) n.step = c.step;
  verser(c);
  const qui = isFight(n.kind) ? null : tirer(c, id); // ce qui attend dans une province sans bataille se décide en y arrivant
  if (qui) n.kind = qui === 'village' ? 'village' : estRoute(qui) ? 'rencontre' : 'sanctuaire'; else enBatailles(c, [n]);
  c.path.push(id); c.rest = undefined; sansDoublon(c); objectifsUniques(c);
  if (qui) {
    vues(c); c.rencontres = [...c.rencontres!.filter(r => r !== qui), qui];
    const rest: Campaign['rest'] = { node: id, kind: n.kind as 'village' | 'sanctuaire' | 'rencontre' };
    if (qui !== 'village') rest.event = n.event = qui;
    sansRepetition(c);
    c.rest = rest; c.step++; c.results[id] = 'halte'; noter(c, n);
    c.log.push(n.province + ' : ' + (n.kind === 'village' ? 'village, soins à moitié prix' : n.kind === 'sanctuaire' ? 'sanctuaire' : 'une rencontre'));
    return null;
  }
  c.current = { node: id, before: JSON.parse(JSON.stringify(c.clan)), beforeKoku: c.koku, beforeKits: c.kits, retried: false };
  const ferme = resteALaFerme(c); if (ferme) c.current.absent = ferme.cid;
  const lame = tirerLame(c, n); if (lame) c.current.lame = lame;
  return battle(c);
}
/** Qui porte les kits de soin (cid → nombre) : un par troupe, d'abord celles choisies au camp, puis le taishō et les plus précieuses
 *  (Hervé, 23/12/2026 : voir qui porte un kit et pouvoir le confier à un autre). Un clan plus petit que ses kits en donne deux au taishō. */
export function porteurs(c: Campaign, clan = c.clan): Map<number, number> {
  const choisis = (c.porteurs || []).flatMap(cid => clan.filter(m => m.cid === cid));
  const autres = clan.filter(m => !choisis.includes(m)).sort((a, b) => ((b.cid === c.lord ? 1 : 0) - (a.cid === c.lord ? 1 : 0)) || (VALEUR[b.type] - VALEUR[a.type]) || (a.cid - b.cid));
  const rang = [...choisis, ...autres], kitOf = new Map<number, number>();
  for (let k = 0; k < c.kits && rang.length; k++) { const m = rang[k % rang.length]; kitOf.set(m.cid, (kitOf.get(m.cid) || 0) + 1); }
  return kitOf;
}
/** Une province attaquée une seconde fois après une défaite ne rejoue pas la même bataille ni les mêmes tirages. */
const assaut = (c: Campaign) => (c.genre ? (c.path.length - 1) * 7919 : 0);
/** Partie de la bataille en cours (la même à chaque essai). */
export function battle(c: Campaign): Game {
  const n = node(c, c.current!.node), seed = (c.seed * 101 + n.id * 7 + assaut(c)) >>> 0 || 1;
  const g = newGame({ seed, terrain: true, shape: 'allonge', pays: PAYS_RELIEF[n.relief] });
  g.rules = { renfort: true };
  const rand = rng(seed * 3 + 1);
  const part = c.clan.filter(m => m.cid !== c.current!.absent), kitOf = porteurs(c, part);
  autoPlace(g, 0, part.map(m => ({ type: m.type, weapon: m.weapon, name: m.name, portrait: m.portrait, xp: m.xp, wounds: c.ordre?.rations ? [...m.wounds, 'convalescence' as const] : m.wounds, cid: m.cid, kit: kitOf.get(m.cid), renom: m.arme?.qualite === 'renom' })), rand);
  setupEnemy(g, c, n, rand);
  const porte = lameEnFace(c, n), ennemis = [...g.units.filter(u => u.owner === 1), ...(g.caches?.units || [])];
  if (porte) ennemis.find(u => u.name === porte.name)!.revealed = true; // l'arrivée l'a nommé : on sait ce qu'il porte
  if (c.nouvelles) ennemis.forEach(u => { u.revealed = true; }); // le marchand a tout dit
  g.phase = 'placement';
  return g;
}

/** Les deux cases du col : le milieu du plateau, en montagne (Hervé, 21/12/2026) : qui tient le col s'y défend mieux. */
export const PASS_CELLS: Hex[] = [{ q: -1, r: 0 }, { q: 0, r: 0 }];
/** Les trois réserves de riz, du côté du joueur et loin l'une de l'autre. */
export const RIZ_CELLS: Hex[] = [{ q: 0, r: -3 }, { q: -1, r: 0 }, { q: -3, r: 3 }];
/** Tour (des deux camps) où les hommes cachés sortent : au début du troisième tour de l'ennemi. */
export const TOUR_CACHES = 5;
/** Combien d'hommes se cachent dans une armée de ce nombre : un tiers, personne si elle est trop petite. */
export const combienCaches = (armee: number) => (armee < 3 ? 0 : Math.max(1, Math.round(armee / 3)));
/** Cache un tiers de l'armée, jamais son chef, dans les bois ou derrière les montagnes des côtés. Sans place où se cacher, tout le monde se montre. */
export function cacher(g: Game, rand: () => number) {
  const e = g.units.filter(u => u.owner === 1), m = chef(e), part = e.filter(u => u !== m).sort((a, b) => VALEUR[a.type] - VALEUR[b.type]).slice(0, combienCaches(e.length));
  const ou = CELLS.filter(h => zoneOf(h.q, h.r) === -1 && Math.abs(h.r) >= 2 && ['bambou', 'colline'].includes(g.terrain[key(h.q, h.r)]) && CELLS.every(z => zoneOf(z.q, z.r) !== 0 || dist(z, h) >= 2)).map(h => ({ h, v: rand() })).sort((a, b) => a.v - b.v).map(x => x.h);
  if (!part.length) return;
  // sans bois ni montagne où se cacher : un bois pousse sur un côté
  CELLS.filter(h => Math.abs(h.r) === 3 && zoneOf(h.q, h.r) === -1 && Math.abs(h.q + h.r / 2) <= 1).forEach(h => { if (ou.length < part.length && !ou.some(x => x.q === h.q && x.r === h.r)) { g.terrain[key(h.q, h.r)] = 'bambou'; ou.push(h); } });
  part.forEach((u, i) => { u.q = ou[i].q; u.r = ou[i].r; u.leftZone = true; });
  g.units = g.units.filter(u => !part.includes(u)); g.caches = { units: part, tour: TOUR_CACHES };
}
/** Armée ennemie d'une province, avec ses noms et ses visages : ni ceux du clan, ni ceux de ses morts, ni un chef rencontré ailleurs.
 *  Tirage à part, pour ne rien changer au reste de la bataille ; toujours le même pour une même province. */
export function armeeEnnemie(c: Campaign, n: MapNode): (ClanEntry & Identity)[] {
  const armee = enemyClan(c, n).map(e => ({ ...e, owner: 1 as const })), evites = visages(partis(c));
  (c.anciensChefs || []).forEach(k => evites.add(k));
  const m = meneurDe(c, n); if (m) Object.assign(armee[0], m);
  if (!c.genre) [DOAN, GYOBU].forEach(x => { if (m !== x) evites.add(visageDe({ owner: 1, type: 'roi', portrait: x.portrait })!); }); // gardés pour la deuxième année (Hervé, 26/12/2026)
  Object.entries(c.chefs || {}).forEach(([id, l]) => { if (+id !== n.id) l.forEach(k => evites.add(k)); });
  fillIdentities<Identity>([...c.clan, ...(c.village || []), ...armee], rng(c.seed * 389 + n.id * 31 + 5), evites, n.clan);
  const a = lameIci(c, n)?.arme, qui = a && tenant(armee, a); if (a && qui) { qui.weapon = a.type; if (a.qualite === 'renom') qui.renom = true; }
  return armee;
}
const lameIci = (c: Campaign, n: MapNode) => (c.current?.node === n.id ? c.current.lame : undefined);
/** L'ennemi qui porte une lame perdue du clan dans la bataille en cours. */
export const lameEnFace = (c: Campaign, n: MapNode) => { const l = lameIci(c, n); return l && tenant(armeeEnnemie(c, n), l.arme); };
/** Celui qui mène une armée : son taishō, sinon l'homme de plus haut rang ; à égalité, le premier. */
export const chef = <T extends { type: UnitType }>(armee: T[]): T => armee.reduce((a, b) => (cost(b.type) > cost(a.type) ? b : a));
/** Pose l'armée ennemie et l'objectif de la bataille. */
function setupEnemy(g: Game, c: Campaign, n: MapNode, rand: () => number) {
  const armee = armeeEnnemie(c, n), goal = n.goal, meneur = chef(armee);
  (c.chefs ||= {})[n.id] = armee.filter(e => e === meneur || e.type === 'roi').map(e => visageDe(e)!);
  const foes: ClanEntry[] = armee;
  g.style = CARACTERES[n.clan!].style; g.clan = n.clan;
  if (!goal) { autoPlace(g, 1, foes, rand); if (n.caches) cacher(g, rand); if (contournee(c, n)) g.units.forEach(u => { if (u.owner === 1) u.leftZone = true; }); return; }
  const o: Objective = { kind: goal, cells: [], need: HOLD[goal], done: 0 };
  g.objective = o;
  if (goal === 'col') {
    o.cells = PASS_CELLS.map(h => key(h.q, h.r));
    o.cells.forEach(k => { g.terrain[k] = 'colline'; });
    autoPlace(g, 1, foes, rand);
  } else if (goal === 'messager') {
    // le messager est un cavalier, en plus de l'armée ou pris dedans ; il part du fond, et vise le bord du joueur
    const i = foes.findIndex(e => e.type === 'cavalier'), cav = i >= 0 ? i : foes.findIndex(e => e !== meneur), m = foes[cav];
    autoPlace(g, 1, foes, rand);
    const u = g.units.find(x => x.owner === 1 && x.name === m.name)!; o.cible = u.id;
    o.cells = CELLS.filter(h => !CELLS.some(x => x.r === h.r && x.q < h.q)).map(h => key(h.q, h.r));
  } else if (goal === 'riz') {
    o.cells = RIZ_CELLS.map(h => key(h.q, h.r)); o.brule = [];
    o.cells.forEach(k => { g.terrain[k] = 'plaine'; });
    autoPlace(g, 1, foes, rand);
  } else {
    // bord opposé : la dernière case de chaque rangée ; l'ennemi attend au milieu du plateau
    o.lord = c.lord;
    o.cells = CELLS.filter(h => !CELLS.some(x => x.r === h.r && x.q > h.q)).map(h => key(h.q, h.r));
    const start = CELLS.filter(h => zoneOf(h.q, h.r) === 0), mid = { q: 0, r: 0 };
    placeOn(g, 1, foes, CELLS.filter(h => zoneOf(h.q, h.r) === -1 && start.every(z => dist(z, h) >= 2)).map(h => ({ h, d: dist(h, mid) + rand() * 1.5 })).sort((a, b) => a.d - b.d).map(x => x.h));
  }
}

// ---------- après la bataille ----------
export interface Outcome { /** le messager est passé : l'ennemi suivant est prévenu */ passe?: boolean;
  won: boolean; /** gagnée en remplissant l'objectif : koku en plus */ goal: boolean; koku: number; /** part de `koku` : récolte des provinces tenues, celle qu'on vient de prendre comprise */ recolte: number; kills: number; /** kits de soin restants (ceux des pions tombés sont perdus) */ kits: number; /** troupes qui les portent encore */ porteurs: number[];
  wounded: { name: string; wound: WoundKey }[]; dead: { name: string; type: UnitType; portrait?: number; xp?: number; weapon?: WeaponKey }[];
  lordDead: boolean; canRetry: boolean;
  /** Chef ennemi tombé dans une bataille gagnée. */
  chef?: string;
  /** Il laisse son arme au clan, ce qui reste rare (`laisseSonArme`). */
  prise?: { name: string; type: UnitType; portrait?: number; weapon: WeaponKey };
  /** Ennemi tué dans une bataille gagnée avec une lame perdue du clan : elle revient. */
  reprise?: { name: string; type: UnitType; portrait?: number };
  /** Pendant l'histoire de la première année : le seigneur ennemi est mort au combat, on rend son corps et ses sabres. */
  seigneurMort?: boolean;
  /** Ce que la bataille change à la renommée du clan, et l'homme qui s'est replié (absents des trois provinces). */
  renommee?: number; repli?: boolean;
}
/** Chance qu'un taishō ennemi tombé en route laisse son arme. */
export const CHANCE_PRISE = 1 / 3;
/** Le chef tombé laisse-t-il son arme ? (Hervé, 28/12/2026 : une arme à presque chaque bataille, « il faut que ceci reste rare ».) Seulement un taishō, une fois par année au plus,
 *  jamais à la première bataille ; au dernier château, seulement quand on n'y trouve plus de lame de renom. Sinon son arme repart avec son corps. */
export function laisseSonArme(c: Campaign, n: MapNode, m: { type: UnitType }): boolean {
  const an = c.annee || 1;
  if (m.type !== 'roi' || [...toutes(c), ...(c.egarees || []).map(l => l.arme)].some(a => prisA(a)?.annee === an)) return false;
  if (n.kind === 'chateau') return (c.renoms || 0) >= MAX_RENOM;
  if (n.step === 0) return false;
  const rand = rng((c.seed * 307 + n.id * 53 + an * 19) >>> 0); rand(); return rand() < CHANCE_PRISE;
}
/** Koku par ennemi vaincu dans la bataille en cours, si elle est gagnée. */
export const primeEnnemi = (c: Campaign) => GAINS.ennemi * (node(c, c.current!.node).kind === 'elite' ? 2 : 1);
/** Après une défaite, ceux qui peuvent couvrir la retraite des autres : au moins une étoile, et au moins un compagnon à sauver (Hervé, 27/12/2026). Vide : rien à demander. */
export function couvreurs(c: Campaign, g: Game, reports: CombatReport[]): Member[] {
  if (g.winner === 0) return [];
  const la = presents(c, g, reports), debout = (m: Member) => g.units.some(u => u.owner === 0 && u.cid === m.cid);
  return la.filter(m => level(m.xp) >= 2 && la.some(x => x !== m && !debout(x)));
}
/** Les hommes de cette bataille, debout ou tombés, avec l'expérience qu'ils y ont gagnée. */
export function presents(c: Campaign, g: Game, reports: CombatReport[]): Member[] {
  const vus = [...g.units, ...reports.flatMap(r => r.dead)].filter(u => u.owner === 0);
  return c.clan.filter(m => m.cid !== c.current!.absent).map(m => ({ ...m, xp: vus.find(u => u.cid === m.cid)?.xp ?? m.xp }));
}
/** Conséquences d'une bataille finie : XP, sort des pions tombés (`SURVIVE`), blessures, koku. Ne change rien tant qu'on n'appelle pas accept. */
export function outcome(c: Campaign, g: Game, reports: CombatReport[], /** celui qui couvre la retraite (cid), voir couvreurs */ couvre?: number): Outcome & { members: Member[] } {
  const n = node(c, c.current!.node), won = g.winner === 0;
  const rand = rng(c.seed * 557 + n.id * 13 + assaut(c) + (c.current!.retried ? 99 : 0));
  const members: Member[] = JSON.parse(JSON.stringify(c.clan));
  const kits = g.units.filter(u => u.owner === 0).reduce((a, u) => a + (u.kit || 0), 0);
  const res: Outcome = { won, goal: won && !!g.objective?.met, koku: 0, recolte: 0, kills: 0, kits, porteurs: g.units.filter(u => u.owner === 0 && u.kit).map(u => u.cid!), wounded: [], dead: [], lordDead: false, canRetry: false };
  members.forEach(m => {
    if (m.cid === c.current!.absent) return;
    if (m.batailles !== undefined) m.batailles++;
    const alive = g.units.find(u => u.owner === 0 && u.cid === m.cid);
    if (alive) { m.xp = alive.xp; if (m.cid !== couvre) return; }
    const rep = reports.find(r => r.dead.some(d => d.owner === 0 && d.cid === m.cid));
    const fell = rep?.dead.find(d => d.cid === m.cid);
    if (fell) m.xp = fell.xp;
    const sideWon = rep ? (rep.attackers.some(u => u.cid === m.cid) ? rep.attWin : !rep.attWin) : won;
    const sauve = couvre !== undefined && m.cid !== couvre; // un compagnon tient le passage : tous les autres rentrent
    if (rand() < (sauve ? 1 : couvre === m.cid ? COUVRE : sideWon ? SURVIVE.won : SURVIVE.lost)) {
      const w = pick(WOUND_KEYS, rand);
      if (sauve && ouvertes(m) >= MAX_WOUNDS) return; // une blessure de plus l'aurait tué
      m.wounds.push(w);
      if (ouvertes(m) <= MAX_WOUNDS) { res.wounded.push({ name: m.name, wound: w }); return; }
    }
    res.dead.push({ name: m.name, type: m.type, portrait: m.portrait, xp: m.xp, weapon: m.weapon, ...(m.batailles !== undefined ? { batailles: m.batailles } : {}) });
    (m as Member & { gone?: boolean }).gone = true;
  });
  res.kills = reports.reduce((a, r) => a + r.dead.filter(d => d.owner === 1).length, 0);
  const mult = n.kind === 'elite' ? 2 : 1;
  res.koku = won ? (GAINS.victoire + GAINS.ennemi * res.kills) * mult + (res.goal ? OBJECTIVE_KOKU : 0) : GAINS.defaite;
  if (won && c.genre) { res.recolte = [...prises(c), n].reduce((a, p) => a + recolteDe(p.province), 0); res.koku += res.recolte; }
  res.lordDead = res.dead.some(d => members.find(m => m.name === d.name)?.cid === c.lord);
  const tue = (m: { name?: string }) => reports.some(r => r.dead.some(d => d.owner === 1 && d.name === m.name)), porte = won && lameEnFace(c, n);
  if (porte && tue(porte)) res.reprise = { name: porte.name!, type: porte.type, portrait: porte.portrait };
  if (won && !c.genre) { const m = chef(armeeEnnemie(c, n)); if (tue(m) && m.name !== res.reprise?.name && !meneurDe(c, n) && !(c.recit && n.clan === ALLIE)) { // Gyobu, Doan et le vieil allié sont relevés blessés : la suite de l'histoire a besoin d'eux
    if ((c.recit || corpsAttendu(c)) && m.type === 'roi' && n.kind !== 'chateau' && n.step > 0 && seigneurMort(c, n)) res.seigneurMort = true;
    else { res.chef = m.name; if (c.recit && m.type === 'roi' && n.kind === 'chateau') res.seigneurMort = true; if (laisseSonArme(c, n, m)) res.prise = { name: m.name!, type: m.type, portrait: m.portrait, weapon: m.weapon }; }
  } }
  if (!c.genre) { res.repli = !!g.replis?.[0]; res.renommee = (won ? VICTOIRE : DEFAITE) + (res.repli ? REPLI : 0) + (couvre !== undefined ? COUVERTE : 0); }
  res.canRetry = !won && c.mode === 'normal' && !c.current!.retried;
  if (g.objective?.kind === 'messager' && g.objective.manque) res.passe = true;
  return { ...res, members: members.filter(m => !(m as Member & { gone?: boolean }).gone) };
}
/** Kits du clan après une bataille : ceux qui restent, complétés à 2. */
export const kitsApres = (restants: number) => Math.min(MAX_KITS, Math.max(KITS_START, restants));
/** Le taishō est mort : un second taishō, s'il y en a un, prend aussitôt le commandement ; sinon le joueur nomme un survivant au camp (Hervé, 26/12/2026). */
export const second = (c: Campaign, members: Member[] = c.clan) => members.find(m => m.type === 'roi' && m.cid !== c.lord);
/** L'armée n'a plus de chef : rien d'autre ne se fait au camp, ni aucune marche, avant qu'un survivant soit nommé. */
export const sansTaisho = (c: Campaign) => c.status === 'en_cours' && !c.current && !c.hiver && !c.clan.some(m => m.cid === c.lord);
/** Saison d'une étape de la marche. */
export const saisonEtape = (c: Campaign, step: number) => saisonDu(jourEtape(step, stepsOf(c))).key;
/** L'arme d'un mort : elle revient au râtelier si la bataille est gagnée et s'il avait au moins une étoile, ou si elle est précieuse ; deux étoiles, et elle gagne un surnom. Rend son numéro. */
export function armeDuMort(c: Campaign, n: MapNode, a: Arme | undefined, xp: number, gagnee: boolean): number | undefined {
  if (!a) return undefined;
  porteurActuel(a)!.batailles++; rendre(a, { quoi: 'mort', province: n.province, step: n.step, annee: c.annee || 1 });
  if (level(xp) < 2 && !precieuse(a)) return undefined;
  surnommer(c, a, surnomPour(c, a, xp, { saison: saisonEtape(c, n.step), terre: n.relief }));
  if (!gagnee) { egarer(c, n, a, a.porteurs.at(-1)!.name); return undefined; } // restée là-bas : elle reparaîtra peut-être
  (c.ratelier ||= []).push(a); return a.id;
}
/** La lame perdue revient au clan, avec l'ennemi qui la portait dans la liste de ses porteurs. */
function reprendre(c: Campaign, n: MapNode, l: LamePerdue, p: NonNullable<Outcome['reprise']>) {
  const an = c.annee || 1;
  l.arme.porteurs.push({ name: p.name, type: p.type, portrait: p.portrait, clan: n.clan, annee: an, batailles: 0, fin: { quoi: 'repris', province: n.province, step: n.step, annee: an } });
  (c.ratelier ||= []).push(l.arme); const mort = c.memorial.find(d => !d.vieux && d.name === l.nom); if (mort) mort.arme = l.arme.id;
}
/** L'arme du chef ennemi tué, forgée chez lui. */
function prendre(c: Campaign, n: MapNode, p: NonNullable<Outcome['prise']>) {
  const a = forger(c, p.weapon, p.type, { province: n.province }), an = c.annee || 1;
  a.porteurs.push({ name: p.name, type: p.type, portrait: p.portrait, clan: n.clan, annee: an, batailles: 0, fin: { quoi: 'pris', province: n.province, step: n.step, annee: an } });
  (c.ratelier ||= []).push(a);
}
/** Applique le résultat. Fin de campagne si toute l'armée tombe, ou si le château n'est pas pris. */
export function accept(c: Campaign, o: ReturnType<typeof outcome>) {
  const n = node(c, c.current!.node), coup = c.current!.coup, avant = new Set((c.ratelier || []).map(a => a.id)), menait = c.clan.find(m => m.cid === c.lord)?.name;
  const tombes = o.dead.map(d => c.clan.find(m => m.name === d.name)?.arme);
  const absent = c.current!.absent, lame = c.current!.lame;
  c.clan = o.members; c.clan.forEach(m => { if (m.cid === absent) return; delete m.neuf; if (m.arme) porteurActuel(m.arme)!.batailles++; });
  o.dead.forEach((d, i) => { const arme = armeDuMort(c, n, tombes[i], d.xp || 0, o.won); c.memorial.push({ ...d, province: n.province, ...(c.annee ? { annee: c.annee } : {}), ...(arme ? { arme } : {}) }); });
  if (o.prise) prendre(c, n, o.prise);
  if (o.reprise && lame) reprendre(c, n, lame, o.reprise);
  c.koku += o.koku; c.kits = kitsApres(o.kits); c.porteurs = o.porteurs; c.results[n.id] = o.won ? 'victoire' : 'defaite';
  c.current = undefined; if (c.genre) c.step = prises(c).length; else c.step++; c.scout = false;
  c.log.push(n.province + ' : ' + (o.won ? 'victoire' : 'défaite') + ', +' + o.koku + ' koku' + (o.dead.length ? ', morts : ' + o.dead.map(d => d.name).join(', ') : ''));
  if (n.kind === 'chateau' && o.won && c.clan.length && !c.genre) { const lame = lameDuChateau(c, n.clan!, siteDe(n.province).lieu === 'fort' ? undefined : siteDe(n.province).au); if (lame) trouverLame(c, lame.id); }
  bouger(c, o.renommee || 0);
  const heros = coup?.heros && c.clan.some(m => m.name === coup.heros) ? coup.heros : undefined;
  noter(c, n, {
    won: o.won, ...(o.goal && n.goal ? { goal: n.goal } : {}), morts: o.dead.map(({ name, type, portrait }) => ({ name, type, portrait })), blesses: o.wounded.length, ...(o.chef ? { chef: o.chef } : {}), ...(o.renommee ? { renom: o.renommee } : {}),
    ...(o.lordDead ? { taisho: menait } : {}), ...(heros ? { heros } : {}), ...(coup ? { image: true } : {}), ...(n.kind === 'chateau' || !c.clan.length ? { fin: true } : {}), armes: (c.ratelier || []).filter(a => !avant.has(a.id)).map(a => a.id),
  });
  if (!c.clan.length) return finir(c, false, 'Ton armée est anéantie.');
  if (o.lordDead) { const s = second(c); if (s) { c.lord = s.cid; c.log.push(s.name + ' prend le commandement.'); } }
  apresBataille(c, n, o); delete c.detour; if (o.passe) c.detour = true; delete c.nouvelles;
  if (c.genre && !choices(c).length) { c.status = 'gagnee'; c.log.push('Les trois provinces sont à toi.'); }
  if (n.kind === 'chateau') { if (o.won) { c.log.push(maj(siteDe(n.province).le) + (siteDe(n.province).feminin ? ' est prise.' : ' est pris.')); finir(c, true); } else finir(c, false, maj(siteDe(n.province).le) + ' a tenu.'); }
}
/** Trésor gardé pendant l'hiver ; le reste nourrit le village. */
export const TRESOR_HIVER = 20;
/** Fin de l'année (Hervé, 26/12/2026) : l'hiver à Mikawa, sauf si le clan a gagné la quatrième année ou perdu deux années de suite. « Les trois provinces » s'arrêtent là. */
export function finir(c: Campaign, gagnee: boolean, why?: string) {
  if (c.genre) return lose(c, why!);
  const annee = c.annee ||= 1; if (why) c.log.push(why);
  clore(c, gagnee); (c.annees ||= []).push({ annee, gagnee, rival: c.nodes.find(n => n.kind === 'chateau')!.clan! });
  c.perdues = gagnee ? 0 : (c.perdues || 0) + 1;
  if (gagnee && annee >= ANNEES) { c.status = 'gagnee'; c.log.push('Quatre années gagnées : les terres du clan lui restent.'); return; }
  if (c.perdues >= 2) { c.status = 'perdue'; c.lostWhy = 'Deux années perdues de suite : le shogun reprend les terres du clan.'; c.log.push(c.lostWhy); return; }
  entrerHiver(c, gagnee, why);
}
/** Ce qui suivrait la fin de cette année, gagnée ou perdue : l'hiver à Mikawa, ou la fin de la partie. */
export const suite = (c: Campaign, gagnee: boolean): 'hiver' | 'fin' => (c.genre || (gagnee ? (c.annee || 1) >= ANNEES : (c.perdues || 0) >= 1) ? 'fin' : 'hiver');
function lose(c: Campaign, why: string) { c.status = 'perdue'; c.lostWhy = why; c.log.push(why); }
/** Mode normal : une bataille perdue peut être recommencée une fois, clan, koku et kits remis comme avant. */
export function retry(c: Campaign): Game {
  if (!c.current || c.mode !== 'normal' || c.current.retried) throw new Error('Pas de nouvel essai possible');
  c.clan = JSON.parse(JSON.stringify(c.current.before)); c.koku = c.current.beforeKoku; c.kits = kitsApres(c.current.beforeKits);
  c.current.retried = true;
  return battle(c);
}

/** Brouillard de la carte : provinces déjà traversées, celles où l'on peut aller et, après une rumeur, une étape de plus.
 *  Le château reste caché jusqu'à la dernière marche (Hervé, 22/12/2026 : garder le suspense). */
export function visible(c: Campaign): MapNode[] {
  const ids = new Set<number>(c.path);
  const ahead = choices(c).length ? choices(c) : (c.current ? [node(c, c.current.node)] : []);
  ahead.forEach(n => ids.add(n.id));
  if (c.scout) ahead.forEach(n => n.next.forEach(id => ids.add(id)));
  c.nodes.filter(n => n.step === 0).forEach(n => ids.add(n.id));
  return c.nodes.filter(n => ids.has(n.id));
}

// ---------- le camp ----------
/** Fige les porteurs actuels : recruter ou promouvoir une troupe ne lui passe pas le kit d'une autre. */
export const figer = (c: Campaign) => { c.porteurs = [...porteurs(c).keys()]; };
function ouvert(c: Campaign) { if (c.status !== 'en_cours' || c.current || c.hiver) throw new Error('Le camp est fermé pendant une bataille'); if (sansTaisho(c)) throw new Error('Nomme d\'abord un taishō'); }
const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
function pay(c: Campaign, price: number) {
  ouvert(c);
  if (c.koku < price) throw new Error('Pas assez de koku');
  c.koku -= price; figer(c);
}
const member = (c: Campaign, cid: number) => { const m = c.clan.find(x => x.cid === cid); if (!m) throw new Error('Pion absent du clan'); return m; };
/** Plafond qui s'appliquera à la prochaine bataille. */
export const nextCap = (c: Campaign) => capFor(Math.min(c.step, stepsOf(c) - 1), stepsOf(c)) - (moinsDeLevee(c) ? 1 : 0);
export const healPrice = (c: Campaign) => (c.rest?.kind === 'village' ? PRICES.soinVillage : c.genre ? PRICES.soin : SOIN[niveau(c)]);
/** Koku d'une recrue : deux de plus quand la renommée du clan est mauvaise. */
export const prixRecrue = (c: Campaign, type: Recrue) => PRICES[type] + RECRUE[niveau(c)];
/** Pourquoi on ne recrute ni ne soigne au dernier camp de la deuxième année. */
export const FERMES = 'Les villages ont fermé leurs portes';
/** Troupes qu'on peut recruter au camp. */
export type Recrue = Exclude<UnitType, 'roi'>;
export function recruit(c: Campaign, type: Recrue, weapon: WeaponKey): Member {
  if (villagesFermes(c)) throw new Error(FERMES);
  if (clanPoints(c) + cost(type) > nextCap(c)) throw new Error('La levée du clan ne suffit pas');
  pay(c, prixRecrue(c, type));
  const m = join(c, type, weapon, rng(c.seed * 17 + c.nextCid * 7919)); m.neuf = true;
  return m;
}
/** Visage et nom d'une recrue, tant qu'elle n'a pas combattu : ensuite, un homme garde son visage (Hervé, 23/12/2026). */
function recrue(c: Campaign, cid: number) { ouvert(c); const m = member(c, cid); if (!m.neuf) throw new Error('Un guerrier qui a combattu garde son visage'); return m; }
export function choisirVisage(c: Campaign, cid: number, portrait: number) {
  const m = recrue(c, cid); changerVisage(m, portrait, [...c.clan.filter(o => o !== m), ...(c.village || []), ...partis(c).map(d => ({ type: d.type, portrait: d.portrait }))], rng(c.seed * 23 + cid * 101 + portrait));
  equiper(c);
}
export function renommerRecrue(c: Campaign, cid: number, nom: string): string { const m = recrue(c, cid), n = renommer(m, nom, [...c.clan, ...(c.village || [])].filter(o => o !== m)); equiper(c); return n; }
export function promote(c: Campaign, cid: number) {
  const m = member(c, cid);
  if (m.type !== 'cavalier' || level(m.xp) < PROMO_LEVEL) throw new Error('Seul un kiba-musha à deux étoiles peut devenir taishō');
  if (clanPoints(c) + 1 > nextCap(c)) throw new Error('La levée du clan ne suffit pas');
  pay(c, PRICES.promotion);
  m.portrait = portraitPromu(m.type, m.portrait); m.type = 'roi'; // il change de rang, pas de visage
}
/** Un survivant prend la place du taishō mort : gratuit, n'importe quel homme ; il garde son nom, son visage, son arme et son expérience (Hervé, 26/12/2026).
 *  Sa part de la levée tient toujours : la place du mort est libre. */
export function nommer(c: Campaign, cid: number) {
  if (!sansTaisho(c)) throw new Error('Ton armée a déjà un taishō');
  const m = member(c, cid);
  if (m.type !== 'roi') { m.portrait = portraitPromu(m.type, m.portrait); m.type = 'roi'; }
  c.lord = cid; delete m.neuf; c.log.push(m.name + ' devient taishō.');
}
/** La convalescence (Hervé, 28/12/2026) : le soin enlève l'effet de la blessure, mais l'homme garde PV −1 jusqu'à l'hiver à Mikawa, qui seul guérit tout à fait.
 *  Pas d'hiver dans « Les trois provinces » : le soin y guérit d'un coup. */
export function heal(c: Campaign, cid: number, wound: WoundKey) {
  const m = member(c, cid), i = m.wounds.indexOf(wound);
  if (i < 0 || wound === 'convalescence') throw new Error('Pas cette blessure');
  if (villagesFermes(c)) throw new Error(FERMES);
  pay(c, healPrice(c));
  m.wounds.splice(i, 1); if (!c.genre && wound !== 'cicatrice') m.wounds.push('convalescence');
}
/** Changer d'arme ; gratuit pour une recrue qui n'a pas encore combattu : son arme fait partie du recrutement, comme l'hiver (26/12/2026). */
export function rearm(c: Campaign, cid: number, weapon: WeaponKey) {
  const m = member(c, cid);
  if (m.weapon === weapon) return;
  pay(c, m.neuf ? 0 : PRICES.arme);
  if (m.arme && !m.neuf) ranger(c, m.arme, m.xp, { quoi: 'change', annee: c.annee || 1 }); // une arme qui a une histoire attend l'hiver au râtelier
  m.weapon = weapon; equiper(c);
}
export function buyKit(c: Campaign) {
  if (c.kits >= MAX_KITS) throw new Error('Trois kits de soin au plus');
  pay(c, PRICES.kit); c.kits++;
}
/** Confie le kit d'une troupe à une autre qui n'en a pas (gratuit). */
export function giveKit(c: Campaign, from: number, to: number) {
  ouvert(c); member(c, to); const k = porteurs(c);
  if (!k.get(from)) throw new Error('Cette troupe ne porte pas de kit');
  if (k.get(to)) throw new Error('Cette troupe porte déjà un kit');
  c.porteurs = [...k.keys()].map(cid => (cid === from ? to : cid));
}
/** L'arme d'un homme qui quitte l'armée : elle reste au clan, avec un surnom s'il avait deux étoiles. */
export function armeDuPartant(c: Campaign, m: Member, saison: Saison, /** aux adieux, même une arme ordinaire est rendue au clan */ toujours = false) {
  const a = m.arme!; surnommer(c, a, surnomPour(c, a, m.xp, { saison })); ranger(c, a, toujours ? Infinity : m.xp, { quoi: 'adieu', annee: c.annee || 1 });
}
/** Renvoyer un pion (gratuit) pour faire de la place ; jamais celui qui mène l'armée. */
export function dismiss(c: Campaign, cid: number) {
  if (cid === c.lord) throw new Error('On ne renvoie pas celui qui mène l\'armée');
  ouvert(c); const parti = member(c, cid); figer(c); if (parti.arme) armeDuPartant(c, parti, saisonEtape(c, c.step)); c.clan = c.clan.filter(m => m.cid !== cid);
}
/** Un homme blessé ou convalescent peut finir l'année à Mikawa ; jamais celui qui mène l'armée. */
export const peutRentrer = (c: Campaign, m: Member) => !c.genre && m.cid !== c.lord && m.wounds.some(w => w !== 'cicatrice');
/** Renvoie un blessé à Mikawa (gratuit) : il garde son arme et ses étoiles, sa place se libère, et il revient l'hiver, guéri. */
export function rentrer(c: Campaign, cid: number) {
  ouvert(c); const m = member(c, cid); if (!peutRentrer(c, m)) throw new Error('Seul un blessé peut rentrer à Mikawa, jamais celui qui mène l\'armée');
  figer(c); c.clan = c.clan.filter(x => x !== m); m.repos = true; (c.village ||= []).push(m); c.porteurs = c.porteurs?.filter(x => x !== cid);
  c.log.push(m.name + ' rentre se soigner à Mikawa.');
}
/** Sanctuaire : offrande (+8 koku), rōnin (un kiba-musha de niveau 2 rejoint le clan pour 6 koku, s'il y a la place), rumeur (armée de la prochaine bataille connue). */
export const RONIN_PRICE = 6, OFFERING = 8;
export function sanctuary(c: Campaign, accept = true): string {
  const r = c.rest;
  if (!r || r.kind !== 'sanctuaire' || r.used) throw new Error('Pas de sanctuaire ici');
  r.used = true;
  if (!accept && r.event === 'offrande') { bouger(c, OFFRANDE); const f = c.chronique?.at(-1); if (f && !c.genre) f.renom = OFFRANDE; return 'J\'ai fait retourner les balles dans leur réserve. Le plus vieux m\'a donné une page de prières à la place.'; }
  if (!accept) return ''; // rien à annoncer : l'écran revient à la carte
  if (r.event === 'offrande') { c.koku += OFFERING; return 'J\'ai accepté. Ils ont aidé à charger les chevaux.'; }
  if (r.event === 'rumeur') {
    // la route au-delà tient compte de la prochaine halte : ce que la rumeur montre ne change plus
    if (epuisees(c, 1)) choices(c).filter(n => !isFight(n.kind)).forEach(n => enBatailles(c, n.next.map(id => node(c, id))));
    c.scout = true; return 'Une rumeur te révèle l\'armée ennemie de la prochaine bataille et la route au-delà.';
  }
  if (clanPoints(c) + cost('cavalier') > nextCap(c) || c.koku < RONIN_PRICE) { r.used = false; throw new Error('Pas de place ou pas assez de koku pour le rōnin'); }
  c.koku -= RONIN_PRICE; figer(c);
  const m = join(c, 'cavalier', pick(WEAPON_KEYS, rng(c.seed * 5 + r.node)), rng(c.seed * 11 + r.node), undefined, undefined, 2);
  return 'Le rōnin ' + m.name + ' rejoint ton clan.';
}
/** Clan de campagne → entrées de clan pour l'affichage existant (fiche, placement). */
export const toEntries = (c: Campaign): ClanEntry[] => c.clan.map(m => ({ type: m.type, weapon: m.weapon, name: m.name, portrait: m.portrait, xp: m.xp, wounds: m.wounds, cid: m.cid, ...(m.arme?.qualite === 'renom' ? { renom: true } : {}) }));
export const PLAYER: Player = 0;
