/* Kenbu – arène de combat tactique 6×8 (sans affichage). 6 cases de large, 8 de long : les clans se font face sur la longueur (choix d'Hervé, 14/12/2026). */
import { rng, level, stats, guarded, WEAPONS, TERRAINS, unitLabel } from './board';
import type { AiLevel, Combat, CombatResult, Game, KanaboMode, Player, Resolver, Stats, Style, TerrainKey, Unit, UnitType, WeaponKey } from './board';

/** Largeur (W, colonnes x) et longueur (H, rangées y) de l'arène ; les clans partent des rangées y = 0 et y = H - 1. */
export let W = 6, H = 8, HEX = false, OBK = 1;
export function setGeo(w: number, h: number, hex: boolean, obk = 1) { W = w; H = h; HEX = hex; OBK = obk; }
/** hexagones « pointe en haut » en rangées x ; rangées impaires décalées d'une demi-case vers la gauche du sens y */
export const ax = (p: { x: number; y: number }) => ({ q: p.y - (p.x - (p.x & 1)) / 2, r: p.x });
export const unax = (q: number, r: number) => ({ x: r, y: q + (r - (r & 1)) / 2 });
const HD = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
export const near = (x: number, y: number): [number, number][] => HEX ? HD.map(([dq, dr]) => { const a = ax({ x, y }), u = unax(a.q + dq, a.r + dr); return [u.x, u.y] as [number, number]; }) : ORTHO.map(([dx, dy]) => [x + dx, y + dy] as [number, number]);
/** case derrière t vu de f (recul du kanabō) */
const behind = (f: { x: number; y: number }, t: { x: number; y: number }) => { if (!HEX) return { x: t.x + Math.sign(t.x - f.x), y: t.y + Math.sign(t.y - f.y) }; const a = ax(f), b = ax(t); return unax(2 * b.q - a.q, 2 * b.r - a.r); };
const MAX_ROUNDS = 25;
export const MOVE: Record<UnitType, number> = { roi: 2, cavalier: 3, soldat: 2 };
/** Mouvement d'arène donné par l'arme ; katana +1 (Hervé, 21/12/2026 : katana trop faible, rattrape mieux les archers). */
export const WMOVE: Record<WeaponKey, number> = { wakizashi: 1, katana: 1, nodachi: -1, kanabo: 0, yumi: 0 };
export const OBST: Record<TerrainKey, [number, number]> = { plaine: [0, 1], bambou: [5, 7], colline: [2, 3], riziere: [1, 2] };
const VAL: Record<UnitType, number> = { roi: 3, cavalier: 2, soldat: 1 };
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SLOTS = [[2], [1, 4], [0, 2, 4], [0, 2, 3, 5]];

export interface Pos { x: number; y: number }
export interface Fighter extends Pos {
  id: number; owner: Player; type: UnitType; weapon: WeaponKey; side: 'att' | 'def'; s: Stats; name?: string; portrait?: number;
  hp: number; max: number; move: number; bow: boolean; /** portée de l'arc en moins (œil blessé, campagne) */ rangeMod?: number; /** kits de soin (campagne) */ kit?: number; cleave: boolean; pierce: boolean; push: boolean; kills: number;
  /** Bonus/malus du terrain et de la zone de départ, déjà comptés dans s et move (pour les flèches de la fiche). */
  mods?: Mods;
  /** Niveau d'expérience (1 à 4), pour les étoiles au-dessus du pion ; déjà compté dans s. */
  level?: number;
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
}
/** dmg = total exact des PV que la cible perdra (choc du kanabō compris) ; bump = dont 1 PV de choc ;
 *  also = second ennemi touché par le nodachi (avec ses dégâts). bump et also n'existent que s'ils s'appliquent. */
export interface Target { id: number; dmg: number; kill: boolean; melee: boolean; bump?: number; also?: { id: number; dmg: number; kill: boolean } }
export type Action = { type: 'move'; x: number; y: number } | { type: 'attack'; id: number } | { type: 'soin'; id: number } | { type: 'pass' };

