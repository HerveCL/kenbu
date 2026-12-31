/* Kenbu – écrans de la campagne : carte ancienne qui se peint à l'encre, bilan de bataille, camp, haltes, fin.
 * Choix d'Hervé le 21/12/2026 (maquettes dans kenbu/sources/carte-campagne/maquette/ du dossier du projet) : gravure à la plume sur papier washi,
 * le brouillard est le papier vierge, routes par les vallées et les côtes, sceaux 勝 / 敗, camp et bilan en « registre sur papier ».
 * Les règles restent dans src/engine/campaign.ts : ce fichier ne fait qu'afficher et appeler le moteur. */
import './campagne.css';
import './camp.css';
import './arrivee.css';
import { estJeune, rencontrer, type Faits, type LieuUsage } from '../engine/usages';
import { ouvrirNote, poserLigne, retirerNote } from './usages';
import { dehors } from './dehors';
import * as A from '../engine/annees';
import { MAX_RENOM, aGarder, precieuse } from '../engine/armesClan';
import { deNom, leur, nomArme } from './armesTexte';
import { couvrirHtml } from './couvrir';
import { armesHtml, lienToutes, toutesHtml } from './armes';
import { type Onglet, aSoigner, bande, boutonCarnet, cadreCarnet, enMarche, loinDeLArmee, promouvable, sceauPartir, taches } from './carnet';
import { type Vue, annees, chroniqueCarnet } from './enjeu';
import * as R from '../engine/recit';
import * as E from '../engine/embuscades';
import { phraseEmbuscade, versProvince } from './embuscade';
import { recitHtml, suite } from './recit';
import { rencontreHtml } from './rencontres';
import { type Reponse, type Sanctuaire, estRoute, repondreRencontre } from '../engine/rencontres';
import { renomTexte } from './affaires';
import { COUVERTE, DEFAITE, OFFRANDE, REPLI, VICTOIRE, SOIN, estAffaire, niveau, repondreAffaire } from '../engine/renommee';
import { adieuxHtml, departHtml, villageHtml } from './hiver';
import { ditSoin, conval, hommesHtml, titre } from './hommes';
import { chroniqueHtml, lienChronique, poserImages } from './chronique';
import { AN_1, anReel, cleImage } from '../engine/chronique';
import { copier, garder, menage } from './estampes';
import { ESSAI, effacerCampagne, garderCampagne, lireCampagne, parties, placeLibre } from './parties';
import { bonusNiveaux, caracteristiques, jauge, vie } from '../engine/gains';
import { motArme, phraseClan, titreArme } from './armeTexte';
import { ABREGE, embleme, emblemeTitre } from './bandeau';
import { poserAdversaire } from './blason';
import * as C from '../engine/campaign';
import { siteDe, siteFinal } from '../engine/sites';
import { estChoix, repondreOrdre, villagesFermes } from '../engine/ordre';
import { jourEtape, saisonDu, SAISONS, type Saison } from '../engine/temps';
import { CARACTERES, STYLE_TEXTE } from '../engine/clans';
import * as S from '../engine/board';
import type { Campaign, MapNode, Member } from '../engine/campaign';
import type { ClanEntry, CombatReport, Game, TerrainKey, WeaponKey } from '../engine/board';
import { terrainPicto } from './statPictos';
import { papierTroupe } from './troupes';
import { rankIcon, chevIcon, pansementIcon, kokuIcon, levee, troupeIcon } from './pictos';
import { GOAL } from './objectif';
import { portraitHtml } from './portraits';
import { boutonVisage, ouvrirGalerie } from './galerie';
import { visages } from '../engine/names';
import { cleVisage, personnage, portraitValide } from '../engine/personnages';
import { jouer, type Bruit } from './son';
import { provincesHtml } from './provinces';
import { heureProvince, type Heure } from './heures';
import { lieuProvince, type Lieu } from './lieux';
import { weaponPicto } from './weaponArt';
import { type Tache, MH, MW, POS, graver, imgCarte, loadImg, route, tracer } from './carteEncre';
import imgPapier from '../assets/campagne/papier.webp';
import imgCampLoin from '../assets/campagne/lieu-camp.webp';
import imgVillageLoin from '../assets/campagne/lieu-village.webp';
import imgMikawa from '../assets/campagne/hiver-mikawa.webp';
import imgBataille from '../assets/campagne/bataille.webp';
import imgElite from '../assets/campagne/elite.webp';
import imgVillage from '../assets/campagne/village.webp';
import imgSanctuaire from '../assets/campagne/sanctuaire.webp';
import imgChateau from '../assets/campagne/chateau.webp';
import imgEchelle from '../assets/campagne/echelle.webp';
import imgCartouche from '../assets/campagne/cartouche.webp';
import imgVictoire from '../assets/campagne/sceau-victoire.webp';
import imgDefaite from '../assets/campagne/sceau-defaite.webp';
import imgEtendard from '../assets/campagne/etendard.webp';
import imgKit from '../assets/campagne/kit.webp';

// ---------- textes (rassemblés pour les traductions à venir) ----------
const KANJI: Record<string, string> = { Harima: '播磨', Settsu: '摂津', Kii: '紀伊', Ise: '伊勢', 'Ōmi': '近江', Echizen: '越前', 'Etchū': '越中', 'Kōzuke': '上野', Mikawa: '三河', Hida: '飛騨', Shinano: '信濃', Kai: '甲斐', Suruga: '駿河', Sagami: '相模', Musashi: '武蔵', Echigo: '越後', Shimotsuke: '下野', Tamba: '丹波', Kazusa: '上総', Izu: '伊豆', 'Tōtōmi': '遠江' };
const KIND: Record<C.NodeKind, string> = { bataille: 'Bataille', elite: 'Camp retranché', village: 'Village', sanctuaire: 'Sanctuaire', rencontre: 'Rencontre', chateau: 'Château' };
const KIND_KJ: Record<C.NodeKind, string> = { bataille: '戦', elite: '砦', village: '村', sanctuaire: '社', rencontre: '道', chateau: '城' };
const RELIEF: Record<C.Relief, string> = { plaine: 'Plaine', montagne: 'Collines', foret: 'Forêts', delta: 'Marais' };
const SOL: Record<C.Relief, TerrainKey> = { plaine: 'plaine', montagne: 'colline', foret: 'bambou', delta: 'riziere' };
/** Le site où finit l'année : un fort en Ōmi, une barrière en Suruga (Hervé, 29/12/2026). */
const fin = () => siteFinal(c!), barriere = () => fin().lieu === 'barriere', motKind = (k: C.NodeKind) => (k === 'chateau' ? fin().court : KIND[k]), kjKind = (k: C.NodeKind) => (k === 'chateau' && barriere() ? '関' : KIND_KJ[k]), vig = (k: C.NodeKind) => (k === 'chateau' && barriere() ? imgElite : VIG[k]);
const VIG: Record<C.NodeKind, string> = { bataille: imgBataille, elite: imgElite, village: imgVillage, sanctuaire: imgSanctuaire, rencontre: imgVillage, chateau: imgChateau };
const WOUND_SHORT: Record<S.WoundKey, string> = { bras: 'le bras', jambe: 'la jambe', cotes: 'les côtes', oeil: 'l\'œil', cicatrice: 'la cicatrice', convalescence: '' };
const TITLE = 'Campagne'; // titre neutre en attendant le nouveau récit ; jamais « La marche sur Ōmi » : le château reste secret (Hervé, 22/12/2026)

/** Espaces insécables devant « ; : ? ! » : un signe seul en début de ligne se voyait dans les textes. */
const fr = (s: string) => s.replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
/** « de Mikawa », « d'Ise ». */
const de = (p: string) => (/^[AEIOUYŌŪ]/.test(p) ? 'd\'' : 'de ') + esc(p);
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
/** Hauteur du bandeau du bas, gardée libre sous la carte. */
const BAND_PC = 176;

// ---------- sauvegarde (places, lecture et mots de l'accueil : parties.ts) ----------
type Genre = Campaign['genre'];
/** Place de la campagne ouverte, parmi les trois de son jeu. */
let place = 0;
const effacer = () => { if (c) effacerCampagne(c.genre, place); c = null; };

// ---------- état ----------
export interface VueLieu { genre: 'camp' | 'village' | 'mikawa'; saison: Saison; hommes: Member[] }
export interface CampHost {
  /** Lance la partie d'une bataille (placement de ton clan puis jeu). */
  playBattle(g: Game, entries: ClanEntry[], ai: S.AiLevel, heure: Heure, saison: Saison, lieu: Lieu): void;
  /** Une embuscade sur la route (27/12/2026) : le combat commence tout de suite dans l'arène, vu d'abord par ceux qui attendent ; `fin` reçoit les hommes et le compte rendu. */
  playEmbuscade(c: S.Combat, graine: number, bande: E.Bande, province: string, ai: S.AiLevel, heure: Heure, saison: Saison, lieu: Lieu, fin: (units: S.Unit[], rep: CombatReport) => void): void;
  /** Un lieu en relief (camp, village, Mikawa l'hiver) avec les hommes du clan, derrière l'écran de campagne ; `pret` quand l'image est là. null : c'est fini. */
  lieu(vue: VueLieu | null, pret?: () => void): void;
  /** L'homme du clan sous ce point de l'écran, dans le lieu montré, et le haut de sa tête. */
  hommeSous(x: number, y: number): { cid: number; x: number; y: number } | null;
  /** Retour à l'écran d'accueil, avec un message si quelque chose n'a pas marché. */
  home(note?: string): void;
  /** « Les trois provinces » : recomposer un clan et repartir de Mikawa. */
  recommencer(): void;
}
type Screen = 'carte' | 'arrivee' | 'couvrir' | 'bilan' | 'embuscade' | 'camp' | 'sanctuaire' | 'rencontre' | 'fin' | 'hiver' | 'adieux' | 'carnet' | 'chronique' | 'recit';
/** La chronique : année qu'on lit, écran où l'on revient (null : la suite de l'année), et si le rouleau doit encore s'ouvrir. */
let chroK = 0, chroDe: Screen | null = null, chroOuvre = false;
/** Le carnet (Hervé, 29/12/2026) : le même partout ; son onglet, l'homme et l'arme qu'on regarde, la partie de la chronique, et l'écran d'où il s'est ouvert. */
let onglet: Onglet = 'hommes', hommeSel: number | null = null, armeSel: number | null = null, toutes = false, carnetDe: Screen = 'carte';
let chro: Vue = { sous: 'enjeu', k: 0, acte: false, relire: null };
/** Ouvre le carnet à cette page, sans perdre d'où l'on vient. */
function ouvrirCarnet(o: Onglet, de?: Screen) {
  if (screen !== 'carnet') { carnetDe = de || screen; chro = { sous: chro.sous, k: annees(c!).length - 1, acte: false, relire: null }; armeSel = null; }
  onglet = o; hommeSel = null; toutes = false; armOpen = kitFrom = null; chro.acte = false; chro.relire = null; screen = 'carnet';
}
/** Le lieu en relief derrière l'écran : le camp, le village ou Mikawa, carnet ouvert ou non. */
function lieuDe(): VueLieu | null {
  const s = screen === 'carnet' ? carnetDe : screen, cc = c!;
  if (s === 'hiver') return { genre: 'mikawa', saison: 'hiver', hommes: A.hommes(cc) };
  if (s !== 'camp') return null;
  return { genre: auVillage(cc) ? 'village' : 'camp', saison: cc.genre ? SAISONS[(cc.seed + cc.path.length) % SAISONS.length].key : saisonDu(jourDe(cc.path.length - 1)).key, hommes: cc.clan };
}
const auVillage = (cc: Campaign) => cc.rest?.kind === 'village' && !cc.current;
/** Page de l'histoire affichée (recit.ts), l'écran qui la suit et le moment où elle vient. */
let scene: R.Scene | null = null, apresRecit: Screen = 'carte', lieuRecit: R.Lieu = 'route';
/** Va à un écran, en passant d'abord par les pages de l'histoire qui attendent. */
function passer(vers: Screen, lieu = lieuRecit) { apresRecit = vers; lieuRecit = lieu; scene = c && recitVoulu() ? R.sceneDue(c, lieu) : null; if (scene) screen = 'recit'; else if (vers === 'chronique') rouleau(null); else screen = vers; }
/** L'année est finie : d'abord les dernières pages de l'histoire (la barrière prise, deuxième année), puis la chronique. */
function finAnnee() { passer('chronique', 'fin'); show(); }
/** Bataille prête à lancer, montrée d'abord par la fenêtre d'arrivée (null : halte au village ou au sanctuaire). */
let arrival: Game | null = null;
let host: CampHost, c: Campaign | null = null, screen: Screen = 'carte', selId: number | null = null;
let pending: (ReturnType<typeof C.outcome> & { before: Member[]; /** la page « Qui couvre la retraite ? » est passée */ retraite: boolean; /** celui qui l'a couverte */ couvre?: number }) | null = null;
/** Bataille perdue dont on demande qui couvre la retraite, et l'homme désigné (null : personne). */
let defaite: { g: Game; reports: CombatReport[]; choix: number | null } | null = null;
let msg = '', /** l'homme dont le carnet montre la fiche (« Les hommes », 30/12/2026) */ voirCid: number | null = null, armOpen: number | null = null, /** troupe dont on est en train de confier le kit */ kitFrom: number | null = null, /** tuile qu'on vient de cliquer : son papier se tait, il cacherait l'homme qui arrive */ muette = '', /** ce qu'a donné la réponse du joueur : un petit papier sur l'écran suivant, qui part au premier clic */ mots: string[] = [], /** ce qui vient d'arriver au camp, pour les usages */ faits: Faits = {};
const root = () => document.getElementById('campagne')!;
const save = () => { if (c) { if (c.status === 'en_cours') garderCampagne(c, place); else effacerCampagne(c.genre, place); } };

