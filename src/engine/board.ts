/* Kenbu – moteur de règles du plateau (sans affichage). Partagé par le jeu, les tests et l'IA. */
import { fillIdentities, cleanName } from './names';
import { ARME_CLAN } from './clans';
import type { Bande } from './embuscades';

export type Player = 0 | 1;
export type UnitType = 'roi' | 'cavalier' | 'soldat' | 'monomi' | 'hatamoto';
export type WeaponKey = 'wakizashi' | 'katana' | 'nodachi' | 'kanabo' | 'yumi';
export type TerrainKey = 'plaine' | 'bambou' | 'colline' | 'riziere';
export type KanaboMode = 'A' | 'B';
/** Forme du plateau : hexagone régulier (5 cases de côté, 61 cases) ou hexagone allongé du prototype (4 faces de 4 cases, 2 faces de 5, 44 cases). */
export type BoardShape = 'hex' | 'allonge';
/** Règles à l'essai (prototype) pour provoquer des mêlées à plus de 2 pions. Absentes = règles de la v0.2.
 *  renfort : quand un combat éclate, les pions collés à la case (des deux camps) s'y joignent, jusqu'à 3 par camp.
 *  engage : quitter une case collée à un ennemi coûte 1 point de plus (on ne se dérobe plus gratuitement).
 *  nombre : +1 en Attaque par allié en plus dans le combat (résolution automatique). */
export interface Variants { renfort?: boolean; engage?: boolean; nombre?: boolean; /** pas de retour sur une case quittée pendant le tour (plus d'allers-retours pour « passer ») */ noBack?: boolean; /** un pion ne peut pas revenir sur sa case de départ du tour (variante plus souple) */ noHome?: boolean }

export interface Hex { q: number; r: number }
export interface Unit extends Hex {
  id: number; owner: Player; type: UnitType; weapon: WeaponKey;
  xp: number; /** campagne : expérience qu'il ne peut pas dépasser dans cette bataille */ xpMax?: number; leftZone: boolean; revealed: boolean; attacking: boolean; moved: number;
  trail?: string[]; // cases occupées pendant le tour en cours (règle noBack)
  name?: string; portrait?: number; // nom (3 à 6 lettres) et numéro de portrait ; absents dans les sauvegardes d'avant déc. 2026
  /** Campagne : blessures permanentes et numéro du pion dans le clan de campagne (absents hors campagne). */
  wounds?: WoundKey[]; cid?: number;
  /** Kits de soin portés (utilisables dans l'arène seulement). */
  kit?: number;
  /** PV perdus dans les combats de cette bataille : ils ne reviennent qu'à la fin de la bataille (Hervé, 25/12/2026), sauf avec un kit de soin. */
  perdu?: number;
  /** Campagne : il porte une lame de renom, DÉG +1 au premier coup de chaque combat. */
  renom?: boolean;
  /** Clan d'un pion ennemi, pour l'arme de son taishō (absent = Mitsuboshi ; ton clan est toujours Hishi). */
  clan?: string;
  /** Embuscade (campagne) : homme sans clan, montré et nommé comme tel ; forces d'un ashigaru, sans son « côte à côte ». */
  bande?: Bande;
}
export interface ClanEntry { type: UnitType; weapon: WeaponKey; name?: string; portrait?: number; xp?: number; wounds?: WoundKey[]; cid?: number; kit?: number; /** porte une lame de renom (campagne) */ renom?: boolean }
/** Blessures permanentes de la campagne (fiche « Mode campagne », choix d'Hervé le 21/12/2026). Un pion en porte 2 au plus. */
/** Blessures de campagne. « convalescence » : ce qui reste d'une blessure soignée au camp, jusqu'à l'hiver (Hervé, 28/12/2026) ; elle ne se reçoit jamais au combat. */
export type WoundKey = 'bras' | 'jambe' | 'cotes' | 'oeil' | 'cicatrice' | 'convalescence';
/** Batailles à objectif de la campagne (Hervé, 21/12/2026). L'objectif est toujours celui du joueur (camp 0) ; battre toute l'armée ennemie gagne aussi.
 *  col : tenir les deux cases de montagne du centre ; escorte : mener le taishō au bord opposé. (Embuscade et prise du donjon proposées, pas retenues.)
 *  messager : abattre le cavalier ennemi qui veut sortir par ton bord ; riz : sauver deux des trois réserves que l'ennemi vient brûler (choix d'Hervé, 01/01/2027). */
export type ObjectiveKind = 'col' | 'escorte' | 'messager' | 'riz';
export interface Objective {
  kind: ObjectiveKind;
  /** Cases à tenir (col) ou à atteindre (escorte). */
  cells: string[];
  /** Tours à tenir et tours déjà tenus, comptés à la fin du tour de l'adversaire ; ils n'ont pas besoin de se suivre. */
  need: number; done: number;
  /** Escorte : numéro du taishō dans le clan de campagne. */
  lord?: number;
  /** Messager : numéro du pion ennemi à arrêter. */
  cible?: number;
  /** Riz : réserves brûlées. */
  brule?: string[];
  /** Objectif manqué (messager passé, trop de riz brûlé) : il reste à battre l'ennemi. */
  manque?: boolean;
  /** Vrai si la bataille a été gagnée en remplissant l'objectif. */
  met?: boolean;
}
export interface Stats { hp: number; att: number; def: number; init: number; dmg: number }
/** Manière de se battre d'un clan ennemi de la campagne : il charge, attend dans sa zone, ou vise le taishō (choix d'Hervé, 22/12/2026). */
export type Style = 'charge' | 'garde' | 'chasse';
export interface Game {
  size: number; seed: number; terrainOn: boolean; terrain: Record<string, TerrainKey>;
  units: Unit[]; nextId: number; turn: Player; movesLeft: number; turnCount: number; calm: number;
  winner: Player | -1 | null; draw: boolean; phase: 'setup' | 'placement' | 'play' | 'over'; log: string[];
  kanabo?: KanaboMode;
  shape?: BoardShape; // absent = 'hex' (anciennes sauvegardes)
  pays?: TerrainKey; // terrain du pays où se livre la bataille (absent : anciennes sauvegardes)
  rules?: Variants;
  /** Pions tombés au combat, pour le bilan de fin de partie (absent des anciennes sauvegardes). */
  fallen?: { owner: Player; type: UnitType; name?: string }[];
  /** Campagne : objectif de la bataille (absent = battre toute l'armée ennemie). */
  objective?: Objective;
  /** Campagne : ennemis annoncés mais cachés dans un bois ou derrière une montagne (Hervé, 01/01/2027). Ils sortent au tour `tour`, ou dès qu'un éclaireur du joueur les approche. */
  caches?: { units: Unit[]; tour: number };
  /** Campagne : manière de se battre du camp 1 (absent = l'IA habituelle). */
  style?: Style;
  /** Campagne : nom du clan ennemi (absent = Mitsuboshi) ; affichage seulement. */
  clan?: string;
  /** Camps dont un homme s'est déjà replié pendant cette bataille : un seul par camp. */
  replis?: Player[];
}
export interface Dest extends Hex { cost: number; attack: boolean }
export interface Combat extends Hex { terrain: TerrainKey; att: Unit[]; def: Unit[]; nombre?: boolean }
export interface CombatResult { attWin: boolean; deadIds: number[]; kills: Record<number, number>; log: string[]; /** kits de soin restants par pion (arène) */ kits?: Record<number, number>; /** PV perdus par pion encore debout (arène) */ perdus?: Record<number, number>; /** pions repliés, vivants (arène) */ replies?: number[] }
export interface CombatReport extends Hex {
  terrain: TerrainKey; attackers: Unit[]; defenders: Unit[]; attWin: boolean; log: string[]; dead: Unit[];
}
export type Resolver = (c: Combat, g: Game) => CombatResult;
export interface PlanStep extends Hex { id: number; cost: number }

