/* Kenbu 剣舞 – version 0.3 : plateau allongé de 44 cases et renforts, plateau en relief 3D (Three.js, chargé à part), arène 2D en SVG, sans framework. */
import { heurePartie, poserHeure } from './ui/heures';
import { aspectAdverse, poserAdversaire, SANS_CLAN } from './ui/blason';
import { PRISE, combat as combatDeRoute, graine, tomber, type Bande } from './engine/embuscades';
import { newCampaign } from './engine/campaign';
import { effacerEmbuscade, ouvrirEmbuscade, poserEmbuscade, retirerEmbuscade } from './ui/embuscade';
import { robeDe } from './ui/robes';
import type { Campement } from './ui/camp3d';
import { poserSaison, saisonOn, saisonPartie } from './ui/saisons';
import { fondOn, lieuPartie, poserLieu } from './ui/lieux';
import './style.css';
import './ui/depart.css';
import './ui/bandeau.css';
import './ui/fenetres.css';
import './ui/chargement.css';
import './ui/coupDecisif.css';
import { chargement, enChargement } from './ui/chargement';
import { avancement } from './ui/charger';
import * as S from './engine/board';
import * as Arena from './engine/arena';
import type { Game, Unit, ClanEntry, CombatReport, Combat, KanaboMode, Player, TerrainKey } from './engine/board';
import type { ArenaState } from './engine/arena';
import { token, TEAM, CLAN_NAME, shieldIcon, rankIcon, topMarks, chevIcon, levee, bonusIcon, troupeIcon } from './ui/pictos';
import { decide } from './ui/pick';
import { curseurArme, weaponPicto } from './ui/weaponArt';
import { statPicto, terrainPicto } from './ui/statPictos';
import { turnTagText } from './ui/turnTag';
import { ORBIT_KEY } from './ui/zoomPan';
import { poserEtiquettes } from './ui/etiquettes';
import { jouer, volumeSons, reglerVolume, vus as sonsVus, sonPret, optionsSon, reglerSon, essayerSon, forceVoix, type Essai } from './ui/son';
import { dejaVue, jouerOuverture } from './ui/ouverture';
import { pickTheme, THEME_KEY } from './ui/theme';
{ // ambiance de couleur (essai) : avant le premier affichage
  const k = pickTheme(location.search, localStorage.getItem(THEME_KEY));
  document.documentElement.dataset.theme = k;
  if (new URLSearchParams(location.search).get('theme')) try { localStorage.setItem(THEME_KEY, k); } catch { /* navigation privée */ }
}
import { terrainPlateau, terrainCombat } from './ui/terrainText';
import { phraseClan } from './ui/armeTexte';
import { survolCase } from './ui/survolCase';
import { ANNULER, AUTO, PAUSE, SOIN, bulle, picto, sceau, signe, signeAnnuler, etapes, lames, embleme, emblemeTitre, etoiles, chiffres } from './ui/bandeau';
import { etendard } from './ui/etendard';
import { armePrise } from './ui/armePrise';
import type { Arme } from './engine/armesClan';
import { gainsChamp, placerGains } from './ui/gains';
import { gainsKoku, gainsXp, kokuFinal, type GainKoku } from './engine/gains';
import { presentation, papierTroupe, portraitKamon, seigneur } from './ui/troupes';
import { Guide, BATAILLE, TON_CLAN, EN_FACE, attaquants, choixDebut, finGuide, papierGuide } from './ui/guide';
import { reglesHtml, lancerFilm, CH_BONUS } from './ui/regles';
import { BONUS, bonusEnJeu, jouerSchema, type Bonus } from './ui/schemas';
import accueilPc from './assets/accueil/accueil-pc.webp';
import imgBataille from './assets/campagne/bataille.webp';
import titreKenbu from './assets/accueil/titre-kenbu.svg';
import imgVictoire from './assets/fin/victoire.webp';
import imgDefaite from './assets/fin/defaite.webp';
import { boutonVisage, ouvrirGalerie } from './ui/galerie';
import { type Homme, brancher, caseHomme, caseLibre, cinqArmes, deuxVolets, fiche, groupe } from './ui/fiche';
import { ouvrirUsages, TITRE as TITRE_USAGES, usagesVus } from './ui/usages';
import { dehors } from './ui/dehors';
import { ouvrirClans } from './ui/clans';
import { pageApropos, pageLicences } from './ui/apropos';
import { portraitHtml, preloadPortraits, retryBrokenPortraits, portraitsLoaded, portraitCount } from './ui/portraits';
import { viesAuSurvol } from './ui/vie';
import * as Names from './engine/names';
import { GOAL, goalScroll } from './ui/objectif';
import { cadence, reglerCadence } from './ui/horloge';
import { angleDiff } from './ui/marche';
import { commandes, reglerCommandes, type Vitesse } from './ui/commandes';
import { QUALITES, dejaPropose, guetterLenteur, noterPropose, qualiteOn, reglerQualite, type Qualite } from './ui/qualite';
import { legerOn } from './ui/leger';
import { ligne, ouiNon, pageOptions, raccourcis, type Onglet } from './ui/options';
import { initCampaign, essayerCampagne, startCampaign, resumeCampaign, supprimer, ouverte as campagneOuverte, battleOver, coupDecisif, preloadCampaign, campDebug, current as campagneEnCours, type CampHost, type VueLieu } from './ui/campagne';
import { ESSAI as ESSAI_ANNEE, lireCampagne, min, parties, PLACES as MAX_PARTIES, quand, resumeBataille, resumeCampagne, type Resume } from './ui/parties';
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
/** Attente (ms de jeu, horloge.ts) : plus courte pendant un combat automatique accéléré. */
const wait = (ms: number) => (window.kenbuFast ? 0 : ms / cadence());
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
/** Bataille de campagne finie sur le plateau, sans combat dans l'arène (objectif rempli, combats réglés tout seuls) : l'étendard y dit aussi ce qu'elle rapporte. */
let finPlateau: { fighters: { owner: number; hp: number }[]; koku: number; armes?: Arme[] } | null = null, /** l'étendard de l'arène a déjà dit les koku de cette bataille */ kokuVu = false;
function nouvellePartie() { partieNo++; motParti(); finPlateau = null; kokuVu = false; enAttente.length = 0; menuEnJeu = false; abrege = null; piege = null; retirerEmbuscade(); quitterGuide(); }
function plusTard(fn: () => void, ms: number) {
  const n = partieNo;
  setTimeout(() => { if (n !== partieNo) return; if (menuEnJeu) enAttente.push(fn); else fn(); }, ms);
}
/** Suite du tour de l'adversaire, en attente de la fin d'une marche : un clic qui écourte la marche l'avance aussi. */
let abrege: (() => void) | null = null;
function apresMarche(fn: () => void, ms: number) {
  let fait = false; const une = () => { if (fait) return; fait = true; abrege = null; fn(); };
  abrege = () => plusTard(une, wait(150)); plusTard(une, ms);
}
const aiWaits: number[] = [];
const aiWaitFrom = () => { const t0 = performance.now(); return () => { if (!window.kenbuFast) aiWaits.push(performance.now() - t0); }; };
const SAVE_KEY = 'kenbu.save.v1';

interface ArenaView { c: Combat; A: ArenaState; prev: { x: number; y: number } | null; done: boolean; /** PC : ton clan se bat seul (pause possible) */ auto?: boolean }

let g: Game, clan: ClanEntry[] = [], placing: ClanEntry[] | null = null, sel: number | null = null, busy = false;
/** Une ligne du journal, ou un combat : sa ligne de résultat et le détail de ses actions (journal commun plateau + arène, choix d'Hervé le 15/12/2026). */
type LogItem = string | { h: string; l: string[] };
let logMarks: number[] = [], history: Game[] = [], log: LogItem[] = [], seed = 1;
// Décisions d'Hervé (déc. 2026) : kanabō B ; plateau allongé de 44 cases et renforts (12/12/2026), plus de réglage.
const boardSize = 5, kanabo: KanaboMode = 'B';
// Les anciennes parties sauvegardées (hexagone de 61 cases, sans renforts) se reprennent telles quelles.
const boardShape: S.BoardShape = 'allonge', renfort = true;
let arena: ArenaView | null = null;
/** Numéro du combat en cours : deux combats de suite sur le même terrain et les mêmes obstacles restent deux combats pour l'arène 3D. */
let arenaNo = 0;
/** Niveau de l'adversaire (demande d'Hervé le 15/12/2026) : plateau et arène ; ton camp, en résolution auto, joue toujours en normal. */
let aiLevel: S.AiLevel = 'normal';
/** Combat automatique en vitesse ×2 (Hervé, 23/12/2026), gardé d'un combat à l'autre. */
let autoDouble = false;
const suivreCadence = () => reglerCadence(arena?.auto && autoDouble ? 2 : 1);
let b3d: Board3D | null = null, a3d: Arena3D | null = null, b3dLoading = false, b3dFailed = false;
let queue: Combat[] = [], reports: CombatReport[] = [], turnWho: Player = 0, tutoStep = 0;
/** Campagne (choix d'Hervé le 21/12/2026) : composition d'un clan de campagne, bataille en cours et ses combats (pour le bilan). */
let campSetup = false, campBattle = false, campReports: CombatReport[] = [], campMode: 'normal' | 'honneur' = 'normal';
/** La page de composition ouverte est celle des « Trois provinces » (Hervé, 24/12/2026). */
let conquete = false;

/** Embuscade en cours (27/12/2026) : un combat de l'arène sans plateau, entre deux provinces ; `fin` le rend à la campagne. */
let piege: { fin: (units: Unit[], rep: CombatReport) => void } | null = null;
/** Première bataille guidée (choix C d'Hervé, 26/12/2026 ; src/ui/guide.ts) : jamais enregistrée, et tes réglages (`avant`) reviennent à la fin. */
let guide: Guide | null = null, avant: { aiLevel: S.AiLevel } | null = null, guideAttente = 0;
/** Ce joueur connaît déjà le jeu : on ne lui propose plus d'apprendre. Même clé que l'ancien tutoriel : qui a déjà joué n'est pas interrogé. */
const DEJA_JOUE = 'kenbu.tuto.v1';

/** Atelier des décors ouvert (F9, module d'administrateur) : rien n'est enregistré tant qu'il l'est. */
let atelier: { fermer(): void } | true | null = null, decorNo = 0, coupEssai = false; // coupEssai : coup décisif joué par l'atelier, sans étendard, ni gains, ni suite

// ---------- sauvegarde locale ----------
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { if (atelier) return; try { localStorage.setItem(k, v); } catch { /* stockage indisponible : on continue sans */ } },
  del(k: string) { if (atelier) return; try { localStorage.removeItem(k); } catch { /* idem */ } },
};
/** Essais du navigateur seulement (`kenbu.essai`, écrit par eux) : « plan » = plan à plat, « combats » = combats réglés d'un coup.
 *  Le joueur n'a plus ces choix (Hervé, 27/12/2026) : tout combat se joue dans l'arène, et le plan à plat ne sert que de secours si le relief ne démarre pas. */
const ESSAI = store.get('kenbu.essai') || '', essaiPlan = /plan/.test(ESSAI), essaiCombats = /combats/.test(ESSAI);
function saveSettings() { store.set('kenbu.settings.v1', JSON.stringify({ aiLevel, autoDouble, ...avant })); }
function loadSettings() {
  try {
    const s = JSON.parse(store.get('kenbu.settings.v1') || 'null');
    if (s) { if (S.AI_LEVELS.includes(s.aiLevel)) aiLevel = s.aiLevel; if (typeof s.autoDouble === 'boolean') autoDouble = s.autoDouble; }
  } catch { /* réglages par défaut */ }
}
interface Save { v: 1; g: Game; log: LogItem[]; seed: number; clan: ClanEntry[]; date: number }
function saveGame() {
  if (campBattle || guide) return; // une bataille de campagne se reprend depuis la carte, à son début ; la bataille guidée ne touche pas à la partie sauvegardée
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
  seed = s.seed; log = s.log; clan = s.clan; g = s.g; g.kanabo = kanabo;
  S.ensureIdentities(g); // parties sauvegardées avant les noms
  S.useGame(g); arena = null; queue = []; placing = null; poserHeure(heurePartie(seed)); poserSaison(saisonPartie(seed)); poserLieu(lieuPartie(seed));
  addLog('Partie reprise.');
  beginTurn();
}

/** Bataille rapide : l'adversaire est tiré de la partie, comme le pays, la saison et l'heure (Hervé, 24/12/2026). */
const clanPartie = (sd: number) => { const r = S.rng(sd * 7919 + 9); r(); r(); return Camp.CONQUETE[Math.floor(r() * Camp.CONQUETE.length)].clan; };
/** ?adversaire=Kurogane|Yukishiro|Shiranami|Akagiri|Homura|Mitsuboshi : clan affronté en bataille rapide, pour les essais et les captures. */
const clanEssai = new URLSearchParams(location.search).get('adversaire') || undefined;
function newGame(sd?: number) {
  if (atelier) { quitterAtelier(); return; } // fin d'une partie jouée dans l'atelier
  nouvellePartie();
  seed = sd || (Date.now() % 100000) + 1; poserHeure(heurePartie(seed)); poserSaison(saisonPartie(seed)); poserLieu(lieuPartie(seed)); // une heure fixe par bataille (Hervé, 22/12/2026)
  g = S.newGame({ seed, size: boardSize, shape: boardShape }); g.clan = clanEssai || clanPartie(seed);
  g.kanabo = kanabo; g.rules = { renfort };
  clan = []; etape = 'reglages'; placing = null; sel = null; busy = false; log = []; arena = null; queue = [];
  if (campBattle) { campBattle = false; loadSettings(); }
  $('modal').hidden = true; render();
}

// ---------- plateau ----------
const TNAME: Record<TerrainKey, string> = { plaine: 'Plaine', bambou: 'Forêt', colline: 'Colline', riziere: 'Marais' };
const PATTERNS = `<defs>
  <pattern id="tp-plaine" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M2 8 l1.5 -4 M7 6 l1 -3 M10 9 l1.4 -3" stroke="#00000030" stroke-width="1"/></pattern>
  <pattern id="tp-bambou" width="16" height="14" patternUnits="userSpaceOnUse"><path d="M4 7 L1.5 7 L4 2 L6.5 7 L4 7 L4 9 M12 13 L9.5 13 L12 8 L14.5 13 L12 13 L12 14.5" fill="none" stroke="#2e3722" stroke-width="1"/></pattern>
  <pattern id="tp-colline" width="16" height="14" patternUnits="userSpaceOnUse"><path d="M0 11 Q8 3 16 11" stroke="#5c4c30" fill="none" stroke-width="1.2"/></pattern>
  <pattern id="tp-riziere" width="14" height="7" patternUnits="userSpaceOnUse"><line x1="0" y1="5" x2="14" y2="5" stroke="#d6dedb" stroke-opacity=".35" stroke-width="1"/><path d="M4 4 l-1 -3 M4 4 l1 -3" stroke="#3f4b34" stroke-width=".9"/></pattern>
</defs>`;

function want3d() { return !b3dFailed && (!essaiPlan || !!atelier); }
/** Charge le relief 3D à part (Three.js) : l'écran d'accueil s'affiche tout de suite en 2D, puis passe en relief. */
function ensure3d() {
  $('boardwrap').classList.toggle('en-route', !b3d && want3d()); // l'ancien plan 2D et ses jetons ne se montrent pas en attendant le relief (Hervé, 24/12/2026)
  if (b3d || b3dLoading || !want3d()) return;
  b3dLoading = true;
  // plateau et arène en relief arrivent ensemble (même bibliothèque) ; si l'un perd la 3D, les deux repassent en 2D
  Promise.all([import('./ui/board3d'), import('./ui/arena3d')]).then(([M, MA]) => {
    if (!M.webglOk()) throw new Error('WebGL indisponible');
    const lost = () => { b3dFailed = true; b3d = null; a3d = null; window.kenbu3d = null; window.kenbuArena3d = null; render(); };
    b3d = new M.Board3D($('board3d') as HTMLCanvasElement, p => (p.mark ? boardPick(null, p.mark) : boardPick(p.unitId, p.cell)), { fast: () => !!window.kenbuFast, couvert: () => !$('campagne').hidden && (!enLieu || $('campagne').classList.contains('au-carnet')), onLost: lost, onSkip: () => abrege?.(), onView: z => { if (!arena) $('overview').hidden = !z; } });
    a3d = new MA.Arena3D($('arena3d') as HTMLCanvasElement, p => arenaPick(p.id, p.cell, p.near, p.at), { fast: () => !!window.kenbuFast, onLost: lost, onView: z => { if (arena) $('overview').hidden = !z; }, onImpact: () => setTimeout(() => { if (arena) render(); }), onHover: arenaTip, onEtiquettes: poserEtiquettes, onScene: on => { document.body.classList.toggle('en-scene', on); zoneSurvol(); }, onEstampe: garderCoup, onDraw: () => { placerGains(); zoneSurvol(); vueCalmee(); } });
    window.kenbu3d = b3d; window.kenbuArena3d = a3d; b3dLoading = false; render();
  }).catch(() => { b3dFailed = true; b3dLoading = false; render(); });
}
// Effets des terrains, affichés en touchant la légende (sans menu de plus) : ligne Plateau + ligne Combat.
let terrInfo: TerrainKey | null = null;
function legendHtml() {
  // légende repliée (pastilles) : toucher un terrain affiche ses effets, retoucher les masque
  const SHORT: Record<TerrainKey, string> = { plaine: 'Plaine', bambou: 'Forêt', colline: 'Colline', riziere: 'Marais' };
  $('legend').classList.toggle('open', legendOpen);
  return (['plaine', 'bambou', 'colline', 'riziere'] as TerrainKey[]).map(t => `<button class="lg ${terrInfo === t ? 'on' : ''}" data-terr="${t}" aria-expanded="${terrInfo === t}" title="${SHORT[t]} : clique pour voir les effets"><span class="tpic" style="color:var(--${t})">${terrainPicto(t, 17)}</span>${SHORT[t]}</button>`).join('')
    + `<span><i style="border:3px solid var(--bengara);background:none"></i>Ta zone</span><span>${shieldIcon()}DÉF +1</span>`
    + `<p class="tinfo">${terrInfo ? `<b>${TNAME[terrInfo]}</b><span class="tls"><b class="tl">Plateau</b><span>${terrainPlateau(terrInfo).join('<br>')}</span><b class="tl">Combat</b><span>${terrainCombat(terrInfo).join('<br>')}</span></span>` : ''}</p>`;
}
$('frise').addEventListener('click', e => {
  if (!arena || !(e.target as Element).closest('#aTerr')) return;
  arenaTerrOpen = !arenaTerrOpen; render();
});
let legendOpen = false;
/** Referme les petits panneaux posés sur le champ (terrain de l'arène, terrains du plateau, journal) ; `e` : seulement ceux que ce clic laisse dehors. Vrai si l'un d'eux était ouvert. */
function fermerVolets(e?: Event): boolean {
  const hors = (dedans: string) => !e || dehors(e, dedans); let fait = false;
  if (arena && arenaTerrOpen && hors('#frise')) { arenaTerrOpen = false; $('frise').innerHTML = arenaTagHtml(); fait = true; }
  if (legendOpen && hors('#legend,#terrChip')) { legendOpen = false; terrInfo = null; $('legend').innerHTML = legendHtml(); $('terrChip')?.setAttribute('aria-expanded', 'false'); fait = true; }
  const j = document.querySelector<HTMLDetailsElement>('#logBox'); if (j?.open && logOpen && hors('#logBox')) { logOpen = j.open = false; fait = true; }
  return fait;
}
// un clic en dehors les ferme ; sur le champ de bataille, ce clic ne fait rien d'autre : ni marche ni coup sans le vouloir (Hervé, 30/12/2026)
document.addEventListener('click', e => { if (fermerVolets(e) && (e.target as Element).closest?.('#boardwrap') && !(e.target as Element).closest('button')) { e.stopPropagation(); e.preventDefault(); } }, true);
$('legend').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button[data-terr]'); if (!b) return;
  const t = b.dataset.terr as TerrainKey;
  terrInfo = terrInfo === t ? null : t;
  $('legend').innerHTML = legendHtml();
});
function reachNow() {
  if (sel && g.phase === 'play' && !busy) { const u = g.units.find(x => x.id === sel); if (u) return S.reachable(g, u); }
  return new Map<string, S.Dest>();
}
let viewTurn = -1, ouverte: S.Game | null = null, chargee = false;
/** Plateau posé, figurines comprises : l'écran de chargement n'a plus lieu d'être. */
const plateauPret = () => !want3d() || (!!b3d && b3d.frames > 0 && b3d.figurines !== 'charge' && b3d.objets !== 'charge');
/** Écran de chargement (Hervé, 24/12/2026) : avant la première bataille seulement, et seulement si quelque chose manque encore. */
function attendreBataille() {
  if (chargee || enChargement() || window.kenbuFast || atelier || piege || g.phase === 'setup' || !$('accueil').hidden || !$('campagne').hidden) return;
  if (plateauPret()) { chargee = true; return; }
  let images = -1; // une fois tout reçu, on attend encore deux images dessinées : la première est longue à préparer
  chargement({
    part: () => (b3d ? 0.05 + 0.85 * avancement() + (b3d.objets !== 'charge' ? 0.1 : 0) : 0),
    pret: () => { if (!plateauPret()) return false; if (!b3d || !want3d()) return true; if (images < 0) images = b3d.frames; b3d.poke(); return b3d.frames >= images + 2; },
    jouable: () => !want3d() || !!b3d,
  }, () => { chargee = true; render(); });
}
/** Les lieux de la campagne (camp, village, Mikawa l'hiver) : les hommes du clan sur le vrai plateau vu de près, au crépuscule, à la saison de la marche.
 *  Une partie à part, jamais jouée : la bataille et les sauvegardes n'en savent rien. */