export const cheb = (a: Pos, b: Pos) => HEX ? (() => { const p = ax(a), q = ax(b), dq = p.q - q.q, dr = p.r - q.r; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; })() : Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
const ck = (x: number, y: number) => x + ',' + y;

function connected(obs: Set<string>) {
  const seen = new Set<string>(), q: [number, number][] = [];
  for (let x = 0; x < W; x++) if (!obs.has(ck(x, 0))) { seen.add(ck(x, 0)); q.push([x, 0]); }
  while (q.length) {
    const [x, y] = q.shift()!;
    if (y === H - 1) return true;
    near(x, y).forEach(([nx, ny]) => { const k = ck(nx, ny); if (inside(nx, ny) && !obs.has(k) && !seen.has(k)) { seen.add(k); q.push([nx, ny]); } });
  }
  return false;
}

export function create(c: Combat, opts: { seed?: number; kanabo?: KanaboMode; ai?: Partial<Record<Player, AiLevel>>; style?: Style } = {}): ArenaState {
  const rand = rng(((opts.seed || 1) * 977 + (c.q + 10) * 31 + (c.r + 10) * 7) >>> 0);
  const terrain = c.terrain || 'plaine';
  const defGuarded = c.def.some(u => guarded(u));
  // le clan du joueur commence toujours en bas de l'arène (demande d'Hervé), qu'il attaque ou qu'il défende
  const defRow = c.def[0]?.owner === 0 ? H - 1 : 0, guardRow = defRow === 0 ? 1 : H - 2;
  let obs = new Set<string>();
  for (let tries = 0; tries < 50; tries++) {
    obs = new Set();
    const [lo, hi] = OBST[terrain];
    const n = Math.round((lo + Math.floor(rand() * (hi - lo + 1))) * OBK);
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
    const mv = MOVE[u.type] + WMOVE[u.weapon] - leg - (terrain === 'riziere' ? (u.type === 'cavalier' ? 2 : 1) : 0);
    add('move', Math.max(1, mv + leg) - Math.max(1, MOVE[u.type] + WMOVE[u.weapon]), T);
    if (leg) add('move', Math.max(1, mv) - Math.max(1, mv + leg), 'blessure');
    const W = WEAPONS[u.weapon];
    return { mods, level: level(u.xp), id: u.id, owner: u.owner, type: u.type, weapon: u.weapon, name: u.name, portrait: u.portrait, side, s: st, hp: st.hp, max: st.hp, move: Math.max(1, mv),
      bow: !!W.bow, ...(eye && W.bow ? { rangeMod: -eye } : {}), ...(u.kit ? { kit: u.kit } : {}), cleave: !!W.cleave, pierce: !!W.pierce, push: u.weapon === 'kanabo', kills: 0, x: SLOTS[n - 1][i] + DX(), y: side === 'def' ? defRow : H - 1 - defRow };
  };
  const F = c.def.map((u, i) => mk(u, 'def', i, c.def.length)).concat(c.att.map((u, i) => mk(u, 'att', i, c.att.length)));
  const A: ArenaState = { terrain, obs, fighters: F, round: 0, order: [], idx: -1, active: null, moved: false, log: [], winner: null, kanabo: opts.kanabo || 'B', ...(opts.ai ? { ai: opts.ai } : {}), ...(opts.style ? { style: opts.style } : {}) };
  nextActive(A);
  return A;
}

