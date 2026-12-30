/* Kenbu – arène en relief (Three.js), vue haute choisie par Hervé (maquette A, 14/12/2026) : cases hexagonales,
   rochers ou bambous pour les obstacles, mêmes pions en bois que le plateau. Au-dessus de chaque pion, toujours face à l'écran :
   pastille d'arme, barre de PV en crans, dégâts prévus (−N). Affichage seulement : les règles restent dans src/engine/arena.ts.
   Rendu seulement quand quelque chose change. */
import { pousse, saisonOn, solDeSaison } from './saisons';
import { aspectAdverse, estPale, CLAIR as CLAIR_CLAN } from './blason';
import { embleme } from './bandeau';
import { MONT } from './decorfin';
import * as THREE from 'three';
import { rendu } from './leger';
import { noterImage, poserQualite, surQualite } from './qualite';
import type { Player, TerrainKey, UnitType, WeaponKey } from '../engine/board';
import { token, type BonusPicto } from './pictos';
import { weaponPicto } from './weaponArt';
import { currentTheme } from './theme';
import { bindZoomPan, orbitDir, clampOrbit } from './zoomPan';
import type { Etiquette } from './etiquettes';
import { camGoal, camOn, camAt, camMs, COMBAT_ZOOM, OVERVIEW, type CamView } from './arenaCam';
import { pcLook, isBig, safeNdc, areneStyle, fondStyle, herbesOn } from './decor3d';
import { natureArena, obstacleForet, solVersion, solRepeat, SOL_PEINT, SOL_MOYENNE, type SolCouche } from './nature3d';
import { Backdrop } from './fond3d';
import { ombreArene, reglerOmbre } from './ombres3d';
import { reglerBrume } from './brume3d';
import { eauStyle, EAU_TEMPS } from './eau3d';
/** Sols photographiés (Poly Haven, CC0 ; voir src/assets/sols/LISEZMOI.md) : couleur « nom.webp », relief « nom-relief.webp ». */
const SOL_URLS = import.meta.glob('../assets/sols/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const solUrl = (nom: string) => SOL_URLS['../assets/sols/' + nom + '.webp'];
import { charger, poser, peinture, ROCHES, rocheTaille } from './objets3d';
import { pose, animPart, souffle, FX_MS, IDLE_FPS, type Fx, type FxKind } from './vie3d';
import type { Robe } from './robes';
import { loadAnimFigs, pickAnim, buildAnimFigure, animOn, MOUNTED_H, TIR, type AnimFig, type AnimLib, type AnimCtl, type AnimRole } from './anim3d';
/** Geste de la figurine animée pour chaque mouvement de vie. */
const FX_ROLE: Record<FxKind, AnimRole> = { frappe: 'attack', tir: 'shoot', touche: 'hit', mort: 'death' };
const ctlOf = (o: THREE.Object3D) => o.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined;
import { coup, marcher, jouer } from './son';
import { fleche, trainee, volMs, FLECHE, EN_VOL } from './arc3d';
import { maintenant } from './horloge';
import { choisirScene, CoupDecisif, decisif, type Scene } from './coupDecisif';
import { Developpe } from './estampeVivante';
import { TURN_MS, TURN_STEPS, angleDiff, gridPath, walkAt, walkMs, turnToward, ELAN_MS, PIVOT, PIVOT_MS, STEP_MS, type Walk } from './marche';
/** Temps pour un demi-tour de l'attaquant vers sa cible (ms) : il se tourne d'abord, puis frappe (TURN_MS, marche.ts). */
export { TURN_MS, angleDiff };
/** Moment du geste de l'attaquant où le coup porte (part de sa durée) : le défenseur réagit alors. */
export const HIT_AT: Record<'frappe' | 'tir', number> = { frappe: 0.6, tir: 0.7 };
/** Riposte d'un guerrier en garde : temps d'arrêt après le coup encaissé, avant de le rendre (ms). */
const RIPOSTE_MS = 320;
/** Durée d'un geste (ms) : celle de l'animation Meshy si la figurine en a une, sinon celle du petit mouvement fait en code. */
const fxDur = (o: THREE.Object3D, k: FxKind) => (ctlOf(o)?.secondes(FX_ROLE[k]) ?? FX_MS[k] / 1000) * 1000;
import { loadFigurines, pickFig, buildFigure, figurinesOn, socleStyle, pionEnAttente, FIG_H, type FigLib } from './figurines3d';
import type { Pose } from './objets3d';
import { Ambiance, type AmbianceLieu } from './ambiance3d';
import { surHeure, heureOn } from './heures';
import * as E from './estampe3d';
import { Chauffe } from './chauffe';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAWN_H, RANK_LINES, rankLineY, PAWN_W, arWorld, arCell, arSize, arCoins, AR_CASE, AR_COIN, ARENA_TOP, ARENA_PAWN } from './hexmath';
import type { ArGrid } from './hexmath';
import { dist, neighbors, W, H } from '../engine/arena';
import { drape, Bag } from './nature3d';
import { CAM_TILT, hash, paint, merge, canvasTex, woodTex, groundTex, pawnProfile, TERRAIN_COL, RANK_COL, TEAM, FACE_CAM } from './board3d';

/** Angle d'une figurine (face à +z) posée en `a` qui regarde `b`. */
const yawVers = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.x - a.x, b.z - a.z);
/** Une figurine tournée vers le bas de l'écran tend son arme au-dessus de sa barre de PV : la barre passe devant ce qui la surplombe de moins
    que cette distance (son propre pion), mais reste cachée par un pion posé sur la case de devant. */
const HP_DEVANT = 0.6;
/** Cases posées (Hervé, 26/12/2026) : crème pour le guerrier qui joue, bengara pour un allié survolé, encre bleue pour un adversaire ; voile, trait d'encre, trait clair. */
const ZONES = {
  moi: { fond: 0xfff2cc, voile: 0.34, encre: 0x2a2118, clair: 0xfff6dc },
  allie: { fond: 0xa8452c, voile: 0.26, encre: 0x6e2412, clair: 0xfff6dc },
  ennemi: { fond: 0x1d2f45, voile: 0.42, encre: 0x14233a, clair: 0xb7cbe2 } };
/** Force de la zone du guerrier qui joue pendant qu'on regarde celle d'un autre. */
const PALE = 0.42;
/** Un cheval vu de dos avance sa croupe bien plus loin au-dessus de la barre (mesuré : 0,85 à 1,07 selon la case ; GitHub, 25/12/2026). */
const HP_DEVANT_CHEVAL = 1.1;
const devantDe = (f: { type: UnitType }) => (f.type === 'cavalier' ? HP_DEVANT_CHEVAL : HP_DEVANT);
export interface ArenaFig {
  id: number; owner: Player; type: UnitType; /** cavalier : la robe de son cheval */ robe?: Robe; weapon: WeaponKey; x: number; y: number; hp: number; max: number;
  active: boolean; focus: boolean; /** ashigaru protégé par son voisin : picto au-dessus de lui, en permanence */ cote?: boolean; /** en garde : picto au-dessus de lui, jusqu'à son prochain tour ou au premier coup */ garde?: boolean; /** à côté d'un hatamoto (rempart) : écusson au-dessus de lui, en permanence */ rempart?: boolean; /** joue sur l'ordre de son taishō : éventail au-dessus de lui pendant ce tour */ ordre?: boolean; /** cases d'où part sa charge */ course?: { x: number; y: number }[]; /** ennemi à portée du pion qui joue : la caméra le garde à l'écran */ cible?: boolean; /** visé par la souris : ce que le coup lui enlèverait (posé par `viser`) */ target?: { dmg: number; kill: boolean };
  /** Niveau d'expérience : une étoile par niveau gagné. */
  level?: number;
  /** homme sans clan d'une embuscade : ni rang ni sigle, et sa propre figurine */ bande?: boolean;
}
/** Figurine d'un homme sans clan (Hervé, 27/12/2026) : celle de l'éclaireur reteinte, en attendant les siennes (Meshy, après le 16/01/2027). */
const corpsDe = (f: { type: UnitType; bande?: boolean }): UnitType => (f.bande ? 'monomi' : f.type);
/** Un pion dans l'arène : sa figurine, sa case, et les gestes en cours. */
type FigEntry = { obj: THREE.Group; sig: string; to: THREE.Vector3; tween?: { from: THREE.Vector3; t0: number }; cell: { x: number; y: number }; walk?: Walk; hp: number; owner: Player; fx?: Fx; fxOn?: Fx; wasWalking?: boolean; restYaw?: number; aim?: { yaw: number; until: number; faced?: boolean; frames?: number }; f?: ArenaFig; hpAt?: { t0: number; old: number }; /** regard gardé (attaque donnée ou reçue, ennemi voisin en fin de marche) */ face?: number; faceNext?: { yaw: number; t0: number } };
export interface ArenaView3D { key: string; w: number; h: number; terrain: TerrainKey; obs: string[]; figs: ArenaFig[]; reach: { x: number; y: number }[]; /** frappé en quittant ses ennemis, et par qui */ passage?: { id: number; par: number[] }; /** un guerrier en garde (`par`) a rendu le coup à `sur` */ riposte?: { par: number; sur: number }; /** le coup décisif peut être mis en scène (réglage du joueur, combat joué à la main) */ scenes?: boolean; /** repliés : ils sortent à pied par le bord de leur camp */ replies?: { id: number; x: number; y: number; bord: number }[] }
/** Ennemi visé (Hervé, 25/12/2026) : ce que chaque ennemi touché perdrait, la case d'où part le coup et le chemin pour y aller (vide si le pion frappe sur place) ; `elan` : les deux cases d'où part la charge. */
export interface Visee3D { id: number; touches: { id: number; dmg: number; kill: boolean; why?: string[] }[]; de: { x: number; y: number } | null; elan: { x: number; y: number }[]; why: string[] }
/** `id`, `cell` : pion et case exactement sous le doigt ; `near` : pion dont la silhouette est sous la souris quand `id` est vide. */
export interface ArenaPick { id: number | null; cell: { x: number; y: number } | null; near?: number | null; /** où, et au doigt ou à la souris */ at?: { x: number; y: number; doigt: boolean } }

// couleurs des dalles : celles de l'arène 2D (le marais de l'arène est une eau grise, sans creux)
const TILE_COL: Record<TerrainKey, number> = { ...TERRAIN_COL, riziere: 0x6d7b7b };
/** Lames d'armure sur un canevas de 440×62 : pointe en bas, cernées d'encre ; PV perdus = lame sombre, PV que le coup enlèverait = rouge. */
function drawLames(c: CanvasRenderingContext2D, owner: number, hp: number, max: number, loss: number) {
  const w = 432 / max, g = max > 12 ? 1 : 2; c.lineJoin = 'round'; c.strokeStyle = '#171513'; c.lineWidth = 5;
  if (estPale(owner)) { c.fillStyle = '#171513'; c.beginPath(); c.moveTo(0, 0); c.lineTo(440, 0); c.lineTo(440, 48); c.lineTo(424, 62); c.lineTo(16, 62); c.lineTo(0, 48); c.fill(); } // lames blanches : sur fond d'encre, pour la neige
  for (let i = 0; i < max; i++) {
    const x0 = 4 + i * w + g, x1 = 4 + (i + 1) * w - g;
    c.beginPath(); c.moveTo(x0, 5); c.lineTo(x1, 5); c.lineTo(x1, 41); c.lineTo((x0 + x1) / 2, 56); c.lineTo(x0, 41); c.closePath();
    c.stroke(); c.fillStyle = i < hp - loss ? CLAIR_CLAN[owner] : i < hp ? '#d2392b' : '#3a342d'; c.fill();
  }
}

