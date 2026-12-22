/* Kenbu 剣舞 – version 0.3 : plateau allongé de 44 cases et renforts, plateau en relief 3D (Three.js, chargé à part), arène 2D en SVG, sans framework. */
import { heurePartie, poserHeure } from './ui/heures';
import { poserSaison, saisonOn, saisonPartie } from './ui/saisons';
import './style.css';
import './ui/depart.css';
import './ui/bandeau.css';
import './ui/fenetres.css';
import * as S from './engine/board';
import * as Arena from './engine/arena';
import type { Game, Unit, ClanEntry, CombatReport, Combat, KanaboMode, Player, TerrainKey } from './engine/board';
import type { ArenaState } from './engine/arena';
import { token, sealHtml, kamon, kamonIcon, TEAM, CLAN_NAME, shieldIcon, rankIcon, topMarks, banIcon, bannieres } from './ui/pictos';
import { decide } from './ui/pick';
import { weaponPicto } from './ui/weaponArt';
import { statPicto, terrainPicto } from './ui/statPictos';
import { turnTagText } from './ui/turnTag';
import { ORBIT_KEY } from './ui/zoomPan';
import { SABRES } from './ui/marques3d';
import { jouer, volumeSons, reglerVolume, vus as sonsVus, sonPret, optionsSon, reglerSon, essayerSon, type Essai } from './ui/son';
import { pickTheme, THEME_KEY } from './ui/theme';
{ // ambiance de couleur (essai) : avant le premier affichage
  const k = pickTheme(location.search, localStorage.getItem(THEME_KEY));
  document.documentElement.dataset.theme = k;
  if (new URLSearchParams(location.search).get('theme')) try { localStorage.setItem(THEME_KEY, k); } catch { /* navigation privée */ }
}
{ // PC (grand écran) : paysage naturel et panneaux posés dessus (choix d'Hervé, 14/12/2026) ; ?pc=classique = ancien affichage
  document.documentElement.dataset.pc = new URLSearchParams(location.search).get('pc') === 'classique' ? 'off' : 'N';
}
import { terrainPlateau, terrainCombat } from './ui/terrainText';
import { weaponImg } from './ui/weaponImages';
import { ANNULER, AUTO, PAUSE, SOIN, picto, sceau, signe, etapes, lames, embleme, etoiles, chiffres } from './ui/bandeau';
import { etendard } from './ui/etendard';
import { effetPicto, WEAPON_EFFET, EFFET_NAME } from './ui/effetPictos';
import accueilPc from './assets/accueil/accueil-pc.webp';
import accueilTel from './assets/accueil/accueil-tel.webp';
import imgBataille from './assets/campagne/bataille.webp';
import titreKenbu from './assets/accueil/titre-kenbu.svg';
import imgVictoire from './assets/fin/victoire.webp';
import imgDefaite from './assets/fin/defaite.webp';
import { portraitHtml, preloadPortraits, retryBrokenPortraits, portraitsLoaded, portraitCount } from './ui/portraits';
import * as Names from './engine/names';
import { GOAL, goalScroll } from './ui/objectif';
import imgOmi from './assets/campagne/chateau.webp';
import { commandes, reglerCommandes, type Vitesse } from './ui/commandes';
import { ligne, ouiNon, pageOptions, raccourcis, type Onglet } from './ui/options';
import { initCampaign, startCampaign, resumeCampaign, readCampaign, battleOver, preloadCampaign, campDebug } from './ui/campagne';
import * as Camp from './engine/campaign';
import type { Board3D, BoardView } from './ui/board3d';
import type { Arena3D } from './ui/arena3d';

declare global {
  interface Window { kenbuPC?: { quitter(): void; plein(oui: boolean): void; estPlein(): boolean }; kenbuFast?: boolean; kenbuDebug?: unknown; kenbu3d?: Board3D | null; kenbuArena3d?: Arena3D | null }
}

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const SZ = 30, SQ = Math.sqrt(3);
const px = (c: S.Hex) => ({ x: SZ * SQ * (c.q + c.r / 2), y: SZ * 1.5 * c.r });
const hexPts = (cx: number, cy: number, s: number) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 30); return (cx + s * Math.cos(a)).toFixed(1) + ',' + (cy + s * Math.sin(a)).toFixed(1); }).join(' ');
const wait = (ms: number) => (window.kenbuFast ? 0 : ms);
/** Petit temps d'arrêt avant que l'adversaire joue, sur le plateau et à chaque pion de l'arène (Hervé, 19/12/2026 : l'IA enchaînait aussitôt). */
const AI_PAUSE = 900;
/** Temps qu'il reste aux gestes en cours dans l'arène en relief (ms). */
/** Caméra de l'arène en route vers le pion qui joue : l'adversaire attend qu'elle soit posée. */
const camWait = () => { const t = a3d && want3d() ? a3d.camLeft() : 0; return t ? t + 200 : 0; };
const gestLeft = () => (a3d && want3d() ? Math.max(a3d.fxLeft(), a3d.walkLeft()) : 0);
/** Temps qu'il reste à la marche des pions sur le plateau en relief (ms) : l'IA attend que son pion soit arrivé. */
const boardWalkLeft = () => (b3d && want3d() ? b3d.walkLeft() : 0);
/** Attentes mesurées avant le premier geste de l'adversaire (ms), hors mode rapide : vérifiées par les parties jouées (e2e). */
/** Pause : le menu principal ouvert en pleine partie arrête l'adversaire, qui reprend exactement où il en était au retour.
 *  Une autre partie commencée depuis le menu annule ce qui restait à jouer dans l'ancienne. */
let partieNo = 0, menuEnJeu = false; const enAttente: (() => void)[] = [];
function nouvellePartie() { partieNo++; enAttente.length = 0; menuEnJeu = false; }
function plusTard(fn: () => void, ms: number) {
  const n = partieNo;
  setTimeout(() => { if (n !== partieNo) return; if (menuEnJeu) enAttente.push(fn); else fn(); }, ms);
}
const aiWaits: number[] = [];
const aiWaitFrom = () => { const t0 = performance.now(); return () => { if (!window.kenbuFast) aiWaits.push(performance.now() - t0); }; };
const SAVE_KEY = 'kenbu.save.v1', TUTO_KEY = 'kenbu.tuto.v1';

type CombatMode = 'arene' | 'auto';
interface ArenaView { c: Combat; A: ArenaState; prev: { x: number; y: number } | null; done: boolean; /** PC : ton clan se bat seul (pause possible) */ auto?: boolean }

let g: Game, clan: ClanEntry[] = [], placing: ClanEntry[] | null = null, sel: number | null = null, busy = false;
/** Une ligne du journal, ou un combat : sa ligne de résultat et le détail de ses actions (journal commun plateau + arène, choix d'Hervé le 15/12/2026). */
type LogItem = string | { h: string; l: string[] };
let logMarks: number[] = [], history: Game[] = [], log: LogItem[] = [], seed = 1, terrainOn = true;
// Décisions d'Hervé (déc. 2026) : kanabō B ; plateau allongé de 44 cases et renforts (12/12/2026), plus de réglage.
const boardSize = 5, kanabo: KanaboMode = 'B';
// Les anciennes parties sauvegardées (hexagone de 61 cases, sans renforts) se reprennent telles quelles.
const boardShape: S.BoardShape = 'allonge', renfort = true;
let combatMode: CombatMode = 'arene', arena: ArenaView | null = null;
/** Numéro du combat en cours : deux combats de suite sur le même terrain et les mêmes obstacles restent deux combats pour l'arène 3D. */
let arenaNo = 0;
/** Niveau de l'adversaire (demande d'Hervé le 15/12/2026) : plateau et arène ; ton camp, en résolution auto, joue toujours en normal. */
let aiLevel: S.AiLevel = 'normal';
type ViewMode = '3d' | '2d';
let viewMode: ViewMode = '3d', b3d: Board3D | null = null, a3d: Arena3D | null = null, b3dLoading = false, b3dFailed = false;
let queue: Combat[] = [], reports: CombatReport[] = [], turnWho: Player = 0, tutoStep = 0;
/** Campagne (choix d'Hervé le 21/12/2026) : composition d'un clan de campagne, bataille en cours et ses combats (pour le bilan). */
let campSetup = false, campBattle = false, campReports: CombatReport[] = [], campMode: 'normal' | 'honneur' = 'normal';

// ---------- sauvegarde locale ----------
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible : on continue sans */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* idem */ } },
};
function saveSettings() { store.set('kenbu.settings.v1', JSON.stringify({ terrainOn, combatMode, viewMode, aiLevel })); }
function loadSettings() {
  try {
    const s = JSON.parse(store.get('kenbu.settings.v1') || 'null');
    if (s) { if (typeof s.terrainOn === 'boolean') terrainOn = s.terrainOn; if (s.combatMode === 'auto' || s.combatMode === 'arene') combatMode = s.combatMode; if (s.viewMode === '2d' || s.viewMode === '3d') viewMode = s.viewMode; if (S.AI_LEVELS.includes(s.aiLevel)) aiLevel = s.aiLevel; }
  } catch { /* réglages par défaut */ }
}
interface Save { v: 1; g: Game; log: LogItem[]; seed: number; clan: ClanEntry[]; date: number }
function saveGame() {
  if (campBattle) return; // une bataille de campagne se reprend depuis la carte, à son début
  if (!g || g.phase !== 'play' || g.winner !== null) { store.del(SAVE_KEY); return; }
  const s: Save = { v: 1, g, log, seed, clan, date: Date.now() };
  store.set(SAVE_KEY, JSON.stringify(s));
}
function readSave(): Save | null {
  try { const s = JSON.parse(store.get(SAVE_KEY) || 'null') as Save | null; return s && s.v === 1 && s.g && s.g.phase === 'play' && s.g.winner === null ? s : null; } catch { return null; }
}
function resumeGame() {
  const s = readSave(); if (!s) return;
  nouvellePartie();
  seed = s.seed; log = s.log; clan = s.clan; g = s.g; terrainOn = g.terrainOn; g.kanabo = kanabo;
  S.ensureIdentities(g); // parties sauvegardées avant les noms
  S.useGame(g); arena = null; queue = []; placing = null; poserHeure(heurePartie(seed)); poserSaison(saisonPartie(seed));
  addLog('Partie reprise.');
  beginTurn();
}

function newGame(sd?: number) {
  nouvellePartie();
  seed = sd || (Date.now() % 100000) + 1; poserHeure(heurePartie(seed)); poserSaison(saisonPartie(seed)); // une heure fixe par bataille (Hervé, 22/12/2026)
  g = S.newGame({ seed, terrain: terrainOn, size: boardSize, shape: boardShape });
  g.kanabo = kanabo; g.rules = { renfort };
  clan = []; placing = null; sel = null; busy = false; log = []; arena = null; queue = [];
  if (campBattle) { campBattle = false; loadSettings(); }
  $('modal').hidden = true; render();
}

// ---------- plateau ----------
const TNAME: Record<TerrainKey, string> = { plaine: 'Plaine', bambou: 'Bambouseraie', colline: 'Colline', riziere: 'Marais' };
const PATTERNS = `<defs>
  <pattern id="tp-plaine" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M2 8 l1.5 -4 M7 6 l1 -3 M10 9 l1.4 -3" stroke="#00000030" stroke-width="1"/></pattern>
  <pattern id="tp-bambou" width="7" height="12" patternUnits="userSpaceOnUse"><line x1="2" y1="0" x2="2" y2="12" stroke="#2e3722" stroke-width="1.4"/><line x1="5.5" y1="3" x2="5.5" y2="12" stroke="#3b462c" stroke-width="1"/></pattern>
  <pattern id="tp-colline" width="16" height="14" patternUnits="userSpaceOnUse"><path d="M0 11 Q8 3 16 11" stroke="#5c4c30" fill="none" stroke-width="1.2"/></pattern>
  <pattern id="tp-riziere" width="14" height="7" patternUnits="userSpaceOnUse"><line x1="0" y1="5" x2="14" y2="5" stroke="#d6dedb" stroke-opacity=".35" stroke-width="1"/><path d="M4 4 l-1 -3 M4 4 l1 -3" stroke="#3f4b34" stroke-width=".9"/></pattern>
</defs>`;

function want3d() { return viewMode === '3d' && !b3dFailed; }
/** Charge le relief 3D à part (Three.js) : l'écran d'accueil s'affiche tout de suite en 2D, puis passe en relief. */
function ensure3d() {
  if (b3d || b3dLoading || !want3d()) return;
  b3dLoading = true;
  // plateau et arène en relief arrivent ensemble (même bibliothèque) ; si l'un perd la 3D, les deux repassent en 2D
  Promise.all([import('./ui/board3d'), import('./ui/arena3d')]).then(([M, MA]) => {
    if (!M.webglOk()) throw new Error('WebGL indisponible');
    const lost = () => { b3dFailed = true; b3d = null; a3d = null; window.kenbu3d = null; window.kenbuArena3d = null; render(); };
    b3d = new M.Board3D($('board3d') as HTMLCanvasElement, p => (p.mark ? boardPick(null, p.mark) : boardPick(p.unitId, p.cell)), { fast: () => !!window.kenbuFast, onLost: lost, onView: z => { if (!arena) $('overview').hidden = !z; } });
    a3d = new MA.Arena3D($('arena3d') as HTMLCanvasElement, p => arenaPick(p.id, p.cell, p.near), { fast: () => !!window.kenbuFast, onLost: lost, onView: z => { if (arena) $('overview').hidden = !z; }, onImpact: () => setTimeout(() => { if (arena) render(); }), onHover: arenaTip });
    window.kenbu3d = b3d; window.kenbuArena3d = a3d; b3dLoading = false; render();
  }).catch(() => { b3dFailed = true; b3dLoading = false; render(); });
}
const bowR = (t: TerrainKey) => Arena.bowRange({ terrain: t } as ArenaState);
// Effets des terrains, affichés en touchant la légende (sans menu de plus) : ligne Plateau + ligne Combat.
let terrInfo: TerrainKey | null = null;
function legendHtml() {
  // légende repliée (pastilles) : toucher un terrain affiche ses effets, retoucher les masque
  const SHORT: Record<TerrainKey, string> = { plaine: 'Plaine', bambou: 'Bambous', colline: 'Colline', riziere: 'Marais' };
  // sur téléphone la légende est repliée derrière un bouton « Terrains » (demande d'Hervé) ; sur PC elle reste ouverte
  $('legend').classList.toggle('open', legendOpen);
  return `<button class="lgtog" id="lgTog" aria-expanded="${legendOpen}">Terrains <span aria-hidden="true">${legendOpen ? '▴' : '▾'}</span></button>` + (['plaine', 'bambou', 'colline', 'riziere'] as TerrainKey[]).map(t => `<button class="lg ${terrInfo === t ? 'on' : ''}" data-terr="${t}" aria-expanded="${terrInfo === t}" title="${SHORT[t]} : touche pour voir les effets"><span class="tpic" style="color:var(--${t})">${terrainPicto(t, 17)}</span>${SHORT[t]}</button>`).join('')
    + `<span><i style="border:3px solid var(--bengara);background:none"></i>Ta zone</span><span>${shieldIcon()}Défense</span>`
    + `<p class="tinfo">${terrInfo ? `<b>${TNAME[terrInfo]}</b><br><b class="tl">Plateau</b> ${terrainPlateau(terrInfo)}<br><b class="tl">Combat</b> ${terrainCombat(terrInfo)}` : ''}</p>`;
}
$('frise').addEventListener('click', e => {
  if ((e.target as Element).closest('#jPill')) { journalOpen = true; render(); return; }
  if (!arena || !(e.target as Element).closest('#aTerr')) return;
  arenaTerrOpen = !arenaTerrOpen; render();
});
let legendOpen = false;
$('legend').addEventListener('click', e => {
  if ((e.target as Element).closest('#lgTog')) { legendOpen = !legendOpen; if (!legendOpen) terrInfo = null; $('legend').innerHTML = legendHtml(); return; }
  const b = (e.target as Element).closest<HTMLButtonElement>('button[data-terr]'); if (!b) return;
  const t = b.dataset.terr as TerrainKey;
  terrInfo = terrInfo === t ? null : t;
  $('legend').innerHTML = legendHtml();
});
function reachNow() {
  if (sel && g.phase === 'play' && !busy) { const u = g.units.find(x => x.id === sel); if (u) return S.reachable(g, u); }
  return new Map<string, S.Dest>();
}
let viewTurn = -1;
function drawBoard() {
  ensure3d();
  const use = !!b3d && want3d();
  $('boardwrap').classList.toggle('v3d', use);
  if (b3d) b3d.setVisible(use);
  if (!use || !b3d) return drawBoard2D();
  S.useGame(g);
  $('boardwrap').classList.toggle('long', S.shape() === 'allonge'); // plateau allongé vu depuis la zone rouge : plus profond que large
  $('legend').hidden = false; $('legend').innerHTML = legendHtml();
  const marks: BoardView['marks'] = [];
  if (g.phase === 'placement' && placing && placing.length) S.CELLS.forEach(c => { if (S.zoneOf(c.q, c.r) === 0 && !S.unitsAt(g, c.q, c.r).length) marks.push({ q: c.q, r: c.r, spot: true }); });
  reachNow().forEach(d => marks.push({ q: d.q, r: d.r, cost: d.cost, attack: d.attack }));
  const groups: Record<string, Unit[]> = {};
  g.units.forEach(u => { (groups[S.key(u.q, u.r)] = groups[S.key(u.q, u.r)] || []).push(u); });
  const pawns: BoardView['pawns'] = [];
  Object.values(groups).forEach(list => list.forEach((u, i) => pawns.push({ id: u.id, owner: u.owner, type: u.type, q: u.q, r: u.r, guard: S.guarded(u), level: S.level(u.xp), slot: i, of: list.length, weapon: u.owner === 0 || u.revealed ? u.weapon : undefined })));
  if (g.turnCount !== viewTurn) { viewTurn = g.turnCount; b3d.overview(false); } // chaque nouveau tour repart de la vue d'ensemble (demande d'Hervé), en gardant l'angle choisi par le joueur
  b3d.update({ terrainKey: `${saisonOn()}|${g.seed}|${g.size}|${g.shape || 'hex'}|${g.terrainOn}|${g.objective?.kind || ''}`, radius: S.radius(), shape: g.shape || 'hex', cells: S.CELLS.slice(), terrain: g.terrain, zone: S.zoneOf, pawns, sel, marks, ...(g.objective ? { goal: { cells: g.objective.cells.map(cellOf), kanji: GOAL[g.objective.kind].kanji } } : {}) });
}