let enLieu: { g: S.Game; vue: VueLieu; hommes: VueLieu['hommes'] } | null = null;
type Place = [number, number, number];
/** Où se tiennent les hommes (x, z, regard en degrés : 0 = vers le joueur), écartés pour qu'aucun fanion n'en cache un autre ; au-delà, les autres sont chez eux ou sous la tente. */
const PLACES_FERMES: Place[] = [[-6.22, -0.3, 12], [-4.63, -1.4, -50], [-6.93, -1.6, 42], [-2.38, -1, -32], [-7.82, -2.6, 55], [-2.38, -3.2, -15], [-8.9, -1.4, 60], [0.04, -2.4, -45]];
const PLACES_FEU: Place[] = [[-6.9, -1.2, 25], [-3.3, -1.75, -30], [-7.9, -0.2, 60], [-3.4, 0.1, -65], [-8.9, -1.4, 45], [-5.3, -1.7, 0], [-2.4, -1.4, -40], [-1.5, -0.4, -55]];
const CAMPEMENT: Campement = { toiles: [[-9.2, -3, -6.1, -3.4, 1.15], [-4.9, -3.4, -1.2, -3, 1.15], [-10.4, -1, -9.2, -3, 1.15]], feux: [[-5.4, -0.35]] };
const VUE_LIEU = { pos: [-9.4, 2.5, 9] as [number, number, number], cible: [-4.6, 1.25, -6] as [number, number, number], fov: 30 };
function drawLieu() {
  const l = enLieu!, camp = l.vue.genre === 'camp', places = camp ? PLACES_FEU : PLACES_FERMES, use = !!b3d && want3d(); $('boardwrap').classList.toggle('v3d', use);
  $('boardwrap').classList.remove('a3d'); a3d?.setVisible(false); // après un combat, l'arène restait affichée sous le lieu : l'écran était coupé en deux (Hervé, 30/12/2026)
  if (!use || !b3d) return;
  S.useGame(l.g); b3d.setVisible(true);
  b3d.update({ terrainKey: `lieu|${l.vue.genre}|${l.vue.saison}`, radius: S.radius(), shape: l.g.shape || 'hex', cells: S.CELLS.slice(), terrain: l.g.terrain, pays: l.g.pays, zone: S.zoneOf, sel: null, marks: [],
    pawns: l.hommes.slice(0, places.length).map((m, i) => ({ id: 9000 + m.cid, owner: 0, type: m.type, robe: robeDe({ ...m, id: m.cid, owner: 0 }), q: 0, r: 0, guard: false, level: S.level(m.xp), slot: 0, of: 1, weapon: m.weapon, pose: { x: places[i][0], z: places[i][1], regard: places[i][2] * Math.PI / 180 } })) });
  b3d.cadrer(VUE_LIEU); b3d.camper(camp ? CAMPEMENT : null);
}
function lieu(vue: VueLieu | null, pret?: () => void) {
  document.body.classList.toggle('en-lieu', !!vue);
  if (!vue) { if (enLieu) { enLieu = null; b3d?.camper(null); b3d?.cadrer(null); b3d?.setVisible(false); } return; }
  // le même lieu reste en place : seuls les hommes changent (une recrue arrive, un homme part)
  const meme = enLieu && enLieu.vue.genre === vue.genre && enLieu.vue.saison === vue.saison;
  enLieu = { g: meme ? enLieu!.g : S.newGame({ seed: 5, size: boardSize, shape: 'allonge', pays: 'plaine' }), vue, hommes: vue.hommes }; const moi = enLieu;
  poserHeure('crepuscule'); poserSaison(vue.saison); poserLieu(vue.genre === 'camp' ? 'temple' : 'hameau'); ensure3d(); drawLieu();
  // une image du lieu tient la place tant que le relief n'est pas entièrement posé
  let images = -1; const attendre = () => {
    if (enLieu !== moi) return; if (b3d && !$('boardwrap').classList.contains('v3d') && want3d()) drawLieu();
    if (b3d && want3d() && b3d.figurines !== 'charge' && b3d.objets !== 'charge') { if (images < 0) images = b3d.frames; b3d.poke(); if (b3d.frames >= images + 3) { pret?.(); return; } }
    if (want3d()) setTimeout(attendre, 60);
  }; attendre();
}
/** L'homme du clan sous ce point de l'écran, dans un lieu en relief. */
function hommeSous(x: number, y: number) { const v = enLieu && b3d && want3d() ? b3d.pionSous(x, y) : null; return v && { cid: v.id - 9000, x: v.x, y: v.y }; }
function drawBoard() {
  if (enLieu) { ensure3d(); drawLieu(); return; }
  ensure3d(); attendreBataille();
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
  Object.values(groups).forEach(list => list.forEach((u, i) => pawns.push({ id: u.id, ...(u.id === g.objective?.cible ? { etendard: GOAL.messager.kanji } : {}), owner: u.owner, type: u.type, robe: robeDe(u), q: u.q, r: u.r, guard: S.guarded(u), level: S.level(u.xp), slot: i, of: list.length, attacking: !!u.attacking, weapon: u.owner === 0 || u.revealed ? u.weapon : undefined })));
  if (g.turnCount !== viewTurn) { viewTurn = g.turnCount; b3d.overview(false); } // chaque nouveau tour repart de la vue d'ensemble (demande d'Hervé), en gardant l'angle choisi par le joueur
  b3d.update({ terrainKey: `${decorNo}|${saisonOn()}|${fondOn()}|${g.seed}|${g.size}|${g.shape || 'hex'}|${g.terrainOn}|${g.objective?.kind || ''}|${aspectAdverse()}`, radius: S.radius(), shape: g.shape || 'hex', cells: S.CELLS.slice(), terrain: g.terrain, pays: g.pays, zone: S.zoneOf, pawns, sel, marks, ...(g.objective && !(g.objective.kind === 'messager' && g.objective.manque) ? { goal: { cells: g.objective.cells.map(cellOf), kanji: g.objective.kind === 'messager' ? '' : GOAL[g.objective.kind].kanji, ...(g.objective.kind === 'riz' ? { riz: g.objective.brule || [] } : {}) } } : {}) });
  if (g.phase === 'placement' && ouverte !== g && !enChargement()) { ouverte = g; b3d.ouvrir(); if (g.caches) b3d.envol(g.caches.units[0]); } // une fois par bataille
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

/** Pions dont l'arme est déjà connue. */
/** Une nouvelle du champ de bataille, sur une bande de papier en haut au milieu : elle ne prend aucun clic et part au suivant. Le journal la garde. */
function nouvelle(t: string) {
  addLog(t); motParti(); if (navigator.webdriver && window.kenbuFast) return;
  const el = document.createElement('div'); el.className = 'motchamp'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el);
  setTimeout(() => window.addEventListener('pointerdown', motParti, { capture: true, once: true }), 400);
}
function motParti() { document.querySelector('.motchamp')?.remove(); }
/** Des hommes cachés viennent de se montrer : découverts par l'un des nôtres (`par`), ou sortis d'eux-mêmes. */
const cachesAvant = () => g.caches?.units.map(u => u.id) || [];
function direCaches(avant: number[], par?: Unit): number {
  const reste = cachesAvant(), sortis = g.units.filter(u => avant.includes(u.id) && !reste.includes(u.id)), n = sortis.length; if (!n) return 0;
  nouvelle(par ? `${capF(S.unitLabel(par))} découvre ${n > 1 ? `${['', '', 'deux', 'trois'][n] || n} hommes cachés` : 'un homme caché'}.` : n > 1 ? `${['', '', 'Deux', 'Trois'][n] || n} hommes sortent de leur cachette.` : 'Un homme sort de sa cachette.');
  return n;
}
const connues = () => new Set(g.units.filter(u => u.revealed).map(u => u.id));
/** Un monomi vient de passer à côté d'ennemis : le journal dit quelles armes il a découvertes. Renvoie le nombre d'armes. */
function direReperes(avant: Set<number>): number {
  const neufs = g.units.filter(u => u.revealed && !avant.has(u.id)), du = (t: string) => (t.startsWith('le ') ? 'du ' + t.slice(3) : 'de ' + t);
  neufs.forEach(u => { const m = g.units.find(x => x.type === 'monomi' && x.owner !== u.owner && S.dist(x, u) === 1); if (m) addLog(`${capF(S.unitLabel(m))} découvre l'arme ${du(S.unitLabel(u))} : ${S.WEAPONS[u.weapon].name.toLowerCase()}.`); });
  return neufs.length;
}

/** Toucher le plateau (2D ou 3D) : même décision dans les deux vues. */
function boardPick(unitId: number | null, cell: S.Hex | null) {
  if (busy || arena) return;
  const a = decide(g, sel, unitId, cell);
  if (a.kind === 'place') {
    if (placing && placing.length) {
      try { S.addUnit(g, 0, placing[0].type, placing[0].weapon, a.q, a.r, { name: placing[0].name, portrait: placing[0].portrait, xp: placing[0].xp, wounds: placing[0].wounds, cid: placing[0].cid, kit: placing[0].kit, renom: placing[0].renom }); placing.shift(); } catch { /* case invalide : on ignore */ }
      render();
    }
  } else if (a.kind === 'move') {
    const u = g.units.find(x => x.id === a.id)!;
    logMarks.push(log.length); history.push(S.clone(g)); // « Annuler » défait ce déplacement seulement (et efface sa ligne du journal)
    const vus = connues(), caches = cachesAvant(); S.move(g, a.id, a.q, a.r);
    addLog(`${capF(S.unitLabel(u))} avance de ${a.cost} point${a.cost > 1 ? 's' : ''}` + (a.attack ? ' et attaque !' : '.'));
    if (direReperes(vus) + direCaches(caches, u)) { history = []; logMarks = []; } // ce qu'on a découvert ne se désapprend pas : plus d'« Annuler » jusqu'au prochain déplacement
    if (a.attack || g.movesLeft === 0) sel = null;
    render();
    if (a.attack) jouer('P3', { dans: boardWalkLeft() });
  } else if (a.kind === 'select') { sel = a.id; if (a.id !== null) jouer('P1'); render(); }
}

/** Plateau : la souris arrêtée sur une case dit son terrain (survolCase.ts) ; sur un pion, celui de la case où il se tient. */
/** Case du plateau sous la souris (relief ou plan 2D) ; un pion compte pour sa case. */
function caseSous(e: PointerEvent): S.Hex | null {
  if (b3d && e.target === $('board3d')) { const k = b3d.pick(e.clientX, e.clientY), u = g!.units.find(x => x.id === k.unitId); return k.mark || (u ? { q: u.q, r: u.r } : k.cell); }
  const t = e.target as Element, u = g!.units.find(x => x.id === +(t.closest<SVGElement>('.unit')?.dataset.id ?? -1)), h = t.closest<SVGElement>('.hex');
  return u ? { q: u.q, r: u.r } : h ? { q: +h.dataset.q!, r: +h.dataset.r! } : null;
}
let caseLue: S.Hex | null = null; // case dont le nom est affiché
const effacerCase = survolCase([$('board3d'), $('board')], e => {
  if (arena || !g || (g.phase !== 'play' && g.phase !== 'placement')) return null;
  const c = caseSous(e), t = c && g.terrain[S.key(c.q, c.r)]; if (!c || !t) return null;
  let p: { x: number; y: number } | null;
  if (b3d && e.target === $('board3d')) p = b3d.montrerCase(c);
  else { const b = $('board').querySelector(`.hex[data-q="${c.q}"][data-r="${c.r}"]`)!.getBoundingClientRect(); p = { x: b.x + b.width / 2, y: b.y + b.height * 0.2 }; }
  if (!p) return null;
  caseLue = c; return { ...p, nom: TNAME[t] };
}, e => { // le contour dessiné d'abord : un fanion voisin ou un rocher qui passe devant ne fait pas clignoter le nom
  if (!caseLue || !g) return false;
  if (b3d && e.target === $('board3d') && b3d.dansCase(caseLue, e.clientX, e.clientY)) return true;
  const c = caseSous(e); return !!c && c.q === caseLue.q && c.r === caseLue.r;
}, o => {
  const el = $('casetip'); el.hidden = !o; if (!o) { b3d?.montrerCase(null); return; }
  el.textContent = o.nom; const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, o.x - w / 2))) + 'px'; el.style.top = Math.round(Math.max(4, o.y - h)) + 'px';
});

/** Étiquette du pion survolé dans l'arène (PC) : une fine ligne avec chevrons de rang, arme et étoiles, sans nom ni PV (Hervé, 21/12/2026). Posée au-dessus de sa tête. */
/** Zone de mouvement d'un autre guerrier, allié (Hervé, 26/12/2026) ou adversaire, tant que la souris est sur sa figurine ou sur son portrait (Hervé, 24/12/2026 : il fallait
 *  cliquer sur lui, et la caméra partait). Sur la figurine d'un ennemi qu'on peut attaquer, on vise pour frapper : la zone
 *  n'y vient que si la souris s'y arrête (Hervé, 25/12/2026 : de deux ashigaru côte à côte, l'un ne montrait jamais la sienne) ; son portrait la montre tout de suite. Refaite si les pions bougent, absente pendant sa marche et une fois le combat fini. */
