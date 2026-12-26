/* Kenbu – arène de combat tactique 6×8, cases hexagonales (sans affichage). 6 cases de large, 8 de long : les clans se font face sur la longueur (choix d'Hervé, 14/12/2026). */
import { rng, level, stats, guarded, malus, maitre, replisOuverts, VALEUR, WEAPONS, TERRAINS, unitLabel } from './board';
import type { AiLevel, Combat, CombatResult, Game, KanaboMode, Player, Resolver, Stats, Style, TerrainKey, Unit, UnitType, WeaponKey } from './board';

/** Largeur (W, colonnes x) et longueur (H, rangées y) de l'arène ; les clans partent des rangées y = 0 et y = H - 1. */
export const W = 6, H = 8;
export interface Pos { x: number; y: number }
/* Cases hexagonales, comme sur le plateau (choix d'Hervé, 22/12/2026) : 6 voisines pour marcher, frapper, repousser et tirer.
   Une case se repère toujours par x (rangée en largeur) et y (en longueur) ; les rangées x impaires sont décalées d'une demi-case. */
/** Coordonnées hexagonales (q, r) d'une case, et retour. */
const ax = (p: Pos) => ({ q: p.y - (p.x - (p.x & 1)) / 2, r: p.x });
const unax = (q: number, r: number): Pos => ({ x: r, y: q + (r - (r & 1)) / 2 });
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
/** Les 6 cases voisines (certaines peuvent sortir de l'arène). */
export const neighbors = (p: Pos): Pos[] => { const a = ax(p); return DIRS.map(([dq, dr]) => unax(a.q + dq, a.r + dr)); };
/** Case juste derrière `t`, vue de `f` (recul du kanabō). */
export const behind = (f: Pos, t: Pos): Pos => { const a = ax(f), b = ax(t); return unax(2 * b.q - a.q, 2 * b.r - a.r); };
const MAX_ROUNDS = 25;
export const MOVE: Record<UnitType, number> = { roi: 2, cavalier: 3, soldat: 2, monomi: 3, hatamoto: 2 };
/** Mouvement d'arène donné par l'arme ; katana +1 (Hervé, 21/12/2026 : katana trop faible, rattrape mieux les archers). */
export const WMOVE: Record<WeaponKey, number> = { wakizashi: 1, katana: 1, nodachi: -1, kanabo: 0, yumi: 0 };
/** Mouvement donné par l'arme à cette troupe : le nodachi ne ralentit pas le kiba-musha (arme familière). */
export const mvtArme = (type: UnitType, weapon: WeaponKey) => malus(type, weapon, WMOVE[weapon]);
export const OBST: Record<TerrainKey, [number, number]> = { plaine: [0, 1], bambou: [5, 7], colline: [2, 3], riziere: [1, 2] };
const VAL = VALEUR;
const SLOTS = [[2], [1, 4], [0, 2, 4], [0, 2, 3, 5]];

export interface Fighter extends Pos {
  id: number; owner: Player; type: UnitType; weapon: WeaponKey; side: 'att' | 'def'; s: Stats; name?: string; portrait?: number;
  hp: number; max: number; move: number; bow: boolean; /** portée de l'arc en moins (œil blessé, campagne) */ rangeMod?: number; /** kits de soin (campagne) */ kit?: number; cleave: boolean; pierce: boolean; push: boolean; kills: number;
  /** Bonus/malus du terrain et de la zone de départ, déjà comptés dans s et move (pour les flèches de la fiche). */
  mods?: Mods;
  /** Niveau d'expérience (1 à 4), pour les étoiles au-dessus du pion ; déjà compté dans s. */
  level?: number;
  /** Élan : directions des deux dernières cases, si elles étaient en ligne droite (charge du kiba-musha), pour ce tour seulement. */
  elan?: number[][];
  /** En garde : jusqu'à son prochain tour, ou jusqu'au premier coup reçu au contact. */
  garde?: boolean;
  /** Round où il s'est mis en garde pour la dernière fois (jamais deux tours de suite). */
  gardeA?: number;
  /** Rangée d'où part son camp : c'est par là qu'il peut se replier. */
  bord: number;
  /** A déjà frappé ou été touché pendant ce combat (condition du repli). */
  engage?: boolean;
  /** Daimyō : a déjà donné son ordre pendant ce combat. */
  aOrdonne?: boolean;
  /** Hatamoto : l'allié dont il recevra le prochain coup à sa place, jusqu'à son prochain tour. */
  protege?: number;
  /** Sorti de l'arène par le bord de son camp, vivant. */
  replie?: boolean;
}
export type ModKey = 'att' | 'def' | 'dmg' | 'move' | 'init';
export type Mods = Partial<Record<ModKey, { v: number; why: string }>>;
export interface ArenaState {
  terrain: TerrainKey; obs: Set<string>; fighters: Fighter[]; round: number; order: number[]; idx: number;
  active: number | null; moved: boolean; log: string[]; winner: 'att' | 'def' | null; kanabo: KanaboMode;
  /** Niveau de l'IA par camp (absent = normal). */
  ai?: Partial<Record<Player, AiLevel>>;
  /** Campagne : manière de se battre du clan ennemi (camp 1). */
  style?: Style;
  /** Le pion actif a déjà utilisé un kit pendant ce tour. */
  soigne?: boolean;
  /** Avant le déplacement du pion actif, pour l'annuler : sa case et ses PV, avant les coups reçus en quittant un ennemi. */
  depart?: Pos & { hp: number; coups: number; /** pas encore engagés avant ces coups */ engages: number[] };
  /** Qui a été frappé en quittant ses ennemis au dernier déplacement, et par qui (pour l'image) ; effacé par l'action suivante. */
  passage?: { id: number; par: number[] };
  /** Dernière riposte d'un guerrier en garde (pour l'image) : `par` a rendu `dmg` à `sur` ; effacée par l'action suivante. */
  riposte?: { par: number; sur: number; dmg: number };
  /** Dernier coup reçu à la place d'un autre (pour l'image) : `par` a pris le coup destiné à `de` ; effacé par l'action suivante. */
  bouclier?: { par: number; de: number };
  /** Pendant le tour donné par un ordre : le daimyō et l'allié qui joue tout de suite. */
  ordre?: { par: number; a: number };
  /** Pions qui ont le droit de se replier pendant ce combat (un seul homme par camp et par bataille). */
  repli?: number[];
}
/** dmg = total exact des PV que la cible perdra (choc du kanabō compris) ; bump = dont 1 PV de choc ;
 *  also = second ennemi touché par le nodachi (avec ses dégâts). bump et also n'existent que s'ils s'appliquent ;
 *  why = ce qui change ce coup (charge, deux contre un, côte à côte, garde), déjà compté dans dmg ;
 *  riposte = PV que l'attaquant perdra en retour, si la cible est en garde et survit ;
 *  pour = le hatamoto qui recevra ce coup à la place de la cible : dmg et kill parlent alors de lui. */