const cellOf = (k: string): S.Hex => { const [q, r] = k.split(',').map(Number); return { q, r }; };
function drawBoard2D() {
  const svg = $('board'); $('legend').hidden = false;
  S.useGame(g);
  // cadre ajusté aux cases (hexagone régulier ou allongé)
  const xs = S.CELLS.map(c => px(c).x), ys = S.CELLS.map(c => px(c).y);
  const minX = Math.min(...xs) - SZ * SQ / 2 - 6, minY = Math.min(...ys) - SZ - 6, maxX = Math.max(...xs) + SZ * SQ / 2 + 6, maxY = Math.max(...ys) + SZ + 6;
  svg.setAttribute('viewBox', `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);
  const reach = reachNow();
  let h = PATTERNS;
  S.CELLS.forEach(c => {
    const p = px(c), z = S.zoneOf(c.q, c.r), t = g.terrain[S.key(c.q, c.r)];
    h += `<polygon class="hex ${z >= 0 ? 'zone' + z : ''}" data-q="${c.q}" data-r="${c.r}" points="${hexPts(p.x, p.y, SZ - 1.6)}" fill="var(--${t})"/>`;
    h += `<polygon points="${hexPts(p.x, p.y, SZ - 3)}" fill="url(#tp-${t})" pointer-events="none"/>`;
    if (g.phase === 'placement' && z === 0 && placing && placing.length && !S.unitsAt(g, c.q, c.r).length) h += `<circle class="reach" cx="${p.x}" cy="${p.y}" r="6"/>`;
  });
  g.objective?.cells.forEach((k, i) => { // cases de l'objectif (campagne) : bord rouge, kanji sur la case du milieu
    const p = px(cellOf(k)), o = g.objective!;
    h += `<polygon class="hex goal" data-q="${cellOf(k).q}" data-r="${cellOf(k).r}" points="${hexPts(p.x, p.y, SZ - 3)}" fill="#c3362b" fill-opacity=".16"/>`;
    if (i === Math.floor((o.cells.length - 1) / 2)) h += `<text class="goalkj" x="${p.x}" y="${p.y - SZ * 0.45}">${GOAL[o.kind].kanji}</text>`;
  });
  reach.forEach(d => {
    const p = px(d);
    if (d.attack) h += `<circle class="atk" cx="${p.x}" cy="${p.y}" r="${SZ - 5}"/>`;
    else h += `<circle class="reach" cx="${p.x}" cy="${p.y}" r="10"/><text class="cost" x="${p.x}" y="${p.y}">${d.cost}</text>`;
  });
  const groups: Record<string, Unit[]> = {};
  g.units.forEach(u => { (groups[S.key(u.q, u.r)] = groups[S.key(u.q, u.r)] || []).push(u); });
  Object.values(groups).forEach(list => list.forEach((u, i) => {
    const p = px(u), n = list.length, off = n > 1 ? (i - (n - 1) / 2) * 13 : 0, r = n > 1 ? 12 : 18;
    const lv = S.level(u.xp);
    h += `<g class="unit" data-id="${u.id}" style="transform:translate(${p.x + off}px,${p.y + (n > 1 ? off * 0.4 : 0)}px)">`
      + `<circle class="hit" r="${r + 3}"/>`
      + (sel === u.id ? `<circle class="sel" r="${r + 6}"/>` : '')
      + token(u.type, u.owner, r)
      + topMarks(r, lv - 1, S.guarded(u))
      + `</g>`;
  }));
  svg.innerHTML = h;
  $('legend').innerHTML = legendHtml();
}

$('board').addEventListener('click', e => {
  if (busy) return;
  if (arena) { const t = e.target as Element, fe = t.closest<SVGElement>('.afig'), ce = t.closest<SVGElement>('.acell');
    arenaPick(fe ? +fe.dataset.id! : null, ce ? { x: +ce.dataset.x!, y: +ce.dataset.y! } : null); return; }
  const tg = e.target as Element;
  const ue = tg.closest<SVGElement>('.unit'), he = tg.closest<SVGElement>('.hex');
  boardPick(ue ? +ue.dataset.id! : null, he ? { q: +he.dataset.q!, r: +he.dataset.r! } : null);
});

/** Toucher le plateau (2D ou 3D) : même décision dans les deux vues. */
function boardPick(unitId: number | null, cell: S.Hex | null) {
  if (busy || arena) return;
  const a = decide(g, sel, unitId, cell);
  if (a.kind === 'place') {
    if (placing && placing.length) {
      try { S.addUnit(g, 0, placing[0].type, placing[0].weapon, a.q, a.r, { name: placing[0].name, portrait: placing[0].portrait, xp: placing[0].xp, wounds: placing[0].wounds, cid: placing[0].cid, kit: placing[0].kit }); placing.shift(); } catch { /* case invalide : on ignore */ }
      render();
    }
  } else if (a.kind === 'move') {
    const u = g.units.find(x => x.id === a.id)!;
    logMarks.push(log.length); history.push(S.clone(g)); // « Annuler » défait ce déplacement seulement (et efface sa ligne du journal)
    S.move(g, a.id, a.q, a.r);
    addLog(`${capF(S.unitLabel(u))} avance de ${a.cost} point${a.cost > 1 ? 's' : ''}` + (a.attack ? ' et attaque !' : '.'));
    if (a.attack || g.movesLeft === 0) sel = null;
    render();
    if (a.attack) jouer('P3', { dans: boardWalkLeft() });
  } else if (a.kind === 'select') { sel = a.id; if (a.id !== null) jouer('P1'); render(); }
}

/** Étiquette du pion survolé dans l'arène (PC) : une fine ligne avec chevrons de rang, arme et étoiles, sans nom ni PV (Hervé, 21/12/2026). Posée au-dessus de sa tête. */
let tipSig = '';
function arenaTip(id: number | null, x: number, y: number) {
  const el = $('figtip'), f = arena && id !== null ? Arena.fighter(arena.A, id) : null;
  el.hidden = !f; if (!f) { tipSig = ''; return; }
  const st = (f.level || 1) - 1, abr = SABRES[f.weapon], sig = [f.id, f.weapon, st].join();
  if (sig !== tipSig) { tipSig = sig; el.classList.toggle('p1', f.owner === 1);
    el.innerHTML = `${rankIcon(f.type, 9)}<span class="arme" title="${S.WEAPONS[f.weapon].name}">${weaponPicto(f.weapon, 14)}${abr ? `<small>${abr}</small>` : ''}</span>${st ? `<span class="st" aria-label="${st} étoile${st > 1 ? 's' : ''}">${'★'.repeat(st)}</span>` : ''}`; }
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))) + 'px';
  el.style.top = Math.round(Math.max(4, y - h - 3)) + 'px';
}
// Alt tenue dans l'arène : repères de tous les pions (preventDefault : sinon Alt ouvre le menu du navigateur sous Windows)
document.addEventListener('keydown', e => { if (e.key === 'Alt' && arena && a3d?.bigView()) { e.preventDefault(); a3d.showAllMarks(true); } });
document.addEventListener('keyup', e => { if (e.key === 'Alt' && arena) { e.preventDefault(); a3d?.showAllMarks(false); } });
window.addEventListener('blur', () => a3d?.showAllMarks(false));

let arenaFocus: number | null = null, focusFor: number | null = null; // pion dont la fiche est mise en avant (touché sur l'arène ou dans les fiches)
/** Toucher l'arène (2D ou relief) : un pion (attaquer une cible, sinon voir sa fiche) ou une case (s'y déplacer). */
function arenaPick(id: number | null, cell: { x: number; y: number } | null, near: number | null = null) {
  if (!arena || busy) return;
  const A = arena.A;
  const f = arena.done || A.winner ? null : Arena.fighter(A, A.active);
  const mine = !!f && f.owner === 0 && !busy;
  // ordre (remarque d'Hervé : en 3D, un pion peut cacher une case) : cible touchée > case dorée sous le doigt > cible sur la case > examiner le pion
  const targets = mine ? Arena.targets(A, f!) : [];
  const attack = (tid: number) => { Arena.doAttack(A, tid); arena!.prev = null; arenaFocus = null; render(); arenaTick(); };
  if (id !== null && targets.some(x => x.id === id)) { attack(id); return; }
  if (mine && cell && !A.moved && Arena.reach(A, f!).has(cell.x + ',' + cell.y)) { arena.prev = { x: f!.x, y: f!.y }; Arena.doMove(A, cell.x, cell.y); arenaFocus = null; render(); return; }
  const onCell = cell ? targets.find(t => { const o = Arena.fighter(A, t.id); return !!o && o.x === cell.x && o.y === cell.y; }) : undefined;
  if (onCell) { attack(onCell.id); return; }
  // rien d'exact sous la souris, mais elle est dans la silhouette d'un pion (entre un bras et le corps, par exemple) : c'est lui, comme pour l'étiquette au survol
  if (id === null && near !== null && targets.some(x => x.id === near)) { attack(near); return; }
  const who = id ?? near; if (who !== null) examine(who);
}
/** Pion touché dans l'arène ou dans la frise : sa fiche, et la caméra glisse vers lui ; le toucher encore revient au pion qui joue (ou ramène la vue sur lui si elle a été déplacée depuis). */
function examine(id: number) {
  const cam = a3d && want3d() && Arena.fighter(arena!.A, id)!.hp > 0 ? a3d : null, close = arenaFocus === id && (!cam || !cam.follows || cam.isOn(id));
  arenaFocus = close ? null : id; render(); if (!close) { cam?.focusOn(id); render(); }
}

// ---------- panneau ----------
function unitCard(u: Unit | null | undefined) {
  if (!u) return `<div class="card ucard"><h3>Sélection</h3><p class="muted" style="margin:0">Touche un de tes pions pour voir où il peut aller (le chiffre = points de mouvement), ou un pion adverse pour l'examiner.</p></div>`;
  const known = u.owner === 0 || u.revealed;
  const st = S.stats({ ...u, weapon: known ? u.weapon : 'katana' }, g.terrain[S.key(u.q, u.r)]);
  const w = known ? S.WEAPONS[u.weapon].name : 'Arme inconnue';
  return `<div class="card ucard"><div class="row" style="border:0;padding:0">${portraitHtml(u, 56)}<div class="nm"><h3>${esc(u.name || S.TYPES[u.type].name)}</h3><span class="utype">${rankIcon(u.type)}${S.TYPES[u.type].long}<span class="muted"> · ${kamonIcon(u.owner, 15)}${CLAN_NAME[u.owner]}${u.owner === 1 ? ' (IA)' : ''}</span></span><span class="muted">${esc(w)} · niveau ${S.level(u.xp)} (${u.xp} XP)</span></div></div>
    <div class="stats"><div><b>${st.hp}</b><span>${statPicto('hp', 12)}PV</span></div><div><b>${st.att}</b><span>${statPicto('att', 12)}Att</span></div><div><b>${st.def}</b><span>${statPicto('def', 12)}Déf</span></div><div><b>${known ? st.dmg : '?'}</b><span>${statPicto('dmg', 12)}Dég</span></div><div><b>${known ? st.init : '?'}</b><span>${statPicto('init', 12)}Init</span></div></div>
    <p class="muted" style="margin:0">${S.guarded(u) ? 'Bonus de défense actif (+1 Déf) : n\'a jamais quitté sa zone.' : 'Pas de bonus de défense.'} Terrain : ${S.TERRAINS[g.terrain[S.key(u.q, u.r)]].name}.</p></div>`;
}

/** « Nouvelle partie » choisi sur l'écran d'accueil : on ne repropose pas de reprendre la partie (Hervé, 21/12/2026 : doublon). */
let newChosen = false;
function resumeCard() {
  const s = readSave(); if (!s || newChosen) return '';
  const d = new Date(s.date);
  return `<div class="card resume"><h3>Partie en cours</h3><p class="muted" style="margin:0">Sauvegardée le ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · tour ${Math.floor(s.g.turnCount / 2) + 1}.</p>
    <div class="btns"><button class="primary" id="resume">Reprendre la partie</button><button id="dropSave">Abandonner</button></div></div>`;
}

/** Noms et portraits du clan en cours de composition (tirés au hasard, sans doublon). */
let nameMsg = '';
function nameClan() { Names.fillIdentities(clan, S.rng((Date.now() % 99991) + clan.length + 1)); }
function renameEntry(i: number, raw: string) {
  const c = clan[i]; if (!c) return;
  const n = Names.cleanName(raw);
  if (!n) nameMsg = `« ${raw.trim()} » : un nom doit avoir de 3 à ${Names.NAME_MAX} lettres, sans chiffre ni espace.`;
  else if (clan.some((o, j) => j !== i && o.name && o.name.toLowerCase() === n.toLowerCase())) nameMsg = `${n} est déjà pris dans ton clan.`;
  else { c.name = n; nameMsg = ''; }
  render();
}

// options de départ (terrains, vue, combats) repliées sous le clan (choix d'Hervé) ; ouvertes ou fermées, elles le restent d'un affichage à l'autre
let optsOpen = false;
document.addEventListener('toggle', e => { const t = e.target as HTMLDetailsElement; if (t.id === 'opts') optsOpen = t.open;
  if (t.id === 'logBox') { logOpen = t.open; const ol = t.querySelector<HTMLElement>('#log'); if (ol && t.open) ol.scrollTop = ol.scrollHeight; } }, true);
$('journal').addEventListener('click', e => { if ((e.target as Element).closest('[data-jclose]')) { journalOpen = false; render(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && journalOpen) { journalOpen = false; render(); } });
// corbeille du bouton « Retirer ce pion » : rond, sans fond, pour ne pas ressembler aux cases d'armes (remarque d'Hervé le 15/12/2026)
const TRASH = '<svg class="trash" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v5M9.4 6.5v5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function setupPanel() {
  const pts = S.clanCost(clan.map(c => c.type));
  if (campSetup) return campSetupPanel(pts);
  if (campPage()) return partiePage(pts);
  const adds = S.TYPE_KEYS.map(t => `<button data-add="${t}" ${pts + S.TYPES[t].cost > 6 ? 'disabled' : ''}><span class="rk">${rankIcon(t, 12)}</span><span class="at"><span class="an">+ ${S.TYPES[t].name}</span><span class="ap">${banIcon(11)} ${bannieres(S.TYPES[t].cost)}</span></span></button>`).join('');
  const big = pcWide();
  const units = clan.map((c, i) => `<div class="urow">${portraitHtml({ ...c, owner: 0 }, big ? 48 : 40)}<span class="uname"><span class="nmw"><input class="nmin" data-nm="${i}" value="${esc(c.name || '')}" maxlength="${Names.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Nom du ${S.TYPES[c.type].name.toLowerCase()} (3 à 6 lettres)"><em class="pen" aria-hidden="true">✎</em></span><span class="utype"><i class="rk">${rankIcon(c.type, 11)}</i>${S.TYPES[c.type].long}</span></span>
    <span class="uwpn"><span class="chips" role="radiogroup" aria-label="Arme du ${S.TYPES[c.type].name}">${S.WEAPON_KEYS.map(k => `<button class="chip ${c.weapon === k ? 'on' : ''}" data-wc="${i}:${k}" role="radio" aria-checked="${c.weapon === k}" title="${S.WEAPONS[k].name}" aria-label="${S.WEAPONS[k].name}">${weaponPicto(k, 24)}</button>`).join('')}</span>
    <span class="uart">${weaponImg(c.weapon, S.WEAPONS[c.weapon].name)}</span></span><button class="del" data-del="${i}" aria-label="Retirer ce pion" title="Retirer ce pion">${TRASH}</button></div>`).join('');
  // fenêtre « Nouvelle partie » (maquette B choisie par Hervé le 21/12/2026) : 1. ton adversaire, en trois tuiles avec une phrase sur le niveau choisi, puis 2. ton clan
  const tile = (l: S.AiLevel, n: number) => `<button class="lvb ${aiLevel === l ? 'on' : ''}" data-lvl="${l}" role="radio" aria-checked="${aiLevel === l}"><span class="lvd" aria-hidden="true">${[1, 2, 3].map(k => `<em class="${k <= n ? 'f' : ''}">${k <= n ? '●' : '○'}</em>`).join('')}</span><b>${AI_NAMES[l]}</b></button>`;
  return resumeCard() + `<div class="card clan"><h2 class="ngt">Nouvelle partie</h2>
    <div class="csec"><b>1</b>Ton adversaire</div>
    <div class="lvl" role="radiogroup" aria-label="Difficulté de l'adversaire">${S.AI_LEVELS.map((l, i) => tile(l, i + 1)).join('')}</div>
    <p class="lvx" id="lvx">${AI_DESC[aiLevel]}</p>
    <div class="status csrow"><span class="csec"><b>2</b>Ton clan</span><span class="pts ${pts === 6 ? 'ok' : ''}">${banIcon(16)} ${pts} / 6 <small>bannières</small></span></div>
    <div class="btns adds" style="margin-top:8px">${adds}</div>
    ${units || '<p class="muted" style="margin:8px 0 0">Ajoute des troupes pour lever exactement 6 bannières.</p>'}
    ${nameMsg ? `<p class="warn" role="alert" style="margin:6px 0 0">${esc(nameMsg)}</p>` : ''}
    ${clan.length ? '<p class="muted" style="margin:6px 0 0">L\'IA ne verra une arme qu\'après un premier combat contre ce pion.</p>' : ''}
    <div class="btns" style="margin-top:10px"><button class="primary" id="toPlace" ${pts === 6 ? '' : 'disabled'}>Placer mes pions</button><button id="randClan">Clan au hasard</button></div>
    <details class="opts" id="opts" ${optsOpen ? 'open' : ''}><summary>Options</summary><label class="tog"><input type="checkbox" id="terr" ${terrainOn ? 'checked' : ''}> Terrains activés</label>${settings(false)}</details></div>`;
}

/** PC : la fenêtre « Nouvelle campagne » remplit l'écran, sans champ de bataille derrière (Hervé, 22/12/2026 : « aucun intérêt de voir ce décor »). */
const campPage = () => matchMedia('(min-width:1100px) and (min-height:600px)').matches;
/** Ligne de choix sur un filet, sans boîtes : le choix fait se lit en sépia plein (design system). */
const choix = (label: string, items: { attr: string; on: boolean; t: string }[]) => `<div class="dopt" role="radiogroup" aria-label="${label}">${items.map(i => `<button class="${i.on ? 'on' : ''}" ${i.attr} role="radio" aria-checked="${i.on}">${i.t}</button>`).join('')}</div>`;
const choixNiveau = () => choix('Difficulté de l\'adversaire', S.AI_LEVELS.map((l, n) => ({ attr: `data-lvl="${l}"`, on: aiLevel === l, t: `<span class="lvd" aria-hidden="true">${[0, 1, 2].map(k => `<em class="${k <= n ? 'f' : ''}">${k <= n ? '●' : '○'}</em>`).join('')}</span>${AI_NAMES[l]}` })));
/** Rangée de bannières : les pleines à la couleur du clan, les `vides` dernières en contour pâle. */
const rangBans = (n: number, h: number, vides = 0) => `<span class="bans" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i >= n - vides ? 'v' : ''}">${banIcon(h)}</i>`).join('')}</span>`;
/** Fenêtres de départ sur PC, en une seule grande page : réglages à gauche, clan à droite.
 *  « Six places fixes » (maquette A choisie par Hervé le 22/12/2026) : chaque troupe a la même taille quel que soit leur nombre, et la ligne « Recruter » ne bouge jamais. */
function departPage(o: { titre: string; gauche: string; cap: number; seigneur: boolean; vide: string; manque: string; pied: string }) {
  const pts = S.clanCost(clan.map(c => c.type)), reste = Math.max(0, o.cap - pts), lord = o.seigneur ? clan.findIndex(c => c.type === 'roi') : -1;
  const pions = clan.map((c, i) => { const T = S.TYPES[c.type], W = S.WEAPONS[c.weapon].name; return `<div class="dpion"><span class="dpor">${portraitHtml({ ...c, owner: 0 }, 120, false, true)}</span><div class="dinf">
    <div class="did"><input class="nmin" data-nm="${i}" value="${esc(c.name || '')}" maxlength="${Names.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" title="Changer le nom" aria-label="Nom du ${T.name.toLowerCase()} (3 à 6 lettres)">
      <span class="drang">${rankIcon(c.type, 13)}${i === lord ? '<span class="seig">Ton seigneur <em>★</em></span>' : T.name}</span></div>
    <div class="darmes" role="radiogroup" aria-label="Arme du ${T.name}">${S.WEAPON_KEYS.map(k => `<button class="${c.weapon === k ? 'on' : ''}" data-wc="${i}:${k}" role="radio" aria-checked="${c.weapon === k}" title="${S.WEAPONS[k].name}" aria-label="${S.WEAPONS[k].name}">${weaponPicto(k, 24)}</button>`).join('')}</div>
    <div class="darme"><span class="vue">${weaponImg(c.weapon, '')}</span>${W}</div></div>
    <button class="dret" data-del="${i}" aria-label="Retirer ce pion" title="Retirer ce pion">${TRASH}</button></div>`; }).join('');
  const libres = Array.from({ length: reste }, (_, i) => `<div class="dpion libre"><span class="dpor"></span><span class="lt">${i ? '' : clan.length ? 'Place libre' : o.vide}</span></div>`).join('');
  const recruter = `<div class="drec"><span class="rt">${reste ? 'Recruter' : 'Clan complet'}</span>${S.TYPE_KEYS.map(t => { const n = S.TYPES[t].cost; return `<button data-add="${t}" ${n > reste ? `disabled title="${reste ? 'Il ne reste pas assez de bannières' : 'Clan complet'}"` : ''} aria-label="Ajouter : ${S.TYPES[t].name}, ${bannieres(n)}">${rankIcon(t, 15)}<span>${S.TYPES[t].name}</span>${rangBans(n, 18)}</button>`; }).join('')}</div>`;
  const manque = nameMsg || o.manque;
  return `<div class="depart" role="dialog" aria-modal="true" aria-label="${o.titre}"><div class="dfond"></div><div class="dpage">
    <div class="dreg"><h2>${o.titre}</h2>${o.gauche}</div>
    <div class="dclan"><div class="dtete"><h3>${kamonIcon(0, 26)}Ton clan</h3><span class="dban">${rangBans(o.cap, 24, reste)}<span>${pts} / ${o.cap} <small>bannières</small></span></span></div>
      ${recruter}<div class="dgrille">${pions}${libres}</div></div>
    <div class="dpied">${manque ? `<span class="manque" role="alert">${esc(manque)}</span>` : ''}${o.pied}</div></div></div>`;
}
function campSetupPage(pts: number) {
  const cap = Camp.capFor(0), lord = clan.some(c => c.type === 'roi'), ok = lord && pts <= cap;
  const mode = choix('Mode de campagne', (['normal', 'honneur'] as const).map(m => ({ attr: `data-cmode="${m}"`, on: campMode === m, t: m === 'normal' ? 'Normal' : 'Honneur' })));
  return departPage({ titre: 'Nouvelle campagne', cap, seigneur: true, vide: 'Choisis un daimyō, ton seigneur, puis ses troupes.', manque: clan.length && !lord ? 'Il faut un daimyō pour mener la campagne.' : '',
    gauche: `<p>${Camp.STEPS} étapes jusqu'au château d'Ōmi. Ton clan garde son expérience et ses blessures. Si ton seigneur meurt, la campagne s'achève.</p>
      <img class="dchat" src="${imgOmi}" alt="">
      <h3>${kamonIcon(1, 24)}Ton adversaire</h3>${choixNiveau()}<p class="petit">${AI_DESC[aiLevel]}</p>
      <h3>Mode</h3>${mode}<p class="petit">${CAMP_MODE[campMode]}</p>`,
    pied: `<button id="campBack">Retour</button><button id="toCamp" ${ok ? '' : 'disabled'}>Partir en campagne</button>` });
}
/** « Nouvelle partie » sur PC : la même page que la campagne (style commun des fenêtres, Hervé, 22/12/2026). */
function partiePage(pts: number) {
  const s = newChosen ? null : readSave(), reste = 6 - pts;
  const reprise = s ? `<div class="dreprise"><h3>Partie en cours</h3><p>Tour ${Math.floor(s.g.turnCount / 2) + 1}, sauvegardée le ${new Date(s.date).toLocaleDateString('fr-FR')}.</p><button id="resume">Reprendre la partie</button><button id="dropSave">Abandonner</button></div>` : '';
  return departPage({ titre: 'Nouvelle partie', cap: 6, seigneur: false, vide: 'Choisis tes troupes, pour 6 bannières.', manque: clan.length && reste > 0 ? `Il te reste ${bannieres(reste)} à lever.` : '',
    gauche: `<p>Une bataille contre un clan rival. Il ne verra l'arme d'un pion qu'après l'avoir combattu.</p>${reprise || `<img class="dchat" src="${imgBataille}" alt="">`}
      <h3>${kamonIcon(1, 24)}Ton adversaire</h3>${choixNiveau()}<p class="petit" id="lvx">${AI_DESC[aiLevel]}</p>
      <h3>Terrains</h3>${choix('Terrains', [{ attr: 'data-regle="terr:oui"', on: terrainOn, t: 'Variés' }, { attr: 'data-regle="terr:non"', on: !terrainOn, t: 'Plaine seulement' }])}
      <h3>Combats</h3>${choixCombat()}`,
    pied: `<button id="campBack">Retour</button><button id="randClan">Clan au hasard</button><button id="toPlace" ${pts === 6 ? '' : 'disabled'}>Placer mes pions</button>` });
}
const CAMP_MODE = { normal: 'Une bataille perdue peut être recommencée une fois.', honneur: 'Aucun retour en arrière : chaque défaite compte.' };
matchMedia('(min-width:1100px) and (min-height:600px)').addEventListener('change', () => { if (campSetup || g.phase === 'setup') render(); });

/** Composition d'un clan de campagne : adversaire, mode Normal ou Honneur, puis un clan de 6 bannières au plus avec un daimyō, le seigneur. */
function campSetupPanel(pts: number) {
  if (campPage()) return campSetupPage(pts);
  const tile = (l: S.AiLevel, n: number) => `<button class="lvb ${aiLevel === l ? 'on' : ''}" data-lvl="${l}" role="radio" aria-checked="${aiLevel === l}"><span class="lvd" aria-hidden="true">${[1, 2, 3].map(k => `<em class="${k <= n ? 'f' : ''}">${k <= n ? '●' : '○'}</em>`).join('')}</span><b>${AI_NAMES[l]}</b></button>`;
  const mode = (m: 'normal' | 'honneur', t: string) => `<button class="lvb ${campMode === m ? 'on' : ''}" data-cmode="${m}" role="radio" aria-checked="${campMode === m}"><b>${t}</b></button>`;
  const hasLord = clan.some(c => c.type === 'roi'), ok = hasLord && pts > 0 && pts <= Camp.capFor(0);
  const adds = S.TYPE_KEYS.map(t => `<button data-add="${t}" ${pts + S.TYPES[t].cost > Camp.capFor(0) ? 'disabled' : ''}><span class="rk">${rankIcon(t, 12)}</span><span class="at"><span class="an">+ ${S.TYPES[t].name}</span><span class="ap">${banIcon(11)} ${bannieres(S.TYPES[t].cost)}</span></span></button>`).join('');
  const big = pcWide();
  const units = clan.map((c, i) => `<div class="urow">${portraitHtml({ ...c, owner: 0 }, big ? 48 : 40)}<span class="uname"><span class="nmw"><input class="nmin" data-nm="${i}" value="${esc(c.name || '')}" maxlength="${Names.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Nom du ${S.TYPES[c.type].name.toLowerCase()} (3 à 6 lettres)"><em class="pen" aria-hidden="true">✎</em></span><span class="utype"><i class="rk">${rankIcon(c.type, 11)}</i>${S.TYPES[c.type].long}${i === clan.findIndex(x => x.type === 'roi') ? ' ★' : ''}</span></span>
    <span class="uwpn"><span class="chips" role="radiogroup" aria-label="Arme du ${S.TYPES[c.type].name}">${S.WEAPON_KEYS.map(k => `<button class="chip ${c.weapon === k ? 'on' : ''}" data-wc="${i}:${k}" role="radio" aria-checked="${c.weapon === k}" title="${S.WEAPONS[k].name}" aria-label="${S.WEAPONS[k].name}">${weaponPicto(k, 24)}</button>`).join('')}</span>
    <span class="uart">${weaponImg(c.weapon, S.WEAPONS[c.weapon].name)}</span></span><button class="del" data-del="${i}" aria-label="Retirer ce pion" title="Retirer ce pion">${TRASH}</button></div>`).join('');
  return `<div class="card clan"><h2 class="ngt">Nouvelle campagne</h2>
    <p class="muted" style="margin:0 0 6px">${Camp.STEPS} étapes à travers les provinces, jusqu'au château d'Ōmi. Ton clan garde son expérience et ses blessures d'une bataille à l'autre. Si ton seigneur meurt, la campagne s'achève.</p>
    <div class="csec"><b>1</b>Ton adversaire</div>
    <div class="lvl" role="radiogroup" aria-label="Difficulté de l'adversaire">${S.AI_LEVELS.map((l, i) => tile(l, i + 1)).join('')}</div>
    <div class="csec"><b>2</b>Mode</div>
    <div class="lvl" role="radiogroup" aria-label="Mode de campagne">${mode('normal', 'Normal')}${mode('honneur', 'Honneur')}</div>
    <p class="lvx">${CAMP_MODE[campMode]}</p>
    <div class="status csrow"><span class="csec"><b>3</b>Ton clan</span><span class="pts ${ok ? 'ok' : ''}">${banIcon(16)} ${pts} / ${Camp.capFor(0)} <small>bannières</small></span></div>
    <div class="btns adds" style="margin-top:8px">${adds}</div>
    ${units || '<p class="muted" style="margin:8px 0 0">Ajoute un daimyō, ton seigneur, puis ses troupes.</p>'}
    ${clan.length && !hasLord ? '<p class="warn" style="margin:6px 0 0">Il faut un daimyō pour mener la campagne.</p>' : ''}
    ${nameMsg ? `<p class="warn" role="alert" style="margin:6px 0 0">${esc(nameMsg)}</p>` : ''}
    <div class="btns" style="margin-top:10px"><button class="primary" id="toCamp" ${ok ? '' : 'disabled'}>Partir en campagne</button><button id="campBack">Retour</button></div></div>`;
}

const AI_NAMES: Record<S.AiLevel, string> = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
/** Une phrase par niveau, sous les tuiles de la fenêtre « Nouvelle partie » (aucun niveau ne triche). */
const AI_DESC: Record<S.AiLevel, string> = { facile: 'Place mal ses pions et voit mal les menaces : pour découvrir le jeu.', normal: 'Joue juste, sans tricher : une partie équilibrée.', difficile: 'Prévoit ta réponse et calcule la fin des combats, sans tricher.' };
const volTxt = () => (volumeSons() ? volumeSons() + ' %' : 'Coupés');
const choixCombat = () => choix('Combats', [{ attr: 'data-regle="cmode:arene"', on: combatMode === 'arene', t: 'Dans l\'arène' }, { attr: 'data-regle="cmode:auto"', on: combatMode === 'auto', t: 'Automatiques' }]);
/** Réglages sur PC : les pages du menu « Options » (version A choisie par Hervé, 22/12/2026). */
const DIT_ESSAI: Record<Essai, string> = {
  ok: 'Le jeu vient de jouer un son. Si tu n\'as rien entendu, il est coupé dans Windows : clic droit sur le haut-parleur près de l\'heure, puis « Ouvrir le mélangeur de volume ».',
  coupe: 'Le son est coupé dans les réglages ci-dessus.', fichier: 'Les bruitages n\'ont pas pu être chargés : ferme le jeu et ouvre-le à nouveau.',
  bloque: 'L\'application qui affiche le jeu bloque le son : ouvre le jeu dans ton navigateur.', muet: 'Aucun son ne sort du jeu : ferme-le et ouvre-le à nouveau.' };
let onglet: Onglet = 'son', lettres = { g: /^fr\b/i.test(navigator.language) && !/-(CH|CA)$/i.test(navigator.language) ? 'A' : 'Q', d: 'E' };
function optionsContenu(o: Onglet) {
  const s = optionsSon(), c = commandes;
  if (o === 'son') return ouiNon('Couper tout le son', 'muet', s.muet)
    + `<div class="oli"><div class="olb"><b><label for="volsons">Bruitages</label></b><span>Armes, pas, boutons</span></div><div class="vol"><input type="range" id="volsons" min="0" max="100" step="5" value="${volumeSons()}"><output id="volsonsTxt">${volTxt()}</output></div></div>`
    + ouiNon('Couper le son en arrière-plan', 'fond', s.fondMuet, 'Quand une autre page cache le jeu')
    + '<p class="oessai"><button class="lien" id="sonEssai">Essayer le son</button><span id="sonDit" role="status"></span></p>';
  if (o === 'affichage') return '<h3>Caméra</h3>' + ouiNon('Inverser gauche et droite', 'invx', c.invX, 'Clic droit + glisser, et les touches pour tourner')
    + ouiNon('Inverser haut et bas', 'invy', c.invY, 'Clic droit + glisser, et Ctrl + molette')
    + ligne('Vitesse', 'vitesse', [{ v: 'lente', t: 'Lente' }, { v: 'normale', t: 'Normale' }, { v: 'rapide', t: 'Rapide' }], c.vitesse)
    + '<h3>Image</h3>' + (pleinPossible() ? ouiNon('Plein écran', 'plein', estPlein()) : '')
    + ligne('Plateau', 'vmode', [{ v: '3d', t: 'En relief' }, { v: '2d', t: 'Plan simple' }], viewMode, b3dFailed && viewMode === '3d' ? 'Le relief n\'est pas disponible sur cet ordinateur : plan simple affiché.' : 'Le plan simple convient aux ordinateurs modestes.');
  if (o === 'partie') return `<h3>Adversaire</h3>${choixNiveau()}<p class="petit">${AI_DESC[aiLevel]}</p><h3>Combats</h3>${choixCombat()}<p class="petit">Dans l'arène, tu joues chaque combat toi-même. En automatique, tu n'en vois que le résultat.</p>`;
  if (o === 'raccourcis') return raccourcis(lettres.g, lettres.d);
  return ligne('Langue du jeu', 'langue', [{ v: 'fr', t: 'Français' }], 'fr') + '<p class="petit">Les autres langues viendront avec leur traduction complète.</p>';
}
function showOptions(o: Onglet = onglet) {
  onglet = o; $('modalBody').className = 'card opts';
  $('modalBody').innerHTML = pageOptions(o, optionsContenu(o), 'Retour au menu'); $('modal').hidden = false;
  // les lettres écrites sur le clavier du joueur, quand le navigateur sait les donner
  type Clavier = { getLayoutMap?(): Promise<Map<string, string>> };
  if (o === 'raccourcis') (navigator as { keyboard?: Clavier }).keyboard?.getLayoutMap?.().then(m => {
    const n = { g: (m.get('KeyQ') || lettres.g).toUpperCase(), d: (m.get('KeyE') || lettres.d).toUpperCase() };
    if (n.g + n.d !== lettres.g + lettres.d) { lettres = n; if (onglet === 'raccourcis' && !$('modal').hidden && $('modalBody').classList.contains('opts')) showOptions(); }
  }).catch(() => { /* réponse refusée : lettres d'après la langue */ });
}
/** Version PC (Electron) : pont vers la fenêtre du jeu ; sur le web, plein écran du navigateur quand il est permis. */
const pc = () => window.kenbuPC;
const pleinPossible = () => !!pc() || document.fullscreenEnabled;
const estPlein = () => pc() ? pc()!.estPlein() : !!document.fullscreenElement;
function plein(oui: boolean) {
  if (pc()) pc()!.plein(oui);
  else if (oui) document.documentElement.requestFullscreen().catch(() => showOptions()); else if (document.fullscreenElement) void document.exitFullscreen();
}
document.addEventListener('fullscreenchange', () => { if (!$('modal').hidden && onglet === 'affichage' && $('modalBody').classList.contains('opts')) showOptions(); });
function settings(level = true) {
  return `<label class="tog">Vue du plateau <select id="vmode"><option value="3d" ${viewMode === '3d' ? 'selected' : ''}>Relief 3D</option><option value="2d" ${viewMode === '2d' ? 'selected' : ''}>Plan 2D (plus léger)</option></select></label>`
    + (b3dFailed && viewMode === '3d' ? '<p class="muted" style="margin:0">Le relief 3D n\'est pas disponible sur cet appareil : plan 2D affiché.</p>' : '')
    + `<label class="tog">Combats <select id="cmode"><option value="arene" ${combatMode === 'arene' ? 'selected' : ''}>Arène jouable</option><option value="auto" ${combatMode === 'auto' ? 'selected' : ''}>Résolution automatique</option></select></label>`
    + `<label class="tog">Volume des bruitages <span class="vol"><input type="range" id="volsons" min="0" max="100" step="5" value="${volumeSons()}"><output id="volsonsTxt">${volTxt()}</output></span></label>`
    + (level ? `<label class="tog">Adversaire <select id="ailevel">${S.AI_LEVELS.map(l => `<option value="${l}" ${aiLevel === l ? 'selected' : ''}>${AI_NAMES[l]}</option>`).join('')}</select></label>` : '');
}

/** Placement : file du clan (placés, prochain, suivants), consigne courte et boutons, partagés par le panneau (téléphone) et le bandeau du bas (PC, maquette B choisie par Hervé le 15/12/2026). */
function placeParts() {
  const next = placing && placing[0], done = clan.length - (placing ? placing.length : 0);
  const typeTag = (t: S.UnitType) => `<span class="utype"><i class="rk">${rankIcon(t, 11)}</i>${S.TYPES[t].long}</span>`;
  const wpn = (k: S.WeaponKey) => `<span class="pwpn">${weaponPicto(k, 18)}${S.WEAPONS[k].name}</span>`;
  const queue = `<div class="pqueue">${clan.map((c, i) => `<span class="pq ${i < done ? 'done' : i === done ? 'next' : ''}" title="${esc(c.name || S.TYPES[c.type].name)}">${portraitHtml({ ...c, owner: 0 }, i === done ? 56 : 44)}<small>${esc(c.name || S.TYPES[c.type].name)}</small></span>`).join('')}</div>`;
  const head = next ? `<div class="pnext"><b>À placer : ${esc(next.name || S.TYPES[next.type].name)}</b>${typeTag(next.type)}${wpn(next.weapon)}</div>` : '<div class="pnext"><b>Tous tes pions sont placés.</b></div>';
  const hint = next ? `<p class="phint">Touche une case dorée de ta zone (<b>bord rouge</b>${S.shape() === 'allonge' && !want3d() ? ', à gauche' : ''}). Tant qu'il reste dans sa zone, un pion garde <b>+1 DÉF</b>.</p>` : '<p class="phint">Tu peux encore les retirer, ou commencer la partie.</p>';
  const btns = `<button id="autoPlace" ${next ? '' : 'disabled'}>Placement auto</button><button id="resetPlace" ${g.units.some(u => u.owner === 0) ? '' : 'disabled'}>Retirer mes pions</button><button class="primary${next ? '' : ' ready'}" id="start" ${next ? 'disabled' : ''}>Commencer la partie</button>`;
  return { queue, head, hint, btns, done };
}
function placePanel() {
  const p = placeParts();
  return `<div class="card place"><div class="status" style="justify-content:space-between;flex-wrap:nowrap;gap:8px"><h2 style="margin:0">Place tes pions</h2><span class="pts">${p.done} / ${clan.length}</span></div>
    ${p.queue}${p.head}${p.hint}<div class="btns">${p.btns}</div></div>`;
}
function placeBar(bar: HTMLElement) {
  const p = placeParts();
  const next = placing && placing[0], some = g.units.some(u => u.owner === 0);
  const queue = `<div class="pqueue">${clan.map((c, i) => `<span class="pq ${i < p.done ? 'done' : i === p.done ? 'next' : ''}" title="${esc(c.name || S.TYPES[c.type].name)}">${portraitHtml({ ...c, owner: 0 }, i === p.done ? 88 : 66)}<small>${esc(c.name || S.TYPES[c.type].name)}</small></span>`).join('')}</div>`;
  bar.innerHTML = `<div class="bin">${queue}<div class="pmid">${p.head}${p.hint}</div><i class="bv"></i>${terrChip()}<div class="bact">${next ? '<button id="autoPlace" class="blien">Placement auto</button>' : ''}${some ? picto('resetPlace', ANNULER, 'Retirer mes pions', 'Tu recommences le placement depuis le début.') : ''}${next ? '' : sceau('start', 'Commencer')}</div></div>`;
}