export function initCampaign(h: CampHost) {
  host = h;
  const el = root();
  el.addEventListener('click', onClick);
  for (const [ev, sur] of [['pointerover', true], ['pointerout', false], ['focusin', true], ['focusout', false]] as const) el.addEventListener(ev, e => essayer(e, sur));
  el.addEventListener('pointermove', e => { if (muette && !(e.target as Element).closest('.dtuile.muet')) { muette = ''; el.querySelector('.dtuile.muet')?.classList.remove('muet'); } });
  // dans un lieu en relief, la souris sur un homme montre son nom ; un clic ouvre sa page (Hervé, 29/12/2026)
  let vu = 0; el.addEventListener('pointermove', e => { if (vu || !surLieu()) return; vu = requestAnimationFrame(() => { vu = 0; montrerHomme(e); }); });
  // le carnet et les armes se feuillettent aussi au clavier ; Échap referme
  document.addEventListener('keydown', e => {
    if (!['carnet', 'recit', 'chronique'].includes(screen) || el.hidden || document.querySelector('.unote') || document.getElementById('galerie') || !document.getElementById('modal')!.hidden) return;
    if (el.querySelector('.hmpage') && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { // d'un homme au suivant
      const L = [...el.querySelectorAll<HTMLElement>('[data-act=homme]')], k = L.findIndex(b => b.classList.contains('on')); e.preventDefault(); L[(k + (/Right|Down/.test(e.key) ? 1 : L.length - 1)) % L.length]?.click(); return;
    }
    if (el.querySelector('.cdeux') && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { // de même sur la page « Les hommes », sans jamais confier un kit
      const L = c!.clan, k = L.indexOf(montre(c!)); e.preventDefault(); if (kitFrom === null) { voirCid = L[(k + (/Right|Down/.test(e.key) ? 1 : L.length - 1)) % L.length].cid; armOpen = null; jouer('B1'); show(); } return;
    }
    // Échap referme d'abord ce qui est ouvert dans le carnet, puis le carnet
    const s = e.key === 'Escape' ? FERMER : e.key === 'ArrowLeft' ? ['.hfl.avant'] : e.key === 'ArrowRight' ? ['.hfl.apres', '[data-act=recitSuite]'] : e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement) ? ['[data-act=recitSuite]'] : [];
    const b = s.map(x => el.querySelector<HTMLElement>(x)).find(Boolean); if (!s.length) return;
    e.preventDefault(); b?.click();
  }, true);
  addEventListener('resize', () => { if (marche) marche(); else if (!el.hidden) show(); });
}
/** Ce qu'Échap, ou un clic à côté de la feuille, referme : d'abord ce qui est ouvert dans le carnet, puis le carnet ou le rouleau. */
const FERMER = ['[data-act=relireFin]', '[data-act=acteFermer]', '.lvtete [data-act=armesRetour]', '.hmpage .lvlien', '[data-act=carnetFermer]', '[data-act=chroFermer]'];
const surLieu = () => !!c && (screen === 'camp' || screen === 'hiver');
const visé = (e: MouseEvent) => (surLieu() && !(e.target as Element).closest('button,.cband,.limenu') ? host.hommeSous(e.clientX, e.clientY) : null);
function montrerHomme(e: MouseEvent) {
  const el = root(), h = visé(e), m = h && A.homme(c!, h.cid); let t = el.querySelector<HTMLElement>('.linom');
  el.classList.toggle('surhomme', !!m); if (!m) { t?.remove(); return; }
  if (!t) { t = document.createElement('div'); t.className = 'linom'; el.append(t); }
  t.textContent = m.name; t.style.left = `${h!.x}px`; t.style.top = `${h!.y}px`;
}
export const active = () => !!c && !root().hidden;
export const current = () => c;
/** Est-ce la campagne ouverte (peut-être en pleine bataille, menu posé dessus) ? */
export const ouverte = (genre: Genre, p: number) => !!c && c.genre === genre && place === p;
/** L'histoire de la première année ; les essais qui ne portent pas sur elle s'en passent (e2e/serveur.mjs). */
const recitVoulu = () => { try { return localStorage.getItem('kenbu.recit') !== 'non'; } catch { return true; } };
/** Nouvelle campagne à partir du clan composé (levée de 6 au plus, un taishō au moins). */
export function startCampaign(clan: ClanEntry[], mode: 'normal' | 'honneur', ai: S.AiLevel, genre?: Genre) {
  const libre = placeLibre(genre); // l'accueil l'empêche déjà ; jamais une partie effacée sans l'avoir demandé
  if (libre === null) { host.home('Tu as déjà trois parties : efface-en une avant d\'en commencer une autre.'); return; }
  mots = []; place = libre; c = C.newCampaign({ seed: (Date.now() % 99991) + 1, mode, ai, clan, genre, recit: recitVoulu() });
  if (!genre) c.cle = Date.now();
  c.log.push('Ton clan prend les armes en Mikawa.');
  save(); if (!genre) rangerImages(); selId = null; passer('carte', 'route'); show(); jouer('C1', { dans: 200 });
}
/** Essai d'une année, depuis l'atelier (F9) : une campagne toute prête, rangée à part des trois places ; null : celle qu'on avait laissée. */
export function essayerCampagne(neuve: Campaign | null) {
  if (neuve) { neuve.cle = Date.now(); garderCampagne(neuve, ESSAI); rangerImages(); }
  resumeCampaign(undefined, ESSAI);
}
/** Les images de la chronique suivent les campagnes qu'on peut encore reprendre. */
const rangerImages = () => void menage([...parties().map(p => p.c), lireCampagne(undefined, ESSAI)].flatMap(x => (x?.cle ? [x.cle] : [])));
/** Efface une partie gardée, à la demande du joueur. */
export function supprimer(genre: Genre, p: number) { if (ouverte(genre, p)) c = null; effacerCampagne(genre, p); if (!genre) rangerImages(); }
/** Reprend une campagne sauvegardée ; une bataille interrompue reprend à son début. */
export function resumeCampaign(genre?: Genre, p = 0) {
  mots = []; c = lireCampagne(genre, p); place = p; if (!c) return;
  try { reprendre(c); save(); // elle devient la dernière jouée
  } catch (e) { // jamais d'écran vide sans explication : retour à l'accueil, la sauvegarde n'est pas touchée
    console.error(e); c = null; root().hidden = true;
    host.home('Cette campagne n\'a pas pu être reprise. Elle reste sauvegardée : signale-le pour qu\'on la répare.');
  }
}
function reprendre(c: Campaign) {
  if (c.embuscade) { if (!c.embuscade.bilan) return livrerEmbuscade(); screen = 'embuscade'; show(); return; }
  if (c.current && R.sceneDue(c, 'arrivee')) { arrival = C.battle(c); passer('arrivee', 'arrivee'); show(); return; } // fermé pendant la page d'avant la bataille
  if (c.current) { launch(C.battle(c)); return; }
  if (c.hiver) { if (recitVoulu() && R.sceneDue(c, 'fin')) finAnnee(); else ouvrirHiver(); return; }
  screen = C.aRepondre(c) ? c.rest!.kind as Screen : C.sansTaisho(c) ? 'camp' : 'carte'; if (screen === 'carte') passer('carte', 'route'); selId = null; show(); jouer('C1', { dans: 200 });
}
/** Fin d'une bataille de campagne : bilan (rien n'est appliqué tant qu'on ne continue pas). */
export function battleOver(g: Game, reports: CombatReport[]) {
  if (!c || !c.current) return;
  if (C.couvreurs(c, g, reports).length) { defaite = { g, reports, choix: null }; screen = 'couvrir'; show(); jouer('C5', { dans: 350 }); return; }
  bilan(g, reports); jouer('C5', { dans: 350 }); pleurer();
}
function bilan(g: Game, reports: CombatReport[], retraite = false, couvre?: number) {
  pending = { ...C.outcome(c!, g, reports, couvre), before: JSON.parse(JSON.stringify(c!.clan)), retraite, couvre }; defaite = null;
  screen = 'bilan'; show();
}
function pleurer() {
  if (pending!.members.length < pending!.before.length) jouer('C19', { dans: 1100 });
}
function launch(g: Game) {
  if (!c) return; if (c.current) delete c.current.coup; // recommencée ou reprise : l'image d'avant ne compte plus
  save();
  const entries = g.units.filter(u => u.owner === 0).map(u => ({ type: u.type, weapon: u.weapon, name: u.name, portrait: u.portrait, xp: u.xp, wounds: u.wounds, cid: u.cid, kit: u.kit, renom: u.renom }));
  g.units = g.units.filter(u => u.owner !== 0);
  root().hidden = true; const id = c.current!.node, n = c.nodes.find(x => x.id === id)!;
  if (c.genre) { // tout est une surprise : saison, heure et lieu changent d'une bataille à l'autre
    const k = c.path.length; host.playBattle(g, entries, c.ai, heureProvince(c.seed, k, n.id), SAISONS[(c.seed + k) % SAISONS.length].key, lieuProvince(c.seed, k)); return;
  }
  const kiyomi = n.kind === 'chateau' && siteDe(n.province).lieu === 'barriere'; // un jour d'hiver au bord de la mer : herbe sèche, jamais de neige (Suruga est doux)
  host.playBattle(g, entries, c.ai, kiyomi ? 'jour' : heureProvince(c.seed, n.step, n.id), kiyomi ? 'automne' : saisonDu(jourEtape(n.step, C.stepsOf(c))).key, n.kind === 'chateau' ? siteDe(n.province).lieu : lieuProvince(c.seed, n.step));
}
/** Un coup décisif vient de se figer : son estampe ira dans la chronique. Un coup du joueur passe avant ceux de l'ennemi ; le dernier efface les autres. */
export function coupDecisif(toile: HTMLCanvasElement, nous: boolean, heros?: string) {
  if (!c?.current || c.genre || (c.current.coup?.nous && !nous)) return;
  c.current.coup = { nous, ...(nous && heros ? { heros } : {}) }; void garder(cleImage(c, anReel(c), nodeOf(c.current.node).step), copier(toile));
}
/** L'hiver : d'abord l'homme qui demande à partir, s'il y en a un, puis le village. */
function ouvrirHiver() { selId = null; const a = c!.hiver!.adieu; screen = a && !a.reponse ? 'adieux' : 'hiver'; show(); jouer(screen === 'hiver' ? 'C8' : 'C1', { dans: 300 }); }
function show() { const el = root(); retirerNote(); const l = c && lieuDe(); if (!l) { host.lieu(null); pose = ''; } el.hidden = false; el.innerHTML = ''; el.className = `campagne ${screen === 'carnet' ? 'au-carnet' : screen}${l ? ' lieu' : ''}`; draw(); if (mots.length && (screen === 'carte' || screen === 'camp')) direMots(); }
/** Une question se règle en un clic (Hervé, 28/12/2026) : ce que la réponse a donné se lit sur l'écran suivant, sans rien à fermer. */
function direMots() { root().insertAdjacentHTML('beforeend', `<div class="cmot" role="status">${mots.map(t => `<p>${esc(fr(t))}</p>`).join('')}</div>`); mots = []; }
export function hideCampaign() { if (marche) couper(); host.lieu(null); root().hidden = true; }

/** Le rouleau s'ouvre sur la dernière année écrite ; `de` : l'écran où l'on revient. */
function rouleau(de: Screen | null) { chroDe = de; chroK = c!.chroniques!.length - 1; chroOuvre = true; screen = 'chronique'; }
function lireChronique(de: Screen | null) { rouleau(de); show(); }
function draw() {
  if (!c) return;
  if (screen === 'carte') return drawMap();
  if (screen === 'arrivee') { drawArrival(); return usage('arrivee'); }
  if (screen === 'couvrir') { const d = defaite!; return sheet(couvrirHtml(c, nodeOf(c.current!.node), { hommes: C.presents(c, d.g, d.reports), peuvent: C.couvreurs(c, d.g, d.reports).map(m => m.cid), choix: d.choix, sceau: imgDefaite, encore: C.outcome(c, d.g, d.reports).canRetry })); }
  if (screen === 'bilan') { drawBilan(); return usage('bilan', { chef: !!pending!.chef || (pending!.won && !pending!.goal) }); }
  if (screen === 'embuscade') return drawEmbuscade();
  if (screen === 'camp') return drawLieu();
  if (screen === 'sanctuaire') { drawSanctuary(); return usage('arrivee'); }
  if (screen === 'rencontre') { const r = c.rest!, n = nodeOf(r.node); if (estRoute(r.event)) sheet(rencontreHtml(c, r.event, quand(n))); return usage('arrivee'); }
  if (screen === 'hiver') { root().innerHTML = villageHtml(c) + alerte(); poserLieu(); return; }
  if (screen === 'adieux') { sheet(adieuxHtml(c)); return usage('carnet'); }
  if (screen === 'carnet') return drawCarnet();
  if (screen === 'recit') return sheet(recitHtml(c, scene!, ici().province));
  if (screen === 'chronique') { const el = root(); el.innerHTML = chroniqueHtml(c, chroK, chroOuvre); void poserImages(el, c.seed); return; }
  drawEnd();
}
/** La petite ligne « Au temps des samouraïs : … » au bas du papier, quand c'est le moment d'une note (Hervé, 26/12/2026). */
function usage(ou: LieuUsage, f: Faits = {}) {
  const n = c!.usages?.length || 0, u = rencontrer(c!, ou, f); if (c!.usages!.length > n) save();
  if (u) poserLigne(root().querySelector('.foot .ped'), u);
}
/** Flèches dans la marge, hors du papier. */
const fleches = () => root().querySelectorAll('.hfl').forEach(f => root().append(f));

// ---------- carte ----------
type St = 'victoire' | 'defaite' | 'halte' | 'choix' | 'but' | 'vu';
function mapStates() {
  const cc = c!, out = new Map<number, St>();
  cc.path.forEach(id => out.set(id, cc.results[id] || (cc.current?.node === id ? 'choix' : 'halte')));
  C.choices(cc).forEach(n => out.set(n.id, 'choix'));
  C.visible(cc).forEach(n => { if (!out.has(n.id)) out.set(n.id, n.kind === 'chateau' ? 'but' : 'vu'); });
  return out;
}
/** Longueur d'une route : 0,55 km par pixel de la carte d'origine (Ōmi–Suruga ≈ 240 km). */
const KM_PX = 0.55;
const kmRoute = (a: string, b: string) => route(a, b).reduce((s, p, i, r) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) * KM_PX : 0), 0);
/** Jour où le clan est arrivé à la k-ième province de sa marche. */
const jourDe = (k: number) => (k <= 0 ? 1 : jourEtape(k, C.stepsOf(c!), kmRoute(nodeOf(c!.path[k - 1]).province, nodeOf(c!.path[k]).province)));
/** Province où se tient le clan : la dernière atteinte, ou celle du départ. */
const ici = () => nodeOf(c!.path.length ? c!.path[c!.path.length - 1] : c!.nodes.find(n => n.step === 0)!.id);
/** Avant la première bataille : le clan est déjà en Mikawa, un clic sur la province lance le combat (Hervé, 22/12/2026). */
const depart = () => !c!.path.length;
const nodeOf = (id: number) => c!.nodes.find(n => n.id === id)!;
/** Ce qui attend dans une province reste caché jusqu'à l'arrivée (Hervé, 21/12/2026 : garder le suspense), sauf le château, les provinces traversées et la rumeur du sanctuaire. */
const known = (n: MapNode) => n.step === 0 || n.kind === 'chateau' || c!.path.includes(n.id) || !!c!.scout;
function links(states: Map<number, St>) {
  const cc = c!, out: { a: MapNode; b: MapNode; kind: 'marche' | 'choix' | 'vu' }[] = [];
  for (let i = 1; i < cc.path.length; i++) out.push({ a: nodeOf(cc.path[i - 1]), b: nodeOf(cc.path[i]), kind: 'marche' });
  const last = cc.path.length ? nodeOf(cc.path[cc.path.length - 1]) : null;
  if (last) C.choices(cc).forEach(n => out.push({ a: last, b: n, kind: 'choix' }));
  // rumeur du sanctuaire : routes d'une étape plus loin, à peine esquissées
  C.choices(cc).forEach(n => n.next.forEach(id => { if (states.get(id) === 'vu') out.push({ a: n, b: nodeOf(id), kind: 'vu' }); }));
  return out;
}
interface View { k: number; x: number; y: number; w: number; h: number }
function viewFor(w: number, h: number): View {
  // toute la carte au-dessus du bandeau du bas (aucune province cachée dessous), le papier vierge remplit le reste de l'écran
  const k = Math.min(Math.max(w / MW, h / MH), (h - BAND_PC - 36) / MH);
  return { k, x: (MW - w / k) / 2, y: -36 / k, w, h };
}
/** Pré-charge les deux grandes images (carte et papier) pendant qu'on compose le clan. */
export function preloadCampaign() { loadImg(imgCarte); loadImg(imgPapier); }