export interface Target { id: number; pour?: number; dmg: number; kill: boolean; melee: boolean; bump?: number; also?: { id: number; dmg: number; kill: boolean }; why?: Why[]; riposte?: number }
export type Why = 'charge' | 'deux' | 'cote' | 'garde';
export type Action = { type: 'move'; x: number; y: number } | { type: 'attack'; id: number } | { type: 'soin'; id: number } | { type: 'garde' } | { type: 'ordre'; id: number } | { type: 'protege'; id: number } | { type: 'repli' } | { type: 'pass' };

/** Nombre de cases entre deux cases. */
export const dist = (a: Pos, b: Pos) => { const p = ax(a), q = ax(b), dq = p.q - q.q, dr = p.r - q.r; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
const ck = (x: number, y: number) => x + ',' + y;

function connected(obs: Set<string>) {
  const seen = new Set<string>(), q: [number, number][] = [];
  for (let x = 0; x < W; x++) if (!obs.has(ck(x, 0))) { seen.add(ck(x, 0)); q.push([x, 0]); }
  while (q.length) {
    const [x, y] = q.shift()!;
    if (y === H - 1) return true;
    neighbors({ x, y }).forEach(({ x: nx, y: ny }) => { const k = ck(nx, ny); if (inside(nx, ny) && !obs.has(k) && !seen.has(k)) { seen.add(k); q.push([nx, ny]); } });
  }
  return false;
}

export function create(c: Combat, opts: { seed?: number; kanabo?: KanaboMode; ai?: Partial<Record<Player, AiLevel>>; style?: Style; repli?: number[] } = {}): ArenaState {
  const rand = rng(((opts.seed || 1) * 977 + (c.q + 10) * 31 + (c.r + 10) * 7) >>> 0);
  const terrain = c.terrain || 'plaine';
  const defGuarded = c.def.some(u => guarded(u));
  // le clan du joueur commence toujours en bas de l'arène (demande d'Hervé), qu'il attaque ou qu'il défende
  const defRow = c.def[0]?.owner === 0 ? H - 1 : 0, guardRow = defRow === 0 ? 1 : H - 2;
  let obs = new Set<string>();
  for (let tries = 0; tries < 50; tries++) {
    obs = new Set();
    const [lo, hi] = OBST[terrain];
    const n = lo + Math.floor(rand() * (hi - lo + 1));
    while (obs.size < n) obs.add(ck(Math.floor(rand() * W), 1 + Math.floor(rand() * (H - 2))));
    if (defGuarded) { let k = 0; while (k < 2) { const cell = ck(Math.floor(rand() * W), guardRow); if (!obs.has(cell)) { obs.add(cell); k++; } } }
    if (connected(obs)) break;
  }
  const mk = (u: Unit, side: 'att' | 'def', i: number, n: number): Fighter => {
    const st = stats(u, terrain), base = stats(u), mods: Mods = {};
    const add = (k: ModKey, v: number, r: string) => { if (!v) return; const m = mods[k]; mods[k] = { v: (m ? m.v : 0) + v, why: m ? m.why + ', ' + r : r }; };
    const T = TERRAINS[terrain].name;
    add('dmg', st.dmg - base.dmg, T); add('init', st.init - base.init, T);
    if (side === 'def') {
      if (guarded(u)) { st.def += 1; add('def', 1, 'zone de départ'); }
      if (terrain === 'colline') { st.def += 1; add('def', 1, T); }
    }
    const leg = (u.wounds || []).filter(w => w === 'jambe').length, eye = (u.wounds || []).filter(w => w === 'oeil').length;
    if (maitre(u)) add('dmg', 1, 'arme du clan');
    const mv = MOVE[u.type] + mvtArme(u.type, u.weapon) - leg - (terrain === 'riziere' ? (u.type === 'cavalier' ? 2 : 1) : 0);
    add('move', Math.max(1, mv + leg) - Math.max(1, MOVE[u.type] + mvtArme(u.type, u.weapon)), T);
    if (leg) add('move', Math.max(1, mv) - Math.max(1, mv + leg), 'blessure');
    const W = WEAPONS[u.weapon], bord = side === 'def' ? defRow : H - 1 - defRow;
    return { mods, level: level(u.xp), id: u.id, owner: u.owner, type: u.type, weapon: u.weapon, name: u.name, portrait: u.portrait, side, s: st, hp: Math.max(1, st.hp - (u.perdu || 0)), max: st.hp, move: Math.max(1, mv),
      bow: !!W.bow, ...(eye && W.bow ? { rangeMod: -eye } : {}), ...(u.kit ? { kit: u.kit } : {}), cleave: !!W.cleave, pierce: !!W.pierce, push: u.weapon === 'kanabo', kills: 0, x: SLOTS[n - 1][i], y: bord, bord };
  };
  const F = c.def.map((u, i) => mk(u, 'def', i, c.def.length)).concat(c.att.map((u, i) => mk(u, 'att', i, c.att.length)));
  const A: ArenaState = { terrain, obs, fighters: F, round: 0, order: [], idx: -1, active: null, moved: false, log: [], winner: null, kanabo: opts.kanabo || 'B', ...(opts.ai ? { ai: opts.ai } : {}), ...(opts.style ? { style: opts.style } : {}), ...(opts.repli?.length ? { repli: opts.repli.slice() } : {}) };
  nextActive(A);
  return A;
}

/** Ordre de jeu pour la frise : pions qui restent à jouer dans ce round (le pion actif d'abord), puis l'ordre prévu du round suivant. */
export function turnOrder(A: ArenaState): { now: number[]; next: number[] } {
  const live = (id: number) => { const f = fighter(A, id); return !!f && debout(f); };
  const now = A.idx >= 0 && A.active !== null && !A.winner ? [...new Set(A.order.slice(A.idx))].filter(live) : []; // après un ordre, l'allié y est deux fois
  const next = alive(A).sort((a, b) => (b.s.init - a.s.init) || ((a.side === 'def' ? 0 : 1) - (b.side === 'def' ? 0 : 1)) || (a.id - b.id)).map(f => f.id);
  return { now, next };
}
/** Encore dans l'arène : ni tombé, ni replié. */
export const debout = (f: Fighter) => f.hp > 0 && !f.replie;
export const alive = (A: ArenaState, side?: 'att' | 'def') => A.fighters.filter(f => debout(f) && (!side || f.side === side));
export const fighter = (A: ArenaState, id: number | null) => A.fighters.find(f => f.id === id);
export const occupant = (A: ArenaState, x: number, y: number) => A.fighters.find(f => debout(f) && f.x === x && f.y === y);
const blocked = (A: ArenaState, x: number, y: number) => !inside(x, y) || A.obs.has(ck(x, y)) || !!occupant(A, x, y);
export const bowRange = (A: ArenaState) => (A.terrain === 'bambou' ? 2 : 4); // 4 aussi sur la colline (Hervé, 24/12/2026, au lieu de 5 : trop fort pour celui qui défend)
/** Portée de l'arc de ce pion : celle du terrain, moins un œil blessé en campagne (au moins 2). */
export const rangeOf = (A: ArenaState, f: Fighter) => Math.max(2, bowRange(A) + (f.rangeMod || 0));

/** Efface ce qui ne sert qu'à montrer la dernière action. */
function oublier(A: ArenaState) { delete A.passage; delete A.riposte; delete A.bouclier; }
function checkEnd(A: ArenaState) {
  if (!alive(A, 'att').length) A.winner = 'def';
  else if (!alive(A, 'def').length) A.winner = 'att';
  return A.winner;
}
function nextActive(A: ArenaState) {
  delete A.depart; delete A.soigne; delete A.ordre; A.fighters.forEach(f => { delete f.elan; });
  if (checkEnd(A)) { A.active = null; return; }
  for (;;) {
    A.idx++;
    if (A.idx >= A.order.length) {
      A.round++;
      if (A.round > MAX_ROUNDS) { // combat qui s'éternise : les attaquants épuisés sont vaincus
        alive(A, 'att').forEach(f => { f.hp = 0; });
        A.log.push('Les attaquants s\'épuisent et sont vaincus.');
        checkEnd(A); A.active = null; return;
      }
      A.order = alive(A).sort((a, b) => (b.s.init - a.s.init) || ((a.side === 'def' ? 0 : 1) - (b.side === 'def' ? 0 : 1)) || (a.id - b.id)).map(f => f.id);
      A.idx = 0;
    }
    const f = fighter(A, A.order[A.idx]);
    if (f && debout(f)) { A.active = f.id; A.moved = false; delete f.garde; delete f.protege; return; }
  }
}

/** Cases atteignables de case en case (on traverse ses alliés, pas les ennemis ni les obstacles). */
export function reach(A: ArenaState, f: Fighter): Map<string, Pos & { d: number }> {
  const out = new Map<string, Pos & { d: number }>(), best = new Map<string, number>([[ck(f.x, f.y), 0]]), q: [number, number, number][] = [[f.x, f.y, 0]];
  while (q.length) {
    const [x, y, d] = q.shift()!;
    if (d === f.move) continue;
    neighbors({ x, y }).forEach(({ x: nx, y: ny }) => {
      const k = ck(nx, ny);
      if (!inside(nx, ny) || A.obs.has(k) || best.has(k)) return;
      const o = occupant(A, nx, ny);
      if (o && o.side !== f.side) return;
      best.set(k, d + 1); q.push([nx, ny, d + 1]);
      if (!o) out.set(k, { x: nx, y: ny, d: d + 1 });
    });
  }
  return out;
}

/** Ligne de tir : aucun obstacle sur les cases traversées par la ligne droite entre les deux cases.
 *  Quand la ligne passe pile entre deux cases, elle suit toujours le même côté : le tir vaut dans les deux sens. */
export function los(A: ArenaState, a: Pos, b: Pos) {
  const p = ax(a), q = ax(b), n = dist(a, b);
  for (let i = 1; i < n; i++) {
    const cq = p.q + (q.q - p.q) * i / n + 1e-6, cr = p.r + (q.r - p.r) * i / n + 2e-6, cs = -cq - cr;
    let rq = Math.round(cq), rr = Math.round(cr); const rs = Math.round(cs), dq = Math.abs(rq - cq), dr = Math.abs(rr - cr), ds = Math.abs(rs - cs);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    const c = unax(rq, rr); if (A.obs.has(ck(c.x, c.y))) return false;
  }
  return true;
}
const dmgOf = (a: Fighter, t: Fighter, melee: boolean) => Math.max(1, ((a.bow && melee) ? 1 : a.s.dmg) + a.s.att - (a.pierce ? 0 : t.s.def));

// ---------- rôles et entraide (Hervé, 24/12/2026) ----------
const libre = (A: ArenaState, f: Fighter, c: Pos) => (c.x === f.x && c.y === f.y) || !blocked(A, c.x, c.y);
/** Élans possibles du kiba-musha : pour chaque case atteignable, les directions dans lesquelles il y arrive par deux cases en ligne droite,
 *  au bout d'un plus court chemin (sans détour, pour que la marche montrée à l'écran soit bien celle de la charge). Aucun avec un arc ni au marais. */
export function elans(A: ArenaState, f: Fighter): Map<string, number[][]> {
  const out = new Map<string, number[][]>(); if (f.type !== 'cavalier' || f.bow || A.terrain === 'riziere') return out;
  const m = reach(A, f);
  m.forEach((c, k) => {
    const a = ax(c), l = DIRS.filter(([dq, dr]) => {
      const p1 = unax(a.q - dq, a.r - dr), p0 = unax(a.q - 2 * dq, a.r - 2 * dr);
      if (!libre(A, f, p1) || !libre(A, f, p0)) return false;
      const d = p0.x === f.x && p0.y === f.y ? 0 : m.get(ck(p0.x, p0.y))?.d; return d !== undefined && d + 2 === c.d;
    });
    if (l.length) out.set(k, l);
  });
  return out;
}
/** Les deux cases d'où part l'élan d'un cavalier déjà arrivé, pour montrer sa course. */
export const course = (f: Fighter): Pos[] => { if (!f.elan?.length) return []; const a = ax(f), [dq, dr] = f.elan[0]; return [unax(a.q - 2 * dq, a.r - 2 * dr), unax(a.q - dq, a.r - dr)]; };
/** La cible est-elle devant le cavalier arrivé en pos avec cet élan : tout droit, ou juste à côté ? */
const devant = (pos: Pos, t: Pos, elan?: number[][]) => !!elan && dist(pos, t) === 1 && elan.some(([dq, dr]) => { const a = ax(pos); return dist(unax(a.q + dq, a.r + dr), t) <= 1; });
/** Un allié de l'attaquant touche-t-il déjà la cible ? */
const aDeux = (A: ArenaState, f: Fighter, t: Fighter) => alive(A, f.side).some(o => o.id !== f.id && dist(o, t) === 1);
/** Ashigaru qui en touche un autre de son camp. */
export const coteACote = (A: ArenaState, t: Fighter, pos: Pos = t) => t.type === 'soldat' && alive(A, t.side).some(o => o.id !== t.id && o.type === 'soldat' && dist(o, pos) === 1);
/** Bonus « côte à côte » en vigueur : perdu dès que deux ennemis touchent l'ashigaru, car il est alors à deux contre un. */
export const coteActif = (A: ArenaState, t: Fighter) => coteACote(A, t) && alive(A).filter(o => o.side !== t.side && dist(o, t) === 1).length < 2;
// ---------- la garde (Hervé, 24 et 25/12/2026) : au lieu de frapper, le guerrier attend le coup ----------
/** Peut-il se mettre en garde ? Jamais deux tours de suite. */
export const peutGarder = (A: ArenaState, f: Fighter) => f.gardeA === undefined || f.gardeA < A.round - 1;
/** Sa garde tient-elle face à ce coup de f ? Ni flèche, ni nodachi, ni deux contre un. */
const gardeTient = (A: ArenaState, f: Fighter, t: Fighter, melee: boolean) => !!t.garde && melee && f.weapon !== 'nodachi' && !aDeux(A, f, t);
/** Ce que rend un guerrier en garde à celui qui vient de le frapper depuis pos. */
const riposteDe = (A: ArenaState, t: Fighter, f: Fighter, pos: Pos) => coup(A, t, { ...f, x: pos.x, y: pos.y }, true, t).dmg;
/** Coup porté depuis pos : +1 à deux contre un (au contact), +1 en charge ; un ashigaru côte à côte a +1 en Défense, sauf à deux contre un ;
 *  contre une garde qui tient, pas de charge et le coup est divisé par deux (au profit de celui qui se garde, 1 au moins). */
function coup(A: ArenaState, f: Fighter, t: Fighter, melee: boolean, pos: Pos, elan?: number[][]): { dmg: number; why: Why[] } {
  let dmg = dmgOf(f, t, melee); const why: Why[] = [], deux = aDeux(A, f, t);
  if (melee && deux) { dmg++; why.push('deux'); }
  else if (!deux && !f.pierce && dmg > 1 && coteACote(A, t)) { dmg--; why.push('cote'); }
  if (gardeTient(A, f, t, melee)) { dmg = Math.max(1, Math.floor(dmg / 2)); why.push('garde'); }
  else if (melee && devant(pos, t, elan)) { dmg++; why.push('charge'); }
  return { dmg, why };
}
/** Cet ennemi au contact frappe-t-il f quand il s'en va ? Oui si son Initiative est égale ou plus forte ; jamais un monomi, qui se dérobe toujours (Hervé, 25/12/2026). */
export const retient = (e: Fighter, f: Fighter) => f.type !== 'monomi' && e.side !== f.side && dist(e, f) === 1 && e.s.init >= f.s.init;
// ---------- le hatamoto protège un voisin (Hervé, 25/12/2026) : il reçoit le prochain coup à sa place ----------
/** Alliés voisins que ce hatamoto peut protéger. */
export const aProteger = (A: ArenaState, f: Fighter) => (f.type === 'hatamoto' ? alive(A, f.side).filter(o => o.id !== f.id && dist(o, f) === 1) : []);
/** Celui qui recevrait maintenant le coup destiné à t : un hatamoto qui le protège et le touche encore. */
export const protecteur = (A: ArenaState, t: Fighter) => alive(A, t.side).find(p => p.protege === t.id && dist(p, t) === 1);
/** Le même coup, reçu par le garde du corps : sa Défense à lui, les bonus de l'attaquant contre celui qu'il visait. */
function coupPour(A: ArenaState, f: Fighter, t: Fighter, garde: Fighter, melee: boolean, pos: Pos, elan?: number[][]): { dmg: number; why: Why[] } {
  let dmg = dmgOf(f, garde, melee); const why: Why[] = [];
  if (melee && aDeux(A, f, t)) { dmg++; why.push('deux'); }
  if (melee && devant(pos, t, elan)) { dmg++; why.push('charge'); }
  return { dmg, why };
}
/** Ennemis qui frappent f au passage s'il va de sa case à pos : ceux qu'il quitte, à l'Initiative égale ou plus forte que la sienne. */
export const auPassage = (A: ArenaState, f: Fighter, pos: Pos) => alive(A).filter(e => dist(e, pos) > 1 && retient(e, f)).map(e => ({ id: e.id, dmg: dmgOf(e, f, true) }));

/** Cibles possibles depuis la position pos (par défaut la position actuelle) ; `el` : élans déjà calculés, pour essayer beaucoup de cases. */
export function targets(A: ArenaState, f: Fighter, pos: Pos = f, el?: Map<string, number[][]>): Target[] {
  const elan = A.moved ? f.elan : pos.x === f.x && pos.y === f.y ? undefined : (el || elans(A, f)).get(ck(pos.x, pos.y));
  const out: Target[] = [];
  alive(A).filter(t => t.side !== f.side).forEach(t => {
    const d = dist(pos, t);
    let melee: boolean;
    if (d === 1) melee = true;
    else if (f.bow && d >= 2 && d <= rangeOf(A, f) && los(A, pos, t)) melee = false;
    else return;
    const garde = protecteur(A, t);
    if (garde) { // son garde du corps prend le coup
      const { dmg, why } = coupPour(A, f, t, garde, melee, pos, elan), tgt: Target = { id: t.id, pour: garde.id, dmg, kill: dmg >= garde.hp, melee, ...(why.length ? { why } : {}) };
      const second = f.cleave && melee ? cleaveSecond(A, f, t, pos, garde) : undefined;
      if (second) { const d2 = coup(A, f, second, true, pos, elan).dmg; tgt.also = { id: second.id, dmg: d2, kill: d2 >= second.hp }; }
      out.push(tgt); return;
    }
    const { dmg: hit, why } = coup(A, f, t, melee, pos, elan);
    const tgt: Target = { id: t.id, dmg: hit, kill: hit >= t.hp, melee, ...(why.length ? { why } : {}) };
    // kanabō (règle B) : si la cible survit et ne peut pas reculer, elle perd 1 PV de plus
    if (f.push && A.kanabo === 'B' && hit < t.hp) {
      const { x: bx, y: by } = behind(pos, t);
      const free = !blocked(A, bx, by) || (bx === f.x && by === f.y && (pos.x !== f.x || pos.y !== f.y));
      if (!free) { tgt.dmg = hit + 1; tgt.kill = tgt.dmg >= t.hp; tgt.bump = 1; }
    }
    if (why.includes('garde') && !tgt.kill) tgt.riposte = riposteDe(A, t, f, pos);
    // nodachi : le coup au corps à corps touche aussi l'ennemi collé le plus blessé
    if (f.cleave && melee) {
      const second = cleaveSecond(A, f, t, pos);
      if (second) { const d2 = coup(A, f, second, true, pos, elan).dmg; tgt.also = { id: second.id, dmg: d2, kill: d2 >= second.hp }; }
    }
    out.push(tgt);
  });
  return out;
}
/** Second ennemi touché par le nodachi : le plus blessé au contact, jamais le garde du corps qui prend déjà le premier coup. */
const cleaveSecond = (A: ArenaState, f: Fighter, t: Fighter, pos: Pos, garde?: Fighter) =>
  alive(A).filter(o => o.side !== f.side && o.id !== t.id && o !== garde && dist(pos, o) === 1).sort((a, b) => a.hp - b.hp)[0];

/** Un coup possible en un seul geste : la case d'où il part (`va` : il faut d'abord y aller), la cible, et les PV perdus en quittant ses ennemis. */
export interface Assaut { x: number; y: number; va: boolean; t: Target; prix: number }
/** Tout ce que le pion peut attaquer en un seul geste, avancer puis frapper (Hervé, 25/12/2026) : par ennemi, les cases d'où il peut le frapper, la meilleure d'abord.
 *  Un ennemi déjà à portée est frappé sur place ; un archer n'a qu'une case, la plus proche d'où il tire ; jamais une case où il tomberait en route. */
export function assauts(A: ArenaState, f: Fighter): Map<number, Assaut[]> {
  const out = new Map<number, Assaut[]>(targets(A, f).map(t => [t.id, [{ x: f.x, y: f.y, va: false, t, prix: 0 }]]));
  if (A.moved) return out;
  const el = elans(A, f), loin = new Map<number, (Assaut & { d: number })[]>();
  reach(A, f).forEach(c => {
    const prix = auPassage(A, f, c).reduce((s, k) => s + k.dmg, 0); if (prix >= f.hp) return;
    targets(A, f, c, el).forEach(t => { if (!out.has(t.id)) loin.set(t.id, [...(loin.get(t.id) || []), { x: c.x, y: c.y, va: true, t, prix, d: c.d }]); });
  });
  const vaut = (a: Assaut) => (a.t.kill ? 100 : 0) + a.t.dmg + (a.t.also?.dmg || 0) - a.prix - (a.t.riposte || 0) - (f.hp <= a.prix + (a.t.riposte || 0) ? 50 : 0);
  loin.forEach((l, id) => { l.sort((a, b) => vaut(b) - vaut(a) || a.d - b.d); const tir = l.find(a => !a.t.melee);
    out.set(id, (tir ? [tir] : l).map(({ d: _, ...a }) => a)); });
  return out;
}

// journal lisible (demande d'Hervé) : « ton cavalier » / « le roi ennemi » plutôt que attaquant / défenseur
// avec les noms (déc. 2026) : « ton cavalier Kenji », « le roi ennemi Ren »
const name = unitLabel;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hpTxt = (t: Fighter) => (t.hp <= 0 ? ', il tombe' : ' (reste ' + t.hp + ' PV)');

/** Un ennemi quitté frappe f au passage ; faux si f en tombe (la main passe alors au suivant). */
function frappeAuPassage(A: ArenaState, f: Fighter, c: { id: number; dmg: number }, par: number[]) {
  const e = fighter(A, c.id)!; f.hp -= c.dmg; f.engage = e.engage = true; if (A.depart) A.depart.coups++; A.passage = { id: f.id, par };
  A.log.push(cap(name(e)) + ' frappe ' + name(f) + ', qui s\'éloigne : ' + c.dmg + ' dégât' + (c.dmg > 1 ? 's' : '') + hpTxt(f) + '.');
  if (f.hp <= 0) { e.kills++; nextActive(A); return false; }
  return true;
}
export function doMove(A: ArenaState, x: number, y: number) {
  const f = fighter(A, A.active);
  if (!f || A.moved) throw new Error('Déplacement impossible');
  if (!reach(A, f).has(ck(x, y))) throw new Error('Case inaccessible');
  const elan = elans(A, f).get(ck(x, y)), coups = auPassage(A, f, { x, y });
  A.depart = { x: f.x, y: f.y, hp: f.hp, coups: 0, engages: [f, ...coups.map(c => fighter(A, c.id)!)].filter(o => !o.engage).map(o => o.id) }; oublier(A); const par: number[] = [];
  // quitter un ennemi aussi vif ou plus vif que soi : il frappe au passage
  for (const c of coups) { par.push(c.id); if (!frappeAuPassage(A, f, c, par)) return; }
  f.x = x; f.y = y; A.moved = true; if (elan) f.elan = elan;
}
export function undoMove(A: ArenaState, x: number, y: number) { const f = fighter(A, A.active)!; f.x = x; f.y = y; if (A.depart) { f.hp = A.depart.hp; A.log.length -= A.depart.coups; if (A.depart.coups) A.depart.engages.forEach(id => { delete fighter(A, id)!.engage; }); } delete A.depart; oublier(A); delete f.elan; A.moved = false; }

export function doAttack(A: ArenaState, id: number) {
  const f = fighter(A, A.active)!, t = fighter(A, id)!;
  const tg = targets(A, f).find(x => x.id === id);
  if (!tg) throw new Error('Cible hors de portée');
  const hits = [t];
  if (f.cleave && tg.melee) {
    const second = cleaveSecond(A, f, t, f);
    if (second) hits.push(second);
  }
  oublier(A);
  if (tg.pour !== undefined) { attaqueParee(A, f, t, tg); return; }
  [f, ...hits].forEach(o => { o.engage = true; });
  const tient = !!tg.why?.includes('garde');
  const degats = new Map(hits.map(h => [h.id, coup(A, f, h, tg.melee, f, f.elan).dmg])); // comptés avant de frapper : le premier coup ne change pas le second
  const parts = hits.map(h => { const d = degats.get(h.id)!; h.hp -= d; if (h.hp <= 0) f.kills++; return name(h) + ' : ' + d + ' dégât' + (d > 1 ? 's' : '') + hpTxt(h); });
  if (tg.melee) hits.forEach(h => { delete h.garde; }); // la garde ne vaut que pour le premier coup
  const verb = tg.why?.includes('charge') ? (hits.length > 1 ? ' charge et balaie ' : ' charge ') : !tg.melee ? ' tire à l\'arc sur ' : hits.length > 1 ? ' balaie d\'un coup de nodachi ' : ' frappe ';
  A.log.push(cap(name(f)) + verb + parts.join(' et ') + '.');
  if (f.push && t.hp > 0) push(A, f, t, tient);
  if (tient && t.hp > 0) { // il a tenu : il rend le coup
    const d = riposteDe(A, t, f, f); f.hp -= d; if (f.hp <= 0) t.kills++; A.riposte = { par: t.id, sur: f.id, dmg: d };
    A.log.push(cap(name(t)) + ' était en garde et riposte : ' + d + ' dégât' + (d > 1 ? 's' : '') + ' pour ' + name(f) + hpTxt(f) + '.');
  }
  nextActive(A);
}
/** Le coup destiné à t tombe sur son garde du corps : lui seul perd des PV et n'est jamais repoussé ; le second coup du nodachi, lui, porte comme d'habitude. */
function attaqueParee(A: ArenaState, f: Fighter, t: Fighter, tg: Target) {
  const g = fighter(A, tg.pour!)!, s = tg.also && fighter(A, tg.also.id)!; [f, g, ...(s ? [s] : [])].forEach(o => { o.engage = true; });
  const txt = (d: number) => d + ' dégât' + (d > 1 ? 's' : '');
  g.hp -= tg.dmg; if (g.hp <= 0) f.kills++; delete g.protege; A.bouclier = { par: g.id, de: t.id };
  A.log.push(cap(name(f)) + (tg.why?.includes('charge') ? ' charge ' : tg.melee ? ' frappe ' : ' tire à l\'arc sur ') + name(t) + ', mais ' + name(g) + ' prend le coup : ' + txt(tg.dmg) + hpTxt(g) + '.');
  if (s) { s.hp -= tg.also!.dmg; if (s.hp <= 0) f.kills++; delete s.garde; A.log.push('Le nodachi touche aussi ' + name(s) + ' : ' + txt(tg.also!.dmg) + hpTxt(s) + '.'); }
  nextActive(A);
}
/** Protège un allié voisin à la place d'attaquer : fin de son tour. */
export function doProteger(A: ArenaState, id: number) {
  const f = fighter(A, A.active)!, t = aProteger(A, f).find(o => o.id === id); if (!t) throw new Error('Personne à protéger ici');
  oublier(A); f.protege = id;
  A.log.push(cap(name(f)) + ' protège ' + name(t) + '.'); nextActive(A);
}
/** Recul dû au kanabō ; un guerrier dont la garde a tenu recule, puis revient au contact pour riposter : il garde sa case. */
function push(A: ArenaState, f: Fighter, t: Fighter, revient = false) {
  const recul = A.kanabo === 'A' ? 2 : 1;
  let moved = 0, de: Pos = f; // case d'où vient la poussée : le pion recule tout droit
  for (let i = 0; i < recul; i++) {
    const b = behind(de, t); if (blocked(A, b.x, b.y)) break;
    moved++; if (revient) break; de = { x: t.x, y: t.y }; t.x = b.x; t.y = b.y;
  }
  if (revient && moved) { A.log.push(cap(name(t)) + ' recule, puis revient au contact.'); return; }
  if (moved) A.log.push(cap(name(t)) + ' est repoussé de ' + moved + ' case' + (moved > 1 ? 's' : '') + '.');
  if (moved < recul && A.kanabo === 'B') {
    t.hp -= 1; if (t.hp <= 0) f.kills++;
    A.log.push(cap(name(t)) + ' heurte un obstacle : 1 dégât' + hpTxt(t) + '.');
  } else if (moved < recul) A.log.push(cap(name(t)) + ' est bloqué et ne recule pas plus.');
}
/** Se met en garde à la place d'attaquer : fin de son tour. */
export function doGarde(A: ArenaState) {
  const f = fighter(A, A.active)!; if (!peutGarder(A, f)) throw new Error('Pas deux tours de suite');
  oublier(A); f.garde = true; f.gardeA = A.round;
  A.log.push(cap(name(f)) + ' se met en garde.'); nextActive(A);
}
// ---------- l'ordre du daimyō et le repli (Hervé, 25/12/2026) ----------
/** Alliés à qui ce daimyō peut donner un ordre : une fois par combat, où qu'ils soient. */
export const aOrdonner = (A: ArenaState, f: Fighter) => (f.type === 'roi' && !f.aOrdonne ? alive(A, f.side).filter(o => o.id !== f.id) : []);
/** Donne un ordre à la place d'attaquer : l'allié joue tout de suite un tour entier, en plus du sien. */
export function doOrdre(A: ArenaState, id: number) {
  const f = fighter(A, A.active)!, t = aOrdonner(A, f).find(o => o.id === id);
  if (!t) throw new Error('Personne à qui donner cet ordre');
  oublier(A); f.aOrdonne = true; A.order.splice(A.idx + 1, 0, id);
  A.log.push(cap(name(f)) + ' donne un ordre : ' + name(t) + ' joue tout de suite.');
  nextActive(A); A.ordre = { par: f.id, a: id };
}
/** Par où sortir : la case du bord (`va` : il faut d'abord y aller), et les PV perdus en quittant ses ennemis. */
export interface Sortie extends Pos { va: boolean; prix: number }
/** Le repli de ce pion, ou null s'il n'y a pas droit (pas encore combattu, un homme déjà replié, aucune case libre où reculer sur le plateau).
 *  `sortie` : le chemin qui coûte le moins de PV, absent si le bord de son camp est trop loin pour ce tour ; `mortel` : il tomberait en route. */
export function repliDe(A: ArenaState, f: Fighter): { sortie?: Sortie; mortel?: boolean } | null {
  if (!f.engage || !A.repli?.includes(f.id)) return null;
  const cout = (c: Pos) => auPassage(A, f, c).reduce((s, k) => s + k.dmg, 0) // d'abord ceux qu'il quitte en marchant, puis ceux qui touchent la case du bord
    + alive(A).filter(e => retient(e, { ...f, x: c.x, y: c.y })).reduce((s, e) => s + dmgOf(e, f, true), 0);
  const ici: (Sortie & { d: number })[] = f.y === f.bord ? [{ x: f.x, y: f.y, va: false, prix: cout(f), d: 0 }] : [];
  const l = ici.concat(A.moved ? [] : [...reach(A, f).values()].filter(c => c.y === f.bord).map(c => ({ x: c.x, y: c.y, va: true, prix: cout(c), d: c.d }))).sort((a, b) => a.prix - b.prix || a.d - b.d);
  if (!l.length) return {};
  const { d: _, ...sortie } = l[0]; return { sortie, ...(sortie.prix >= f.hp ? { mortel: true } : {}) };
}
/** Sort par le bord de son camp, depuis sa case : il reste en vie et ne revient plus dans ce combat. Un seul par camp. */
export function doRepli(A: ArenaState) {
  const f = fighter(A, A.active)!; if (f.y !== f.bord || !repliDe(A, f)) throw new Error('Pas de repli ici');
  oublier(A); delete A.depart; const par: number[] = [];
  for (const e of alive(A).filter(o => retient(o, f))) { par.push(e.id); if (!frappeAuPassage(A, f, { id: e.id, dmg: dmgOf(e, f, true) }, par)) return; }
  f.replie = true; delete f.garde; A.repli = A.repli!.filter(id => fighter(A, id)?.side !== f.side);
  A.log.push(cap(name(f)) + ' se replie et quitte le combat, vivant.'); nextActive(A);
}
export function pass(A: ArenaState) { oublier(A); nextActive(A); }

// ---------- kit de soin (arène seulement : choix d'Hervé le 21/12/2026 ; en bataille rapide aussi depuis le 25/12/2026) ----------
export const KIT_HEAL = 3;
/** Alliés que le pion actif peut soigner : lui-même ou un allié collé, blessé, s'il porte un kit. */
export function healTargets(A: ArenaState, f: Fighter): Fighter[] {
  if (!f.kit || (A.soigne && f.id === A.active)) return [];
  return alive(A, f.side).filter(o => dist(o, f) <= 1 && o.hp < o.max);
}
/** Utilise un kit : +3 PV (sans dépasser le maximum). Le pion garde son tour, il peut encore se déplacer et frapper ; un seul kit par tour
 *  (remarque d'Hervé, 24/12/2026 : se soigner coûtait le tour, et on se faisait tuer juste après). */
export function doHeal(A: ArenaState, id: number) {
  const f = fighter(A, A.active)!, t = healTargets(A, f).find(o => o.id === id);
  if (!t) throw new Error('Personne à soigner ici');
  const gain = Math.min(KIT_HEAL, t.max - t.hp);
  oublier(A); t.hp += gain; f.kit = (f.kit || 1) - 1;
  A.log.push(cap(name(f)) + (t === f ? ' utilise un kit de soin' : ' soigne ' + name(t)) + ' : +' + gain + ' PV (' + t.hp + ' PV).');
  A.soigne = true; delete A.depart; // un déplacement d'avant le soin ne s'annule plus
}

// ---------- IA de l'arène ----------
/** Copie indépendante d'un état d'arène (pour que l'IA difficile essaie ses coups « dans sa tête »). */
export function cloneArena(A: ArenaState): ArenaState {
  return { ...A, ...(A.repli ? { repli: A.repli.slice() } : {}), obs: new Set(A.obs), fighters: A.fighters.map(f => ({ ...f, s: { ...f.s } })), order: A.order.slice(), log: [] };
}
/** Poids de la garde pour l'IA : la part du coup évité et de la riposte espérée qu'elle compte (réglé par mesure, 25/12/2026 : à armées égales, l'IA qui se garde gagne 59 % contre celle qui ne se garde jamais). */
const GARDE_IA = 0.5;
type Choice = { score: number; c: Pos & { d: number }; pick: Target | null; garde?: boolean; ordre?: number; protege?: number; repli?: Sortie };
/** Poids de la protection d'un voisin pour l'IA : la chance que le coup qu'elle craint vienne vraiment sur lui. */
const PROTEGE_IA = 0.6;
/** Poids d'un ordre pour l'IA : la part de ce que l'allié y gagne qu'elle compte. */
const ORDRE_IA = 0.9;
/** Valeur, par rang, d'un homme sauvé par le repli (un ennemi abattu vaut 6 + 4 par rang). */
const REPLI_IA = 3;
/** Coups envisagés par le pion actif : chaque case atteignable, avec la meilleure cible depuis cette case (heuristique de l'IA normale). */
function choices(A: ArenaState, f: Fighter, level: AiLevel, seul = false): Choice[] {
  const foes = alive(A).filter(o => o.side !== f.side);
  const cells: (Pos & { d: number })[] = [{ x: f.x, y: f.y, d: 0 }].concat(A.moved ? [] : [...reach(A, f).values()]);
  const style = f.owner === 1 ? A.style : undefined; // caractère du clan ennemi (campagne)
  const lord = style === 'chasse' ? foes.find(o => o.type === 'roi') : undefined;
  const weakest = lord || foes.slice().sort((a, b) => a.hp - b.hp)[0];
  const easy = level === 'facile', el = elans(A, f);
  const rand = rng(((A.round + 1) * 7919 + (A.idx + 1) * 131 + f.id * 17) >>> 0);
  // facile : l'archer s'avance au contact au lieu de tirer de loin
  // la garde selon le niveau : jamais en facile, une fois sur deux en normal, toujours quand elle est utile en difficile.
  // Mesuré le 25/12/2026 : en normal, un adversaire qui y pensait à chaque tour rendait la campagne plus dure (16 % gagnées au lieu de 25 ; une fois sur deux : 23)
  const gardable = !easy && peutGarder(A, f) && (level !== 'normal' || rng(((A.round + 3) * 6151 + (A.idx + 1) * 97 + f.id * 29) >>> 0)() < 0.5);
  // ordre : ce que chaque allié gagnerait à frapper tout de suite, au-delà de rester où il est
  const ordres = easy || seul ? [] : aOrdonner(A, f).flatMap(o => {
    const l = choices({ ...A, active: o.id, moved: false, soigne: false }, o, 'normal', true), b = l.filter(x => x.pick).sort((x, y) => y.score - x.score)[0];
    return b ? [{ id: o.id, v: ORDRE_IA * (b.score - Math.min(...l.filter(x => x.c.d === 0).map(x => x.score - (x.pick ? x.pick.dmg : 0)))) }] : [];
  }).filter(x => x.v > 0);
  // protéger : la perte évitée à un voisin par le coup le plus fort qu'il risque, moins ce que ce coup coûte au garde du corps
  const perte = (o: Fighter, d: number) => Math.min(d, o.hp) + (d >= o.hp ? 6 + 4 * VAL[o.type] : 0);
  const proteges = easy || seul || f.type !== 'hatamoto' ? [] : alive(A, f.side).filter(o => o.id !== f.id).flatMap(o => {
    const v = Math.max(0, ...foes.filter(e => { const d = dist(e, o); return d - 1 <= e.move || (e.bow && d <= rangeOf(A, e) + e.move); }).map(e => perte(o, dmgOf(e, o, !e.bow)) - perte(f, dmgOf(e, f, !e.bow))));
    return v > 0 ? [{ o, v: PROTEGE_IA * v }] : [];
  });
  const out = cells.flatMap(c => {
    let atk = 0, pick: Target | null = null;
    targets(A, f, c, el).forEach(t => { const tf = fighter(A, t.pour ?? t.id)!; const sc = t.dmg + (t.kill ? (easy ? 1 : 6 + 4 * VAL[tf.type]) : 0) + (f.cleave && t.melee ? 1.5 : 0) + (t.melee && f.bow ? -2 : 0) + (easy ? rand() * 5 : 0) + (tf === lord ? 3 : 0) - (easy || !t.riposte ? 0 : t.riposte >= f.hp ? 20 : t.riposte); if (sc > atk) { atk = sc; pick = t; } });
    let danger = 0, pare = 0; // pare : ce que vaudrait une garde ici, contre l'ennemi au contact le plus dangereux
    foes.forEach(e => {
      if (pick && pick.kill && e.id === (pick.pour ?? pick.id)) return;
      const d = dist(e, c);
      if (d - 1 <= e.move || (e.bow && d <= rangeOf(A, e) + e.move)) {
        danger += dmgOf(e, f, !e.bow) * 0.35;
        if (gardable && !e.bow && e.weapon !== 'nodachi') pare = Math.max(pare, GARDE_IA * (dmgOf(e, f, true) / 2 + dmgOf(f, e, true)));
      }
    });
    const passage = auPassage(A, f, c).reduce((s, x) => s + x.dmg, 0); danger += passage >= f.hp ? 20 : passage; // quitter un ennemi se paie
    if (coteACote(A, f, c)) danger *= 0.75;
    if (style === 'charge') danger *= 0.6;
    const nearest = Math.min(...foes.map(e => dist(e, c)));
    let pos = -0.4 * dist(weakest, c);
    if (f.bow && !easy) pos = nearest === 1 ? -4 : -0.5 * Math.abs(nearest - 3);
    // facile : ne voit pas le danger, se place mal, hésite (bruit)
    const score = easy ? atk * 0.5 + (pick ? 0 : 0.2 * pos) + rand() * 6 : atk - danger + (pick ? 0 : pos) + c.d * 0.01;
    const l: Choice[] = [{ score, c, pick }];
    if (pare) l.push({ score: pare - danger + pos + c.d * 0.01, c, pick: null, garde: true });
    ordres.forEach(o => l.push({ score: o.v - danger + pos + c.d * 0.01, c, pick: null, ordre: o.id }));
    proteges.forEach(({ o, v }) => { if (dist(o, c) === 1) l.push({ score: v - danger + pos + c.d * 0.01, c, pick: null, protege: o.id }); });
    return l;
  });
  // repli : seulement quand les ennemis qui peuvent l'atteindre suffisent à l'abattre avant son prochain tour
  const r = easy || seul ? null : repliDe(A, f), peril = r?.sortie && !r.mortel ? foes.filter(e => { const d = dist(e, f); return d - 1 <= e.move || (e.bow && d <= rangeOf(A, e) + e.move); }).reduce((s, e) => s + dmgOf(e, f, !e.bow), 0) : 0;
  if (r?.sortie && peril >= f.hp) out.push({ score: REPLI_IA * VAL[f.type] - r.sortie.prix, c: { x: f.x, y: f.y, d: 0 }, pick: null, repli: r.sortie });
  return out;
}
/** Valeur d'une fin de combat (ou d'un état) pour le camp « side » : pions debout, pondérés par leur rang et leurs PV. */
function worth(A: ArenaState, side: 'att' | 'def') {
  let v = 0;
  A.fighters.forEach(o => { if (o.hp > 0) v += (o.side === side ? 1 : -1) * VAL[o.type] * (4 + 6 * o.hp / o.max); });
  if (A.winner) v += A.winner === side ? 60 : -60;
  return v;
}
const toActs = (f: Fighter, b: Choice): Action[] => {
  const acts: Action[] = [];
  if (b.repli) return [...(b.repli.va ? [{ type: 'move', x: b.repli.x, y: b.repli.y } as Action] : []), { type: 'repli' }];
  if (b.c.x !== f.x || b.c.y !== f.y) acts.push({ type: 'move', x: b.c.x, y: b.c.y });
  acts.push(b.garde ? { type: 'garde' } : b.ordre !== undefined ? { type: 'ordre', id: b.ordre } : b.protege !== undefined ? { type: 'protege', id: b.protege } : b.pick ? { type: 'attack', id: b.pick.id } : { type: 'pass' });
  return acts;
};
/** Nombre de coups essayés jusqu'au bout par l'IA difficile. */
const HARD_TRIES = 12;
export function aiChoose(A: ArenaState, level?: AiLevel): Action[] {
  const f = fighter(A, A.active);
  if (!f) return [];
  const lv = level || A.ai?.[f.owner] || 'normal';
  const list = choices(A, f, lv).sort((a, b) => b.score - a.score);
  // kit de soin : l'allié collé le plus précieux tombé sous la moitié de ses PV, avant d'agir
  if (f.kit && !A.soigne) {
    const hurt = healTargets(A, f).filter(o => o.hp * 2 <= o.max).sort((a, b) => (VAL[b.type] - VAL[a.type]) || (a.hp - b.hp))[0];
    if (hurt) { const B = cloneArena(A); doHeal(B, hurt.id); return [{ type: 'soin', id: hurt.id }, ...aiChoose(B, lv)]; }
  }
  if (lv !== 'difficile' || list.length < 2) return toActs(f, list[0]);
  // difficile : pour les meilleurs coups (dont toutes les attaques), on joue le combat jusqu'au bout en pensée (les deux camps en IA normale)
  // et on garde le coup qui mène à la meilleure fin ; à égalité, l'ordre de l'IA normale
  const tries = list.slice(0, HARD_TRIES).concat(list.slice(HARD_TRIES).filter((x, i, l) => x.pick || x.repli || (x.ordre !== undefined && l.findIndex(o => o.ordre === x.ordre) === i) || (x.protege !== undefined && l.findIndex(o => o.protege === x.protege) === i)));
  let best = list[0], bestV = -Infinity;
  tries.forEach(ch => {
    const B = cloneArena(A); B.ai = { 0: 'normal', 1: 'normal' };
    jouer(B, toActs(f, ch));
    let guard = 0;
    while (B.winner === null && guard++ < 400) jouer(B, aiChoose(B, 'normal'));
    const v = worth(B, f.side);
    if (v > bestV + 1e-9) { bestV = v; best = ch; }
  });
  return toActs(f, best);
}
export function apply(A: ArenaState, act: Action) {
  if (act.type === 'move') doMove(A, act.x, act.y);
  else if (act.type === 'attack') doAttack(A, act.id);
  else if (act.type === 'soin') doHeal(A, act.id);
  else if (act.type === 'garde') doGarde(A);
  else if (act.type === 'ordre') doOrdre(A, act.id);
  else if (act.type === 'protege') doProteger(A, act.id);
  else if (act.type === 'repli') doRepli(A);
  else pass(A);
}
/** Joue les actions d'un pion ; s'il tombe en quittant un ennemi, le reste n'a plus lieu. */
export function jouer(A: ArenaState, acts: Action[]) { const id = A.active; for (const a of acts) { if (A.active !== id) return; apply(A, a); } }
export function autoResolve(A: ArenaState) { let guard = 0; while (A.winner === null && guard++ < 2000) jouer(A, aiChoose(A)); return A; }
export function result(A: ArenaState): CombatResult {
  const kills: Record<number, number> = {}; A.fighters.forEach(f => { kills[f.id] = f.kills; });
  const kits: Record<number, number> = {}; A.fighters.forEach(f => { if (f.kit !== undefined) kits[f.id] = f.kit; });
  return { attWin: A.winner === 'att', deadIds: A.fighters.filter(f => f.hp <= 0).map(f => f.id), kills, log: A.log.slice(), perdus: Object.fromEntries(A.fighters.filter(f => f.hp > 0).map(f => [f.id, f.max - f.hp])), replies: A.fighters.filter(f => f.replie).map(f => f.id), ...(Object.keys(kits).length ? { kits } : {}) };
}
/** Résolveur pour le plateau : l'IA joue les deux camps. */
export function resolver(kanabo?: KanaboMode, seed?: number, ai?: Partial<Record<Player, AiLevel>>): Resolver {
  return (c: Combat, g: Game) => result(autoResolve(create(c, { seed: seed || (g && g.seed) || 1, kanabo: kanabo || (g && g.kanabo), ai, style: g?.style, repli: g?.units && replisOuverts(g, c) })));
}