function playPanel() {
  const u = sel ? g.units.find(x => x.id === sel) : null;
  // la carte d'état ne sert plus qu'en fin de partie (choix d'Hervé) : le tour en cours est dit par la barre d'action, le n° de tour par le coin du plateau
  // pendant que la fenêtre de fin est ouverte, pas de carte « Victoire / Défaite » en double derrière
  const end = g.winner === null || !$('modal').hidden ? '' : `<div class="card"><div class="status"><span class="who p${g.winner === 1 ? 1 : 0}">${g.draw ? 'Partie nulle' : g.winner === 0 ? 'Victoire !' : 'Défaite'}</span></div>
    <p class="muted" style="margin:6px 0 0">Partie terminée au tour ${turnNo()}.</p>
    <div class="btns"><button class="primary" id="restart">Nouvelle partie</button></div></div>`;
  return `${end}
    ${g.winner === null || u ? unitCard(u) : ''}
`;
}
/** Journal commun au plateau et à l'arène, dans l'ordre (la dernière action en bas, surlignée) ; chaque combat est regroupé sous sa ligne « Combat (…) ». */
function journalItems(): LogItem[] {
  if (!arena) return log;
  const A = arena.A, c = arena.c;
  return [...log, { h: `Combat en cours (${S.TERRAINS[A.terrain].name}, ${c.att.length} contre ${c.def.length})`, l: A.log.length ? A.log : ['Le combat commence.'] }];
}
function lastAction() {
  if (arena) return arena.A.log[arena.A.log.length - 1] || 'Le combat commence.';
  const x = log[log.length - 1];
  return x === undefined ? '' : typeof x === 'string' ? x : x.h;
}
/** Téléphone : la dernière action sur une ligne, sous le plateau ou l'arène ; un toucher ouvre le journal complet, qui monte du bas (maquette A, 15/12/2026). */
const jPillHtml = () => `<button class="jpill" id="jPill" aria-haspopup="dialog" title="Ouvrir le journal complet"><span class="last">${esc(lastAction())}</span><b aria-hidden="true">▾</b></button>`;
let journalOpen = false;
function journalSheet(show: boolean) {
  const el = $('journal'); el.hidden = !(show && journalOpen);
  if (el.hidden) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="jback" data-jclose="1"></div><div class="card jcard" role="dialog" aria-modal="true" aria-label="Journal"><span class="jgrip" aria-hidden="true"></span><div class="jhead"><h3>Journal</h3><button class="wood" id="jClose" data-jclose="1" aria-label="Fermer le journal">✕</button></div>${logList()}</div>`;
  const ol = el.querySelector<HTMLElement>('#log'); if (ol) ol.scrollTop = ol.scrollHeight;
}
const logList = () => {
  const it = journalItems();
  return `<ol id="log" class="jlog">${it.map((x, i) => typeof x === 'string' ? `<li${i === it.length - 1 ? ' class="last"' : ''}>${esc(x)}</li>`
    : `<li class="jgrp"><b>⚔ ${esc(x.h)}</b><ol>${x.l.map((l, j) => `<li${i === it.length - 1 && j === x.l.length - 1 ? ' class="last"' : ''}>${esc(l)}</li>`).join('')}</ol></li>`).join('')}</ol>`;
};
/** PC : la dernière action du journal, en haut entre « Vue d'ensemble » et les boutons aide/menu ; un clic ouvre le journal complet (idée d'Hervé, 14/12/2026). */
function logTopHtml() {
  return `<details class="logtop" id="logBox" ${logOpen ? 'open' : ''}><summary title="Ouvrir le journal complet" aria-label="Journal : dernière action"><span class="last">${esc(lastAction())}</span></summary>${logList()}</details>`;
}
/** PC en plein écran (paysage) : le journal est replié par défaut (demande d'Hervé), il s'ouvre d'un clic. */
let logOpen = false;
function pcWide() { return document.documentElement.dataset.pc === 'N' && matchMedia('(min-width:1100px) and (min-height:620px)').matches; }

// ---------- barre d'action (toujours sous le pouce sur téléphone, sous le plateau sur PC) ----------
function combatNote() {
  return S.combatsPending(g).map(c => `combat ${c.att.length} contre ${c.def.length}`).join(', ');
}
// icônes dessinées (pas de bibliothèque) : flèche = un déplacement en arrière, double flèche = retour au début du tour
const ico = (d: string) => `<svg class="aico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ARROW1 = ico('M15 5 L8 12 L15 19'), ARROW2 = ico('M12 5 L5 12 L12 19 M19 5 L12 12 L19 19');
const turnNo = () => Math.floor(g.turnCount / 2) + 1;
function turnTag() {
  const el = $('turntag'), show = !arena && g.phase === 'play' && g.winner === null;
  el.hidden = !show; el.textContent = show ? turnTagText(turnNo(), g.calm) : '';
  el.classList.toggle('warn', show && S.DRAW_TURNS - g.calm <= 10);
  // rouleau de l'objectif (campagne), dès le placement ; pas dans l'arène
  const ob = $('objectif'); ob.hidden = arena !== null || !g.objective || (g.phase !== 'play' && g.phase !== 'placement');
  ob.innerHTML = ob.hidden ? '' : goalScroll(g, esc);
}
/** PC : pion sélectionné, à gauche du bandeau (portrait, nom, vie en lames, chiffres nus), puis la chip du terrain où il se trouve. */
function selChip() {
  const u = sel ? g.units.find(x => x.id === sel) : null;
  if (!u) return `<span class="selchip empty">Clique sur un pion pour voir où il peut aller, ou sur un pion adverse pour l'examiner.</span><i class="bv"></i>${terrChip()}`;
  const known = u.owner === 0 || u.revealed, t = g.terrain[S.key(u.q, u.r)], garde = S.guarded(u);
  const st = S.stats({ ...u, weapon: known ? u.weapon : 'katana' }, t);
  return `<span class="selchip p${u.owner}">${portraitHtml(u, 96)}${bidHtml(u, known ? S.WEAPONS[u.weapon].name : 'arme inconnue', st.hp, st.hp, 0, etoiles(S.level(u.xp), u.xp))}`
    + chiffres([[st.att, 'Attaque'], [st.def, 'Défense', garde ? '<sup title="Bonus de défense : n\'a jamais quitté sa zone">+1</sup>' : ''], [known ? st.dmg : '?', 'Dégâts'], [known ? st.init : '?', 'Initiative']])
    + `</span><i class="bv"></i>${terrChip(t)}`;
}
/** Nom, rang, arme et vie d'un pion dans un bandeau PC. */
function bidHtml(u: { owner: Player; type: S.UnitType; name?: string }, arme: string, hp: number, max: number, loss = 0, plus = '', total = false) {
  return `<span class="bid"><span class="bnm"><b class="who">${esc(u.name || S.TYPES[u.type].name)}</b><span class="bty">${rankIcon(u.type, 17)}<span>${S.TYPES[u.type].name}, ${esc(arme.toLowerCase())}</span></span>${plus}</span><span class="bpv">${lames(u.owner, hp, max, loss)}<b title="Points de vie">${hp > 0 ? hp + (total ? `<small>/${max}</small>` : '') : 'tombé'}</b></span></span>`;
}
/** Chip du terrain : l'ouvrir montre les effets des quatre terrains. */
function terrChip(t?: TerrainKey) {
  return `<button id="terrChip" class="bchip" data-t="${t || ''}" aria-expanded="${legendOpen}" title="Effets des terrains">${t ? terrainPicto(t, 20) + TNAME[t] : 'Terrains'}</button>`;
}
/** PC, plateau : les sandales à dépenser, puis à la même place que « Terminer » de l'arène le sceau « Finir le tour ». */
function boardAct(mine: boolean, can: boolean, note: string) {
  if (!mine) return '<div class="bact"><span class="bpas"><b>L\'adversaire joue</b></span></div>';
  const undo = history.length ? picto('undo', ANNULER, 'Annuler le déplacement', 'Ton dernier pion déplacé revient sur ses pas.', 'Retour arrière') : '';
  if (can) return `<div class="bact"><span class="bpas droite">${g.movesLeft ? '<b>Plus aucun pas possible</b>' : ''}${note ? `<span>${note}</span>` : ''}</span>${undo}${sceau('endTurn', 'Finir le tour')}</div>`;
  const pas = [0, 1, 2].map(i => `<i class="step ${i < g.movesLeft ? 'on' : ''}">${statPicto('move', 34)}</i>`).join('');
  return `<div class="bact"><span class="dots" role="img" aria-label="Points de déplacement restants : ${g.movesLeft}">${pas}</span>${undo}<span class="bpas"><span>${g.movesLeft} point${g.movesLeft > 1 ? 's' : ''} à dépenser</span>${note ? `<span>${note}</span>` : ''}</span></div>`;
}
function actionBar() {
  const bar = $('actionbar');
  if (arena) { arenaBar(bar); return; }
  const placeOnBar = g.phase === 'placement' && pcWide();
  bar.classList.toggle('place', placeOnBar);
  if (placeOnBar) { bar.hidden = false; document.body.classList.add('hasbar'); placeBar(bar); return; }
  const show = g.phase === 'play' && g.winner === null;
  bar.hidden = !show; document.body.classList.toggle('hasbar', show);
  if (!show) { bar.innerHTML = ''; return; }
  const mine = g.turn === 0 && !busy, can = mine && S.canEndTurn(g);
  // aides qui étaient dans la carte « À toi de jouer » : combat prévu, plus aucun déplacement possible
  const note = mine ? [can && g.movesLeft ? 'plus aucun déplacement possible' : '', combatNote()].filter(Boolean).join(' · ') : '';
  if (pcWide()) { bar.innerHTML = `<div class="bin">${selChip()}${boardAct(mine, can, capF(combatNote()))}</div>`; return; }
  // points de déplacement : sandales (le picto « Mvt » de l'arène, choix d'Hervé le 14/12/2026), pleines = restantes
  const dots = [0, 1, 2].map(i => `<i class="step ${i < g.movesLeft ? 'on' : ''}">${statPicto('move', 24)}</i>`).join('');
  const label = !mine ? 'L\'IA joue…' : can ? `Fin du tour${note ? `<small>${note}</small>` : ''}` : `Encore ${g.movesLeft} point${g.movesLeft > 1 ? 's' : ''}${note ? `<small>${note}</small>` : ''}`;
  bar.innerHTML = `<span class="dots" aria-label="Mouvements restants : ${g.movesLeft}">${dots}</span>`
    + `<button id="undo" class="wood ico" ${mine && history.length ? '' : 'disabled'} title="Annuler le dernier déplacement" aria-label="Annuler le dernier déplacement">${ARROW1}<small>Annuler</small></button>`
    + `<button id="undoAll" class="wood ico" ${mine && history.length > 1 ? '' : 'disabled'} title="Remettre les pions comme au début du tour" aria-label="Remettre les pions comme au début du tour">${ARROW2}<small>Début</small></button>`
    + `<button id="endTurn" class="primary ${can ? 'ready' : ''}" ${can ? '' : 'disabled'}>${label}</button>`;
}
/** Barre d'action de l'arène : annuler le déplacement, finir l'action (ou ne pas attaquer), résolution auto ; « Continuer » à la fin. */
function arenaBar(bar: HTMLElement) {
  const view = arena!, A = view.A;
  bar.hidden = false; document.body.classList.add('hasbar');
  if (pcWide()) { bar.innerHTML = arenaBand(); return; }
  if (view.done || A.winner) { bar.innerHTML = `<button id="aNext" class="primary ready">Continuer</button>`; return; }
  const f = Arena.fighter(A, A.active)!, mine = f.owner === 0 && !busy, tg = mine ? Arena.targets(A, f) : [];
  const label = !mine ? 'L\'IA joue…' : A.moved || !tg.length ? 'Terminer l\'action' : 'Ne pas attaquer';
  bar.innerHTML = `<button id="aUndo" class="wood ico" ${mine && A.moved && view.prev ? '' : 'disabled'} aria-label="Annuler le déplacement">${ARROW1}<small>Annuler</small></button>`
    + (mine && Arena.healTargets(A, f).length ? `<button id="aHeal" class="wood" title="Kit de soin : +${Arena.KIT_HEAL} PV à toi ou à un allié collé, à la place d'attaquer (${f.kit} kit${(f.kit || 0) > 1 ? 's' : ''})">Kit de soin <small>+${Arena.KIT_HEAL} PV</small></button>` : '')
    + `<button id="aPass" class="primary" ${mine ? '' : 'disabled'}>${label}</button>`
    + `<button id="aAuto" class="wood ico" ${busy ? 'disabled' : ''} aria-label="Résolution automatique" title="Résoudre tout le combat automatiquement">${ico('M5 4 L5 20 M9 5 L19 12 L9 19 Z')}<small>Auto</small></button>`;
}
/** PC : bandeau de l'arène, de gauche à droite : pion qui joue (ou pion examiné), file « Ensuite », les deux signes, « Terminer », combat automatique. */
function arenaBand() {
  const p = arenaParts(), view = arena!, A = view.A, { f, mine, s, loss, over } = p, W = S.WEAPONS[s.weapon], hp = Math.max(0, shp(s));
  const mod = (k: Arena.ModKey) => { const m = s.mods?.[k]; return m ? `<em class="${m.v > 0 ? 'up' : 'dn'}" title="${m.v > 0 ? '+' : '−'}${Math.abs(m.v)} : ${esc(m.why)}">${m.v > 0 ? '▲' : '▼'}</em>` : ''; };
  const sheet = `<div class="asheet p${s.owner} ${hp <= 0 ? 'dead' : ''}" id="asheet" data-fig="${s.id}"><button class="bvis" data-fig="${s.id}" aria-label="${s.id === A.active ? "Montrer ce pion dans l'arène" : "Revenir au pion qui joue"}" title="${s.id === A.active ? "Montrer ce pion dans l'arène" : "Revenir au pion qui joue"}">${portraitHtml(s, 96, hp <= 0)}</button>${f && s.id !== f.id ? `<span class="breg">Tu regardes ce pion, ${esc(f.name || S.TYPES[f.type].name)} joue</span>` : ''}${bidHtml(s, W.name, hp, s.max, loss.get(s.id) || 0, '', true)}`
    + chiffres(([['att', 'Attaque'], ['def', 'Défense'], ['dmg', 'Dégâts'], ['move', 'Mouvement']] as [Arena.ModKey, string][]).map(([k, n]) => [statVal(s, k), n, mod(k)])) + '</div>';
  const tile = (id: number) => { const x = Arena.fighter(A, id)!, h = Math.max(0, shp(x)), nom = `${esc(figLine(x))}${h ? '' : ', tombé'}`;
    return `<button class="ftile p${x.owner} ${id === arenaFocus ? 'focus' : ''} ${h ? '' : 'dead'}" data-fig="${id}" aria-label="${nom}" title="${nom} · Initiative ${x.s.init}"><span class="frk">${portraitHtml(x, 66, !h)}${embleme(x.owner)}</span>${lames(x.owner, h, x.max, loss.get(id) || 0)}</button>`; };
  const now = p.now.filter(id => id !== f?.id), part = (ids: number[], lab: string) => ids.length ? `<div class="fpart"><small>${lab}</small><div>${ids.map(tile).join('')}</div></div>` : '';
  const strip = `<div class="afrise" id="afrise"><div class="fstrip" id="fstrip">${over ? part([...new Set([...p.now, ...p.next])], 'Encore debout') : part(now, 'Ensuite') + part(p.later, `Tour ${Math.min(A.round + 1, 26)}`)}${part(p.dead, 'Tombés')}</div></div>`;
  const auto = over ? '' : view.auto ? picto('aAuto', PAUSE, 'Pause', 'Tu reprends la main.', '', 'run') : picto('aAuto', AUTO, 'Combat automatique', 'Ton clan se bat seul, tu peux mettre en pause.');
  let act: string;
  if (over) act = `<div class="bact fini">${sceau('aNext', 'Continuer')}</div>`;
  else if (view.auto) act = `<div class="bact"><span class="bpas"><b>Ton clan se bat seul</b><span>pause pour reprendre la main</span></span>${auto}</div>`;
  else if (!mine) act = `<div class="bact"><span class="bpas"><b>${f!.owner ? `Tour de ${esc(f!.name || S.TYPES[f!.type].name)}` : 'Un instant…'}</b>${f!.owner ? '<span>clan adverse</span>' : ''}</span>${auto}</div>`;
  else {
    const e = etapes({ fait: A.moved, possible: Arena.reach(A, f!).size > 0 }, p.tg.length > 0);
    const undo = A.moved && view.prev ? picto('aUndo', ANNULER, 'Annuler le déplacement', `${esc(f!.name || S.TYPES[f!.type].name)} revient à sa case de départ.`, 'Retour arrière') : '';
    const soin = Arena.healTargets(A, f!).length ? `<button id="aHeal" class="sg soin" aria-label="Kit de soin : +${Arena.KIT_HEAL} PV"><span class="g">${SOIN}</span><small>Soin +${Arena.KIT_HEAL}</small><span class="btip" role="tooltip"><b>Kit de soin</b>+${Arena.KIT_HEAL} PV à toi ou à un allié collé, à la place d'attaquer. Reste ${f!.kit} kit${(f!.kit || 0) > 1 ? 's' : ''}.</span></button>` : '';
    act = `<div class="bact"><div class="steps">${signe(statPicto('move', 46), e.pas, e.pas === 'done' ? 'Déplacé' : e.pas === 'on' ? 'Déplace-toi' : 'Bloqué')}<span class="li">${undo}</span>${signe(weaponPicto(f!.weapon, 60), e.arme, e.arme === 'non' ? 'Hors de portée' : 'Attaque')}<p class="btip ahint" id="ahint" role="tooltip">${p.hint}</p></div>${soin}${sceau('aPass', 'Terminer')}${auto}</div>`;
  }
  return `<div class="bin abar" id="aturn">${sheet}<i class="bv"></i>${strip}${act}</div>`;
}
function arenaButton(id: string) {
  if (!arena) return;
  if (id === 'aPass') { Arena.pass(arena.A); arena.prev = null; arenaTick(); }
  else if (id === 'aUndo' && arena.prev) { Arena.undoMove(arena.A, arena.prev.x, arena.prev.y); arena.prev = null; render(); }
  else if (id === 'aHeal') {
    // kit de soin (campagne) : soigne l'allié collé le plus mal en point, lui-même compris
    const A = arena.A, f = Arena.fighter(A, A.active)!, t = Arena.healTargets(A, f).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (t) { Arena.doHeal(A, t.id); jouer('A22'); arena.prev = null; arenaFocus = null; render(); arenaTick(); }
  }
  else if (id === 'aAuto' && pcWide()) {
    // PC (Hervé, 22/12/2026) : le combat se déroule sous les yeux du joueur, et le même picto devient une pause qui rend la main
    arena.auto = !arena.auto; arenaFocus = null;
    if (arena.auto) { jouer('A25'); if (!busy) { arena.prev = null; arenaTick(); return; } }
    render();
  }
  else if (id === 'aAuto') { Arena.autoResolve(arena.A); arena.done = true; render(); jouer('A25'); arenaWon(arena.A, 1100); }
  else if (id === 'aNext') endArena();
}
function undoStep(all = false) {
  if (!history.length || g.turn !== 0 || busy) return;
  g = S.clone(all ? history[0] : history[history.length - 1]);
  history = all ? [] : history.slice(0, -1);
  // le journal ne garde pas les déplacements annulés (demande d'Hervé) : on efface leurs lignes au lieu d'écrire « annulé »
  const m = all ? logMarks[0] : logMarks[logMarks.length - 1];
  if (m !== undefined && m <= log.length) log.length = m;
  logMarks = all ? [] : logMarks.slice(0, -1);
  sel = null; render();
}
{
  const bar = $('actionbar');
  bar.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
    if (b.id.startsWith('a') && arena) arenaButton(b.id);
    else if (b.id === 'terrChip') { e.stopPropagation(); legendOpen = !legendOpen; terrInfo = legendOpen ? (b.dataset.t as TerrainKey) || 'plaine' : null; b.setAttribute('aria-expanded', String(legendOpen)); $('legend').innerHTML = legendHtml(); }
    else if (b.id === 'undo') undoStep();
    else if (b.id === 'undoAll') undoStep(true);
    else if (b.id === 'endTurn') finishTurn();
    else placeButton(b.id);
  });
}
// raccourcis clavier (PC) : Entrée = fin du tour, Retour arrière = annuler
document.addEventListener('keydown', e => {
  const t = e.target as HTMLElement;
  if (t && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName) || !$('modal').hidden || !$('accueil').hidden || !$('campagne').hidden) return;
  const v3 = arena ? a3d : b3d, k = e.code; // la place des touches, pas la lettre : A et E en français, Q et E ailleurs, toujours sous la main gauche
  if (v3 && (k === 'KeyQ' || k === 'KeyE') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); v3.orbit(ORBIT_KEY * (k === 'KeyQ' ? -1 : 1) * (commandes.invX ? -1 : 1), 0); return; }
  if (arena) { if (e.key === ' ' && a3d) { e.preventDefault(); a3d.overview(); } else if (e.key === 'Backspace') { e.preventDefault(); if (!busy && arena.A.moved) arenaButton('aUndo'); } return; } // arène : Espace = vue d'ensemble, comme sur le plateau
  if (e.key === 'Enter') { const b = document.getElementById('endTurn') as HTMLButtonElement | null; if (b && !b.disabled) { e.preventDefault(); finishTurn(); } }
  else if (e.key === 'Backspace') { e.preventDefault(); undoStep(); }
  else if (e.key === ' ' && b3d) { e.preventDefault(); b3d.overview(); }
});
$('overview').addEventListener('click', () => (arena ? a3d : b3d)?.overview());
// PC : la frise de l'arène est dans le bandeau du bas ; toucher un portrait montre sa fiche juste à côté
$('actionbar').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLButtonElement>('#afrise button[data-fig], #asheet button[data-fig]'); if (!b || !arena) return; const id = +b.dataset.fig!;
  if (b.closest('#asheet') && id !== arena.A.active && !arena.done && !arena.A.winner) { arenaFocus = null; render(); } else examine(id); }); // grand portrait : ramène toujours au pion qui joue, absent de la file