let paintNo = 0;
/** Peint la carte : le papier vierge, puis la gravure à travers un masque de taches d'encre au bord effiloché (le brouillard, c'est le papier). */
async function paint(cv: HTMLCanvasElement, v: View, states: Map<number, St>, ls: ReturnType<typeof links>) {
  const no = ++paintNo;
  const [paper, map] = await Promise.all([loadImg(imgPapier), loadImg(imgCarte)]);
  if (no !== paintNo) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(v.w * dpr); cv.height = Math.round(v.h * dpr);
  const g = cv.getContext('2d')!;
  // papier vierge sur tout l'écran, puis la gravure à sa place
  const pk = Math.max(v.w / MW, v.h / MH), pw = MW * pk, ph = MH * pk;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(paper, (v.w - pw) / 2, (v.h - ph) / 2, pw, ph);
  g.setTransform(dpr * v.k, 0, 0, dpr * v.k, -v.x * v.k * dpr, -v.y * v.k * dpr);
  const REV: Record<St, number> = { victoire: 100, defaite: 95, halte: 95, choix: 85, vu: 70, but: 70 }, taches: Tache[] = [];
  states.forEach((st, id) => taches.push([...POS[nodeOf(id).province], REV[st], st === 'vu' ? 0.5 : 1]));
  ls.forEach(l => route(l.a.province, l.b.province).forEach(([x, y], i) => { if (i % 2 === 0) taches.push([x, y, 40, l.kind === 'vu' ? 0.45 : 0.9]); }));
  graver(g, map, taches, c!.seed);
  cv.dataset.painted = '1';
}

function drawProvinces() {
  const cc = c!, opts = C.choices(cc);
  if (selId === null || !opts.some(n => n.id === selId)) selId = opts[0]?.id ?? null;
  root().innerHTML = provincesHtml(cc, selId === null ? null : nodeOf(selId), innerWidth, innerHeight, { carte: imgCarte, papier: imgPapier, terrain: { plaine: [SOL.plaine, RELIEF.plaine], montagne: [SOL.montagne, 'Montagne'], foret: [SOL.foret, RELIEF.foret], delta: [SOL.delta, RELIEF.delta] } })
    + (msg ? `<div class="cmsg" role="alert">${esc(msg)}</div>` : ''); msg = '';
}
function drawMap() {
  const cc = c!, el = root();
  if (cc.genre) return drawProvinces();
  const states = mapStates(), ls = links(states), opts = C.choices(cc);
  if (selId === null || !opts.some(n => n.id === selId)) selId = opts[0]?.id ?? null;
  const sel = selId !== null ? nodeOf(selId) : null;
  const W = innerWidth, H = innerHeight;
  const v = viewFor(W, H);
  const X = (x: number) => (x - v.x) * v.k, Y = (y: number) => (y - v.y) * v.k;
  const sc = Math.min(1.25, Math.max(0.8, v.k / 1.43)), vw = 150 * sc, fs = 22 * sc;
  let svg = '', imgs = '';
  // éclaircies de papier sous les vignettes, pour qu'elles se lisent sur la gravure
  states.forEach((st, id) => { if (st === 'victoire' || st === 'defaite') return; const [x, y] = POS[nodeOf(id).province]; svg += `<ellipse cx="${X(x)}" cy="${Y(y) - vw * 0.2}" rx="${vw * 0.62}" ry="${vw * 0.42}" fill="#efe8d6" opacity="${st === 'vu' ? 0.45 : 0.8}" filter="url(#cclear)"/>`; });
  // routes : la marche du clan en pointillés rouges, les prochaines en tirets, les aperçues en pointillés ; le trait s'arrête avant un sceau
  ls.forEach(l => {
    const raw = route(l.a.province, l.b.province).map(([x, y]) => [X(x), Y(y)]);
    const gap = (n: MapNode) => (['victoire', 'defaite'].includes(states.get(n.id) || '') ? 34 * sc : 0);
    const [ax, ay] = [X(POS[l.a.province][0]), Y(POS[l.a.province][1])], [bx, by] = [X(POS[l.b.province][0]), Y(POS[l.b.province][1])];
    const pts = raw.filter(([x, y]) => Math.hypot(x - ax, y - ay) >= gap(l.a) && Math.hypot(x - bx, y - by) >= gap(l.b));
    if (pts.length < 2) return;
    const d = tracer(pts);
    // marche du clan en pointillés rouges sur la route (Hervé, 21/12/2026 : ni trait plein ni cercle) ; la route du choix sélectionné en pointillés rouges plus pâles
    const dots = (cls: string) => `<path class="${cls}" d="${d}" stroke-width="${6.5 * sc}" stroke-dasharray="0.1 ${13 * sc}"/>`;
    if (l.kind === 'marche') svg += dots('r-marche');
    else if (l.kind === 'choix' && sel && l.b.id === sel.id) svg += dots('r-sel');
    else svg += `<path class="r-${l.kind}" d="${d}" stroke-width="${(l.kind === 'choix' ? 3 : 2) * sc}" stroke-dasharray="${l.kind === 'choix' ? `${12 * sc} ${9 * sc}` : `${3 * sc} ${9 * sc}`}"/>`;
  });
  // la province choisie : son nom en sépia plein, comme sur la carte des trois provinces, et son disque rempli (Hervé, 28/12/2026)
  const label = (n: MapNode, dy: number, op = 1) => { const x = X(POS[n.province][0]), y = Y(POS[n.province][1]) + dy;
    if (n === sel) { imgs += `<div class="nomsel" style="left:${x.toFixed(1)}px;top:${(y - fs * 1.05).toFixed(1)}px;font-size:${(fs * 1.15).toFixed(1)}px"><b>${esc(n.province)}</b><span>${KANJI[n.province] || ''}</span></div>`; return ''; }
    return `<g opacity="${op}" filter="url(#chalo)"><text class="lb" x="${x}" y="${y}" font-size="${fs * 1.15}">${esc(n.province)}</text><text class="lbk" x="${x}" y="${y + fs}" font-size="${fs * 0.8}">${KANJI[n.province] || ''}</text></g>`; };
  const pic = (src: string, x: number, y: number, w: number, op = 1, cls = '') => `<img class="ob ${cls}" src="${src}" alt="" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;opacity:${op}">`;
  const hits: string[] = [];
  states.forEach((st, id) => {
    const n = nodeOf(id), x = X(POS[n.province][0]), y = Y(POS[n.province][1]);
    if (st === 'victoire') { imgs += pic(vig(n.kind), x - vw / 2, y - vw * 0.5, vw, 0.5) + pic(imgVictoire, x - 23 * sc, y - 23 * sc, 46 * sc, 1, 'seal'); svg += label(n, 52 * sc); }
    else if (st === 'defaite') { imgs += pic(vig(n.kind), x - vw / 2, y - vw * 0.5, vw, 0.5) + pic(imgDefaite, x - 23 * sc, y - 23 * sc, 46 * sc, 1, 'seal'); svg += label(n, 52 * sc); }
    else if (st === 'halte') { imgs += pic(vig(n.kind), x - vw / 2, y - vw * 0.62, vw); svg += label(n, 40 * sc); }
    else if (st === 'vu' && !known(n)) { svg += unknownMark(x, y - vw * 0.2, vw * 0.8, 0.5); svg += label(n, 30 * sc, 0.55); }
    else if (st === 'vu') { imgs += pic(vig(n.kind), x - vw * 0.4, y - vw * 0.5, vw * 0.8, 0.45); svg += label(n, 30 * sc, 0.55); }
    else if (st === 'choix') { if (known(n)) imgs += pic(vig(n.kind), x - vw / 2, y - vw * 0.6, vw); else svg += unknownMark(x, y - vw * 0.22, vw, 1, n === sel); svg += label(n, 40 * sc); hits.push(`<button class="hit" data-node="${id}" aria-label="${esc(n.province)}${known(n) ? ', ' + motKind(n.kind) : ''}" style="left:${x - vw * 0.6}px;top:${y - vw * 0.7}px;width:${vw * 1.2}px;height:${vw * 1.05}px"></button>`); }
    else { imgs += pic(vig(n.kind), x - vw * 0.55, y - vw * 0.75, vw * 1.1); svg += label(n, 40 * sc); }
  });
  // étendard planté là où se tient le clan (Hervé, 22/12/2026) ; pendant la marche, `marcher` le fait avancer
  const cl = ici(), pied: [number, number] = [X(POS[cl.province][0]), Y(POS[cl.province][1])], eh = 128 * sc;
  const flag = etendard(pied[0] + (depart() ? vw * 0.3 : 30 * sc), pied[1] + 4 * sc, eh);
  vue = { X, Y, sc, W, eh };
  const steps = C.stepsOf(cc), jour = jourDe(cc.path.length - 1), sais = saisonDu(jour);
  // le rouleau : date, et les étapes rangées par saison
  const saisons = SAISONS.map(s => `<div class="${s === sais ? 'n' : s.jour < sais.jour ? 'd' : ''}"><b title="${s.nom}">${s.kanji}</b><span class="dots">${Array.from({ length: steps }, (_, i) => i).filter(i => saisonDu(jourEtape(i, steps)) === s).map(i => `<i class="${i < cc.step ? 'd' : i === cc.step ? 'n' : ''}"></i>`).join('')}</span></div>`).join('');
  const ex = (src: string) => `<img src="${src}" alt="">`;
  const line = (cls: string) => `<svg width="40" height="12" aria-hidden="true"><path class="${cls}" d="M2,6 H38"/></svg>`;
  // écran peu haut (portable) : rouleau et légende rapetissent avec la carte, pour ne cacher aucune province
  const ui = Math.min(1, Math.max(0.7, innerHeight / 1000));
  el.style.setProperty('--ui', String(ui));
  const kmW = 80 / KM_PX * v.k / ui;
  const legend = `<div class="leg" id="cleg"><h5>Légende</h5><div class="lgrid"><div>
    <div class="li"><span class="ic">${ex(imgVictoire)}</span>Victoire</div><div class="li"><span class="ic">${ex(imgDefaite)}</span>Défaite</div>
    <div class="li"><span class="ic">${line('l-marche')}</span>Marche du clan</div><div class="li"><span class="ic">${line('l-choix')}</span>Prochaines routes</div><div class="li"><span class="ic">${line('l-vu')}</span>Route aperçue</div></div>
    <div>${(['bataille', 'elite', 'village', 'sanctuaire', 'chateau'] as C.NodeKind[]).map(k => `<div class="li"><span class="ic v">${ex(vig(k))}</span>${motKind(k)}</div>`).join('')}</div></div>
    <div class="km" style="width:${kmW.toFixed(0)}px"><span>0</span><span>40</span><span>80 km</span></div><img class="bam" src="${imgEchelle}" alt="" style="width:${kmW.toFixed(0)}px"></div>`;
  const cart = `<div class="cart"><img src="${imgCartouche}" alt=""><div class="ct"><div class="t1">${TITLE}</div><div class="t2">${cc.genre ? '' : anReel(cc) + ' · '}<b>Jour ${jour}</b> · ${sais.nom}</div><div class="sais" aria-label="étape ${Math.min(cc.step + 1, steps)} sur ${steps}">${saisons}</div></div></div>`;
  const top = `<div class="ctop"><button class="cbtn" data-act="home" title="Retour à l'accueil (la campagne est sauvegardée)">‹ Accueil</button><span class="cmode">${cc.mode === 'honneur' ? 'Mode Honneur' : 'Mode Normal'}</span></div>`;
  el.innerHTML = `<div class="cstage" style="width:${W}px;height:${H}px"><canvas class="cmapcv" style="width:${W}px;height:${H}px"></canvas>
    <svg class="cov" width="${W}" height="${H}"><defs><filter id="cbrush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="${4 * sc + 1}"/></filter>
    <filter id="cclear" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="chalo"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2"/><feGaussianBlur stdDeviation="2.4"/><feColorMatrix values="0 0 0 0 .94 0 0 0 0 .91 0 0 0 0 .84 0 0 0 .9 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${svg}</svg>
    ${imgs}${flag}${hits.join('')}${cart}${legend}</div>${top}${mapBand(sel)}${msg ? `<div class="cmsg" role="alert">${esc(msg)}</div>` : ''}`;
  msg = '';
  // la légende reste au-dessus du bandeau, même quand sa fiche prend plus de lignes
  const b = el.querySelector<HTMLElement>('.cband'); if (b) el.style.setProperty('--band', `${b.offsetHeight + 14}px`);
  paint(el.querySelector('canvas')!, v, states, ls);
}
/** Étendard du clan : le pied de la hampe est posé en (x, y). */
const HAMPE = 0.137, RATIO = 148 / 400;
const etendard = (x: number, y: number, h: number) => `<img class="drapeau" src="${imgEtendard}" alt="Ton clan est ici" style="left:${(x - h * RATIO * HAMPE).toFixed(1)}px;top:${(y - h).toFixed(1)}px;height:${h.toFixed(1)}px">`;
let vue: { X(x: number): number; Y(y: number): number; sc: number; W: number; eh: number } | null = null;
/** Marche en cours : la fin saute à l'arrivée. */
let marche: (() => void) | null = null;
/** Arrête la marche sans ouvrir l'arrivée (retour à l'accueil). */
let couper = () => { marche = null; };
/** Les embuscades ; les essais qui ne portent pas sur elles s'en passent (e2e/serveur.mjs). */
const embuscadesVoulues = () => { try { return localStorage.getItem('kenbu.embuscades') !== 'non'; } catch { return true; } };
/** Où l'étendard s'arrête quand on lui barre la route : part du chemin déjà faite. */
const ARRET = 0.55;
/** Le clan part de `ici()` ; l'étendard s'arrête en chemin, et l'arène s'ouvre. */
function embuscade(id: number, bande: E.Bande) {
  const cc = c!, a = ici(), b = nodeOf(id), k = cc.path.length; E.tomber(cc, id, bande); save(); jouer('C4');
  marcher(a, b, jourDe(k - 1), jourEtape(k, C.stepsOf(cc), kmRoute(a.province, b.province)), livrerEmbuscade, 0, ARRET);
}
function livrerEmbuscade() {
  const cc = c!, e = cc.embuscade!, n = nodeOf(e.node); root().hidden = true;
  host.playEmbuscade(E.combat(cc), E.graine(cc), e.bande, n.province, cc.ai, (cc.seed + e.step) % 2 ? 'aube' : 'crepuscule', saisonDu(jourEtape(e.step, C.stepsOf(cc))).key, lieuProvince(cc.seed, e.step),
    (units, rep) => { if (c !== cc || !cc.embuscade) return; E.regler(cc, units, rep); save(); screen = 'embuscade'; show(); jouer('C5', { dans: 350 }); });
}
/** La marche reprend là où elle s'était arrêtée ; si l'armée est morte, l'année est finie. */
function repartir() {
  const cc = c!, n = E.reprendre(cc); jouer('C12');
  if (!n) { save(); if (cc.hiver || cc.status !== 'en_cours') finAnnee(); return; }
  if (C.sansTaisho(cc)) { passer('camp', 'camp'); save(); show(); return; }
  screen = 'carte'; selId = n.id; save(); show(); entrer(n.id, ARRET);
}
/** Entre dans la province choisie : la marche (ou ce qu'il en reste), puis la fenêtre d'arrivée, où l'on découvre ce qui attend (Hervé, 21/12/2026). */
function entrer(id: number, de = 0) {
  const cc = c!; let g: Game | null = null;
  try { g = C.enter(cc, id); } catch (err) { msg = (err as Error).message; show(); return; }
  arrival = g; save();
  const n = cc.path.length, b2 = nodeOf(cc.path[n - 1]);
  const arrive = (dans: number) => { passer(C.aRepondre(cc) ? cc.rest!.kind as Screen : 'arrivee', 'arrivee'); // au sanctuaire ou sur la route, la question tout de suite : pas de fenêtre avant (Hervé, 28/12/2026)
    show(); jouer(SON_ARRIVEE[b2.kind], { dans }); };
  if (n < 2 || cc.genre) { arrive(300); return; } // déjà sur place : pas de marche
  jouer('C4'); let tot = true; // la marche se joue sur la carte encore affichée, puis la fenêtre d'arrivée s'ouvre
  marcher(nodeOf(cc.path[n - 2]), b2, jourDe(n - 2), jourDe(n - 1), () => arrive(tot ? 1300 : 200), de); tot = false;
}
/** L'étendard suit la route, les jours défilent à côté de lui, les saisons passent (choix C d'Hervé, 22/12/2026). Un clic ou une touche passe à l'arrivée. */
function marcher(a: MapNode, b: MapNode, j0: number, j1: number, fin: () => void, /** part du chemin déjà faite, et où l'on s'arrête */ de = 0, au = 1) {
  const el = root(), st = el.querySelector<HTMLElement>('.cstage'), fl = el.querySelector<HTMLElement>('.drapeau'), v = vue;
  if (!st || !fl || !v || (window as { kenbuFast?: boolean }).kenbuFast || matchMedia('(prefers-reduced-motion: reduce)').matches) { fin(); return; }
  const pts = route(a.province, b.province).map(([x, y]) => [v.X(x), v.Y(y)]), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1], ms = Math.min(4600, Math.max(3000, L * 9)) * Math.max(0.5, au - de), w = v.eh * RATIO;
  el.classList.add('marche');
  const trace = document.createElementNS('http://www.w3.org/2000/svg', 'path'); trace.setAttribute('class', 'r-marche'); trace.setAttribute('stroke-width', String(6.5 * v.sc)); trace.setAttribute('stroke-dasharray', `0.1 ${13 * v.sc}`);
  el.querySelector('.cov')!.append(trace);
  const cpt = document.createElement('div'); cpt.className = 'jours'; cpt.setAttribute('aria-hidden', 'true'); cpt.innerHTML = '<b></b><span><i></i><em></em></span>'; st.append(cpt);
  const num = cpt.querySelector('b')!, kj = cpt.querySelector('i')!, nom = cpt.querySelector('em')!;
  let raf = 0, t0 = 0, jour = -1, sai = '';
  couper = () => { marche = null; cancelAnimationFrame(raf); removeEventListener('keydown', touche); el.classList.remove('marche'); };
  const fini = () => { if (marche !== fini) return; couper(); fin(); };
  const touche = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); fini(); } };
  marche = fini; addEventListener('keydown', touche);
  const pas = (t: number) => {
    if (marche !== fini) return;
    t0 ||= t; const k = Math.min(1, (t - t0) / ms), u = de + (au - de) * (k < 0.12 ? k * k / 0.24 / 0.88 : k > 0.88 ? 1 - (1 - k) ** 2 / 0.24 / 0.88 : (k - 0.06) / 0.88), d = u * L; // part et s'arrête en douceur
    let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
    trace.setAttribute('d', 'M' + [...pts.slice(0, i), [x, y]].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L'));
    fl.style.left = `${x - w * HAMPE}px`; fl.style.top = `${y - v.eh}px`;
    const n = Math.round(j0 + (j1 - j0) * u); if (n !== jour) { jour = n; num.textContent = 'Jour ' + n; }
    const s = saisonDu(n); if (s.key !== sai) { if (sai) { cpt.classList.remove('passe'); void cpt.offsetWidth; cpt.classList.add('passe'); } sai = s.key; kj.textContent = s.kanji; nom.textContent = s.nom; }
    const gauche = x + w + 170 > v.W; cpt.style.left = `${gauche ? x - w * HAMPE - 12 : x + w + 6}px`; cpt.style.top = `${Math.max(8, y - v.eh)}px`; cpt.classList.toggle('g', gauche);
    if (k < 1) raf = requestAnimationFrame(pas); else setTimeout(fini, 450);
  };
  raf = requestAnimationFrame(pas);
}
/** Province inconnue : un cercle d'encre et un point d'interrogation, à la place de la vignette du lieu. */
function unknownMark(x: number, y: number, w: number, op = 1, choisi = false) {
  const r = w * 0.3;
  return `<g class="unk${choisi ? ' on' : ''}" opacity="${op}"><circle cx="${x}" cy="${y}" r="${r}" stroke-width="${Math.max(1.5, w / 60)}" stroke-dasharray="${w / 18} ${w / 30}"/><text x="${x}" y="${y}" font-size="${r * 1.1}">?</text></g>`;
}
function enemyLine(n: MapNode) {
  const cc = c!; if (!C.isFight(n.kind)) return '';
  const army = C.enemyClan(cc, n);
  // troupes regroupées par type (« 2 Kiba-musha, 3 Ashigaru ») pour tenir sur une ligne
  const types = S.TYPE_KEYS.map(t => [t, army.filter(e => e.type === t).length] as const).filter(([, k]) => k > 0);
  const detail = cc.scout ? ' : ' + types.map(([t, k]) => `${k} ${S.TYPES[t].name}`).join(', ') : '';
  return `Clan ${esc(n.clan)}, levée ${C.leveeEnnemie(cc, n)}${esc(detail)}`;
}
function reward(n: MapNode) {
  if (n.kind === 'village') return 'Soins à moitié prix';
  if (n.kind === 'sanctuaire' || n.kind === 'rencontre') return n.kind === 'rencontre' ? 'Une rencontre' : 'Une rencontre au sanctuaire';
  const m = n.kind === 'elite' ? 2 : 1;
  return `${C.GAINS.victoire * m} koku + ${C.GAINS.ennemi * m} par ennemi vaincu`;
}
const terrain = (n: MapNode) => `${terrainPicto(SOL[n.relief], 20)}${RELIEF[n.relief]}`;
function mapBand(sel: MapNode | null) {
  const cc = c!, kn = !!sel && known(sel), dit = (k: string, v: string) => (v ? `${k} : <b>${v}</b>` : '');
  // la province choisie, en trois lignes ; ce qu'une rumeur a appris prend la place de l'indication
  const lignes = !sel ? [] : kn && !depart() ? [[motKind(sel.kind), C.isFight(sel.kind) ? dit('Terrain', terrain(sel)) : '', sel.goal ? GOAL[sel.goal].name : ''].filter(Boolean).join(', '), dit('Ennemi', enemyLine(sel)), dit(C.isFight(sel.kind) ? 'Butin' : 'Halte', reward(sel))] : [C.REPERES[sel.province] || '', dit('Terrain', terrain(sel))];
  const prov = sel ? `<div class="cbtxt prov"><h3>${esc(sel.province)} <small>${KANJI[sel.province] || ''}</small></h3>${lignes.filter(Boolean).map((t, i) => `<p${i === 0 && !kn ? ' class="repere"' : ''}>${t}</p>`).join('')}</div>` : '';
  const go = sel ? sceauPartir('go', depart() ? 'Livrer bataille' : `${!kn || C.isFight(sel.kind) ? 'Marcher sur' : 'Aller à'} ${esc(sel.province)}`) : '';
  return bande(enMarche(cc), boutonCarnet() + go, prov);
}
const capF = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- registre sur papier : bilan, camp, sanctuaire, fin ----------
const lvOf = (m: { xp: number }) => S.level(m.xp);
const alerte = () => { const t = msg ? `<div class="cmsg" role="alert">${esc(msg)}</div>` : ''; msg = ''; return t; };
function sheet(inner: string) { root().innerHTML = `<div class="sheetbg" style="background-image:url(${imgPapier})"></div><div class="sheet" style="background-image:url(${imgPapier})">${inner}</div>${alerte()}`; }