/** Ordre de jeu pour la frise : pions qui restent à jouer dans ce round (le pion actif d'abord), puis l'ordre prévu du round suivant. */
export function turnOrder(A: ArenaState): { now: number[]; next: number[] } {
  const live = (id: number) => { const f = fighter(A, id); return !!f && f.hp > 0; };
  const now = A.idx >= 0 && A.active !== null && !A.winner ? A.order.slice(A.idx).filter(live) : [];
  const next = alive(A).sort((a, b) => (b.s.init - a.s.init) || ((a.side === 'def' ? 0 : 1) - (b.side === 'def' ? 0 : 1)) || (a.id - b.id)).map(f => f.id);
  return { now, next };
}
export const alive = (A: ArenaState, side?: 'att' | 'def') => A.fighters.filter(f => f.hp > 0 && (!side || f.side === side));
export const fighter = (A: ArenaState, id: number | null) => A.fighters.find(f => f.id === id);
export const occupant = (A: ArenaState, x: number, y: number) => A.fighters.find(f => f.hp > 0 && f.x === x && f.y === y);
export let AIFIX = false; export const setFix = (v: boolean) => { AIFIX = v; };
const DX = () => Math.floor((W - 6) / 2);
const blocked = (A: ArenaState, x: number, y: number) => !inside(x, y) || A.obs.has(ck(x, y)) || !!occupant(A, x, y);
export const bowRange = (A: ArenaState) => (A.terrain === 'bambou' ? 2 : A.terrain === 'colline' ? 5 : 4);
/** Portée de l'arc de ce pion : celle du terrain, moins un œil blessé en campagne (au moins 2). */
export const rangeOf = (A: ArenaState, f: Fighter) => Math.max(2, bowRange(A) + (f.rangeMod || 0));

function checkEnd(A: ArenaState) {
  if (!alive(A, 'att').length) A.winner = 'def';
  else if (!alive(A, 'def').length) A.winner = 'att';
  return A.winner;
}
function nextActive(A: ArenaState) {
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
    if (f && f.hp > 0) { A.active = f.id; A.moved = false; return; }
  }
}