// téléphone, menu ⋯ (sur PC, le casque ouvre le menu principal) : « Nouvelle partie » à l'abri, avec confirmation si une partie est en cours
{
  const menu = $('menuList'), btn = $('menu');
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', e => { e.stopPropagation(); if (campPage()) { ouvrirMenu(); return; } menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
  document.addEventListener('click', e => { if (!menu.hidden && !(e.target as Element).closest('#menuList')) close(); });
  $('settingsAsk').addEventListener('click', () => {
    close();
    $('modalBody').className = 'card';
    $('modalBody').innerHTML = `<h2>Réglages</h2><div class="settings">${settings()}</div><div class="btns"><button class="primary" id="setDone">Fermer</button></div>`;
    $('modal').hidden = false;
  });
  $('newGameAsk').addEventListener('click', () => {
    close();
    if (g.phase !== 'play' || g.winner !== null) { store.del(SAVE_KEY); newGame(); return; }
    $('modalBody').className = 'card';
    $('modalBody').innerHTML = `<h2>Nouvelle partie ?</h2><p>La partie en cours sera abandonnée.</p><div class="btns"><button class="primary" id="again">Abandonner et recommencer</button><button id="keep">Continuer la partie</button></div>`;
    $('modal').hidden = false;
  });
}

function render() {
  document.body.classList.toggle('inarena', !!arena); $('actionbar').classList.toggle('arena', !!arena);
  actionBar(); turnTag();
  const inPlay = !!g && g.phase === 'play', phoneLog = inPlay && !pcWide();
  $('logTop').innerHTML = inPlay && pcWide() ? logTopHtml() : '';
  if (logOpen) { const ol = document.querySelector<HTMLElement>('#logTop #log'); if (ol) ol.scrollTop = ol.scrollHeight; }
  journalSheet(phoneLog);
  const fr = $('frise');
  if (arena && arena.A.active !== focusFor) { focusFor = arena.A.active; arenaFocus = null; } // nouveau pion qui joue : sa fiche revient
  etendard(arena && (arena.done || arena.A.winner) && pcWide() ? arena.A : null, !!arena && gagneCombat(arena.A), gestLeft());
  if (arena) { // frise, étiquette et panneau d'abord : l'arène en relief se cadre entre eux
    $('panel').innerHTML = pcWide() ? '' : arenaPanel(); // PC : tout est dans le bandeau du bas (arenaBand)
    fr.innerHTML = arenaTagHtml() + (phoneLog ? jPillHtml() : ''); fr.hidden = false;
    $('boardwrap').classList.remove('v3d'); if (b3d) b3d.setVisible(false); ensure3d(); drawArena();
    const ov = $('overview'); ov.hidden = !a3d?.offView(); ov.style.top = '';
    return; }
  fr.hidden = !phoneLog; fr.innerHTML = phoneLog ? jPillHtml() : ''; arenaFocus = null; arenaTerrOpen = false;
  $('boardwrap').classList.remove('a3d'); if (a3d) a3d.setVisible(false);
  // panneau avant le plateau : le relief se cadre autour (sur PC, le placement passe dans le bandeau du bas, plus de panneau)
  $('panel').innerHTML = g.phase === 'setup' ? setupPanel() : g.phase === 'placement' ? (pcWide() ? '' : placePanel()) : playPanel();
  drawBoard(); $('overview').hidden = !b3d?.zoomed(); $('overview').style.top = ''; // bouton « Vue d'ensemble » de l'écran affiché (plateau ou arène)
}
function placeButton(id: string) {
  if (id === 'autoPlace' && placing) { S.autoPlace(g, 0, placing); placing = []; render(); }
  else if (id === 'resetPlace') { g.units = g.units.filter(u => u.owner !== 0); placing = clan.slice(); render(); }
  else if (id === 'start') startGame();
}
function addLog(s: LogItem) { log.push(s); if (log.length > 200) { log.shift(); logMarks = logMarks.map(x => x - 1); } }
const capF = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