// ---------- les lieux et le carnet (Hervé, 29/12/2026) ----------
/** Image d'attente du lieu, le temps que le relief se pose. */
const LOIN: Record<VueLieu['genre'], string> = { camp: imgCampLoin, village: imgVillageLoin, mikawa: imgMikawa };
/** Le lieu dont le relief est déjà à l'écran : rien ne clignote quand on tourne les pages du carnet. */
let pose = '';
function poserLieu() {
  const l = lieuDe()!, cle = l.genre + l.saison, ce = root().querySelector('.hvue'); if (pose === cle) ce?.classList.add('vif');
  host.lieu(l, () => { pose = cle; ce?.classList.add('vif'); });
}
/** Le camp ou le village : on y voit ses hommes ; le carnet prépare, le sceau fait repartir. */
function drawLieu() {
  const cc = c!, l = lieuDe()!, ou = cc.path.length ? nodeOf(cc.path[cc.path.length - 1]).province : 'Mikawa', retraite = !cc.rest && cc.results[cc.path[cc.path.length - 1]] === 'defaite', jour = jourDe(cc.path.length - 1);
  const vacant = C.sansTaisho(cc), mort = vacant ? chefMort(cc) : undefined, titre = l.genre === 'village' ? `Un village en ${esc(ou)} <span class="kj">村</span>` : retraite ? `Retraite ${de(ou)} <span class="kj">退</span>` : `Le camp ${de(ou)} <span class="kj">陣</span>`;
  root().innerHTML = `<div class="hvue" style="background-image:url(${LOIN[l.genre]})"></div>
    <div class="lititre"><h1>${titre}</h1><p>${cc.genre ? saisonNom(l.saison) : `${saisonDu(jour).nom} ${anReel(cc)}, jour ${jour}`}</p><p>${vacant ? (mort ? `${esc(mort.name)}, ton taishō, est mort en ${esc(mort.province)}.` : 'Ton taishō est mort.') : l.genre === 'village' ? 'Des guérisseurs soignent ici à moitié prix.' : 'Halte après la bataille.'}</p></div>
    <div class="limenu"><button class="cbtn" data-act="home" title="Retour à l'accueil (la campagne est sauvegardée)">‹ Accueil</button></div>
    ${bande(taches(cc), boutonCarnet() + (vacant ? '<span class="cbdit">Nomme<br>ton nouveau taishō</span>' : sceauPartir('map', 'Reprendre la route')))}${alerte()}`;
  poserLieu();
}
const saisonNom = (k: Saison) => SAISONS.find(x => x.key === k)!.nom;
const chefMort = (cc: Campaign) => [...cc.memorial].reverse().find(d => d.type === 'roi');
/** Ce qu'on peut dépenser, sur la seule page où cela sert. */
const avoir = (cc: Campaign) => `${C.sansTaisho(cc) ? '' : redevanceTxt(cc, '')}<span><b>${cc.koku}</b> koku ${kokuIcon(22)}</span><span><b>${cc.kits}</b> kit${cc.kits > 1 ? 's' : ''} de soin <img class="kitpicto" src="${imgKit}" alt=""></span>`;
function drawCarnet() {
  const cc = c!, el = root(), l = lieuDe(), hiver = !!cc.hiver, homme = onglet === 'hommes' && hommeSel !== null;
  if (onglet === 'hommes' && !homme && hiver && carnetDe === 'hiver' && !cc.hiver!.vu) { cc.hiver!.vu = true; save(); }
  const corps = homme ? hommesHtml(cc, hommeSel) : onglet === 'hommes' ? (hiver ? departHtml(cc) + PIED('') : campHtml() + loinDeLArmee(cc)) : onglet === 'armes' ? (toutes ? toutesHtml(cc, armeSel) : armesHtml(cc, armeSel)) : chroniqueCarnet(cc, chro);
  const droite = onglet === 'hommes' ? (homme || hiver ? '' : avoir(cc)) : onglet === 'armes' ? (toutes ? '<button class="lvlien" data-act="armesRetour">Retour au trésor</button>' : lienToutes(cc)) : '';
  el.innerHTML = `${l ? `<div class="hvue" style="background-image:url(${LOIN[l.genre]})"></div><div class="lvvoile"></div>` : `<div class="sheetbg" style="background-image:url(${imgPapier})"></div>`}<div class="sheet livre" style="background-image:url(${imgPapier})">${cadreCarnet(cc, onglet, droite, corps, carnetDe === 'sanctuaire' ? 'Retour au sanctuaire' : undefined)}</div>${alerte()}`;
  if (l) poserLieu(); fleches();
  if (onglet === 'chronique') { void poserImages(el, cc.seed); return; }
  if (onglet !== 'hommes' || homme) return;
  if (hiver) usage('carnet'); else { usage('camp', faits); faits = {}; }
}
const PIED = (t: string) => `<div class="foot lvpied"><span class="ped">${t}</span></div>`;
const typeTag = (t: S.UnitType, chef = false) => `<span class="ty">${rankIcon(t, 12)} ${chef ? 'Ton taishō' : S.TYPES[t].name}</span>`;
/** Niveau en étoiles, comme sur le plateau et dans l'arène : quatre au plus, les gagnées seulement ; au bilan, celles qui viennent d'être gagnées sont plus grandes et vertes (Hervé, 23/12/2026). */
const etoilesCamp = (niveau: number, avant = niveau) => (niveau < 2 ? '' : `<span class="et" role="img" aria-label="${niveau - 1} étoile${niveau > 2 ? 's' : ''}, ${S.TITRES[niveau - 1][0]}">${Array.from({ length: niveau - 1 }, (_, i) => `<i class="${i + 2 > avant ? 'n' : ''}">★</i>`).join('')}</span>`);