let R = 4; // plateau de 5 cases de côté = rayon 4 (61 cases) ; 4 cases de côté = rayon 3 (37 cases)
export const MOVES = 3, MAX_ATT = 3, DRAW_TURNS = 30;
// Chaque pion est une troupe menée par un chef (choix d'Hervé, 13/12/2026) : nom court en partie (boutons, arène, journal),
// nom long là où il y a de la place (fiche du pion, aide, tutoriel). Les clés roi/cavalier/soldat restent pour les sauvegardes.
// PV : 18, 12 et 7 (Hervé, 24/12/2026, au lieu de 14, 9 et 6) : un ashigaru sur quatre tombait d'un seul coup.
export const TYPES: Record<UnitType, { cost: number; hp: number; att: number; def: number; init: number; name: string; long: string; glyph: string }> = {
  roi: { cost: 3, hp: 18, att: 3, def: 2, init: 3, name: 'Taishō', long: 'Général taishō', glyph: '王' },
  cavalier: { cost: 2, hp: 12, att: 2, def: 1, init: 4, name: 'Kiba-musha', long: 'Cavalier kiba-musha', glyph: '騎' },
  soldat: { cost: 1, hp: 7, att: 1, def: 1, init: 2, name: 'Ashigaru', long: 'Fantassin ashigaru', glyph: '兵' },
  // les deux troupes de l'étape 3 (Hervé, 25/12/2026)
  monomi: { cost: 1, hp: 7, att: 1, def: 0, init: 4, name: 'Monomi', long: 'Éclaireur monomi', glyph: '見' },
  hatamoto: { cost: 2, hp: 11, att: 2, def: 2, init: 1, name: 'Hatamoto', long: 'Garde du corps hatamoto', glyph: '旗' },
};
/** Valeur d'une troupe pour l'IA et l'ordre des renforts : la levée qu'elle demande. */
export const VALEUR = Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, t.cost])) as Record<UnitType, number>;
export const WEAPONS: Record<WeaponKey, { name: string; dmg: number; init: number; cleave?: boolean; pierce?: boolean; bow?: boolean; defMod?: number; glyph: string }> = {
  wakizashi: { name: 'Wakizashi', dmg: 2, init: 2, defMod: 1, glyph: '短' }, // parade +1 DÉF (Hervé, 21/12/2026 : wakizashi trop faible)
  katana: { name: 'Katana', dmg: 3, init: 0, glyph: '刀' },
  nodachi: { name: 'Nodachi', dmg: 4, init: -1, cleave: true, glyph: '太' },
  kanabo: { name: 'Kanabō', dmg: 3, init: -2, pierce: true, glyph: '棒' },
  yumi: { name: 'Yumi', dmg: 2, init: 0, bow: true, defMod: -1, glyph: '弓' },
};
export const TERRAINS: Record<TerrainKey, { name: string; cost: number; costCav?: number; volleys: number }> = {
  plaine: { name: 'Plaine', cost: 1, volleys: 1 },
  bambou: { name: 'Forêt', cost: 2, volleys: 0 },
  colline: { name: 'Colline', cost: 2, volleys: 2 },
  riziere: { name: 'Marais', cost: 1, costCav: 2, volleys: 2 }, // clé « riziere » gardée pour les sauvegardes ; nom affiché : Marais (Hervé). Cavalier : 2 points (le cheval s'embourbe, choix d'Hervé 13/12/2026)
};
/** L'arme familière d'une troupe perd son défaut (Hervé, 24/12/2026) : le kiba-musha au nodachi n'est plus ralenti, l'ashigaru à l'arc ne perd plus de défense. */
export const FAMILIERE: Partial<Record<UnitType, WeaponKey>> = { cavalier: 'nodachi', soldat: 'yumi' };
/** Un malus d'arme, effacé si l'arme est familière à cette troupe. */
export const malus = (type: UnitType, weapon: WeaponKey, v: number) => (FAMILIERE[type] === weapon ? Math.max(0, v) : v);
/** Arme du clan d'un pion : +1 dégât pour son taishō seulement. */
export const armeDuClan = (u: { owner?: Player; clan?: string }): WeaponKey => ARME_CLAN[u.owner === 1 ? u.clan || 'Mitsuboshi' : 'Hishi'] || ARME_CLAN.Mitsuboshi;
export const maitre = (u: { type: UnitType; weapon: WeaponKey; owner?: Player; clan?: string }) => u.type === 'roi' && u.weapon === armeDuClan(u);
/** Points de mouvement pour entrer sur une case de ce terrain (le cavalier peut payer plus, ex. marais). */
export const moveCost = (t: TerrainKey, type: UnitType) => (type === 'cavalier' ? TERRAINS[t].costCav ?? TERRAINS[t].cost : TERRAINS[t].cost);
export const WOUNDS: Record<WoundKey, { name: string; effect: string }> = {
  bras: { name: 'Bras blessé', effect: 'ATT −1' },
  jambe: { name: 'Jambe blessée', effect: 'MVT −1' },
  cotes: { name: 'Côtes brisées', effect: 'PV −2' },
  oeil: { name: 'Œil blessé', effect: 'INI −1 ; un archer perd 1 case de portée' },
  cicatrice: { name: 'Cicatrice', effect: 'aucun effet' },
  convalescence: { name: 'Blessure soignée', effect: 'PV −1 jusqu\'à l\'hiver' },
};
/** Blessures qu'un combat peut laisser. */
export const WOUND_KEYS = (Object.keys(WOUNDS) as WoundKey[]).filter(w => w !== 'convalescence');
const hurt = (u: { wounds?: WoundKey[] }, w: WoundKey) => (u.wounds || []).filter(x => x === w).length;
export const WEAPON_KEYS = Object.keys(WEAPONS) as WeaponKey[];
export const TYPE_KEYS = Object.keys(TYPES) as UnitType[];
/** Expérience à atteindre pour chaque niveau, du 1 au 4. */
export const LEVELS = [0, 4, 10, 20, 40];
/** Expérience qu'un homme du clan peut gagner au plus dans une même bataille, tous combats compris (Hervé, 27/12/2026). */
export const XP_BATAILLE = 3;
/** Titre d'un guerrier selon ses étoiles (choix d'Hervé, 27/12/2026) : rien sans étoile, puis le mot français et le mot japonais. */
export const TITRES: readonly (readonly [string, string])[] = [['', ''], ['Brave', 'Yūshi'], ['Vétéran', 'Furutsuwamono'], ['Imperturbable', 'Fudōshin'], ['Sans égal', 'Musō']];
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

// ---------- aléatoire reproductible ----------
export function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------- géométrie ----------
export const key = (q: number, r: number) => q + ',' + r;
let SHAPE: BoardShape = 'hex';
/* Plateau allongé (prototype) : 7 rangées de 5, 6, 7, 8, 7, 6, 5 cases, posé en longueur.
   Bornes en coordonnées axiales : |r| ≤ 3, -4 ≤ q ≤ 3, -3 ≤ s ≤ 4 (s = -q-r). Pas de case centrale : la symétrie est (q,r) -> (-1-q,-r). */