$('panel').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  // difficulté choisie sur l'écran de démarrage, bien en vue (Hervé, 21/12/2026) ; aussi dans les Réglages du menu
  if (d.lvl && S.AI_LEVELS.includes(d.lvl as S.AiLevel)) { aiLevel = d.lvl as S.AiLevel; saveSettings(); render(); return; }
  if (d.cmode) { campMode = d.cmode as 'normal' | 'honneur'; render(); return; }
  if (b.id === 'toCamp') { campSetup = false; startCampaign(clan.map(c => ({ ...c })), campMode, aiLevel); return; }
  if (b.id === 'campBack') { campSetup = false; clan = []; render(); showAccueil(); return; }
  if (d.add) { clan.push({ type: d.add as S.UnitType, weapon: 'katana' }); nameClan(); nameMsg = ''; render(); }
  else if (d.del) { clan.splice(+d.del, 1); nameMsg = ''; render(); }
  else if (d.wc) { const [i, k] = d.wc.split(':'); clan[+i].weapon = k as S.WeaponKey; render(); }
  else if (b.id === 'randClan') { clan = S.randomClan(S.rng(Date.now() % 9999 + 1)); nameClan(); nameMsg = ''; render(); }
  else if (b.id === 'toPlace') { g = S.newGame({ seed, terrain: terrainOn, size: boardSize, shape: boardShape }); g.kanabo = kanabo; g.rules = { renfort }; g.phase = 'placement'; placing = clan.slice(); render(); }
  else if (/^(autoPlace|resetPlace|start)$/.test(b.id)) placeButton(b.id);
  else if (b.id === 'restart') { store.del(SAVE_KEY); newGame(); }
  else if (b.id === 'resume') resumeGame();
  else if (b.id === 'dropSave') { store.del(SAVE_KEY); render(); }
  else if (arena && /^a(Pass|Undo|Auto|Next|Heal)$/.test(b.id)) arenaButton(b.id);
  else if (arena && b.dataset.fig) examine(+b.dataset.fig);
});
/** Change un réglage : vue du plateau, combats, adversaire, terrains. */
function regler(id: string, v: string) {
  if (id === 'vmode') { viewMode = v as ViewMode; render(); }
  else if (id === 'cmode') combatMode = v as CombatMode;
  else if (id === 'muet') reglerSon({ muet: v === 'oui' });
  else if (id === 'fond') reglerSon({ fondMuet: v === 'oui' });
  else if (id === 'invx') reglerCommandes({ invX: v === 'oui' });
  else if (id === 'invy') reglerCommandes({ invY: v === 'oui' });
  else if (id === 'vitesse') reglerCommandes({ vitesse: v as Vitesse });
  else if (id === 'plein') plein(v === 'oui');
  else if (id === 'ailevel' && S.AI_LEVELS.includes(v as S.AiLevel)) aiLevel = v as S.AiLevel;
  else if (id === 'terr') { terrainOn = v === 'oui'; g = S.newGame({ seed, terrain: terrainOn, size: boardSize, shape: boardShape }); g.kanabo = kanabo; g.rules = { renfort }; render(); }
}
// lignes de choix (PC) : fenêtre « Nouvelle partie » et Réglages
document.addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('.dopt button'); if (!b || !(b.dataset.regle || b.closest('#modal'))) return;
  if (b.dataset.regle) { const [id, v] = b.dataset.regle.split(':'); regler(id, v); } else regler('ailevel', b.dataset.lvl || '');
  saveSettings();
  if (b.dataset.lvl && b.closest('.opts')) { const p = b.closest('.dopt')!.nextElementSibling; if (p) p.textContent = AI_DESC[aiLevel]; }
  if (b.isConnected) for (const x of b.parentElement!.children) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }
});
// réglages : dans la composition du clan et dans la fenêtre « Réglages » du menu ⋯
document.addEventListener('change', e => {
  const t = e.target as HTMLInputElement | HTMLSelectElement;
  if (t.dataset.nm !== undefined) { renameEntry(+t.dataset.nm, t.value); return; }
  regler(t.id, t.id === 'terr' ? ((t as HTMLInputElement).checked ? 'oui' : 'non') : t.value);
  saveSettings();
});