/** Cases atteignables par déplacement orthogonal (on traverse ses alliés, pas les ennemis ni les obstacles). */
export function reach(A: ArenaState, f: Fighter): Map<string, Pos & { d: number }> {
  const out = new Map<string, Pos & { d: number }>(), best = new Map<string, number>([[ck(f.x, f.y), 0]]), q: [number, number, number][] = [[f.x, f.y, 0]];
  while (q.length) {
    const [x, y, d] = q.shift()!;
    if (d === f.move) continue;
    near(x, y).forEach(([nx, ny]) => {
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

export function los(A: ArenaState, a: Pos, b: Pos) {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
  if (HEX) { const p = ax(a), q = ax(b), N = cheb(a, b);
    for (let i = 1; i < N; i++) { const cq = p.q + (q.q - p.q) * i / N + 1e-6, cr = p.r + (q.r - p.r) * i / N + 2e-6, cs = -cq - cr; let rq = Math.round(cq), rr = Math.round(cr); const rs = Math.round(cs);
      if (Math.abs(rq - cq) > Math.abs(rr - cr) && Math.abs(rq - cq) > Math.abs(rs - cs)) rq = -rr - rs; else if (Math.abs(rr - cr) > Math.abs(rs - cs)) rr = -rq - rs;
      const u = unax(rq, rr); if (A.obs.has(ck(u.x, u.y))) return false; } return true; }
  for (let i = 1; i < n; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / n), y = Math.round(a.y + (b.y - a.y) * i / n);
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y) && A.obs.has(ck(x, y))) return false;
  }
  return true;
}
const dmgOf = (a: Fighter, t: Fighter, melee: boolean) => Math.max(1, ((a.bow && melee) ? 1 : a.s.dmg) + a.s.att - (a.pierce ? 0 : t.s.def));

/** Cibles possibles depuis la position pos (par défaut la position actuelle). */
export function targets(A: ArenaState, f: Fighter, pos: Pos = f): Target[] {
  const out: Target[] = [];
  alive(A).filter(t => t.side !== f.side).forEach(t => {
    const d = cheb(pos, t);
    let melee: boolean;
    if (d === 1) melee = true;
    else if (f.bow && d >= 2 && d <= rangeOf(A, f) && los(A, pos, t)) melee = false;
    else return;
    const hit = dmgOf(f, t, melee);
    const tgt: Target = { id: t.id, dmg: hit, kill: hit >= t.hp, melee };
    // kanabō (règle B) : si la cible survit et ne peut pas reculer, elle perd 1 PV de plus
    if (f.push && A.kanabo === 'B' && hit < t.hp) {
      const { x: bx, y: by } = behind(pos, t);
      const free = !blocked(A, bx, by) || (bx === f.x && by === f.y && (pos.x !== f.x || pos.y !== f.y));
      if (!free) { tgt.dmg = hit + 1; tgt.kill = tgt.dmg >= t.hp; tgt.bump = 1; }
    }
    // nodachi : le coup au corps à corps touche aussi l'ennemi collé le plus blessé
    if (f.cleave && melee) {
      const second = cleaveSecond(A, f, t, pos);
      if (second) { const d2 = dmgOf(f, second, true); tgt.also = { id: second.id, dmg: d2, kill: d2 >= second.hp }; }
    }
    out.push(tgt);
  });
  return out;
}
const cleaveSecond = (A: ArenaState, f: Fighter, t: Fighter, pos: Pos) =>
  alive(A).filter(o => o.side !== f.side && o.id !== t.id && cheb(pos, o) === 1).sort((a, b) => a.hp - b.hp)[0];

// journal lisible (demande d'Hervé) : « ton cavalier » / « le roi ennemi » plutôt que attaquant / défenseur
// avec les noms (déc. 2026) : « ton cavalier Kenji », « le roi ennemi Ren »
const name = unitLabel;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hpTxt = (t: Fighter) => (t.hp <= 0 ? ', il tombe' : ' (reste ' + t.hp + ' PV)');

export function doMove(A: ArenaState, x: number, y: number) {
  const f = fighter(A, A.active);
  if (!f || A.moved) throw new Error('Déplacement impossible');
  if (!reach(A, f).has(ck(x, y))) throw new Error('Case inaccessible');
  f.x = x; f.y = y; A.moved = true;
}
export function undoMove(A: ArenaState, x: number, y: number) { const f = fighter(A, A.active)!; f.x = x; f.y = y; A.moved = false; }

export function doAttack(A: ArenaState, id: number) {
  const f = fighter(A, A.active)!, t = fighter(A, id)!;
  const tg = targets(A, f).find(x => x.id === id);
  if (!tg) throw new Error('Cible hors de portée');
  const hits = [t];
  if (f.cleave && tg.melee) {
    const second = cleaveSecond(A, f, t, f);
    if (second) hits.push(second);
  }
  const parts = hits.map(h => { const d = dmgOf(f, h, tg.melee); h.hp -= d; if (h.hp <= 0) f.kills++; return name(h) + ' : ' + d + ' dégât' + (d > 1 ? 's' : '') + hpTxt(h); });
  const verb = !tg.melee ? ' tire à l\'arc sur ' : hits.length > 1 ? ' balaie d\'un coup de nodachi ' : ' frappe ';
  A.log.push(cap(name(f)) + verb + parts.join(' et ') + '.');
  if (f.push && t.hp > 0) push(A, f, t);
  nextActive(A);
}
function push(A: ArenaState, f: Fighter, t: Fighter) {
  const dist = A.kanabo === 'A' ? 2 : 1;
  let moved = 0;
  for (let i = 0; i < dist; i++) {
    const b = behind(f, t); if (blocked(A, b.x, b.y)) break;
    t.x = b.x; t.y = b.y; moved++;
  }
  if (moved) A.log.push(cap(name(t)) + ' est repoussé de ' + moved + ' case' + (moved > 1 ? 's' : '') + '.');
  if (moved < dist && A.kanabo === 'B') {
    t.hp -= 1; if (t.hp <= 0) f.kills++;
    A.log.push(cap(name(t)) + ' heurte un obstacle : 1 dégât' + hpTxt(t) + '.');
  } else if (moved < dist) A.log.push(cap(name(t)) + ' est bloqué et ne recule pas plus.');
}
export function pass(A: ArenaState) { nextActive(A); }

// ---------- kit de soin (campagne, arène seulement : choix d'Hervé le 21/12/2026) ----------
export const KIT_HEAL = 3;
/** Alliés que le pion actif peut soigner : lui-même ou un allié collé, blessé, s'il porte un kit. */
export function healTargets(A: ArenaState, f: Fighter): Fighter[] {
  if (!f.kit) return [];
  return alive(A, f.side).filter(o => cheb(o, f) <= 1 && o.hp < o.max);
}
/** Utilise un kit à la place d'attaquer : +3 PV (sans dépasser le maximum), puis le tour du pion se termine. */
export function doHeal(A: ArenaState, id: number) {
  const f = fighter(A, A.active)!, t = healTargets(A, f).find(o => o.id === id);
  if (!t) throw new Error('Personne à soigner ici');
  const gain = Math.min(KIT_HEAL, t.max - t.hp);
  t.hp += gain; f.kit = (f.kit || 1) - 1;
  A.log.push(cap(name(f)) + (t === f ? ' utilise un kit de soin' : ' soigne ' + name(t)) + ' : +' + gain + ' PV (' + t.hp + ' PV).');
  nextActive(A);
}

// ---------- IA de l'arène ----------
/** Copie indépendante d'un état d'arène (pour que l'IA difficile essaie ses coups « dans sa tête »). */
export function cloneArena(A: ArenaState): ArenaState {
  return { ...A, obs: new Set(A.obs), fighters: A.fighters.map(f => ({ ...f, s: { ...f.s } })), order: A.order.slice(), log: [] };
}
type Choice = { score: number; c: Pos & { d: number }; pick: Target | null };
/** Coups envisagés par le pion actif : chaque case atteignable, avec la meilleure cible depuis cette case (heuristique de l'IA normale). */
function choices(A: ArenaState, f: Fighter, level: AiLevel): Choice[] {
  const foes = alive(A).filter(o => o.side !== f.side);
  const cells: (Pos & { d: number })[] = [{ x: f.x, y: f.y, d: 0 }].concat(A.moved ? [] : [...reach(A, f).values()]);
  const style = f.owner === 1 ? A.style : undefined; // caractère du clan ennemi (campagne)
  const lord = style === 'chasse' ? foes.find(o => o.type === 'roi') : undefined;
  const weakest = lord || foes.slice().sort((a, b) => a.hp - b.hp)[0];
  const easy = level === 'facile';
  const rand = rng(((A.round + 1) * 7919 + (A.idx + 1) * 131 + f.id * 17) >>> 0);
  // facile : l'archer s'avance au contact au lieu de tirer de loin
  return cells.map(c => {
    let atk = 0, pick: Target | null = null;
    targets(A, f, c).forEach(t => { const tf = fighter(A, t.id)!; const sc = t.dmg + (t.kill ? (easy ? 1 : 6 + 4 * VAL[tf.type]) : 0) + (f.cleave && t.melee ? 1.5 : 0) + (t.melee && f.bow ? -2 : 0) + (easy ? rand() * 5 : 0) + (tf === lord ? 3 : 0); if (sc > atk) { atk = sc; pick = t; } });
    let danger = 0;
    foes.forEach(e => {
      if (pick && pick.kill && e.id === pick.id) return;
      const d = cheb(e, c);
      if ((AIFIX ? (HEX ? d - 1 : Math.max(0, Math.abs(e.x - c.x) - 1) + Math.max(0, Math.abs(e.y - c.y) - 1)) : d - 1) <= e.move || (e.bow && d <= rangeOf(A, e) + e.move)) danger += dmgOf(e, f, !e.bow) * 0.35;
    });
    if (style === 'charge') danger *= 0.6;
    const nearest = Math.min(...foes.map(e => cheb(e, c)));
    let pos = -0.4 * cheb(weakest, c);
    if (f.bow && !easy) pos = nearest === 1 ? -4 : -0.5 * Math.abs(nearest - 3);
    // facile : ne voit pas le danger, se place mal, hésite (bruit)
    const score = easy ? atk * 0.5 + (pick ? 0 : 0.2 * pos) + rand() * 6 : atk - danger + (pick ? 0 : pos) + c.d * 0.01;
    return { score, c, pick };
  });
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
  if (b.c.x !== f.x || b.c.y !== f.y) acts.push({ type: 'move', x: b.c.x, y: b.c.y });
  acts.push(b.pick ? { type: 'attack', id: b.pick.id } : { type: 'pass' });
  return acts;
};
/** Nombre de coups essayés jusqu'au bout par l'IA difficile. */
const HARD_TRIES = 12;
export function aiChoose(A: ArenaState, level?: AiLevel): Action[] {
  const f = fighter(A, A.active);
  if (!f) return [];
  const lv = level || A.ai?.[f.owner] || 'normal';
  const list = choices(A, f, lv).sort((a, b) => b.score - a.score);
  // kit de soin : si aucun coup ne tue, on soigne l'allié collé le plus précieux tombé sous la moitié de ses PV
  if (f.kit && !(list[0].pick && list[0].pick.kill)) {
    const hurt = healTargets(A, f).filter(o => o.hp * 2 <= o.max).sort((a, b) => (VAL[b.type] - VAL[a.type]) || (a.hp - b.hp))[0];
    if (hurt) return [{ type: 'soin', id: hurt.id }];
  }
  if (lv !== 'difficile' || list.length < 2) return toActs(f, list[0]);
  // difficile : pour les meilleurs coups (dont toutes les attaques), on joue le combat jusqu'au bout en pensée (les deux camps en IA normale)
  // et on garde le coup qui mène à la meilleure fin ; à égalité, l'ordre de l'IA normale
  const tries = list.slice(0, HARD_TRIES).concat(list.slice(HARD_TRIES).filter(x => x.pick));
  let best = list[0], bestV = -Infinity;
  tries.forEach(ch => {
    const B = cloneArena(A); B.ai = { 0: 'normal', 1: 'normal' };
    toActs(f, ch).forEach(a => apply(B, a));
    let guard = 0;
    while (B.winner === null && guard++ < 400) aiChoose(B, 'normal').forEach(a => apply(B, a));
    const v = worth(B, f.side);
    if (v > bestV + 1e-9) { bestV = v; best = ch; }
  });
  return toActs(f, best);
}
export function apply(A: ArenaState, act: Action) {
  if (act.type === 'move') doMove(A, act.x, act.y);
  else if (act.type === 'attack') doAttack(A, act.id);
  else if (act.type === 'soin') doHeal(A, act.id);
  else pass(A);
}
export function autoResolve(A: ArenaState) { let guard = 0; while (A.winner === null && guard++ < 2000) aiChoose(A).forEach(a => apply(A, a)); return A; }
export function result(A: ArenaState): CombatResult {
  const kills: Record<number, number> = {}; A.fighters.forEach(f => { kills[f.id] = f.kills; });
  const kits: Record<number, number> = {}; A.fighters.forEach(f => { if (f.kit !== undefined) kits[f.id] = f.kit; });
  return { attWin: A.winner === 'att', deadIds: A.fighters.filter(f => f.hp <= 0).map(f => f.id), kills, log: A.log.slice(), ...(Object.keys(kits).length ? { kits } : {}) };
}
/** Résolveur pour le plateau : l'IA joue les deux camps. */
export function resolver(kanabo?: KanaboMode, seed?: number, ai?: Partial<Record<Player, AiLevel>>): Resolver {
  return (c: Combat, g: Game) => result(autoResolve(create(c, { seed: seed || (g && g.seed) || 1, kanabo: kanabo || (g && g.kanabo), ai, style: g?.style })));
}