/** Trait de la charge, de gauche à droite : très fin, cerné d'un peu d'encre, petite pointe à l'arrivée. */
function traitDeCharge(c: CanvasRenderingContext2D) {
  const W = 1024, H = 64, m = H / 2, P = 930, bord = (x: number) => (x < P ? 2 + 7 * (x / P) ** 0.7 : x < P + 6 ? 20 : 20 * (1 - (x - P - 6) / (W - P - 6)));
  const trace = (plus: number) => { c.beginPath(); for (let x = 0; x <= W; x += 6) c.lineTo(x, m - bord(x) - plus); for (let x = W; x >= 0; x -= 6) c.lineTo(x, m + bord(x) + plus); c.closePath(); };
  c.fillStyle = '#171513b0'; trace(4); c.fill(); c.fillStyle = '#d9674a'; trace(0); c.fill();
  // il naît de rien : le départ s'efface
  const g = c.createLinearGradient(0, 0, 420, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g; c.fillRect(0, 0, 420, H); c.globalCompositeOperation = 'source-over';
}

/** Ouverture d'une embuscade : temps passé derrière les bandits, puis à revenir de notre côté ; angle et zoom du début. */
const GUET_MS = 3200, RETOUR_MS = 1500, GUET_VUE = { yaw: 1.4, tilt: -0.58, zoom: 1.03, x: 2.1, z: 0 };
/** Taille des figurines dans l'arène par rapport au plateau (une case de l'arène est plus petite). */
const ARENA_FIG = 0.8;
/** Trait de la case du pion qui joue, au plus clair de sa respiration. */
const CLAIR = new THREE.Color(0xfff0b0);

/** Dégâts annoncés : « −5 », « −5† » si le coup tue. */
const texteDegats = (t: { dmg: number; kill: boolean }) => '−' + t.dmg + (t.kill ? '†' : '');
export class Arena3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  private sun = new THREE.DirectionalLight(0xffe9d2, 3.2);
  private decor = new THREE.Group();
  private figGroup = new THREE.Group();
  private markGroup = new THREE.Group();
  private zoneGroup = new THREE.Group();
  private ordreGroup = new THREE.Group();
  private repliGroup = new THREE.Group();
  private viseeGroup = new THREE.Group();
  private proxy: THREE.Mesh;
  private figs = new Map<number, FigEntry>();
  /** Pions tombés au dernier coup : ils finissent leur chute avant de disparaître. */
  private dying: { obj: THREE.Group; fx: Fx; /** abattu par une riposte : le geste qu'il finit avant de tomber */ avant?: Fx; attend?: boolean; on?: boolean; id?: number; hp?: number; aim?: number; aimT0?: number }[] = [];
  /** Pion qui jouait à la vue précédente : c'est lui qui vient de frapper si un ennemi perd des PV. */
  private prevActive: { id: number; weapon: WeaponKey } | null = null;
  private idleAt = 0;
  /** Flèche tirée (Hervé, 24/12/2026) : elle part de la corde à `t0` et touche à `t1`, au moment exact où le coup porte. */
  private vol: { t0: number; t1: number; de: number; vers: THREE.Vector3; type: UnitType; depart?: THREE.Vector3; obj?: THREE.Group } | null = null;
  /** Pour les tests : flèches parties (tireur, départ et impact en ms de jeu, images où on l'a vue voler). */
  volSeen: { de: number; t0: number; t1: number; images: number }[] = [];
  /** Pour les tests : mouvements de vie lancés (élan, tir, coup reçu, chute), dans l'ordre. */
  fxSeen: string[] = [];
  /** Retard du coup reçu ou de la chute sur l'élan de l'attaquant (ms), pour les tests. */
  fxGap: number[] = [];
  /** Pour les tests : moment où porte le coup qui a donné chaque entrée de fxGap. */
  fxGapNeed: number[] = [];
  /** Durée du geste de l'attaquant (ms) à chaque coup, pour les tests : le retard du défenseur doit la couvrir. */
  fxNeed: { delay: number; dur: number; turn: number }[] = [];
  /** Visées de l'attaquant (pion, angle voulu, cible), pour les tests. */
  aimSeen: { id: number; yaw: number; target: number }[] = [];
  /** Pions qui se sont bien retrouvés face à leur cible pendant leur coup. */
  aimFaced: number[] = [];
  /** Pions repoussés et retard de leur recul (ms), pour les tests. */
  pushSeen: { id: number; delay: number }[] = [];
  /** Pour les tests : marches vues (pion, nombre de cases, durée) et pions vus tournés dans le sens de la marche. */
  walkSeen: { id: number; cells: number; ms: number }[] = []; walkFaced: number[] = [];
  private lastFrame = 0;
  /** Angle (radians) dont une figurine (face à +z) est tournée, pour les tests. */
  yawOf(id: number) { return this.figs.get(id)?.obj.getObjectByName('figurine')?.rotation.y ?? null; }
  /** Heure de jeu (horloge.ts) où le dernier coup reçu ou la dernière chute finit. */
  private fxUntil = 0;
  /** Temps qu'il reste (ms) avant la fin des gestes en cours : l'adversaire attend avant d'enchaîner. */
  fxLeft() { return Math.max(0, this.fxUntil - maintenant()); }
  /** Pour les tests : centre d'une case dans le monde. */
  cellWorld(x: number, y: number) { return arWorld(x, y, this.g); }
  /** Heure de jeu où finissent les gestes et les marches en cours. */
  private finGestes(now: number) { return Math.max(this.fxUntil, now + this.walkLeft()); }
  /** Temps qu'il reste aux marches en cours (ms). */
  walkLeft() { let t = 0; const now = maintenant(); this.figs.forEach(e => { if (e.walk) t = Math.max(t, e.walk.t0 + walkMs(e.walk) - now); }); return Math.max(0, t); }
  /** Pion dont la case respire : celui qui vient d'attaquer garde la lumière jusqu'au bout de ses gestes, le suivant ne s'allume qu'après (Hervé, 23/12/2026). */
  private montre: number | null = null; private tenu = false;
  /** Pion qui garde encore la main à l'écran, ou null : le bandeau le montre aussi. */
  tenuId(key: string) { return this.tenu && key === this.key && !this.opts.fast() ? this.montre : null; }
  private key = '';
  private g: ArGrid = { w: W, h: H };
  private raf = 0;
  private dirty = false;
  private visible = true;
  private ray = new THREE.Raycaster();
  private cache = new Map<string, unknown>();
  private last: ArenaView3D | null = null;
  private extra: THREE.Group | null = null;
  private backdrop: Backdrop | null = null;
  /** Sols photographiés de l'arène (Poly Haven, CC0), chargés une fois chacun ; image suivante dès qu'ils arrivent. */
  private sol(nom: string, repeat = 13): SolCouche {
    return this.got('sol' + solDeSaison(nom), () => {
      const rep = (tx: THREE.Texture, color: boolean) => { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(repeat, repeat); tx.anisotropy = 8; if (color) tx.colorSpace = THREE.SRGBColorSpace; return tx; };
      // en attendant l'image, une texture d'une seule couleur (la moyenne du sol, relief plat) : sinon le sol restait noir
      // une ou deux secondes au chargement de l'arène (Hervé, 21/12/2026)
      const tex = (url: string, fill: string) => {
        const tx = canvasTex(1, 1, c => { c.fillStyle = fill; c.fillRect(0, 0, 1, 1); }); tx.colorSpace = THREE.NoColorSpace;
        // dispose : la carte graphique garde la taille du premier envoi (1 pixel) et refusait la vraie image si une vue était déjà dessinée
        new THREE.ImageLoader().load(url, img => { tx.dispose(); (tx as THREE.Texture).image = img; tx.needsUpdate = true; this.solsLoaded++; this.request(); });
        return tx;
      };
      return { map: rep(tex(solUrl(solDeSaison(nom)), SOL_MOYENNE[solDeSaison(nom)] || '#7a7060'), true), normal: rep(tex(solUrl(nom + '-relief'), '#8080ff'), false) };
    });
  }
  /** Nénuphars peints d'Hervé (20/12/2026), à plat sur l'eau du marais. */
  private nen(): THREE.Texture {
    return this.got('nenuphars', () => { const t = new THREE.TextureLoader().load(solUrl('nenuphars'), () => this.request()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  }
  /** Carte des vagues de l'eau vivante (three.js, MIT ; essai du 21/12/2026). */
  private vagues(): THREE.Texture {
    return this.got('vagues', () => { const t = new THREE.TextureLoader().load(solUrl('vagues'), () => this.request()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
  }
  /** Pour les tests : style de l'eau du marais affichée (avant, A, B), ou null sans eau. */
  /** Pour les captures : temps de l'eau imposé (secondes), dessin immédiat ; null rend la main à l'horloge du jeu. */
  eauTemps(t: number | null) { this.eauFixe = t; if (t !== null) { EAU_TEMPS.value = t; this.renderNow(); } }
  private eauFixe: number | null = null;
  eau3d() { const w = this.extra?.getObjectByName('eau'); return w ? (w.userData.eau as string | undefined) || 'avant' : null; }
  /** Pour les tests : version du sol de l'arène affichée (terrain, numéro, sols mêlés). */
  solInfo: { terrain: TerrainKey; index: number; noms: string[]; variante: number } | null = null;
  /** Pour les tests : sols photographiés arrivés (couleur + relief comptent pour deux). */
  solsLoaded = 0;
  /** Pour les tests : le sol de l'arène est-il la photo du terrain ? */
  solPhoto() { const g = this.extra?.getObjectByName('natureGround') as THREE.Mesh | undefined; return !!this.extra?.visible && (g?.material as THREE.Material | undefined)?.name === 'solPhoto'; }
  /** Pour les tests : fond peint affiché (nombre de plans) et style des cases. */
  fond3d() { return this.backdrop?.group.visible ? this.backdrop.group.children.length : 0; }
  /** Objets modélisés du paysage PC : en cours de chargement, posés, en erreur (lu par les tests du navigateur). */
  objets: '' | 'charge' | 'ok' | 'erreur' = '';
  private floor: THREE.Object3D | null = null;
  private big = false;
  private ink: E.LightSet;
  /** Heure de la journée (heures.ts). */
  readonly amb: Ambiance; private lanternes: AmbianceLieu['lanternes'] = [];
  frames = 0;
  /** Pour les tests : taille des cases posées (un peu rentrées : 0,9) et de la case d'or du pion qui joue (1 = toute la case). */
  goldSizes() {
    const out = { cases: [] as number[], or: [] as number[] }, voir = (o: THREE.Object3D, n: string) => { if (o.name !== n) return;
      const s = (n === 'veil' ? new THREE.Box3().setFromArray((o as THREE.Mesh).geometry.attributes.position.array.slice(0, 270)) : new THREE.Box3().setFromObject(o)).getSize(new THREE.Vector3()); // sa première case (30 facettes), toutes ont la même forme
      out[n === 'veil' ? 'cases' : 'or'].push(Math.min(s.x / AR_CASE, s.z / (2 * AR_COIN)), Math.max(s.x / AR_CASE, s.z / (2 * AR_COIN))); };
    this.markGroup.children.forEach(o => voir(o, 'veil')); this.figGroup.traverse(o => voir(o, 'act'));
    return out;
  }

  constructor(private canvas: HTMLCanvasElement, private onPick: (p: ArenaPick) => void, private opts: { fast: () => boolean; onLost: () => void; onView?: (zoomed: boolean) => void; onImpact?: () => void; /** après chaque dessin : ce qui est posé par-dessus suit la caméra */ onDraw?: () => void; /** pion survolé à la souris, et le haut de sa tête à l'écran */ onHover?: (id: number | null) => void; /** à chaque dessin : ce qui flotte au-dessus des pions */ onEtiquettes?: (l: Etiquette[]) => void; /** coup décisif : l'écran s'efface (vrai), puis revient */ onScene?: (on: boolean) => void; /** estampe d'un coup décisif, entière à l'écran ; `dernier` : plus aucun ennemi debout */ onEstampe?: (toile: HTMLCanvasElement, frappeur: number, dernier: boolean) => void }) {
    const R = rendu(); // ?leger : version allégée pour les tests et les captures (src/ui/leger.ts)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: R.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(R.pixelRatio); this.chauffe = new Chauffe(this.renderer);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    this.renderer.shadowMap.enabled = R.ombres;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const BG = currentTheme().bg3d;
    this.renderer.setClearColor(BG);
    this.scene.background = new THREE.Color(BG);
    // même lumière que le plateau : rasante, chaude, venue du fond à gauche
    this.sun.position.set(-9, 11, -7); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
    const hemi = new THREE.HemisphereLight(0xc4ccd8, 0x4a3a2a, 1.7);
    this.scene.add(this.sun, this.sun.target, hemi);
    this.ink = E.lightSet(this.renderer, this.sun, hemi);
    const rim = new THREE.DirectionalLight(0x7f95c0, 0.45); rim.position.set(8, 5, 10); this.scene.add(rim);
    this.scene.fog = new THREE.Fog(0xcfc6b0, 1e5, 2e5); // jamais de brouillard au loin ici : il ne sert qu'à la brume au ras du sol (brume3d.ts)
    this.amb = new Ambiance({ scene: this.scene, camera: this.camera, sun: this.sun, hemi, rim });
    surQualite(() => this.request());
    surHeure(() => { if (this.key) { this.applyBig(); this.request(); } });
    this.scene.add(this.decor, this.figGroup, this.markGroup, this.zoneGroup, this.ordreGroup, this.repliGroup, this.viseeGroup, this.camera);
    // plan invisible au niveau des dalles : sert à trouver la case touchée
    this.proxy = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
    this.proxy.position.y = ARENA_TOP; this.proxy.updateMatrixWorld();

    this.bindView();
    canvas.addEventListener('click', e => {
      if (this.dragged) { this.dragged = false; return; } // fin d'un glisser : pas un toucher
      const p = this.pick(e.clientX, e.clientY), near = p.id === null && this.big ? this.outlineAt(e.clientX, e.clientY) : null; if (p.id !== null || p.cell || near !== null) this.onPick({ ...p, near, at: { x: e.clientX, y: e.clientY, doigt: (e as PointerEvent).pointerType === 'touch' } });
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.opts.onLost(); });
    new ResizeObserver(() => this.resize()).observe(canvas);
    // sols peints de l'arène chargés d'avance, pendant la partie sur le plateau : prêts au premier combat (Hervé, 21/12/2026 : sol noir au chargement) ;
    // taille de la fenêtre et non du dessin : l'arène est encore cachée (0 × 0) à ce moment-là
    setTimeout(() => pcLook() === 'N' && isBig(innerWidth, innerHeight) && [...new Set(Object.values(SOL_PEINT).flatMap(v => v[0]))].forEach(n => this.sol(n, solRepeat(n))), 1500);
  }

  setVisible(v: boolean) { const was = this.visible; this.visible = v; if (!v) { this.mouse = null; this.refreshHover(); this.opts.onEtiquettes?.([]); } if (v && !was) { this.resize(); this.request(); } }
  private got<T>(k: string, make: () => T): T { if (!this.cache.has(k)) this.cache.set(k, make()); return this.cache.get(k) as T; }

  // ---------- décor ----------
  private build(v: ArenaView3D) {
    this.decor.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.decor.clear();
    // arène posée en longueur : ton clan à gauche, l'adversaire à droite (choix d'Hervé, 14/12/2026)
    const n = this.g = { w: v.w, h: v.h }, { ex, ez } = arSize(n), tiles: THREE.BufferGeometry[] = [];
    for (let y = 0; y < n.h; y++) for (let x = 0; x < n.w; x++) {
      const w = arWorld(x, y, n), c = new THREE.Color(TILE_COL[v.terrain]).multiplyScalar(((x + y) % 2 ? 0.9 : 1) * (0.96 + hash(x, y) * 0.08));
      tiles.push(paint(new THREE.CylinderGeometry(AR_COIN * 0.96, AR_COIN * 0.96, ARENA_TOP, 6).translate(w.x, ARENA_TOP / 2, w.z), c));
    }
    const wet = v.terrain === 'riziere';
    const tm = new THREE.Mesh(merge(tiles), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: wet ? 0.3 : 0.92, metalness: wet ? 0.08 : 0, map: this.got('ground', groundTex) }));
    tm.castShadow = tm.receiveShadow = true;
    const dark = this.got('dark', () => woodTex('#3a2a1e', '#120c08', 11));
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ex + 0.7, 0.5, ez + 0.7).translate(0, -0.15, 0), new THREE.MeshStandardMaterial({ map: dark, roughness: 0.75, color: 0xb89a7c }));
    const base = new THREE.Mesh(new THREE.BoxGeometry(ex + 1.3, 0.3, ez + 1.3).translate(0, -0.3, 0), new THREE.MeshStandardMaterial({ map: dark, roughness: 0.85, color: currentTheme().base3d }));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2).translate(0, -0.45, 0), new THREE.MeshStandardMaterial({ color: currentTheme().floor3d, roughness: 1 }));
    frame.receiveShadow = frame.castShadow = base.receiveShadow = floor.receiveShadow = true;
    this.decor.add(tm, frame, base, floor);
    const look = pcLook();
    this.extra = null; this.attente = null; this.floor = floor; this.lanternes = [];
    if (look === 'N') { // grand écran (PC) : sol naturel, grille en filigrane (demande d'Hervé)
      const classic = new THREE.Group(); classic.add(tm, frame, base, floor); this.decor.add(classic);
      const st = areneStyle(), fondu = st !== 'avant' && fondStyle() !== 'non';
      // sol du combat (Hervé, 20/12/2026) : un sol peint par terrain, dans sa saison
      const sv = solVersion(v.terrain, v.terrain + ':' + v.obs.join('|')), fv = Number(new URLSearchParams(location.search).get('solv') || NaN); // ?solv=0|1|2 : version imposée (comparaisons)
      const VS = SOL_PEINT[v.terrain]; if (fv >= 0 && fv < VS.length) { sv.index = fv; sv.noms = VS[fv]; sv.variante = fv * 131; }
      this.solInfo = st !== 'avant' ? { terrain: v.terrain, index: sv.index, noms: sv.noms, variante: sv.variante } : null;
      const so = st !== 'avant' ? { couches: sv.noms.map(n => this.sol(n, solRepeat(n))), variante: sv.variante } : undefined;
      const d = natureArena(ex, ez, v.terrain, { style: st, fondu, herbes: herbesOn(), sol: so, guet: v.figs.some(f => f.bande),
        nen: v.terrain === 'riziere' && peinture() ? this.nen() : undefined,
        eau: v.terrain === 'riziere' && so && eauStyle() !== 'avant' ? { style: eauStyle() as 'A' | 'B', vagues: this.vagues(), soleil: this.sun.position, fond: this.scene.background as THREE.Color } : undefined }); this.extra = d; this.floor = classic; this.decor.add(d);
      // fond peint du terrain (Hervé, 20/12/2026), accroché à la caméra
      if (this.backdrop) this.camera.remove(this.backdrop.group);
      this.backdrop = fondu ? new Backdrop(v.terrain, fondStyle(), 23) : null;
      if (this.backdrop) this.camera.add(this.backdrop.group);
    }
    this.applyBig(); if (this.extra) this.poserGrille(v);

    // obstacles : touffes de bambous dans la bambouseraie, rochers ailleurs (comme l'arène 2D)
    const rocks: THREE.BufferGeometry[] = [], cane: THREE.BufferGeometry[] = [];
    v.obs.forEach(k => {
      const [x, y] = k.split(',').map(Number), w = arWorld(x, y, n);
      if (v.terrain === 'bambou') {
        cane.push(paint(new THREE.CylinderGeometry(0.42, 0.45, 0.06, 8).translate(w.x, ARENA_TOP + 0.03, w.z), new THREE.Color(0x26321c)));
        for (let i = 0; i < 7; i++) {
          const a = hash(x, y, i) * 6.28, r = 0.08 + hash(x, y, i + 9) * 0.26, h = 0.7 + hash(x, y, i + 3) * 0.55, cx = w.x + Math.cos(a) * r, cz = w.z + Math.sin(a) * r;
          cane.push(paint(new THREE.CylinderGeometry(0.045, 0.055, h, 7).translate(cx, ARENA_TOP + h / 2, cz), new THREE.Color(0x7d8f5f).multiplyScalar(0.8 + hash(x, y, i) * 0.4)));
          for (let j = 1; j < 4; j++) cane.push(paint(new THREE.CylinderGeometry(0.058, 0.058, 0.025, 7).translate(cx, ARENA_TOP + h * j / 4, cz), new THREE.Color(0x4a5634)));
        }
      } else {
        const big = new THREE.DodecahedronGeometry(0.36, 0); big.scale(1.05, 0.72, 0.9); big.rotateY(hash(x, y) * 3); big.translate(w.x, ARENA_TOP + 0.2, w.z);
        const small = new THREE.DodecahedronGeometry(0.2, 0); small.rotateY(1 + hash(x, y, 2) * 2); small.translate(w.x + 0.26, ARENA_TOP + 0.1, w.z + 0.2);
        rocks.push(big, small);
      }
    });
    // obstacles simples en attendant le paysage, qui a ceux de l'estampe
    const simple = this.extra ? this.floor as THREE.Group : this.decor;
    if (rocks.length) { const m = new THREE.Mesh(merge(rocks), new THREE.MeshStandardMaterial({ color: 0x6e675d, roughness: 0.95, flatShading: true })); m.castShadow = m.receiveShadow = true; simple.add(m); }
    if (cane.length) { const m = new THREE.Mesh(merge(cane), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); m.castShadow = m.receiveShadow = true; simple.add(m); }
    if (this.extra) { // estampe (choix d'Hervé le 16/12/2026) : rochers taillés cernés d'encre, touffes de bambous à feuilles
      const ink: THREE.BufferGeometry[] = [], cul: THREE.BufferGeometry[] = [], paint = peinture(), poses: Pose[] = paint ? (this.extra.userData.poses as Pose[] || []).filter(p => pousse(p.k)) : [];
      v.obs.forEach((k, oi) => {
        const [x, y] = k.split(',').map(Number), w = arWorld(x, y, n);
        if (paint) { // objets modélisés (Meshy) : touffes de bambous, amas de rochers, lanternes en plaine
          const lant = v.terrain === 'plaine' && oi % 2 === 0; // une lanterne sur deux obstacles de la plaine (Hervé, 18/12/2026)
          if (v.terrain === 'bambou') poses.push(...obstacleForet(oi + (this.solInfo?.variante || 0), w.x, w.z, q => hash(x, y, q)).filter(p => pousse(p.k))); // forêt : souches, troncs couchés, rochers, bambous
          else poses.push(lant ? { k: 'lanterne', x: w.x, y: ARENA_TOP - 0.02, z: w.z, h: 0.85, rot: 0.4 }
            : (() => { // sorte de rocher tirée au hasard parmi les quatre (rochers sans mousse d'Hervé, 18/12/2026)
              const rk = ROCHES[Math.floor(hash(x, y, 11) * ROCHES.length) % ROCHES.length], t = rocheTaille(rk, hash(x, y, 2), hash(x, y, 7), hash(x, y, 9), 1.25);
              return { k: rk, x: w.x, y: ARENA_TOP - 0.04 - hash(x, y, 5) * 0.2 * t.h, z: w.z, h: t.h * 1.12, rot: Math.round(hash(x, y) * 2) * Math.PI + (hash(x, y, 4) - 0.5) * 0.6, sx: t.sx, sz: t.sz }; })());
          return;
        }
        if (v.terrain === 'bambou') for (let i = 0; i < 9; i++) { const a = hash(x, y, i) * 6.28, r = 0.05 + hash(x, y, i + 9) * 0.3; cul.push(E.bambooCulm(w.x + Math.cos(a) * r, ARENA_TOP, w.z + Math.sin(a) * r, 0.9 + hash(x, y, i + 3) * 0.6, x * 100 + y * 10 + i)); }
        else { ink.push(E.rock(w.x - 0.05, ARENA_TOP - 0.04, w.z, 0.3, x * 31 + y, 0.95), E.rock(w.x + 0.26, ARENA_TOP - 0.02, w.z + 0.2, 0.14, x * 31 + y + 7, 0.9)); if (hash(x, y, 4) > 0.5) ink.push(E.rock(w.x - 0.25, ARENA_TOP - 0.02, w.z + 0.25, 0.09, x * 7 + y, 0.8)); }
      });
      if (ink.length) this.extra.add(E.inkOutline(mergeGeometries(ink, false)!, 0.014));
      const all = [...ink, ...cul];
      if (all.length) { const m = new THREE.Mesh(merge(all), E.inkMat()); m.castShadow = m.receiveShadow = true; this.extra.add(m); }
      this.lanternes = poses.filter(p => p.k === 'lanterne'); if (this.lanternes.length) this.applyBig(); // allumées à la nuit tombée
      if (paint && poses.length) {
        const ex0 = this.extra;
        this.attente = () => { this.objets = 'charge'; charger(poses).then(lib => { if (this.extra !== ex0) return; const o = poser(lib, poses).group, voir = () => { if (this.extra !== ex0) return; o.visible = true; this.objets = 'ok'; this.request(); }; o.visible = false; ex0.add(o); // il n'apparaît qu'une fois prêt, sans figer l'image (chauffe.ts)
          const p = this.chauffe.objet(o, this.camera, this.scene); if (!p) voir(); else return p.then(voir); })
          .catch(e => { console.warn('objets 3D', e); this.objets = 'erreur'; }); };
        if (this.big) this.poserObjets();
      }
    }
    this.fit();
  }

  /** Vue haute (68°) depuis le bas de l'arène, derrière le clan du joueur ; cadrée pour que toute l'arène et les têtes du fond tiennent. */
  private fit() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300, cam = this.camera, { ex, ez } = arSize(this.g), hx = ex / 2, hz = ez / 2;
    cam.aspect = w / h;
    const tilt = CAM_TILT * Math.PI / 180, dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    const pts: THREE.Vector3[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push(new THREE.Vector3(sx * (hx - 0.02), 0, sz * (hz - 0.02))); // cadrage serré sur les cases
    for (const sx of [-1, 1]) pts.push(new THREE.Vector3(sx * hx, PAWN_H.roi + 0.75, -hz + 0.5)); // dégâts prévus au-dessus des pions du fond
    const target = new THREE.Vector3(); let d = 30; const safe = safeNdc(this.canvas, isBig(w, h) ? 0.94 : 0.97); // en longueur (PC) : un peu d'air autour de l'arène
    const place = (dd: number) => { cam.position.copy(target).addScaledVector(dir, dd); cam.lookAt(target); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
    const bbox = () => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(p => { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); return { x0, x1, y0, y1 }; };
    for (let it = 0; it < 4; it++) {
      let lo = 3, hi = 120;
      for (let k = 0; k < 30; k++) { d = (lo + hi) / 2; place(d); const b = bbox(); if (Math.max(safe.x0 - b.x0, b.x1 - safe.x1, safe.y0 - b.y0, b.y1 - safe.y1) > 0) lo = d; else hi = d; }
      d = hi; place(d);
      const b = bbox(), hh = d * Math.tan(cam.fov * Math.PI / 360);
      target.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), ((b.y0 + b.y1) / 2 - (safe.y0 + safe.y1) / 2) * hh)
        .addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), ((b.x0 + b.x1) / 2 - (safe.x0 + safe.x1) / 2) * hh * cam.aspect);
    }
    this.cam0 = { target: target.clone(), dir: dir.clone(), d };
    if (this.auto && !this.manual) this.showCam(this.camNow); else this.clampPan();
    this.applyView();
  }

  // ---------- zoom (molette) et déplacement (glisser) sur grand écran, comme le plateau (demande d'Hervé le 18/12/2026) ----------
  private cam0 = { target: new THREE.Vector3(), dir: new THREE.Vector3(0, 1, 0), d: 30 };
  private zoom = 1;
  private pan = new THREE.Vector3();
  private orbYaw = 0; private tiltOff = 0; // caméra tournée et inclinée par le joueur (essai d'Hervé le 21/12/2026)
  /** Pose la caméra selon le zoom, le déplacement et l'angle en cours, sans rien redessiner. */
  private placeCam() {
    const cam = this.camera, v = this.cam0, t = v.target.clone().add(this.pan), d = v.d / this.zoom;
    const od = orbitDir(v.dir, this.orbYaw, this.tiltOff); cam.position.copy(t).add(new THREE.Vector3(od.x, od.y, od.z).multiplyScalar(d)); cam.lookAt(t); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  private applyView() {
    const cam = this.camera; this.placeCam();
    this.backdrop?.place(cam.fov, cam.aspect, this.pan.x, this.pan.z, this.zoom);
    this.opts.onView?.(this.offView());
    this.request();
  }

  // ---------- caméra qui accompagne le pion qui joue (Hervé, 21/12/2026 ; PC seulement, voir arenaCam.ts) ----------
  private manual = false; // le joueur a zoomé ou déplacé la vue : la caméra ne bouge plus toute seule jusqu'à « Vue d'ensemble »
  private parked: number | null = null; // « Vue d'ensemble » demandée pendant l'action de ce pion : la caméra repart au pion suivant
  private camNow: CamView = OVERVIEW; private camTo: CamView = OVERVIEW;
  private zoomCombat = COMBAT_ZOOM; // le même d'un bout à l'autre du combat (Hervé, 28/12/2026) ; toute l'arène (1) si le joueur a demandé « Vue d'ensemble »
  private vuePour: number | null = null; // pion pour lequel la vue a été choisie en dernier
  private glide: { from: CamView; t0: number; dur: number } | null = null;
  private held: { id: number; turn: number | null } | null = null; // pion cliqué par le joueur : la vue reste sur lui jusqu'au pion suivant
  private free = { x: 0, z: 0 }; // écart déjà pris par la vue quand le joueur saisit la caméra : pas de saut au premier glissement
  get follows() { return this.big && new URLSearchParams(location.search).get('cam') !== 'non'; }
  private get auto() { return this.follows || this.camTo !== OVERVIEW || !!this.glide; }
  /** Vue changée par le joueur (bouton « Vue d'ensemble » à montrer) : la caméra automatique ne compte pas. */
  offView() { return !!this.held || (this.zoom > 1.01 && (this.manual || !this.auto)) || this.turned(); }
  /** Temps qu'il reste au glissement de la caméra (ms) : l'adversaire attend qu'elle soit posée. */
  camLeft() { return this.glide ? Math.max(0, this.glide.t0 + this.glide.dur - maintenant()) : 0; }
  /** Pour les tests : vue automatique en cours et visée. */
  camState() { return { follows: this.follows, now: this.camNow, to: this.camTo, manual: this.manual, gliding: !!this.glide }; }
  /** Point du sol au milieu de la partie libre de l'écran (entre les boutons du haut et le bandeau). */
  private midGround() {
    const s = safeNdc(this.canvas, 0.94); this.ray.setFromCamera(new THREE.Vector2((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2), this.camera);
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -ARENA_TOP), new THREE.Vector3()) || new THREE.Vector3();
  }
  /** Règle le zoom et le déplacement pour cette vue ; la vue (0, 0, 1) est exactement la vue d'ensemble. */
  private showCam(v: CamView) {
    this.camNow = v; this.pan.set(0, 0, 0);
    this.zoom = 1; this.placeCam(); const a = this.midGround();
    this.zoom = v.zoom; this.placeCam(); const b = this.midGround();
    this.pan.set(v.x + a.x - b.x, 0, v.z + a.z - b.z);
  }
  /** Tous ces points du sol sont-ils dans la partie libre de l'écran avec cette vue ? (déplace la caméra : à remettre ensuite) */
  private fits(v: CamView, pts: { x: number; z: number }[]) {
    this.showCam(v); this.placeCam(); const s = safeNdc(this.canvas, 0.98);
    return pts.every(p => { const q = new THREE.Vector3(p.x, ARENA_TOP, p.z).project(this.camera); return q.x >= s.x0 && q.x <= s.x1 && q.y >= s.y0 && q.y <= s.y1; });
  }
  /** Clic sur un portrait ou une figurine (Hervé, 22/12/2026) : la vue glisse vers ce pion, sans changer l'angle ni le grossissement. */
  focusOn(id: number) {
    const f = this.last?.figs.find(o => o.id === id); if (!f || !this.follows) return;
    const w = arWorld(f.x, f.y, this.g), from = this.realView(), m = this.midGround();
    const to = camOn({ x: w.x - m.x + from.x, z: w.z - m.z + from.z }, from.zoom); // le milieu de la vue d'ensemble n'est pas tout à fait celui de l'arène : écart retiré, pour un vrai centrage
    this.held = { id, turn: this.last!.figs.find(o => o.active)?.id ?? null }; this.parked = null; this.camTo = to;
    if (this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.glide = null; this.showCam(to); this.applyView(); return; }
    this.camNow = from; this.glide = { from, t0: maintenant(), dur: camMs(from, to) * 0.7 }; this.request();
  }
  /** La vue est-elle (ou va-t-elle) sur ce pion ? Non si le joueur l'a déplacée depuis. */
  isOn(id: number) { return this.held?.id === id; }
  /** Vue réelle en ce moment, même déplacée à la main : l'inverse de `showCam`. */
  private realView(): CamView {
    const pan = this.pan.clone(), zoom = this.zoom;
    this.pan.set(0, 0, 0); this.zoom = 1; this.placeCam(); const a = this.midGround();
    this.zoom = zoom; this.placeCam(); const b = this.midGround();
    this.pan.copy(pan); this.placeCam(); return { x: pan.x - a.x + b.x, z: pan.z - a.z + b.z, zoom };
  }
  /** Choisit la vue pour le pion qui joue ; elle part après les coups en cours, et suit le pion pendant sa marche. */
  private follow(v: ArenaView3D, now: number, fast: boolean) {
    if (this.held && (!v.figs.some(f => f.focus && f.id === this.held!.id) || (v.figs.find(f => f.active)?.id ?? null) !== this.held.turn)) this.held = null; // autre pion au tour, ou fiche refermée
    if (this.manual || this.held || !this.suit()) return;
    const at = (c: { x: number; y: number }) => { const w = arWorld(c.x, c.y, this.g); return { x: w.x, z: w.z }; };
    const act = v.figs.find(f => f.active); if (act && act.id === this.parked) return; this.parked = null;
    const foes = act ? v.figs.filter(f => f.owner !== act.owner) : [];
    const d = (f: ArenaFig) => dist(f, act!), near = foes.length ? [foes.reduce((a, b) => (d(b) < d(a) ? b : a))] : [];
    const { ex, ez } = arSize(this.g), half = { x: ex / 2, z: ez / 2 }, on = act ? at(act) : null, cases = act ? v.reach.map(at) : [];
    const autour = act ? [...near, ...foes.filter(f => f.cible)].map(at) : v.figs.map(at); // combat fini : ceux qui restent debout, et leurs gains
    const nouveau = (act?.id ?? null) !== this.vuePour; this.vuePour = act?.id ?? null;
    // cases claires vraiment à l'écran, pas sous le bandeau ; les essais déplacent la caméra : on la remet où elle était
    const was = this.camNow, to = camGoal(on, cases, autour, half, this.camTo, this.zoomCombat, nouveau, this.turned() ? undefined : (vue, pts) => this.fits(vue, pts));
    this.showCam(was); this.placeCam();
    if (to === this.camTo) return;
    this.camTo = to;
    if (fast) { this.glide = null; this.showCam(to); this.applyView(); return; }
    const w = act && this.figs.get(act.id)?.walk, walking = !!w && w.t0 >= now - 50;
    this.glide = { from: this.camNow, t0: walking ? now : Math.max(now, this.fxUntil + 100), dur: Math.max(camMs(this.camNow, to), walking ? walkMs(w!) : 0) };
  }
  private ground(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect(), ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -ARENA_TOP), p) ? p : null;
  }
  /** Le centre de la vue reste au-dessus de l'arène : on ne peut pas la perdre de vue en glissant. */
  private clampPan() {
    const { ex, ez } = arSize(this.g), k = 1 - 1 / this.zoom, hx = Math.max((ex / 2) * k + 0.3 * k, this.free.x), hz = Math.max((ez / 2) * k + 0.3 * k, this.free.z);
    this.pan.x = Math.max(-hx, Math.min(hx, this.pan.x)); this.pan.z = Math.max(-hz, Math.min(hz, this.pan.z)); this.pan.y = 0;
  }
  /** Zoom vers un point de l'écran (1 = vue d'ensemble, jusqu'à 2,4). */
  zoomAt(clientX: number, clientY: number, factor: number) {
    this.takeOver();
    const z1 = Math.max(1, Math.min(2.4, this.zoom * factor)), p = this.ground(clientX, clientY);
    if (z1 < this.zoom) { const k = (1 - 1 / z1) / (1 - 1 / this.zoom); this.free.x *= k; this.free.z *= k; } // en reculant, la vue revient peu à peu au milieu
    if (p && z1 > this.zoom) this.pan.add(p.sub(this.cam0.target.clone().add(this.pan)).multiplyScalar(1 - this.zoom / z1));
    this.zoom = z1; if (z1 === 1) { this.pan.set(0, 0, 0); this.release(); } this.clampPan(); this.applyView();
  }
  /** Le joueur prend la caméra en main (molette, glisser), puis la rend (« Vue d'ensemble », ou dézoom complet) : elle repart au pion suivant. */
  private takeOver() { this.manual = true; this.glide = null; this.held = null; this.free = { x: Math.abs(this.pan.x), z: Math.abs(this.pan.z) }; }
  private release() { this.manual = false; this.glide = null; this.held = null; this.free = { x: 0, z: 0 }; this.camNow = this.camTo = OVERVIEW; this.vuePour = null; this.zoomCombat = 1; this.parked = this.prevActive?.id ?? null; }
  /** La caméra accompagne-t-elle les pions ? Pas si le joueur demande moins de mouvements : toute l'arène, immobile. */
  private suit() { return this.follows && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /** Première image d'un combat : le milieu de l'arène, déjà au grossissement du combat (Hervé, 28/12/2026 : elle partait de loin, puis s'approchait). */
  private vueDebut(): CamView { return this.suit() ? { x: 0, z: 0, zoom: COMBAT_ZOOM } : OVERVIEW; }
  private debuter() {
    this.release(); this.parked = null; const v = this.vueDebut(); this.zoomCombat = v.zoom; this.camTo = v; this.showCam(v);
  }
  /** Tous les guerriers de ce camp à l'écran, sans reculer (« Ordre » : le taishō choisit un allié). */
  montrerCamp(owner: number | null) {
    if (owner === null) { this.parked = null; return; } // choix fini : elle revient au pion qui joue
    if (this.manual || !this.last || !this.suit()) return;
    const { ex, ez } = arSize(this.g), was = this.camNow, pts = this.last.figs.filter(f => f.owner === owner).map(f => { const w = arWorld(f.x, f.y, this.g); return { x: w.x, z: w.z }; });
    this.held = null; const to = camGoal(null, [], pts, { x: ex / 2, z: ez / 2 }, this.camTo, this.zoomCombat, true, this.turned() ? undefined : (vue, l) => this.fits(vue, l));
    this.showCam(was); this.placeCam(); this.parked = this.last.figs.find(f => f.active)?.id ?? null; if (to === this.camTo) return;
    this.camTo = to; if (this.opts.fast()) { this.glide = null; this.showCam(to); this.applyView(); return; }
    this.glide = { from: this.camNow, t0: maintenant(), dur: camMs(this.camNow, to) }; this.request();
  }
  /** Retour à la vue d'ensemble de toute l'arène. */
  overview(full = true) {
    this.release();
    if (this.zoom === 1 && !this.pan.lengthSq() && (!full || !this.turned())) return;
    this.zoom = 1; this.pan.set(0, 0, 0); if (full) { this.orbYaw = 0; this.tiltOff = 0; } this.applyView();
  }
  /** Tourne la caméra autour du centre de la vue et change son inclinaison, dans les limites (`ORBIT_MAX`, `TILT_MIN`, `TILT_MAX`). */
  orbit(dYaw: number, dTilt: number) {
    const c = clampOrbit(this.cam0.dir, this.orbYaw + dYaw, this.tiltOff + dTilt);
    if (c.yaw === this.orbYaw && c.tilt === this.tiltOff) return;
    this.orbYaw = c.yaw; this.tiltOff = c.tilt; this.applyView();
  }
  turned() { return Math.abs(this.orbYaw) > 0.01 || Math.abs(this.tiltOff) > 0.01; }
  camAngles() { return { yaw: this.orbYaw, tilt: this.tiltOff }; }
  zoomed() { return this.zoom > 1.01; }
  // ---------- survol à la souris (PC) : étiquette du pion ----------
  private mouse: { x: number; y: number } | null = null; private hover: number | null = null; private allMarks = false;
  /** Haut de la tête d'un pion, en hauteur dans l'arène (cavalier plus haut). */
  private topOf(f: { type: UnitType; owner: Player; bande?: boolean; robe?: Robe }) { return this.figFor(f) || this.enRoute() ? FIG_H * ARENA_FIG * (this.animFor(f)?.horse ? MOUNTED_H : 1) : PAWN_H[f.type]; }
  /** Pion sous la souris, le plus proche de la caméra : son contour à l'écran suffit (chercher dans les facettes des figurines fines serait trop lent). */
  private hovered(): number | null { return this.mouse && this.big && !this.guetteurs ? this.outlineAt(this.mouse.x, this.mouse.y) : null; }
  outlineAt(x: number, y: number): number | null {
    let best: number | null = null, d0 = Infinity; const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.figs.forEach((e, id) => { if (!e.f) return;
      const at = e.obj.position, r = this.animFor(e.f)?.horse ? 0.55 : 0.32, d = at.distanceTo(this.camera.position); if (d >= d0) return;
      const foot = this.toScreen(at), side = this.toScreen(at.clone().addScaledVector(right, r)), head = this.toScreen(at.clone().add(new THREE.Vector3(0, this.topOf(e.f) + 0.05, 0))), w = side.x - foot.x;
      if (Math.abs(x - (foot.x + head.x) / 2) <= w && y >= head.y && y <= foot.y + w * 0.5) { best = id; d0 = d; } });
    return best;
  }
  private refreshHover() {
    const id = this.hovered(), was = this.hover; if (id === null && was === null) return;
    this.hover = id; if (id !== was) this.request();
    this.opts.onHover?.(id);
  }
  /** Touche Alt tenue : rang, arme et étoiles de tous les pions. */
  showAllMarks(on: boolean) { if (this.allMarks !== on) { this.allMarks = on; this.request(); } }
  /** Ce qui flotte au-dessus de chaque pion, et où (voir etiquettes.ts). */
  etiquettes(): Etiquette[] {
    return [...this.figs].flatMap(([id, e]): Etiquette[] => { const f = e.f; if (!f || !this.visible) return [];
      const qui = this.allMarks || id === this.hover ? { type: f.type, owner: f.owner, weapon: f.weapon, etoiles: (f.level || 1) - 1, bande: f.bande } : null, { etat, effet } = this.bonusDe(f);
      const soin = this.soins.get(id);
      if (!qui && !etat.length && !f.target && !soin) return [];
      const s = this.toScreen(e.obj.position.clone().add(new THREE.Vector3(0, this.topOf(f) + (this.animFor(f)?.horse ? 0.12 : 0.06), 0)));
      return [{ id, x: s.x, y: s.y, qui, etat, coup: f.target ? { pictos: effet, texte: texteDegats(f.target) } : null, soin }]; });
  }
  private soins = new Map<number, number>();
  /** Kit de soin : « +3 PV » au-dessus de celui qu'on soigne, le temps de le lire. */
  soigner(id: number, pv: number) { this.soins.set(id, pv); this.request(); setTimeout(() => { this.soins.delete(id); this.request(); }, 1500); }
  private zp = { dragged: false };
  private get dragged() { return this.zp.dragged; }
  private set dragged(v: boolean) { this.zp.dragged = v; }
  /** Molette, pincement à deux doigts (écran tactile), glisser quand la vue est zoomée. */
  private bindView() {
    this.canvas.addEventListener('pointermove', e => { this.mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; if (this.big && this.visible) this.refreshHover(); });
    this.canvas.addEventListener('pointerleave', () => { this.mouse = null; this.refreshHover(); });
    this.zp = bindZoomPan(this.canvas, { zoomed: () => this.zoomed(), zoomAt: (x, y, f) => this.zoomAt(x, y, f), orbit: (a, b) => this.orbit(a, b), panBy: (x0, y0, x1, y1) => {
      const a = this.ground(x0, y0), b = this.ground(x1, y1); if (!a || !b) return;
      this.takeOver(); this.pan.sub(b.sub(a)); this.clampPan(); this.applyView();
    } });
  }

  /** Objets du décor à charger dès que le dessin est posé à l'écran. */
  private attente: (() => void) | null = null;
  private poserObjets() { const f = this.attente; this.attente = null; f?.(); }
  private applyBig() {
    const big = !!this.extra && isBig(this.canvas.clientWidth, this.canvas.clientHeight);
    if (this.extra) this.extra.visible = big;
    if (this.floor) this.floor.visible = !big;
    if (this.backdrop) this.backdrop.group.visible = big;
    const bg = new THREE.Color(big ? E.INK.bg : currentTheme().bg3d); E.applyInkLight(this.ink, big);
    (this.scene.background as THREE.Color).copy(bg); this.renderer.setClearColor(bg);
    this.big = big; if (big) this.poserObjets(); this.sun.position.set(-9, 11, -7);
    const { ex, ez } = arSize(this.g), v = this.last; this.amb.appliquer(big, { lanternes: this.lanternes, ex, ez, sol: ARENA_TOP, marge: 1.18, haut: v?.terrain === 'colline' ? 2.6 : 1, /* les pentes montent autour de la grille : une brume basse passait dessous */ hauteurMin: 32, terrain: v?.terrain });
    if (big && !this.figurines && figurinesOn()) { // figurines modélisées (Meshy), chargées à part : remplacent les pions dès qu'elles arrivent
      this.figurines = 'charge';
      Promise.all([loadFigurines(), animOn() ? loadAnimFigs() : Promise.resolve({} as AnimLib)]).then(async ([lib, al]) => { this.figLib = lib; this.animLib = al;
        await this.chauffe.peintures((this.last?.figs ?? []).flatMap(f => { const a = this.animFor(f) || this.figFor(f); return [a?.mat, (a as AnimFig | null)?.horse?.mat].filter(m => !!m); })); // leurs peintures d'abord, une par une
        this.figurines = 'ok'; if (this.last) this.update(this.last); this.request(); })
        .catch(e => { console.warn('figurines 3D', e); this.figurines = 'erreur'; });
    }
  }
  /** Figurines modélisées (PC) : en cours de chargement, prêtes, en erreur (lu par les tests du navigateur). */
  figurines: '' | 'charge' | 'ok' | 'erreur' = '';
  private figLib: FigLib | null = null;
  private chauffe: Chauffe;
  private figFor(f: { type: UnitType; owner: Player; bande?: boolean }) { return this.big ? pickFig(this.figLib, corpsDe(f), f.owner) : null; }
  /** Figurine en route : le pion attend sans corps, au lieu de montrer l'ancien pion en bois. */
  private enRoute() { return this.big && this.figurines === 'charge'; }
  /** Pour les tests : pions en bois montrés en ce moment (aucun sur PC, même pendant le chargement). */
  bois3d() { return [...this.figs.values()].filter(e => e.obj.getObjectByName('bois')).length; }
  private animLib: AnimLib | null = null;
  /** Figurine animée (Meshy) pour ce pion, s'il y en a une : remplace la figurine fixe. */
  private animFor(f: { type: UnitType; owner: Player; bande?: boolean; robe?: Robe }) { return this.big && this.figLib && socleStyle() === 'anneau' ? pickAnim(this.animLib, corpsDe(f), f.owner, f.robe) : null; }
  /** Pour les tests : figurines posées (id, arme tenue). */
  /** Pour les tests : pion → emblème de clan (visible, camp, sous la barre de PV), et rond de couleur encore là ou non (retiré le 24/12/2026). */
  emblemes() { return [...this.figs].map(([id, e]) => { const m = e.obj.getObjectByName('embleme') as THREE.Mesh | undefined, a = e.obj.getObjectByName('anneau'), hp = e.obj.getObjectByName('hp')!, c = m && ((m.material as THREE.MeshBasicMaterial).map!.image as HTMLCanvasElement).getContext('2d')!.getImageData(64, 6, 1, 1).data; return { id, owner: e.owner, rond: !!a && !a.userData.ombre, sous: !!m?.visible && m.position.z > hp.position.z, peint: c ? '#' + [c[0], c[1], c[2]].map(v => v.toString(16).padStart(2, '0')).join('') : null }; }); }
  figures3d() { return [...this.figs].filter(([, e]) => e.obj.getObjectByName('figurine')).map(([id, e]) => ({ id, weapon: (e.obj.getObjectByName('arme')?.userData.weapon as WeaponKey | undefined) || null, socle: !!e.obj.getObjectByName('socle'), anneau: !!e.obj.getObjectByName('anneau'), anim: (e.obj.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined)?.now() || null })); }
  /** Pour les tests : grand écran avec décor actif. */
  bigView() { return this.big; }
  /** Pour les tests : arène posée en longueur (PC), et où tombe à l'écran une case donnée. */
  lengthwise() { const { ex, ez } = arSize(this.g); return ex > ez; }
  /** Pour les tests : inclinaison réelle de la caméra, en degrés. */
  camTilt() { const d = new THREE.Vector3(); this.camera.getWorldDirection(d); return Math.round(-Math.asin(d.y) * 180 / Math.PI); }
  cellScreen(x: number, y: number) { const w = arWorld(x, y, this.g); return this.toScreen(new THREE.Vector3(w.x, ARENA_TOP, w.z)); }
  /** Pour les tests : haut de la tête d'un pion à l'écran. */
  headScreen(id: number) { const e = this.figs.get(id); return e ? this.toScreen(e.to.clone().add(new THREE.Vector3(0, FIG_H * ARENA_FIG, 0))) : null; }
  /** Juste au-dessus de la tête d'un pion, à l'écran (cavalier plus haut). */
  dessusPion(id: number) { const e = this.figs.get(id); return e?.f ? this.toScreen(e.to.clone().add(new THREE.Vector3(0, this.topOf(e.f) + 0.04, 0))) : null; }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.applyBig();
    if (this.key) this.fit();
  }

  // ---------- pions ----------
  private flatTex(k: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, top = false, devant = HP_DEVANT) {
    // barre de PV : cachée par un pion posé devant elle, sauf pour le pion qui joue ou celui qu'on a touché, dont la barre passe par-dessus (choix d'Hervé, 15/12/2026)
    return this.got('ft' + k + (top ? ':top' : ':' + devant), () => {
      const m = new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(w, h, draw), transparent: true, depthWrite: false, depthTest: !top });
      if (!top) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 devant = projectionMatrix * vec4(mvPosition.xyz * (1.0 - ${devant.toFixed(2)} / length(mvPosition.xyz)), 1.0); gl_Position.z = devant.z / devant.w * gl_Position.w; }`); }; m.customProgramCacheKey = () => 'barre-pv' + devant; }
      return m;
    });
  }
  private svgSprite(k: string, svg: string) {
    return this.got('sv' + k, () => {
      const tex = canvasTex(64, 64, () => {});
      const img = new Image();
      img.onload = () => { (tex.image as HTMLCanvasElement).getContext('2d')!.drawImage(img, 0, 0, 64, 64); tex.needsUpdate = true; this.request(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      return new THREE.SpriteMaterial({ fog: false, map: tex, transparent: true, depthWrite: false });
    });
  }
  /** Pictos d'un pion : son état (ordre reçu, garde, côte à côte, rempart), et ce qui renforce le coup visé (lame de renom, charge, deux contre un). */
  private bonusDe(f: ArenaFig): { etat: BonusPicto[]; effet: BonusPicto[] } {
    const vus = this.visee?.touches.find(t => t.id === f.id)?.why || [];
    const why = this.visee?.de ? vus.filter(k => k !== 'deux') : vus; // deux contre un : seulement quand les deux guerriers touchent vraiment l'ennemi, pas avant d'avoir avancé (Hervé, 25/12/2026)
    const garde = f.garde && (!this.visee?.touches.some(t => t.id === f.id) || why.includes('garde')); // le coup visé passe à travers : son picto s'efface
    return { etat: [...(f.ordre ? ['ordre' as const] : []), ...(this.ordres?.vise === f.id ? ['ordre' as const] : []), ...(garde ? ['garde' as const] : []), ...(f.cote && !why.includes('deux') ? ['cote' as const] : []), /* à deux contre un, il ne protège plus */ ...(f.rempart ? ['rempart' as const] : [])],
      effet: (['renom', 'deux', 'charge'] as const).filter(k => why.includes(k)) };
  }
  /** Barre de PV (PV montrés : ceux d'avant le coup tant que le coup n'a pas porté, Hervé 21/12/2026). */
  private hpMesh(f: ArenaFig, hp: number) {
    // barre de PV en crans ; les crans que l'attaque enlèverait sont en rouge
    const loss = f.target && hp === f.hp ? f.target.dmg : 0;
    // posée à plat sur le bord bas de la case, devant le pion : elle ne cache plus le picto du dessus (demande d'Hervé)
    const lam = !!this.figFor(f) || this.enRoute(), top = !!(f.active || f.focus); // PC : lames d'armure, comme dans les bandeaux (Hervé, 22/12/2026) ; un pion en bois garde ses crans
    const geo = lam ? this.got('hpl', () => new THREE.PlaneGeometry(0.88, 0.125).rotateX(-Math.PI / 2)) : this.got('hpg', () => new THREE.PlaneGeometry(0.84, 0.085).rotateX(-Math.PI / 2));
    const mat = lam ? this.flatTex(`hl${f.owner}${aspectAdverse()}:${hp}/${f.max}-${loss}`, 440, 62, c => drawLames(c, f.owner, hp, f.max, loss), top, devantDe(f)) : this.flatTex(`hp${f.owner}${aspectAdverse()}:${hp}/${f.max}-${loss}`, 200, 28, c => {
      c.fillStyle = '#000000aa'; c.fillRect(0, 0, 200, 28);
      const w = 196 / f.max;
      for (let i = 0; i < f.max; i++) { c.fillStyle = i < hp - loss ? CLAIR_CLAN[f.owner] : i < hp ? '#e0473a' : '#3a3a3a'; c.fillRect(2 + i * w + 1, 3, Math.max(1, w - 2), 22); }
    }, top, devantDe(f));
    const hb = new THREE.Mesh(geo, mat);
    hb.name = 'hp'; hb.position.set(0, 0.016, lam ? 0.4 : 0.432); // figurine : un peu plus haut, l'emblème du clan tient dessous
    hb.renderOrder = top ? 7 : 4; // au-dessus des cases posées (3 et 3,5 : la zone d'un guerrier survolé couvrait sa vie, Hervé, 26/12/2026) et du voile de teinte de la nuit (1,5)
    hb.userData.top = f.active || f.focus; hb.userData.devant = devantDe(f); hb.userData.loss = loss;
    return hb;
  }
  /** Emblème du clan (Hervé, 24/12/2026, choix B2 : à la place du rond de couleur) : tout petit, sous la barre de PV, dans la pointe de la case.
   *  Même dessin que sur les portraits de la file ; par-dessus les traits de la zone, sous les étiquettes, caché par les pions comme la barre. */
  private emblemeMesh(f: ArenaFig) {
    const top = !!(f.active || f.focus), mat = this.flatTex('emb' + f.owner + aspectAdverse(), 128, 128, () => {}, top, devantDe(f)) as THREE.MeshBasicMaterial;
    if (!mat.userData.svg) { mat.userData.svg = true; const img = new Image();
      img.onload = () => { (mat.map!.image as HTMLCanvasElement).getContext('2d')!.drawImage(img, 0, 0, 128, 128); mat.map!.needsUpdate = true; this.request(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(embleme(f.owner).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" ')); }
    const m = new THREE.Mesh(this.got('embg', () => new THREE.PlaneGeometry(0.13, 0.15).rotateX(-Math.PI / 2)), mat); // un peu étiré : rond une fois vu de biais
    m.name = 'embleme'; m.position.set(0, 0.022, 0.535); m.renderOrder = 6.5; m.raycast = () => {}; return m;
  }
  /** Remplace la barre de PV d'un pion (PV montrés). */
  private setBar(obj: THREE.Object3D, f: ArenaFig, hp: number) {
    const old = obj.getObjectByName('hp'); if (old && old.userData.hp === hp && old.userData.loss === (f.target && hp === f.hp ? f.target.dmg : 0)) return;
    const hb = this.hpMesh(f, hp); hb.userData.hp = hp; hb.userData.id = f.id; // le toucher et les tests reconnaissent le pion par son numéro
    const par = old?.parent || obj, i = old ? par.children.indexOf(old) : -1; // même place parmi les enfants : à égalité de distance, la barre reste devant le cadre doré
    if (old && i >= 0) { par.children[i] = hb; hb.parent = par; old.parent = null; } else obj.add(hb);
  }
  /** PV à montrer ailleurs (frise, fiche) : ceux d'avant le coup tant qu'il n'a pas porté (Hervé, 21/12/2026). */
  shownHp(key: string, id: number, hp: number) {
    if (key !== this.key || this.opts.fast()) return hp;
    const now = maintenant(), e = this.figs.get(id);
    if (e) return e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : hp < e.hp && this.prevActive ? e.hp : hp; // coup pas encore vu par l'arène : il sera montré à l'impact
    const d = this.dying.find(x => x.id === id); return d && d.fx.t0 > now && d.hp !== undefined ? d.hp : hp;
  }
  /** Pour les tests : étoiles d'expérience montrées au-dessus de chaque pion (id → nombre). */
  starsShown() { const m: Record<number, number> = {}; this.figs.forEach((e, id) => { m[id] = (e.f?.level || 1) - 1; }); return m; }
  /** Pour les tests : barres de PV montrées (id → PV). */
  barsHp() { const m: Record<number, number> = {}; this.figs.forEach((e, id) => { const hb = e.obj.getObjectByName('hp'); m[id] = hb?.userData.hp ?? e.hp; }); return m; }
  private figObj(f: ArenaFig) {
    const fig = this.figFor(f), enRoute = !fig && this.enRoute();
    const H = fig || enRoute ? FIG_H * ARENA_FIG : PAWN_H[f.type];
    const g = new THREE.Group(), body = new THREE.Group();
    body.scale.set(ARENA_PAWN, 1, ARENA_PAWN);
    if (f.active) body.position.y = 0.08; // le pion qui joue est un peu soulevé : l'anneau doré se voit dessous
    const geo = this.got('body' + f.type, () => new THREE.LatheGeometry(pawnProfile(H).map(([r, y]) => new THREE.Vector2(r, y)), 22));
    const wood = this.got('wood', () => new THREE.MeshStandardMaterial({ map: woodTex('#a98559', '#5a3d22', 7), roughness: 0.62, color: 0xe8d2b2 }));
    const band = this.got('band' + f.type, () => {
      const prof = pawnProfile(H).slice(1, -1), rAt = (y: number) => {
        for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); }
        return prof[prof.length - 1][0];
      };
      return merge(rankLineY(RANK_LINES[f.type]).map(k => { const h = 0.045 * H, y = k * H; return new THREE.CylinderGeometry(rAt(y + h / 2) + 0.012, rAt(y - h / 2) + 0.012, h, 28, 1, true).translate(0, y, 0); }));
    });
    const lac = this.got('lac' + f.owner + aspectAdverse(), () => new THREE.MeshStandardMaterial({ color: RANK_COL[f.owner], roughness: 0.32, metalness: 0.05 }));
    const capMat = this.got('cap' + f.type + f.owner + aspectAdverse(), () => {
      const tex = canvasTex(128, 128, () => {});
      const img = new Image();
      img.onload = () => { (tex.image as HTMLCanvasElement).getContext('2d')!.drawImage(img, 0, 0, 128, 128); tex.needsUpdate = true; this.request(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-20 -20 40 40">${token(f.type, f.owner, 19.4)}</svg>`);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
    });
    const m1 = new THREE.Mesh(geo, wood), m2 = new THREE.Mesh(band, lac);
    const m3 = new THREE.Mesh(this.got('capg', () => new THREE.CircleGeometry(0.288 * PAWN_W, 32).rotateX(-Math.PI / 2)), capMat);
    m3.position.y = H + 0.003; m1.castShadow = m2.castShadow = true; m1.receiveShadow = true;
    if (fig) { // PC : figurine sur son socle laqué, l'arme en main (tournée vers l'ennemi dans update)
      const fo = { type: corpsDe(f), owner: f.owner, weapon: f.weapon, radius: 0.3 * PAWN_W * ARENA_PAWN / ARENA_FIG, lines: RANK_LINES[f.type], lacquer: new THREE.Color(RANK_COL[f.owner]).getHex(), top: new THREE.Color(TEAM[f.owner]).getHex(), wood, style: socleStyle(), sansRond: true };
      const af = this.animFor(f), fg = af ? buildAnimFigure(af, fo) : buildFigure(fig, fo);
      fg.scale.setScalar(ARENA_FIG); if (f.active && !fg.getObjectByName('anneau')) fg.position.y = 0.08; g.add(fg); // sans socle, l'ombre reste au sol, sous la barre de PV
    } else if (enRoute) g.add(pionEnAttente(0.3 * PAWN_W * ARENA_PAWN, 0, true));
    else { m1.name = 'bois'; body.add(m1, m2, m3); g.add(body); }

    if (!fig && !enRoute) { // pions en bois (rang sans figurine) : pastille d'arme (même picto que partout ailleurs)
      const ws = new THREE.Sprite(this.svgSprite('w' + f.weapon, `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#E3D7BC" stroke="#1c1916" stroke-width="2.5"/><g style="color:#2A2623">${weaponPicto(f.weapon, 52).replace('<svg ', '<svg x="6" y="6" ')}</g></svg>`));
      ws.name = 'wpn'; ws.userData.weapon = f.weapon; ws.scale.setScalar(0.36); ws.position.set(-0.3, H + 0.2, 0); ws.renderOrder = 5; g.add(ws);
    }
    { const hb = this.hpMesh(f, f.hp); hb.userData.hp = f.hp; g.add(hb); if (fig || enRoute) g.add(this.emblemeMesh(f)); }
    const ringGeo = (a: number, b: number) => this.got('ring' + a + b, () => new THREE.RingGeometry(a, b, 40).rotateX(-Math.PI / 2));
    if (f.active) { // pion qui joue : « la case qui respire » (choix A d'Hervé, 23/12/2026), remplie d'or et cernée d'un trait clair doublé d'encre ; elle bat dans respirer()
      // hors du plein jour, l'or passe au-dessus du voile de teinte (ambiance3d.ts, 1,5), sinon il s'éteint la nuit
      ([['act', this.caseGeo(), 0xe89a10, 0.65, 0.004, heureOn() === 'jour' ? 0 : 1.6], ['act-encre', this.cadreGeo(0.86, 1.05), 0x1a120a, 0.95, 0.034, 6], ['act-trait', this.cadreGeo(0.895, 1.015), 0xfff0b0, 1, 0.038, 6]] as const).forEach(([nom, geo, color, opacity, y, ordre]) => {
        const m = new THREE.Mesh(geo, this.got('mat' + nom, () => new THREE.MeshBasicMaterial({ fog: false, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })));
        m.name = nom; m.position.y = y; m.renderOrder = ordre; m.raycast = () => {}; g.add(m);
      });
    }
    if (f.focus && !f.active) { const r = new THREE.Mesh(ringGeo(0.4, 0.47), this.got('cream', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xf1e8d4 }))); r.position.y = 0.012; g.add(r); }
    g.traverse(o => { o.userData.id = f.id; });
    return g;
  }

  /** Cases d'une marche, départ et arrivée compris ; une charge finit par ses deux cases en ligne droite. */
  private trajet(v: ArenaView3D, de: { x: number; y: number }, but: { x: number; y: number }, owner: Player, elan: { x: number; y: number }[] = []) {
    const obs = new Set(v.obs), aller = (but: { x: number; y: number }) => gridPath({ x: de.x, y: de.y }, { x: but.x, y: but.y }, c => c.x + ',' + c.y,
      c => neighbors(c).filter(n => n.x >= 0 && n.y >= 0 && n.x < v.w && n.y < v.h),
      c => (obs.has(c.x + ',' + c.y) || v.figs.some(o => o.owner !== owner && o.x === c.x && o.y === c.y) ? Infinity : 1));
    return elan.length ? [...aller(elan[0]), elan[1], { x: but.x, y: but.y }] : aller(but);
  }

  // ---------- ennemi visé (Hervé, 25/12/2026) : dégâts, case d'où part le coup, chemin, direction de la charge ----------
  private visee: Visee3D | null = null;
  /** Montre ce que ferait un clic sur l'ennemi visé ; `null` : plus rien. La figurine n'est pas refaite, son geste au repos continue. */
  viser(z: Visee3D | null) {
    if (!z && !this.visee) return;
    this.visee?.touches.forEach(t => { const e = this.figs.get(t.id); if (!e?.f) return; e.f = { ...e.f, target: undefined }; this.rebarrer(e.obj, e.f); });
    this.viseeGroup.children.forEach(o => { if (o.userData.jetable) (o as THREE.Mesh).geometry.dispose(); }); this.viseeGroup.clear();
    this.visee = z;
    z?.touches.forEach(t => { const e = this.figs.get(t.id); if (!e?.f) return;
      e.f = { ...e.f, target: { dmg: t.dmg, kill: t.kill } }; this.rebarrer(e.obj, e.f); });
    if (z?.de) this.poserChemin(z, z.de);
    this.refreshHover(); this.request();
  }
  private rebarrer(obj: THREE.Object3D, f: ArenaFig) { const b = obj.getObjectByName('hp'); if (b) this.setBar(obj, f, b.userData.hp as number); }
  /** Case d'arrivée cernée et chemin en points clairs cernés d'encre ; la charge est un trait fin qui part de son élan et va jusqu'à l'ennemi (Hervé, 25/12/2026 : le grand coup de pinceau était trop gros). */
  private poserChemin(z: Visee3D, de: { x: number; y: number }) {
    const v = this.last!, act = v.figs.find(f => f.active), but = this.figs.get(z.id)!.to; if (!act) return;
    const y = ARENA_TOP + (v.terrain === 'riziere' ? 0.09 : 0.036), P = (c: { x: number; y: number }) => { const w = arWorld(c.x, c.y, this.g); return new THREE.Vector3(w.x, y, w.z); };
    const cells = this.trajet(v, act, de, act.owner, z.elan).map(P), arrivee = cells[cells.length - 1];
    [['encre', 0.9, 1.04, 0x1a120a, 0.8, 0], ['trait', 0.93, 1.0, 0xf6e8c4, 1, 0.003]].forEach(([nom, a, b, color, opacity, dy]) => {
      const m = new THREE.Mesh(this.cadreGeo(a as number, b as number), this.voile('arrivee' + nom, color as number, opacity as number)); m.position.copy(arrivee); m.position.y += dy as number; m.renderOrder = 5; this.viseeGroup.add(m); });
    // points réguliers le long du chemin, sauf sous les pieds du pion et au milieu de la case d'arrivée ; aucun pour un seul pas (un point isolé ne disait rien : Hervé, 25/12/2026), ni pour une charge, dont le trait suffit
    if (!z.elan.length) this.pointille(cells, this.viseeGroup, 2);
    if (z.elan.length) { const m = this.pinceau([cells[cells.length - 3], arrivee, but.clone().setY(y)]); m.name = 'charge'; m.renderOrder = 5.2; this.viseeGroup.add(m); }
    this.viseeGroup.children.forEach(o => { o.raycast = () => {}; });
  }
  /** Points clairs cernés d'encre le long d'un chemin ; aucun s'il y en a `min` ou moins. */
  private pointille(cells: THREE.Vector3[], ou: THREE.Group, min: number) {
    const pts: THREE.Vector3[] = [], L = cells.slice(1).map((b, i) => ({ a: cells[i], b, l: cells[i].distanceTo(b) })), total = L.reduce((s, x) => s + x.l, 0);
    for (let d = 0.55; d < total - 0.4; d += 0.15) { let r = d; const s = L.find(x => (r <= x.l ? true : (r -= x.l, false)))!; pts.push(s.a.clone().lerp(s.b, r / s.l)); }
    if (pts.length > min) [[0.045, 0x1a120a, 0], [0.028, 0xf6e8c4, 0.003]].forEach(([r, color, dy]) => {
      const m = new THREE.InstancedMesh(this.got('point' + r, () => new THREE.CircleGeometry(r, 14).rotateX(-Math.PI / 2)), this.voile('point' + r, color, 0.95), pts.length), pose = new THREE.Matrix4();
      pts.forEach((p, i) => m.setMatrixAt(i, pose.makeTranslation(p.x, p.y + dy, p.z))); m.renderOrder = 5; ou.add(m); });
  }
  /** Trait de charge à plat : très fin, il naît de rien et finit en petite pointe au pied de l'ennemi. */
  private pinceau([a, b, c]: THREE.Vector3[]) {
    const droit = b.clone().sub(a).normalize(), vire = c.clone().sub(b).normalize(), p0 = a.clone().addScaledVector(droit, 0.1), p1 = b.clone().addScaledVector(droit, -0.25), p2 = b.clone().addScaledVector(vire, b.distanceTo(c) - 0.36);
    const ligne = new THREE.CurvePath<THREE.Vector3>(); ligne.add(new THREE.LineCurve3(p0, p1)); ligne.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    const N = 48, pos: number[] = [], uv: number[] = [], idx: number[] = [], haut = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= N; i++) { const t = i / N, p = ligne.getPointAt(t), cote = ligne.getTangentAt(t).cross(haut).normalize().multiplyScalar(0.065);
      pos.push(p.x - cote.x, p.y + 0.004, p.z - cote.z, p.x + cote.x, p.y + 0.004, p.z + cote.z); uv.push(t, 0, t, 1); if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, this.got('pinceau', () => new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(1024, 64, traitDeCharge), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4 })));
    m.userData.jetable = true; return m;
  }
  /** Pour les tests : ce qui est montré de l'ennemi visé. */
  viseeMontree() { return this.visee && { ...this.visee, points: this.viseeGroup.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh).reduce((n, o) => Math.max(n, (o as THREE.InstancedMesh).count), 0), charge: !!this.viseeGroup.getObjectByName('charge'), traces: this.viseeGroup.children.length }; }

  // ---------- mise à jour ----------
  /** Le pion `qui` se tourne vers sa cible, puis fait son geste (à partir de `now`) ; renvoie l'attente jusqu'à l'impact. */
  private frapper(qui: { id: number; weapon: WeaponKey }, cible: number, now: number): number {
    const atk = this.figs.get(qui.id)!, tgt = this.figs.get(cible)!, kind: FxKind = qui.weapon === 'yumi' ? 'tir' : 'frappe', fo = atk.obj.getObjectByName('figurine');
    // l'archer animé tire de profil, le bras de l'arc sur le côté : on tourne le corps pour que ce bras vise la cible (Hervé, 20/12/2026)
    const vers = tgt.to, d = vers.clone().sub(atk.to), yaw = Math.atan2(d.x, d.z) - (kind === 'tir' ? (fo?.userData.shootYaw as number || 0) : 0);
    const turn = (atk.walk ? Math.max(0, atk.walk.t0 + walkMs(atk.walk) - now) : 0) + (fo && Math.abs(angleDiff(fo.rotation.y, yaw)) > 0.15 ? TURN_MS : 0); // il finit d'abord sa marche
    atk.fx = { kind, t0: now + turn }; this.fxSeen.push(kind);
    // le coup porte vers la fin du geste, pas après (Hervé, 20/12/2026 : l'impact venait un peu trop tard)
    const dur = fxDur(atk.obj, kind), hitDelay = turn + dur * HIT_AT[kind]; this.fxNeed.push({ delay: hitDelay, dur, turn });
    if (kind === 'tir') { // la flèche touche au moment où le coup porte : elle part donc un peu avant, selon la distance
      const vol = volMs(Math.hypot(d.x, d.z)); atk.fx.lacher = hitDelay - turn - vol; this.finVol();
      this.vol = { t0: now + hitDelay - vol, t1: now + hitDelay, de: qui.id, vers: vers.clone(), type: tgt.f?.type || 'soldat' }; this.volSeen.push({ de: this.vol.de, t0: this.vol.t0, t1: this.vol.t1, images: 0 });
    }
    this.fxUntil = Math.max(this.fxUntil, now + turn + dur); // son geste entier compte, pas seulement l'impact
    atk.aim = { yaw, until: now + (kind === 'tir' ? Math.max(hitDelay + 350, turn + dur) : hitDelay + 350) }; // l'archer garde la pose jusqu'au bout du geste
    this.aimSeen.push({ id: qui.id, yaw, target: cible });
    return hitDelay;
  }
  /** Gestes qui commencent plus tard dans le même échange (riposte d'un guerrier en garde) : chacun attend son heure. */
  private suites: { t: number; fait: () => void }[] = [];
  /** Dernière riposte montrée, pour les tests : l'impact du premier coup, puis celui de la riposte. */
  private riposteMontree: { par: number; sur: number; coup: number; rendu: number } | null = null;
  riposteVue() { return this.riposteMontree; }
  // ---------- coup décisif (Hervé, 26/12/2026 ; coupDecisif.ts) ----------
  private film: { c: CoupDecisif; on: boolean; rendu: boolean; /** image gardée */ garde?: boolean; frappeur: number; /** ce que les règles ont décidé depuis : montré à la fin de la scène */ v: ArenaView3D; apres: (() => void)[]; victime: number } | null = null;
  private filme = ''; private developpe: Developpe | null = null; private ventRetard = 0;
  /** Vaincus d'un coup décisif : ils restent un instant à terre, puis s'effacent. */
  private gisants: { e: FigEntry; fin: number; mats: THREE.Material[] | null }[] = [];
  /** Pour les tests : scène en cours (plan montré), et combien ont été jouées. */
  sceneVue() { return { genre: this.film?.c.genre ?? null, plan: this.film?.on ? this.film.c.plan : null, duree: this.film?.c.duree ?? 0, jouees: this.scenesJouees }; }
  private scenesJouees: string[] = [];
  /** pour les essais : impose une scène */ sceneVoulue: Scene | null = null;
  /** `fn` tout de suite, ou à la fin de la scène en cours. */
  apresScene(fn: () => void) { if (this.film) this.film.apres.push(fn); else fn(); }
  enScene() { return !!this.film; }
  /** Ce coup ouvre-t-il une scène ? Une seule par combat, entre deux figurines animées, sur grand écran. */
  private ouvrirScene(v: ArenaView3D): boolean {
    const p = this.prevActive, a = p && this.figs.get(p.id); if (!v.scenes || !p || !a?.f || !this.big || !this.visible || this.filme === v.key || v.key !== this.key || v.passage && v.passage.id === p.id || v.riposte || this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const homme = ([id, e]: [number, FigEntry]) => ({ id, owner: e.owner, type: e.f!.type }), reste = new Set(v.figs.map(f => f.id));
    const m = decisif({ frappeur: homme([p.id, a]), blesses: v.figs.filter(f => { const e = this.figs.get(f.id); return e && f.hp < e.hp; }).length, morts: [...this.figs].filter(([id, e]) => e.f && !reste.has(id) && !v.replies?.some(r => r.id === id)).map(homme), restants: v.figs });
    const e = m && this.figs.get(m.id), aa = this.animFor(a.f), av = e && this.animFor(e.f!), ca = ctlOf(a.obj), cv = e && ctlOf(e.obj); if (!e || !aa || !av || !ca || !cv) return false;
    this.filme = v.key; const n = this.g, hf = (this.extra?.userData.hf as ((x: number, z: number) => number) | undefined) || (() => ARENA_TOP), { ex, ez } = arSize(n);
    const caches: THREE.Object3D[] = [this.zoneGroup, this.markGroup, this.ordreGroup, this.repliGroup, this.viseeGroup]; this.scene.traverse(o => { if (/^grille/.test(o.name)) caches.push(o); });
    const acteur = (id: number, x: FigEntry, af: typeof aa, ctl: AnimCtl) => ({ id, obj: x.obj, to: x.to, type: corpsDe(x.f!), weapon: x.f!.weapon, af, ctl });
    const vent0 = E.WIND.uTime.value; let vent = 0;
    const c = new CoupDecisif(acteur(p.id, a, aa, ca), acteur(m.id, e, av, cv), { scene: this.scene, camera: this.camera, figures: this.figGroup, caches, obstacles: v.obs.map(k => { const [x, y] = k.split(',').map(Number); return arWorld(x, y, n); }), hauteur: hf, demi: { x: ex / 2, z: ez / 2 }, nuit: heureOn() === 'nuit',
      vent: dt => { vent += dt / 1000; E.WIND.uTime.value = vent0 + vent; if (this.eauFixe === null) EAU_TEMPS.value = vent0 + vent; } }, this.developpe ??= new Developpe(), (g, ok) => this.sceneVoulue || choisirScene(g, ok));
    this.film = { c, on: false, rendu: false, frappeur: p.id, v, apres: [], victime: m.id }; this.scenesJouees.push(c.scene);
    e.hpAt = { t0: Infinity, old: e.hp }; // ses PV ne bougent qu'à la fin
    this.tenu = true; this.montre = p.id; this.fxUntil = maintenant() + this.walkLeft() + c.duree; this.request(); return true;
  }
  /** Une image de la scène ; elle attend que l'attaquant soit arrivé. Faux : rien à montrer pour l'instant. */
  private jouerScene(now: number): boolean {
    const f = this.film; if (!f) return false;
    if (!f.on) {
      if (this.walkLeft() > 0 || [...this.figs.values()].some(e => e.walk)) return false;
      f.on = true; if (this.glide) { this.glide = null; this.showCam(this.camTo); } this.placeCam(); this.opts.onScene?.(true); this.poserPortee({ ...this.last!, reach: [] }); f.c.commencer(now); this.fxUntil = now + f.c.duree; // aucune zone montrée, ni celle du pion suivant, ni celle d'un pion survolé
      this.ecouter(true);
    }
    if (!f.c.avancer(now)) { this.finirScene(false); return false; }
    if (f.c.plan === 'retour' && !f.rendu) { f.rendu = true; this.opts.onScene?.(false); }
    this.dessiner(); this.frames++;
    if (f.c.entiere && !f.garde) { f.garde = true; const o = f.v.figs.find(x => x.id === f.frappeur)?.owner; this.opts.onEstampe?.(this.canvas, f.frappeur, !f.v.figs.some(x => x.owner !== o)); } // tout de suite après le dessin : la toile est encore pleine
    return true;
  }
  private finirScene(passe: boolean) {
    const f = this.film; if (!f) return; this.film = null; this.ecouter(false); f.c.finir(passe);
    if (f.on && !f.rendu) this.opts.onScene?.(false);
    this.ventRetard = performance.now() / 1000 - E.WIND.uTime.value; // l'herbe repart d'où elle s'était arrêtée
    const e = this.figs.get(f.victime), now = maintenant(), a = this.prevActive && this.figs.get(this.prevActive.id);
    if (e) { this.figs.delete(f.victime); if (passe) this.figGroup.remove(e.obj); else { e.obj.children.forEach(o => { if (o.name !== 'figurine') o.visible = false; }); this.gisants.push({ e, fin: now + 1100, mats: null }); } }
    if (a) { a.sig = ''; a.face = a.restYaw = f.c.cap; a.faceNext = a.aim = a.fx = undefined; }
    this.prevActive = null; this.fxUntil = now; this.tenu = false; this.montre = null; this.placeCam();
    this.update(f.v); this.opts.onImpact?.(); f.apres.forEach(fn => fn());
  }
  /** Un clic ou une touche passe la scène ; ce clic ne fait rien d'autre. */
  private passer = (ev: Event) => {
    const k = (ev as KeyboardEvent).key; if (k && !['Escape', 'Enter', ' '].includes(k)) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); if (this.guetteurs) this.finirGuet(); else this.finirScene(true);
    if (!k) { const stop = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); }; addEventListener('click', stop, { capture: true, once: true }); addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', stop, true), 60), { capture: true, once: true }); }
  };
  private ecouter(on: boolean) { for (const e of ['pointerdown', 'keydown']) if (on) addEventListener(e, this.passer, true); else removeEventListener(e, this.passer, true); }
  // ---------- embuscade vue par ceux qui attendent (choix B d'Hervé, 27/12/2026) ----------
  private guetteurs: { t0: number | null; demande: number; /** images dessinées une fois tout reçu */ images: number; caches: THREE.Object3D[]; /** réglage de la caméra à la fin */ fin: CamView; pret: () => void; tourne: () => void; fini: () => void; tournee?: boolean } | null = null;
  /** La caméra est derrière les bandits pendant que nos hommes arrivent au bout du champ, puis se relève et vient se placer de notre côté. `pret` : la première image est là ;
   *  `tourne` : la caméra part ; `fini` : au joueur. Un clic ou une touche l'écourte. Faux si elle ne peut pas se jouer (moins de mouvements, plan simple) : le combat commence tout de suite. */
  guet(pret: () => void, tourne: () => void, fini: () => void): boolean {
    if (!this.big || !this.visible || !this.last || !figurinesOn() || this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    this.guetteurs = { t0: null, demande: maintenant(), images: 0, caches: [], fin: OVERVIEW, pret, tourne, fini }; this.manual = true; this.glide = null; this.opts.onScene?.(true); this.request(); return true;
  }
  /** Pour les tests : où en est l'ouverture d'une embuscade. */
  guetVu() { const g = this.guetteurs; return g ? (g.t0 === null ? 'attente' : g.tournee ? 'tourne' : 'guet') : null; }
  /** Photos et tests : l'ouverture s'arrête à ce moment (ms) tant que ce n'est pas vidé. */ guetArret: number | null = null;
  private avancerGuet(now: number) {
    const g = this.guetteurs; if (!g) return;
    if (g.t0 === null) { // on attend les figurines et le décor, jamais plus de douze secondes
      if ((this.figurines === 'charge' || this.objets === 'charge' || !this.figurines) && now - g.demande < 12000) return;
      if (g.images++ < 2) return; // la première image complète est longue à préparer : elle ne doit pas manger le début
      g.t0 = now; this.orbYaw = this.tiltOff = 0; this.showCam(this.vueDebut()); g.fin = { x: this.pan.x, z: this.pan.z, zoom: this.zoom }; this.ecouter(true); this.arriver(now); g.pret();
    }
    // ni grille, ni vie, ni case du pion qui joue tant que la caméra n'est pas revenue
    this.effacerReperes(g);
    const t = Math.min(now - g.t0, this.guetArret ?? Infinity), k = Math.min(1, Math.max(0, t - GUET_MS) / RETOUR_MS), s = k * k * (3 - 2 * k), avance = Math.min(1, t / GUET_MS) * 0.12;
    if (k > 0 && !g.tournee) { g.tournee = true; g.tourne(); }
    this.orbYaw = GUET_VUE.yaw * (1 - s); this.tiltOff = GUET_VUE.tilt * (1 - s); this.zoom = g.fin.zoom + (GUET_VUE.zoom + avance - g.fin.zoom) * (1 - s); this.pan.set(GUET_VUE.x + (g.fin.x - GUET_VUE.x) * s, 0, GUET_VUE.z + (g.fin.z - GUET_VUE.z) * s); this.placeCam(); // elle finit exactement sur la première vue du combat
    if (k >= 1) this.finirGuet();
  }
  private effacerReperes(g: { caches: THREE.Object3D[] }) {
    const cache = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; g.caches.push(o); } };
    [this.zoneGroup, this.markGroup, this.ordreGroup, this.repliGroup, this.viseeGroup].forEach(cache);
    this.extra?.traverse(o => { if (/^(grille|socle)/.test(o.name)) cache(o); });
    this.figGroup.traverse(o => { if (o.name === 'hp' || o.name === 'embleme' || o.name.startsWith('act')) cache(o); });
  }
  /** Nos hommes entrent à pied par le bord de leur camp, l'un après l'autre. */
  private arriver(now: number) {
    const hf = (this.extra?.userData.hf as ((x: number, z: number) => number) | undefined) || (() => ARENA_TOP); let n = 0;
    this.figs.forEach(e => { if (e.owner !== 0 || !e.f) return;
      const b = arWorld(e.cell.x, e.cell.y + (e.cell.y > this.g.h / 2 ? 3 : -3), this.g), pts = [0, 1 / 3, 2 / 3].map(k => { const x = b.x + (e.to.x - b.x) * k, z = b.z + (e.to.z - b.z) * k; return new THREE.Vector3(x, Math.max(hf(x, z), ARENA_TOP - 0.1), z); });
      const retard = 250 + 280 * n++; e.obj.position.copy(pts[0]); e.walk = { pts: [...pts, e.to.clone()], t0: now + retard, step: STEP_MS, elan: ELAN_MS }; marcher(Array(3).fill(this.last!.terrain), e.f.type, STEP_MS, retard + ELAN_MS / 2); });
  }
  private finirGuet(annule = false) {
    const g = this.guetteurs; if (!g) return; this.guetteurs = null; this.ecouter(false); g.caches.forEach(o => { o.visible = true; });
    this.figs.forEach(e => { if (e.walk) { e.walk = undefined; e.obj.position.copy(e.to); } });
    this.opts.onScene?.(false); this.orbYaw = this.tiltOff = 0; this.debuter(); this.applyView();
    if (annule) return;
    if (!g.tournee) g.tourne(); g.fini();
  }
  update(v: ArenaView3D) {
    if (this.guetteurs && v.key !== this.key) this.finirGuet(true); // une autre partie commence
    this.viser(null); this.ordonner(null); this.montrerRepli(null);
    if (this.film && v.key === this.key) { this.film.v = v; return; }
    if (this.film) { this.film.apres = []; this.finirScene(true); }
    if (this.ouvrirScene(v)) return;
    this.last = v;
    // nouveau combat : on oublie tous les pions du combat précédent (sinon un pion absent du nouveau combat
    // « tombait » une seconde au début : bug vu par Hervé le 19/12/2026 ; les numéros des pions repartent de zéro à chaque combat)
    const fresh = v.key !== this.key;
    if (fresh) {
      this.key = v.key; this.debuter(); this.build(v); this.debuter();
      this.figs.forEach(e => this.figGroup.remove(e.obj)); this.figs.clear();
      this.dying.forEach(d => this.figGroup.remove(d.obj)); this.dying = [];
      [...this.partants, ...this.gisants].forEach(p => this.figGroup.remove(p.e.obj)); this.partants = []; this.gisants = [];
      this.finVol(); this.prevActive = null; this.parked = null; this.fxUntil = 0; this.montre = null; this.tenu = false; this.suites = []; this.riposteMontree = null;
    }
    const fast = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seen = new Set<number>(), now = maintenant();
    // un peu de vie (Hervé, 18/12/2026) : qui vient de frapper prend son élan, l'ennemi touché recule, celui qui tombe finit sa chute
    const hurt = v.figs.filter(f => { const e = this.figs.get(f.id); return e && f.hp < e.hp; }).map(f => f.id);
    const partis = new Map((v.replies || []).filter(r => this.figs.has(r.id)).map(r => [r.id, r])); // repliés : ils s'en vont à pied
    const gone = [...this.figs.keys()].filter(id => !v.figs.some(f => f.id === id) && !partis.has(id));
    const atk = this.prevActive && this.figs.get(this.prevActive.id), struck = [...hurt, ...gone].filter(id => atk && this.figs.get(id)?.owner !== atk.owner);
    // le défenseur ne réagit qu'une fois le geste de l'attaquant fini (Hervé, 19/12/2026 : la flèche touchait avant la fin du tir)
    // et l'attaquant se tourne d'abord vers sa cible (Hervé, 19/12/2026 : il frappait parfois de dos ou de profil)
    const hitDelay = !fast && atk && struck.length && !fresh ? this.frapper(this.prevActive!, struck[0], now) : 0;
    // quitter un ennemi (Hervé, 24/12/2026) : il frappe celui qui s'en va, qui ne se met en marche qu'après le coup
    const fuit = v.passage && !fresh && [...hurt, ...gone, ...partis.keys()].includes(v.passage.id) ? v.passage : null;
    let retard = 0; // jusqu'au dernier de ces coups
    if (fuit) {
      const lui = this.figs.get(fuit.id)!, mort = gone.includes(fuit.id);
      fuit.par.forEach((id, i) => { const e = this.figs.get(id); if (!e?.f) return;
        const d = fast ? 0 : this.frapper({ id, weapon: e.f.weapon }, fuit.id, now + i * 250) + i * 250, tir = e.f.weapon === 'yumi', dernier = i === fuit.par.length - 1;
        coup(e.f.weapon, true, fast ? 0 : d - fxDur(e.obj, tir ? 'tir' : 'frappe') * HIT_AT[tir ? 'tir' : 'frappe'], d, [{ type: lui.f?.type || 'soldat', mort: mort && dernier, recule: false }]);
        e.faceNext = { yaw: yawVers(e.to, lui.to), t0: now }; retard = Math.max(retard, d); });
    }
    // riposte (Hervé, 25/12/2026) : le guerrier en garde encaisse, puis rend le coup ; l'attaquant finit donc son geste avant d'être touché
    const rend = v.riposte && !fresh && !fast && atk && struck.includes(v.riposte.par) && [...hurt, ...gone].includes(v.riposte.sur) ? v.riposte : null, lui = rend && this.figs.get(rend.par);
    const gesteR: FxKind = lui?.f?.weapon === 'yumi' ? 'tir' : 'frappe', debutR = hitDelay + RIPOSTE_MS, rendu = lui ? debutR + fxDur(lui.obj, gesteR) * HIT_AT[gesteR] : 0;
    const quand = (id: number) => (struck.includes(id) ? hitDelay : rend?.sur === id ? rendu : fuit?.id === id ? retard : 0); // le moment où ce pion est touché
    if (!fresh && atk && struck.length) { // face à face (Hervé, 23/12/2026) : la cible se tourne vers celui qui l'attaque, et tous deux restent ainsi après le coup
      const t0 = now + (!fast && atk.walk ? Math.max(0, atk.walk.t0 + walkMs(atk.walk) - now) : 0);
      atk.faceNext = { yaw: yawVers(atk.to, this.figs.get(struck[0])!.to), t0 };
      struck.forEach(id => { const e = this.figs.get(id)!; e.faceNext = { yaw: yawVers(e.to, atk.to), t0 }; });
    }
    // la case du pion suivant ne s'allume qu'une fois l'attaque (ou la marche) du précédent finie
    const vrai = v.figs.find(f => f.active)?.id ?? null;
    this.tenu = !fast && !fresh && this.montre !== null && this.montre !== vrai && now < this.finGestes(now) && (this.figs.has(this.montre) || this.dying.some(d => d.id === this.montre)); // même tombé en quittant un ennemi
    if (!this.tenu) this.montre = vrai;
    const figs = v.figs.map(f => (f.active === (f.id === this.montre) ? f : { ...f, active: !f.active }));
    if (!fresh && atk && struck.length) { // bruitages calés sur le geste et sur l'impact
      const kind: FxKind = this.prevActive!.weapon === 'yumi' ? 'tir' : 'frappe', far = (id: number) => { return dist(this.figs.get(id)!.cell, atk.cell); };
      coup(this.prevActive!.weapon, far(struck[0]) <= 1, fast ? 0 : hitDelay - fxDur(atk.obj, kind) * HIT_AT[kind], hitDelay, struck.map(id => {
        const e = this.figs.get(id)!, n = v.figs.find(f => f.id === id);
        return { type: e.f?.type || 'soldat', mort: !n, recule: !!n && (n.x !== e.cell.x || n.y !== e.cell.y) };
      }), this.vol && !fast ? { tendre: this.vol.t0 - now - atk.fx!.lacher! * (1 - TIR.tendre), lacher: this.vol.t0 - now } : undefined);
    }
    figs.forEach(f => {
      seen.add(f.id);
      const sig = [f.type, f.owner, f.robe, f.owner ? aspectAdverse() : '', f.weapon, f.hp, f.max, f.active, f.focus, this.figFor(f) ? 'fig' + (this.animFor(f) ? 'a' : '') : this.enRoute() ? 'route' : ''].join();
      const w = arWorld(f.x, f.y, this.g), to = new THREE.Vector3(w.x, ARENA_TOP, w.z);
      let e = this.figs.get(f.id);
      if (e && e.sig !== sig) { this.figGroup.remove(e.obj); const o = this.figObj(f); o.position.copy(e.obj.position); const fo = o.getObjectByName('figurine'), fe = e.obj.getObjectByName('figurine'); if (fo && fe) fo.rotation.y = fe.rotation.y; e = { ...e, obj: o, sig }; this.figs.set(f.id, e); this.figGroup.add(o); }
      if (!e) { const o = this.figObj(f); o.position.copy(to); e = { obj: o, sig, to: to.clone(), cell: { x: f.x, y: f.y }, hp: f.hp, owner: f.owner }; this.figs.set(f.id, e); this.figGroup.add(o); }
      if (rend?.sur === f.id) { e.hpAt = { t0: now + rendu, old: e.hp }; this.fxUntil = Math.max(this.fxUntil, now + rendu + fxDur(e.obj, 'touche')); this.suites.push({ t: now + rendu, fait: () => { const x = this.figs.get(f.id); if (x) x.fx = { kind: 'touche', t0: now + rendu }; this.fxSeen.push('touche'); } }); }
      else if (!fast && f.hp < e.hp && !fresh) { e.fx = { kind: 'touche', t0: now + quand(f.id) }; this.fxSeen.push('touche'); if (struck.includes(f.id)) { this.fxGap.push(e.fx.t0 - now); this.fxGapNeed.push(hitDelay); } this.fxUntil = Math.max(this.fxUntil, e.fx.t0 + fxDur(e.obj, 'touche')); }
      // les PV ne baissent qu'à l'impact, pas avant le geste de l'attaquant (Hervé, 21/12/2026)
      if (rend?.sur !== f.id && !fast && f.hp < e.hp && !fresh && e.fx && e.fx.t0 > now) e.hpAt = { t0: e.fx.t0, old: e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : e.hp };
      if (fast || fresh) e.hpAt = undefined;
      if (e.f?.garde && !f.garde && struck.includes(f.id) && !fast) { f = { ...f, garde: true }; this.suites.push({ t: now + (rend?.par === f.id ? rendu : hitDelay), fait: () => { const x = this.figs.get(f.id); if (x?.f?.garde) { x.f = { ...x.f, garde: false }; this.request(); } } }); } // le picto reste jusqu'au coup
      e.hp = f.hp; e.f = f;
      if (e.hpAt) this.setBar(e.obj, f, e.hpAt.old);
      // un pion repoussé (kanabō) ne recule qu'au moment du coup, pas avant le geste de l'attaquant (Hervé, 20/12/2026)
      const moved = e.cell.x !== f.x || e.cell.y !== f.y;
      if (!fast && moved && struck.includes(f.id)) { e.tween = { from: e.obj.position.clone(), t0: now + hitDelay }; this.pushSeen.push({ id: f.id, delay: hitDelay }); }
      else if (!fast && moved) { // marche de case en case, tourné dans le sens de la marche (Hervé, 20/12/2026 : les pions sautaient d'une case à l'autre)
        const cells = this.trajet(v, e.cell, f, f.owner, f.course);
        const pts = [e.obj.position.clone(), ...cells.slice(1, -1).map(c => { const w = arWorld(c.x, c.y, this.g); return new THREE.Vector3(w.x, ARENA_TOP, w.z); }), to.clone()];
        const cap0 = e.obj.getObjectByName('figurine')?.rotation.y, demi = cap0 !== undefined && Math.abs(angleDiff(cap0, Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z))) > PIVOT ? PIVOT_MS : 0; // il se tourne, puis part
        const pars = (fuit?.id === f.id && retard ? retard + 260 : 0) + demi; // il encaisse le coup, puis s'éloigne
        if (pars > demi) this.passage = { par: fuit!.par, impact: now + retard, marche: now + pars };
        e.walk = { pts, t0: now + pars, step: STEP_MS, elan: ELAN_MS }; e.tween = undefined; this.walkSeen.push({ id: f.id, cells: pts.length - 1, ms: walkMs(e.walk) });
        marcher(Array(pts.length - 1).fill(v.terrain), f.type, STEP_MS, pars + ELAN_MS / 2);
      } else if (fast || (!e.walk && !e.tween)) { e.obj.position.copy(to); e.tween = undefined; e.walk = undefined; } // un recul en attente du coup survit à un nouveau dessin (Hervé, 28/12/2026 : chargé au kanabō, l'ennemi reculait avant la frappe)
      if (moved && !struck.includes(f.id)) { // fin de marche : tourné tout de suite vers l'ennemi collé à lui, sinon pose de repos
        const voisins = v.figs.filter(o => o.owner !== f.owner && dist(o, f) <= 1).map(o => { const w = arWorld(o.x, o.y, this.g); return Math.atan2(w.x - to.x, w.z - to.z); });
        const cap = e.obj.getObjectByName('figurine')?.rotation.y ?? 0; e.faceNext = undefined;
        e.face = voisins.length ? voisins.reduce((a, b) => (Math.abs(angleDiff(cap, b)) < Math.abs(angleDiff(cap, a)) ? b : a)) : undefined;
      }
      e.cell = { x: f.x, y: f.y };
      e.to = to;
    });
    [...this.figs.keys()].forEach(id => {
      if (seen.has(id)) return;
      const e = this.figs.get(id)!; this.figs.delete(id); const p = partis.get(id);
      if (p && !fast && !fresh) { const d = fuit?.id === id ? quand(id) : 0; if (d) { e.fx = { kind: 'touche', t0: now + d }; this.fxSeen.push('touche'); } this.partir(id, e, p.bord, now, d ? d + 260 : 0); return; }
      if (!fast && !fresh) { // tombé au combat : il finit sa chute, puis disparaît
        const t0 = now + quand(id);
        e.obj.traverse(o => { if (o.name === 'wpn' || ((o.name === 'hp' || o.name === 'embleme') && t0 <= now)) o.visible = false; }); // barre de PV jusqu'à l'impact
        if (t0 > now && e.f) this.setBar(e.obj, e.f, e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : e.hp);
        this.dying.push({ obj: e.obj, fx: { kind: 'mort', t0 }, avant: rend?.sur === id ? e.fx : undefined, id, aim: e.aim && !e.aim.faced ? e.aim.yaw : e.faceNext?.yaw, aimT0: e.aim && !e.aim.faced ? 0 : e.faceNext?.t0, hp: e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : e.hp }); this.fxSeen.push('mort'); if (struck.includes(id)) { this.fxGap.push(t0 - now); this.fxGapNeed.push(hitDelay); } this.fxUntil = Math.max(this.fxUntil, t0 + fxDur(e.obj, 'mort'));
      } else this.figGroup.remove(e.obj);
    });
    if (rend && lui) {
      this.riposteMontree = { par: rend.par, sur: rend.sur, coup: now + hitDelay, rendu: now + rendu }; this.fxUntil = Math.max(this.fxUntil, now + debutR + fxDur(lui.obj, gesteR));
      const mort = gone.includes(rend.sur), arme = lui.f!.weapon, type = atk!.f?.type || 'soldat';
      this.suites.push({ t: now + debutR, fait: () => { const x = this.figs.get(rend.par); if (!x) return; const d = rendu - debutR;
        x.fx = { kind: gesteR, t0: now + debutR, ...(gesteR === 'tir' ? { lacher: d } : {}) }; this.fxSeen.push(gesteR); coup(arme, true, 0, d, [{ type, mort, recule: false }]); } });
    }
    if (fast) this.finVol();
    if (fast) { this.dying.forEach(d => this.figGroup.remove(d.obj)); this.dying = []; }
    // frise et fiche montrent les PV d'avant le coup en attendant l'arène : sans coup en attente, elles se remettent à jour tout de suite
    if (!fast && (hurt.length || gone.length) && !fresh && ![...this.figs.values()].some(e => e.hpAt) && !this.dying.some(d => d.fx.t0 > now)) this.opts.onImpact?.();
    const act = v.figs.find(f => f.active);
    if (act && act.type === 'cavalier' && this.prevActive?.id !== act.id && !fresh && Math.random() < 0.3) jouer('A19', { dans: hitDelay + 900 }); // son cheval s'ébroue de temps en temps
    this.prevActive = act ? { id: act.id, weapon: act.weapon } : null;
    // figurines tournées vers le milieu des ennemis encore debout, un peu vers la caméra
    v.figs.forEach(f => {
      const o = this.figs.get(f.id)?.obj.getObjectByName('figurine'); if (!o) return;
      const foes = v.figs.filter(e => e.owner !== f.owner); if (!foes.length) return;
      const me = arWorld(f.x, f.y, this.g), c = foes.reduce((a, e) => { const w = arWorld(e.x, e.y, this.g); return { x: a.x + w.x / foes.length, z: a.z + w.z / foes.length }; }, { x: 0, z: 0 });
      const dx = c.x - me.x, dz = c.z - me.z, l = Math.hypot(dx, dz) || 1;
      // un peu tournées vers la caméra (vue de 3/4 plutôt que de profil), sauf le cavalier : toujours de profil, vers la gauche ou la droite,
      // sinon son cheval, de biais ou vers le fond, déborde sur le bord de la case et cache sa barre de PV
      // figurine animée aussi de profil : au repos, son sabre pointe devant elle et cachait sa barre de PV (nodachi, e2e du 18/12/2026)
      const long = ((o.getObjectByName('base') || o.getObjectByName('anneau'))?.scale.z || 1) > 1 || !!o.userData.animated;
      const e = this.figs.get(f.id)!, first = e.restYaw === undefined;
      if (e.faceNext && (fast || e.faceNext.t0 <= now)) { e.face = e.faceNext.yaw; e.faceNext = undefined; }
      e.restYaw = e.face !== undefined ? e.face : long ? (Math.abs(dx) > 0.01 ? Math.sign(dx) : f.owner === 0 ? 1 : -1) * Math.PI / 2 : Math.atan2(dx / l, dz / l + FACE_CAM);
      if (first || fast) { o.rotation.y = e.aim && !fast ? e.aim.yaw : e.restYaw; if (fast) e.aim = undefined; }
    });

    this.poserPortee(v);
    this.follow(v, now, fast);
    this.refreshHover();
    this.request();
  }
  // ---------- quadrillage (Hervé, 22/12/2026) : presque effacé au repos, la zone de déplacement est cernée d'or d'un seul trait ----------
  /** Remplissage d'une case entière, à plat. */
  private caseGeo(k = 1) {
    return this.got('case' + k, () => new THREE.ShapeGeometry(new THREE.Shape(arCoins(k).map(p => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2));
  }
  /** Cadre d'une case, à plat, entre deux tailles (1 = le bord de la case). */
  private cadreGeo(dedans: number, dehors: number) {
    return this.got('cadre' + dedans + dehors, () => { const plan = (k: number) => arCoins(k).map(p => new THREE.Vector2(p.x, -p.z)), s = new THREE.Shape(plan(dehors)); s.holes.push(new THREE.Path(plan(dedans))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); });
  }
  /** La case du pion qui joue bat lentement ; fixe et pleine quand le joueur demande moins de mouvements. */
  private respirer() {
    const calme = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches, k = calme ? 1 : souffle(performance.now());
    const m = (nom: string) => this.cache.get('mat' + nom) as THREE.MeshBasicMaterial | undefined, or = m('act'), trait = m('act-trait');
    if (or) or.opacity = 0.15 + 0.5 * k; if (trait) trait.color.set(0xe0a020).lerp(CLAIR, k);
  }
  private voile(nom: string, color: number, opacity: number) {
    return this.got('voile' + nom + opacity, () => new THREE.MeshBasicMaterial({ fog: false, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  }
  /** Bords d'un groupe de cases, chacun une seule fois ; `n` = 2 entre deux cases du groupe, 1 sur son pourtour. */
  private bords(cells: { x: number; y: number }[]) {
    const coins = arCoins(), out = new Map<string, { a: { x: number; z: number }; b: { x: number; z: number }; n: number }>();
    const k = (p: { x: number; z: number }) => Math.round(p.x * 50) + ',' + Math.round(p.z * 50);
    cells.forEach(c => { const w = arWorld(c.x, c.y, this.g);
      coins.forEach((p, i) => { const q = coins[(i + 1) % 6], a = { x: w.x + p.x, z: w.z + p.z }, b = { x: w.x + q.x, z: w.z + q.z }, id = [k(a), k(b)].sort().join('|'), o = out.get(id);
        if (o) o.n++; else out.set(id, { a, b, n: 1 }); }); });
    return [...out.values()];
  }
  /** Traits posés sur le sol, qui suivent son relief. */
  private traits(nom: string, L: { a: { x: number; z: number }; b: { x: number; z: number } }[], width: number, color: number, opacity: number, lift: number, order: number) {
    const hf = (this.extra?.userData.hf as ((x: number, z: number) => number) | undefined) || (() => ARENA_TOP), bag = new Bag();
    L.forEach(l => drape(bag, l.a, l.b, width, hf, lift, color));
    // forceSinglePass, comme tout ce qui est à plat ici : sinon three.js dessine deux fois ce qui est transparent et visible des deux côtés
    const m = bag.mesh(this.got('trait' + nom + opacity, () => new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide, forceSinglePass: true, vertexColors: true, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })), false);
    if (m) { m.name = nom; m.renderOrder = order; m.receiveShadow = false; }
    return m;
  }
  /** Au repos : trait à peine visible et courtes marques aux coins, claires sur les sols sombres ; lavis d'encre sous chaque obstacle. */
  private poserGrille(v: ArenaView3D) {
    const cells: { x: number; y: number }[] = []; for (let x = 0; x < v.w; x++) for (let y = 0; y < v.h; y++) cells.push({ x, y });
    const B = this.bords(cells), wet = v.terrain === 'riziere', sombre = wet, col = sombre ? 0xe6dcc0 : 0x1c1a14, lift = wet ? 0.07 : 0.012, nom = sombre ? 'grille-claire' : 'grille';
    const T = 0.13 / AR_COIN, pt = (a: { x: number; z: number }, b: { x: number; z: number }, t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    const marques = B.flatMap(({ a, b }) => [{ a, b: pt(a, b, T) }, { a: pt(a, b, 1 - T), b }]);
    [this.traits(nom, B, 0.02, col, sombre ? 0.13 : 0.16, lift, 2), this.traits(nom, marques, 0.034, col, sombre ? 0.5 : 0.62, lift, 2)].forEach(m => m && this.extra!.add(m));
    if (v.obs.length) { // un seul dessin pour toutes les taches
      const m = new THREE.InstancedMesh(this.caseGeo(0.97), this.voile('obstacle', 0x14110d, sombre ? 0.5 : 0.34), v.obs.length), pose = new THREE.Matrix4();
      v.obs.forEach((k, i) => { const [x, y] = k.split(',').map(Number), w = arWorld(x, y, this.g); m.setMatrixAt(i, pose.makeTranslation(w.x, ARENA_TOP + lift * 0.9 + 0.002, w.z)); });
      m.name = 'socle'; m.raycast = () => {}; m.renderOrder = 2; this.extra!.add(m); }
  }
  /** Cases posées une à une (choix B d'Hervé, 26/12/2026, contre un lavis d'un seul tenant et un contour au pinceau : les zones se perdaient sur la neige) :
   *  chaque hexagone un peu rentré, voilé, cerné d'un trait d'encre doublé d'un trait clair : l'un ou l'autre se lit sur tout sol, la nuit et en noir et blanc. Un seul dessin par zone. */
  private casesPosees(nom: string, cells: { x: number; y: number }[], camp: keyof typeof ZONES, force: number, lift: number, order: number) {
    const z = ZONES[camp], pos: number[] = [], col: number[] = [], bandes: [number, number, number, number][] = [[0, 0.86, z.fond, z.voile], [0.86, 0.9, z.encre, 0.62], [0.84, 0.865, z.clair, 0.85]];
    cells.forEach(q => { const w = arWorld(q.x, q.y, this.g), y = ARENA_TOP + lift;
      bandes.forEach(([k0, k1, color, opacity]) => { const c = new THREE.Color(color), A = arCoins(k0), B = arCoins(k1);
        for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, quad = k0 ? [A[i], B[i], B[j], A[i], B[j], A[j]] : [{ x: 0, z: 0 }, B[i], B[j]];
          quad.forEach(p => { pos.push(w.x + p.x, y, w.z + p.z); col.push(c.r, c.g, c.b, opacity * force); }); } }); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    const m = new THREE.Mesh(geo, this.got('cases-posees', () => new THREE.MeshBasicMaterial({ fog: false, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -3 })));
    m.name = nom; m.userData.camp = camp; m.raycast = () => {}; m.renderOrder = order; return m;
  }
  /** L'herbe des cases montrées se couche et prend leur teinte, sinon ses brins couvriraient la zone ; elle est foulée sous le pion qui joue et sombre autour d'un obstacle. */
  private teindreHerbes(v: ArenaView3D) {
    const n = (c: { x: number; y: number }) => c.x * v.h + c.y, T = E.TEINTE_CASE.value, P = E.COUCHE_CASE.value; if (v.w * v.h > T.length) return;
    T.forEach(t => t.set(0, 0, 0, 0)); P.fill(0);
    v.obs.forEach(k => { const [x, y] = k.split(',').map(Number); T[n({ x, y })].set(0.02, 0.02, 0.015, 0.45); });
    const zone = (cells: { x: number; y: number }[], camp: keyof typeof ZONES, force: number) => { const c = new THREE.Color(ZONES[camp].fond);
      cells.forEach(q => { T[n(q)].set(c.r, c.g, c.b, ZONES[camp].voile * force); P[n(q)] = Math.max(P[n(q)], force > 0.6 ? 0.75 : 0.4); }); };
    if (v.reach.length) zone(v.reach, 'moi', this.zoneAdv ? PALE : 1);
    if (this.zoneAdv) zone([...this.zoneAdv.cases, this.zoneAdv], this.zoneAdv.owner ? 'ennemi' : 'allie', 1);
    const act = v.figs.find(f => f.active); if (act) P[n(act)] = Math.max(P[n(act)], 0.8);
  }
  /** L'herbe s'écarte autour des pions (`PAS` sert au plateau quand c'est lui qu'on voit). */
  private fouler() { const l = [...this.figs.values()]; E.PAS.value.forEach((p, i) => { const e = l[i]; if (e) p.set(e.obj.position.x, e.obj.position.z, 0.34, 0.22); else p.set(0, 0, 1, 0); }); }
  /** Sol sombre : la nuit, ou l'eau du marais. */
  private solSombre() { return heureOn() === 'nuit' || this.last?.terrain === 'riziere'; }
  private vider(g: THREE.Group) { g.children.forEach(o => (o as THREE.Mesh).geometry.dispose()); g.clear(); }
  /** Cases où le pion qui joue peut aller, la sienne comprise ; l'or est réservé à sa case (Hervé, 23/12/2026). Plus pâles tant qu'on regarde la zone d'un autre guerrier. */
  private poserPortee(v: ArenaView3D) {
    this.vider(this.markGroup); this.teindreHerbes(v); if (!v.reach.length) return;
    const act = v.figs.find(f => f.active), m = this.casesPosees('veil', [...v.reach, ...(act ? [act] : [])], 'moi', this.zoneAdv ? PALE : 1, v.terrain === 'riziere' ? 0.08 : 0.024, 3);
    m.userData.cells = v.reach.map(c => c.x + ',' + c.y); this.markGroup.add(m);
  }
  // ---------- l'ordre et le repli (Hervé, 25/12/2026) ----------
  private ordres: { ids: number[]; vise: number | null } | null = null;
  /** Le taishō choisit l'allié qui jouera tout de suite : la case de chacun est cernée de clair, l'éventail se pose au-dessus de celui que la souris désigne */
  ordonner(z: { ids: number[]; vise: number | null } | null) {
    if (JSON.stringify(z) === JSON.stringify(this.ordres)) return;
    this.ordres = z; this.ordreGroup.clear();
    z?.ids.forEach(id => { const e = this.figs.get(id); if (!e) return;
      const fort = z.vise === id; [['encre', fort ? 0.82 : 0.88, 1.02, 0x1a120a, 0.75, 0], ['trait', fort ? 0.86 : 0.92, 0.98, 0xfff6da, 1, 0.003]].forEach(([nom, a, b, color, opacity, dy]) => {
        const m = new THREE.Mesh(this.cadreGeo(a as number, b as number), this.voile('ordre' + nom, color as number, opacity as number)); m.position.copy(e.to); m.position.y = ARENA_TOP + (this.last?.terrain === 'riziere' ? 0.09 : 0.036) + (dy as number); m.renderOrder = 5; m.raycast = () => {}; this.ordreGroup.add(m); }); });
    this.refreshHover(); this.request();
  }
  private repliVu: string[] = [];
  /** Le bord du camp par où un homme peut se replier : le sol s'éclaire au-dehors, et le chemin du pion s'il peut sortir ce tour-ci. */
  montrerRepli(z: { id: number; bord: number; sortie: { x: number; y: number } | null } | null) {
    if (!z && !this.repliVu.length) return;
    this.repliGroup.children.forEach(o => { if (o.name === 'bord-camp') (o as THREE.Mesh).geometry.dispose(); }); this.repliGroup.clear(); this.repliVu = []; this.request();
    const v = this.last, e = z && this.figs.get(z.id); if (!z || !v || !e?.f) return;
    const hf = (this.extra?.userData.hf as ((x: number, z: number) => number) | undefined) || (() => ARENA_TOP), sens = z.bord ? 1 : -1, pos: number[] = [], col: number[] = [], N = 10, LOIN = 2.6;
    const force = this.solSombre() ? 0.5 : 0.8, o = arWorld(0, 0, this.g), long = arWorld(0, 1, this.g), large = arWorld(2, 0, this.g);
    /** Point à `y` rangées dans la longueur et `dx` rangée de côté, depuis la case du bord de la rangée x. */
    const P = (x: number, y: number, dx = 0) => { const c = arWorld(x, z.bord, this.g), k = y - z.bord; return { x: c.x + (long.x - o.x) * k + (large.x - o.x) / 2 * dx, z: c.z + (long.z - o.z) * k + (large.z - o.z) / 2 * dx }; };
    const large2 = v.w + 1, // d'un seul tenant, fondu sur les côtés et vers le dehors
      fondu = (t: number) => Math.min(1, Math.min(t, large2 - t) / 1.2);
    for (let x = 0; x < large2; x++) for (let i = 0; i < N; i++) {
      const q: [number, number][] = [[i, x], [i, x + 1], [i + 1, x + 1], [i, x], [i + 1, x + 1], [i + 1, x]];
      q.forEach(([n, t]) => { const k = n / N, u = 0.35 + (LOIN - 0.35) * k, m = P(0, z.bord + sens * u, t - 1); pos.push(m.x, Math.max(ARENA_TOP, hf(m.x, m.z)) + 0.07, m.z); col.push(1, 0.92, 0.68, force * fondu(t) * Math.min(1, k * 4) * (1 - k) ** 1.4); });
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    const m = new THREE.Mesh(geo, this.got('bord-camp', () => new THREE.MeshBasicMaterial({ fog: false, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }))); m.name = 'bord-camp'; m.renderOrder = 3.2; m.raycast = () => {}; this.repliGroup.add(m);
    this.repliVu = ['bord'];
    if (!z.sortie) return;
    const y = ARENA_TOP + (v.terrain === 'riziere' ? 0.09 : 0.036), cells = this.trajet(v, e.f, z.sortie, e.f.owner).map(c => { const w = arWorld(c.x, c.y, this.g); return new THREE.Vector3(w.x, y, w.z); }), dehors = P(z.sortie.x, z.bord + sens * 1.5);
    this.pointille([...cells, new THREE.Vector3(dehors.x, Math.max(y, hf(dehors.x, dehors.z) + 0.09), dehors.z)], this.repliGroup, 0); this.repliVu.push('chemin');
  }
  /** Pour les tests : ce que montrent l'ordre et le repli, et ceux qui sont en train de sortir à pied. */
  ordreRepli() { return { ordres: this.ordres, repli: this.repliVu, partants: this.partants.map(p => p.id) }; }
  /** Pions repliés, en marche vers le dehors ; ils s'effacent au bout. */
  private partants: { id: number; e: FigEntry; fin: number; mats: THREE.Material[] | null }[] = [];
  private partir(id: number, e: FigEntry, bord: number, now: number, retard: number) {
    e.obj.traverse(o => { if (['wpn', 'hp', 'embleme'].includes(o.name) || o.name.startsWith('act')) o.visible = false; });
    const a = arWorld(e.cell.x, e.cell.y, this.g), b = arWorld(e.cell.x, e.cell.y + (bord ? 3 : -3), this.g), hf = (this.extra?.userData.hf as ((x: number, z: number) => number) | undefined) || (() => ARENA_TOP);
    const pts = [e.obj.position.clone(), ...[1 / 3, 2 / 3, 1].map(k => { const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; return new THREE.Vector3(x, Math.max(hf(x, z), ARENA_TOP - 0.1), z); })];
    e.walk = { pts, t0: now + retard, step: STEP_MS, elan: ELAN_MS }; e.to = pts[3]; e.aim = e.faceNext = e.tween = undefined;
    marcher(Array(3).fill(this.last!.terrain), e.f!.type, STEP_MS, retard + ELAN_MS / 2);
    this.partants.push({ id, e, fin: now + retard + walkMs(e.walk), mats: null }); this.fxUntil = Math.max(this.fxUntil, now + retard + STEP_MS * 1.5); // le suivant n'attend pas qu'il ait disparu
  }
  /** S'efface en marchant : ses matières sont copiées, celles des autres figurines ne changent pas. */
  private fondre(p: { e: FigEntry; mats: THREE.Material[] | null }, k: number) {
    if (!p.mats) { const mats: THREE.Material[] = p.mats = []; p.e.obj.traverse(o => { const x = o as THREE.Mesh; if (!x.isMesh || !x.visible) return; x.castShadow = false;
      const copie = (m: THREE.Material) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.transparent = true; c.userData.plein = m.opacity; mats.push(c); return c; };
      x.material = Array.isArray(x.material) ? x.material.map(copie) : copie(x.material); }); }
    p.mats.forEach(m => { m.opacity = (m.userData.plein as number) * k; });
  }
  private zoneAdv: { id: number; owner: Player; x: number; y: number; cases: { x: number; y: number }[] } | null = null;
  /** Où un guerrier survolé peut aller, allié ou adversaire (Hervé, 24 puis 26/12/2026). La caméra ne bouge pas. `null` : plus rien. */
  zoneAutre(z: { id: number; owner: Player; x: number; y: number; cases: { x: number; y: number }[] } | null) {
    if (!z && !this.zoneAdv) return;
    this.vider(this.zoneGroup); this.request(); this.zoneAdv = z;
    if (this.last) this.poserPortee(this.last);
    if (z) this.zoneGroup.add(this.casesPosees('veil-autre', [...z.cases, z], z.owner ? 'ennemi' : 'allie', 1, this.last?.terrain === 'riziere' ? 0.084 : 0.028, 3.5));
  }
  /** Pour les tests : dernier coup reçu en quittant un ennemi (instants de l'impact et du départ). */
  private passage: { par: number[]; impact: number; marche: number } | null = null;
  passageVu() { return this.passage; }
  /** Case sous la souris, même derrière un pion. */
  caseSous(x: number, y: number) {
    this.scene.updateMatrixWorld(); const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
    const t = this.ray.intersectObject(this.proxy, false)[0]; return t ? arCell(t.point.x, t.point.z, this.g) : null;
  }
  /** Pion en train de marcher : sa zone n'est montrée qu'une fois arrivé. */
  enMarche(id: number) { return !!this.figs.get(id)?.walk; }
  /** Pour les tests : guerrier survolé dont la zone est montrée. */
  zoneMontree() { return this.zoneAdv && { id: this.zoneAdv.id, camp: this.zoneGroup.children[0]?.userData.camp as string, cases: this.zoneAdv.cases.map(c => c.x + ',' + c.y), traits: this.zoneGroup.children.length - 1 }; }
  /** Pour les tests : zone de déplacement montrée (cases voilées) et transparence éventuelle des pions (aucune, Hervé, 22/12/2026). */
  zone() {
    return { cases: this.markGroup.children.flatMap(o => o.name === 'veil' ? o.userData.cells as string[] : []), autres: this.markGroup.children.filter(o => o.name !== 'veil').length };
  }

  /** Pour les tests : pions dont la case respire, et force de l'or dessiné (0,15 à 0,65). */
  tour() { return { cases: [...this.figs].filter(([, e]) => ['act', 'act-encre', 'act-trait'].every(n => e.obj.getObjectByName(n))).map(([id]) => id), or: (this.cache.get('matact') as THREE.MeshBasicMaterial | undefined)?.opacity ?? 0 }; }

  // ---------- rendu à la demande ----------
  private request() { this.dirty = true; if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }
  private frame() {
    // une seule image en attente : un appel direct (tests) annule celle déjà demandée, sinon chaque appel en ajoutait une
    // et elles partaient toutes ensemble à l'image suivante (navigateur figé, partie complète bloquée sur GitHub le 21/12/2026)
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    const now = maintenant();
    if (this.jouerScene(now)) { this.raf = requestAnimationFrame(() => this.frame()); return; }
    let moving = !!this.film || !!this.guetteurs; this.avancerGuet(now);
    // respiration au repos sur PC (figurines), à cadence réduite ; rien quand le joueur demande moins de mouvements
    const calm = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reel = performance.now(); // le vent et l'eau gardent leur rythme quand le combat automatique est accéléré
    const breathe = this.big && !calm && this.visible, idleTick = breathe && reel - this.idleAt >= 1000 / IDLE_FPS;
    if (this.glide) { // caméra en route vers le pion qui joue
      const { from, t0, dur } = this.glide, k = (now - t0) / dur;
      if (k >= 1) { this.glide = null; this.showCam(this.camTo); this.applyView(); } else { moving = true; if (k > 0) { this.showCam(camAt(from, this.camTo, k)); this.applyView(); } }
    }
    if (this.suites.length) { moving = true; const la = this.suites.filter(s => now >= s.t); if (la.length) { this.suites = this.suites.filter(s => now < s.t); la.forEach(s => s.fait()); this.dirty = true; } }
    this.partants = this.partants.filter(p => { if (now < p.fin) { const k = (p.fin - now) / 500; if (k < 1) this.fondre(p, k); return true; } this.figGroup.remove(p.e.obj); p.mats?.forEach(m => m.dispose()); this.dirty = true; return false; });
    [...this.figs, ...this.partants.map(p => [p.id, p.e] as const)].forEach(([id, e]) => {
      if (e.hpAt) { if (now >= e.hpAt.t0) { e.hpAt = undefined; if (e.f) this.setBar(e.obj, e.f, e.f.hp); this.dirty = true; this.opts.onImpact?.(); } else moving = true; }
      let walk: number | null = null;
      let heading: number | null = null, turnDir: 'L' | 'R' | null = null;
      let chemin = 0, longueur = 0, recule = false;
      if (e.walk && now < e.walk.t0) { moving = true; if (now >= e.walk.t0 - PIVOT_MS) heading = walkAt(e.walk, e.walk.t0).yaw; } // il attend le coup de l'ennemi qu'il quitte, ou se tourne avant de partir
      else if (e.walk) {
        const w = walkAt(e.walk, now); e.obj.position.set(w.pos.x, w.pos.y, w.pos.z);
        if (!e.obj.getObjectByName('corps')) e.obj.position.y += Math.sin(Math.PI * w.cell) * 0.12; // pion en bois : un petit bond par case
        if (w.done) { e.obj.position.copy(e.to); e.walk = undefined; } else { moving = true; walk = w.steps / 2; heading = w.yaw; chemin = w.steps * AR_CASE; longueur = (e.walk.pts.length - 1) * AR_CASE; }
      }
      if (e.tween && now < e.tween.t0) { e.obj.position.copy(e.tween.from); moving = true; } // recul en attente du coup
      else if (e.tween) {
        const k = Math.min(1, (now - e.tween.t0) / 320), s = k * k * (3 - 2 * k);
        e.obj.position.lerpVectors(e.tween.from, e.to, s); e.obj.position.y += Math.sin(Math.PI * k) * (e.obj.getObjectByName('corps') ? 0.06 : 0.25);
        if (k >= 1) { e.obj.position.copy(e.to); e.tween = undefined; } else { moving = true; walk = k; recule = true; }
      }
      const fo = e.obj.getObjectByName('figurine');
      if (e.faceNext) { moving = true; if (now >= e.faceNext.t0) { e.face = e.restYaw = e.faceNext.yaw; e.faceNext = undefined; } } // l'attaquant est arrivé : on se fait face
      if (fo && e.restYaw !== undefined) { // se tourne en douceur vers sa cible pour le coup, puis reste face à elle
        // tourné vers sa cible ? vérifié avant d'abandonner la visée : sur une machine très lente (CI, 21/12/2026), une seule image
        // tourne le pion d'un coup et la suivante arrive plus de 2 s après, la visée était abandonnée avant d'être notée
        if (e.aim && !e.aim.faced && heading === null && Math.abs(angleDiff(fo.rotation.y, e.aim.yaw)) < 0.05) { e.aim.faced = true; this.aimFaced.push(id); }
        // l'abandon au bout de 2 s ne compte qu'après quelques images : la première image après le coup pouvait arriver plus de 2 s après lui,
        // la visée sautait avant que le pion ait pu se tourner (CI, 21/12/2026)
        if (e.aim) e.aim.frames = (e.aim.frames || 0) + 1;
        if (e.aim && now > e.aim.until && (e.aim.faced || (now > e.aim.until + 2000 && e.aim.frames! > 3))) e.aim = undefined;
        const want = e.aim && heading === null ? e.aim.yaw : heading ?? e.restYaw, dy = angleDiff(fo.rotation.y, want);
        if (heading !== null && Math.abs(dy) < 0.1 && !this.walkFaced.includes(id)) this.walkFaced.push(id);
        if (e.aim && Math.abs(dy) < 0.05 && !e.aim.faced) { e.aim.faced = true; this.aimFaced.push(id); }
        if (Math.abs(dy) > 1e-3) { fo.rotation.y = turnToward(fo.rotation.y, want, Math.PI / TURN_MS * Math.max(16, now - (this.lastFrame || now))); moving = true; }
        if (walk === null && Math.abs(dy) > TURN_STEPS) turnDir = dy > 0 ? 'L' : 'R'; // se tourne sur place : le cheval fait quelques pas
      }
      const p = animPart(e.obj); if (!p) return;
      const ctl = ctlOf(e.obj);
      if (ctl) { // figurine animée (Meshy) : vrais gestes (coup, tir, coup reçu) à la place des mouvements d'ensemble
        const marche = walk !== null && !recule; // repoussé, il ne marche pas : il glisse sous le coup
        ctl.loop(marche ? 'prudent' : e.f?.garde ? 'garde' : 'idle'); if (marche) ctl.avancer(chemin, longueur);
        if (e.fx && e.fxOn !== e.fx && !marche) { e.fxOn = e.fx; ctl.play(e.fx.kind === 'touche' && e.f?.garde ? 'garde' : FX_ROLE[e.fx.kind], Math.max(0, e.fx.t0 - now), e.fx.lacher); } // en garde, il pare
        if (turnDir) ctl.turn(turnDir);
        if (e.fx || walk !== null || idleTick || e.wasWalking || ctl.horse() === 'turn') { const on = ctl.update(now) || (!!e.fx && (now < e.fx.t0 || e.fxOn !== e.fx)); if (on) moving = true; else e.fx = undefined; }
        e.wasWalking = walk !== null;
      } else if (e.fx || walk !== null || idleTick || e.wasWalking) { const on = pose(p, now, id * 1.7, breathe && !!e.obj.getObjectByName('corps'), e.fx, walk); if (on) moving = true; else e.fx = undefined; e.wasWalking = walk !== null; }
    });
    this.gisants = this.gisants.filter(p => { moving = true; if (now < p.fin) { const k = (p.fin - now) / 600; if (k < 1) this.fondre(p, k); return true; } this.figGroup.remove(p.e.obj); p.mats?.forEach(m => m.dispose()); return false; });
    this.dying = this.dying.filter(d => {
      if (now >= d.fx.t0) { const hb = d.obj.getObjectByName('hp'); if (hb?.visible) { hb.visible = false; const em = d.obj.getObjectByName('embleme'); if (em) em.visible = false; this.dirty = true; this.opts.onImpact?.(); } }
      // l'attaquant abattu par la riposte avant d'avoir pu se tourner (machine lente, GitHub, 23/12/2026) finit de faire face à sa cible en tombant
      const fo = d.aim !== undefined && now >= (d.aimT0 || 0) && d.obj.getObjectByName('figurine');
      if (fo) {
        fo.rotation.y = turnToward(fo.rotation.y, d.aim!, Math.PI / TURN_MS * Math.max(16, now - (this.lastFrame || now)));
        if (Math.abs(angleDiff(fo.rotation.y, d.aim!)) < 0.05) { d.aim = undefined; this.aimFaced.push(d.id!); }
      }
      const ctl = ctlOf(d.obj);
      if (ctl) { // figurine animée : elle joue sa chute, reste un instant à terre, puis disparaît
        if (d.avant) { ctl.play(FX_ROLE[d.avant.kind], Math.max(0, d.avant.t0 - now), d.avant.lacher); d.avant = undefined; d.attend = true; } // abattu par la riposte : il finit d'abord son coup
        if (!d.on && (!d.attend || now >= d.fx.t0)) { d.on = true; ctl.play('death', Math.max(0, d.fx.t0 - now)); }
        if (ctl.update(now) || now < d.fx.t0 + 400 || now - ctl.started < 1000 * 1.5 + 500 + Math.max(0, d.fx.t0 - ctl.started)) { moving = true; return true; }
      } else { const p = animPart(d.obj); if (p && pose(p, now, 0, false, d.fx, null)) { moving = true; return true; } }
      this.figGroup.remove(d.obj); this.dirty = true; return false; });
    if (this.volerFleche(now)) moving = true;
    if (idleTick) { this.idleAt = reel; E.WIND.uTime.value = reel / 1000 - this.ventRetard; if (this.eauFixe === null) EAU_TEMPS.value = reel / 1000 - this.ventRetard; } // herbes hautes au vent (arène de plaine)
    if (this.tenu) { if (now < this.finGestes(now)) moving = true; else { this.tenu = false; this.dying.forEach(d => d.obj.traverse(o => { if (o.name.startsWith('act')) o.visible = false; })); this.opts.onImpact?.(); } } // gestes finis : l'écran se redessine, la lumière passe au suivant
    this.lastFrame = now;
    if (this.visible) noterImage(reel, moving);
    if ((this.dirty || moving || idleTick) && this.visible) { this.dessiner(); this.frames++; if (this.mouse) this.refreshHover(); }
    this.dirty = false;
    if (moving) this.raf = requestAnimationFrame(() => this.frame());
    else if (breathe && (this.figs.size || !!this.extra?.getObjectByName('herbesHautes') || !!this.extra?.getObjectByName('eau')?.userData.eau)) this.raf = requestAnimationFrame(() => this.frame());
  }
  /** La flèche en l'air : un trait rapide, de la corde au corps de la cible ; vrai tant qu'elle vole ou va partir. */
  private volerFleche(now: number) {
    const v = this.vol; if (!v) return false;
    if (now >= v.t1) { this.finVol(); this.dirty = true; return false; }
    if (now < v.t0) return true;
    if (!v.obj) {
      const tireur = this.figs.get(v.de)?.obj || this.dying.find(d => d.id === v.de)?.obj, corde = tireur?.getObjectByName('fleche');
      v.obj = new THREE.Group(); v.obj.name = 'vol'; v.obj.add(fleche(), trainee()); v.depart = new THREE.Vector3(); let k = FIG_H * ARENA_FIG;
      if (tireur) { // d'où elle était posée sur la corde ; pion sans squelette : à hauteur d'épaule
        tireur.updateMatrixWorld(true);
        if (corde && ctlOf(tireur)) { corde.getWorldPosition(v.depart); k = corde.getWorldScale(new THREE.Vector3()).x; } else v.depart.copy(tireur.position).y += FIG_H * ARENA_FIG * 0.7;
      }
      v.obj.children[0].scale.set(k * EN_VOL, k * EN_VOL, k); this.scene.add(v.obj);
    }
    // elle s'arrête au corps de la cible, un peu avant son milieu
    const a = v.depart!, b = v.vers.clone(); b.y += FIG_H * ARENA_FIG * (v.type === 'cavalier' ? 0.8 : 0.6);
    const dir = b.clone().sub(a), k = v.obj.children[0].scale.z, long = Math.max(0.05, dir.length() - FLECHE * k - 0.1); dir.normalize();
    const u = (now - v.t0) / (v.t1 - v.t0), fait = long * u;
    v.obj.position.copy(a).addScaledVector(dir, fait); v.obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    v.obj.children[1].scale.set(k, k, Math.max(0.01, Math.min(fait, 1.4))); // la traînée ne remonte jamais plus loin que la corde
    this.volSeen[this.volSeen.length - 1].images++;
    return true;
  }
  private finVol() {
    if (this.vol?.obj) { this.scene.remove(this.vol.obj); this.vol.obj.children[1].children.forEach(o => { const t = o as THREE.Mesh; t.geometry.dispose(); (t.material as THREE.Material).dispose(); }); }
    this.vol = null;
  }
  renderNow() { this.dessiner(); this.frames++; }
  /** Un dessin, avec les ombres de feuillages du terrain (ombres3d.ts, Hervé, 23/12/2026). */
  private dessiner() { poserQualite('arene'); this.respirer(); this.fouler(); reglerBrume(this.amb.brume); MONT.on.value = 0; const t = this.solInfo?.terrain; reglerOmbre(...(t && this.big && this.extra?.visible ? ombreArene(t, saisonOn()) : [0, 0] as const)); if (this.film?.on) { this.film.c.dessiner(this.renderer); this.opts.onEtiquettes?.([]); return; } this.renderer.render(this.scene, this.camera); this.opts.onEtiquettes?.(this.guetteurs ? [] : this.etiquettes()); this.opts.onDraw?.(); }

  // ---------- toucher ----------
  pick(clientX: number, clientY: number): ArenaPick {
    this.scene.updateMatrixWorld();
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const fh = this.ray.intersectObjects(this.figGroup.children, true)[0];
    const th = this.ray.intersectObject(this.proxy, false)[0];
    return { id: fh ? (fh.object.userData.id as number) : null, cell: th ? arCell(th.point.x, th.point.z, this.g) : null };
  }
  private toScreen(v: THREE.Vector3) {
    const r = this.canvas.getBoundingClientRect(), p = v.clone().project(this.camera);
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }
  /** Un point visible du pion à toucher (dessus, puis corps), comme le ferait un joueur. */
  tapFighter(id: number) {
    const e = this.figs.get(id); if (!e) return null;
    const H = PAWN_H.roi;
    for (const [fy, fx] of [[0.8, 0], [1, 0], [0.5, 0], [0.25, 0], [0.8, 0.12], [0.8, -0.12]]) {
      const s = this.toScreen(e.to.clone().add(new THREE.Vector3(fx, H * fy, 0)));
      if (this.pick(s.x, s.y).id === id) return s;
    }
    return null;
  }
  /** Un point visible de la case à toucher (centre, puis bords si un pion la cache en partie). */
  tapCell(x: number, y: number) {
    const w = arWorld(x, y, this.g);
    for (const [dx, dz] of [[0, 0], [0, 0.35], [-0.35, 0.3], [0.35, 0.3], [-0.38, 0], [0.38, 0], [0, -0.38]]) {
      const s = this.toScreen(new THREE.Vector3(w.x + dx, ARENA_TOP, w.z + dz)), p = this.pick(s.x, s.y);
      const qui = this.big ? this.figs.get(this.outlineAt(s.x, s.y) ?? -1)?.f : null; if (qui && qui.owner === 1) continue; // là, un clic l'attaquerait
      if (p.id === null && p.cell && p.cell.x === x && p.cell.y === y) return s;
    }
    return null;
  }
  /** Pour les tests : position, arme et dégâts affichés de chaque pion, et où tombent les cases au bord de l'écran. */
  shown() {
    const cv = this.canvas.getBoundingClientRect(), n = this.g;
    const corners = [[0, 0], [n.w - 1, 0], [0, n.h - 1], [n.w - 1, n.h - 1]].map(([x, y]) => { const w = arWorld(x, y, n); return this.toScreen(new THREE.Vector3(w.x, ARENA_TOP, w.z)); });
    const inside = corners.every(p => p.x > cv.left && p.x < cv.right && p.y > cv.top && p.y < cv.bottom);
    const figs = [...this.figs.entries()].map(([id, e]) => {
      const c = arCell(e.to.x, e.to.z, n), b = e.f && this.bonusDe(e.f), top = new THREE.Vector3();
      e.obj.getObjectByName('hp')!.getWorldPosition(top);
      const t = this.toScreen(top);
      // barre de PV visible : dessinée par-dessus les autres pions, et son propre pion ne la cache pas (milieu et bouts)
      let hpBy = '';
      const hp = e.obj.getObjectByName('hp')!, hpVisible = [-0.3, 0, 0.3].every(dx => {
        const p = new THREE.Vector3(dx, 0, 0).applyMatrix4(hp.matrixWorld), dir = p.clone().sub(this.camera.position).normalize();
        this.ray.set(this.camera.position, dir); this.ray.camera = this.camera; // les sprites en ont besoin
        const hit = this.ray.intersectObjects(this.figGroup.children, true).filter(h => !(h.object instanceof THREE.Sprite) && h.object.userData.id === id)
          .filter((h, _, l) => h.object === hp || h.distance < (l.find(z => z.object === hp)?.distance ?? Infinity) - hp.userData.devant)[0]; // ce qui la surplombe de peu passe derrière elle (HP_DEVANT)
        if (hit && hit.object !== hp) { let o: THREE.Object3D | null = hit.object; const path: string[] = []; while (o && o !== e.obj) { if (o.name) path.push(o.name); o = o.parent; } hpBy = path.join('<') || 'pion'; }
        return !!hit && hit.object === hp && (hp as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.depthTest === !hp.userData.top;
      });
      return { id, x: c?.x, y: c?.y, weapon: e.f?.weapon, dmg: e.f?.target ? texteDegats(e.f.target) : null, bonus: [...(b?.etat || []), ...(b?.effet || [])] as string[], topIn: t.y > cv.top && t.x > cv.left && t.x < cv.right, hpVisible, hpBy, hpTop: !!e.obj.getObjectByName('hp')!.userData.top, active: !!e.obj.getObjectByName('act') };
    });
    return { inside, figs, marks: this.zone().cases.length };
  }
  sample() {
    this.renderNow();
    const gl = this.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), set = new Set<number>();
    for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { gl.readPixels(Math.floor(w * i / 24), Math.floor(h * j / 24), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); set.add((px[0] >> 3) << 10 | (px[1] >> 3) << 5 | (px[2] >> 3)); }
    return { colors: set.size, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, frames: this.frames };
  }
  /** Dernière vue reçue (pour redessiner après un changement de taille). */
  get view() { return this.last; }
}