document.addEventListener('input', e => {
  const t = e.target as HTMLInputElement; if (t.id !== 'volsons') return;
  reglerVolume(+t.value); const o = t.parentElement!.querySelector('output'); if (o) o.textContent = volTxt();
});
// bruitages des boutons (souris) : la campagne a les siens dans src/ui/campagne.ts
document.addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled || b.closest('#campagne')) return;
  const d = b.dataset;
  if (d.add || d.del) jouer('B6'); else if (d.wc) jouer('B7');
  else if (/^(undo|undoAll|aUndo|resetPlace|keep|campBack)$/.test(b.id)) jouer('B3');
  else if ((b.classList.contains('primary') || b.classList.contains('bsc')) && b.id !== 'setDone' || /^a(New|Camp|Resume|CampResume|Back)$/.test(b.id)) jouer('B2');
  else if (b.id !== 'aAuto') { // une fenêtre s'ouvre ou se ferme : papier ; sinon, petit toucher
    const avant = $('modal').hidden; setTimeout(() => jouer($('modal').hidden === avant ? 'B1' : 'B5'));
  }
}, true);
document.addEventListener('pointerdown', e => { if ((e.target as Element).closest?.('button:disabled')) jouer('B4'); }, true);

function startGame() {
  const rand = S.rng(seed * 31 + 7);
  if (!campBattle) S.autoPlace(g, 1, S.randomClan(rand), rand); // campagne : l'armée ennemie est déjà en place
  g.turn = rand() < 0.5 ? 0 : 1; g.phase = 'play';
  addLog(`Le ${CLAN_NAME[1]} compte ${g.units.filter(u => u.owner === 1).length} pions. ${g.turn === 0 ? 'Tu commences.' : 'L\'IA commence.'}`);
  beginTurn();
}
function beginTurn() {
  history = []; logMarks = []; sel = null; saveGame(); render();
  if (g.winner === null) jouer(g.turn === 0 ? 'P5' : 'P6');
  if (g.turn === 1 && g.winner === null) aiTurn();
}
function aiTurn() {
  busy = true; render();
  const waited = aiWaitFrom();
  plusTard(() => {
    waited();
    const plan = S.aiPlan(g, aiLevel);
    let i = 0;
    const step = () => {
      if (i < plan.length) {
        const p = plan[i++], u = g.units.find(x => x.id === p.id)!;
        const d = S.move(g, p.id, p.q, p.r);
        addLog(`${capF(S.unitLabel(u))} avance de ${d.cost} point${d.cost > 1 ? 's' : ''}` + (d.attack ? ' et attaque !' : '.'));
        sel = p.id; render(); if (d.attack) jouer('P3', { dans: boardWalkLeft() });
        plusTard(step, wait(Math.max(550, boardWalkLeft() + 250)));
      } else { busy = false; sel = null; finishTurn(); }
    };
    step();
  }, wait(AI_PAUSE));
}

/** Fin du tour, et ligne du journal quand l'objectif avance (campagne). */
function closeTurn(nCombats: number) {
  const o = g.objective, before = o ? o.done : 0;
  S.closeTurn(g, nCombats);
  if (o && o.done > before) addLog(`Tu tiens le col : ${o.done} tour${o.done > 1 ? 's' : ''} sur ${o.need}.`);
}
function finishTurn() {
  turnWho = g.turn; sel = null;
  const pending = S.combatsPending(g);
  reports = [];
  if (!pending.length) { closeTurn(0); return afterCombats(); }
  if (combatMode === 'auto') {
    pending.forEach(c => reports.push(S.applyCombat(g, c, Arena.resolver(kanabo, seed, { 1: aiLevel })(c, g))));
    return afterCombats();
  }
  queue = pending; nextArena();
}
function nextArena() {
  const c = queue.shift();
  if (!c) { arena = null; return afterCombats(); }
  arenaNo++;
  arena = { c, A: Arena.create(c, { seed: seed + g.turnCount, kanabo, ai: { 1: aiLevel }, style: g.style }), prev: null, done: false };
  jouer('A20'); if (c.att.concat(c.def).some(u => u.q !== c.q || u.r !== c.r)) jouer('P4', { dans: 700 }); // des renforts accourent
  busy = false; render(); arenaTick();
}
/** Fin du combat : le cri ou le tambour vient après le dernier geste. */
function arenaWon(A: ArenaState, apres = 200) { jouer((A.winner === 'att') === (turnWho === 0) ? 'A23' : 'A24', { dans: gestLeft() + apres }); }
function afterCombats() {
  reports.forEach(rp => addLog({ h: `Combat (${S.TERRAINS[rp.terrain].name}, ${rp.attackers.length} contre ${rp.defenders.length}) : ${rp.attWin === (turnWho === 0) ? 'victoire' : 'défaite'} pour toi.`, l: rp.log.slice() }));
  if (reports.length) closeTurn(reports.length);
  if (campBattle) {
    campReports.push(...reports);
    if (g.winner !== null) { campBattle = false; loadSettings(); $('modal').hidden = true; battleOver(g, campReports); return; }
  } else if (g.winner !== null) store.del(SAVE_KEY);
  if (g.winner !== null || (reports.length && combatMode === 'auto')) showReports(combatMode === 'auto' ? reports : [], turnWho); else beginTurn();
}
function arenaTick() {
  if (!arena) return;
  const A = arena.A;
  if (A.winner) { const first = !arena.done; arena.done = true; busy = false; render(); if (first) arenaWon(A); return; }
  const f = Arena.fighter(A, A.active)!;
  if (f.owner === 0 && !arena.auto) { busy = false; render(); jouer('A21', { dans: gestLeft() + 150 }); return; }
  busy = true; render();
  const acts = Arena.aiChoose(A), waited = aiWaitFrom();
  let first = true;
  const run = () => {
    if (first) { first = false; waited(); }
    if (arena?.A !== A) return; // combat remplacé entre-temps : ce tour de l'adversaire ne doit pas continuer dans le nouveau (« Déplacement impossible »)
    if (f.owner === 0 && !arena.auto) return arenaTick(); // pause : le joueur reprend ce pion là où il en est
    const a = acts.shift();
    if (!a) return arenaTick();
    Arena.apply(A, a);
    if (A.winner) return arenaTick();
    render();
    // après un coup, on laisse finir le geste de l'attaquant, puis le coup reçu ou la chute (Hervé, 19/12/2026)
    plusTard(run, wait(a.type === 'move' ? Math.max(450, gestLeft() + 150) : Math.max(650, gestLeft() + 250)));
  };
  plusTard(run, wait(Math.max(arena.auto ? AI_PAUSE / 2 : AI_PAUSE, gestLeft() + 250, camWait())));
}
function endArena() {
  if (!arena) return;
  const lv = new Map(g.units.map(u => [u.id, S.level(u.xp || 0)]));
  reports.push(S.applyCombat(g, arena.c, Arena.result(arena.A)));
  if (g.units.some(u => u.owner === 0 && S.level(u.xp || 0) > (lv.get(u.id) || 1))) jouer('P7', { dans: 300 });
  nextArena();
}