const ARRET_CIBLE = 700; // ms
let survole: number | null = null, survoleT0 = 0, arretCible = 0, portraitSurvole: number | null = null, zoneSig = '';
function zoneSurvol() {
  if (!a3d) return;
  const A = arena && !arena.done && !arena.A.winner && !a3d.enScene() ? arena.A : null, id = portraitSurvole ?? survole, f = A && id !== null ? Arena.fighter(A, id) : null;
  const vise = portraitSurvole === null && id !== null && assauts().has(id) && performance.now() - survoleT0 < ARRET_CIBLE;
  const vu = A && f && !(f.owner === 0 && f.id === A.active) && Arena.debout(f) && !vise && a3d.bigView() && !a3d.enMarche(f.id) ? f : null;
  const sig = vu ? [arenaKey(A!), vu.id, vu.move, ...A!.fighters.map(o => (Arena.debout(o) ? o.x + ',' + o.y : '-'))].join() : '';
  if (sig === zoneSig) return; zoneSig = sig;
  a3d.zoneAutre(vu && { id: vu.id, owner: vu.owner, x: vu.x, y: vu.y, cases: [...Arena.reach(A!, vu).values()].map(c => ({ x: c.x, y: c.y })) });
}
// ---------- attaquer en un seul geste (choix A d'Hervé, 25/12/2026) ----------
/** Ennemis que le pion du joueur peut frapper ce tour-ci, avancée comprise ; recalculé quand l'arène change. */
let assautsVus: Map<number, Arena.Assaut[]> | null = null;
const assauts = () => assautsVus ??= (() => { const A = arena && !arena.done && !arena.A.winner && !arena.auto && !busy ? arena.A : null, f = A && Arena.fighter(A, A.active); return A && f && f.owner === 0 ? Arena.assauts(A, f) : new Map(); })();
/** Le taishō a choisi « Ordre » : on attend l'allié qui jouera tout de suite (choix A d'Hervé, 25/12/2026) */
let ordonne: number | null = null;
const alliesOrdre = () => { const f = arena && !busy && ordonne !== null && arena.A.active === ordonne ? Arena.fighter(arena.A, ordonne) : null; return f ? Arena.aOrdonner(arena!.A, f).map(o => o.id) : []; };
function choisirOrdre(oui: boolean) { ordonne = oui ? arena!.A.active : null; arenaFocus = null; if (oui) { retirerPapier(); viser(null); } a3d?.montrerCamp(oui ? 0 : null); render(); }
/** Montre l'allié désigné par la souris, sur l'arène ou dans la file du bandeau. */
function viserOrdre(id: number | null) { const ids = alliesOrdre(), vise = id !== null && ids.includes(id) ? id : null; a3d?.ordonner(ids.length ? { ids, vise } : null); if (ids.length) $('arena3d').style.cursor = vise !== null ? 'pointer' : ''; }
/** Kit de soin, des deux camps : le bruit, et « +3 PV » un instant au-dessus de celui qu'on soigne. */
function soigner(geste: () => void, id: number) { const pv = () => Arena.fighter(arena!.A, id)!.hp, avant = pv(); geste(); jouer('A22'); a3d?.soigner(id, pv() - avant); }
function donnerOrdre(id: number) { ordonne = null; Arena.doOrdre(arena!.A, id); jouer('A21'); arena!.prev = null; arenaFocus = null; render(); arenaTick(); }
/** Repli (signe choisi par Hervé, 25/12/2026) : le pion marche jusqu'au bord de son camp s'il le faut, puis sort. */
function replier() {
  const A = arena!.A, id = A.active!, s = Arena.repliDe(A, Arena.fighter(A, id)!)?.sortie; if (!s) return;
  const sort = () => { Arena.doRepli(A); arena!.prev = null; arenaFocus = null; busy = false; render(); arenaTick(); };
  a3d?.montrerRepli(null); if (!s.va) return sort();
  Arena.doMove(A, s.x, s.y); arena!.prev = null; arenaFocus = null; busy = true; render(); if (A.active !== id) return arenaTick();
  plusTard(() => { if (arena?.A === A) sort(); }, wait(gestLeft()));
}
/** La souris sur « Repli » montre le bord du camp, et le chemin du pion s'il peut y arriver. */
function zoneRepli(oui: boolean) {
  const A = arena?.A, f = oui && A && !busy ? Arena.fighter(A, A.active) : null, r = f && Arena.repliDe(A!, f);
  a3d?.montrerRepli(f && r ? { id: f.id, bord: f.bord, sortie: r.sortie || null } : null);
}
/** Ennemi visé par la souris et coup que donnerait un clic : l'épée remplace la flèche, ses dégâts, le chemin et la case d'où part le coup s'affichent. */
let visee: Arena.Assaut | null = null, souris: { x: number; y: number } | null = null;
/** Coup visé en ce point : l'ennemi sous la souris (sa figurine ou sa case), frappé du côté où elle se trouve ; au milieu de lui, le meilleur coup. */
function coupVise(x: number, y: number): Arena.Assaut | null {
  if (!a3d?.bigView() || ordonne !== null || !assauts().size || a3d.enMarche(arena!.A.active!) || pionTenu() !== null) return null;
  const A = arena!.A, c = a3d.caseSous(x, y), id = [a3d.outlineAt(x, y), c && Arena.occupant(A, c.x, c.y)?.id].find(i => i != null && assauts().has(i)), l = id != null ? assauts().get(id) : undefined; if (!l) return null;
  if (l.length < 2) return l[0];
  const t = Arena.fighter(A, id!)!, pied = a3d.cellScreen(t.x, t.y), tete = a3d.dessusPion(t.id)!, dx = x - (pied.x + tete.x) / 2, dy = y - (pied.y + tete.y) / 2; if (Math.hypot(dx, dy) < 10) return visee && l.includes(visee) ? visee : l[0];
  const ecart = (a: Arena.Assaut) => { const p = a3d!.cellScreen(a.x, a.y); return Math.abs(angleDiff(Math.atan2(dy, dx), Math.atan2(p.y - pied.y, p.x - pied.x))) - (a === visee ? 0.15 : 0); }; // un peu d'avance à celui déjà montré : il ne clignote pas entre deux cases
  return l.reduce((a: Arena.Assaut, b: Arena.Assaut) => (ecart(b) < ecart(a) ? b : a));
}
function viser(v: Arena.Assaut | null) {
  if (v === visee) return; visee = v; if (!a3d) return;
  const A = arena?.A, f = A && Arena.fighter(A, A.active);
  $('arena3d').style.cursor = v ? curseurArme(v.t.melee ? 'sabre' : 'fleche') : '';
  a3d.viser(v && f ? { id: v.t.id, touches: [v.t, ...(v.t.also ? [v.t.also] : []), ...(v.t.riposte ? [{ id: f.id, dmg: v.t.riposte, kill: v.t.riposte + v.prix >= f.hp }] : [])], de: v.va ? { x: v.x, y: v.y } : null, elan: v.va && v.t.why?.includes('charge') ? Arena.course({ ...f, x: v.x, y: v.y, elan: Arena.elans(A!, f).get(v.x + ',' + v.y) }) : [], why: v.t.why || [] } : null);
}
/** Un clic sur l'ennemi visé : le pion avance s'il le faut, puis frappe. */
function assaut(v: Arena.Assaut) {
  const A = arena!.A, id = A.active, frappe = () => { Arena.doAttack(A, v.t.id); arena!.prev = null; arenaFocus = null; busy = false; render(); arenaTick(); };
  if (!v.va) return frappe();
  Arena.doMove(A, v.x, v.y); arena!.prev = null; arenaFocus = null; render(); if (A.active !== id) return arenaTick();
  // frappé en quittant un ennemi : on voit ce coup, puis la marche, avant le sien ; sinon il frappe au bout de sa marche, sans attendre
  const reste = v.prix ? wait(gestLeft()) : 0; if (!reste) return frappe();
  busy = true; render(); plusTard(() => { if (arena?.A === A) frappe(); }, reste + 30);
}
/** La souris bouge dans l'arène, ou l'arène change sous elle : ennemi visé, et prix à payer pour quitter ses ennemis, annoncé sur la case où le pion irait. */
let caseVue = '';
function suivreSouris() {
  if (ordonne !== null && !alliesOrdre().length) ordonne = null;
  if (ordonne !== null) { const c = souris && a3d ? a3d.caseSous(souris.x, souris.y) : null, o = c && Arena.occupant(arena!.A, c.x, c.y); viserOrdre(souris && a3d ? a3d.outlineAt(souris.x, souris.y) ?? o?.id ?? null : null); return; }
  viser(souris ? coupVise(souris.x, souris.y) : null);
  const A = arena && !arena.done && !arena.A.winner && !busy ? arena.A : null, f = A && !A.moved ? Arena.fighter(A, A.active) : null, el = $('casetip');
  const c = souris && f && f.owner === 0 && a3d?.bigView() && !a3d.enMarche(f.id) ? (visee ? (visee.va ? visee : null) : a3d.caseSous(souris.x, souris.y)) : null, ici = c && Arena.reach(A!, f!).has(c.x + ',' + c.y) ? c : null;
  const pv = ici ? Arena.auPassage(A!, f!, ici).reduce((s, k) => s + k.dmg, 0) : 0, cle = pv ? [ici!.x, ici!.y, pv].join() : '';
  if (!cle) { if (caseVue) { el.hidden = true; caseVue = ''; } return; }
  caseVue = cle; el.innerHTML = `<span class="figtip coup"><b>−${Math.min(pv, f!.hp)} PV en partant${pv >= f!.hp ? ' †' : ''}</b></span>`; el.hidden = false;
  const p = a3d!.cellScreen(ici!.x, ici!.y), w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2))) + 'px'; el.style.top = Math.round(Math.max(4, p.y - (visee ? h / 2 : h + 6))) + 'px'; // au milieu de la case d'où part le coup : le chemin s'arrête à son bord
}
/** Le pion vient d'arriver, ou la caméra de s'arrêter, sous une souris immobile : on regarde de nouveau ce qu'elle vise. */
let bougeait = false;
function vueCalmee() { const b = !!arena && !!souris && (a3d!.walkLeft() > 0 || a3d!.camState().gliding); if (bougeait && !b) setTimeout(suivreSouris); bougeait = b; }
$('arena3d').addEventListener('pointermove', e => { const p = e as PointerEvent; if (p.pointerType !== 'mouse') return; souris = p.buttons ? null : { x: p.clientX, y: p.clientY }; suivreSouris(); });
['pointerleave', 'wheel'].forEach(n => $('arena3d').addEventListener(n, () => { souris = null; suivreSouris(); }, { passive: true }));
// ---------- première bataille guidée ----------
/** Bataille guidée lancée par l'administrateur (F9) : les petits papiers des bonus reviennent tous, comme pour un nouveau joueur, sans toucher à ceux du vrai joueur. */
let essaiGuide = false, bonusEssai: string | null = null;
/** Atelier (F9) : une embuscade, autant de fois qu'on veut ; rien n'est enregistré, et l'accueil revient à la fin. */
function essayerEmbuscade(bande: Bande) {
  quitterAtelier(); $('modalBody').innerHTML = '';
  const rand = S.rng(Date.now() % 99991), au = <T>(l: readonly T[]) => l[Math.floor(rand() * l.length)], clan = Names.fillIdentities([{ type: 'roi', weapon: 'katana' }, { type: 'hatamoto', weapon: 'nodachi' }, { type: 'soldat', weapon: 'yumi' }] as ClanEntry[], rand);
  const c = newCampaign({ seed: Math.floor(rand() * 99990) + 1, mode: 'normal', ai: aiLevel, clan, recit: false }), pays = bande === 'nobushi' ? ['montagne', 'foret'] : ['plaine', 'delta'], n = au(c.nodes.filter(x => x.step > 1 && x.kind !== 'chateau' && (bande === 'chasseurs' || pays.includes(x.relief)))) || c.nodes[1];
  tomber(c, n.id, bande);
  jouerEmbuscade(combatDeRoute(c), graine(c), bande, n.province, aiLevel, au(['aube', 'crepuscule'] as const), au(['printemps', 'ete', 'automne', 'hiver'] as const), au(['temple', 'hameau', 'torrent'] as const), () => showAccueil());
}
function essayerGuide(question: boolean) {
  quitterAtelier(); essaiGuide = true;
  if (question) demanderGuide(); else lancerGuide();
}
function demanderGuide() { $('modalBody').className = 'card'; $('modalBody').innerHTML = choixDebut(); $('modal').hidden = false; }
function lancerGuide() {
  if (atelier) quitterAtelier();
  store.set(DEJA_JOUE, '1'); campSetup = conquete = false; newGame(BATAILLE.seed); newChosen = true; if (essaiGuide) bonusEssai = '';
  $('modalBody').innerHTML = ''; $('campagne').hidden = true; hideAccueil();
  avant = { aiLevel }; aiLevel = BATAILLE.ai; guide = new Guide();
  poserHeure(BATAILLE.heure); poserSaison(BATAILLE.saison); poserLieu(BATAILLE.lieu);
  g = S.newGame({ seed, size: boardSize, shape: boardShape, pays: BATAILLE.pays }); g.clan = BATAILLE.clan; g.kanabo = kanabo; g.rules = { renfort }; g.phase = 'placement';
  clan = S.avecKits(Names.fillIdentities(TON_CLAN(), S.rng(seed))); placing = clan.slice(); render();
}
function quitterGuide() {
  if (!guide) return;
  guide = null; bonusEssai = null; clearTimeout(guideAttente); if (avant) ({ aiLevel } = avant); avant = null; $('papier').hidden = true; $('papier').innerHTML = '';
}
/** Montre le papier de l'étape en cours, ou l'efface dès que le geste est fait. */
function suivreGuide() {
  if (!guide) return;
  clearTimeout(guideAttente);
  // un geste est encore en cours dans l'arène : le papier attend qu'il soit fini
  const reste = arena && !window.kenbuFast ? Math.max(gestLeft(), camWait(), pionTenu() !== null ? 100 : 0) : 0;
  if (reste) guideAttente = window.setTimeout(suivreGuide, reste + 100);
  const e = guide.suivre({ g, aPlacer: placing?.length || 0, choisi: sel !== null, busy: busy || !!reste || ordonne !== null, arene: arena }), el = $('papier');
  if (guide.vues.has('garde') && !reglesVues().includes('garde')) noterRegle('garde'); // déjà expliquée : son autre papier ne vient plus
  if (!e || (reste && e === 'fin')) { delete el.dataset.etape; if (!papier) { el.hidden = true; el.innerHTML = ''; el.classList.remove('guide'); } return; }
  retirerPapier();
  const h = papierGuide(e, placing?.[0], arena ? Arena.fighter(arena.A, arena.A.active)?.weapon : undefined), neuf = el.dataset.etape !== e;
  if (neuf || el.dataset.homme !== String(placing?.length || arena?.A.active || 0)) { el.innerHTML = h; el.dataset.etape = e; el.dataset.homme = String(placing?.length || arena?.A.active || 0); el.classList.add('guide'); }
  el.hidden = false; $('overview').style.top = Math.round(el.getBoundingClientRect().bottom + 8) + 'px'; // « Vue d'ensemble » passe sous le papier
  // les deux lames ne se voient que si un pion qui peut attaquer est choisi : on le choisit pour le joueur
  if (neuf && e === 'attaque') { const l = attaquants(g); if (!l.some(u => u.id === sel)) { sel = l[0].id; render(); } }
}
// ---------- papier « au bon moment » ----------
/** Règle de combat expliquée par un petit papier et son schéma, la première fois qu'elle compte pour un pion du joueur (choix d'Hervé, 25/12/2026).
    Une seule fois par règle, une seule par tour de pion ; le clic suivant l'efface, et il ne bloque aucune case. */
const BONUS_KEY = 'kenbu.bonus.v1', LU = 1500;
let papier: { regle: Bonus; pion: number; t0: number } | null = null, papierTour = '', papierAttente = 0;
const reglesVues = () => (bonusEssai ?? store.get(BONUS_KEY) ?? '').split(',');
function noterRegle(b: Bonus) { const l = [...reglesVues().filter(Boolean), b].join(); if (bonusEssai !== null) bonusEssai = l; else store.set(BONUS_KEY, l); }
function poserPapier() {
  clearTimeout(papierAttente);
  const v = arena, f = v && !v.done && !v.A.winner && !v.auto && !busy ? Arena.fighter(v.A, v.A.active) : null;
  if (papier && papier.pion !== f?.id) retirerPapier();
  if (!v || !f || f.owner !== 0 || papier || guide?.vue || ordonne !== null || atelier || window.kenbuFast || !$('modal').hidden || !$('accueil').hidden) return;
  const reste = Math.max(gestLeft(), camWait(), pionTenu() !== null ? 100 : 0); if (reste) { papierAttente = window.setTimeout(poserPapier, reste + 100); return; }
  const tour = [arenaNo, v.A.round, f.id].join(); if (tour === papierTour) return;
  const vues = reglesVues(), regle = bonusEnJeu(v.A, f).find(b => !vues.includes(b)); if (!regle) return;
  papierTour = tour; $('papier').classList.remove('guide'); papier = { regle, pion: f.id, t0: performance.now() };
  const el = $('papier'), b = BONUS[regle];
  el.innerHTML = `<div class="dessin"></div><div><h3>${b.nom}${regle === 'quitter' ? '' : bonusIcon(regle, 30)}</h3><b>${b.effet.replace(' +', '\u00a0+')}</b><p>${b.phrase}</p><button>Toutes les règles</button></div>`;
  el.hidden = false; el.style.bottom = Math.round(innerHeight - $('actionbar').getBoundingClientRect().top + 14) + 'px';
  jouerSchema(el.querySelector<HTMLElement>('.dessin')!, [regle], undefined, 2);
}
/** Efface le papier ; s'il n'est resté qu'un instant, le joueur n'a pas pu le lire : il reviendra à un autre tour. */
function retirerPapier(lu = false) {
  clearTimeout(papierAttente); if (!papier) return;
  if (lu || performance.now() - papier.t0 >= LU) noterRegle(papier.regle);
  papier = null; $('papier').hidden = true; $('papier').innerHTML = '';
}
document.addEventListener('pointerdown', e => { if (papier && !(e.target as Element).closest('#papier button')) retirerPapier(); }, { capture: true });
$('papier').addEventListener('click', e => { if ((e.target as Element).closest('#guideMuet')) { guide!.muet = true; render(); } else if ((e.target as Element).closest('button')) { retirerPapier(true); showTuto(CH_BONUS); } });
/** Pion sous la souris (son étiquette est posée par etiquettes.ts) : montre la zone d'un adversaire. */
function arenaTip(id: number | null) {
  if (id !== survole) { survoleT0 = performance.now(); clearTimeout(arretCible); if (id !== null) arretCible = window.setTimeout(zoneSurvol, ARRET_CIBLE + 10); }
  survole = id; zoneSurvol();
}
// Alt tenue dans l'arène : repères de tous les pions (preventDefault : sinon Alt ouvre le menu du navigateur sous Windows)
document.addEventListener('keydown', e => { if (e.key === 'Alt' && arena && a3d?.bigView()) { e.preventDefault(); a3d.showAllMarks(true); } });
document.addEventListener('keyup', e => { if (e.key === 'Alt' && arena) { e.preventDefault(); a3d?.showAllMarks(false); } });
window.addEventListener('blur', () => a3d?.showAllMarks(false));

let arenaFocus: number | null = null, focusFor: number | null = null; // pion dont la fiche est mise en avant (touché sur l'arène ou dans les fiches)
/** Toucher l'arène (2D ou relief) : un pion (attaquer une cible, sinon voir sa fiche) ou une case (s'y déplacer). */
function arenaPick(id: number | null, cell: { x: number; y: number } | null, near: number | null = null, at?: { x: number; y: number; doigt: boolean }) {
  if (!arena || busy) return;
  const A = arena.A;
  const f = arena.done || A.winner ? null : Arena.fighter(A, A.active);
  const mine = !!f && f.owner === 0 && !busy;
  if (ordonne !== null) { // l'allié désigné joue tout de suite ; un clic ailleurs renonce à l'ordre
    const ids = alliesOrdre(), sur = cell ? Arena.occupant(A, cell.x, cell.y)?.id : null, qui = [id, sur, near].find(i => i != null && ids.includes(i));
    if (qui != null) donnerOrdre(qui); else choisirOrdre(false); return;
  }
  // ennemi visé : ce qui est montré est ce qui arrive. Au doigt, rien n'est visé d'avance : le premier toucher montre, le second frappe
  const v = mine && at ? coupVise(at.x, at.y) : null;
  if (v) { if (at!.doigt && v.t.id !== visee?.t.id) { viser(v); return; } const w = at!.doigt ? visee! : v; viser(null); assaut(w); return; }
  viser(null);
  // ordre (remarque d'Hervé : en 3D, un pion peut cacher une case) : cible touchée > case dorée sous le doigt > cible sur la case > examiner le pion
  const targets = mine ? Arena.targets(A, f!) : [];
  const attack = (tid: number) => { Arena.doAttack(A, tid); arena!.prev = null; arenaFocus = null; render(); arenaTick(); };
  if (id !== null && targets.some(x => x.id === id)) { attack(id); return; }
  if (mine && cell && !A.moved && Arena.reach(A, f!).has(cell.x + ',' + cell.y)) { arena.prev = { x: f!.x, y: f!.y }; Arena.doMove(A, cell.x, cell.y); arenaFocus = null; render(); if (A.active !== f!.id) { arena.prev = null; arenaTick(); } return; } // tombé en quittant un ennemi : la main passe
  const onCell = cell ? targets.find(t => { const o = Arena.fighter(A, t.id); return !!o && o.x === cell.x && o.y === cell.y; }) : undefined;
  if (onCell) { attack(onCell.id); return; }
  // rien d'exact sous la souris, mais elle est dans la silhouette d'un pion (entre un bras et le corps, par exemple) : c'est lui, comme pour l'étiquette au survol
  if (id === null && near !== null && targets.some(x => x.id === near)) { attack(near); return; }
  const who = id ?? near; if (who !== null) examine(who);
}
/** Pion touché dans l'arène ou dans la frise : sa fiche, et la caméra glisse vers lui ; le toucher encore revient au pion qui joue (ou ramène la vue sur lui si elle a été déplacée depuis). */
function examine(id: number) {
  const cam = a3d && want3d() && Arena.debout(Arena.fighter(arena!.A, id)!) ? a3d : null, close = arenaFocus === id && (!cam || !cam.follows || cam.isOn(id));
  arenaFocus = close ? null : id; render(); if (!close) { cam?.focusOn(id); render(); }
}