/** Ce que la bataille a changé à la renommée ; les raisons ne s'écrivent que s'il y en a plusieurs. */
function renomBilan(o: NonNullable<typeof pending>, line: (l: string, v: string, cls?: string) => string): string {
  const signe = (d: number) => (d ? `${d > 0 ? '+' : '−'}${Math.abs(d)}` : '0');
  const causes = [[o.won ? 'victoire' : 'défaite', o.won ? VICTOIRE : DEFAITE], ...(o.repli ? [['repli', REPLI]] : []), ...(o.couvre ? [['retraite couverte', COUVERTE]] : [])] as [string, number][];
  return line(causes.length > 1 ? `Renommée (${causes.map(([m, d]) => `${m} ${signe(d)}`).join(', ')})` : 'Renommée', signe(o.renommee || 0), 'kits');
}
function drawBilan() {
  const cc = c!, o = pending!, n = nodeOf(cc.current!.node);
  const kills = o.kills, mult = n.kind === 'elite' ? 2 : 1;
  const derniere = !!cc.genre && o.won && C.choices(cc).length === 0 && C.prises(cc).length + 1 === cc.nodes.length, ici = cc.genre ? 'la conquête' : 'la campagne';
  const cap0 = C.capFor(n.step, C.stepsOf(cc)), cap1 = C.capFor(n.step + (cc.genre && !o.won ? 0 : 1), C.stepsOf(cc)), fini = o.canRetry || !o.members.length || n.kind === 'chateau' || derniere;
  // armes d'une histoire restées sur le champ de bataille perdu : l'une d'elles reparaîtra peut-être (lamePerdue.ts)
  const laissees = o.won ? [] : o.before.filter(b => b.arme && !o.members.some(m => m.cid === b.cid) && b.cid !== cc.current!.absent && (precieuse(b.arme) || S.level(o.dead.find(d => d.name === b.name)?.xp || 0) >= 2));
  // butin en liste, comme un livre de comptes, avec son total (Hervé, 21/12/2026 : les cases côte à côte n'étaient pas claires)
  const line = (l: string, v: string, cls = '') => `<div class="ln ${cls}"><span>${l}</span><b>${v}</b></div>`;
  const loot = (o.won ? line(n.kind === 'elite' ? 'Victoire sur un camp retranché' : 'Victoire', `+${C.GAINS.victoire * mult} koku`)
      + line(`${plural(kills, 'ennemi')} vaincu${kills > 1 ? 's' : ''} × ${C.GAINS.ennemi * mult} koku`, `+${C.GAINS.ennemi * mult * kills} koku`)
      + (o.goal && n.goal ? line(`Objectif rempli : ${GOAL[n.goal].name.toLowerCase()}`, `+${C.OBJECTIVE_KOKU} koku`) : '')
    : line('Défaite, retraite', `+${C.GAINS.defaite} koku`))
    + (o.recolte ? line(C.prises(cc).length ? 'Récolte de tes provinces' : `Récolte ${de(n.province)}`, `+${o.recolte} koku`) : '')
    + line('Butin de la bataille', `+${o.koku} koku`, 'sum')
    + line('Trésor du clan', `${cc.koku} → <em>${cc.koku + o.koku}</em> koku`, 'tot')
    + line('Kits de soin', o.kits < C.KITS_START && !fini ? `${o.kits} → ${C.KITS_START}` : String(Math.min(C.MAX_KITS, o.kits)), 'kits')
    + laissees.map(m => line('Laissée à l\'ennemi', esc(nomArme(m.arme!)))).join('')
    + (o.reprise ? line('Arme reprise à l\'ennemi', esc(nomArme(cc.current!.lame!.arme))) : '') + (o.prise ? line('Arme du chef vaincu', S.WEAPONS[o.prise.weapon].name) : '') + (o.won && n.kind === 'chateau' && !cc.genre && (cc.renoms || 0) < MAX_RENOM ? line(`Trouvée ${fin().au}`, 'Une lame de renom') : '')
    + (cap1 > cap0 && !fini ? line(o.won ? 'Ta levée grandit' : 'Ta levée', `${cap0} → ${cap1}`, 'kits ren') : '')
    + (cc.genre ? '' : renomBilan(o, line));
  const cards = o.before.filter(b => b.cid !== cc.current!.absent).map(b => {
    const after = o.members.find(m => m.cid === b.cid), dead = !after, wnd = o.wounded.find(w => w.name === b.name);
    const m = after || b, gain = after ? after.xp - b.xp : 0, up = after && lvOf(after) > lvOf(b) ? `${etoilesCamp(lvOf(after), lvOf(b))} ${[S.TITRES[lvOf(after) - 1][0], bonusNiveaux(lvOf(b), lvOf(after))].filter(Boolean).join(', ')}` : '';
    let ev: string;
    if (dead) ev = `Mort au combat en ${esc(n.province)}.${o.won && b.arme && S.level(o.dead.find(d => d.name === b.name)?.xp || 0) >= 2 ? ` ${esc(leur(b.arme))} revient au clan.` : ''}`;
    else if (wnd) ev = `Tombé au combat, relevé par ses compagnons.`;
    else ev = 'A survécu au combat.';
    const tag = dead ? '<span class="tag dead">† Mort</span>' : wnd ? '<span class="tag saved">Relevé, blessé</span>' : '<span class="tag ok">Indemne</span>';
    const W = wnd ? S.WOUNDS[wnd.wound] : null;
    return `<div class="card${dead ? ' fall' : ''}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 104, false, true)}<span class="nm">${esc(m.name)}${dead ? ' <span class="cross">†</span>' : ''}</span>${typeTag(m.type, b.cid === cc.lord)}
      ${tag}${b.cid === o.couvre ? '<span class="tenu">A couvert la retraite</span>' : ''}<div class="ev"><span class="evt">${ev}</span>${gain ? ` <b>+${gain} XP</b>` : ''}</div>${up ? `<span class="up">${up}</span>` : ''}${W ? `<div class="wd2"><b>Blessure : ${esc(W.name.toLowerCase())}</b><span>${esc(capF(W.effect))}</span></div>` : ''}</div>`;
  }).join('');
  // le taishō mort : son second prend le commandement, sinon le joueur nomme un survivant au camp (Hervé, 26/12/2026) ; rien à en dire si la route s'arrête là
  const perdu = !o.members.length || n.kind === 'chateau', hiver = perdu && C.suite(cc, o.won && n.kind === 'chateau') === 'hiver', releve = o.lordDead && C.second(cc, o.members);
  const end = !o.members.length ? `<p class="grave">Ton armée est anéantie : ${cc.genre ? ici + ' s\'achève' : 'l\'année est perdue'}.</p>` : !o.won && n.kind === 'chateau' && !cc.genre ? `<p class="grave">${capF(fin().le)} a tenu : l'année est perdue.</p>` : !o.lordDead || perdu || derniere ? '' : `<p class="grave">${releve ? `Ton taishō est mort. ${esc(releve.name)} prend le commandement.` : 'Ton taishō est mort. Au camp, tu nommeras un survivant à sa place.'}</p>`;
  // une bataille perdue est une retraite : le bouton dit que la campagne continue, sauf quand elle s'arrête là (Hervé, 23/12/2026)
  const btns = o.canRetry ? `<button class="btn" data-act="retry">Recommencer la bataille</button><button class="btn main" data-act="accept">${perdu ? 'Accepter la défaite' : o.retraite ? 'Aller au camp' : 'Battre en retraite'}</button>`
    : `<button class="btn main" data-act="accept">${hiver ? 'Rentrer à Mikawa' : perdu || derniere ? `Voir la fin de ${ici}` : o.won || o.retraite ? 'Aller au camp' : 'Battre en retraite'}</button>`;
  sheet(`<div class="res"><img class="sealbig" src="${o.won ? imgVictoire : imgDefaite}" alt="${o.won ? 'Victoire' : 'Défaite'}"><div><h1>${o.won ? 'Victoire' : 'Défaite'} en ${esc(n.province)}</h1><p>${o.won ? (o.goal ? (n.goal === 'col' ? 'Le col est à toi, l\'ennemi se retire.' : 'Ton taishō est passé.') : `Le clan ${esc(n.clan)} est vaincu.`) : `Le clan ${esc(n.clan)} tient la province.`}${cc.genre ? '' : ` Étape ${n.step + 1} sur ${C.stepsOf(cc)}.`}${o.canRetry ? `${cc.genre ? ' Tu' : ' Mode Normal : tu'} peux recommencer cette bataille une fois, ton clan comme avant.` : ''}</p></div></div>
    <div class="bil"><div class="ledger"><h2>Butin</h2>${loot}</div><div class="bclan"><h2>Ton clan après la bataille</h2><div class="cards">${cards}</div>${end}</div></div>
    <div class="foot"><span class="ped">${o.dead.length && !cc.genre ? esc(o.dead.map(d => d.name).join(', ')) + (o.dead.length > 1 ? ' : leurs noms sont écrits' : ' : son nom est écrit') + ' dans la chronique du clan.' : ''}</span><span class="fb">${btns}</span></div>`);
}

/** Bilan d'une embuscade : le même registre, en plus court ; seulement les hommes qui ont combattu. */
function drawEmbuscade() {
  const cc = c!, e = cc.embuscade!, b = e.bilan!, n = nodeOf(e.node), line = (l: string, v: string, cls = '') => `<div class="ln ${cls}"><span>${l}</span><b>${v}</b></div>`;
  const cards = b.hommes.map(h => {
    const m = cc.clan.find(x => x.cid === h.cid)!, W = h.blessure ? S.WOUNDS[h.blessure] : null, gain = h.xp - m.xp, lv = S.level(h.xp), lv0 = lvOf(m);
    const tag = h.mort ? '<span class="tag dead">† Mort</span>' : W ? '<span class="tag saved">Relevé, blessé</span>' : '<span class="tag ok">Indemne</span>';
    return `<div class="card${h.mort ? ' fall' : ''}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 104, false, true)}<span class="nm">${esc(m.name)}${h.mort ? ' <span class="cross">†</span>' : ''}</span>${typeTag(m.type, m.cid === cc.lord)}
      ${tag}<div class="ev"><span class="evt">${h.mort ? `Mort sur la route ${versProvince(esc(n.province))}.` : W ? 'Tombé au combat, relevé par ses compagnons.' : 'A survécu au combat.'}</span>${gain && !h.mort ? ` <b>+${gain} XP</b>` : ''}</div>${!h.mort && lv > lv0 ? `<span class="up">${etoilesCamp(lv, lv0)} ${bonusNiveaux(lv0, lv)}</span>` : ''}${W ? `<div class="wd2"><b>Blessure : ${esc(W.name.toLowerCase())}</b><span>${esc(capF(W.effect))}</span></div>` : ''}</div>`;
  }).join('');
  const restent = cc.clan.filter(m => !b.hommes.some(h => h.cid === m.cid && h.mort)), chef = b.hommes.some(h => h.mort && h.cid === cc.lord), releve = chef && C.second(cc, restent);
  const note = !restent.length ? 'Ton armée est anéantie : l\'année est perdue.' : chef ? (releve ? `Ton taishō est mort. ${esc(releve.name)} prend le commandement.` : 'Ton taishō est mort. Au camp, tu nommeras un survivant à sa place.') : '';
  sheet(`<div class="res"><img class="sealbig" src="${b.won ? imgVictoire : imgDefaite}" alt="${b.won ? 'Victoire' : 'Défaite'}"><div><h1>${b.won ? 'Embuscade repoussée' : 'Embuscade perdue'}</h1><p>${phraseEmbuscade(e.bande, esc(n.province)).replace('barrent', 'barraient')}</p></div></div>
    <div class="bil"><div class="ledger"><h2>${b.won ? 'Butin' : 'Trésor'}</h2>${line(b.won ? 'Pris aux bandits' : 'Volé par les bandits', `${b.koku > 0 ? '+' : b.koku ? '−' : ''}${Math.abs(b.koku)} koku`)}${line('Trésor du clan', `${cc.koku} → <em>${cc.koku + b.koku}</em> koku`, 'tot')}${line('Kits de soin', b.kits < C.KITS_START && restent.length ? `${b.kits} → ${C.KITS_START}` : String(Math.min(C.MAX_KITS, b.kits)), 'kits')}</div>
    <div class="bclan"><h2>Tes hommes après le combat</h2><div class="cards">${cards}</div>${note ? `<p class="grave">${note}</p>` : ''}</div></div>
    <div class="foot"><span class="ped"></span><span class="fb"><button class="btn main" data-act="repartir">${!restent.length ? 'Rentrer à Mikawa' : chef && !releve ? 'Aller au camp' : 'Reprendre la marche'}</button></span></div>`);
}
/** La redevance du shogun, annoncée avant le départ, au camp et sur la carte : il reste le temps de dépenser. */
const redevanceTxt = (cc: C.Campaign, avant: string) => { const du = C.redevance(cc), fin = ['du printemps', 'de l\'été', 'de l\'automne'][cc.step / 2 - 1];
  return du ? `${avant}<small class="du" title="À la fin de chaque saison, le shogun prend la moitié de ce qui dépasse ${C.REDEVANCE.seuil} koku.">Fin ${fin} : le shogun en prend ${du}</small>` : ''; };