// ---------- arène : affichage ----------
/** Plan simple : cases hexagonales de CS de haut ; les colonnes x impaires descendent d'une demi-case. */
const CS = 50, CR = CS / Math.sqrt(3), acx = (x: number) => CR + x * CR * 1.5, acy = (x: number, y: number) => CS / 2 + y * CS + (x & 1 ? CS / 2 : 0);
const caseAr = (x: number, y: number, k: number) => [0, 1, 2, 3, 4, 5].map(i => `${(acx(x) + Math.cos(i * Math.PI / 3) * CR * k).toFixed(1)},${(acy(x, y) + Math.sin(i * Math.PI / 3) * CR * k).toFixed(1)}`).join(' ');
function drawArena() {
  const view = arena!, A = view.A, svg = $('board'), AW = Arena.W, AH = Arena.H;
  svg.setAttribute('viewBox', `-4 -4 ${(acx(AW - 1) + CR + 8).toFixed(1)} ${AH * CS + CS / 2 + 8}`);
  $('legend').hidden = true;
  const f = A.winner ? null : Arena.fighter(A, A.active);
  const mine = !!f && f.owner === 0 && !busy;
  const reach = mine && !A.moved ? Arena.reach(A, f!) : new Map();
  const tg = mine ? Arena.targets(A, f!) : [];
  const use3d = !!a3d && want3d();
  $('boardwrap').classList.toggle('a3d', use3d);
  if (a3d) a3d.setVisible(use3d);
  if (use3d && a3d) {
    $('board').innerHTML = '';
    a3d.update({ key: arenaKey(A), w: AW, h: AH, terrain: A.terrain, obs: [...A.obs], reach: [...reach.values()].map((c: Arena.Pos) => ({ x: c.x, y: c.y })),
      figs: A.fighters.filter(o => o.hp > 0).map(o => { const t = tg.find(z => z.id === o.id);
        return { id: o.id, owner: o.owner, type: o.type, weapon: o.weapon, x: o.x, y: o.y, hp: o.hp, max: o.max, level: o.level, active: !!f && o.id === f.id, focus: o.id === arenaFocus, target: t ? { dmg: t.dmg, kill: t.kill } : undefined }; }) });
    return;
  }
  let h = PATTERNS;
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
    const k = x + ',' + y, ob = A.obs.has(k);
    h += `<polygon class="acell" data-x="${x}" data-y="${y}" points="${caseAr(x, y, 0.97)}" fill="var(--${A.terrain})" opacity="${(x + y) % 2 ? 0.86 : 1}"/>`;
    h += `<polygon points="${caseAr(x, y, 0.93)}" fill="url(#tp-${A.terrain})" pointer-events="none" opacity=".7"/>`;
    const ox = (acx(x) - CS / 2 + 1).toFixed(1), oy = acy(x, y) - CS / 2 + 1; // dessin de l'obstacle, prévu pour un carré de CS
    if (ob) h += A.terrain === 'bambou'
      ? `<g pointer-events="none" transform="translate(${ox} ${oy})"><rect x="3" y="3" width="${CS - 8}" height="${CS - 8}" rx="4" fill="#26321c"/>${[10, 20, 31].map((dx, i) => `<line x1="${dx}" y1="42" x2="${dx + 2}" y2="${6 + i * 3}" stroke="#7d8f5f" stroke-width="2.4"/>`).join('')}</g>`
      : `<g pointer-events="none" transform="translate(${ox} ${oy})"><ellipse cx="${CS / 2 - 1}" cy="${CS / 2 + 6}" rx="${CS * 0.38}" ry="${CS * 0.22}" fill="#00000040"/><path d="M9 36 L16 14 L28 9 L40 22 L41 36 Z" fill="#6e675d" stroke="#1c1916"/><path d="M16 14 L24 22 L28 9" fill="none" stroke="#8e867a"/></g>`;
  }
  // zone de déplacement : voile et contour d'or, comme en relief (Hervé, 22/12/2026) ; le contour passe sous les voiles, seul le pourtour dépasse
  const zone = [...reach.values()] as Arena.Pos[], cernees = zone.length && f ? [...zone, f] : [];
  h += cernees.map(c => `<polygon class="acontour" points="${caseAr(c.x, c.y, 1)}"/>`).join('') + cernees.map(c => `<polygon class="afond" points="${caseAr(c.x, c.y, 1)}" fill="var(--${A.terrain})"/>`).join('');
  h += zone.map(c => `<polygon class="areach" points="${caseAr(c.x, c.y, 0.97)}"/>`).join('');
  A.fighters.filter(o => o.hp > 0).forEach(o => {
    const cx = +acx(o.x).toFixed(1), cy = acy(o.x, o.y) - 2, t = tg.find(z => z.id === o.id), lx = o.x === 0 ? cx + 30 : cx - 30;
    h += `<g class="afig ${f && o.id !== f.id ? 'wait' : ''}" data-id="${o.id}" style="cursor:pointer"><circle cx="${cx}" cy="${cy}" r="22" fill="transparent"/>`
      + (f && o.id === f.id ? `<circle class="act pulse" cx="${cx}" cy="${cy}" r="22"/>` : '')
      + (o.id === arenaFocus ? `<circle class="focusring" cx="${cx}" cy="${cy}" r="25"/>` : '')
      + `<g transform="translate(${cx} ${cy})" pointer-events="none">${token(o.type, o.owner, 16)}</g>`
      + `<g pointer-events="none" class="awpn" data-w="${o.weapon}"><circle cx="${cx - 15}" cy="${cy - 14}" r="9" fill="#E3D7BC" stroke="#1c1916" stroke-width=".8"/><g style="color:#2A2623">${weaponPicto(o.weapon, 17).replace('<svg ', `<svg x="${cx - 23.5}" y="${cy - 22.5}" `)}</g>`
      + `<rect x="${cx - 17}" y="${cy + 20}" width="34" height="5" fill="#00000066"/><rect x="${cx - 17}" y="${cy + 20}" width="${(34 * Math.max(0, o.hp) / o.max).toFixed(1)}" height="5" fill="${o.owner === 0 ? '#c0644f' : '#7b93bf'}"/></g>`
      + (t ? `<circle class="atk" cx="${cx}" cy="${cy}" r="23"/><g pointer-events="none"><rect x="${lx - 16}" y="${cy - 8}" width="32" height="16" rx="2" fill="var(--alerte)" stroke="#fff"/><text x="${lx}" y="${cy}" style="font:700 11px sans-serif;fill:#fff;text-anchor:middle;dominant-baseline:central">−${t.dmg}${t.kill ? '†' : ''}</text></g>` : '')
      + `</g>`;
  });
  svg.innerHTML = h;
}
const arenaKey = (A: Arena.ArenaState) => `${arenaNo}|${A.terrain}|${[...A.obs].sort().join(';')}`;
/** PV montrés : en relief, ceux d'avant le coup tant que l'attaque n'a pas porté (Hervé, 21/12/2026 : les PV baissaient avant l'animation). */
function shp(o: Arena.Fighter) { return arena && a3d && want3d() ? a3d.shownHp(arenaKey(arena.A), o.id, o.hp) : o.hp; }
/** Barre de PV en crans (1 cran = 1 PV), couleur du clan ; les crans que l'attaque enlèverait sont hachurés en rouge. */
function hpBar(o: Arena.Fighter, loss: number) { return lames(o.owner, Math.max(0, shp(o)), o.max, loss); }
function figLine(o: Arena.Fighter) { return `${o.name ? o.name + ', ' : ''}${S.TYPES[o.type].name}${o.owner === 1 ? ' (IA)' : ''} · ${S.WEAPONS[o.weapon].name}`; }
// Effets du terrain dans l'arène (étiquette posée sur l'arène). Chiffres lus dans les règles.
let arenaTerrOpen = false;
/** Étiquette du terrain sous l'arène : la toucher affiche ses effets (ils ne sont plus dans le panneau). */
function arenaTagHtml() {
  const A = arena!.A;
  return `<button class="atag" id="aTerr" aria-expanded="${arenaTerrOpen}" title="Touche pour voir les effets du terrain"><i style="background:var(--${A.terrain})"></i>${TNAME[A.terrain]}<b aria-hidden="true">i</b></button>`
    + (arenaTerrOpen ? `<p class="atip"><b>${TNAME[A.terrain]}</b> · <b class="tl">Combat</b> ${terrainCombat(A.terrain)}</p>` : '');
}
const ACHIPS: [Arena.ModKey, string][] = [['att', 'Att'], ['def', 'Déf'], ['dmg', 'Dég'], ['move', 'Mvt'], ['init', 'Init']];
function statVal(o: Arena.Fighter, k: Arena.ModKey) { return k === 'move' ? o.move : o.s[k]; }
/** Panneau de l'arène, à hauteur fixe (demande d'Hervé) : frise de portraits = liste des combattants, une seule fiche, étapes, aide sur 2 lignes.
 *  Sur PC, les mêmes éléments sont dans le bandeau du bas (arenaBand). */
function arenaPanel() {
  const p = arenaParts();
  return `<div class="card aturn" id="aturn">${p.strip}${p.sheet}<div class="steps">${p.steps}</div><p class="ahint" id="ahint">${p.hint}</p></div>`;
}
/** Le joueur a-t-il gagné ce combat ? */
const gagneCombat = (A: Arena.ArenaState) => A.fighters.some(f => f.side === A.winner && f.owner === 0);
function arenaParts() {
  const view = arena!, A = view.A, over = !!(view.done || A.winner);
  const f = over ? null : Arena.fighter(A, A.active)!, mine = !!f && f.owner === 0 && !busy, tg = mine ? Arena.targets(A, f!) : [];
  // PV que chaque ennemi perdrait si tu l'attaques maintenant (hachurés dans sa barre)
  const loss = new Map<number, number>();
  tg.forEach(t => loss.set(t.id, Math.max(loss.get(t.id) || 0, t.dmg)));
  // frise : chaque combattant une seule fois, dans l'ordre où il jouera ; ceux qui ont déjà joué ce round sont après « Round N+1 » ; les tombés à la fin
  const o = Arena.turnOrder(A), seen = new Set(o.now);
  const later = o.next.filter(id => !seen.has(id)), dead = A.fighters.filter(x => x.hp <= 0).map(x => x.id);
  const tile = (id: number) => {
    const x = Arena.fighter(A, id)!, now = id === A.active && !over, gone = shp(x) <= 0;
    return `<button class="ftile p${x.owner} ${now ? 'now' : ''} ${id === arenaFocus ? 'focus' : ''} ${gone ? 'dead' : ''}" data-fig="${id}" aria-label="${esc(figLine(x))}${gone ? ', tombé' : ''}" title="${esc(figLine(x))} · Initiative ${x.s.init}">
      ${portraitHtml(x, now ? 46 : 36, gone)}${gone ? '<em>†</em>' : `<b>${x.s.init}</b>`}${hpBar(x, loss.get(id) || 0)}</button>`;
  };
  const strip = `<div class="fstrip" id="fstrip">${o.now.map(tile).join('')}`
    + (later.length && !over ? `<span class="fsep">Round ${Math.min(A.round + 1, 26)}</span>` : '') + (over ? o.next : later).map(tile).join('')
    + (dead.length ? `<span class="fsep dead" aria-hidden="true"></span>${dead.map(tile).join('')}` : '') + `</div>`;
  // fiche : le pion touché (frise ou arène), sinon celui qui joue, sinon (fin) le premier encore debout
  const s = Arena.fighter(A, arenaFocus ?? -1) || f || Arena.alive(A)[0] || A.fighters[0];
  const W = S.WEAPONS[s.weapon], sdead = shp(s) <= 0;
  const chip = ([k, lab]: [Arena.ModKey, string]) => { const m = s.mods?.[k];
    return `<span>${m ? `<em class="${m.v > 0 ? 'up' : 'dn'}" title="${m.v > 0 ? '+' : '−'}${Math.abs(m.v)} : ${esc(m.why)}">${m.v > 0 ? '▲' : '▼'}</em>` : ''}<b>${statVal(s, k)}</b>${statPicto(k, 11)}${lab}</span>`; };
  const sheet = `<div class="asheet p${s.owner} ${sdead ? 'dead' : ''}" id="asheet" data-fig="${s.id}"><div class="sbody">
    <div class="shd"><span class="snm"><b class="who p${s.owner}">${esc(s.name || S.TYPES[s.type].name)} ${s.owner === 0 ? '(toi)' : '(IA)'}</b><span class="sw">${rankIcon(s.type)}${S.TYPES[s.type].name} · ${weaponPicto(s.weapon, 14, 'swpic')}${W.name}${effetTag(s.weapon, 14)}</span></span>
    <span class="shp">${s.id === A.active && !over ? '<em class="joue">Joue</em>' : ''}${sdead ? 'tombé' : shp(s) + '/' + s.max}</span></div>
    ${hpBar(s, loss.get(s.id) || 0)}<span class="schips">${ACHIPS.map(chip).join('')}</span></div></div>`;
  // étapes et aide : toujours une ligne d'étapes et deux lignes d'aide, quel que soit l'état (la hauteur ne bouge pas)
  let steps: string, hint: string;
  const step = (n: number, txt: string, on: boolean, done: boolean) => `<span class="step ${on ? 'on' : ''} ${done ? 'done' : ''}">${n}. ${txt}</span>`;
  if (over) {
    const youWin = gagneCombat(A);
    steps = `<span class="res ${youWin ? 'win' : 'lose'}">${youWin ? 'Tu remportes ce combat.' : 'Tu perds ce combat.'}</span>`;
    hint = 'Touche « Continuer » pour revenir au plateau.';
  } else if (!mine) {
    steps = `<span class="step on ia">Tour de ${esc(f!.name || S.TYPES[f!.type].name)} (IA)</span>`;
    hint = 'L\'IA réfléchit à son action.';
  } else {
    // étape 2 en rouge seulement si une attaque est possible ; sinon grisée « Pas d'attaque » (remarque d'Hervé le 15/12/2026)
    const atkNow = A.moved || !Arena.reach(A, f!).size;
    steps = `${step(1, 'Déplace-toi', !A.moved, A.moved)}<span aria-hidden="true">→</span>${atkNow && !tg.length ? '<span class="step none">2. Pas d\'attaque</span>' : step(2, 'Attaque', atkNow, false)}`;
    const extra = tg.some(t => t.also) ? ' Nodachi : l\'autre ennemi collé à toi est touché aussi.' : tg.some(t => t.bump) ? ' Kanabō : 1 PV de plus si l\'ennemi est bloqué, déjà compté.' : ' († = il tombe)';
    hint = !A.moved && tg.length ? 'Touche une case dorée pour te déplacer, ou un ennemi marqué d\'un chiffre rouge pour l\'attaquer.'
      : !A.moved ? 'Touche une case dorée pour te déplacer, en ligne droite. Aucun ennemi à portée.'
      : tg.length ? 'Touche un ennemi marqué d\'un chiffre rouge : il donne ses PV perdus.' + extra
      : 'Aucun ennemi à portée : termine l\'action.';
  }
  return { strip, sheet, steps, hint, over, f, mine, tg, loss, s, now: o.now, next: o.next, later, dead };
}

// ---------- fenêtres : comptes rendus et tutoriel ----------
function sideList(list: Unit[]) { return list.map(u => `${u.name ? u.name + ', ' + S.TYPES[u.type].name.toLowerCase() : S.TYPES[u.type].name} (${S.WEAPONS[u.weapon].name}${u.owner === 1 ? ', IA' : ''})`).join(' ; '); }
/** Bilan de fin de partie : tours joués, pions perdus et ennemis vaincus (avec leurs chefs). */
function bilanHtml() {
  const f = g.fallen || [], mine = f.filter(x => x.owner === 0), theirs = f.filter(x => x.owner === 1);
  const who = (l: typeof f) => l.length ? ' : ' + l.map(x => esc(x.name ? x.name + ' (' + S.TYPES[x.type].name.toLowerCase() + ')' : S.TYPES[x.type].name)).join(', ') : '';
  return `<ul class="bilan"><li><b>${turnNo()}</b> tour${turnNo() > 1 ? 's' : ''} joué${turnNo() > 1 ? 's' : ''}</li><li><b>${theirs.length}</b> ennemi${theirs.length > 1 ? 's' : ''} vaincu${theirs.length > 1 ? 's' : ''}${who(theirs)}</li><li><b>${mine.length}</b> pion${mine.length > 1 ? 's' : ''} perdu${mine.length > 1 ? 's' : ''}${who(mine)}</li></ul>`;
}
function showReports(list: CombatReport[], who: Player) {
  let h = list.length ? `<h2>${list.length > 1 ? list.length + ' combats' : 'Combat'}</h2>` : '';
  list.forEach(rp => {
    const youWin = rp.attWin === (who === 0);
    h += `<div class="fight"><h3>${S.TERRAINS[rp.terrain].name} · ${rp.attackers.length} contre ${rp.defenders.length}</h3>
      <p class="muted" style="margin:2px 0">Attaque : ${esc(sideList(rp.attackers))}<br>Défense : ${esc(sideList(rp.defenders))}</p>
      <ol>${rp.log.map(l => `<li>${esc(l)}</li>`).join('')}</ol><p class="res ${youWin ? 'win' : 'lose'}">${youWin ? 'Tu remportes ce combat.' : 'Tu perds ce combat.'}</p></div>`;
  });
  if (g.winner !== null) {
    if (g.draw) jouer('P10'); else jouer(g.winner === 1 ? 'P9' : 'P8'); // provisoire, en attendant les musiques
    const t = g.draw ? 'Partie nulle' : g.winner === 0 ? 'Victoire !' : 'Défaite…';
    const art = g.draw ? '' : `<img class="endart" src="${g.winner === 0 ? imgVictoire : imgDefaite}" alt="" width="560" height="560" decoding="async">`;
    h += `<div class="fight end">${art}<h2 class="${g.winner === 0 ? 'win' : 'lose'}">${t}</h2><p>${g.draw ? `${S.DRAW_TURNS} tours sans combat.` : g.winner === 0 ? `Le ${CLAN_NAME[1]} est éliminé.` : 'Ton clan a été éliminé.'}</p>${bilanHtml()}</div>
      <div class="btns"><button class="primary" id="again">Nouvelle partie</button><button id="look">Voir le plateau</button></div>`;
  } else h += `<div class="btns"><button class="primary" id="cont">Continuer</button></div>`;
  $('modalBody').className = 'card'; $('modalBody').innerHTML = h; $('modal').hidden = false; render();
}