// ---------- panneau ----------
/** « Bataille rapide » choisi sur l'écran d'accueil : on ne repropose pas de reprendre la partie (Hervé, 21/12/2026 : doublon). */
let newChosen = false;
/** Noms et portraits du clan en cours de composition (tirés au hasard, sans doublon). */
let nameMsg = '';
function nameClan() { Names.fillIdentities(clan, S.rng((Date.now() % 99991) + clan.length + 1)); }
function renameEntry(i: number, raw: string) {
  const c = clan[i]; if (!c) return;
  nameMsg = Names.renommer(c, raw, clan.filter(o => o !== c)); render();
}
/** « La galerie » : choisir le visage d'un guerrier pendant la composition du clan. */
function choisirVisage(i: number) {
  const c = clan[i], autres = clan.filter(o => o !== c); nameMsg = '';
  ouvrirGalerie({ owner: 0, type: c.type, lire: () => ({ name: c.name!, portrait: c.portrait! }), pris: new Map([...Names.visages(autres)].map(k => [k, 'Déjà dans ton clan'])),
    visage: n => Names.changerVisage(c, n, autres, S.rng(Date.now() % 99991)), nom: n => Names.renommer(c, n, autres), fermer: render }, `[data-visage="${i}"]`);
}

// état du journal retenu dès le clic : l'événement « toggle » vient après coup, et si l'écran était redessiné entre les deux, le journal refermé
// se rouvrait et cachait des cases (GitHub, 23/12/2026 : clics sans effet dans l'arène)
document.addEventListener('click', e => { const d = (e.target as Element).closest?.('#logBox > summary')?.parentElement as HTMLDetailsElement | undefined; if (d) logOpen = !d.open; }, true);
document.addEventListener('toggle', e => { const t = e.target as HTMLDetailsElement; if (t.id === 'logBox') { logOpen = t.open; const ol = t.querySelector<HTMLElement>('#log'); if (ol && t.open) ol.scrollTop = ol.scrollHeight; } }, true);
// corbeille du bouton « Retirer ce pion » : rond, sans fond, pour ne pas ressembler aux cases d'armes (remarque d'Hervé le 15/12/2026)
const TRASH = '<svg class="trash" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v5M9.4 6.5v5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Ligne de choix sur un filet, sans boîtes : le choix fait se lit en sépia plein (design system). */
const choix = (label: string, items: { attr: string; on: boolean; t: string }[]) => `<div class="dopt" role="radiogroup" aria-label="${label}">${items.map(i => `<button class="${i.on ? 'on' : ''}" ${i.attr} role="radio" aria-checked="${i.on}">${i.t}</button>`).join('')}</div>`;
const choixNiveau = () => choix('Difficulté de l\'adversaire', S.AI_LEVELS.map((l, n) => ({ attr: `data-lvl="${l}"`, on: aiLevel === l, t: `<span class="lvd" aria-hidden="true">${[0, 1, 2].map(k => `<em class="${k <= n ? 'f' : ''}">${k <= n ? '●' : '○'}</em>`).join('')}</span>${AI_NAMES[l]}` })));
/** Levée du clan en rangée de chevrons : employée à la couleur du clan, les `vides` derniers (à employer) en pâle. */
const rangChev = (n: number, h: number, vides = 0) => `<span class="chevs" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i >= n - vides ? 'v' : ''}">${chevIcon(h)}</i>`).join('')}</span>`;
/** Troupe qu'on vient de recruter : son petit papier se tait tant que la souris reste sur sa tuile, sinon il cacherait l'homme qui arrive. */
let recrutee: S.UnitType | null = null;
document.addEventListener('pointermove', e => { if (recrutee && !(e.target as Element).closest?.('.dtuile.muet')) { recrutee = null; document.querySelector('.dtuile.muet')?.classList.remove('muet'); } });

/** Commencer une partie, en deux pages (Hervé, 31/12/2026 : « niveau difficulté et mode devraient être à part ») : l'adversaire et le mode, puis les hommes. */
let etape: 'reglages' | 'clan' = 'reglages';
/** L'homme dont la fiche est à droite, à la composition du clan. */
let pionVu = 0;
const CAMP_MODE = { normal: 'Une bataille perdue peut être recommencée une fois.', honneur: 'Aucun retour en arrière : chaque défaite compte.' };
const jeuNeuf = () => (!campSetup ? 'rapide' : conquete ? 'provinces' : 'campagne');
const NEUF = {
  campagne: { titre: 'Nouvelle campagne', dit: `Quatre années, ${Camp.STEPS} étapes chacune. Deux années perdues de suite, et le shogun reprend tes terres.`, en: 'Ton adversaire', go: 'Partir en campagne' },
  provinces: { titre: 'Les trois provinces', dit: 'Ton clan tient Mikawa. Prends les trois provinces voisines, dans l\'ordre que tu veux. Chaque terre prise te donne son riz après chaque victoire. Si ton taishō meurt, un survivant prend sa place.', en: 'Tes adversaires', go: 'Partir à la conquête' },
  rapide: { titre: 'Bataille rapide', dit: 'Une seule bataille : le clan rival, le terrain, la saison et l\'heure sont tirés au hasard. L\'adversaire ne verra l\'arme d\'un pion qu\'après l\'avoir combattu.', en: 'Ton adversaire', go: 'Placer mes pions' },
};
const page = (titre: string, cls: string, html: string) => `<div class="depart" role="dialog" aria-modal="true" aria-label="${titre}"><div class="dfond"></div><div class="dpage ${cls}">${html}</div></div>`;
function reglagesNeufs() {
  const jeu = jeuNeuf(), T = NEUF[jeu], s = jeu === 'rapide' && !newChosen ? readSave() : null;
  const reprise = s ? `<div class="dreprise"><h3>Partie en cours</h3><p>Tour ${Math.floor(s.g.turnCount / 2) + 1}, sauvegardée le ${new Date(s.date).toLocaleDateString('fr-FR')}.</p><button id="resume">Reprendre la partie</button><button id="dropSave">Abandonner</button></div>` : '';
  const mode = choix('Mode de campagne', (['normal', 'honneur'] as const).map(m => ({ attr: `data-cmode="${m}"`, on: campMode === m, t: m === 'normal' ? 'Normal' : 'Honneur' })));
  return page(T.titre, 'dregles', `<div class="dqui">${jeu === 'rapide' ? `<img class="dchat" src="${imgBataille}" alt="">` : seigneur()}</div>
    <div class="dreg"><h2>${T.titre}</h2><p>${T.dit}</p>${reprise}
      <h3>${jeu === 'provinces' ? '' : emblemeTitre(1, 24)}${T.en}</h3>${choixNiveau()}
      ${jeu === 'campagne' ? `<h3>Mode</h3>${mode}<p class="petit">${CAMP_MODE[campMode]}</p>` : ''}</div>
    <div class="dpied"><button id="campBack">Retour</button><button id="composer">Composer mon clan</button></div>`);
}
/** La fiche d'un homme qu'on compose : son nom et son visage se changent, son arme se choisit. */
function fichePion(i: number): string {
  const c = clan[i], T = S.TYPES[c.type], lord = campSetup && i === clan.findIndex(x => x.type === 'roi');
  return fiche(c as Homme, { cle: String(i), rang: lord ? 'Ton taishō' : T.name, plus: boutonVisage(`data-visage="${i}"`, c.name || T.name),
    nom: `<input class="nmin" data-nm="${i}" value="${esc(c.name || '')}" maxlength="${Names.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" title="Changer le nom" aria-label="Nom du ${T.name.toLowerCase()} (3 à 6 lettres)">`,
    actes: cinqArmes(c as Homme, k => `data-wc="${i}:${k}"`), coin: `<button class="cret" data-del="${i}" aria-label="Retirer ce pion" title="Retirer ce pion">${TRASH}</button>` });
}
/** La page standard des hommes (fiche.ts), pour composer son clan : ses hommes à gauche, la fiche d'un seul à droite, le recrutement dessous. */
function setupPanel() {
  if (etape === 'reglages') return reglagesNeufs();
  const jeu = jeuNeuf(), T = NEUF[jeu], cap = campSetup ? Camp.capFor(0) : 6, pts = S.clanCost(clan.map(c => c.type)), reste = Math.max(0, cap - pts), lord = clan.findIndex(c => c.type === 'roi');
  pionVu = Math.max(0, Math.min(pionVu, clan.length - 1));
  const ok = campSetup ? lord >= 0 && pts <= cap : pts === cap;
  const manque = nameMsg || (!clan.length ? '' : campSetup ? (lord < 0 ? 'Il faut un taishō pour mener l\'armée.' : '') : reste ? `Ta levée n'est pas complète : il t'en reste ${reste}.` : '');
  const cases = clan.map((c, i) => caseHomme(c as Homme, { cle: String(i), attrs: `data-pion="${i}"`, on: i === pionVu, rang: campSetup && i === lord ? 'Ton taishō' : undefined, etat: S.WEAPONS[c.weapon].name }));
  const raison = reste ? 'Ta levée ne suffit pas.' : 'Clan complet.';
  const recruter = `<div class="drec" role="group" aria-label="${reste ? 'Recruter' : 'Clan complet'}">${S.TYPE_KEYS.map(t => { const n = S.TYPES[t].cost, non = n > reste; return `<div class="dtuile${t === recrutee ? ' muet' : ''}"><button data-add="${t}" ${non ? 'disabled' : ''} aria-label="Ajouter : ${S.TYPES[t].name}, ${levee(n)}"${clan.length ? ` aria-describedby="bulle-${t}"` : ''}>${troupeIcon(t, 38)}<span>${S.TYPES[t].name}</span>${rankIcon(t, 17)}</button>${clan.length ? papierTroupe(t, non ? raison : '') : ''}</div>`; }).join('')}</div>`;
  return page(T.titre, `dclan deux${clan.length ? '' : ' vide'}`, `<div class="dtete">${campSetup ? portraitKamon() : ''}<div><h2>${T.titre}</h2>${campSetup ? '<p>Fujikawa Kamon, daimyō du clan, dirige la bataille. Le taishō mène ses hommes au combat.</p>' : ''}</div><h3>${emblemeTitre(0, 26)}Ton clan</h3><span class="dban">${rangChev(cap, 20, reste)}<span><small>Levée :</small> ${pts} sur ${cap}</span></span></div>
    ${clan.length ? deuxVolets(groupe([...cases, ...Array.from({ length: reste }, () => caseLibre)], 3), fichePion(pionVu)) + `<div class="bas">${recruter}</div>`
      : `${presentation(campSetup ? 'Choisis un taishō, qui mènera l\'armée, puis ses troupes.' : 'Choisis tes troupes : ta levée est de 6.')}<div class="bas">${recruter}</div>`}
    <div class="dpied">${manque ? `<span class="manque" role="alert">${esc(manque)}</span>` : ''}<button id="campBack">Retour</button>${campSetup ? '' : '<button id="randClan">Clan au hasard</button>'}<button id="${campSetup ? 'toCamp' : 'toPlace'}" ${ok ? '' : 'disabled'}>${T.go}</button></div>`);
}
const AI_NAMES: Record<S.AiLevel, string> = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
const volTxt = () => (volumeSons() ? volumeSons() + ' %' : 'Coupés');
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
    + '<h3>Image</h3>' + ligne('Qualité', 'qualite', QUALITES, qualiteOn(), 'Normal : moins d\'herbe et d\'ombres de feuilles, pour un ordinateur modeste. La netteté est la même.') + (pleinPossible() ? ouiNon('Plein écran', 'plein', estPlein()) : '')
    + (b3dFailed ? '<p class="petit">Le relief n\'a pas pu démarrer sur cet ordinateur : le plateau s\'affiche à plat.</p>' : '');
  if (o === 'partie') return `<h3>Adversaire</h3>${choixNiveau()}<h3>Combats</h3>`
    + ouiNon('Coups décisifs', 'scenes', c.scenes, 'Une courte scène quand un chef ou le dernier ennemi tombe ; un clic la passe');
  if (o === 'raccourcis') return raccourcis(lettres.g, lettres.d);
  if (o === 'apropos') return pageApropos();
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
/** Placement : file du clan (placés, prochain, suivants), consigne courte et boutons, dans le bandeau du bas (maquette B choisie par Hervé le 15/12/2026). */
function placeBar(bar: HTMLElement) {
  const next = placing && placing[0], done = clan.length - (placing ? placing.length : 0);
  const typeTag = (t: S.UnitType) => `<span class="utype"><i class="rk">${rankIcon(t, 11)}</i>${S.TYPES[t].long}</span>`;
  const wpn = (k: S.WeaponKey) => `<span class="pwpn">${weaponPicto(k, 18)}${S.WEAPONS[k].name}</span>`;
  const head = next ? `<div class="pnext"><b>À placer : ${esc(next.name || S.TYPES[next.type].name)}</b>${typeTag(next.type)}${wpn(next.weapon)}</div>` : ''; // tous placés : le sceau du milieu le dit déjà
  const hint = next ? `<p class="phint">Clique sur une case dorée de ta zone (<b>bord rouge</b>${S.shape() === 'allonge' && !want3d() ? ', à gauche' : ''}). Tant qu'il reste dans sa zone, un pion garde <b>DÉF +1</b>.</p>` : '';
  const some = g.units.some(u => u.owner === 0);
  const queue = `<div class="pqueue">${clan.map((c, i) => `<span class="pq ${i < done ? 'done' : i === done ? 'next' : ''}" title="${esc(c.name || S.TYPES[c.type].name)}">${portraitHtml({ ...c, owner: 0 }, i === done ? 88 : 66)}<small>${esc(c.name || S.TYPES[c.type].name)}</small></span>`).join('')}</div>`;
  bar.innerHTML = `<div class="bin">${queue}<div class="pmid">${head}${hint}</div><i class="bv"></i>${terrChip()}<div class="bact">${next ? '<button id="autoPlace" class="blien">Placement auto</button>' : ''}${some && next ? picto('resetPlace', ANNULER, 'Retirer mes pions', 'Tu recommences le placement depuis le début.') : ''}</div></div>`;
}
/** Tous les pions sont placés : le sceau vient au milieu du champ, là où le joueur regarde ; en bas à droite, Hervé le cherchait à chaque partie (26/12/2026). */
function sceauDepart() {
  const el = $('pret'), pret = g.phase === 'placement' && !!placing && !placing.length && g.units.some(u => u.owner === 0);
  if (el.hidden !== pret) return; // déjà dans le bon état : ne pas rejouer son apparition
  el.hidden = !pret; el.innerHTML = pret ? '<p>Tes hommes sont en place.</p><button id="start" class="psceau">Commencer la bataille</button><button id="resetPlace" class="plien">Replacer mes hommes</button>' : '';
}