/** Prix en koku : le chiffre et le picto, sans le mot (Hervé, 23/12/2026) ; l'infobulle du geste dit tout. */
const prix = (n: number) => `<span class="px">${n}${kokuIcon(15)}</span>`;
/** Geste du camp : verbe et prix dans deux colonnes communes à toutes les lignes, avec son infobulle. */
const geste = (o: { act: string; data?: string; verbe: string; prix?: number; titre: string; non?: string; cls?: string; /** ce que fait le geste, en une phrase */ dit?: string }) =>
  `<button class="cg ${o.cls || ''}" data-act="${o.act}" ${o.data || ''} ${o.non ? 'disabled' : ''}><u>${o.verbe}</u>${o.prix ? prix(o.prix) : ''}<span class="btip" role="tooltip"><b>${o.titre}${o.prix ? ` : ${o.prix} koku` : ''}</b>${o.non || o.dit || ''}</span></button>`;
const CORBEILLE = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v5M9.4 6.5v5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const WOUND_TAG: Record<S.WoundKey, string> = { bras: 'Bras ATT −1', jambe: 'Jambe MVT −1', cotes: 'Côtes PV −2', oeil: 'Œil INI −1', cicatrice: 'Cicatrice', convalescence: 'Convalescent' };

const signe = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);
/** Caractéristiques d'une troupe au camp (choix B d'Hervé, 23/12/2026) : le chiffre final seul, rouge si une blessure le baisse, détail au survol ; `essai` = l'arme sous la souris, avec ce qu'elle changerait. */
function chiffresCamp(m: Member, essai?: WeaponKey): string {
  const avant = caracteristiques(m), arme = S.WEAPONS[m.weapon].name.toLowerCase();
  return caracteristiques(m, essai).map((k, i) => {
    const d = k.v - avant[i].v, detail = k.nom === 'Dégâts' ? `Donnés par l'arme : ${arme}` : `${k.base} de base${k.arme ? `, ${signe(k.arme)} avec l'arme (${arme})` : ''}${k.plaie ? `, ${signe(k.plaie)} à cause d'une blessure` : ''}`;
    return `<span class="ca${k.plaie ? ' bl' : ''}"><b>${k.v}${d ? `<i>${signe(d)}</i>` : ''}</b><small>${ABREGE[k.nom]}</small>${essai ? '' : `<span class="btip" role="tooltip"><b>${k.nom} ${k.v}</b>${detail}</span>`}</span>`;
  }).join('');
}
/** La souris (ou le clavier) sur une autre arme montre ce qu'elle changerait, avant de payer. */
function essayer(e: Event, sur: boolean) {
  const b = (e.target as Element).closest<HTMLElement>('.wc[data-act=rearm]'), m = b && c?.clan.find(x => x.cid === +b.dataset.cid!), l = b?.closest('.ct')?.querySelector('.car');
  if (m && l) l.innerHTML = chiffresCamp(m, sur && b!.dataset.wpn !== m.weapon ? b!.dataset.wpn as WeaponKey : undefined);
}

/** L'homme montré à droite de la page « Les hommes » : celui qu'on a choisi, sinon celui qui mène l'armée. */
const montre = (cc: Campaign) => cc.clan.find(m => m.cid === voirCid) || cc.clan.find(m => m.cid === cc.lord) || cc.clan[0];
/** « Les hommes », dans le carnet : à gauche tout le clan en petits portraits, à droite un homme à la fois, avec tout ce qu'on peut faire pour lui ; le recrutement en grandes cases dessous (proposition 2 choisie par Hervé, 30/12/2026). */
function campHtml(): string {
  const cc = c!, village = auVillage(cc);
  const pts = C.clanPoints(cc), cap = C.nextCap(cc), hp = C.healPrice(cc), free = Math.max(0, cap - pts), kits = C.porteurs(cc), ferme = R.resteALaFerme(cc);
  const pauvre = (n: number) => (cc.koku < n ? `Il te manque ${n - cc.koku} koku.` : '');
  const por = (m: Member, plus = '') => `<span class="cpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 120, false, true)}${plus}</span>`;
  const armes = (type: S.UnitType, on: WeaponKey, data: (k: WeaponKey) => string, cher = false) => `<div class="carmes">${S.WEAPON_KEYS.map(k => `<button class="wc ${on === k ? 'on' : ''}" ${data(k)} title="${titreArme({ type, weapon: k })}" aria-label="${titreArme({ type, weapon: k })}" ${on !== k && cher ? 'disabled' : ''}>${weaponPicto(k, 24)}</button>`).join('')}</div>`;
  // plus de chef : la fiche de chaque survivant porte « Nommer taishō », et tous les autres gestes s'effacent (Hervé, 26/12/2026)
  const vacant = C.sansTaisho(cc), mort = vacant ? chefMort(cc) : undefined;
  const donne = kitFrom !== null && !!kits.get(kitFrom), preneur = cc.clan.some(m => !kits.get(m.cid));
  const ferme2 = villagesFermes(cc); // deuxième année : les villages dont l'armée a traversé les champs
  const vu = montre(cc), grade = (m: Member) => (m.cid === cc.lord ? 'Ton taishō' : S.TYPES[m.type].name);
  // à gauche, ce qui aide à choisir qui regarder : sa vie, ses plaies, le kit qu'il porte. Pendant qu'on confie un kit, toute la case d'un homme est la réponse (Hervé, 30/12/2026)
  const troupes = cc.clan.map(m => {
    const prend = donne && !kits.get(m.cid), n = conval(m), nk = kits.get(m.cid) || 0;
    const etat = prend ? '<b class="hconf">Lui confier</b>' : `<b>PV ${vie(m).pv}</b>${aSoigner(m) ? '<b class="hbl">Blessé</b>' : ''}${n ? pansementIcon(18) : ''}${nk ? `<img class="hkit" src="${imgKit}" alt="Porte un kit de soin">` : ''}`;
    return `<button class="ho${m === vu ? ' on' : ''}" data-act="${prend ? 'giveKit' : 'voir'}" data-cid="${m.cid}"${m === vu ? ' aria-current="true"' : ''} title="${prend ? 'Un clic : lui confier le kit de soin' : m === vu ? 'Sa fiche est à droite' : 'Un clic : sa fiche'}">${por(m)}<span class="hn">${esc(m.name)}</span><span class="cr">${rankIcon(m.type, 13)}${grade(m)}</span><span class="het">${etat}</span></button>`;
  }).join('');
  const fiche = (m: Member) => {
    const qui = `data-cid="${m.cid}"`, lv = lvOf(m), nk = kits.get(m.cid) || 0;
    const ligne = (ico: string, mot: string, g = '', cls = '', titre = '') => `<div class="cl ${cls}"><span class="ci">${ico}</span><span class="cm"${titre ? ` title="${titre}"` : ''}>${mot}</span>${g}</div>`;
    // expérience : un segment par point jusqu'à la prochaine étoile ; aucun gain de la dernière bataille au camp, le bilan vient de les dire (Hervé, 23/12/2026)
    const J = jauge(m.xp), seg = (n: number, k = '') => `<i class="${k}"></i>`.repeat(n);
    const avancee = J ? `<div class="gx"><span class="lib">XP</span><span class="seg" style="--n:${J.fait + J.reste}" title="Encore ${J.reste} XP pour la prochaine étoile">${seg(J.fait, 'v') + seg(J.reste)}<span class="but">★</span></span></div>` : '';
    // points de vie en lames d'armure, une par PV, de même largeur pour toutes les troupes : la longueur se compare ; en gris, ceux qu'enlève une blessure
    const P = vie(m), pv = `<div class="gx vie"><span class="lib">PV</span><span class="lam" role="img" aria-label="${P.pv} points de vie" title="${P.pv} points de vie${P.perdus ? `, ${P.perdus} de moins à cause d'une blessure` : ''}">${seg(P.pv) + seg(P.perdus, 'p')}</span><b>${P.pv}</b></div>`;
    // pendant qu'on confie un kit, seuls restent le kit (il le garde) et « Lui confier » : un seul choix à la fois
    // une recrue qui n'a pas combattu choisit son arme, gratuitement ; les autres paient « Changer »
    const arme = m.neuf && !donne && !vacant ? `<div class="cneuf">${armes(m.type, m.weapon, k => `data-act="rearm" ${qui} data-wpn="${k}"`)}<span class="cr">${S.WEAPONS[m.weapon].name}</span></div>`
      : armOpen === m.cid && !donne && !vacant ? armes(m.type, m.weapon, k => `data-act="rearm" ${qui} data-wpn="${k}"`, cc.koku < C.PRICES.arme)
      : ligne(weaponPicto(m.weapon, 22), (m.arme?.surnom || S.WEAPONS[m.weapon].name) + (S.maitre(m) ? ' ' + embleme(0) : ''), vacant ? `<button class="cg confier" data-act="nommer" ${qui}>Nommer taishō</button>` : donne ? (nk ? '' : `<button class="cg confier" data-act="giveKit" ${qui}>Lui confier</button>`)
        : geste({ act: 'arms', data: qui, verbe: 'Changer', prix: C.PRICES.arme, titre: m.arme && aGarder(m.arme, m.xp) ? `Changer d'arme, ${m.arme.surnom || 'la sienne'} ira au râtelier` : 'Changer d\'arme', non: pauvre(C.PRICES.arme) }), '', motArme(m) || m.arme?.surnom ? titreArme(m) : '');
    // le kit se voit sur le portrait de son porteur ; un clic le passe à une autre troupe (choix B d'Hervé, 23/12/2026 : « Confier » laissait croire qu'il n'était pas distribué)
    const choisi = donne && m.cid === kitFrom, clic = !vacant && (choisi || (preneur && !donne));
    const dit = `${esc(m.name)} porte ${nk > 1 ? nk + ' kits' : 'un kit'} de soin`;
    const kit = nk ? `<span class="kitb"><button class="kitp${choisi ? ' on' : ''}" ${clic ? 'data-act="kitFrom"' : 'aria-disabled="true"'} ${choisi ? '' : qui} aria-label="${dit}"><img src="${imgKit}" alt="">${nk > 1 ? `<b>${nk}</b>` : ''}</button><span class="btip" role="tooltip"><b>${dit}</b>${
      choisi ? 'Clic : il le garde' : clic ? 'Clic : le passer à une autre troupe' : 'Rend 3 PV en combat, sans coûter le tour'}</span></span>` : '';
    const plaies = [...new Set(m.wounds)].filter(w => w !== 'convalescence').map(w => ligne('', WOUND_TAG[w], w === 'cicatrice' || donne || vacant ? ''
      : geste({ act: 'heal', data: `${qui} data-w="${w}"`, verbe: 'Soigner', prix: hp, titre: `Soigner ${WOUND_SHORT[w]}`, non: ferme2 ? C.FERMES + '.' : pauvre(hp), dit: cc.genre ? '' : 'Elle ne le gêne plus, mais il garde PV −1 jusqu\'à l\'hiver.' }), w === 'cicatrice' ? 'cic' : 'plaie', `${S.WOUNDS[w].name} : ${S.WOUNDS[w].effect}`)).join('');
    // un blessé peut finir l'année à Mikawa : il revient l'hiver, guéri ; la corbeille, qui le renverrait pour de bon, lui laisse sa place (Hervé, 28/12/2026)
    const n = conval(m), rentre = C.peutRentrer(cc, m) && !donne && !vacant;
    const repos = n ? ligne(pansementIcon(20), `<span class="soin" tabindex="0">−${n}<span class="btip" role="tooltip"><b>${ditSoin(n)}</b>L'hiver à Mikawa le guérira tout à fait.</span></span>`, '', 'conv') : '';
    const chez = rentre ? geste({ act: 'repos', data: qui, verbe: 'À Mikawa', cls: 'cret chez', titre: `${esc(m.name)} rentre à Mikawa`, dit: 'Il sera guéri pour la campagne de l\'année prochaine.' }) : '';
    const promo = m.type === 'cavalier' && lv >= C.PROMO_LEVEL && !donne && !vacant ? ligne(rankIcon('roi', 15), 'Taishō',
      geste({ act: 'promote', data: qui, verbe: 'Promouvoir', prix: C.PRICES.promotion, titre: 'En faire un taishō', non: free < 1 ? 'Ta levée ne suffit pas : il en faut 1 de plus.' : pauvre(C.PRICES.promotion) })) : '';
    return `<div class="ct" data-cid="${m.cid}">${por(m, (m.neuf && !donne && !vacant ? boutonVisage(`data-act="visage" ${qui}`, m.name) : donne || vacant ? '' : `<button class="bvoir" data-act="hommes" ${qui} title="Un clic : le voir de près" aria-label="Voir ${esc(m.name)} de près"></button>`) + kit)}<div class="cinf"><span class="cn">${esc(m.name)}</span>
      <div class="crt"><span class="cr" title="${m.xp} XP${m.type === 'cavalier' && lv < C.PROMO_LEVEL ? '. À deux étoiles, il peut devenir taishō' : ''}">${rankIcon(m.type, 13)}${grade(m)}</span>${titre(m.xp)}</div>${pv}${avancee}<div class="car">${chiffresCamp(m)}</div>${arme}${plaies}${repos}${promo}</div>
      ${m.cid === cc.lord || donne || vacant || rentre ? chez : `<button class="cret" data-act="dismiss" ${qui} title="Renvoyer ${esc(m.name)}" aria-label="Renvoyer ${esc(m.name)}">${CORBEILLE}</button>`}</div>`;
  };
  const libres = Array.from({ length: free }, () => `<div class="ho libre"><span class="cpor"></span><span class="cr">Place libre</span></div>`).join('');
  // recruter = un clic sur la tuile, comme à la composition du clan : l'homme prend la place libre et choisit son arme sous son nom
  // (Hervé, 26/12/2026 : il cliquait sur la troupe et ne trouvait pas « Recruter », écrit tout à droite) ; le kit de soin s'achète de même
  const tuile = (cle: string, act: string, dessin: string, nom: string, plus: string, n: number, papier: string, dit: string, non: string) => `<div class="dtuile${muette === cle ? ' muet' : ''}" data-tuile="${cle}"><button ${act} ${non ? 'disabled' : ''} aria-label="${dit}, ${n} koku" aria-describedby="bulle-${cle}">${dessin}<span>${nom}</span><i>${plus}${prix(n)}</i></button>${papier}</div>`;
  const recrues = (['soldat', 'monomi', 'cavalier', 'hatamoto'] as C.Recrue[]).map(k => { const non = ferme2 ? C.FERMES + '.' : free < S.TYPES[k].cost ? 'Ta levée ne suffit pas.' : pauvre(C.prixRecrue(cc, k));
    return tuile(k, `data-act="recruit" data-type="${k}"`, troupeIcon(k, 38), S.TYPES[k].name, rankIcon(k, 17), C.prixRecrue(cc, k), papierTroupe(k, non), `Recruter : ${S.TYPES[k].name}, ${levee(S.TYPES[k].cost)}`, non); }).join('');
  const plein = cc.kits >= C.MAX_KITS, kitNon = plein ? 'Trois kits de soin au plus.' : pauvre(C.PRICES.kit);
  const papierKit = `<div class="dbulle" role="tooltip" id="bulle-kit"><div><b>Kit de soin</b><span>En combat, il rend 3 PV sans coûter le tour. Ton clan en a ${cc.kits}, ${C.MAX_KITS} au plus.</span>${kitNon ? `<em>${kitNon}</em>` : ''}</div></div>`;
  return `<div class="campement">
    ${vacant ? `<div class="vacant"><h2>${mort ? `${esc(mort.name)}, ton taishō, est mort en ${esc(mort.province)}` : 'Ton taishō est mort'}</h2><p>Choisis celui qui mènera l'armée. Il garde son nom, son arme et son expérience, et prend les forces d'un taishō.</p></div>` : ''}
    <h2><span class="cclan">${emblemeTitre(0, 24)}Ton clan</span><span class="cren" title="${PTS_TXT(cap)}"><span class="chevs" aria-hidden="true">${Array.from({ length: cap }, (_, i) => `<i class="${i >= pts ? 'v' : ''}">${chevIcon(19)}</i>`).join('')}</span>Levée : <b>${pts} sur ${cap}</b></span></h2>
    <div class="cdeux"><div class="cgrille${cc.clan.length + (vacant ? 0 : free) > 6 ? ' large' : ''}">${troupes}${vacant ? '' : libres}</div>${fiche(vu)}</div>
    ${vacant ? '</div>' : `<h2 class="shop"><span>Recruter et s'équiper</span>${free ? '' : '<small>Levée au complet</small>'}</h2>
    <div class="drec">${recrues}${tuile('kit', 'data-act="kit"', `<img src="${imgKit}" alt="">`, 'Kit de soin', '', C.PRICES.kit, papierKit, 'Acheter un kit de soin', kitNon)}</div>
    ${PIED(village ? `Au village, les soins coûtent ${C.PRICES.soinVillage} koku au lieu de ${SOIN[niveau(cc)]}.`  : ferme2 ? `${C.FERMES} : ni recrue ni soin dans ce camp.` : cc.ordre?.rations ? 'Rations réduites : PV −1 pour chaque homme à la prochaine bataille.' : ferme ? `Levée −1 : ${esc(ferme.name)} reste à la ferme pendant la prochaine bataille.` : '')}</div>`}`;
}