const inLong = (q: number, r: number) => Math.abs(r) <= 3 && q >= -4 && q <= 3 && -q - r >= -3 && -q - r <= 4;
export const inBoard = (q: number, r: number) => (SHAPE === 'allonge' ? inLong(q, r) : Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r)) <= R);
export const shape = () => SHAPE;
/** Case symétrique (rotation d'un demi-tour) : sert aux terrains en miroir, pour que les deux camps aient le même plateau. */
export const mirror = (q: number, r: number): Hex => (SHAPE === 'allonge' ? { q: -1 - q, r: -r } : { q: -q, r: -r });
export const dist = (a: Hex, b: Hex) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
export const CELLS: Hex[] = [];
export const radius = () => R;
export function setSize(side: number, sh: BoardShape = 'hex') {
  SHAPE = sh === 'allonge' ? 'allonge' : 'hex';
  R = SHAPE === 'allonge' ? 4 : (side === 4 ? 4 : 5) - 1;
  CELLS.length = 0;
  for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (inBoard(q, r)) CELLS.push({ q, r });
}
/** Règle la géométrie d'après une partie (forme + taille). */
export const useGame = (g: { size: number; shape?: BoardShape }) => setSize(g.size || 5, g.shape || 'hex');
setSize(5);
// joueur 0 en bas (deux dernières rangées), joueur 1 en haut ; -1 = zone neutre
// plateau allongé : joueur 0 à gauche, joueur 1 à droite, 8 cases chacun (1 case sur les rangées ±2, 2 cases sur les rangées -1, 0, 1)
function zoneLong(q: number, r: number): Player | -1 {
  const depth = Math.abs(r) === 2 ? 1 : Math.abs(r) <= 1 ? 2 : 0;
  if (q - Math.max(-4, -4 - r) < depth) return 0;
  if (Math.min(3, 3 - r) - q < depth) return 1;
  return -1;
}
export const zoneOf = (q: number, r: number): Player | -1 => (SHAPE === 'allonge' ? (inLong(q, r) ? zoneLong(q, r) : -1) : r >= R - 1 ? 0 : r <= -(R - 1) ? 1 : -1);
export const neighbors = (q: number, r: number): Hex[] => DIRS.map(([dq, dr]) => ({ q: q + dq, r: r + dr })).filter(c => inBoard(c.q, c.r));

export function makeTerrain(seed: number, enabled: boolean, pays?: TerrainKey): Record<string, TerrainKey> {
  const t: Record<string, TerrainKey> = {};
  CELLS.forEach(c => { t[key(c.q, c.r)] = 'plaine'; });
  if (!enabled) return t;
  const rand = rng(seed * 7919 + 13);
  const kinds: TerrainKey[] = ['bambou', 'bambou', 'colline', 'colline', 'riziere', 'riziere'];
  CELLS.forEach(c => {
    // moitié haute de la zone neutre, puis symétrie centrale (q,r) -> (-q,-r)
    if (zoneOf(c.q, c.r) !== -1) return;
    const m = mirror(c.q, c.r);
    if (!(c.r < 0 || (c.r === 0 && c.q < m.q))) return;
    if (rand() < 0.42) {
      const k = kinds[Math.floor(rand() * kinds.length)];
      t[key(c.q, c.r)] = k; t[key(m.q, m.r)] = k;
    }
  });
  if (pays) donnerPays(t, pays, seed);
  return t;
}
/** Pays d'une bataille : le terrain qui domine sur le plateau et tout autour (choix « Un pays partout » d'Hervé, 23/12/2026 : le décor n'avait rien à voir avec le plateau). */
export const PAYS: TerrainKey[] = ['plaine', 'colline', 'bambou', 'riziere'];
/** Partie simple : pays tiré de la partie. En campagne, c'est le relief de la province. */
export const paysPartie = (seed: number): TerrainKey => PAYS[Math.floor(rng(seed * 6151 + 29)() * PAYS.length)];
/** Donne la majorité au terrain du pays, en masses réunies plutôt qu'en cases éparpillées ; toujours en miroir, jamais dans les zones de départ. Un pays de plaine perd une partie de ses autres terrains. */
function donnerPays(t: Record<string, TerrainKey>, pays: TerrainKey, seed: number) {
  const rand = rng(seed * 331 + 17), mettre = (c: Hex, k: TerrainKey) => { const m = mirror(c.q, c.r); t[key(c.q, c.r)] = k; t[key(m.q, m.r)] = k; };
  const neutres = CELLS.filter(c => zoneOf(c.q, c.r) === -1), moitie = neutres.filter(c => { const m = mirror(c.q, c.r); return c.r < 0 || (c.r === 0 && c.q <= m.q); });
  const autres = moitie.filter(c => t[key(c.q, c.r)] !== 'plaine' && t[key(c.q, c.r)] !== pays);
  if (pays === 'plaine') {
    const efface = autres.map(() => rand() < PAYS_PLAINE);
// jamais un champ tout en plaine (une bataille sur 300 avant le 27/12/2026) : les terrains sont toujours variés
    if (!autres.length) mettre(moitie[Math.floor(rand() * moitie.length)], 'colline'); else if (efface.every(Boolean)) efface[0] = false;
    autres.forEach((c, i) => { if (efface[i]) mettre(c, 'plaine'); }); return;
  }
  autres.forEach(c => { if (rand() < 0.65) mettre(c, pays); });
  const compte = (k: TerrainKey) => neutres.filter(c => t[key(c.q, c.r)] === k).length, but = Math.round(neutres.length * PAYS_PART);
  if (SHAPE === 'allonge') { // une seule bande de plaine : un chemin qui serpente d'un camp à l'autre ; le pays prend le reste
    const chemin = cheminDePlaine(rand), sur = new Set(chemin.map(c => key(c.q, c.r)));
    moitie.forEach(c => { const k = key(c.q, c.r); if (sur.has(k)) mettre(c, 'plaine'); else if (t[k] === 'plaine') mettre(c, pays); });
    for (const c of autres) if (compte(pays) < but && t[key(c.q, c.r)] !== 'plaine') mettre(c, pays);
    return;
  }
  while (compte(pays) < but) { // de proche en proche : une case de plaine voisine du pays compte double, ou triple
    const libres = moitie.filter(c => t[key(c.q, c.r)] === 'plaine').map(c => ({ c, n: (1 + Math.min(2, neutres.filter(o => t[key(o.q, o.r)] === pays && dist(o, c) === 1).length)) * rand() })).sort((a, b) => b.n - a.n);
    if (!libres.length) break;
    mettre(libres[0].c, pays);
  }
}
/** Chemin de plaine large d'une case, jamais droit (Hervé, 23/12/2026 : « au maximum un chemin de plaine qui serpente », au lieu d'une large bande). En miroir, il passe par les deux cases du milieu ; de là, il longe un camp ou file vers le bord du plateau, et l'inverse de l'autre côté : un S. */
export function cheminDePlaine(rand: () => number): Hex[] {
  const milieu = { q: -1, r: 0 }, trouves: Hex[][] = [], colle = (a: Hex, b: Hex) => dist(a, b) === 1;
  const avance = (l: Hex[]) => {
    if (l.length >= CHEMIN[0]) trouves.push(l);
    if (l.length === CHEMIN[1]) return;
    const fin = l[l.length - 1];
    // une case ne touche que la précédente, sinon le chemin s'élargirait ; jamais tout droit du milieu vers le camp
    for (const n of neighbors(fin.q, fin.r)) if (zoneOf(n.q, n.r) === -1 && n.r !== 0 && !l.some(c => c !== fin && dist(c, n) < 2) && !l.some(c => colle(mirror(c.q, c.r), n))) avance([...l, n]);
  };
  avance([milieu]);
  const moitie = trouves[Math.floor(rand() * trouves.length)];
  return [...moitie.slice().reverse(), ...moitie.map(c => mirror(c.q, c.r))];
}
/** Longueur d'une moitié du chemin, en cases. */
const CHEMIN = [3, 4];
/** Part des cases du milieu prises par le terrain du pays, et part des autres terrains qui s'effacent dans un pays de plaine. */
export const PAYS_PART = 0.5, PAYS_PLAINE = 0.5;