function playPanel() {
  // la carte d'état ne sert plus qu'en fin de partie (choix d'Hervé) : le tour en cours est dit par la barre d'action, le n° de tour par le coin du plateau
  // pendant que la fenêtre de fin est ouverte, pas de carte « Victoire / Défaite » en double derrière
  const end = g.winner === null || finPlateau || !$('modal').hidden ? '' : `<div class="card"><div class="status"><span class="who p${g.winner === 1 ? 1 : 0}">${g.draw ? 'Partie nulle' : g.winner === 0 ? 'Victoire !' : 'Défaite'}</span></div>
    <p class="muted" style="margin:6px 0 0">Partie terminée au tour ${turnNo()}.</p>
    <div class="btns"><button class="primary" id="restart">Bataille rapide</button></div></div>`;
  return end;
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
const logList = () => {
  const it = journalItems();
  return `<ol id="log" class="jlog">${it.map((x, i) => typeof x === 'string' ? `<li${i === it.length - 1 ? ' class="last"' : ''}>${esc(x)}</li>`
    : `<li class="jgrp"><b>⚔ ${esc(x.h)}</b><ol>${x.l.map((l, j) => `<li${i === it.length - 1 && j === x.l.length - 1 ? ' class="last"' : ''}>${esc(l)}</li>`).join('')}</ol></li>`).join('')}</ol>`;
};
/** PC : la dernière action du journal, en haut entre « Vue d'ensemble » et les boutons aide/menu ; un clic ouvre le journal complet (idée d'Hervé, 14/12/2026). */
function logTopHtml() {
  return `<details class="logtop" id="logBox" ${logOpen ? 'open' : ''}><summary title="Ouvrir le journal complet" aria-label="Journal : dernière action"><span class="last">${esc(lastAction())}</span></summary>${logList()}</details>`;
}
/** Le journal est replié par défaut (demande d'Hervé), il s'ouvre d'un clic. */
let logOpen = false;

// ---------- bandeau du bas ----------
function combatNote() {
  return S.combatsPending(g).map(c => `combat ${c.att.length} contre ${c.def.length}`).join(', ');
}
const turnNo = () => Math.floor(g.turnCount / 2) + 1;
function turnTag() {
  const el = $('turntag'), show = !arena && g.phase === 'play' && g.winner === null;
  el.hidden = !show; el.textContent = show ? turnTagText(turnNo(), g.calm) : '';
  el.classList.toggle('warn', show && S.DRAW_TURNS - g.calm <= 10);
  // rouleau de l'objectif (campagne), dès le placement ; pas dans l'arène
  const ob = $('objectif'); ob.hidden = arena !== null || !g.objective || (g.phase !== 'play' && g.phase !== 'placement');
  const aPlacer = g.phase === 'placement' && !!placing?.length;
  ob.classList.toggle('grand', aPlacer); ob.innerHTML = ob.hidden ? '' : goalScroll(g, esc, aPlacer);
}
/** PC : pion sélectionné, à gauche du bandeau (portrait, nom, vie en lames, chiffres nus), puis la chip du terrain où il se trouve. */
function selChip() {
  const u = sel ? g.units.find(x => x.id === sel) : null;
  if (!u) return `<span class="selchip empty">Clique sur un pion pour voir où il peut aller, ou sur un pion adverse pour l'examiner.</span><i class="bv"></i>${terrChip()}`;
  const known = u.owner === 0 || u.revealed || S.maitre(u), t = g.terrain[S.key(u.q, u.r)], garde = S.guarded(u);
  const st = S.stats({ ...u, weapon: known ? u.weapon : 'katana' }, t);
  return `<span class="selchip p${u.owner}">${portraitHtml(u, 96)}${bidHtml(u, known ? S.WEAPONS[u.weapon].name : 'arme inconnue', S.pvDe({ ...u, weapon: known ? u.weapon : 'katana' }), st.hp, etoiles(S.level(u.xp), u.xp), !!u.perdu)}`
    + chiffres([[st.att, 'Attaque'], [st.def, 'Défense', garde ? '<sup title="Bonus de défense : n\'a jamais quitté sa zone">+1</sup>' : ''], [known ? st.dmg : '?', 'Dégâts'], [known ? st.init : '?', 'Initiative']])
    + `</span><i class="bv"></i>${terrChip(t)}`;
}
/** Un combattant dans une phrase : « Goro », « le chef », « un nobushi » ; avec `de` : « de Goro », « du chef », « d'un nobushi ». */
function nomme(f: { name?: string; type: S.UnitType; bande?: string }, de = false) {
  const n = f.name || S.TYPES[f.type].name;
  return f.bande ? (n === 'Chef' ? (de ? 'du chef' : 'le chef') : (de ? 'd\'' : '') + 'un ' + n.toLowerCase()) : (de ? 'de ' : '') + n;
}
/** Nom, rang, arme et vie d'un pion dans un bandeau PC. */
function bidHtml(u: { owner: Player; type: S.UnitType; name?: string; bande?: string }, arme: string, hp: number, max: number, plus = '', total = false) {
  return `<span class="bid"><span class="bnm"><b class="who">${esc(u.name || S.TYPES[u.type].name)}</b><span class="bty">${u.bande ? '' : rankIcon(u.type, 17) + troupeIcon(u.type, 20)}<span>${u.bande ? 'Sans clan' : S.TYPES[u.type].name}, ${esc(arme.toLowerCase())}</span></span>${plus}</span><span class="bpv">${lames(u.owner, hp, max)}<b title="Points de vie">${hp > 0 ? hp + (total ? `<small>/${max}</small>` : '') : 'tombé'}</b></span></span>`;
}
/** Chip du terrain : l'ouvrir montre les effets des quatre terrains. */
function terrChip(t?: TerrainKey) {
  return `<button id="terrChip" class="bchip" data-t="${t || ''}" aria-expanded="${legendOpen}" title="Effets des terrains">${t ? terrainPicto(t, 20) + TNAME[t] : 'Terrains'}</button>`;
}
/** PC, plateau : les sandales à dépenser, puis à la même place que « Terminer » de l'arène le sceau « Finir le tour ». */
function boardAct(mine: boolean, can: boolean, note: string) {
  if (!mine) return '<div class="bact"><span class="bpas"><b>L\'adversaire joue</b></span></div>';
  const undo = history.length ? signeAnnuler('undo', 'Ton dernier pion déplacé revient sur ses pas.') : '';
  // trois places fixes (Hervé, 23/12/2026 : « Annuler » bougeait d'un clic à l'autre) : sandales ou combats à venir, « Annuler », puis le texte ou le sceau
  const places = (g1: string, g3: string) => `<div class="bact btour"><span class="bt1">${g1}</span><span class="bt2">${undo}</span><span class="bt3">${g3}</span></div>`;
  const pas = [0, 1, 2].map(i => `<i class="step ${i < g.movesLeft ? 'on' : ''}">${statPicto('move', 34)}</i>`).join('');
  const dots = `<span class="dots" role="img" aria-label="Points de déplacement restants : ${g.movesLeft}">${pas}</span>`;
  // tenir le col : on peut finir sans tout dépenser ; les sandales restent à côté du sceau tant qu'il y a des pas à faire
  if (can && g.movesLeft && S.canMoveAny(g)) return places(`<span class="blibre">${dots}${note ? `<span class="bpas"><span>${note}</span></span>` : ''}</span>`, sceau('endTurn', 'Finir le tour'));
  if (can) return places(`<span class="bpas droite">${g.movesLeft ? '<b>Plus aucun pas possible</b>' : ''}${note ? `<span>${note}</span>` : ''}</span>`, sceau('endTurn', 'Finir le tour'));
  return places(dots, `<span class="bpas"><span>${g.movesLeft} point${g.movesLeft > 1 ? 's' : ''} à dépenser</span>${note ? `<span>${note}</span>` : ''}</span>`);
}
function actionBar() {
  const bar = $('actionbar');
  sceauDepart();
  if (arena) { arenaBar(bar); return; }
  const placeOnBar = g.phase === 'placement';
  bar.classList.toggle('place', placeOnBar);
  if (placeOnBar) { bar.hidden = false; document.body.classList.add('hasbar'); placeBar(bar); return; }
  const show = g.phase === 'play' && g.winner === null;
  bar.hidden = !show; document.body.classList.toggle('hasbar', show);
  if (finPlateau) { bar.hidden = false; document.body.classList.add('hasbar'); bar.innerHTML = `<div class="bin"><div class="bact fini" style="margin-left:auto">${sceau('bFin', 'Continuer')}</div></div>`; return; }
  if (!show) { bar.innerHTML = ''; return; }
  const mine = g.turn === 0 && !busy, can = mine && S.canEndTurn(g);
  bar.innerHTML = `<div class="bin">${selChip()}${boardAct(mine, can, capF(combatNote()))}</div>`;
}
function arenaBar(bar: HTMLElement) {
  bar.hidden = false; document.body.classList.add('hasbar'); bar.innerHTML = arenaBand();
}
/** PC : bandeau de l'arène, de gauche à droite : pion qui joue (ou pion examiné), file « Ensuite », les deux signes, « Terminer », combat automatique. */
function arenaBand() {
  const p = arenaParts(), view = arena!, A = view.A, { f, mine, s, over } = p, W = S.WEAPONS[s.weapon], hp = Math.max(0, shp(s));
  const mod = (k: Arena.ModKey) => { const m = s.mods?.[k]; return m ? `<em class="${m.v > 0 ? 'up' : 'dn'}" title="${m.v > 0 ? '+' : '−'}${Math.abs(m.v)} : ${esc(m.why)}">${m.v > 0 ? '▲' : '▼'}</em>` : ''; };
  const sheet = `<div class="asheet p${s.owner} ${hp <= 0 ? 'dead' : ''}" id="asheet" data-fig="${s.id}"><button class="bvis" data-fig="${s.id}" aria-label="${s.id === A.active ? "Montrer ce pion dans l'arène" : "Revenir au pion qui joue"}" title="${s.id === A.active ? "Montrer ce pion dans l'arène" : "Revenir au pion qui joue"}">${portraitHtml(s, 96, hp <= 0)}</button>${f && s.id !== f.id ? `<span class="breg">Tu regardes ce pion, ${esc(nomme(f))} joue</span>` : ''}${bidHtml(s, W.name, hp, s.max, '', true)}`
    + chiffres(([['att', 'Attaque'], ['def', 'Défense'], ['dmg', 'Dégâts'], ['init', 'Initiative'], ['move', 'Mouvement']] as [Arena.ModKey, string][]).map(([k, n]) => [statVal(s, k), n, mod(k)])) + '</div>';
  const tile = (id: number) => { const x = Arena.fighter(A, id)!, h = Math.max(0, shp(x)), nom = `${esc(figLine(x))}${h ? '' : ', tombé'}`;
    return `<button class="ftile p${x.owner} ${id === arenaFocus ? 'focus' : ''} ${h ? '' : 'dead'}" data-fig="${id}" aria-label="${nom}" title="${nom} · INI ${x.s.init}"><span class="frk">${portraitHtml(x, 66, !h)}${embleme(x.owner)}</span>${lames(x.owner, h, x.max)}</button>`; };
  const now = p.now.filter(id => id !== f?.id), part = (ids: number[], lab: string) => ids.length ? `<div class="fpart"><small>${lab}</small><div>${ids.map(tile).join('')}</div></div>` : '';
  const strip = `<div class="afrise" id="afrise"><div class="fstrip" id="fstrip">${over ? part([...new Set([...p.now, ...p.next])], 'Encore debout') : part(now, 'Ensuite') + part(p.later, `Tour ${Math.min(A.round + 1, 26)}`)}${part(p.partis, 'Repliés')}${part(p.dead, 'Tombés')}</div></div>`;
  const auto = over ? '' : view.auto ? picto('aAuto', PAUSE, 'Pause', 'Tu reprends la main.', '', 'run') : picto('aAuto', AUTO, 'Combat automatique', 'Ton clan se bat seul, tu peux mettre en pause.');
  const vite = `<button id="aVite" class="bpi vite" aria-pressed="${autoDouble}" aria-label="Vitesse ×2"><b>×2</b>${bulle('Vitesse ×2', autoDouble ? 'Le combat va deux fois plus vite. Clique pour revenir au rythme normal.' : 'Le combat automatique va deux fois plus vite.')}</button>`;
  let act: string;
  if (over) act = `<div class="bact fini">${sceau('aNext', 'Continuer')}</div>`;
  else if (view.auto) act = `<div class="bact"><span class="bpas"><b>Ton clan se bat seul</b></span><button id="aMain" class="blien">Reprendre la main</button>${vite}${auto}</div>`;
  else if (!mine) act = `<div class="bact"><span class="bpas"><b>${f!.owner ? `Tour ${esc(nomme(f!, true))}` : 'Un instant…'}</b>${f!.owner ? `<span>${f!.bande ? 'sans clan' : 'clan adverse'}</span>` : ''}</span>${auto}</div>`;
  else {
    const e = etapes({ fait: A.moved, possible: Arena.reach(A, f!).size > 0 }, p.arme);
    // marche faite : le signe des sandales devient « Annuler », à la même place et de la même taille
    const pas = A.moved && view.prev ? signeAnnuler('aUndo', `${esc(f!.name || S.TYPES[f!.type].name)} revient à sa case de départ.`) : signe(statPicto('move', 29), e.pas, e.pas === 'done' ? 'Déplacé' : e.pas === 'on' ? 'Déplace-toi' : 'Bloqué');
    const soin = Arena.healTargets(A, f!).length ? `<button id="aHeal" class="sg soin" aria-label="Kit de soin : +${Arena.KIT_HEAL} PV"><span class="g">${SOIN}</span><small>Soin +${Arena.KIT_HEAL}</small><span class="btip" role="tooltip"><b>Kit de soin</b>+${Arena.KIT_HEAL} PV à toi ou à un allié collé, sans perdre ton tour. Un par tour. Reste ${f!.kit} kit${(f!.kit || 0) > 1 ? 's' : ''}.</span></button>` : '';
    // se mettre en garde (choix d'Hervé, 25/12/2026) : à la place de l'attaque, jamais deux tours de suite
    const pg = Arena.peutGarder(A, f!), garde = `<button id="aGarde" class="sg soin garde ${pg ? 'on' : 'non'}" aria-label="Se mettre en garde"${pg ? '' : ' aria-disabled="true"'}><span class="g">${bonusIcon('garde', 32)}</span><small>Garde</small><span class="btip" role="tooltip"><b>Se mettre en garde</b>${pg ? 'Au lieu d\'attaquer. Le premier coup reçu au contact est divisé par deux, puis ton pion riposte.' : 'Pas deux tours de suite : il était en garde au tour d\'avant.'}</span></button>`;
    // ordre du taishō et repli (choix d'Hervé, 25/12/2026) : chaque signe n'est là que lorsqu'il peut servir
    const allies = Arena.aOrdonner(A, f!), ordre = allies.length ? `<button id="aOrdre" class="sg soin garde ordre on" aria-label="Donner un ordre" aria-pressed="${ordonne !== null}"><span class="g">${bonusIcon('ordre', 32)}</span><small>Ordre</small><span class="btip" role="tooltip"><b>Donner un ordre</b>${ordonne !== null ? 'Clique sur l\'allié qui jouera tout de suite, ou ici pour renoncer.' : 'Au lieu d\'attaquer : l\'allié choisi joue tout de suite, où qu\'il soit. Une fois par combat.'}</span></button>` : '';
    const r = Arena.repliDe(A, f!), qui = esc(f!.name || S.TYPES[f!.type].name), sort = !!r?.sortie && !r.mortel;
    const repli = r ? `<button id="aRepli" class="sg soin garde repli ${sort ? 'on' : 'non'}" aria-label="Se replier"${sort ? '' : ' aria-disabled="true"'}><span class="g">${bonusIcon('repli', 32)}</span><small>Repli</small><span class="btip" role="tooltip"><b>Se replier</b>${!r.sortie ? `${qui} est trop loin du bord de ton camp ce tour-ci.` : r.mortel ? `${qui} tomberait en quittant l'ennemi.` : `${qui} sort par le bord de ton camp et reste en vie${r.sortie.prix ? `, avec ${r.sortie.prix} PV de moins en quittant l'ennemi` : ''}. Pas d'expérience pour lui. Un seul homme par bataille.`}</span></button>` : '';
    // place gardée pour les signes qui peuvent encore apparaître pendant ce tour (kit, droit au repli) : « Annuler » ne bouge pas
    act = `<div class="bact n${[garde, ordre, A.repli?.includes(f!.id), f!.kit || A.soigne].filter(Boolean).length}"><div class="steps">${pas}<span class="li"></span>${signe(weaponPicto(f!.weapon, 44), e.arme, e.arme === 'non' ? 'Hors de portée' : 'Attaque')}<p class="btip ahint" id="ahint" role="tooltip">${p.hint}</p></div>${garde}${ordre}${repli}${soin}${sceau('aPass', 'Terminer')}${auto}</div>`;
  }
  return `<div class="bin abar" id="aturn">${sheet}<i class="bv"></i>${strip}${act}</div>`;
}
const replierSiPossible = () => { const r = Arena.repliDe(arena!.A, Arena.fighter(arena!.A, arena!.A.active)!); if (r?.sortie && !r.mortel) replier(); };
function arenaButton(id: string) {
  if (!arena) return;
  if (id !== 'aOrdre' && id !== 'aVite') ordonne = null; // un autre geste renonce à l'ordre
  if (id === 'aPass') { Arena.pass(arena.A); arena.prev = null; arenaTick(); }
  else if (id === 'aGarde') { const A = arena.A, f = Arena.fighter(A, A.active)!; if (!Arena.peutGarder(A, f)) return; Arena.doGarde(A); arena.prev = null; arenaFocus = null; arenaTick(); }
  else if (id === 'aOrdre') choisirOrdre(ordonne === null);
  else if (id === 'aRepli') replierSiPossible();
  else if (id === 'aUndo' && arena.prev) { ordonne = null; Arena.undoMove(arena.A, arena.prev.x, arena.prev.y); arena.prev = null; render(); }
  else if (id === 'aHeal') {
    // kit de soin : soigne l'allié collé le plus mal en point, lui-même compris
    const A = arena.A, f = Arena.fighter(A, A.active)!, t = Arena.healTargets(A, f).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (t) { soigner(() => Arena.doHeal(A, t.id), t.id); arena.prev = null; arenaFocus = null; render(); } // il peut encore se déplacer et frapper
  }
  else if (id === 'aAuto' || id === 'aMain') {
    // Hervé, 22/12/2026 : le combat se déroule sous les yeux du joueur, et le même picto devient une pause qui rend la main
    arena.auto = !arena.auto; arenaFocus = null; suivreCadence();
    if (arena.auto) { jouer('A25'); if (!busy) { arena.prev = null; arenaTick(); return; } }
    render();
  }
  else if (id === 'aVite') { autoDouble = !autoDouble; suivreCadence(); saveSettings(); render(); }
  else if (id === 'aNext') endArena();
}
function undoStep() {
  if (!history.length || g.turn !== 0 || busy) return;
  g = S.clone(history.pop()!);
  // le journal ne garde pas les déplacements annulés (demande d'Hervé) : on efface leurs lignes au lieu d'écrire « annulé »
  const m = logMarks.pop();
  if (m !== undefined && m <= log.length) log.length = m;
  sel = null; render();
}
{
  const bar = $('actionbar'), AUTO_VITE = /^a(Auto|Main|Vite)$/;
  // combat automatique : le bandeau se redessine sans cesse ; entre l'appui et le relâché, le bouton était remplacé et le clic perdu (23/12/2026)
  bar.addEventListener('pointerdown', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (b && e.button === 0 && arena && AUTO_VITE.test(b.id)) arenaButton(b.id);
  });
  bar.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
    if (AUTO_VITE.test(b.id) && e.detail > 0) return; // souris : déjà fait à l'appui (ci-dessous) ; le clavier passe ici
    if (b.id.startsWith('a') && arena) arenaButton(b.id);
    else if (b.id === 'terrChip') { e.stopPropagation(); legendOpen = !legendOpen; terrInfo = legendOpen ? (b.dataset.t as TerrainKey) || 'plaine' : null; b.setAttribute('aria-expanded', String(legendOpen)); $('legend').innerHTML = legendHtml(); }
    else if (b.id === 'undo') undoStep();
    else if (b.id === 'endTurn') finishTurn();
    else if (b.id === 'bFin') bilanCampagne();
    else placeButton(b.id);
  });
}
// raccourcis clavier (PC) : Entrée = fin du tour, Retour arrière = annuler
document.addEventListener('keydown', e => {
  const t = e.target as HTMLElement;
  if (t && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName) || !$('modal').hidden || !$('accueil').hidden || !$('campagne').hidden) return;
  const v3 = arena ? a3d : b3d, k = e.code; // la place des touches, pas la lettre : A et E en français, Q et E ailleurs, toujours sous la main gauche
  if (v3 && (k === 'KeyQ' || k === 'KeyE') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); v3.orbit(ORBIT_KEY * (k === 'KeyQ' ? -1 : 1) * (commandes.invX ? -1 : 1), 0); return; }
  if (arena) { if (e.key === ' ' && a3d) { e.preventDefault(); a3d.overview(); } else if (e.key === 'Backspace') { e.preventDefault(); if (ordonne !== null) choisirOrdre(false); else if (!busy && arena.A.moved) arenaButton('aUndo'); } return; } // arène : Espace = vue d'ensemble, comme sur le plateau
  if (e.key === 'Enter') { const b = document.getElementById('endTurn') as HTMLButtonElement | null; if (b && !b.disabled) { e.preventDefault(); finishTurn(); } }
  else if (e.key === 'Backspace') { e.preventDefault(); undoStep(); }
  else if (e.key === ' ' && b3d) { e.preventDefault(); b3d.overview(); }
});
$('overview').addEventListener('click', () => (arena ? a3d : b3d)?.overview());
// PC : la frise de l'arène est dans le bandeau du bas ; toucher un portrait montre sa fiche juste à côté
$('actionbar').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLButtonElement>('#afrise button[data-fig], #asheet button[data-fig]'); if (!b || !arena) return; const id = +b.dataset.fig!;
  if (alliesOrdre().includes(id)) { donnerOrdre(id); return; }
  if (b.closest('#asheet') && id !== arena.A.active && !arena.done && !arena.A.winner) { arenaFocus = null; render(); } else examine(id); }); // grand portrait : ramène toujours au pion qui joue, absent de la file
// survoler un portrait montre la zone de ce guerrier, comme survoler sa figurine
$('actionbar').addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' ? (e.target as Element).closest<HTMLElement>('#afrise button[data-fig], #asheet button[data-fig]') : null; portraitSurvole = arena && b ? +b.dataset.fig! : null; zoneSurvol(); if (ordonne !== null) viserOrdre(portraitSurvole);
  zoneRepli(!!(e.target as Element).closest('#aRepli')); });
$('actionbar').addEventListener('focusin', e => zoneRepli(!!(e.target as Element).closest('#aRepli')));
$('actionbar').addEventListener('pointerleave', () => { portraitSurvole = null; zoneSurvol(); zoneRepli(false); if (ordonne !== null) viserOrdre(null); });
// le casque ouvre le menu principal
$('menu').addEventListener('click', e => { e.stopPropagation(); ouvrirMenu(); });

function render() {
  effacerCase();
  poserAdversaire(campSetup || g?.phase === 'setup' ? undefined : g?.clan); // couleurs et emblème du clan affronté
  document.body.classList.toggle('inarena', !!arena); $('actionbar').classList.toggle('arena', !!arena);
  actionBar(); turnTag();
  const inPlay = !!g && g.phase === 'play';
  $('logTop').innerHTML = inPlay ? logTopHtml() : '';
  if (logOpen) { const ol = document.querySelector<HTMLElement>('#logTop #log'); if (ol) ol.scrollTop = ol.scrollHeight; }
  const fr = $('frise');
  if (arena && arena.A.active !== focusFor) { focusFor = arena.A.active; arenaFocus = null; } // nouveau pion qui joue : sa fiche revient
  if (arena) { // frise, étiquette et panneau d'abord : l'arène en relief se cadre entre eux
    $('panel').innerHTML = ''; // tout est dans le bandeau du bas (arenaBand)
    fr.innerHTML = arenaTagHtml(); fr.hidden = false;
    $('boardwrap').classList.remove('v3d'); if (b3d) b3d.setVisible(false); ensure3d(); { const t = pionTenu(); drawArena(); if (pionTenu() !== t) actionBar(); } finDeCombat(); // après le dessin : l'arène sait alors combien dure le dernier geste
    const ov = $('overview'); ov.hidden = !a3d?.offView(); ov.style.top = ''; suivreGuide(); poserPapier();
    return; }
  fr.hidden = true; fr.innerHTML = ''; arenaFocus = null; arenaTerrOpen = false; retirerPapier();
  $('boardwrap').classList.remove('a3d'); if (a3d) a3d.setVisible(false);
  // panneau avant le plateau : le relief se cadre autour (le placement passe dans le bandeau du bas, sans panneau)
  $('panel').innerHTML = g.phase === 'setup' ? setupPanel() : g.phase === 'placement' ? '' : playPanel();
  finDeCombat(); drawBoard(); $('overview').hidden = !b3d?.zoomed(); $('overview').style.top = ''; suivreGuide(); // bouton « Vue d'ensemble » de l'écran affiché (plateau ou arène)
}
function placeButton(id: string) {
  if (id === 'autoPlace' && placing) { S.autoPlace(g, 0, placing); placing = []; render(); }
  else if (id === 'resetPlace') { g.units = g.units.filter(u => u.owner !== 0); placing = clan.slice(); render(); }
  else if (id === 'start') startGame();
}
function addLog(s: LogItem) { log.push(s); if (log.length > 200) { log.shift(); logMarks = logMarks.map(x => x - 1); } }
const capF = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

$('pret').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) placeButton(b.id); });
$('panel').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  // difficulté choisie sur l'écran de démarrage, bien en vue (Hervé, 21/12/2026) ; aussi dans les Réglages du menu
  if (d.lvl && S.AI_LEVELS.includes(d.lvl as S.AiLevel)) { aiLevel = d.lvl as S.AiLevel; saveSettings(); render(); return; }
  if (d.cmode) { campMode = d.cmode as 'normal' | 'honneur'; render(); return; }
  if (b.id === 'toCamp') { campSetup = false; startCampaign(clan.map(c => ({ ...c })), conquete ? 'normal' : campMode, aiLevel, conquete ? 'provinces' : undefined); return; }
  if (b.id === 'composer') { etape = 'clan'; render(); return; }
  if (b.id === 'campBack' && etape === 'clan') { etape = 'reglages'; nameMsg = ''; render(); return; }
  if (b.id === 'campBack') { campSetup = false; clan = []; render(); showAccueil(); return; }
  if (d.visage) { choisirVisage(+d.visage); return; }
  if (d.add) { recrutee = d.add as S.UnitType; clan.push({ type: d.add as S.UnitType, weapon: 'katana' }); pionVu = clan.length - 1; nameClan(); nameMsg = ''; render(); }
  else if (d.del) { clan.splice(+d.del, 1); nameMsg = ''; render(); }
  else if (d.pion) { pionVu = +d.pion; render(); }
  else if (d.wc) { const [i, k] = d.wc.split(':'); clan[+i].weapon = k as S.WeaponKey; render(); }
  else if (b.id === 'randClan') { clan = S.randomClan(S.rng(Date.now() % 9999 + 1)); pionVu = 0; nameClan(); nameMsg = ''; render(); }
  else if (b.id === 'toPlace') { g = S.newGame({ seed, size: boardSize, shape: boardShape }); g.clan = clanEssai || clanPartie(seed); g.kanabo = kanabo; g.rules = { renfort }; g.phase = 'placement'; clan = S.avecKits(clan); placing = clan.slice(); render(); }
  else if (b.id === 'restart') { if (!guide) store.del(SAVE_KEY); newGame(); newChosen = true; etape = 'reglages'; render(); }
  else if (b.id === 'resume') resumeGame();
  else if (b.id === 'dropSave') { store.del(SAVE_KEY); render(); }
});
brancher($('panel'), cle => (g.phase === 'setup' && etape === 'clan' && clan[+cle] ? { m: clan[+cle] as Homme, html: fichePion(+cle) } : null));
// ---------- jeu lent : « Normal » proposé une seule fois ----------
/** Bande de papier en haut au milieu : elle ne bloque rien et reste jusqu'à la réponse. */
function proposerNormal() {
  if (atelier || guide || dejaPropose() || qualiteOn() === 'normale') { surveillerLenteur(); return; }
  noterPropose();
  const el = document.createElement('div'); el.className = 'papier lent'; el.id = 'lent'; el.setAttribute('role', 'status');
  el.innerHTML = '<h3>Le jeu semble lent</h3><p>L\'affichage « Normal » demande moins à ton ordinateur : moins d\'herbe, même netteté. Tu peux changer d\'avis dans Options, onglet Affichage.</p><div><button data-oui>Passer en Normal</button><button data-non>Garder Élevé</button></div>';
  el.addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (!b) return; if (b.dataset.oui !== undefined) reglerQualite('normale'); finPropose(); });
  document.body.appendChild(el);
}
function finPropose() { document.getElementById('lent')?.remove(); }
/** Surveille la fluidité, sauf dans les essais automatiques (navigateur piloté, version allégée), où la machine est toujours lente. */
function surveillerLenteur() { guetterLenteur(dejaPropose() || legerOn() || window.kenbuFast || navigator.webdriver ? null : proposerNormal); }
/** Change un réglage du menu « Options ». */
function regler(id: string, v: string) {
  if (id === 'muet') reglerSon({ muet: v === 'oui' });
  else if (id === 'fond') reglerSon({ fondMuet: v === 'oui' });
  else if (id === 'invx') reglerCommandes({ invX: v === 'oui' });
  else if (id === 'invy') reglerCommandes({ invY: v === 'oui' });
  else if (id === 'scenes') reglerCommandes({ scenes: v === 'oui' });
  else if (id === 'vitesse') reglerCommandes({ vitesse: v as Vitesse });
  else if (id === 'qualite') { reglerQualite(v as Qualite); finPropose(); }
  else if (id === 'plein') plein(v === 'oui');
  else if (id === 'ailevel' && S.AI_LEVELS.includes(v as S.AiLevel)) { aiLevel = v as S.AiLevel; if (avant) avant.aiLevel = aiLevel; }
}
// lignes de choix : fenêtre « Bataille rapide » et Réglages
document.addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('.dopt button'); if (!b || !(b.dataset.regle || b.closest('#modal'))) return;
  if (b.dataset.regle) { const [id, v] = b.dataset.regle.split(':'); regler(id, v); } else regler('ailevel', b.dataset.lvl || '');
  saveSettings();
  if (b.isConnected) for (const x of b.parentElement!.children) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }
});
// nom d'un pion, dans la composition du clan
document.addEventListener('change', e => { const t = e.target as HTMLInputElement; if (t.dataset.nm !== undefined) renameEntry(+t.dataset.nm, t.value); });

document.addEventListener('input', e => {
  const t = e.target as HTMLInputElement; if (t.id !== 'volsons') return;
  reglerVolume(+t.value); const o = t.parentElement!.querySelector('output'); if (o) o.textContent = volTxt();
});
// bruitages des boutons (souris) : la campagne a les siens dans src/ui/campagne.ts
document.addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled || b.closest('#campagne')) return;
  const d = b.dataset;
  if (d.add || d.del) jouer('B6'); else if (d.wc) jouer('B7');
  else if (/^(undo|aUndo|resetPlace|keep|campBack)$/.test(b.id)) jouer('B3');
  else if ((b.classList.contains('primary') || b.classList.contains('bsc') || b.classList.contains('psceau')) && b.id !== 'setDone' || /^a(New|Camp|Resume|CampResume|Back)$/.test(b.id)) jouer('B2');
  else if (b.id !== 'aAuto') { // une fenêtre s'ouvre ou se ferme : papier ; sinon, petit toucher
    const avant = $('modal').hidden; setTimeout(() => jouer($('modal').hidden === avant ? 'B1' : 'B5'));
  }
}, true);
document.addEventListener('pointerdown', e => { if ((e.target as Element).closest?.('button:disabled')) jouer('B4'); }, true);

function startGame() {
  const rand = S.rng(seed * 31 + 7);
  if (!campBattle) S.autoPlace(g, 1, guide ? EN_FACE() : S.avecKits(S.randomClan(rand, g.clan)), rand); // campagne : l'armée ennemie est déjà en place
  g.turn = guide || g.objective?.kind === 'riz' || rand() < 0.5 ? 0 : 1; /* le riz : sinon une réserve brûlait avant le premier geste du joueur */ g.phase = 'play';
  addLog(`Le ${CLAN_NAME[1]} compte ${g.units.filter(u => u.owner === 1).length} pions. ${phraseClan(g.clan)} ${g.turn === 0 ? 'Tu commences.' : 'L\'IA commence.'}`);
  const kits = g.units.filter(u => u.owner === 0 && u.kit).map(u => (u.name || S.TYPES[u.type].name) + (u.kit! > 1 ? ` (${u.kit})` : ''));
  if (kits.length) addLog(`${kits.length > 1 ? kits.slice(0, -1).join(', ') + ' et ' + kits.at(-1) + ' portent' : kits[0] + ' porte'} un kit de soin.`);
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
        const vus = connues(), d = S.move(g, p.id, p.q, p.r);
        addLog(`${capF(S.unitLabel(u))} avance de ${d.cost} point${d.cost > 1 ? 's' : ''}` + (d.attack ? ' et attaque !' : '.')); direReperes(vus);
        sel = p.id; render(); if (d.attack) jouer('P3', { dans: boardWalkLeft() });
        apresMarche(step, wait(Math.max(550, boardWalkLeft() + 250)));
      } else { busy = false; sel = null; finishTurn(); }
    };
    step();
  }, wait(AI_PAUSE));
}

/** Fin du tour, et ligne du journal quand l'objectif avance (campagne). */
function closeTurn(nCombats: number) {
  const o = g.objective, before = o ? o.done : 0, brules = o?.brule?.length || 0, manque = o?.manque, caches = cachesAvant();
  S.closeTurn(g, nCombats);
  if (o && o.done > before) addLog(`${o.kind === 'riz' ? 'Le riz est gardé' : 'Tu tiens le col'} : ${o.done} tour${o.done > 1 ? 's' : ''} sur ${o.need}.`);
  if (o && (o.brule?.length || 0) > brules) nouvelle(o.manque ? 'Une deuxième réserve brûle : le riz est perdu. Il reste à battre l\'ennemi.' : 'L\'ennemi a mis le feu à une réserve de riz.');
  if (o?.kind === 'messager' && o.manque && !manque) nouvelle('Le messager est passé : la prochaine armée ennemie aura une levée de plus.');
  if (direCaches(caches)) jouer('A24');
}
function finishTurn() {
  turnWho = g.turn; sel = null;
  const pending = S.combatsPending(g);
  reports = [];
  if (!pending.length) { closeTurn(0); return afterCombats(); }
  if (essaiCombats && !guide && !atelier) {
    pending.forEach(c => reports.push(S.applyCombat(g, c, Arena.resolver(kanabo, seed, { 1: aiLevel })(c, g))));
    return afterCombats();
  }
  queue = pending; nextArena();
}
function nextArena() {
  const c = queue.shift();
  if (piege && !c) { const { fin } = piege, u = g.units, r = reports[0]; piege = null; campBattle = false; arena = null; loadSettings(); $('modal').hidden = true; finDeCombat(); return fin(u, r); }
  if (!c) { arena = null; return afterCombats(); }
  arenaNo++; motParti();
  arena = { c, A: Arena.create(c, { seed: seed + g.turnCount, kanabo, ai: { 1: aiLevel }, style: g.style, repli: piege ? undefined : S.replisOuverts(g, c) }), prev: null, done: false }; suivreCadence();
  if (atelier) { /* l'atelier change d'arène sans cesse : pas de gong à chaque fois */ } else jouer('A20');
  if (piege) return guetter();
  busy = false; render(); arenaTick();
}
/** Un combat de route, sans plateau : trois hommes au plus contre des bandits, puis `fin`. */
const jouerEmbuscade: CampHost['playEmbuscade'] = (c, graine, bande, province, ai, heure, saison, lieu, fin) => {
  nouvellePartie(); campBattle = true; piege = { fin }; poserHeure(heure); poserSaison(saison); poserLieu(lieu); campReports = []; aiLevel = ai; seed = graine;
  g = S.newGame({ seed }); g.units = [...c.att, ...c.def]; g.clan = SANS_CLAN; g.kanabo = kanabo; g.phase = 'play'; g.turn = turnWho = 1; S.useGame(g);
  clan = []; etape = 'reglages'; placing = null; sel = null; busy = false; log = []; arena = null; newChosen = true; reports = []; queue = [];
  hideAccueil(); $('modal').hidden = true;
  if (essaiCombats) { reports.push(S.applyCombat(g, c, Arena.resolver(kanabo, seed, { 1: aiLevel })(c, g))); return nextArena(); }
  poserAdversaire(SANS_CLAN); poserEmbuscade(bande, province); queue = [c]; nextArena();
};
/** Embuscade : on attend l'arène en relief derrière l'encre, puis la caméra passe derrière les bandits avant que le combat commence (choix B d'Hervé, 27/12/2026). */
function guetter() {
  const A = arena!.A, n = partieNo, ici = () => n === partieNo && arena?.A === A, t0 = performance.now(); busy = true; render();
  const jouer3 = () => { if (ici()) arenaTick(); };
  const essai = () => {
    if (!ici()) return;
    if (want3d() && !a3d && performance.now() - t0 < 20000) { setTimeout(essai, 100); return; }
    if (a3d && want3d()) { render(); if (a3d.guet(ouvrirEmbuscade, effacerEmbuscade, jouer3)) return; }
    if (window.kenbuFast) { retirerEmbuscade(); jouer3(); return; }
    ouvrirEmbuscade(); setTimeout(() => { if (ici()) { effacerEmbuscade(); jouer3(); } }, 2600); // moins de mouvements, ou plan simple : le texte seul, un instant
  };
  essai();
}
/** Étendard et gains à la fin d'un combat (Hervé, 23/12/2026) ; rangés dès qu'on continue. */
function finDeCombat() {
  if (finPlateau) { armePrise(finPlateau, () => finPlateau!.armes || []); gainsChamp(null, () => ({ xp: [], tombes: [], parEnnemi: 0 }), 0, () => null, () => null); return etendard(finPlateau, g.winner === 0, 0, () => finPlateau!.koku); }
  const v = !coupEssai && arena && (arena.done || arena.A.winner) && !a3d?.enScene() ? arena : null, A = v?.A || null, attente = v ? gestLeft() : 0;
  let k: GainKoku | null = null, lu = false;
  const koku = piege ? () => (gagneCombat(A!) ? { total: PRISE, parEnnemi: 0 } as GainKoku : null) : () => { const camp = campagneEnCours(); if (!lu) { lu = true; k = campBattle && camp?.current && !queue.length ? kokuFinal(camp, g, v!.c, Arena.result(A!), [...campReports, ...reports], reports.length) : null; if (k) kokuVu = true; } return k; };
  etendard(A, !!A && gagneCombat(A), attente, () => koku()?.total ?? null);
  armePrise(A, () => koku()?.armes || [], attente); // avant les gains, qui lui laissent la place
  const plan = (x: number, y: number) => { const m = ($('board') as unknown as SVGSVGElement).getScreenCTM(); return m && new DOMPoint(x, y).matrixTransform(m); };
  gainsChamp(A, () => ({ xp: gainsXp(g, v!.c, Arena.result(A!)), tombes: A!.fighters.filter(f => f.owner === 1 && f.hp <= 0), parEnnemi: koku()?.parEnnemi || 0 }), attente,
    id => { const f = Arena.fighter(A!, id)!; return a3d && want3d() ? a3d.dessusPion(id) : plan(acx(f.x), acy(f.x, f.y) - 24); },
    c => (a3d && want3d() ? a3d.cellScreen(c.x, c.y) : plan(acx(c.x), acy(c.x, c.y))));
}
/** L'estampe d'un coup décisif reste dans la chronique de la campagne (Hervé, 26/12/2026). */
function garderCoup(toile: HTMLCanvasElement, frappeur: number, dernier: boolean) {
  const f = campBattle && !atelier && arena && arena.A.fighters.find(x => x.id === frappeur); if (f) coupDecisif(toile, f.owner === 0, dernier ? f.name : undefined);
}
function bilanCampagne() { finPlateau = null; campBattle = false; loadSettings(); $('modal').hidden = true; finDeCombat(); battleOver(g, campReports); }
/** Fin du combat : le cri ou le tambour vient après le dernier geste. */
function arenaWon(A: ArenaState, apres = 200) { jouer((A.winner === 'att') === (turnWho === 0) ? 'A23' : 'A24', { dans: gestLeft() + apres }); }
function afterCombats() {
  reports.forEach(rp => addLog({ h: `Combat (${S.TERRAINS[rp.terrain].name}, ${rp.attackers.length} contre ${rp.defenders.length}) : ${rp.attWin === (turnWho === 0) ? 'victoire' : 'défaite'} pour toi.`, l: rp.log.slice() }));
  if (reports.length) closeTurn(reports.length);
  if (campBattle) {
    campReports.push(...reports);
    if (g.winner !== null) {
      const camp = campagneEnCours();
      if (kokuVu || !camp?.current) return bilanCampagne();
      finPlateau = { fighters: (g.fallen || []).map(f => ({ owner: f.owner, hp: 0 })), ...(({ total, armes }) => ({ koku: total, armes }))(gainsKoku(camp, g, campReports)) };
      busy = false; sel = null; jouer(g.winner === 0 ? 'A23' : 'A24'); render(); return;
    }
  } else if (g.winner !== null && !guide) store.del(SAVE_KEY);
  if (g.winner !== null) finDePartie(); else beginTurn();
}
/** Coup décisif (Hervé, 26/12/2026) : tant que sa scène se joue, le combat attend ; `suite` reprend à la fin, ou dès qu'un clic la passe. */
function enScene(suite: () => void) {
  if (!a3d?.enScene()) return false;
  busy = true; const n = partieNo, A = arena?.A, ici = () => n === partieNo && arena?.A === A; // combat remplacé entre-temps : la suite ne doit pas s'y jouer
  a3d.apresScene(() => { if (ici()) setTimeout(() => { if (ici()) suite(); }); }); return true;
}
function arenaTick() {
  if (!arena) return;
  const A = arena.A;
  if (A.winner && !arena.done) render(); // le dernier coup est montré : il ouvre peut-être une scène
  if (enScene(arenaTick)) return;
  if (A.winner) { const first = !arena.done; arena.done = true; busy = false; render(); if (first && !coupEssai) arenaWon(A); return; }
  const f = Arena.fighter(A, A.active)!;
  if (f.owner === 0 && !arena.auto) {
    // le pion précédent finit son attaque avant que la main passe : case, zone et cibles ne s'affichent qu'après (Hervé, 23/12/2026)
    const reste = wait(gestLeft());
    if (reste > 0) { busy = true; render(); if (enScene(arenaTick)) return; plusTard(() => { if (arena?.A === A) arenaTick(); }, reste + 30); return; }
    busy = false; render(); if (enScene(arenaTick)) return; jouer('A21', { dans: 150 }); return;
  }
  busy = true; render(); if (enScene(arenaTick)) return;
  const acts = Arena.aiChoose(A), waited = aiWaitFrom();
  let first = true;
  const run = () => {
    if (first) { first = false; waited(); }
    if (arena?.A !== A) return; // combat remplacé entre-temps : ce tour de l'adversaire ne doit pas continuer dans le nouveau (« Déplacement impossible »)
    if (f.owner === 0 && !arena.auto) return arenaTick(); // pause : le joueur reprend ce pion là où il en est
    const a = acts.shift();
    if (!a || A.active !== f.id) return arenaTick(); // plus rien à faire, ou tombé en quittant un ennemi
    if (a.type === 'soin') soigner(() => Arena.apply(A, a), a.id); else Arena.apply(A, a);
    if (A.winner) return arenaTick();
    render(); if (enScene(run)) return;
    // après un coup, on laisse finir le geste de l'attaquant, puis le coup reçu ou la chute (Hervé, 19/12/2026)
    plusTard(run, wait(a.type === 'move' ? Math.max(450, gestLeft() + 150) : Math.max(650, gestLeft() + 250)));
  };
  plusTard(run, wait(Math.max(arena.auto ? AI_PAUSE / 2 : AI_PAUSE, gestLeft() + (arena.auto ? 300 : 600), camWait())));
}
function endArena() {
  if (!arena || coupEssai) return;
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
  assautsVus = null; viser(null);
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
    a3d.update({ key: arenaKey(A), scenes: (coupEssai || commandes.scenes && !atelier) && !view.auto && !guide, replies: A.fighters.filter(o => o.replie), passage: A.passage, riposte: A.riposte, w: AW, h: AH, terrain: A.terrain, obs: [...A.obs], reach: [...reach.values()].map((c: Arena.Pos) => ({ x: c.x, y: c.y })),
      figs: A.fighters.filter(Arena.debout).map(o => { const t = tg.find(z => z.id === o.id);
        return { id: o.id, owner: o.owner, type: o.type, robe: robeDe(o), weapon: o.weapon, x: o.x, y: o.y, hp: o.hp, max: o.max, level: o.level, active: !!f && o.id === f.id, focus: o.id === arenaFocus, course: Arena.course(o), cible: !!t, cote: Arena.coteActif(A, o), bande: !!o.bande, garde: !!o.garde, rempart: Arena.rempart(A, o), ordre: A.ordre?.a === o.id }; }) });
    suivreSouris(); // l'arène a changé sous la souris
    return;
  }
  const ordres2d = alliesOrdre();
  let h = PATTERNS;
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
    const k = x + ',' + y, ob = A.obs.has(k);
    h += `<polygon class="acell" data-x="${x}" data-y="${y}" points="${caseAr(x, y, 0.97)}" fill="var(--${A.terrain})" opacity="${(x + y) % 2 ? 0.86 : 1}"/>`;
    h += `<polygon points="${caseAr(x, y, 0.93)}" fill="url(#tp-${A.terrain})" pointer-events="none" opacity=".7"/>`;
    const ox = (acx(x) - CS / 2 + 1).toFixed(1), oy = acy(x, y) - CS / 2 + 1; // dessin de l'obstacle, prévu pour un carré de CS
    if (ob) h += A.terrain === 'bambou' // tronc couché
      ? `<g pointer-events="none" transform="translate(${ox} ${oy})"><rect x="3" y="3" width="${CS - 8}" height="${CS - 8}" rx="4" fill="#26321c"/><path d="M12 15 L36 21 L34 32 L10 26 Z" fill="#7a6a52" stroke="#1c1916"/><ellipse cx="11" cy="20.5" rx="3.6" ry="5.8" fill="#b39a74" stroke="#1c1916"/><path d="M18 21 L31 24 M24 17.5 L27 11" fill="none" stroke="#1c1916" stroke-width="1.4"/></g>`
      : `<g pointer-events="none" transform="translate(${ox} ${oy})"><ellipse cx="${CS / 2 - 1}" cy="${CS / 2 + 6}" rx="${CS * 0.38}" ry="${CS * 0.22}" fill="#00000040"/><path d="M9 36 L16 14 L28 9 L40 22 L41 36 Z" fill="#6e675d" stroke="#1c1916"/><path d="M16 14 L24 22 L28 9" fill="none" stroke="#8e867a"/></g>`;
  }
  // zone de déplacement : voile et contour d'or, comme en relief (Hervé, 22/12/2026) ; le contour passe sous les voiles, seul le pourtour dépasse
  const zone = [...reach.values()] as Arena.Pos[], cernees = zone.length && f ? [...zone, f] : [];
  h += cernees.map(c => `<polygon class="acontour" points="${caseAr(c.x, c.y, 1)}"/>`).join('') + cernees.map(c => `<polygon class="afond" points="${caseAr(c.x, c.y, 1)}" fill="var(--${A.terrain})"/>`).join('');
  h += zone.map(c => `<polygon class="areach" points="${caseAr(c.x, c.y, 0.97)}"/>`).join('');
  A.fighters.filter(Arena.debout).forEach(o => {
    const cx = +acx(o.x).toFixed(1), cy = acy(o.x, o.y) - 2, t = tg.find(z => z.id === o.id), lx = o.x === 0 ? cx + 30 : cx - 30;
    h += `<g class="afig ${f && o.id !== f.id ? 'wait' : ''}" data-id="${o.id}" style="cursor:pointer"><circle cx="${cx}" cy="${cy}" r="22" fill="transparent"/>`
      + (f && o.id === f.id ? `<circle class="act pulse" cx="${cx}" cy="${cy}" r="22"/>` : '')
      + (o.id === arenaFocus || ordres2d.includes(o.id) ? `<circle class="focusring" cx="${cx}" cy="${cy}" r="25"/>` : '')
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
function figLine(o: Arena.Fighter) { return `${o.name ? o.name + ', ' : ''}${o.bande ? 'sans clan' : S.TYPES[o.type].name}${o.owner === 1 ? ' (IA)' : ''} · ${S.WEAPONS[o.weapon].name}`; }
// Effets du terrain dans l'arène (étiquette posée sur l'arène). Chiffres lus dans les règles.
let arenaTerrOpen = false;
/** Étiquette du terrain sous l'arène : la toucher affiche ses effets (ils ne sont plus dans le panneau). */
function arenaTagHtml() {
  const A = arena!.A;
  return `<button class="atag" id="aTerr" aria-expanded="${arenaTerrOpen}" title="Clique pour voir les effets du terrain"><i style="background:var(--${A.terrain})"></i>${TNAME[A.terrain]}<b aria-hidden="true">i</b></button>`
    + (arenaTerrOpen ? `<p class="atip"><b>${TNAME[A.terrain]}</b><span class="tls"><b class="tl">Combat</b><span>${terrainCombat(A.terrain).join('<br>')}</span></span></p>` : '');
}
function statVal(o: Arena.Fighter, k: Arena.ModKey) { return k === 'move' ? o.move : o.s[k]; }
/** Le joueur a-t-il gagné ce combat ? */
const gagneCombat = (A: Arena.ArenaState) => A.fighters.some(f => f.side === A.winner && f.owner === 0);
/** Pion qui finit son attaque : il garde la main à l'écran (case et bandeau) jusqu'au bout de son geste. */
const pionTenu = () => (arena && a3d && want3d() ? a3d.tenuId(arenaKey(arena.A)) : null);
function arenaParts() {
  const view = arena!, A = view.A, over = !!(view.done || A.winner);
  const f = over ? null : Arena.fighter(A, pionTenu() ?? A.active)!, mine = !!f && f.owner === 0 && Arena.debout(f) && !busy, tg = mine ? Arena.targets(A, f!) : [];
  // ordre de jeu : chaque combattant une seule fois ; ceux qui ont déjà joué passent au tour suivant
  const o = Arena.turnOrder(A), seen = new Set(o.now);
  const later = o.next.filter(id => !seen.has(id) && id !== f?.id), dead = A.fighters.filter(x => x.hp <= 0 && x.id !== f?.id).map(x => x.id); // tombé en partant : encore dans la fiche, pas deux fois
  // fiche : le pion touché (frise ou arène), sinon celui qui joue, sinon (fin) le premier encore debout
  const s = Arena.fighter(A, arenaFocus ?? -1) || f || Arena.alive(A)[0] || A.fighters[0];
  // phrase d'aide, au survol des signes du bandeau
  let hint = '';
  const relief = !!a3d && want3d(), arme = tg.length > 0 || (relief && mine && Arena.assauts(A, f!).size > 0); // un ennemi à frapper, en avançant s'il le faut
  if (mine) {
    const extra = tg.some(t => t.also) ? ' Nodachi : l\'autre ennemi collé à toi est touché aussi.' : tg.some(t => t.bump) ? ' Kanabō : 1 PV de plus si l\'ennemi est bloqué, déjà compté.' : ' († = il tombe)';
    hint = relief ? (arme ? 'Pointe un ennemi : l\'épée apparaît avec les PV qu\'il perdrait. Un clic, et ton pion va le frapper.' + (A.moved ? '' : ' La souris d\'un côté ou de l\'autre de lui choisit d\'où part le coup.') : A.moved ? 'Aucun ennemi à portée : mets-toi en garde ou termine.' : 'Aucun ennemi à portée ce tour-ci : clique sur une case de la zone claire pour te déplacer, puis mets-toi en garde si l\'ennemi approche.')
      : !A.moved && tg.length ? 'Clique sur une case de la zone claire pour te déplacer, ou sur un ennemi marqué d\'un chiffre rouge pour l\'attaquer.'
      : !A.moved ? 'Clique sur une case de la zone claire pour te déplacer. Aucun ennemi à portée.'
      : tg.length ? 'Clique sur un ennemi marqué d\'un chiffre rouge : il donne ses PV perdus.' + extra
      : 'Aucun ennemi à portée : termine l\'action.';
    if (!A.moved) { // quitter un ennemi plus vif, ou aussi vif, coûte un coup
      const vifs = Arena.alive(A).filter(e => Arena.retient(e, f!)).map(e => esc(nomme(e, true)));
      if (vifs.length) hint += ` Si tu t'éloignes ${vifs.join(' et ')}, ${vifs.length > 1 ? 'ils te frappent' : 'il te frappe'}.`;
      else if (f!.type === 'cavalier' && !f!.bow && A.terrain !== 'riziere') hint += ' Deux cases en ligne droite avant de frapper : charge, DÉG +1.';
    }
  }
  return { hint, over, f, mine, arme, s, now: o.now, next: o.next, later, dead, partis: A.fighters.filter(x => x.replie && x.id !== f?.id).map(x => x.id) };
}