/** Caractère du clan ennemi : ses troupes et sa manière de se battre (choix d'Hervé, 22/12/2026). */
const habitudes = (n: MapNode, taisho: boolean) => { const k = CARACTERES[n.clan!]; return `Ce clan ${k.texte}.${k.style ? ' ' + STYLE_TEXTE[k.style] : ''} ${taisho ? phraseClan(n.clan) : ''}`.trim(); };
const VILLAGE = 'Un village paisible t\'accueille. Ses guérisseurs soignent tes blessés à moitié prix, et tu peux recruter au camp.';
const LIEU = { bataille: 'Bataille en', elite: 'Camp retranché en' };
/** « au pied du mont Fuji », à la suite du nom de la province. */
const repere = (p: string) => { const r = C.REPERES[p]; return r ? `<span class="repere">${r.charAt(0).toLowerCase()}${r.slice(1)}</span>` : ''; };
/** Fenêtre d'arrivée dans une province. Bataille : l'homme qui mène l'armée d'en face, puis le combat en quelques lignes
 *  (maquette A « Le seigneur » choisie par Hervé, 24/12/2026 ; sa vie seulement à la dernière bataille de l'année, celle du seigneur qu'on est venu battre : Hervé, 29/12/2026). Village : ce qui t'y attend. */
function drawArrival() {
  const cc = c!, n = nodeOf(cc.path[cc.path.length - 1]) as MapNode & { kind: Exclude<C.NodeKind, 'sanctuaire' | 'rencontre'> };
  const pied = (t: string) => `<div class="foot"><span class="ped"></span><button class="btn main" data-act="arrive">${t}</button></div>`;
  if (n.kind === 'village') {
    sheet(`<div class="arr"><img class="vig" src="${vig(n.kind)}" alt=""><div class="txt">
    <div class="kind"><span class="kj">${kjKind(n.kind)}</span>${motKind(n.kind)}</div>
    <h1>Arrivée en ${esc(n.province)} <span class="kj">${KANJI[n.province] || ''}</span></h1>
    <p>${VILLAGE}</p></div></div>${pied('Entrer au village')}`);
    return;
  }
  poserAdversaire(n.clan);
  const army = C.armeeEnnemie(cc, n), m = C.chef(army), T = S.TYPES[m.type], x = n.kind === 'elite' ? 2 : 1, clan = esc(n.clan), porte = C.lameEnFace(cc, n), lame = porte && cc.current!.lame!.arme;
  const troupes = S.TYPE_KEYS.map(t => ({ t, k: army.filter(e => e.type === t).length })).filter(e => e.k)
    .map(({ t, k }) => `<span class="foe">${rankIcon(t, 12)} ${k > 1 ? k + ' ' : ''}${S.TYPES[t].name}</span>`).join('');
  const ligne = (k: string, v: string) => `<div><b>${k}</b><span>${v}</span></div>`;
  sheet(`<div class="arr chef"><div class="apor">${portraitHtml({ owner: 1, type: m.type, portrait: m.portrait, name: m.name }, 430, false, true)}</div><div class="txt">
    <div class="lieu"><span class="kj">${kjKind(n.kind)}</span><span>${n.kind === 'chateau' ? `Dernière bataille, ${fin().au}` : `${LIEU[n.kind]} <b>${esc(n.province)}</b>`}</span><span class="kj pk">${KANJI[n.province] || ''}</span>${repere(n.province)}</div>
    <h1>${esc(m.name!)}</h1>
    <div class="titre">${embleme(1)}${rankIcon(m.type, 14)}<span>${m.type === 'roi' ? `Seigneur du clan ${clan}` : `${T.name} à la tête du clan ${clan}`}</span></div>
    ${n.kind === 'chateau' && m.type === 'roi' ? `<p class="recit">${esc(fr(personnage(1, m.type, m.portrait!).histoire))}</p>` : ''}
    <div class="facts">${ligne('Terrain', RELIEF[n.relief])}${ligne('Son armée', `${troupes}<span class="ren">Levée ${C.leveeEnnemie(cc, n)}</span>`)}${ligne('Au combat', esc(fr(habitudes(n, army.some(e => e.type === 'roi')))))}${lame ? ligne('À reprendre', `${esc(nomArme(lame))}${lame.surnom ? `, l'arme ${deNom(esc(cc.current!.lame!.nom))},` : ''} est aux mains ${deNom(esc(porte!.name))}, ${S.TYPES[porte!.type].name.toLowerCase()}.<br>Tue-le et gagne la bataille pour la reprendre.`) : ''}${ligne('Butin', `${C.GAINS.victoire * x} koku, et ${C.GAINS.ennemi * x} par ennemi vaincu${x > 1 ? ' : doublé, car ce sont ses meilleurs guerriers' : ''}${cc.genre ? `<br>Et la récolte : ${C.recolteDe(n.province)} koku après chaque victoire` : ''}`)}</div>
  </div></div>${pied('Au combat')}`);
}

const SANCT: Record<Sanctuaire, { t: string; p: string; yes: string }> = {
  offrande: { t: 'L\'offrande des moines', p: 'Les moines du sanctuaire nous ont logés une nuit. Au matin, il y avait huit balles de riz devant la porte. Le plus vieux m\'a dit que c\'était pour la route.', yes: 'Accepter le riz' }, // textes acceptés par Hervé, 30/12/2026
  ronin: { t: 'Un rōnin au sanctuaire', p: `Un samouraï sans maître, kiba-musha de niveau 2, propose de rejoindre ton clan pour ${C.RONIN_PRICE} koku.`, yes: `Engager le rōnin (${C.RONIN_PRICE} koku)` },
  rumeur: { t: 'Une rumeur au sanctuaire', p: 'Un pèlerin a vu les armées en marche. Il te dit qui t\'attend à la prochaine bataille, et la route au-delà.', yes: 'Écouter la rumeur' },
};
/** Chaque troupe demande une part de la levée (« bannières » avant le 23/12/2026), qui est le plafond du clan à la prochaine bataille : explication commune au camp et au sanctuaire (Hervé, 21/12/2026 : « de quel point s'agit-il ? »). */
const PTS_TXT = (cap: number) => `Ta levée, ${cap} à la prochaine bataille, dit combien de troupes te suivent : taishō ${S.TYPES.roi.cost}, kiba-musha et hatamoto ${S.TYPES.cavalier.cost}, ashigaru et monomi ${S.TYPES.soldat.cost}.`;
/** « Kai, été 1538 », en haut des pages de Kamon. */
const quand = (n: MapNode) => `${n.province}, ${saisonDu(jourEtape(c!.path.length - 1, C.stepsOf(c!))).nom.toLowerCase()} ${anReel(c!)}`;
function drawSanctuary() {
  const cc = c!, r = cc.rest!, n = nodeOf(r.node), e = SANCT[r.event as Sanctuaire] || SANCT.offrande;
  if (r.event === 'offrande') { // une page de Kamon comme les autres : ses mots, deux réponses, aucun sceau
    const rep = (act: string, t: string, x: string) => `<button class="hrep" data-act="${act}"><b>${t}</b><span>${x}</span></button>`;
    const [oui, non] = [rep('sanctYes', e.yes, `${C.OFFERING} koku gagnés.`), rep('sanctNo', 'Leur laisser leur riz', `${renomTexte(OFFRANDE)}.`)];
    sheet(`<div class="carnet recit r-offrande"><div class="hhaut"><h1>${e.t}</h1><span>${esc(quand(n))}</span></div>
      <div class="rcorps"><figure><img class="rvig" src="${imgSanctuaire}" alt=""></figure><div class="rtxt"><p>${esc(fr(e.p))}</p><p>Le taishō a vu leur réserve en passant. Il leur en reste pour un mois.</p><div class="hreps" role="group" aria-label="Ta réponse">${oui}${non}</div></div></div>
      <div class="foot"><span class="ped"></span></div></div>`); return;
  }
  const pts = C.clanPoints(cc), cap = C.nextCap(cc), free = cap - pts, need = S.TYPES.cavalier.cost;
  let block = '', can = true;
  if (r.event === 'ronin') {
    const room = free >= need, rich = cc.koku >= C.RONIN_PRICE; can = room && rich;
    const clan = cc.clan.map(m => `<span class="sp">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 34, false, true)}<b>${chevIcon(12)} ${S.TYPES[m.type].cost}</b></span>`).join('');
    block = `<div class="ptsbox"><div class="gauge">${clan}<span class="sp ronin${room ? '' : ' no'}"><span class="q">?</span><b>${chevIcon(12)} ${need}</b></span></div>
      <p><b>Levée : ${pts} sur ${cap}</b>, ${free > 0 ? `il t'en reste ${free}` : 'il ne t\'en reste pas'}. Le rōnin en demande ${need}.</p><p class="ptsinfo">${PTS_TXT(cap)}</p>
      ${!room ? `<p class="no">Ta levée ne suffit pas : renvoie un pion au camp pour lui faire de la place, ou poursuis ta route.</p>` : !rich ? `<p class="no">Il te manque ${C.RONIN_PRICE - cc.koku} koku.</p>` : ''}</div>`;
  }
  const btns = `<button class="btn" data-act="sanctNo">Poursuivre sans s'arrêter</button>${r.event === 'ronin' && free < need ? '<button class="btn" data-act="camp">Faire de la place au camp</button>' : ''}<button class="btn main" data-act="sanctYes" ${can ? '' : 'disabled'}>${e.yes}</button>`;
  sheet(`<div class="head"><h1>Le sanctuaire ${de(n.province)} <span class="kj">社</span></h1><div class="tresor"><b>${cc.koku}</b> koku ${kokuIcon(24)}</div></div>
    <div class="halte"><img class="vig" src="${imgSanctuaire}" alt=""><div><h2>${e.t}</h2><p>${e.p}</p>${block}</div></div>
    <div class="foot"><span class="ped"></span><span class="fb">${btns}</span></div>`);
}