// ---------- pions ----------
export function level(xp: number) { let l = 1; LEVELS.forEach((n, i) => { if (xp >= n) l = i + 1; }); return l; }
export function stats(u: { type: UnitType; weapon: WeaponKey; xp?: number; wounds?: WoundKey[]; owner?: Player; clan?: string }, terrain?: TerrainKey): Stats {
  const T = TYPES[u.type], W = WEAPONS[u.weapon], lv = level(u.xp || 0);
  const s = { hp: T.hp + (lv >= 2 ? 2 : 0), att: T.att + (lv >= 3 ? 1 : 0), def: T.def + (lv >= 4 ? 1 : 0) + malus(u.type, u.weapon, W.defMod || 0), init: T.init + malus(u.type, u.weapon, W.init), dmg: W.dmg + (maitre(u) ? 1 : 0) };
  s.def = Math.max(0, s.def); // jamais sous zéro : le monomi à l'arc n'en perd pas
  // blessures de campagne : bras −1 ATT, côtes −2 PV, œil −1 INI, −1 PV par blessure soignée (au moins 1 PV et 0 ATT)
  s.att = Math.max(0, s.att - hurt(u, 'bras')); s.hp = Math.max(1, s.hp - 2 * hurt(u, 'cotes') - hurt(u, 'convalescence')); s.init -= hurt(u, 'oeil');
  if (terrain === 'bambou') { if (u.weapon === 'wakizashi') s.dmg += 1; if (u.weapon === 'nodachi') s.dmg -= 1; }
  if (terrain === 'riziere' && u.type === 'cavalier') s.init -= 2;
  return s;
}
/** PV d'un pion en ce moment : ceux de sa troupe, moins ceux qu'il n'a pas encore récupérés. */
export const pvDe = (u: Parameters<typeof stats>[0] & { perdu?: number }) => Math.max(1, stats(u).hp - (u.perdu || 0));
export const clanCost = (list: UnitType[]) => list.reduce((a, t) => a + TYPES[t].cost, 0);
export const guarded = (u: Unit) => !u.leftZone && zoneOf(u.q, u.r) === u.owner;

export function newGame(opts: { seed?: number; size?: number; terrain?: boolean; first?: Player; shape?: BoardShape; pays?: TerrainKey } = {}): Game {
  const seed = opts.seed || 1;
  setSize(opts.size || 5, opts.shape);
  const pays = opts.pays || paysPartie(seed);
  return {
    size: SHAPE === 'allonge' ? 5 : R + 1, shape: SHAPE, seed, terrainOn: opts.terrain !== false, terrain: makeTerrain(seed, opts.terrain !== false, pays), pays: opts.terrain !== false ? pays : 'plaine',
    units: [], nextId: 1, turn: opts.first || 0, movesLeft: MOVES, turnCount: 0, calm: 0,
    winner: null, draw: false, phase: 'setup', log: [],
  };
}
export function addUnit(g: Game, owner: Player, type: UnitType, weapon: WeaponKey, q: number, r: number, ident: { name?: string; portrait?: number; xp?: number; wounds?: WoundKey[]; cid?: number; kit?: number; renom?: boolean; /** escorte : pion posé hors de sa zone */ anywhere?: boolean } = {}): Unit {
  if (!inBoard(q, r) || (!ident.anywhere && zoneOf(q, r) !== owner)) throw new Error('Case hors de la zone de départ');
  if (g.units.some(u => u.q === q && u.r === r)) throw new Error('Case occupée');
  const u: Unit = { id: g.nextId++, owner, type, weapon, q, r, xp: 0, leftZone: false, revealed: false, attacking: false, moved: 0 };
  if (owner === 1 && g.clan) u.clan = g.clan;
  if (ident.name) u.name = ident.name;
  if (ident.portrait !== undefined) u.portrait = ident.portrait;
  if (ident.xp) u.xp = ident.xp;
  if (owner === 0 && ident.cid !== undefined) u.xpMax = u.xp + XP_BATAILLE;
  if (ident.wounds && ident.wounds.length) u.wounds = ident.wounds.slice();
  if (ident.cid !== undefined) u.cid = ident.cid;
  if (ident.kit) u.kit = ident.kit;
  if (ident.renom) u.renom = true;
  if (zoneOf(q, r) !== owner) u.leftZone = true;
  g.units.push(u);
  fillIdentities(g.units, rng(((g.seed || 1) * 131 + u.id * 17) >>> 0), undefined, g.clan);
  return u;
}
/** Sauvegardes d'avant les noms : chaque pion reçoit un nom et un portrait, sans rien changer d'autre. */
/** Anciennes sauvegardes : nom, visage et clan de chaque pion. */
export function ensureIdentities(g: Game) { if (g.clan) g.units.forEach(u => { if (u.owner === 1) u.clan ??= g.clan; }); fillIdentities(g.units, rng(((g.seed || 1) * 7 + 3) >>> 0), undefined, g.clan); }
/** Renomme un pion (3 à 6 lettres, nom libre dans la partie). Renvoie le nom retenu, ou null si refusé. */
export function renameUnit(g: Game, id: number, raw: string): string | null {
  const u = g.units.find(o => o.id === id), n = cleanName(raw);
  if (!u || !n || g.units.some(o => o !== u && o.name && o.name.toLowerCase() === n.toLowerCase())) return null;
  u.name = n; return n;
}
/** Kits de soin de la bataille rapide : deux par clan, les mêmes pour les deux camps, portés par les hommes les plus précieux (25/12/2026 : les PV perdus ne reviennent plus entre deux combats). */
export const KITS_RAPIDE = 2;
export function avecKits(clan: ClanEntry[]): ClanEntry[] {
  const VAL = VALEUR, rang = clan.map((_, i) => i).sort((a, b) => (VAL[clan[b].type] - VAL[clan[a].type]) || (a - b));
  return clan.map((e, i) => { const { kit: _, ...x } = e, n = Array.from({ length: KITS_RAPIDE }, (_, k) => rang[k % rang.length]).filter(j => j === i).length; return n ? { ...x, kit: n } : x; });
}
export function autoPlace(g: Game, owner: Player, clan: ClanEntry[], rand?: () => number) {
  // place dans la zone de départ, rangée avant d'abord
  const front = owner === 0 ? R - 1 : -(R - 1);
  const free = CELLS.filter(c => zoneOf(c.q, c.r) === owner && !g.units.some(u => u.q === c.q && u.r === c.r));
  if (SHAPE === 'allonge') {
    // rangée avant = cases les plus proches du camp adverse, puis les plus centrales
    const foe = CELLS.filter(c => zoneOf(c.q, c.r) === 1 - owner);
    const gap = (c: Hex) => Math.min(...foe.map(f => dist(c, f)));
    free.sort((a, b) => (gap(a) - gap(b)) || (Math.abs(a.r) - Math.abs(b.r)) || (rand ? rand() - 0.5 : 0));
  } else free.sort((a, b) => (Math.abs(a.r - front) - Math.abs(b.r - front)) || (Math.abs(a.q + a.r / 2) - Math.abs(b.q + b.r / 2)) || (rand ? rand() - 0.5 : 0));
  const order = clan.slice().sort((a, b) => TYPES[a.type].cost - TYPES[b.type].cost);
  order.forEach((c, i) => addUnit(g, owner, c.type, c.weapon, free[i].q, free[i].r, { name: c.name, portrait: c.portrait, xp: c.xp, wounds: c.wounds, cid: c.cid, kit: c.kit, renom: c.renom }));
}
/** Pose un clan sur des cases choisies, même hors de sa zone (batailles à objectif) : la première case pour le premier pion. */
export function placeOn(g: Game, owner: Player, clan: ClanEntry[], cells: Hex[]) {
  const free = cells.filter(c => !g.units.some(u => u.q === c.q && u.r === c.r));
  if (free.length < clan.length) throw new Error('Pas assez de cases pour ce clan');
  clan.forEach((c, i) => addUnit(g, owner, c.type, c.weapon, free[i].q, free[i].r, { name: c.name, portrait: c.portrait, xp: c.xp, wounds: c.wounds, cid: c.cid, kit: c.kit, renom: c.renom, anywhere: true }));
}
/** Clan tiré au hasard ; avec un nom de clan, son taishō porte l'arme du clan. */
export function randomClan(rand: () => number, clan?: string): ClanEntry[] {
  const combos: UnitType[][] = [['roi', 'cavalier', 'soldat'], ['cavalier', 'cavalier', 'soldat', 'soldat'], ['roi', 'soldat', 'soldat', 'soldat'],
    ['cavalier', 'cavalier', 'cavalier'], ['cavalier', 'soldat', 'soldat', 'soldat', 'soldat'], ['roi', 'roi'], ['soldat', 'soldat', 'soldat', 'soldat', 'soldat', 'soldat'],
    ['roi', 'hatamoto', 'soldat'], ['roi', 'hatamoto', 'monomi'], ['roi', 'monomi', 'soldat', 'soldat'], ['cavalier', 'cavalier', 'monomi', 'soldat'], ['hatamoto', 'cavalier', 'soldat', 'monomi']];
  return combos[Math.floor(rand() * combos.length)].map(type => ({ type, weapon: WEAPON_KEYS[Math.floor(rand() * WEAPON_KEYS.length)] })).map(e => (clan && e.type === 'roi' ? { ...e, weapon: ARME_CLAN[clan] || e.weapon } : e));
}