// ---------- fenêtres : comptes rendus et tutoriel ----------
/** Bilan de fin de partie : tours joués, pions perdus et ennemis vaincus (avec leurs chefs). */
function bilanHtml() {
  const f = g.fallen || [], mine = f.filter(x => x.owner === 0), theirs = f.filter(x => x.owner === 1);
  const who = (l: typeof f) => l.length ? ' : ' + l.map(x => esc(x.name ? x.name + ' (' + S.TYPES[x.type].name.toLowerCase() + ')' : S.TYPES[x.type].name)).join(', ') : '';
  return `<ul class="bilan"><li><b>${turnNo()}</b> tour${turnNo() > 1 ? 's' : ''} joué${turnNo() > 1 ? 's' : ''}</li><li><b>${theirs.length}</b> ennemi${theirs.length > 1 ? 's' : ''} vaincu${theirs.length > 1 ? 's' : ''}${who(theirs)}</li><li><b>${mine.length}</b> pion${mine.length > 1 ? 's' : ''} perdu${mine.length > 1 ? 's' : ''}${who(mine)}</li></ul>`;
}
/** Fin d'une bataille rapide ou de la bataille guidée. */
function finDePartie() {
  if (g.draw) jouer('P10'); else jouer(g.winner === 1 ? 'P9' : 'P8'); // provisoire, en attendant les musiques
  const t = g.draw ? 'Partie nulle' : g.winner === 0 ? 'Victoire !' : 'Défaite…';
  const art = g.draw ? '' : `<img class="endart" src="${g.winner === 0 ? imgVictoire : imgDefaite}" alt="" width="560" height="560" decoding="async">`;
  const h = `<div class="fight end">${art}<h2 class="${g.winner === 0 ? 'win' : 'lose'}">${t}</h2><p>${g.draw ? `${S.DRAW_TURNS} tours sans combat.` : g.winner === 0 ? `Le ${CLAN_NAME[1]} est éliminé.` : 'Ton clan a été éliminé.'}</p>${bilanHtml()}</div>
    ${guide ? finGuide(g.winner === 0) : '<div class="btns"><button class="primary" id="again">Nouvelle bataille</button><button id="look">Voir le plateau</button></div>'}`;
  $('modalBody').className = 'card'; $('modalBody').innerHTML = h; $('modal').hidden = false; render();
}