const sgn = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
// Planche des armes : chiffres lus dans les règles (src/engine), jamais recopiés à la main.
const WEAPON_TXT: Record<S.WeaponKey, string> = {
  wakizashi: `Parade (Défense ${sgn(S.WEAPONS.wakizashi.defMod || 0)}). Bambous : +1 dégât.`,
  katana: 'Équilibré et mobile, sans point faible.',
  nodachi: 'Touche aussi un 2ᵉ ennemi au contact. −1 dégât en bambouseraie.',
  kanabo: 'Ignore la Défense et repousse d\'1 case (1 PV si la cible est bloquée).',
  yumi: `Tire à 2–${bowR('plaine')} cases (bambous ${bowR('bambou')}, colline ${bowR('colline')}). Au contact : 1 dégât. Défense ${S.WEAPONS.yumi.defMod}.`.replace('-', '−'),
};
/** Picto de l'effet propre à l'arme (portée, recul, double coup), avec son nom au survol ; rien pour les autres armes. */
function effetTag(k: S.WeaponKey, px: number) { const e = WEAPON_EFFET[k]; return e ? `<span class="eff" data-eff="${e}" title="${EFFET_NAME[e]}" aria-label="${EFFET_NAME[e]}">${effetPicto(e, px)}</span>` : ''; }
// Pictogrammes des caractéristiques (planches d'Hervé) : lame = dégâts, éclair = initiative (qui frappe en premier), sandales = mouvement
const statIcon = (k: 'dmg' | 'init' | 'move') => statPicto(k);
const STAT_NAME = { dmg: 'Dégâts', init: 'Initiative', move: 'Mouvement' } as const;
function weaponsBoard() {
  const chip = (k: 'dmg' | 'init' | 'move', v: string) => `<span class="wchip" title="${STAT_NAME[k]}" aria-label="${STAT_NAME[k]} ${v}">${statIcon(k)}${v}</span>`;
  return `<p class="wlegend">${(['dmg', 'init', 'move'] as const).map(k => `<span>${statIcon(k)}${STAT_NAME[k]}</span>`).join('')}</p>
    <p class="wformula">Dégâts infligés = arme + Attaque − Défense de la cible (au moins 1). La plus forte Initiative frappe en premier.</p>
    <div class="wlist">${S.WEAPON_KEYS.map(k => { const w = S.WEAPONS[k], mv = Arena.WMOVE[k];
      return `<div class="wrow"><span class="wglyph" aria-hidden="true">${weaponPicto(k, 24)}</span><div class="wtxt"><div class="whead"><b>${w.name}</b><span class="wchips">${chip('dmg', String(w.dmg))}${chip('init', sgn(w.init))}${mv ? chip('move', sgn(mv)) : ''}</span></div>${effetTag(k, 20)}${WEAPON_TXT[k]}<span class="wimgbox">${weaponImg(k, w.name, 'wimg')}</span></div></div>`; }).join('')}</div>`;
}
const TUTO = [
  { t: 'Bienvenue dans Kenbu', b: () => `<p>Deux clans de samouraïs s'affrontent sur un plateau hexagonal. Le but : <b>éliminer tout le clan adverse</b>.</p>
      <div class="pic">${kamonIcon(0, 40)}${sealHtml('roi', 0, 44)}${sealHtml('cavalier', 0, 44)}${sealHtml('soldat', 0, 44)}<span class="muted">Ton clan, le ${CLAN_NAME[0]}, en rouge.</span></div>
      <div class="pic">${kamonIcon(1, 40)}${sealHtml('roi', 1, 44)}${sealHtml('cavalier', 1, 44)}${sealHtml('soldat', 1, 44)}<span class="muted">L'IA, le ${CLAN_NAME[1]}, en bleu.</span></div>` },
  { t: 'Compose ton clan', b: () => `<p>Chaque pion est une <b>troupe menée par un chef</b> : ${S.TYPE_KEYS.slice().sort((a, b) => S.TYPES[b].cost - S.TYPES[a].cost).map(t => `${rankIcon(t)}<b>${S.TYPES[t].long}</b> ${bannieres(S.TYPES[t].cost)}`).join(', ')}. Ton clan lève <b>6 bannières</b> (nobori ${banIcon(14)}) : chaque troupe en porte autant que son rang.</p>
      <p class="muted">Le daimyō est le seigneur et sa garde, le kiba-musha une poignée de samouraïs à cheval, l'ashigaru une bande de fantassins. Choisis ensuite une arme pour chaque troupe (page suivante).</p>
      <p>Le <b>nom</b> et le <b>portrait</b> sont ceux du chef. Touche son nom pour le changer (3 à 6 lettres).</p>
      <p class="muted">L'IA ne connaît tes armes qu'après avoir combattu le pion, et inversement.</p>` },
  { t: 'Les armes', b: weaponsBoard },
  { t: 'Place tes pions', b: () => `<p>Pose tes pions dans ta zone de départ : les 8 cases au bord rouge, de ton côté du plateau.</p>
      <p>Un pion qui <b>n'a jamais quitté sa zone</b> a un bonus de défense (petit bouclier clair). Il le perd pour toujours dès qu'il en sort.</p>` },
  { t: 'Déplace-toi', b: () => `<p>À chaque tour, tu dois jouer <b>exactement 3 points de mouvement</b>, avec un ou plusieurs pions.</p>
      <p>Touche un pion : les cases dorées montrent où il peut aller et combien ça coûte. Bambouseraie et colline coûtent 2 points.</p>
      <p class="muted">Chaque terrain a ses effets : touche son nom dans la légende sous le plateau pour les lire.</p>` },
  { t: 'Combats', b: () => `<p>Entrer sur une case ennemie lance une <b>attaque</b>. Les combats ont lieu en fin de tour, dans une arène.</p>
      <p><b>Renforts</b> : les pions collés à la case du combat, des deux camps, s'y joignent (3 par camp au plus). Reste groupé, un pion isolé est une proie.</p>
      <p>Dans l'arène, chacun agit à son tour selon son Initiative : il se déplace puis frappe. Un ennemi marqué d'un chiffre rouge est à portée : ce chiffre donne les dégâts.</p>
      <p class="muted">Ta partie est sauvegardée au début de chaque tour.</p>` },
];
function showTuto(step = 0) {
  tutoStep = step;
  const s = TUTO[step], last = step === TUTO.length - 1;
  $('modalBody').className = 'card tuto';
  // taille fixe pour toutes les pages (demande d'Hervé) : seul le contenu défile si besoin, les boutons restent en bas
  $('modalBody').innerHTML = `<div class="tbody"><div class="step">${step + 1} / ${TUTO.length}</div><h2>${s.t}</h2>${s.b()}</div>
    <div class="dotsnav">${TUTO.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>
    <div class="btns" style="justify-content:space-between"><button id="tPrev" ${step ? '' : 'disabled'}>Précédent</button><span style="display:flex;gap:8px"><button id="tSkip">Passer</button><button class="primary" id="${last ? 'tDone' : 'tNext'}">${last ? 'Jouer' : 'Suivant'}</button></span></div>`;
  $('modal').hidden = false;
}
$('help').addEventListener('click', () => showTuto(0));

// ---------- écran d'accueil (images d'Hervé, 18/12/2026) : paysage en fond, titre 剣舞 calligraphié en rouge ----------
function showAccueil(note = '') {
  const s = readSave(), cs = readCampaign(), el = $('accueil');
  const pcm = campPage(); el.classList.toggle('menupc', pcm);
  el.innerHTML = `<picture><source media="(orientation: portrait)" srcset="${accueilTel}"><img class="accbg" src="${accueilPc}" alt=""></picture>
    <div class="acctop"><img class="acckanji" src="${titreKenbu}" alt="剣舞"><div class="accname">Kenbu</div><div class="accsub">La Guerre des clans</div></div>
    <div class="accbtns">${pcm ? menuPc(s, cs) : `${s ? `<button class="primary" id="aResume">Reprendre la partie<small>tour ${Math.floor(s.g.turnCount / 2) + 1}</small></button><button id="aNew">Nouvelle partie</button>` : '<button class="primary" id="aNew">Nouvelle partie</button>'}${cs ? `<button id="aCampResume">Reprendre la campagne<small>étape ${Math.min(cs.step + 1, Camp.stepsOf(cs))} sur ${Camp.stepsOf(cs)}</small></button>` : ''}<button id="aCamp">${cs ? 'Nouvelle campagne' : 'Campagne'}</button><button id="aHelp">Comment jouer</button>`}</div>${note ? `<p class="accnote" role="alert">${esc(note)}</p>` : ''}`;
  el.hidden = false;
}
function hideAccueil() {
  $('accueil').hidden = true;
  if (menuEnJeu) { menuEnJeu = false; (document.activeElement as HTMLElement | null)?.blur(); for (const fn of enAttente.splice(0)) fn(); }
}
/** PC : le menu principal (version A choisie par Hervé, 22/12/2026). En pleine partie, il se pose par-dessus : « Reprendre » y ramène exactement. */
function menuPc(s: Save | null, cs: ReturnType<typeof readCampaign>) {
  const b = (id: string, t: string, dit = '') => ({ id, t, dit }), l: ReturnType<typeof b>[] = [];
  const pions = (x: Game) => x.phase === 'placement' ? 'placement des pions' : `tour ${Math.floor(x.turnCount / 2) + 1}, ${[0, 1].map(o => x.units.filter(u => u.owner === o).length).join(' pions contre ')}`;
  if (menuEnJeu) l.push(b('aBack', campBattle ? 'Reprendre la bataille' : 'Reprendre la partie', arena ? 'combat en cours' : pions(g)));
  else if (s) l.push(b('aResume', 'Reprendre la partie', pions(s.g)));
  if (cs && !(menuEnJeu && campBattle)) l.push(b('aCampResume', 'Reprendre la campagne', `étape ${Math.min(cs.step + 1, Camp.stepsOf(cs))} sur ${Camp.stepsOf(cs)}`));
  l.push(b('aNew', 'Nouvelle partie'), b('aCamp', cs ? 'Nouvelle campagne' : 'Campagne'), b('aHelp', 'Règles du jeu'), b('aOpt', 'Options'));
  l.push(b('aQuit', 'Quitter'));
  return l.map((x, i) => i ? `<button id="${x.id}">${x.t}${x.dit ? `<small>${x.dit}</small>` : ''}</button>` : `<button class="primary" id="${x.id}">${x.t}</button>${x.dit ? `<span class="accou">${x.dit}</span>` : ''}`).join('');
}
/** Quitter : la version PC ferme sa fenêtre ; sur le web, une page n'a pas le droit de se fermer seule, on dit donc comment finir (Hervé, 22/12/2026). */
function quitter() {
  if (pc()) { pc()!.quitter(); return; }
  window.close(); // marche seulement si le jeu a été ouvert dans sa propre fenêtre
  $('modalBody').className = 'card';
  $('modalBody').innerHTML = `<h2>Quitter le jeu</h2><p>${readSave() || readCampaign() ? 'Ta progression est enregistrée. Une partie en cours reprend au début du tour.' : 'Rien à enregistrer pour l\'instant.'}</p><p>Tu peux fermer cette page.</p><div class="btns"><button class="primary" id="setDone">Retour au menu</button></div>`;
  $('modal').hidden = false;
}
/** Le casque rouge ou Échap, en pleine partie. */
function ouvrirMenu() { menuEnJeu = g.phase !== 'setup' && g.winner === null; showAccueil(); }
// Échap : ferme la fenêtre ouverte, sinon passe du jeu au menu principal et retour
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || !campPage() || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName) && (e.target as HTMLInputElement).type !== 'range') return;
  if (!$('modal').hidden) { document.querySelector<HTMLElement>('#modal :is(#setDone,#tSkip,#keep)')?.click(); return; }
  if (!$('accueil').hidden) { if (menuEnJeu) hideAccueil(); return; }
  if (!$('campagne').hidden) { document.querySelector<HTMLElement>('.campagne:not(.marche) [data-act=home]')?.click(); return; }
  ouvrirMenu();
});
$('accueil').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
  if (b.id === 'aHelp') { showTuto(0); return; }
  if (b.id === 'aOpt') { showOptions(); return; }
  if (b.id === 'aQuit') { quitter(); return; }
  if (b.id === 'aBack') { hideAccueil(); return; }
  if (g.phase !== 'setup' && b.id !== 'aResume') newGame(); // une autre partie : ce qui restait à jouer dans l'ancienne est annulé (elle reste sauvegardée au début de son tour)
  hideAccueil();
  if (b.id === 'aResume') { resumeGame(); return; }
  if (b.id === 'aCampResume') { resumeCampaign(); return; }
  campSetup = b.id === 'aCamp';
  if (campSetup) { newGame(); preloadCampaign(); }
  newChosen = true; render();
  if (!store.get(TUTO_KEY)) showTuto(0);
});
$('modal').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
  if (b.id === 'tNext') { showTuto(tutoStep + 1); return; }
  if (b.id === 'tPrev') { showTuto(tutoStep - 1); return; }
  if (b.id === 'tDone' || b.id === 'tSkip') { store.set(TUTO_KEY, '1'); $('modal').hidden = true; if (b.id === 'tDone') hideAccueil(); return; }
  if (b.id === 'sonEssai') { b.disabled = true; $('sonDit').textContent = 'Écoute…'; void essayerSon().then(r => { const d = document.getElementById('sonDit'); if (d) d.textContent = DIT_ESSAI[r]; b.disabled = false; }); return; }
  if (b.dataset.onglet) { showOptions(b.dataset.onglet as Onglet); return; }
  if (b.closest('.dopt')) return; // un choix dans les Réglages ne ferme pas la fenêtre
  $('modal').hidden = true;
  if (b.id === 'cont') beginTurn(); else if (b.id === 'again') { store.del(SAVE_KEY); newGame(); } else render();
});

// ---------- application installable ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* hébergement sans service worker : le jeu marche quand même */ });
}

window.kenbuDebug = { campDebug, get saison() { return saisonOn(); }, sonsVus, sonPret, get campBattle() { return campBattle; },
  /** Tests : finit la bataille de campagne en cours sans la jouer (fallen = nombre de tes pions tombés, xp = expérience gagnée par les autres). */
  campFinish(won: boolean, fallen = 0, xp = 0) {
    if (!campBattle) return false;
    if (placing && placing.length) { S.autoPlace(g, 0, placing); placing = []; }
    const mine = g.units.filter(u => u.owner === 0).sort((x, y) => S.TYPES[x.type].cost - S.TYPES[y.type].cost);
    const gone = new Set(won ? mine.slice(0, fallen).map(u => u.id) : mine.map(u => u.id));
    g.units = g.units.filter(u => (won ? u.owner === 0 : u.owner === 1) && !gone.has(u.id));
    if (xp) g.units.forEach(u => { u.xp = (u.xp || 0) + xp; });
    g.winner = won ? 0 : 1; campBattle = false; loadSettings(); battleOver(g, []); return true;
  }, get game() { return g; }, aiWaits, get arena() { return arena; }, get selected() { return sel; }, get arenaFocus() { return arenaFocus; }, newGame, render, S, Arena, kamon, TEAM, portraitsLoaded, portraitCount,
  /** Captures : ouvre une arène du terrain voulu avec 3 pions de chaque camp. */
  arenaTest(t: TerrainKey) { const me = g.units.filter(u => u.owner === 0).slice(0, 3), en = g.units.filter(u => u.owner === 1).slice(0, 3); combatMode = 'arene'; queue = [{ q: me[0].q, r: me[0].r, terrain: t, att: me, def: en } as unknown as typeof queue[number]]; nextArena(); } };
// Ancien nom du jeu (Shobu) : on reprend les réglages et la partie en cours une seule fois.
for (const k of ['save', 'settings', 'tuto']) {
  const old = store.get('shobu.' + k + '.v1');
  if (old !== null && store.get('kenbu.' + k + '.v1') === null) store.set('kenbu.' + k + '.v1', old);
  store.del('shobu.' + k + '.v1');
}
retryBrokenPortraits(); preloadPortraits(); // tous les portraits, ceux de l'adversaire compris, sont prêts avant qu'on en ait besoin
loadSettings();
const qs = new URLSearchParams(location.search);
// panneau d'essai des heures (22/12/2026), jamais dans le jeu publié
if (qs.get('essai') === 'heures' || import.meta.env.VITE_ESSAI === 'heures') import('./ui/essaiHeures').then(M => M.panneauHeures({
  vue: () => (g.phase !== 'play' || !$('accueil').hidden ? null : arena ? a3d : b3d),
  arene: t => { if (g.phase !== 'play' || campBattle || !a3d || ![0, 1].every(o => g.units.some(u => u.owner === o))) return false; (window.kenbuDebug as { arenaTest(t: TerrainKey): void }).arenaTest(t); return true; } }));
if (qs.get('essai') === 'saisons' || import.meta.env.VITE_ESSAI === 'saisons') import('./ui/essaiSaisons').then(M => M.panneauSaisons({
  vue: () => (arena ? a3d : null), terrain: () => arena?.c.terrain ?? null,
  arene: t => { if (g.phase !== 'play' || campBattle || !a3d || ![0, 1].every(o => g.units.some(u => u.owner === o))) return false; (window.kenbuDebug as { arenaTest(t: TerrainKey): void }).arenaTest(t); return true; } }));
newGame(+(qs.get('seed') || 0) || undefined);
// campagne : la carte lance chaque bataille ici (placement de ton clan, armée ennemie déjà en place) et y revient à la fin
initCampaign({
  playBattle(gg, entries, ai, heure, saison) {
    nouvellePartie(); campBattle = true; poserHeure(heure); poserSaison(saison); campReports = []; aiLevel = ai;
    seed = gg.seed; g = gg; g.kanabo = kanabo; terrainOn = true; S.useGame(g);
    clan = entries; placing = entries.slice(); sel = null; busy = false; log = []; arena = null; queue = []; newChosen = true;
    hideAccueil(); $('modal').hidden = true; render();
  },
  home(note) { showAccueil(note); },
});
if (qs.has('notuto')) hideAccueil(); else showAccueil();