function drawEnd() {
  const cc = c!, won = cc.status === 'gagnee';
  const memo = cc.memorial.map(m => `<div class="mf">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 52, false, true)}<div class="n">${esc(m.name)}<small>${S.TYPES[m.type].name} · tombé en ${esc(m.province)}</small></div></div>`).join('');
  const wins = Object.values(cc.results).filter(r => r === 'victoire').length, defs = Object.values(cc.results).filter(r => r === 'defaite').length;
  sheet(`<div class="res"><img class="sealbig" src="${won ? imgVictoire : imgDefaite}" alt=""><div><h1>${cc.genre ? (won ? 'Les trois provinces sont à toi' : 'La conquête s\'achève') : won ? 'Quatre années gagnées' : 'Le shogun reprend tes terres'}</h1><p>${cc.genre && won ? 'Mikawa, Suruga, Shinano et Ise portent les couleurs de ton clan.' : won ? `${capF(fin().le)} est ${fin().feminin ? 'prise' : 'pris'}. Le clan garde ses terres.` : esc(cc.lostWhy || '')}</p></div></div>
    <div class="loot">${cc.genre ? `<span class="c">Batailles livrées <b>${cc.path.length}</b></span>` : `<span class="c">Années gagnées <b>${(cc.annees || []).filter(a => a.gagnee).length} sur ${C.ANNEES}</b></span><span class="c">Dernière année <b>${plural(wins, 'victoire')}, ${plural(defs, 'défaite')}</b></span>`}<span class="c">Koku <b>${cc.koku}</b></span>${cc.genre ? `<span class="c">Provinces prises <b>${C.prises(cc).length} sur ${cc.nodes.length}</b></span>` : `<span class="c">Mode <b>${cc.mode === 'honneur' ? 'Honneur' : 'Normal'}</b></span>`}</div>
    ${cc.genre ? `<h2>Chronique</h2><ol class="chronfin">${cc.log.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : `<h2>Tes années</h2><ol class="chronfin ans">${(cc.annees || []).map((a, i) => `<li><b>${AN_1 + i}</b> ${a.gagnee ? `gagnée contre le clan ${esc(a.rival)}` : 'perdue'}</li>`).join('')}</ol>${lienChronique(cc)}`}
    ${memo ? `<h2>Morts au combat <small>戦死者</small></h2><div class="memfin${cc.memorial.length > 16 ? ' serre' : ''}">${memo}</div>` : ''}
    <div class="foot"><span class="ped"></span><button class="btn main" data-act="end">Retour à l'accueil</button></div>`);
}

// ---------- actions ----------
function act(fn: () => void, son?: Bruit) { try { fn(); if (son) jouer(son); } catch (e) { msg = (e as Error).message; jouer('B4'); } save(); show(); }
/** Son de l'arrivée dans une province, après le bruit de la marche. */
const SON_ARRIVEE: Record<C.NodeKind, Bruit> = { bataille: 'C6', elite: 'C7', village: 'C8', sanctuaire: 'C9', rencontre: 'C8', chateau: 'C10' };
/** Tourne la page de l'histoire ; la phrase qui suit une réponse se lit sur l'écran suivant. */
function tournerPage() { jouer('C1'); act(() => { const dit = suite(c!, scene!); R.tourner(c!, scene!); if (dit) mots.push(dit); passer(apresRecit); }); }
function onClick(e: Event) {
  root().querySelector('.cmot')?.remove();
  if (marche) { marche(); return; }
  const r = root().querySelector('.ouvre'); if (chroOuvre) { chroOuvre = false; if (r?.getAnimations({ subtree: true }).some(a => a.playState === 'running')) { r.classList.remove('ouvre'); return; } } // un clic montre le rouleau entier
  const b = (e.target as Element).closest<HTMLButtonElement>('button,[data-node]'); if (!b && (screen === 'carnet' || screen === 'chronique') && dehors(e, '.sheet,.chfeuille,.chb,button')) { FERMER.map(x => root().querySelector<HTMLElement>(x)).find(Boolean)?.click(); return; }
  if (!b) { const h = visé(e as MouseEvent); if (h) { jouer('C1'); ouvrirCarnet('hommes'); hommeSel = h.cid; show(); } return; }
  if (b.disabled || !c) return;
  const d = b.dataset, cc = c, cid = d.cid ? +d.cid : 0;
  if ((e as MouseEvent).detail > 1 && /^(recitRep|recitOtage|sanctYes|sanctNo|rencontre|adieu)$/.test(d.act || '')) return; // le second coup d'un double-clic ne répond pas à la question qui vient de s'ouvrir
  if (d.node && depart() && !cc.genre) { d.act = 'go'; selId = +d.node; }
  else if (d.node) { selId = +d.node; jouer('C3'); show(); return; }
  switch (d.act) {
    case 'usage': ouvrirNote(b); return;
    case 'home': save(); host.lieu(null); root().hidden = true; host.home(); return;
    // le carnet
    case 'camp': case 'carnet': case 'onglet': jouer('C1'); ouvrirCarnet((d.o as Onglet) || 'hommes');
      // « 2 hommes à soigner », « 1 homme à promouvoir » : la page s'ouvre sur le premier d'entre eux
      if (d.t) voirCid = cc.clan.find(m => (d.t === 'soigner' ? aSoigner(m) : d.t === 'promouvoir' && promouvable(m)))?.cid ?? voirCid;
      show(); return;
    case 'carnetFermer': jouer('C1'); screen = carnetDe; show(); return;
    case 'sous': jouer('B1'); chro.sous = d.s as Vue['sous']; chro.acte = false; show(); return;
    case 'acte': case 'acteFermer': jouer('B1'); chro.acte = d.act === 'acte'; show(); return;
    case 'relire': case 'relireFin': jouer('C1'); chro.relire = d.i ? +d.i : null; show(); return;
    // l'histoire (recit.ts)
    case 'recitSuite': tournerPage(); return;
    case 'recitRep': if (estChoix(scene!)) repondreOrdre(cc, scene, d.r as 'oui' | 'non'); else if (R.estDemande(scene!)) R.repondreDemande(cc, d.r as 'oui' | 'non'); else if (estAffaire(scene!)) repondreAffaire(cc, d.r as 'oui' | 'non'); else if (scene === 'comptes') R.repondreComptes(cc, d.r as 'nous' | 'deux'); else R.repondreHeritier(cc, d.r as 'oui' | 'non'); tournerPage(); return;
    case 'recitOtage': R.repondreHeritier(cc, 'oui', cid); tournerPage(); return;
    case 'map': jouer('C1'); armOpen = kitFrom = null; passer('carte', 'route'); save(); show(); return;
    case 'go': {
      if (selId === null) return;
      const bande = embuscadesVoulues() ? E.guetteurs(cc, selId) : null; // des hommes sans clan barrent la route (27/12/2026)
      if (bande) embuscade(selId, bande); else entrer(selId);
      return;
    }
    case 'arrive': {
      const g = arrival; arrival = null;
      if (g) { jouer('B2'); launch(g); return; }
      jouer('C11'); passer('camp', 'camp'); save(); show(); return;
    }
    case 'repartir': repartir(); return;
    case 'couvre': jouer('B1'); defaite!.choix = defaite!.choix === cid ? null : cid; show(); return;
    case 'rentrer': bilan(defaite!.g, defaite!.reports, true, defaite!.choix ?? undefined); jouer('C1'); pleurer(); return;
    case 'retry': { const g = C.retry(cc); pending = null; defaite = null; launch(g); return; }
    case 'accept': C.accept(cc, pending!); jouer(cc.status === 'gagnee' ? 'C21' : cc.status === 'perdue' ? 'C20' : 'C12'); pending = null; if (!cc.genre && (cc.hiver || cc.status !== 'en_cours')) { save(); finAnnee(); jouer('C1', { dans: 500 }); return; } if (cc.status === 'en_cours') passer('camp', 'camp'); else screen = 'fin'; save(); show(); return;
    // la chronique de l'année (Hervé, 26/12/2026)
    case 'chronique': jouer('C1'); lireChronique(screen); return;
    case 'chroAn': jouer('B1'); if (screen === 'carnet') { chro.k = +d.k!; chro.acte = false; } else chroK = +d.k!; show(); return;
    case 'chroFermer': jouer('C1'); if (!chroDe) { if (cc.hiver) ouvrirHiver(); else { screen = 'fin'; show(); } return; } screen = chroDe; show(); return;
    // l'hiver à Mikawa (Hervé, 26/12/2026)
    case 'hommes': jouer('C1'); ouvrirCarnet('hommes'); hommeSel = d.cid ? cid : null; show(); return;
    case 'homme': jouer('B1'); hommeSel = cid; show(); return;
    case 'armes': jouer('C1'); ouvrirCarnet('armes'); armeSel = d.arme ? +d.arme : null; show(); return;
    case 'arme': jouer('B1'); armeSel = +d.arme!; show(); return;
    case 'toutes': jouer('C1'); toutes = true; show(); return;
    case 'armesRetour': jouer('C1'); if (d.arme) armeSel = +d.arme; toutes = false; show(); return;
    case 'confier': act(() => A.confier(cc, +d.arme!, d.cid ? cid : null), 'C15'); return;
    case 'adieu': try { A.repondre(cc, d.r as 'oui' | 'non', d.r === 'oui' ? cid || null : null); } catch (err) { msg = (err as Error).message; } save(); ouvrirHiver(); return; // une question, un seul clic
    case 'choisir': act(() => A.choisir(cc, cid), 'B1'); return;
    case 'appeler': act(() => A.appeler(cc, d.type as S.UnitType), 'C16'); return;
    case 'rendre': act(() => A.renvoyer(cc, cid), 'C18'); return;
    case 'armeNeuf': act(() => A.armer(cc, cid, d.wpn as WeaponKey), 'C15'); return;
    case 'nommerHiver': act(() => A.nommerHiver(cc, cid), 'C17'); return;
    case 'printemps': act(() => { A.partir(cc); selId = null; passer('carte', 'route'); }, 'C1'); return;
    case 'heal': act(() => C.heal(cc, cid, d.w as S.WoundKey), 'C14'); return;
    case 'voir': jouer('B1'); voirCid = cid; armOpen = kitFrom = null; show(); return;
    case 'kitFrom': jouer('B1'); armOpen = null; kitFrom = d.cid ? cid : null; show(); return;
    case 'giveKit': act(() => { C.giveKit(cc, kitFrom!, cid); kitFrom = null; }, 'C13'); return;
    case 'arms': jouer('B1'); armOpen = armOpen === cid ? null : cid; show(); return;
    case 'rearm': act(() => { C.rearm(cc, cid, d.wpn as WeaponKey); armOpen = null; if (!cc.clan.find(m => m.cid === cid)!.neuf) faits = { sabre: /^(wakizashi|katana|nodachi)$/.test(d.wpn!) }; }, 'C15'); return;
    case 'nommer': act(() => { C.nommer(cc, cid); passer('camp', 'camp'); if (!scene) screen = 'carnet'; }, 'C17'); return;
    case 'promote': act(() => C.promote(cc, cid), 'C17'); return;
    case 'dismiss': { const m = cc.clan.find(x => x.cid === cid); if (m && sur(b, `Renvoyer ${m.name} ?`)) act(() => C.dismiss(cc, cid), 'C18'); return; }
    case 'repos': if (sur(b, 'Le laisser rentrer ?')) act(() => C.rentrer(cc, cid), 'C18'); return;
    case 'recruit': act(() => { const m = C.recruit(cc, d.type as C.Recrue, 'katana'); muette = d.type!; voirCid = m.cid; cc.log.push(m.name + ' rejoint ton clan.'); faits = { jeune: estJeune(m) }; }, 'C16'); return;
    case 'visage': jouer('B1'); galerie(cid); return;
    case 'kit': act(() => { C.buyKit(cc); muette = 'kit'; }, 'C13'); return;
    case 'sanctYes': act(() => { const dit = C.sanctuary(cc, true); cc.log.push(dit); mots.push(dit); passer('carte', 'route'); }, cc.rest?.event === 'offrande' ? 'C12' : cc.rest?.event === 'ronin' ? 'C16' : undefined); return;
    // passer son chemin ramène droit à la carte : rien à annoncer (Hervé, 24/12/2026)
    case 'sanctNo': { const dit = C.sanctuary(cc, false); if (dit) { cc.log.push(dit); mots.push(dit); } } jouer('C1'); passer('carte', 'route'); save(); show(); return;
    case 'rencontre': { const r = d.r as Reponse; act(() => { mots.push(repondreRencontre(cc, r, cid || undefined)); passer('carte', 'route'); }, r === 'pere' || r === 'laisser' ? 'C12' : r === 'cheval' || r === 'soigner' ? 'C16' : r === 'onguent' ? 'C13' : 'C1'); return; }
    case 'recommencer': // second clic : la conquête en cours est effacée
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Effacer cette conquête et recommencer ?'; return; }
      effacer(); root().hidden = true; host.recommencer(); return;
    case 'end': effacer(); root().hidden = true; host.home(); return;
  }
}
/** « La galerie » pour une recrue qui n'a pas encore combattu (Hervé, 23/12/2026) ; les morts du clan ne reviennent pas. */
function galerie(cid: number) {
  const cc = c!, siens = A.hommes(cc), m = siens.find(x => x.cid === cid)!, pris = new Map<string, string>();
  cc.memorial.forEach(d => { if (portraitValide(0, d.type, d.portrait)) pris.set(cleVisage(0, d.type, d.portrait), `${d.name}, tombé au combat (${d.province})`); });
  (cc.retires || []).forEach(d => { if (portraitValide(0, d.type, d.portrait)) pris.set(cleVisage(0, d.type, d.portrait), `${d.name} a quitté l'armée`); });
  visages(siens.filter(x => x !== m)).forEach(k => pris.set(k, 'Déjà dans ton clan'));
  ouvrirGalerie({ owner: 0, type: m.type, lire: () => m, pris, visage: n => { (cc.hiver ? A.visageNouveau : C.choisirVisage)(cc, cid, n); save(); }, nom: n => { const r = (cc.hiver ? A.nommerNouveau : C.renommerRecrue)(cc, cid, n); save(); return r; }, fermer: () => show() }, `.bvisage[data-cid="${cid}"]`);
}
/** Renvoyer un pion demande un second clic (bouton qui change de texte), sans fenêtre du navigateur. */
/** Second clic demandé avant un geste sans retour. */
function sur(b: HTMLButtonElement, mot: string) {
  if (b.dataset.sure) return true;
  b.dataset.sure = '1'; b.textContent = mot; b.classList.add('sure');
  return false;
}

/** Pour les tests de bout en bout : état de la campagne et écran affiché. */
export const campDebug = { page(s: R.Scene) { scene = s; screen = 'recit'; show(); }, provinces: C.PROVINCES.map(p => p.name), get c() { return c; }, get screen() { return screen; }, get hidden() { return root().hidden; }, chef() { return C.chef(C.armeeEnnemie(c!, nodeOf(c!.current!.node))).name; }, porteLame: () => C.lameEnFace(c!, nodeOf(c!.current!.node))?.name, guetteurs: (id: number) => E.guetteurs(c!, id), goto(s: Screen | 'armes' | 'toutes' | 'hommes' | 'acte') { if (s === 'armes' || s === 'toutes' || s === 'hommes' || s === 'acte' || s === 'carnet') { const de = screen; ouvrirCarnet(s === 'toutes' ? 'armes' : s === 'acte' ? 'chronique' : s === 'carnet' ? 'hommes' : s, de === 'carnet' ? undefined : de); toutes = s === 'toutes'; chro.acte = s === 'acte'; show(); return; } if (s === 'arrivee' && c?.current) arrival = C.battle(c); if (s === 'recit') scene ||= R.sceneDue(c!, lieuRecit); screen = s; show(); } };