/** « Règles du jeu » (src/ui/regles.ts) : au chapitre `i`. Jamais ouvertes d'elles-mêmes (Hervé, 26/12/2026) : elles restent dans le menu. */
function showTuto(i = 0) {
  tutoStep = i;
  const el = $('modalBody'), avant = $('modal').hidden ? '' : document.activeElement?.id || '';
  el.className = 'card regles'; el.innerHTML = reglesHtml(i); $('modal').hidden = false; lancerFilm(el);
  if (/^t(Prev|Next)$/.test(avant)) (document.getElementById(avant) || document.getElementById(avant === 'tNext' ? 'tPrev' : 'tNext'))?.focus(); // au clavier, la flèche garde la main
}
// flèches du clavier : feuilleter les règles
document.addEventListener('keydown', e => {
  if ($('modal').hidden || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const b = document.getElementById(e.key === 'ArrowRight' ? 'tNext' : 'tPrev'); if (b) { e.preventDefault(); b.click(); }
});
$('help').addEventListener('click', () => showTuto(0));

// ---------- écran d'accueil (images d'Hervé, 18/12/2026) : paysage en fond, titre 剣舞 calligraphié en rouge ----------
/** Les trois jeux, une tuile chacun (choix A d'Hervé, 27/12/2026) ; `rien` : ce que dit la tuile tant qu'aucune partie n'est gardée. */
const JEUX = {
  campagne: { id: 'aCamp', nom: 'Campagne', rien: 'Quatre années avec ton clan', neuf: 'Nouvelle campagne' },
  provinces: { id: 'aProv', nom: 'Les trois provinces', rien: 'Une conquête en trois batailles', neuf: 'Nouvelle conquête' },
  rapide: { id: 'aNew', nom: 'Bataille rapide', rien: 'Une seule bataille, tout de suite', neuf: 'Nouvelle bataille' },
};
type Jeu = keyof typeof JEUX;
/** Une partie gardée, telle qu'on la montre à l'accueil. */
interface Gardee extends Resume { jeu: Jeu; place: number; date: number; /** celle qu'on vient de laisser en pause */ pause: boolean }
const genreDe = (j: Jeu) => (j === 'provinces' ? 'provinces' as const : undefined);
/** Le jeu en pause sous le menu. */
const enPause = (): Jeu | null => (!menuEnJeu ? null : !campBattle ? 'rapide' : campagneEnCours()?.genre ? 'provinces' : 'campagne');
/** Les parties gardées d'un jeu, la dernière jouée d'abord ; celle qui est en pause passe devant. */
function gardees(jeu: Jeu): Gardee[] {
  const pause = enPause() === jeu;
  if (jeu === 'rapide') { const s = readSave(); return s ? [{ ...resumeBataille(s.g), jeu, place: 0, date: s.date || 0, pause: pause && !guide && g.phase === 'play' }] : []; }
  return parties(genreDe(jeu)).map(p => ({ ...resumeCampagne(p.c), jeu, place: p.place, date: p.c.date || 0, pause: pause && campagneOuverte(genreDe(jeu), p.place) })).sort((a, b) => +b.pause - +a.pause);
}
/** Ce que montre le milieu de l'accueil : les tuiles, « Découvrir », ou les parties d'un jeu ; toujours au même endroit, jamais dans une fenêtre. */
let vue: 'tuiles' | 'decouvrir' | Jeu = 'tuiles', /** place de la partie qu'on demande d'effacer */ aEffacer: number | null = null;
function showAccueil(note = '') {
  vue = 'tuiles'; aEffacer = null;
  const el = $('accueil');
  el.innerHTML = `<picture><img class="accbg" src="${accueilPc}" alt=""></picture>
    <div class="acctop"><img class="acckanji" src="${titreKenbu}" alt="剣舞"><div class="accname">Kenbu</div><div class="accsub">La Guerre des clans</div></div>
    <div class="accbtns">${milieu()}</div>${note ? `<p class="accnote" role="alert">${esc(note)}</p>` : ''}`;
  el.hidden = false;
}
function hideAccueil() {
  $('accueil').hidden = true;
  if (menuEnJeu) { menuEnJeu = false; (document.activeElement as HTMLElement | null)?.blur(); for (const fn of enAttente.splice(0)) fn(); }
}
const entree = (id: string, t: string) => `<button id="${id}">${t}</button>`;
/** L'accueil (choix A d'Hervé, 27/12/2026) : un seul sceau, qui ramène au jeu en pause (« Reprendre ») ou à la dernière partie jouée (« Continuer ») ; une tuile par jeu ;
    puis « Découvrir », « Options » et « Quitter ». Sans partie gardée, pas de sceau : une tuile commence tout de suite. */
function tuiles(): string {
  const pause = enPause(), tout = (Object.keys(JEUX) as Jeu[]).map(j => [j, gardees(j)] as const), derniere = plusRecente(tout.flatMap(t => t[1]));
  const ou = pause ? (arena ? 'combat en cours' : g.phase === 'placement' ? 'placement des hommes' : min(resumeBataille(g).titre)) : '';
  const sceauHtml = pause ? `<button class="primary" id="aBack">Reprendre</button><span class="accou">${JEUX[pause].nom}, ${ou}</span>`
    : derniere ? `<button class="primary" id="aCont">Continuer</button><span class="accou">${JEUX[derniere.jeu].nom}, ${min(derniere.titre)}</span>` : '';
  const tuile = ([j, l]: typeof tout[number]) => `<button class="tuile" id="${JEUX[j].id}"><i class="tim i-${JEUX[j].id}" aria-hidden="true"></i><b>${JEUX[j].nom}</b><small>${l.length > 1 ? (l.length > 2 ? 'Trois' : 'Deux') + ' parties en cours' : l[0]?.titre || JEUX[j].rien}</small></button>`;
  return `${sceauHtml}<div class="tuiles">${tout.map(tuile).join('')}</div>${entree('aDecouvrir', 'Découvrir')}${entree('aOpt', 'Options')}${entree('aQuit', 'Quitter')}`;
}
const plusRecente = (l: Gardee[]) => l.reduce<Gardee | null>((a, p) => (a && a.date >= p.date ? a : p), null);
const POUBELLE = '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v5M9.4 6.5v5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Les parties d'un jeu : un clic sur une ligne la reprend ; la corbeille demande toujours confirmation, sur la ligne même. */
function listeParties(jeu: Jeu): string {
  const l = gardees(jeu), J = JEUX[jeu], plein = jeu !== 'rapide' && l.length >= MAX_PARTIES;
  const rang = (p: Gardee) => { const visage = `<span class="lpo">${p.chef ? portraitHtml({ owner: 0, ...p.chef }, 80, false, true) : ''}</span>`;
    return `<div class="lpartie">${p.place === aEffacer
      ? `<div class="lq" role="alert">${visage}<span class="ltx"><b class="rouge">${POUBELLE}Effacer cette partie ?</b><span>${esc(p.titre)}. Elle sera perdue.</span></span><button class="rouge" data-oui="${p.place}">Effacer</button><button data-non="${p.place}">Garder</button></div>`
      : `<button class="lgo" data-partie="${p.place}">${visage}<span class="ltx"><b>${esc(p.titre)}</b><span>${esc(p.detail)}</span></span><em>${p.pause ? 'en ce moment' : quand(p.date)}</em></button><button class="lco" data-efface="${p.place}" title="Effacer cette partie" aria-label="Effacer cette partie : ${esc(p.titre)}">${POUBELLE}</button>`}</div>`; };
  const note = plein ? 'Trois parties au plus : efface-en une d\'abord.' : jeu === 'rapide' ? 'Elle remplacera celle-ci dès qu\'elle commencera.' : '';
  return `<section class="lparties"><h2>${J.nom}</h2>${l.map(rang).join('')}<div class="lbas"><span class="lneuf"><button id="aNeuf"${plein ? ' disabled' : ''}>${J.neuf}</button>${note ? `<small>${note}</small>` : ''}</span>${entree('aRetour', 'Retour')}</div></section>`;
}
/** « Découvrir » : tout ce qui se lit ou se regarde. Toute nouvelle page de ce genre s'ajoute ici, jamais à l'accueil lui-même. */
const decouvrir = () => `<h2 class="acctit">Découvrir</h2>${entree('aHelp', 'Règles du jeu')}${entree('aClans', 'Les clans')}${usagesVus().length ? entree('aUsages', TITRE_USAGES) : ''}${entree('aIntro', 'Revoir l\'introduction')}<span class="accsep"></span>${entree('aRetour', 'Retour')}`;
const milieu = () => (vue === 'tuiles' ? tuiles() : vue === 'decouvrir' ? decouvrir() : listeParties(vue));
/** Change le milieu de l'accueil sur place, sans fenêtre ; « Retour » ou Échap ramène aux tuiles. `vers` : ce qui prend la main au clavier. */
function deplier(v: typeof vue, vers: string, efface: number | null = null) {
  const change = v !== vue; vue = v; aEffacer = efface; const el = document.querySelector<HTMLElement>('#accueil .accbtns'); if (!el) return;
  el.innerHTML = milieu(); document.querySelector('#accueil .accnote')?.remove();
  if (change) { el.classList.remove('change'); void el.offsetWidth; el.classList.add('change'); }
  el.querySelector<HTMLElement>(vers)?.focus();
}
/** Retour : d'abord à la ligne qu'on voulait effacer, puis aux tuiles. */
function retourAccueil() { if (aEffacer !== null) deplier(vue, `[data-efface="${aEffacer}"]`); else deplier('tuiles', '#' + (vue === 'decouvrir' || vue === 'tuiles' ? 'aDecouvrir' : JEUX[vue].id)); }
/** Abandonne ce qui était en pause sous le menu : une partie gardée le reste, au début de son tour ou de sa bataille. */
const quitterPause = () => { if (g.phase !== 'setup') newGame(); };
/** Reprend une partie gardée ; celle qui est en pause se retrouve exactement où elle en était. */
function reprendre(p: Gardee) {
  if (p.pause) { hideAccueil(); return; }
  quitterPause(); hideAccueil();
  if (p.jeu === 'rapide') resumeGame(); else resumeCampaign(genreDe(p.jeu), p.place);
}
function commencer(jeu: Jeu) {
  if (jeu === 'rapide' && !store.get(DEJA_JOUE) && !qs.has('notuto')) { demanderGuide(); return; } // un joueur qui n'a jamais joué
  quitterPause(); hideAccueil();
  conquete = jeu === 'provinces'; campSetup = jeu !== 'rapide';
  if (campSetup) { newGame(); preloadCampaign(); }
  newChosen = true; etape = 'reglages'; render();
}
function effacerPartie(jeu: Jeu, place: number) {
  if (gardees(jeu).find(p => p.place === place)?.pause) newGame(); // la partie en pause s'arrête avec elle
  if (jeu === 'rapide') store.del(SAVE_KEY); else supprimer(genreDe(jeu), place);
  if (gardees(jeu).length) deplier(jeu, '.lgo'); else { aEffacer = null; retourAccueil(); }
}
/** Quitter : la version PC ferme sa fenêtre ; sur le web, une page n'a pas le droit de se fermer seule, on dit donc comment finir (Hervé, 22/12/2026). */
function quitter() {
  if (pc()) { pc()!.quitter(); return; }
  window.close(); // marche seulement si le jeu a été ouvert dans sa propre fenêtre
  $('modalBody').className = 'card';
  $('modalBody').innerHTML = `<h2>Quitter le jeu</h2><p>${readSave() || parties().length || parties('provinces').length ? 'Ta progression est enregistrée. Une partie en cours reprend au début du tour.' : 'Rien à enregistrer pour l\'instant.'}</p><p>Tu peux fermer cette page.</p><div class="btns"><button class="primary" id="setDone">Retour au menu</button></div>`;
  $('modal').hidden = false;
}
/** Le casque rouge ou Échap, en pleine partie. */
function ouvrirMenu() { if (atelier) { quitterAtelier(); return; } menuEnJeu = g.phase !== 'setup' && (g.winner === null || !!finPlateau); showAccueil(); }
function fermerModale() { if (!$('accueil').hidden && document.querySelector('#modal #guideNon')) $('modal').hidden = true; else document.querySelector<HTMLElement>('#modal :is(#setDone,#tSkip,#keep)')?.click(); }
// Échap : ferme la fenêtre ouverte, sinon passe du jeu au menu principal et retour
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName) && (e.target as HTMLInputElement).type !== 'range') return;
  if (!$('modal').hidden) { fermerModale(); return; }
  if (!$('accueil').hidden) { if (vue !== 'tuiles') retourAccueil(); else if (menuEnJeu) hideAccueil(); return; }
  if (!$('campagne').hidden) { document.querySelector<HTMLElement>('.campagne:not(.marche) [data-act=home]')?.click(); return; }
  if (arena && ordonne !== null) { choisirOrdre(false); return; }
  if (fermerVolets()) return;
  ouvrirMenu();
});
$('accueil').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
  if (b.id === 'aDecouvrir') { deplier('decouvrir', '#aHelp'); return; }
  if (b.id === 'aRetour') { aEffacer = null; retourAccueil(); return; }
  if (b.id === 'aClans') { ouvrirClans('#aClans'); return; }
  if (b.id === 'aUsages') { ouvrirUsages('#aUsages'); return; }
  if (b.id === 'aHelp') { showTuto(0); return; }
  if (b.id === 'aIntro') { jouerOuverture(forceVoix()); return; }
  if (b.id === 'aOpt') { showOptions(); return; }
  if (b.id === 'aQuit') { quitter(); return; }
  if (b.id === 'aBack') { hideAccueil(); return; }
  if (b.id === 'aCont') { const p = plusRecente((Object.keys(JEUX) as Jeu[]).flatMap(gardees)); if (p) reprendre(p); return; }
  const jeu = (Object.keys(JEUX) as Jeu[]).find(j => JEUX[j].id === b.id);
  if (jeu) { if (gardees(jeu).length) deplier(jeu, '.lgo'); else commencer(jeu); return; }
  if (vue === 'tuiles' || vue === 'decouvrir') return;
  if (b.id === 'aNeuf') { commencer(vue); return; }
  const d = b.dataset;
  if (d.partie) { const p = gardees(vue).find(x => x.place === +d.partie!); if (p) reprendre(p); }
  else if (d.efface) deplier(vue, '[data-non]', +d.efface);
  else if (d.non) retourAccueil();
  else if (d.oui) effacerPartie(vue, +d.oui);
});
$('modal').addEventListener('click', e => {
  if (dehors(e, '#modalBody')) { fermerModale(); return; }
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
  if (b.id === 'tNext') { showTuto(tutoStep + 1); return; }
  if (b.id === 'tPrev') { showTuto(tutoStep - 1); return; }
  if (b.dataset.bonus) return; // schéma rejoué par la page des règles
  if (b.dataset.chapitre) { showTuto(+b.dataset.chapitre); return; }
  if (b.id === 'tSkip') { $('modal').hidden = true; $('modalBody').innerHTML = ''; return; } // vidé : le film s'arrête
  if (b.id === 'voirLicences' || b.id === 'finLicences') { const p = document.querySelector<HTMLElement>('.opage')!, voir = b.id === 'voirLicences'; p.innerHTML = voir ? pageLicences() : pageApropos(); p.scrollTop = 0; $(voir ? 'finLicences' : 'voirLicences').focus(); return; }
  if (b.id === 'sonEssai') { b.disabled = true; $('sonDit').textContent = 'Écoute…'; void essayerSon().then(r => { const d = document.getElementById('sonDit'); if (d) d.textContent = DIT_ESSAI[r]; b.disabled = false; }); return; }
  if (b.dataset.onglet) { showOptions(b.dataset.onglet as Onglet); return; }
  if (b.id === 'guideGo') { lancerGuide(); return; }
  if (b.id === 'guideNon') { store.set(DEJA_JOUE, '1'); $('modal').hidden = true; hideAccueil(); campSetup = conquete = false; newGame(); newChosen = true; etape = 'reglages'; render(); return; }
  if (b.closest('.dopt')) return; // un choix dans les Réglages ne ferme pas la fenêtre
  $('modal').hidden = true;
  if (b.id === 'again') { store.del(SAVE_KEY); newGame(); } else render();
});