// ---------- déplacements ----------
export const unitsAt = (g: Game, q: number, r: number) => g.units.filter(u => u.q === q && u.r === r);
function cellState(g: Game, q: number, r: number, owner: Player): 'free' | 'friend' | 'enemy' | 'full' {
  const here = unitsAt(g, q, r);
  if (!here.length) return 'free';
  if (here.some(u => u.owner !== owner)) return here.filter(u => u.owner === owner).length >= MAX_ATT ? 'full' : 'enemy';
  return 'friend';
}
/** Cases atteignables par un pion avec les points restants (on traverse ses alliés, pas les ennemis). */
export function reachable(g: Game, u: Unit): Map<string, Dest> {
  const out = new Map<string, Dest>();
  if (g.winner !== null || u.owner !== g.turn || u.attacking) return out;
  const best = new Map<string, number>([[key(u.q, u.r), 0]]);
  const queue = [{ q: u.q, r: u.r, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift()!;
    const exit = g.rules?.engage && neighbors(cur.q, cur.r).some(n => g.units.some(o => o.owner !== u.owner && o.q === n.q && o.r === n.r)) ? 1 : 0;
    for (const n of neighbors(cur.q, cur.r)) {
      const c = cur.c + moveCost(g.terrain[key(n.q, n.r)], u.type) + exit;
      if (c > g.movesLeft) continue;
      const k = key(n.q, n.r), st = cellState(g, n.q, n.r, u.owner);
      if (g.rules?.noBack && u.trail?.includes(k)) continue;
      if (g.rules?.noHome && u.trail && u.trail[0] === k) continue;
      if (st === 'full') continue;
      if (st === 'enemy') { if (!out.has(k) || out.get(k)!.cost > c) out.set(k, { q: n.q, r: n.r, cost: c, attack: true }); continue; }
      if (best.has(k) && best.get(k)! <= c) continue;
      best.set(k, c);
      if (st === 'free') out.set(k, { q: n.q, r: n.r, cost: c, attack: false });
      queue.push({ q: n.q, r: n.r, c });
    }
  }
  return out;
}
export const canMoveAny = (g: Game) => g.units.some(u => u.owner === g.turn && reachable(g, u).size > 0);
export function move(g: Game, id: number, q: number, r: number): Dest {
  const u = g.units.find(x => x.id === id);
  if (!u) throw new Error('Pion inconnu');
  const dest = reachable(g, u).get(key(q, r));
  if (!dest) throw new Error('Déplacement interdit');
  if (g.rules?.noBack || g.rules?.noHome) u.trail = (u.trail || [key(u.q, u.r)]).concat(key(q, r));
  g.movesLeft -= dest.cost; u.q = q; u.r = r; u.moved += dest.cost;
  if (zoneOf(q, r) !== u.owner) u.leftZone = true;
  if (dest.attack) u.attacking = true;
  flairer(g);
  reperer(g);
  return dest;
}
/** Le monomi observe : les armes des ennemis voisins de sa case sont découvertes, et le restent (Hervé, 25/12/2026). Renvoie les pions découverts à l'instant. */
export const aReperer = (g: { units: Unit[] }) => g.units.filter(u => !u.revealed && g.units.some(m => m.type === 'monomi' && m.owner !== u.owner && dist(m, u) === 1));
function reperer(g: Game) { aReperer(g).forEach(u => { u.revealed = true; }); }
/** Distance à laquelle un éclaireur découvre des hommes cachés ; les autres doivent les toucher. */
export const FLAIR = 2;
/** Les hommes cachés sortent : chacun sur sa case, ou sur la plus proche si elle est prise. */
export function sortir(g: Game, qui: Unit[]) {
  const c = g.caches; if (!c || !qui.length) return;
  qui.forEach(u => {
    const libre = CELLS.filter(h => !g.units.some(o => o.q === h.q && o.r === h.r)).sort((a, b) => dist(a, u) - dist(b, u))[0];
    u.q = libre.q; u.r = libre.r; g.units.push(u);
  });
  c.units = c.units.filter(u => !qui.includes(u)); if (!c.units.length) delete g.caches;
}
/** Un homme du joueur découvre les cachés qu'il touche, son monomi ceux à deux cases. */
function flairer(g: Game) {
  if (g.caches) sortir(g, g.caches.units.filter(h => g.units.some(u => u.owner !== h.owner && dist(u, h) <= (u.type === 'monomi' ? FLAIR : 1))));
}
/** Tenir le col : dans cette bataille, personne n'est obligé de dépenser ses points (Hervé, 25/12/2026 : il fallait sortir du col et y revenir). Les deux camps. */
export const pasLibres = (g: Game) => g.objective?.kind === 'col' || (g.objective?.kind === 'riz' && !g.objective.manque);
export const canEndTurn = (g: Game) => g.winner === null && (g.movesLeft === 0 || pasLibres(g) || !canMoveAny(g));

// ---------- combat résolu automatiquement (utilisé par l'IA pour estimer, et en mode « automatique ») ----------
/** Désignation lisible dans les comptes rendus : « ton kiba-musha Kenji », « le taishō ennemi Ren » (sans nom : « ton kiba-musha »). */
export const unitLabel = (u: { owner: Player; type: UnitType; name?: string; bande?: Bande }) => u.bande ? 'le ' + (u.name || 'bandit').toLowerCase() :
  (u.owner === 0 ? 'ton ' + TYPES[u.type].name.toLowerCase() : (TYPES[u.type].name[0] === 'A' ? 'l\'' : 'le ') + TYPES[u.type].name.toLowerCase() + ' ennemi') + (u.name ? ' ' + u.name : '');
interface SimFighter { u: Unit; side: 'att' | 'def'; s: Stats; hp: number; bow: boolean; cleave: boolean; pierce: boolean; kills: number }
export function simulate(attackers: Unit[], defenders: Unit[], terrain: TerrainKey, opts: { weaponOf?: (u: Unit) => WeaponKey; nombre?: boolean } = {}) {
  const wOf = opts.weaponOf || ((u: Unit) => u.weapon);
  const mk = (u: Unit, side: 'att' | 'def'): SimFighter => {
    const w = wOf(u), W = WEAPONS[w];
    const s = stats({ ...u, weapon: w }, terrain);
    if (side === 'def') { if (guarded(u)) s.def += 1; if (terrain === 'colline') s.def += 1; }
    if (opts.nombre) s.att += (side === 'att' ? attackers : defenders).length - 1;
    return { u, side, s, hp: Math.max(1, s.hp - (u.perdu || 0)), bow: !!W.bow, cleave: !!W.cleave, pierce: !!W.pierce, kills: 0 };
  };
  const F = attackers.map(u => mk(u, 'att')).concat(defenders.map(u => mk(u, 'def')));
  const log: string[] = [];
  const nm = (f: SimFighter) => unitLabel(f.u);
  const dmgOf = (a: SimFighter, t: SimFighter, melee: boolean) => Math.max(1, ((a.bow && melee) ? 1 : a.s.dmg) + a.s.att - (a.pierce ? 0 : t.s.def));
  const alive = (side: 'att' | 'def') => F.filter(f => f.side === side && f.hp > 0);
  const strike = (a: SimFighter, melee: boolean) => {
    const foes = alive(a.side === 'att' ? 'def' : 'att');
    if (!foes.length) return;
    const kill = (t: SimFighter) => (dmgOf(a, t, melee) >= t.hp ? 1 : 0);
    foes.sort((x, y) => (kill(y) - kill(x)) || (dmgOf(a, y, melee) - dmgOf(a, x, melee)) || (x.hp - y.hp));
    const targets = [foes[0]];
    if (a.cleave && melee && foes[1]) targets.push(foes[1]);
    const parts = targets.map(t => {
      const d = dmgOf(a, t, melee); t.hp -= d;
      if (t.hp <= 0) a.kills++;
      return nm(t) + ' : ' + d + ' dégât' + (d > 1 ? 's' : '') + (t.hp <= 0 ? ', il tombe' : ' (reste ' + t.hp + ' PV)');
    });
    const verb = !melee ? ' tire au yumi avant le contact sur ' : targets.length > 1 ? ' balaie d\'un seul coup de nodachi ' : ' frappe ';
    log.push(cap(nm(a)) + verb + parts.join(' et ') + '.');
  };
  // tirs à distance avant le contact
  for (let v = 0; v < TERRAINS[terrain].volleys; v++) F.filter(f => f.bow && f.hp > 0).sort((a, b) => b.s.init - a.s.init).forEach(f => strike(f, false));
  let round = 0;
  while (alive('att').length && alive('def').length && round < 60) {
    round++;
    // à chaque round : Initiative décroissante (type + arme) ; à égalité, le défenseur frappe en premier
    const order = F.filter(f => f.hp > 0).sort((a, b) => (b.s.init - a.s.init) || ((a.side === 'def' ? 0 : 1) - (b.side === 'def' ? 0 : 1)));
    order.forEach(f => { if (f.hp > 0) strike(f, true); });
  }
  const attWin = alive('att').length > 0 && !alive('def').length;
  return { attWin, fighters: F, log, dead: F.filter(f => f.hp <= 0).map(f => f.u), survivors: F.filter(f => f.hp > 0).map(f => f.u) };
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Combats à livrer en fin de tour. */
export function combatsPending(g: Game): Combat[] {
  return gather(g.units, g.turn, g.terrain, g.rules);
}
/** Combats de fin de tour pour le camp « me » : pions sur la case attaquée, plus les renforts collés à la case si la règle est active. */
export function gather(units: Unit[], me: Player, terrain: Record<string, TerrainKey>, rules?: Variants): Combat[] {
  const cells = new Map<string, Hex>();
  units.forEach(u => { if (u.attacking) cells.set(key(u.q, u.r), { q: u.q, r: u.r }); });
  const used = new Set<number>();
  const list = [...cells.values()].map(c => {
    const here = units.filter(u => u.q === c.q && u.r === c.r);
    here.forEach(u => used.add(u.id));
    return { q: c.q, r: c.r, terrain: terrain[key(c.q, c.r)], att: here.filter(u => u.owner === me), def: here.filter(u => u.owner !== me), nombre: !!rules?.nombre } as Combat;
  });
  if (rules?.renfort) list.forEach(c => {
    // renforts : pions voisins pas encore engagés ailleurs, les plus forts d'abord, 3 par camp au plus
    const near = units.filter(u => !used.has(u.id) && dist(u, c) === 1).sort((a, b) => (VAL[b.type] - VAL[a.type]) || (a.id - b.id));
    near.forEach(u => {
      const side = u.owner === me ? c.att : c.def;
      if (side.length >= MAX_ATT) return;
      side.push(u); used.add(u.id);
    });
  });
  return list;
}
/** Cases voisines vides où un homme replié peut reculer. */
const reculs = (g: Game, c: Hex) => neighbors(c.q, c.r).filter(h => inBoard(h.q, h.r) && !g.units.some(u => u.q === h.q && u.r === h.r));
/** Pions qui ont le droit de se replier de ce combat (Hervé, 25/12/2026) : un seul homme par camp et par bataille, et il lui faut une case où reculer s'il se bat sur la case attaquée. */
export function replisOuverts(g: Game, c: Combat): number[] {
  const place = reculs(g, c).length > 0;
  return c.att.concat(c.def).filter(u => !g.replis?.includes(u.owner) && (place || u.q !== c.q || u.r !== c.r)).map(u => u.id);
}
/** Son camp a perdu la case : l'homme replié revient sur la case d'où il attaquait, sinon sur la case vide la plus loin des ennemis. */
function reculer(g: Game, c: Combat, u: Unit) {
  const libres = reculs(g, c), foes = g.units.filter(o => o.owner !== u.owner), loin = (h: Hex) => Math.min(99, ...foes.map(o => dist(o, h)));
  const venu = [...(u.trail || [])].reverse().map(k => libres.find(h => key(h.q, h.r) === k)).find(Boolean);
  const ou = venu || libres.sort((a, b) => loin(b) - loin(a))[0]; if (!ou) return;
  u.q = ou.q; u.r = ou.r; if (zoneOf(u.q, u.r) !== u.owner) u.leftZone = true;
}
export function applyCombat(g: Game, c: Combat, res: CombatResult): CombatReport {
  const all = c.att.concat(c.def);
  const snap = (u: Unit): Unit => ({ ...u });
  const dead = new Set(res.deadIds), replies = all.filter(u => res.replies?.includes(u.id) && !dead.has(u.id));
  const report: CombatReport = { q: c.q, r: c.r, terrain: c.terrain, attackers: c.att.map(snap), defenders: c.def.map(snap), attWin: res.attWin, log: res.log || [], dead: [] };
  all.forEach(u => { u.revealed = true; if (!dead.has(u.id) && !replies.includes(u)) u.xp = Math.min(u.xp + 1 + (res.kills[u.id] || 0), u.xpMax ?? Infinity); if (res.kits && u.kit) u.kit = res.kits[u.id] || 0; if (res.perdus) u.perdu = res.perdus[u.id] || 0; if (!u.perdu) delete u.perdu; });
  report.dead = all.filter(u => dead.has(u.id)).map(snap);
  g.units = g.units.filter(u => !dead.has(u.id));
  replies.forEach(u => { g.replis = [...(g.replis || []), u.owner]; if (u.q === c.q && u.r === c.r && c.att.includes(u) !== res.attWin) reculer(g, c, u); });
  g.fallen = (g.fallen || []).concat(report.dead.map(u => ({ owner: u.owner, type: u.type, name: u.name })));
  return report;
}
export function simResult(c: Combat): CombatResult {
  const r = simulate(c.att, c.def, c.terrain, { nombre: c.nombre });
  const kills: Record<number, number> = {}; r.fighters.forEach(f => { kills[f.u.id] = f.kills; });
  return { attWin: r.attWin, deadIds: r.dead.map(u => u.id), kills, log: r.log };
}
export function resolveCombats(g: Game, resolver: Resolver = simResult): CombatReport[] {
  const reports = combatsPending(g).map(c => applyCombat(g, c, resolver(c, g)));
  g.units.forEach(u => { u.attacking = false; u.moved = 0; delete u.trail; });
  return reports;
}
/** Cases du col à occuper : toutes, ou une seule quand il ne reste qu'un guerrier au camp 0 (Hervé, 25/12/2026 : seul, il ne pouvait plus gagner par le col). */
export const aTenir = (o: Objective, units: Unit[]) => Math.min(o.cells.length, units.filter(u => u.owner === 0).length);
/** Le camp 0 tient-il l'objectif : assez de cases occupées, et aucun ennemi sur les autres ? */
export const holds = (o: Objective, units: Unit[]) => {
  const sur = (p: Player) => o.cells.filter(k => units.some(u => u.owner === p && key(u.q, u.r) === k)).length, n = aTenir(o, units);
  return n > 0 && sur(1) === 0 && sur(0) >= n;
};
/** Cases qui restent au taishō escorté jusqu'au bord opposé ; null s'il est tombé (il faut alors battre l'ennemi). */
export function escortLeft(o: Objective, units: Unit[]): number | null {
  const lord = units.find(u => u.owner === 0 && u.cid === o.lord); if (!lord) return null;
  return Math.min(...o.cells.map(k => { const [q, r] = k.split(',').map(Number); return dist(lord, { q, r }); }));
}
/** Messager de l'IA : ce que lui coûte chaque homme du joueur capable de le rejoindre au prochain tour. */
const MESSAGER_PEUR = +((globalThis as any).process?.env?.PEUR ?? 8);
/** Riz : combien de réserves il faut sauver. */
export const RIZ_A_SAUVER = 2;
/** Fin d'un tour : avance l'objectif. Tenir se compte après le tour de l'adversaire (il a pu répondre) ; l'escorte gagne dès que le taishō arrive. */
function checkObjective(g: Game): boolean {
  const o = g.objective; if (!o || !g.units.some(u => u.owner === 0)) return false;
  if (o.manque) return false;
  const ennemi = (k: string) => g.units.find(u => u.owner === 1 && key(u.q, u.r) === k);
  if (o.kind === 'escorte') { if (escortLeft(o, g.units) === 0) o.met = true; }
  else if (o.kind === 'messager') {
    const m = g.units.find(u => u.id === o.cible);
    if (!m) o.met = true;
    else if (g.turn === 1 && o.cells.includes(key(m.q, m.r))) { o.manque = true; g.units = g.units.filter(u => u !== m); }
  } else if (o.kind === 'riz') {
    if (g.turn !== 1) return false;
    o.brule = o.cells.filter(k => o.brule?.includes(k) || ennemi(k));
    if (o.cells.length - o.brule.length < RIZ_A_SAUVER) o.manque = true; else if (++o.done >= o.need) o.met = true;
  }
  else if (g.turn === 1 && holds(o, g.units)) { o.done++; if (o.done >= o.need) o.met = true; }
  return !!o.met;
}
export function closeTurn(g: Game, nCombats: number) {
  g.units.forEach(u => { u.attacking = false; u.moved = 0; delete u.trail; });
  g.calm = nCombats ? 0 : g.calm + 1;
  const won = checkObjective(g);
  // les hommes cachés sortent au début de leur tour, ou dès que les autres sont tombés
  if (g.caches && ((g.turn === 0 && g.turnCount + 1 >= g.caches.tour) || !g.units.some(u => u.owner === 1))) sortir(g, [...g.caches.units]);
  const alive = [0, 1].map(p => g.units.some(u => u.owner === p));
  if (alive[0] && !alive[1] && g.objective?.kind === 'riz' && !g.objective.manque) g.objective.met = true; // l'ennemi battu, le riz est sauvé
  if (!alive[0] || !alive[1]) { g.winner = alive[0] ? 0 : 1; g.phase = 'over'; }
  else if (won) { g.winner = 0; g.phase = 'over'; }
  else if (g.calm >= DRAW_TURNS) { g.draw = true; g.winner = -1; g.phase = 'over'; }
  else { g.turn = (1 - g.turn) as Player; g.movesLeft = MOVES; g.turnCount++; }
}
export function endTurn(g: Game, resolver?: Resolver): CombatReport[] {
  if (!canEndTurn(g)) throw new Error('Il reste des mouvements à jouer');
  const reports = resolveCombats(g, resolver);
  closeTurn(g, reports.length);
  return reports;
}
export const clone = <T>(g: T): T => JSON.parse(JSON.stringify(g));

// ---------- IA du plateau ----------
/** Niveaux de l'IA (demande d'Hervé le 15/12/2026). Facile : voit les prises évidentes mais place mal ses pions et sous-estime les menaces ;
 *  normal : l'IA d'origine ; difficile : prévoit aussi la meilleure réponse de l'adversaire avant de choisir. Elle ne triche jamais sur les armes cachées. */
export type AiLevel = 'facile' | 'normal' | 'difficile';
export const AI_LEVELS: AiLevel[] = ['facile', 'normal', 'difficile'];
const VAL = VALEUR;
const AIW: Record<AiLevel, { threat: number; noise: number; approach: number }> = {
  facile: { threat: 0.25, noise: 7, approach: 0.15 },
  normal: { threat: 1, noise: 0.3, approach: 1 },
  difficile: { threat: 1, noise: 0.3, approach: 1 },
};
/** Clan qui attend : nombre de tours (des deux camps) avant qu'il finisse par sortir, pour ne pas bloquer la partie. */
export const GARDE_TOURS = 16;
/** Ce que vaut une arme découverte par son monomi. */
const REPERE_IA = 1.5;
/** Nombre de meilleurs plans examinés en regardant la réponse de l'adversaire (niveau difficile). */
const HARD_TOP = 6;
export function aiPlan(g: Game, level: AiLevel = 'normal'): PlanStep[] {
  const me = g.turn, rand = rng((g.seed + g.turnCount * 101) >>> 0), W = AIW[level] || AIW.normal;
  const style = me === 1 ? g.style : undefined; // seul l'ennemi de la campagne a un caractère
  const threat = W.threat * (style === 'charge' ? 0.6 : 1), approach = W.approach * (style === 'charge' ? 1.6 : 1);
  // ce qu'elle sait vraiment : un essai de déplacement de son monomi ne lui apprend rien
  const connu = new Set(g.units.filter(u => u.owner === me || u.revealed).map(u => u.id));
  const guess = (u: Unit): WeaponKey => (connu.has(u.id) ? u.weapon : u.type === 'roi' ? armeDuClan(u) : 'katana'); // l'IA ne triche pas sur les armes cachées ; l'arme d'un clan est connue de tous
  /** Combats de fin de tour simulés pour le camp « who » : points gagnés ou perdus et pions restants. */
  function fights(units: Unit[], who: Player, s: Game) {
    let score = 0;
    gather(units, who, s.terrain, s.rules).forEach(c => {
      const res = simulate(c.att, c.def, c.terrain, { weaponOf: guess, nombre: c.nombre });
      res.dead.forEach(d => { score += (d.owner === me ? -12 : style === 'chasse' && d.type === 'roi' ? 14 : 10) * VAL[d.type]; });
      const ids = new Set(res.dead.map(d => d.id));
      units = units.filter(u => !ids.has(u.id));
    });
    return { score, units };
  }
  /** Position après les combats : menaces au prochain tour, approche de l'ennemi le plus faible (roi prudent). */
  function position(units: Unit[], s: Game) {
    let score = 0;
    const mine = units.filter(u => u.owner === me), foes = units.filter(u => u.owner !== me);
    if (!foes.length) return 1000;
    if (!mine.length) return -1000;
    mine.forEach(u => {
      const near = foes.map(f => ({ f, d: dist(f, u) })).filter(x => x.d <= MOVES).sort((a, b) => a.d - b.d);
      if (!near.length) return;
      const grp: Unit[] = []; let tot = 0;
      near.forEach(x => { if (grp.length < MAX_ATT && tot + x.d <= MOVES) { grp.push(x.f); tot += x.d; } });
      const defs = units.filter(o => o.q === u.q && o.r === u.r && o.owner === me);
      if (s.rules?.renfort) units.forEach(o => { if (o.owner === me && dist(o, u) === 1 && defs.length < MAX_ATT && !defs.includes(o)) defs.push(o); });
      const res = simulate(grp, defs, s.terrain[key(u.q, u.r)], { weaponOf: guess, nombre: s.rules?.nombre });
      if (res.attWin) score -= 5 * VAL[u.type] * threat;
      else res.dead.filter(d => d.owner !== me).forEach(d => { score += 1.5 * VAL[d.type] * threat; });
    });
    // proie : le pion le plus faible, ou le plus haut placé pour un clan qui vise le taishō
    const target = foes.slice().sort((a, b) => (VAL[a.type] - VAL[b.type]) * (style === 'chasse' ? -1 : 1))[0];
    if (style === 'garde' && !s.objective && g.turnCount < GARDE_TOURS) { // il garde sa zone et son bonus de défense
      mine.forEach(u => { if (zoneOf(u.q, u.r) !== me) score -= 5; }); // il ne sort que pour un combat qui rapporte davantage
      return score;
    }
    mine.forEach(u => { if (u.type === 'monomi') score += REPERE_IA * W.threat * foes.filter(f => !connu.has(f.id) && dist(f, u) === 1).length; });
    const goal = s.objective ? aimObjective(s.objective, units, mine, foes) : null;
    mine.forEach(u => { score -= (u.type === 'roi' && foes.length > 1 ? 0.15 : 0.45) * dist(u, target) * approach * (goal ? goal.hunt : 1); });
    return score + (goal ? goal.score * (level === 'facile' ? 0.5 : 1) : 0);
  }
  /** Bataille à objectif : ce que vaut la position pour l'objectif, vu de « me », et l'envie qu'il reste d'aller chercher l'ennemi le plus faible. */
  function aimObjective(o: Objective, units: Unit[], mine: Unit[], foes: Unit[]): { score: number; hunt: number } {
    const hero = me === 0, sign = hero ? 1 : -1, left = o.need - o.done;
    if (o.kind === 'escorte') {
      const d = escortLeft(o, units); if (d === null) return { score: hero ? -15 : 25, hunt: 1 };
      if (d === 0) return { score: sign * 900, hunt: 1 };
      if (hero) return { score: -2.5 * d, hunt: 0.3 };
      // l'ennemi se met entre le taishō et le bord, au plus près de lui
      const lord = foes.find(u => u.cid === o.lord)!;
      return { score: 1.5 * d - (d <= MOVES ? 6 : 0) - mine.reduce((a, u) => a + 0.8 * dist(u, lord), 0), hunt: 0.2 };
    }
    if (o.manque) return { score: 0, hunt: 1 };
    if (o.kind === 'messager') {
      const m = units.find(u => u.id === o.cible); if (!m) return { score: sign * 200, hunt: 1 };
      const d = Math.min(...o.cells.map(k => { const [q, r] = k.split(',').map(Number); return dist(m, { q, r }); }));
      // il ne se jette pas dans les lances : il attend que les siens ouvrent un passage, et file dès qu'une seule marche suffit
      if (!hero) return { score: d === 0 ? 60 : -2.5 * d - MESSAGER_PEUR * Math.min(2, foes.filter(f => dist(f, m) <= MOVES).length), hunt: 0.5 };
      return { score: 1.5 * d - mine.reduce((a, u) => a + 0.6 * dist(u, m), 0), hunt: 0.2 };
    }
    if (o.kind === 'riz') {
      let v = 0;
      o.cells.filter(k => !o.brule?.includes(k)).forEach(k => {
        const [q, r] = k.split(',').map(Number), near = (l: Unit[]) => (l.length ? Math.min(...l.map(u => dist(u, { q, r }))) : 8), e = near(units.filter(u => u.owner === 1)), a = near(units.filter(u => u.owner === 0));
        v += (e === 0 ? -14 - 20 * (o.brule?.length || 0) : 1.2 * e) + (a === 0 ? 5 : -a);
      });
      return { score: sign * v, hunt: 0.5 };
    }
    // col : les cases à tenir
    let v = 0;
    o.cells.forEach(k => {
      const [q, r] = k.split(',').map(Number), c = { q, r }, here = units.filter(u => u.q === q && u.r === r);
      if (here.length) v += here[0].owner === 0 ? 5 : -5;
      const near = (list: Unit[]) => (list.length ? Math.min(...list.map(u => dist(u, c))) : 8);
      v += sign * -1.2 * near(mine);
    });
    if (holds(o, units)) v += left <= 1 ? 60 : 6;
    return { score: sign * v, hunt: 0.5 };
  }
  function evaluate(s: Game) {
    const f = fights(s.units.map(u => ({ ...u })), me, s);
    return f.score + position(f.units, s) + rand() * W.noise;
  }
  const libres = pasLibres(g); // l'IA aussi peut s'arrêter avant d'avoir tout dépensé, ou ne pas bouger
  const leaves: { plan: PlanStep[]; score: number; used: number; s: Game }[] = [];
  const seen = new Set<string>();
  function search(s: Game, plan: PlanStep[]) {
    const h = s.units.filter(u => u.owner === me).map(u => u.id + ':' + u.q + ',' + u.r).join('|') + '/' + s.movesLeft;
    if (seen.has(h)) return; seen.add(h);
    const opts: PlanStep[] = [];
    s.units.filter(u => u.owner === me && !u.attacking).forEach(u => {
      reachable(s, u).forEach(d => { if (d.attack || dist(d, u) === 1 || d.cost === s.movesLeft) opts.push({ id: u.id, q: d.q, r: d.r, cost: d.cost }); });
    });
    if (libres || !opts.length || s.movesLeft === 0) leaves.push({ plan, score: evaluate(s), used: MOVES - s.movesLeft, s });
    if (s.movesLeft === 0) return;
    opts.forEach(o => { const n = clone(s); move(n, o.id, o.q, o.r); search(n, plan.concat([o])); });
  }
  const vu = clone(g); delete vu.caches; // personne ne devine où sont les hommes cachés
  search(vu, []);
  if (!leaves.length) return [];
  const maxUsed = Math.max(...leaves.map(l => l.used));
  const full = leaves.filter(l => libres || l.used === maxUsed).sort((a, b) => b.score - a.score);
  if (level !== 'difficile' || full.length < 2) return full[0].plan;
  // difficile : pour les meilleurs plans, on joue la réponse de l'adversaire (IA normale, armes cachées devinées) et on garde le plan qui tient le mieux
  let best = full[0], bestScore = -Infinity;
  full.slice(0, HARD_TOP).forEach(l => {
    const n = clone(l.s);
    const mine = fights(n.units.map(u => ({ ...u })), me, n);
    n.units = n.units.filter(u => mine.units.some(o => o.id === u.id));
    if (!n.units.some(u => u.owner !== me)) { if (1000 + mine.score > bestScore) { bestScore = 1000 + mine.score; best = l; } return; }
    n.units.forEach(u => { u.attacking = false; u.moved = 0; delete u.trail; if (u.owner !== me) u.weapon = guess(u); }); // pas de triche : arme supposée
    n.turn = (1 - me) as Player; n.movesLeft = MOVES; n.turnCount++;
    aiPlan(n, 'normal').forEach(p => move(n, p.id, p.q, p.r));
    const reply = fights(n.units.map(u => ({ ...u })), n.turn, n);
    const sc = mine.score + reply.score + position(reply.units, n);
    if (sc > bestScore) { bestScore = sc; best = l; }
  });
  return best.plan;
}