// Le jeu ne s'installe plus sur téléphone (Hervé, 22/12/2026) : on retire la copie que les anciennes versions gardaient dans le navigateur.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const ici = new URL('./', location.href).href;
  navigator.serviceWorker.getRegistrations().then(async l => { for (const r of l) if (r.scope === ici && await r.unregister()) await caches.delete('kenbu-v0.2.0'); }).catch(() => { /* rien à retirer */ });
}

window.kenbuDebug = { campDebug, get journal() { return log; }, get vueFixe() { return !!b3d?.vueFixe; }, get cadence() { return cadence(); }, get saison() { return saisonOn(); }, sonsVus, sonPret, get campBattle() { return campBattle; },
  /** Tests : finit la bataille de campagne en cours sans la jouer (fallen = nombre de tes pions tombés, xp = expérience gagnée par les autres, tues = les ennemis sont tombés au combat). */
  campFinish(won: boolean, fallen = 0, xp = 0, indemnes = false, tues = false) {
    if (!campBattle) return false;
    if (placing && placing.length) { S.autoPlace(g, 0, placing); placing = []; }
    const mine = g.units.filter(u => u.owner === 0).sort((x, y) => S.TYPES[x.type].cost - S.TYPES[y.type].cost);
    const reports = tues ? [{ q: 0, r: 0, terrain: 'plaine' as TerrainKey, attackers: [], defenders: [], attWin: true, log: [], dead: g.units.filter(u => u.owner === 1) }] : [];
    const gone = new Set(won ? mine.slice(0, fallen).map(u => u.id) : mine.map(u => u.id));
    if (!indemnes) g.units = g.units.filter(u => (won ? u.owner === 0 : u.owner === 1) && !gone.has(u.id));
    if (xp) g.units.forEach(u => { u.xp = (u.xp || 0) + xp; });
    g.winner = won ? 0 : 1; finPlateau = null; campBattle = false; loadSettings(); battleOver(g, reports); return true;
  }, get game() { return g; }, aiWaits, get arena() { return arena; }, get selected() { return sel; }, get arenaFocus() { return arenaFocus; }, get guide() { return guide; }, newGame, render, S, Arena, TEAM, portraitsLoaded, portraitCount,
  /** Tests : l'adversaire (ou le combat automatique) reprend la main dans une arène posée à la main. */
  reprendreArene: () => arenaTick(),
  /** Captures : ouvre une arène du terrain voulu avec 3 pions de chaque camp. */
  arenaTest(t: TerrainKey) { const me = g.units.filter(u => u.owner === 0).slice(0, 3), en = g.units.filter(u => u.owner === 1).slice(0, 3); queue = [{ q: me[0].q, r: me[0].r, terrain: t, att: me, def: en } as unknown as typeof queue[number]]; nextArena(); } };
// Ancien nom du jeu (Shobu) : on reprend les réglages et la partie en cours une seule fois.
for (const k of ['save', 'settings', 'tuto']) {
  const old = store.get('shobu.' + k + '.v1');
  if (old !== null && store.get('kenbu.' + k + '.v1') === null) store.set('kenbu.' + k + '.v1', old);
  store.del('shobu.' + k + '.v1');
}
retryBrokenPortraits(); viesAuSurvol(); preloadPortraits(); // tous les portraits, ceux de l'adversaire compris, sont prêts avant qu'on en ait besoin
loadSettings();
const qs = new URLSearchParams(location.search);
surveillerLenteur(); if (navigator.webdriver) (window as { kenbuLent?: () => void }).kenbuLent = proposerNormal; // pour l'essai du navigateur : comme si le jeu était lent
// panneau d'essai des heures (22/12/2026), jamais dans le jeu publié
if (qs.get('essai') === 'heures' || import.meta.env.VITE_ESSAI === 'heures') import('./ui/essaiHeures').then(M => M.panneauHeures({
  vue: () => (g.phase !== 'play' || !$('accueil').hidden ? null : arena ? a3d : b3d),
  arene: t => { if (g.phase !== 'play' || campBattle || !a3d || ![0, 1].every(o => g.units.some(u => u.owner === o))) return false; (window.kenbuDebug as { arenaTest(t: TerrainKey): void }).arenaTest(t); return true; } }));
/** Atelier des décors (Hervé, 23/12/2026 ; essaiDecors.ts) : F9, partout dans le jeu, ou ?essai=decors. La partie sauvegardée, la campagne et les réglages restent intacts. */
const atelierPermis = import.meta.env.VITE_ATELIER !== 'non';
function ouvrirAtelier() {
  if (atelier || !atelierPermis) return;
  finPropose(); atelier = true; nouvellePartie(); $('modal').hidden = true; $('modalBody').innerHTML = ''; $('campagne').hidden = true; hideAccueil();
  import('./ui/essaiDecors').then(M => { if (atelier) atelier = M.atelierDecors({
    vue: () => (arena ? a3d : b3d),
    montrer(l, sd, adversaire) {
      finCoup(); nouvellePartie(); decorNo++; seed = sd; campBattle = campSetup = false; clan = []; etape = 'reglages'; placing = null; sel = null; busy = false; log = []; arena = null; queue = []; newChosen = true; $('modal').hidden = true; const rand = S.rng(sd * 31 + 7), armes = Object.keys(S.WEAPONS) as S.WeaponKey[];
      g = S.newGame({ seed: sd, terrain: true, size: boardSize, shape: boardShape, pays: l.domine }); g.clan = adversaire; g.kanabo = kanabo; g.rules = { renfort }; S.useGame(g);
      for (const o of [0, 1] as const) S.autoPlace(g, o, S.TYPE_KEYS.map(type => ({ type, weapon: armes[Math.floor(rand() * armes.length)] })), rand);
      g.phase = 'play'; g.turn = 0;
    },
    dessiner(l) { if (l.arene) (window.kenbuDebug as { arenaTest(t: TerrainKey): void }).arenaTest(l.arene); else render(); },
    // deux hommes au milieu, sans rocher autour d'eux ; le vaincu n'a plus qu'un PV : le coup passe par les vraies règles
    poserCoup(l, e) {
      const u = (id: number, owner: S.Player, type: S.UnitType, weapon: S.WeaponKey) => ({ id, owner, type, weapon, q: 0, r: 0, xp: 0, leftZone: true, revealed: true, name: S.TYPES[type].name, portrait: 0 }) as S.Unit;
      const c = { q: 0, r: 0, terrain: l.arene!, att: [u(901, 0, e.qui, e.arme)], def: [u(951, 1, e.contre, 'katana')] } as unknown as typeof queue[number], A = Arena.create(c, { seed, kanabo }), [a, v] = [901, 951].map(id => Arena.fighter(A, id)!);
      a.x = v.x = Arena.W >> 1; a.y = (Arena.H >> 1) + (e.loin ? 1 : 0); v.y = a.y - (e.loin || 1); v.hp = 1;
      for (const k of [...A.obs]) { const [x, y] = k.split(',').map(Number); if (Math.abs(x - a.x) <= 2 && y >= v.y - 2 && y <= a.y + 2) A.obs.delete(k); }
      A.active = a.id; A.idx = A.order.indexOf(a.id); arenaNo++; arena = { c, A, prev: null, done: false }; coupEssai = busy = true; document.body.classList.add('atelier-coup'); suivreCadence(); render();
    },
    jouerCoup(e) { if (!arena || !a3d || !coupEssai) return false; a3d.sceneVoulue = e.scene; Arena.doAttack(arena.A, 951); arenaTick(); return a3d.enScene(); },
    quitter: quitterAtelier, guide: essayerGuide, essai: !!lireCampagne(undefined, ESSAI_ANNEE),
    annee(faire) { quitterAtelier(); $('modalBody').innerHTML = ''; hideAccueil(); essayerCampagne(faire && faire(aiLevel)); },
    embuscade: essayerEmbuscade, usages: () => ouvrirUsages(undefined, true),
  }); }).catch(() => { atelier = null; showAccueil('L\'atelier des décors n\'a pas pu se charger.'); });
}
/** Fin d'un coup décisif de l'atelier : le jeu tire de nouveau ses scènes lui-même. */
function finCoup() { coupEssai = false; document.body.classList.remove('atelier-coup'); if (a3d) a3d.sceneVoulue = null; }
function quitterAtelier() {
  if (!atelier || atelier === true) return;
  atelier.fermer(); finCoup(); atelier = null; loadSettings(); newGame(); showAccueil();
}
document.addEventListener('keydown', e => { if (e.key !== 'F9' || e.repeat) return; e.preventDefault(); if (atelier) quitterAtelier(); else ouvrirAtelier(); });
newGame(+(qs.get('seed') || 0) || undefined);
// campagne : la carte lance chaque bataille ici (placement de ton clan, armée ennemie déjà en place) et y revient à la fin
initCampaign({
  playBattle(gg, entries, ai, heure, saison, lieu) {
    nouvellePartie(); campBattle = true; poserHeure(heure); poserSaison(saison); poserLieu(lieu); campReports = []; aiLevel = ai;
    seed = gg.seed; g = gg; g.kanabo = kanabo; S.useGame(g);
    clan = entries; placing = entries.slice(); sel = null; busy = false; log = g.caches ? ['Des oies quittent le bois en désordre.'] : []; arena = null; queue = []; newChosen = true;
    hideAccueil(); $('modal').hidden = true; render();
  },
  playEmbuscade: jouerEmbuscade,
  lieu, hommeSous, home(note) { showAccueil(note); },
  recommencer() { conquete = campSetup = true; newGame(); newChosen = true; etape = 'reglages'; render(); },
});
if (qs.has('notuto')) hideAccueil(); else showAccueil();
// l'ouverture : une seule fois, au tout premier lancement (?ouverture la rejoue)
if (qs.has('ouverture') || !dejaVue() && !qs.has('notuto') && !qs.has('essai')) jouerOuverture(forceVoix());
if (qs.get('essai') === 'decors') ouvrirAtelier();
