/* Kenbu – plateau en relief (Three.js) : socle de bois sombre, collines en terrasses, marais en eau, bambouseraies schématiques,
   pions en bois laqué, lumière rasante chaude, ombres longues, brume de profondeur.
   Affichage seulement : les règles restent dans src/engine. On ne redessine que quand quelque chose change. */
import { dresserCamp, plierCamp, type Campement } from './camp3d';
import { aspectAdverse, RANK_COL, TEAM } from './blason';
import { MONT } from './decorfin';
import { oies, reserve } from './butin3d';
import * as THREE from 'three';
import { rendu } from './leger';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hex, Player, TerrainKey, UnitType, WeaponKey } from '../engine/board';
import { token, drawShield, SCEAU_ATTAQUE } from './pictos';
import { dansContour, outline as outline0, toWorld, TOP, WATER_Y, markY, voileCase, placeDuel, PAWN_H, PAWN_W, RANK_LINES, rankLineY, SQ3 } from './hexmath';

/** Inclinaison de la caméra en degrés, la même pour le plateau et l'arène (choix d'Hervé le 15/12/2026). */
export const CAM_TILT = 50;
/** Vue habituelle du plateau sur PC : plus basse que l'arène, pour voir le lieu autour du champ (Hervé, 23/12/2026). */
export const PLATEAU_TILT = 40;
export interface PawnView { id: number; /** kanji de l'étendard blanc porté à la place du fanion (messager) */ etendard?: string; owner: Player; type: UnitType; /** cavalier : la robe de son cheval */ robe?: Robe; q: number; r: number; guard: boolean; level: number; slot: number; of: number; /** vient d'attaquer cette case : se tient au bord, face au défenseur */ attacking?: boolean; /** arme connue (la sienne, ou celle d'un ennemi déjà combattu) : tenue par la figurine */ weapon?: WeaponKey; /** place et regard imposés, hors des cases : village de l'hiver */ pose?: { x: number; z: number; regard: number } }
export interface MarkView { q: number; r: number; cost?: number; attack?: boolean; spot?: boolean }
export interface BoardView {
  terrainKey: string; radius: number; shape?: 'hex' | 'allonge'; cells: Hex[]; terrain: Record<string, TerrainKey>; /** pays de la bataille (pays.ts) */ pays?: TerrainKey;
  zone: (q: number, r: number) => Player | -1; pawns: PawnView[]; sel: number | null; marks: MarkView[];
  /** Bataille à objectif (campagne) : cases marquées en rouge et kanji de l'étendard. */
  goal?: { cells: Hex[]; kanji: string; /** réserves de riz : celles qui ont brûlé */ riz?: string[] };
}
export interface VueFixe { pos: [number, number, number]; cible: [number, number, number]; fov: number }
export interface Pick { unitId: number | null; cell: Hex | null; mark: Hex | null }

const key = (q: number, r: number) => q + ',' + r;
const HEX_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
import { currentTheme } from './theme';
import { bindZoomPan, orbitDir, clampOrbit, TILT_BAS, TILT_MIN } from './zoomPan';
import { pcLook, isBig, safeNdc, herbesOn, fondStyle } from './decor3d';
import { natureBoard } from './nature3d';
import { EAU_TEMPS } from './eau3d';
import vaguesUrl from '../assets/sols/vagues.webp';
import { lieuOn } from './lieux';
import { Backdrop } from './fond3d';
import { aPart, charger, fondArbre, poser, peinture, FLORE_PLATEAU, type ObjetKey } from './objets3d';
import rocheUrl from '../assets/sols/peint-roche.webp?url';
import rocheReliefUrl from '../assets/sols/peint-roche-relief.webp?url';
import rocheHiverUrl from '../assets/sols/peint-roche-hiver.webp?url';
import nenUrl from '../assets/sols/nenuphars.webp?url';
import { pose, animPart, IDLE_FPS } from './vie3d';
import { reglerOmbre } from './ombres3d';
import { reglerBrume } from './brume3d';
import { marcher } from './son';
import { gridPath, cheminDe, walkAt, walkMs, angleDiff, turnToward, PLATEAU_STEP_MS, TURN_MS, TURN_STEPS, type Walk } from './marche';
import { moveCost } from '../engine/board';
import type { Robe } from './robes';
import { loadAnimFigs, pickAnim, buildAnimFigure, animOn, type AnimFig, type AnimLib, type AnimCtl } from './anim3d';
import { volume, coupe, aEffacer, EFFACE, type Volume } from './cache3d';
import { loadFigurines, pickFig, buildFigure, figurinesOn, socleStyle, pionEnAttente, FIG_H, type FigLib } from './figurines3d';
import { fanion, etendardObjectif, fanionObjectif, FANION, ETOILES, lotFanions, type Voile } from './etendards3d';
import { Ambiance, type AmbianceLieu } from './ambiance3d';
import { surHeure } from './heures';
import { noterImage, poserQualite, surQualite } from './qualite';
import { pousse, solDeSaison } from './saisons';
import * as E from './estampe3d';
import { Chauffe } from './chauffe';
// couleurs du fond, du socle inférieur et du sol : suivent l'ambiance choisie (le bois du plateau reste le même)
const TH = () => currentTheme();
export const TERRAIN_COL: Record<TerrainKey, number> = { plaine: 0xb3a07a, bambou: 0x5a6646, colline: 0x8a8476, riziere: 0x5c503f };
export { TEAM, RANK_COL };
/** Part de la direction de la caméra ajoutée à celle de l'ennemi pour tourner les figurines (0 = de profil, 0,6 ≈ 30° vers la caméra). */
export const FACE_CAM = 0.6;
// lignes de rang : un ton plus vif que la couleur du clan pour ressortir sur le bois
/** Taille des figurines sur le plateau (Hervé, 23/12/2026 : deux fois plus petites, 1,2 avant) ; l'arène ne change pas. */
export const PC_PAWN = 0.6;
export const STAR_PX = 32;
/** Étoiles d'expérience en ligne, à partir de la place `from` (dessin commun au plateau et à l'arène). */
export function drawStars(c: CanvasRenderingContext2D, n: number, from = 0) {
  for (let i = 0; i < n; i++) {
    const x = STAR_PX * (i + from + 0.5); c.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? 5.6 : 13.5; c.lineTo(x + rr * Math.cos(a), 17 + rr * Math.sin(a)); } c.closePath();
    c.fillStyle = '#e8c15a'; c.fill(); c.strokeStyle = '#14110e'; c.lineWidth = 1.8; c.lineJoin = 'round'; c.stroke();
  }
}
/** Écusson de défense : taille et hauteur au-dessus du fanion, un tiers plus petit et trait plus fin (Hervé, 24/12/2026) ; les étoiles sont cousues sur la toile
 *  (`ETOILES` dans etendards3d.ts). Pion en bois du plan simple : écusson et étoiles en ligne au-dessus de lui, comme avant. */
export const ECUSSON = { s: 0.17, dy: 0.1 }, XP_BOIS = 0.2;
/** Cases étirées en largeur sur grand écran (PC). */
export const PC_STRETCH = 1.2;

export function webglOk(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// ---------- petits outils ----------
export function hash(q: number, r: number, k = 0) { let h = (q * 374761393 + r * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Côté du sceau d'attaque à l'écran, en pixels, quel que soit le zoom. */
const SCEAU_PX = 38;
function hexShape(rad: number, hole?: number) {
  const pts = (rr: number) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 2 + i * Math.PI / 3; return new THREE.Vector2(rr * Math.cos(a), rr * Math.sin(a)); });
  const s = new THREE.Shape(pts(rad));
  if (hole) s.holes.push(new THREE.Path(pts(hole).reverse()));
  return s;
}
/** Prisme hexagonal biseauté (le biseau accroche la lumière rasante), de y0 à y0+h. */
function prism(rad: number, h: number, y0: number, hole?: number) {
  const b = Math.min(0.03, h / 3);
  const g = new THREE.ExtrudeGeometry(hexShape(rad - b, hole ? hole + b : undefined), { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0 + b, 0);
  return g;
}
export function paint(g: THREE.BufferGeometry, col: THREE.Color) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function merge(list: THREE.BufferGeometry[]) {
  const m = mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)), false)!;
  list.forEach(g => g.dispose());
  return m;
}
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function woodTex(base: string, grain: string, seed: number) {
  const t = canvasTex(256, 256, c => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const y = rnd() * 256, a = 0.08 + rnd() * 0.22, w = 0.6 + rnd() * 2.2, f = 0.01 + rnd() * 0.03, ph = rnd() * 6;
      c.strokeStyle = grain; c.globalAlpha = a; c.lineWidth = w; c.beginPath();
      for (let x = 0; x <= 256; x += 8) c.lineTo(x, y + Math.sin(x * f + ph) * 3);
      c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function groundTex() {
  const t = canvasTex(128, 128, c => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 128);
    let s = 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 420; i++) { const x = rnd() * 128, y = rnd() * 128, v = 150 + rnd() * 90; c.strokeStyle = `rgb(${v},${v},${v * 0.92})`; c.globalAlpha = 0.5; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); c.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.4, 1.4);
  return t;
}

/** Profil du pion en bois (rayon, hauteur), du bas vers le haut : base évasée, corps, tête large qui porte le picto. */
export function pawnProfile(H: number): [number, number][] {
  return [[0, 0], [0.33, 0], [0.345, 0.035], [0.33, 0.07], [0.26, 0.11], [0.205, 0.3], [0.19, 0.55], [0.215, 0.76], [0.285, 0.88], [0.305, 0.95], [0.295, 1], [0, 1]]
    .map(([r, y]) => [r * PAWN_W, y < 0.12 ? y * 0.75 : y * H]);
}

// ---------- le plateau ----------
const SOLS_PEINTS = import.meta.glob('../assets/sols/peint-{mousse,vase}*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export class Board3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 420);
  private sun: THREE.DirectionalLight;
  private rim: THREE.DirectionalLight;
  private terrainGroup = new THREE.Group();
  private pawnGroup = new THREE.Group();
  private fanionsLot = lotFanions(() => this.request());
  private markGroup = new THREE.Group();
  private survolGroup = new THREE.Group(); // case que la souris montre (survolCase.ts)
  private goalGroup = new THREE.Group(); private goalSig = '';
  private proxies: THREE.Mesh[] = [];
  private pawns = new Map<number, { obj: THREE.Group; sig: string; to: THREE.Vector3; h: number; cell: Hex; de?: Hex; fan: Voile; walk?: Walk & { dest: string; turn: boolean }; rest?: number; wasWalking?: boolean; vire?: boolean }>();
  /** Pour les tests : marches vues (pion, nombre de cases, durée) et pions vus tournés dans le sens de la marche. */
  walkSeen: { id: number; cells: number; ms: number; pts: { x: number; z: number }[] }[] = []; walkFaced: number[] = [];
  /** Pour les tests : pions dont les jambes ont marché. */
  legs = new Set<number>();
  private lastFrame = 0;
  private idleAt = 0;
  private terrainKey = '';
  private terrain: Record<string, TerrainKey> = {};
  private radius = 4;
  private shape: 'hex' | 'allonge' = 'hex';
  private cells: Hex[] = [];
  /** Angle de la caméra autour du plateau : 0 = vue depuis le bas (hexagone), -90° = vue depuis la gauche, derrière la zone rouge (plateau allongé). */
  /** Vue de côté, armées face à face à gauche et à droite (demande d'Hervé). */
  private readonly yaw: number = 0;
  private raf = 0;
  private dirty = false;
  private ray = new THREE.Raycaster();
  private cache = new Map<string, unknown>();
  private wood = woodTex('#a98559', '#5a3d22', 7);
  private dark = woodTex('#3a2a1e', '#120c08', 11);
  private visible = true;
  /** Sur grand écran, cases un peu étirées en largeur pour occuper l'écran (demande d'Hervé) ; pions toujours ronds. */
  private sx = 1;
  private w(q: number, r: number) { const p = toWorld(q, r); return { x: p.x * this.sx, z: p.z }; }
  private outline(cells: Hex[], m: number) { return outline0(cells, m).map(p => ({ x: p.x * this.sx, z: p.z })); }
  /** Pour les tests : étirement en largeur du plateau affiché. */
  stretch() { return this.sx; }
  /** Pour les tests : inclinaison réelle de la caméra, en degrés. */
  camTilt() { const d = new THREE.Vector3(); this.camera.getWorldDirection(d); return Math.round(-Math.asin(d.y) * 180 / Math.PI); }
  private decor: THREE.Group | null = null;
  /** Paysage : bambous et roseaux devant chaque case, écartés (transparents) quand un pion s'y trouve. */
  private fronts = new Map<string, THREE.Mesh>();
  private anneaux = new Map<THREE.Material, THREE.InstancedMesh>();
  private frontsLot?: { decor: THREE.Object3D; sig: string; mesh: THREE.Mesh };
  /** Arbres et bambous hauts, par case : transparents quand ils cachent un pion (Hervé, 23/12/2026 : sans les réduire). */
  private arbres: { vol: Volume; monde: THREE.Matrix4; inv: THREE.Matrix4; boule: THREE.Sphere; mats: THREE.Material[]; objs: THREE.Object3D[]; op: number; fond?: THREE.InstancedMesh }[] = [];
  private sol: ((x: number, z: number) => number) | null = null;
  private buts: Voile[] = [];
  private rocheTexs = new Map<string, THREE.Texture>();
  /** Sol rocheux peint des montagnes (image de roche d'Hervé), chargé une fois ; image suivante dès qu'il arrive. */
  private roche() {
    const u = solDeSaison('peint-roche') === 'peint-roche' ? rocheUrl : rocheHiverUrl; let t = this.rocheTexs.get(u);
    if (!t) { t = new THREE.TextureLoader().load(u, () => this.request()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.rocheTexs.set(u, t); }
    return t;
  }
  private reliefRoche() {
    let t = this.rocheTexs.get('relief');
    if (!t) { t = new THREE.TextureLoader().load(rocheReliefUrl, () => this.request()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; this.rocheTexs.set('relief', t); }
    return t;
  }
  /** Sols de forêt et vase des cases du plateau, chargés une fois. */
  private solPeint(n: string) {
    let t = this.rocheTexs.get(n);
    if (!t) { t = new THREE.TextureLoader().load(SOLS_PEINTS[`../assets/sols/${n}.webp`], () => this.request()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.rocheTexs.set(n, t); }
    return t;
  }
  /** Carte des vagues de l'eau des marais, la même que dans l'arène. */
  private vagues() {
    let t = this.rocheTexs.get('vagues');
    if (!t) { t = new THREE.TextureLoader().load(vaguesUrl, () => this.request()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; this.rocheTexs.set('vagues', t); }
    return t;
  }
  private nenTex: THREE.Texture | null = null;
  /** Nénuphars peints d'Hervé (20/12/2026), chargés une fois ; image suivante dès qu'ils arrivent. */
  private nen() {
    if (!this.nenTex) { this.nenTex = new THREE.TextureLoader().load(nenUrl, () => this.request()); this.nenTex.colorSpace = THREE.SRGBColorSpace; this.nenTex.anisotropy = 8; }
    return this.nenTex;
  }
  /** Objets modélisés du paysage PC : en cours de chargement, posés, en erreur (lu par les tests du navigateur). */
  objets: '' | 'charge' | 'ok' | 'erreur' = '';
  /** Figurines modélisées (PC) : en cours de chargement, prêtes, en erreur (lu par les tests du navigateur). */
  figurines: '' | 'charge' | 'ok' | 'erreur' = '';
  private figLib: FigLib | null = null;
  private chauffe: Chauffe;
  private animLib: AnimLib | null = null;
  private floor: THREE.Object3D | null = null;
  /** Grand écran avec décor (PC) : pions plus gros, décor visible. */
  private big = false;
  private ink: E.LightSet;
  /** Heure de la journée (heures.ts). */
  readonly amb: Ambiance; private lanternes: AmbianceLieu['lanternes'] = [];
  private backdrop: Backdrop;
  frames = 0;

  constructor(private canvas: HTMLCanvasElement, private onPick: (p: Pick) => void, private opts: { fast: () => boolean; /** une page opaque couvre tout l'écran : plus de respiration ni de vent, redessinés pour rien */ couvert?: () => boolean; onLost: () => void; /** marche écourtée par un clic */ onSkip?: () => void; onView?: (zoomed: boolean) => void }) {
    const R = rendu(); // ?leger : version allégée pour les tests et les captures (src/ui/leger.ts)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: R.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(R.pixelRatio); this.chauffe = new Chauffe(this.renderer);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    this.renderer.shadowMap.enabled = R.ombres;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const BG = TH().bg3d;
    this.renderer.setClearColor(BG);
    this.scene.background = new THREE.Color(BG);
    this.scene.fog = new THREE.Fog(BG, 20, 45);

    // lumière rasante chaude venue du fond à gauche : ombres longues vers le joueur
    this.sun = new THREE.DirectionalLight(0xffe9d2, 3.2); // fin d'après-midi plutôt que coucher de soleil : moins jaune
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    const hemi = new THREE.HemisphereLight(0xc4ccd8, 0x4a3a2a, 1.7);
    this.scene.add(hemi); this.ink = E.lightSet(this.renderer, this.sun, hemi);
    this.rim = new THREE.DirectionalLight(0x7f95c0, 0.45); this.rim.position.set(8, 5, 10); this.scene.add(this.rim);
    this.scene.add(this.terrainGroup, this.pawnGroup, this.fanionsLot.groupe, this.markGroup, this.survolGroup, this.goalGroup);
    this.amb = new Ambiance({ scene: this.scene, camera: this.camera, sun: this.sun, hemi, rim: this.rim });
    surQualite(() => this.request());
    surHeure(() => { this.applyBig(); this.applyView(); });
    // fond peint (PC) accroché à la caméra, derrière tout (demande d'Hervé le 20/12/2026 : profondeur)
    this.backdrop = new Backdrop('plateau', fondStyle(), 11); this.backdrop.group.visible = false; this.camera.add(this.backdrop.group); this.scene.add(this.camera);

    this.bindView();
    canvas.addEventListener('click', e => {
      if (this.dragged) { this.dragged = false; return; } // fin d'un glisser : pas un toucher
      const p = this.pick(e.clientX, e.clientY);
      // un clic pendant la marche mène tout de suite le pion à l'arrivée (Hervé, 23/12/2026) ; il ne fait rien d'autre, sauf sur un pion ou une case dorée
      if (this.finirMarche()) { this.opts.onSkip?.(); const c = p.mark || p.cell; if (p.unitId === null && !(c && this.last?.marks.some(m => m.q === c.q && m.r === c.r))) return; }
      if (p.unitId !== null || p.cell || p.mark) this.onPick(p);
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.opts.onLost(); });
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  /** Tourne un vecteur (x, z) du plan « vue depuis le bas » vers l'angle de caméra du plateau. */
  private turn(x: number, z: number) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { x: x * c + z * s, z: -x * s + z * c }; }

  setVisible(v: boolean) { this.visible = v; if (!v) this.fouler(); if (v) { this.resize(); this.request(); } }

  // ---------- décor ----------
  private buildTerrain(v: BoardView) {
    this.terrainGroup.children.forEach(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); });
    this.decor?.getObjectByName('abords')?.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); });
    this.terrainGroup.clear();
    this.proxies = [];
    this.terrain = v.terrain; this.radius = v.radius; this.shape = v.shape || 'hex'; this.cells = v.cells.slice();
    this.sx = this.wantStretch(v.shape || 'hex');
    const tiles: THREE.BufferGeometry[] = [], water: THREE.BufferGeometry[] = [], lines: THREE.BufferGeometry[][] = [[], []];
    const proxyGeo = new THREE.CylinderGeometry(0.99, 0.99, 1, 6).translate(0, 0.5, 0);
    v.cells.forEach(c => {
      const { x, z } = this.w(c.q, c.r), t = v.terrain[key(c.q, c.r)];
      const z0 = v.zone(c.q, c.r);
      const col = new THREE.Color(TERRAIN_COL[t]).multiplyScalar(0.93 + hash(c.q, c.r) * 0.14);
      if (z0 >= 0) col.lerp(new THREE.Color(TEAM[z0]), 0.22); // zones de départ teintées : lisibles d'un coup d'œil
      const add = (g: THREE.BufferGeometry, cc = col) => { g.translate(x, 0, z); tiles.push(paint(g, cc)); };
      if (t === 'colline') {
        add(prism(0.97, 0.3, 0));
        add(prism(0.86, 0.2, 0.3), col.clone().multiplyScalar(1.06));
        add(prism(0.72, 0.18, 0.5), col.clone().multiplyScalar(1.12));
      } else if (t === 'riziere') {
        // marais : case plus basse que la plaine, couverte d'eau jusqu'au bord (pas de muret, demande d'Hervé)
        add(prism(0.97, WATER_Y - 0.01, 0));
        const w = new THREE.ShapeGeometry(hexShape(0.94)); w.rotateX(-Math.PI / 2); w.translate(x, WATER_Y, z); water.push(w);
      } else {
        add(prism(0.97, TOP[t], 0));
        // bambouseraie schématique (choix d'Hervé) : quelques tiges couchées en relief léger, pas de volume qui cache les pions
        if (t === 'bambou') for (let i = 0; i < 5; i++) {
          const bx = (i - 2) * 0.3, len = 0.9 - Math.abs(i - 2) * 0.22 - hash(c.q, c.r, i) * 0.12;
          const b = new THREE.BoxGeometry(0.07, 0.03, len); b.translate(bx, TOP[t] + 0.015, (hash(c.q, c.r, i + 7) - 0.5) * 0.12);
          add(b, new THREE.Color(0x3f4a2c));
        }
      }
      if (z0 >= 0) { const ring = new THREE.RingGeometry(0.79, 0.9, 6, 1, Math.PI / 2); ring.rotateX(-Math.PI / 2); ring.translate(x, TOP[t] + 0.018, z); lines[z0].push(ring); } // anneau au-dessus du voile doré des cases atteignables
      const p = new THREE.Mesh(proxyGeo); p.position.set(x, 0, z); p.scale.x = this.sx; p.scale.y = Math.max(TOP[t], WATER_Y); p.updateMatrixWorld(); p.userData = { q: c.q, r: c.r };
      this.proxies.push(p);
    });

    const tileMesh = new THREE.Mesh(merge(tiles), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, map: this.got('ground', groundTex) }));
    tileMesh.castShadow = tileMesh.receiveShadow = true;
    this.terrainGroup.add(tileMesh);
    if (water.length) {
      const wm = new THREE.Mesh(merge(water), new THREE.MeshStandardMaterial({ color: 0x8aa2a4, roughness: 0.16, metalness: 0.1, transparent: true, opacity: 0.8 }));
      wm.receiveShadow = true; this.terrainGroup.add(wm);
    }
    lines.forEach((l, i) => { if (l.length) this.terrainGroup.add(new THREE.Mesh(merge(l), new THREE.MeshStandardMaterial({ color: TEAM[i], roughness: 0.6 }))); });

    // socle de bois sombre et table
    const R = v.radius;
    let rp = (1.5 * R + 1.25) / Math.cos(Math.PI / 6);
    let topGeo: THREE.BufferGeometry = new THREE.CylinderGeometry(rp, rp + 0.12, 0.6, 6).rotateY(Math.PI / 6).translate(0, -0.3, 0);
    let baseGeo: THREE.BufferGeometry = new THREE.CylinderGeometry(rp + 0.45, rp + 0.6, 0.32, 6).rotateY(Math.PI / 6).translate(0, -0.76, 0);
    if (this.shape === 'allonge') {
      // socle qui épouse la forme allongée : enveloppe des cases, élargie
      const slab = (m: number, h: number, y0: number) => {
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(this.outline(v.cells, m).map(p => new THREE.Vector2(p.x, -p.z))), { depth: h, bevelEnabled: false });
        g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
      };
      topGeo = slab(1.3, 0.6, -0.6); baseGeo = slab(1.8, 0.32, -0.92);
      rp = Math.max(...this.outline(v.cells, 1.8).map(p => Math.hypot(p.x, p.z)));
    }
    const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ map: this.dark, roughness: 0.75, color: 0xb89a7c }));
    const base = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({ map: this.dark, roughness: 0.85, color: TH().base3d }));
    top.receiveShadow = base.receiveShadow = true; top.castShadow = base.castShadow = true;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2).translate(0, -0.92, 0), new THREE.MeshStandardMaterial({ color: TH().floor3d, roughness: 1 }));
    floor.receiveShadow = true;
    this.terrainGroup.add(top, base, floor);
    this.floor = floor; this.decor = null; this.attente = null; this.lanternes = []; this.arbres = []; this.sol = null;
    const look = pcLook();
    if (look === 'N' && this.shape === 'allonge') { // grand écran (PC) : paysage naturel, cases en filigrane (demande d'Hervé)
      const classic = new THREE.Group(); classic.add(...this.terrainGroup.children); this.terrainGroup.add(classic);
      const paint = peinture(), nat = natureBoard({ lieu: lieuOn(), cells: v.cells, terrain: v.terrain, pays: v.pays, zone: v.zone, sx: this.sx, objets: !!paint, herbes: herbesOn(), fondu: fondStyle() !== 'non', roche: this.roche(), relief: this.reliefRoche(), foret: { mousse: this.solPeint(solDeSaison('peint-mousse')), aig: this.solPeint('peint-mousse-automne') }, nen: paint ? this.nen() : undefined, marais: { vase: this.solPeint(solDeSaison('peint-vase')), vagues: this.vagues(), soleil: this.sun.position, fond: this.scene.background as THREE.Color } });
      this.floor = classic; this.decor = nat.group; this.terrainGroup.add(nat.group); this.fronts = nat.fronts; this.sol = nat.height; this.lanternes = [...nat.poses.filter(p => p.k === 'lanterne'), ...nat.feux];
      if (paint && nat.poses.length) { // objets modélisés (Meshy), chargés à part : posés dès qu'ils arrivent
        // d'abord rochers, pins, bambous… ; troncs et plantes ensuite, une fois le plateau affiché (leur préparation est plus lourde)
        const fl = (k: ObjetKey) => (FLORE_PLATEAU as ObjetKey[]).includes(k), ps = nat.poses.filter(p => pousse(p.k)), p1 = ps.filter(p => !fl(p.k)).map((p, i) => (p.front ? { ...p, front: p.front + ':' + i } : p)), p2 = ps.filter(p => fl(p.k));
        this.attente = () => { this.objets = 'charge'; charger(p1).then(lib => { if (this.decor !== nat.group) return; const po = poser(lib, p1), reste = () => (p2.length ? new Promise(r => setTimeout(r, 300)).then(() => charger(p2)).then(lb => { if (this.decor === nat.group) return this.montrer(nat.group, poser(lb, p2, undefined, false).group); }) : undefined);
          const pret = this.montrer(nat.group, po.group, () => this.planter(po.fronts)); return pret ? pret.then(reste) : reste(); })
          .then(() => { this.objets = 'ok'; this.request(); })
          .catch(e => { console.warn('objets 3D', e); this.objets = 'erreur'; }); };
      }
    }
    this.applyBig();

    // ombres : la caméra de la lumière couvre juste le socle (meilleure netteté)
    const ext = rp + (this.abords ? 5.5 : 1.5), sc = this.sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 80; sc.updateProjectionMatrix();
    this.placeLights();
    this.fit();
  }

  /** Cadre la caméra (haute, inclinée ~54°) pour que tout le socle tienne dans le cadre, quelle que soit la forme de l'écran. */
  private fit() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    const cam = this.camera; cam.aspect = w / h;
    // on cadre les cases (et un peu de socle), pas tout le socle
    const R = this.radius, rb = R + 0.6;
    const pts: THREE.Vector3[] = [];
    if (this.shape === 'allonge') {
      this.outline(this.cells, 0.95).forEach(p => pts.push(new THREE.Vector3(p.x, 0, p.z), new THREE.Vector3(p.x, -0.5, p.z)));
      // pions du fond (du côté adverse) : leur tête doit rester dans le cadre
      const far = this.turn(0, -1), dmax = Math.max(...this.cells.map(c => { const w = this.w(c.q, c.r); return w.x * far.x + w.z * far.z; }));
      this.cells.forEach(c => { const w = this.w(c.q, c.r); if (w.x * far.x + w.z * far.z > dmax - 0.5) pts.push(new THREE.Vector3(w.x, this.big ? 2.45 : 1.8, w.z)); });
    } else for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, b = a + Math.PI / 3; // coins du grand hexagone des cases (pointes à gauche et à droite)
      const cx = SQ3 * rb * Math.cos(a), cz = SQ3 * rb * Math.sin(a), dx = SQ3 * rb * Math.cos(b), dz = SQ3 * rb * Math.sin(b);
      for (let k = 0; k <= 4; k++) { const x = cx + (dx - cx) * k / 4, z = cz + (dz - cz) * k / 4; pts.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, -0.5, z)); }
    }
    if (this.shape !== 'allonge') pts.push(new THREE.Vector3(0, 1.8, -(1.5 * R)));
    const look = this.big ? pcLook() : null;
    const safe = safeNdc(this.canvas, 0.97);
    const tilt = (this.big ? PLATEAU_TILT : CAM_TILT) * Math.PI / 180, back = this.turn(0, 1), dir = new THREE.Vector3(back.x * Math.cos(tilt), Math.sin(tilt), back.z * Math.cos(tilt));
    const t0 = this.turn(0, 0.3), target = new THREE.Vector3(t0.x, 0, t0.z);
    let d = 30;
    const place = (dd: number) => { cam.position.copy(target).addScaledVector(dir, dd); cam.lookAt(target); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
    const bbox = () => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(p => { const v = p.clone().project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }); return { x0, x1, y0, y1 }; };
    for (let it = 0; it < 4; it++) {
      let lo = 4, hi = 120;
      for (let k = 0; k < 30; k++) { d = (lo + hi) / 2; place(d); const b = bbox(); if (Math.max(safe.x0 - b.x0, b.x1 - safe.x1, safe.y0 - b.y0, b.y1 - safe.y1) > 0) lo = d; else hi = d; }
      d = hi; place(d);
      const b = bbox(), cy = (b.y0 + b.y1) / 2 - (safe.y0 + safe.y1) / 2, cx = (b.x0 + b.x1) / 2 - (safe.x0 + safe.x1) / 2, half = d * Math.tan(cam.fov * Math.PI / 360);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
      target.addScaledVector(up, cy * half).addScaledVector(right, cx * half * cam.aspect);
    }
    this.view = { target: target.clone(), dir: dir.clone(), d, look: !!look };
    this.applyView();
  }

  // ---------- zoom (molette) et déplacement (glisser) sur grand écran ; vue d'ensemble par défaut (demande d'Hervé) ----------
  private view = { target: new THREE.Vector3(), dir: new THREE.Vector3(0, 1, 0), d: 30, look: false };
  private zoom = 1;
  private pan = new THREE.Vector3();
  private orbYaw = 0; private tiltOff = 0; // caméra tournée et inclinée par le joueur (essai d'Hervé le 21/12/2026)
  /** Lieu dessiné autour du plateau (PC). */
  private get abords() { return this.big && !!this.decor?.getObjectByName('abords'); }
  private tiltMin() { return this.big ? TILT_BAS : TILT_MIN; }
  /** Vue fixe, posée comme un tableau (l'hiver à Mikawa) : ni grille, ni zones, ni caméra du joueur ; null : retour à la vue de bataille. */
  cadrer(v: VueFixe | null) { if (v === this.fixe) return; this.fixe = v; this.finOuverture?.(); this.camera.fov = v?.fov ?? 30; this.fit(); }
  private fixe: VueFixe | null = null;
  /** Toiles et feux du camp, posés sur le sol du lieu (campagne) ; null : on plie le camp. */
  camper(c: Campement | null) {
    if (c === this.campement) return; this.campement = c; if (this.camp) { plierCamp(this.camp); this.camp = null; }
    if (c) this.scene.add(this.camp = dresserCamp(c, (x, z) => this.sol?.(x, z) ?? 0, matchMedia('(prefers-reduced-motion: reduce)').matches)); this.request();
  }
  private campement: Campement | null = null; private camp: THREE.Group | null = null;
  /** Le pion dont la silhouette est sous ce point de l'écran, et où finit sa tête : sans interroger les figurines, trop fines pour suivre la souris. */
  pionSous(x: number, y: number): { id: number; x: number; y: number } | null {
    let vu: { id: number; x: number; y: number; z: number } | null = null;
    this.pawns.forEach((e, id) => {
      const pied = this.toScreen(e.to), tete = this.toScreen(e.to.clone().add(new THREE.Vector3(0, e.h * e.obj.scale.x, 0))), h = pied.y - tete.y, z = e.to.distanceTo(this.camera.position);
      if (Math.abs(x - pied.x) < h * 0.3 && y > tete.y && y < pied.y + h * 0.08 && (!vu || z < vu.z)) vu = { id, x: tete.x, y: tete.y, z };
    }); return vu;
  }
  get vueFixe() { return !!this.fixe; }
  private applyView() {
    ['grille', 'zones'].forEach(n => { const o = this.decor?.getObjectByName(n); if (o) o.visible = !this.fixe; });
    if (this.fixe) {
      const cam = this.camera, fog = this.scene.fog as THREE.Fog; cam.position.set(...this.fixe.pos); cam.lookAt(...this.fixe.cible); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      fog.near = 40; fog.far = 90; this.opts.onView?.(false); this.request(); return;
    }
    if (this.aOuvrir && this.abords) { this.ouvrir(); if (this.finOuverture) return; }
    const cam = this.camera, v = this.view, t = v.target.clone().add(this.pan), d = v.d / this.zoom;
    const od = orbitDir(v.dir, this.orbYaw, this.tiltOff, this.tiltMin()); cam.position.copy(t).add(new THREE.Vector3(od.x, od.y, od.z).multiplyScalar(d)); cam.lookAt(t); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fog = this.scene.fog as THREE.Fog; fog.near = d * (v.look ? 1.05 : 0.92) + (v.d - d); fog.far = d * (v.look ? 2.6 : 1.9) * this.amb.brumeLoin() + (v.d - d);
    if (this.abords) { fog.near = v.d * 1.25; fog.far = v.d * 2.5; } // la brume ne mange pas le lieu ; elle ferme seulement les lointains
    this.backdrop.place(cam.fov, cam.aspect, this.pan.x, this.pan.z, this.zoom);
    this.opts.onView?.(!this.finOuverture && (this.zoom > 1.01 || this.turned())); this.taillerRonds();
    this.request();
  }
  /** Ouverture d'une bataille (accord d'Hervé, 23/12/2026) : une fois par bataille, la caméra part du lieu, basse et proche, et recule jusqu'à la
   *  vue habituelle en moins de 3 s. Un clic, la molette ou une touche y mène tout de suite ; rien en mode rapide ni si le joueur demande moins
   *  de mouvements. */
  ouvrir() {
    this.finOuverture?.(); this.aOuvrir = !this.abords; // dessin pas encore à sa taille : au premier cadrage (applyView)
    if (this.aOuvrir || this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bas = TILT_BAS - Math.asin(this.view.dir.y), lieu = this.decor?.getObjectByName('abords')?.userData.lieu, cote = lieu === 'temple' || lieu === 'fort' || lieu === 'barriere' ? 1 : lieu === 'torrent' ? -1 : 0, fond = this.turn(1.35 * cote, -1), // le temple est au bord droit du champ, le pont au bord gauche
      demande = performance.now();
    const pose = (k: number) => { const r = 1 - k * k * (3 - 2 * k); this.tiltOff = bas * r; this.orbYaw = (cote ? 0.3 * cote : -0.2) * r; this.zoom = 1 + 0.55 * r; this.pan.set(fond.x * 3.4 * r, 0, fond.z * 3.4 * r); this.applyView(); };
    let part = false, ms = 0, avant = 0, vue = 0, limite = Infinity;
    const fin = () => { cancelAnimationFrame(vue); ['pointerdown', 'wheel', 'keydown'].forEach(n => window.removeEventListener(n, passer, true)); this.finOuverture = null; this.tiltOff = this.orbYaw = 0; this.zoom = 1; this.pan.set(0, 0, 0); this.applyView(); };
    const passer = (e: Event) => { if (e.target === this.canvas) { e.stopPropagation(); if (e.type === 'pointerdown') this.dragged = true; } fin(); }; // ce clic-là ne choisit aucune case
    const pas = (t: number) => {
      part ||= this.objets !== 'charge' && this.figurines !== 'charge' || t - demande > 3500; if (part) limite = Math.min(limite, t + 6000); // on attend que le décor soit posé ; jamais plus de 6 s, même sur un PC très lent
      if (part && avant) ms += Math.min(100, t - avant); avant = t; // sur un PC lent, le geste dure plus longtemps au lieu de sauter
      const k = Math.max(0, Math.min(1, (ms - 500) / 2200)); if (k > 0) pose(k); // une demi-seconde sur le lieu, puis le recul
      if (k < 1 && t < limite) vue = requestAnimationFrame(pas); else fin();
    };
    ['pointerdown', 'wheel', 'keydown'].forEach(n => window.addEventListener(n, passer, { capture: true }));
    this.finOuverture = fin; pose(0); vue = requestAnimationFrame(pas);
  }
  private aOuvrir = false;
  /** Des oies quittent ce bois : une seule fois par bataille, quand la caméra a fini de s'ouvrir (Hervé, 02/01/2027). Rien si le joueur demande moins de mouvements. */
  envol(c: Hex) { this.envolees++; if (this.big && !this.opts.fast() && !matchMedia('(prefers-reduced-motion: reduce)').matches) { this.bois = c; this.request(); } }
  private bois: Hex | null = null; private envolees = 0; private volee: { vol: ReturnType<typeof oies>; ms: number; avant: number } | null = null;
  private volOies(now: number) {
    if (this.bois && !this.finOuverture && !this.aOuvrir) {
      const w = this.w(this.bois.q, this.bois.r), cap = this.turn(w.x > 0 ? -0.95 : 0.95, -0.3), vol = oies(w.x, w.z, TOP.bambou, cap);
      this.bois = null; this.volee?.vol.libere(); if (this.volee) this.scene.remove(this.volee.vol.objet); this.volee = { vol, ms: 0, avant: now }; this.scene.add(vol.objet);
    }
    const v = this.volee; if (!v) return !!this.bois;
    v.ms += Math.min(100, now - v.avant); v.avant = now;
    if (v.vol.avancer(v.ms)) return true;
    this.scene.remove(v.vol.objet); v.vol.libere(); this.volee = null; return true;
  }
  /** Pour les essais : combien d'envols demandés, et si des oies sont dans le ciel. */
  envol3d() { return { envolees: this.envolees, ms: this.volee?.ms || 0, enVol: !!this.volee, attend: !!this.bois }; }
  private finOuverture: (() => void) | null = null;
  private ground(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect(), ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP.plaine), p) ? p : null;
  }
  private clampPan() {
    const xs = this.cells.map(c => this.w(c.q, c.r).x), zs = this.cells.map(c => this.w(c.q, c.r).z), k = 1 - 1 / this.zoom;
    const hx = (Math.max(...xs) - Math.min(...xs)) / 2 * k + 0.5 * k, hz = (Math.max(...zs) - Math.min(...zs)) / 2 * k + 0.5 * k;
    this.pan.x = Math.max(-hx, Math.min(hx, this.pan.x)); this.pan.z = Math.max(-hz, Math.min(hz, this.pan.z)); this.pan.y = 0;
  }
  /** Zoom vers un point de l'écran (1 = vue d'ensemble, jusqu'à 2,4). */
  zoomAt(clientX: number, clientY: number, factor: number) {
    const z1 = Math.max(1, Math.min(2.4, this.zoom * factor)), p = this.ground(clientX, clientY);
    if (p && z1 > this.zoom) this.pan.add(p.sub(this.view.target.clone().add(this.pan)).multiplyScalar(1 - this.zoom / z1));
    this.zoom = z1; if (z1 === 1) this.pan.set(0, 0, 0); this.clampPan(); this.applyView();
  }
  /** Retour à la vue d'ensemble de tout le plateau. */
  overview(full = true) {
    if (this.zoom === 1 && !this.pan.lengthSq() && (!full || !this.turned())) return;
    this.zoom = 1; this.pan.set(0, 0, 0); if (full) { this.orbYaw = 0; this.tiltOff = 0; } this.applyView();
  }
  /** Tourne la caméra autour du centre de la vue et change son inclinaison, dans les limites (`ORBIT_MAX`, `TILT_MIN`, `TILT_MAX`). */
  orbit(dYaw: number, dTilt: number) {
    const c = clampOrbit(this.view.dir, this.orbYaw + dYaw, this.tiltOff + dTilt, this.tiltMin());
    if (c.yaw === this.orbYaw && c.tilt === this.tiltOff) return;
    this.orbYaw = c.yaw; this.tiltOff = c.tilt; this.applyView();
  }
  turned() { return Math.abs(this.orbYaw) > 0.01 || Math.abs(this.tiltOff) > 0.01; }
  camAngles() { return { yaw: this.orbYaw, tilt: this.tiltOff }; }
  zoomed() { return !this.finOuverture && this.zoom > 1.01; }
  private zp = { dragged: false };
  private get dragged() { return this.zp.dragged; }
  private set dragged(v: boolean) { this.zp.dragged = v; }
  /** Molette, pincement à deux doigts (écran tactile), glisser quand la vue est zoomée. */
  private bindView() {
    this.zp = bindZoomPan(this.canvas, { zoomed: () => this.zoomed(), zoomAt: (x, y, f) => this.zoomAt(x, y, f), orbit: (a, b) => this.orbit(a, b), panBy: (x0, y0, x1, y1) => {
      const a = this.ground(x0, y0), b = this.ground(x1, y1); if (!a || !b) return;
      this.pan.sub(b.sub(a)); this.clampPan(); this.applyView();
    } });
  }

  /** Lumière rasante venue du fond à gauche de l'écran, quel que soit l'angle de vue : mêmes ombres longues vers le joueur. */
  private placeLights() {
    const sp = this.turn(-16, -12); this.sun.position.set(sp.x, 11, sp.z); this.sun.target.position.set(0, 0, 0);
    const rp = this.turn(8, 10); this.rim.position.set(rp.x, 5, rp.z);
    if (!this.cells.length) return;
    const xs = this.cells.map(c => this.w(c.q, c.r).x), zs = this.cells.map(c => this.w(c.q, c.r).z);
    this.amb.appliquer(this.big, { lanternes: this.lanternes, ex: Math.max(...xs) - Math.min(...xs), ez: Math.max(...zs) - Math.min(...zs), cx: (Math.max(...xs) + Math.min(...xs)) / 2, cz: (Math.max(...zs) + Math.min(...zs)) / 2, sol: WATER_Y + 0.03 });
  }
  private wantStretch(shape: string) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    return pcLook() && shape === 'allonge' && isBig(w, h) ? PC_STRETCH : 1;
  }
  /** Décor et pions agrandis seulement sur grand écran vu de côté ; renvoie vrai si ça a changé. */
  /** Objets du décor à charger dès que le dessin est posé à l'écran. */
  private attente: (() => void) | null = null;
  private applyBig() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const big = !!this.decor && this.yaw === 0 && isBig(w, h);
    if (this.decor) this.decor.visible = big;
    if (this.floor) this.floor.visible = !big;
    this.backdrop.group.visible = big;
    const nat = big, bg = new THREE.Color(nat ? E.INK.bg : TH().bg3d); E.applyInkLight(this.ink, big);
    (this.scene.background as THREE.Color).copy(bg); (this.scene.fog as THREE.Fog).color.copy(bg); this.renderer.setClearColor(bg);
    const ch = big !== this.big; this.big = big; if (big && this.attente) { const f = this.attente; this.attente = null; f(); } this.placeLights();
    if (big && !this.figurines && figurinesOn()) { // figurines modélisées (Meshy), chargées à part : remplacent les pions dès qu'elles arrivent
      this.figurines = 'charge';
      Promise.all([loadFigurines(), animOn() ? loadAnimFigs() : Promise.resolve({} as AnimLib)]).then(async ([lib, al]) => { this.figLib = lib; this.animLib = al;
        await this.chauffe.peintures((this.last?.pawns ?? []).flatMap(p => { const f = this.animFor(p) || this.figFor(p); return [f?.mat, (f as AnimFig | null)?.horse?.mat].filter(m => !!m); })); // leurs peintures d'abord, une par une
        this.figurines = 'ok'; if (this.last) this.update(this.last); this.request(); })
        .catch(e => { console.warn('figurines 3D', e); this.figurines = 'erreur'; });
    }
    return ch;
  }
  /** Figurine à montrer pour ce pion (PC seulement), ou null : pion en bois. */
  private figFor(p: { type: UnitType; owner: Player }) { return this.big ? pickFig(this.figLib, p.type, p.owner) : null; }
  /** Figurine en route : le pion attend sans corps, au lieu de montrer l'ancien pion en bois. */
  private enRoute() { return this.big && this.figurines === 'charge'; }
  /** Pour les tests : pions en bois montrés en ce moment (aucun sur PC, même pendant le chargement). */
  bois3d() { return [...this.pawns.values()].filter(e => e.obj.getObjectByName('bois')).length; }
  /** Figurine animée (Meshy) pour ce pion, s'il y en a une : remplace la figurine fixe. */
  private animFor(p: { type: UnitType; owner: Player; robe?: Robe }) { return this.big && this.figLib ? pickAnim(this.animLib, p.type, p.owner, p.robe) : null; }
  /** Angle qui tourne une figurine (face à +z) vers la zone adverse, un peu vers la caméra. */
  private faceYaw(owner: Player) {
    const v = this.last; if (!v) return 0;
    const c = [new THREE.Vector3(), new THREE.Vector3()], n = [0, 0];
    v.cells.forEach(h => { const z = v.zone(h.q, h.r); if (z === 0 || z === 1) { const w = this.w(h.q, h.r); c[z].x += w.x; c[z].z += w.z; n[z]++; } });
    if (!n[0] || !n[1]) return 0;
    const d = c[1 - owner].multiplyScalar(1 / n[1 - owner]).sub(c[owner].multiplyScalar(1 / n[owner])).normalize(), back = this.turn(0, 1);
    return Math.atan2(d.x + back.x * FACE_CAM, d.z + back.z * FACE_CAM); // un peu tournées vers la caméra : de 3/4 plutôt que de profil
  }
  /** Pour les tests : figurines posées (id, arme tenue). */
  figures3d() { return [...this.pawns].filter(([, e]) => e.obj.getObjectByName('figurine')).map(([id, e]) => ({ id, weapon: (e.obj.getObjectByName('arme')?.userData.weapon as WeaponKey | undefined) || null, socle: !!e.obj.getObjectByName('socle'), anneau: !!e.obj.getObjectByName('anneau'), anim: (e.obj.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined)?.now() || null })); }
  /** Pour les tests : cases dont les bambous/roseaux de devant sont écartés, et cases qui en ont. */
  fronts3d() { return { faded: [...this.fronts].filter(([, m]) => (m.material as THREE.Material).opacity < 1).map(([k]) => k), all: [...this.fronts.keys()] }; }
  /** Pour les tests : grand écran avec décor actif. */
  bigView() { return this.big; }
  /** Pour les tests : angle de vue (0 = de côté / depuis le bas, -90 = depuis la zone rouge). */
  viewAngle() { return Math.round(this.yaw * 180 / Math.PI); }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    if (!this.terrainKey) return;
    if (this.last && this.wantStretch(this.shape) !== this.sx) { this.terrainKey = ''; this.update(this.last); } // passage grand écran ↔ petit : cases étirées ou non
    if (this.applyBig() && this.last) this.update(this.last);
    this.fit();
  }

  // ---------- pions en bois ----------
  private got<T>(k: string, make: () => T): T { if (!this.cache.has(k)) this.cache.set(k, make()); return this.cache.get(k) as T; }
  /** Tiges et roseaux devant un pion : transparents dans les cases occupées ; ceux des autres cases sont dessinés ensemble, d'un coup. */
  private ecarter(occ: Set<string>) {
    const sig = [...this.fronts.keys()].filter(k => occ.has(k)).join(' ');
    if (this.frontsLot?.decor === this.decor && this.frontsLot?.sig === sig) return;
    const vieux = this.frontsLot; if (vieux) { vieux.mesh.removeFromParent(); vieux.mesh.geometry.dispose(); this.frontsLot = undefined; }
    const pleins: THREE.BufferGeometry[] = [];
    this.fronts.forEach((m, k) => { const mat = m.material as THREE.MeshStandardMaterial, on = occ.has(k); mat.opacity = on ? 0.25 : 1; mat.depthWrite = !on; m.castShadow = !on; m.visible = on; if (!on) pleins.push(m.geometry); });
    if (!this.decor || !this.fronts.size) return;
    const mesh = E.planteEncre(pleins.length ? E.fusion(pleins) : new THREE.BufferGeometry(), true); mesh.name = 'tiges'; mesh.visible = pleins.length > 0;
    this.decor.add(mesh); this.frontsLot = { decor: this.decor, sig, mesh };
  }
  /** Arbres posés : chacun s'efface seul, d'après sa vraie forme (cache3d.ts). */
  private planter(fronts: Map<string, THREE.Object3D[]>) {
    this.arbres = [...fronts.values()].map(objs => {
      const m = objs[0] as THREE.InstancedMesh, g = m.geometry, monde = new THREE.Matrix4(); m.getMatrixAt(0, monde);
      const vol: Volume = g.userData.volume ||= volume(g.getAttribute('position').array, g.index?.array || null);
      if (!g.boundingSphere) g.computeBoundingSphere();
      return { vol, monde, inv: monde.clone().invert(), boule: g.boundingSphere!.clone().applyMatrix4(monde), objs, op: 1, mats: objs.map(o => (o as THREE.Mesh).material as THREE.Material) };
    });
  }
  /** Points d'un pion à garder visibles : le corps, puis la toile du fanion. */
  private reperes(e: { obj: THREE.Group; h: number; fan: Voile }) {
    const p = e.obj.position, h = e.h * e.obj.scale.y, monte = (e.obj.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined)?.horse();
    const cote = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(monte ? 0.3 : 0.13); // le cheval est plus long qu'un homme
    const corps = [0.15, 0.4, 0.65, 0.9].flatMap(f => [-1, 0, 1].map(k => new THREE.Vector3(p.x, p.y + h * f, p.z).addScaledVector(cote, k)));
    e.fan.objet.updateWorldMatrix(true, false);
    const toile = [0.1, 0.4, 0.7, 0.95].flatMap(f => [0.2, 0.8].map(k => new THREE.Vector3(e.fan.largeur * k, FANION.hampe - FANION.toile * f, 0).applyMatrix4(e.fan.objet.matrixWorld)));
    return [corps, toile];
  }
  /** Part (0 à 1) d'un pion que cet arbre cache au joueur : la plus grande entre le corps et le fanion. */
  private partCachee(a: { vol: Volume; inv: THREE.Matrix4; boule: THREE.Sphere }, reperes: THREE.Vector3[][]) {
    const cam = this.camera.position, ligne = new THREE.Line3(reperes[0][4], cam), pres = ligne.closestPointToPoint(a.boule.center, true, new THREE.Vector3());
    if (pres.distanceTo(a.boule.center) > a.boule.radius + 1.6) return 0;
    const oeil = cam.clone().applyMatrix4(a.inv);
    return Math.max(...reperes.map(l => l.filter(p => coupe(a.vol, p.clone().applyMatrix4(a.inv), oeil)).length / l.length));
  }
  /** Arbres devant un pion : effacés en douceur (tout de suite en mode rapide). Vrai tant que ça change. */
  private effacerArbres(vite: boolean) {
    if (!this.arbres.length) return false;
    const pions = [...this.pawns.values()].map(e => this.reperes(e));
    let bouge = false;
    this.arbres.forEach(a => {
      const but = aEffacer(Math.max(0, ...pions.map(p => this.partCachee(a, p))), a.op < 1) ? EFFACE : 1; if (a.op === but) return;
      if (a.op === 1) aPart(a.objs, true);
      a.op = vite || Math.abs(but - a.op) < 0.03 ? but : a.op + (but - a.op) * 0.15; bouge ||= a.op !== but;
      a.mats.forEach(m => { const t = a.op < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = a.op; m.depthWrite = a.op > 0.9; });
      const plein = a.objs[0] as THREE.InstancedMesh; plein.renderOrder = a.op < 1 ? 7 : 0;
      if (a.op < 1 && !a.fond) { a.fond = fondArbre(plein); plein.parent!.add(a.fond); }
      if (a.fond) a.fond.visible = a.op < 1;
      if (a.op === 1) aPart(a.objs, false); else a.objs.forEach(o => { if (o.name === 'ink') o.visible = a.op > 0.9; });
    });
    return bouge;
  }
  /** Pour les tests : arbres effacés en ce moment, et leur nombre. */
  arbres3d() { return { effaces: this.arbres.filter(a => a.op < 1).length, total: this.arbres.length }; }
  /** Pour les tests : ce qui reste visible des arbres effacés, de 0 (invisibles) à 1 (pleins), comparé pixel par pixel à l'écran. */
  resteArbres() {
    const L = this.arbres.filter(a => a.op < 1), cv = this.renderer.domElement, c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d', { willReadFrequently: true })!;
    const photo = (vu: boolean, op: number) => { L.forEach(a => { a.objs[0].visible = vu; if (a.fond) a.fond.visible = vu; a.mats[0].opacity = op; }); this.renderer.render(this.scene, this.camera); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const sans = photo(false, 1), plein = photo(true, 1), efface = photo(true, EFFACE); let a = 0, b = 0;
    for (let i = 0; i < sans.length; i++) { const d = Math.abs(plein[i] - sans[i]); if (i % 4 < 3 && d > 24) { a += Math.abs(efface[i] - sans[i]); b += d; } }
    return { arbres: L.length, reste: b ? a / b : 0 };
  }
  /** Pour les tests : chaque arbre (modèle, place, effacé ou non) et les points de chaque pion, pour refaire le calcul sur les vraies facettes. */
  regard3d() { return { cam: this.camera.position, arbres: this.arbres.map(a => ({ geo: (a.objs[0] as THREE.Mesh).geometry, inv: a.inv, efface: a.op < 1 })), pions: [...this.pawns.values()].map(e => this.reperes(e)) }; }
  /** Termine tout de suite les marches en cours ; vrai s'il y en avait une. */
  finirMarche() { let oui = false; this.pawns.forEach(e => { if (e.walk?.turn) { oui = true; e.walk.t0 = -1e9; } }); if (oui) this.request(); return oui; }
  /** Ajoute un objet au décor ; il n'apparaît qu'une fois prêt, sans figer l'image (chauffe.ts). Rien à préparer : tout de suite. */
  private montrer(dans: THREE.Object3D, o: THREE.Object3D, puis?: () => void) {
    o.visible = false; dans.add(o); const voir = () => { if (this.decor !== dans) return; o.visible = true; puis?.(); this.request(); }, p = this.chauffe.objet(o, this.camera, this.scene);
    if (!p) { voir(); return null; } return p.then(voir);
  }
  private pawnObj(p: PawnView) {
    const fig = this.figFor(p), enRoute = !fig && this.enRoute();
    const H = fig || enRoute ? FIG_H : PAWN_H[p.type];
    const body = this.got('body' + p.type, () => {
      const prof = pawnProfile(H).map(([r, y]) => new THREE.Vector2(r, y));
      return new THREE.LatheGeometry(prof, 22);
    });
    const woodMat = this.got('wood', () => new THREE.MeshStandardMaterial({ map: this.wood, roughness: 0.62, color: 0xe8d2b2 }));
    // lignes de rang laquées (couleur du clan) : 3 roi, 2 cavalier, 1 soldat
    const band = this.got('band' + p.type, () => merge(rankLineY(RANK_LINES[p.type]).map(f => {
      // bandes coniques collées à la base évasée (face au regard : les 3 lignes du roi restent distinctes)
      const prof = pawnProfile(H).slice(1, -1), rAt = (y: number) => {
        for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); }
        return prof[prof.length - 1][0];
      };
      const h = 0.045 * H, y = f * H;
      return new THREE.CylinderGeometry(rAt(y + h / 2) + 0.012, rAt(y - h / 2) + 0.012, h, 28, 1, true).translate(0, y, 0);
    })));
    const lac = this.got('lac' + p.owner + aspectAdverse(), () => new THREE.MeshStandardMaterial({ color: RANK_COL[p.owner], roughness: 0.32, metalness: 0.05 }));
    const capGeo = this.got('cap', () => new THREE.CircleGeometry(0.288 * PAWN_W, 32).rotateX(-Math.PI / 2));
    const capMat = this.got('capm' + p.type + p.owner + aspectAdverse(), () => {
      const tex = canvasTex(128, 128, c => { c.fillStyle = TEAM[p.owner]; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); });
      const img = new Image();
      img.onload = () => { const c = (tex.image as HTMLCanvasElement).getContext('2d')!; c.clearRect(0, 0, 128, 128); c.drawImage(img, 0, 0, 128, 128); tex.needsUpdate = true; this.request(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-20 -20 40 40">${token(p.type, p.owner, 19.4)}</svg>`);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
    });
    const g = new THREE.Group();
    if (fig) { // PC : figurine sur son socle laqué, tournée vers l'ennemi, arme en main si on la connaît
      const fo = { type: p.type, owner: p.owner, weapon: p.weapon, radius: 0.36 * PAWN_W, plateau: true, lines: RANK_LINES[p.type], lacquer: new THREE.Color(RANK_COL[p.owner]).getHex(), top: new THREE.Color(TEAM[p.owner]).getHex(), wood: woodMat, style: socleStyle() };
      const af = socleStyle() === 'anneau' ? this.animFor(p) : null, f = af ? buildAnimFigure(af, fo) : buildFigure(fig, fo);
      f.rotation.y = this.faceYaw(p.owner); g.add(f);
    } else if (enRoute) g.add(pionEnAttente(0.36 * PAWN_W, new THREE.Color(TEAM[p.owner]).getHex()));
    else {
      const m1 = new THREE.Mesh(body, woodMat), m2 = new THREE.Mesh(band, lac), m3 = new THREE.Mesh(capGeo, capMat);
      m3.position.y = H + 0.003; m3.rotation.y = this.yaw; // picto du dessus lisible depuis la caméra
      m1.name = 'bois'; m1.castShadow = m2.castShadow = true; m1.receiveShadow = true;
      g.add(m1, m2, m3);
    }
    // fanion dans le dos (Hervé, 23/12/2026) ; posé et penché avec le corps par suivreDos
    const fan = p.etendard ? fanionObjectif(p.etendard, p.id * 1.3, () => this.request()) : fanion(p.owner, p.type, p.id * 1.3, p.level - 1), dos = new THREE.Group(); dos.name = 'dos'; dos.visible = this.big;
    fan.objet.traverse(o => { o.userData.fanion = true; }); dos.add(fan.objet); dos.scale.setScalar(1 / PC_PAWN); dos.position.y = H * 0.62; g.add(dos);
    const withShield = p.guard, ns = this.big ? 0 : p.level - 1, n = ns + (withShield ? 1 : 0); // sur PC, le niveau se lit sur la toile du fanion (choix C d'Hervé, 24/12/2026)
    if (n) {
      const K = 4, xs = new THREE.Sprite(this.got('xp' + ns + (withShield ? 'b' : ''), () => new THREE.SpriteMaterial({ fog: false, map: canvasTex(32 * K * n, 32 * K, c => {
        c.scale(K, K);
        if (withShield) { c.save(); c.translate(16, 16); c.scale(1.25, 1.25); c.translate(-12, -12.3); drawShield(c); c.restore(); }
        drawStars(c, ns, withShield ? 1 : 0);
      }), transparent: true, depthWrite: false })));
      xs.name = ns > 0 ? 'xp' : 'garde'; xs.userData.level = p.level; xs.userData.guard = withShield; xs.renderOrder = 4; // devant les traits de zone et de case, qui le barraient
      if (this.big) { xs.scale.setScalar(ECUSSON.s); xs.position.set(fan.largeur * 0.6, FANION.hampe + ECUSSON.dy, 0); xs.userData.base = ECUSSON.s; fan.objet.add(xs); }
      else { xs.scale.set(XP_BOIS * n, XP_BOIS, 1); xs.position.set(0, H + 0.3, 0); g.add(xs); }
    }
    g.traverse(o => { o.userData.id = p.id; });
    return { obj: g, h: H, fan };
  }

  /** Signe d'attaque : sceau rouge à deux lames croisées (choix B d'Hervé, 23/12/2026 : la croix blanche sur un rond rouge disait « interdit »). */
  private sceauMat() {
    return this.got('sceau', () => {
      const tex = canvasTex(192, 192, () => {}), img = new Image();
      img.onload = () => { (tex.image as HTMLCanvasElement).getContext('2d')!.drawImage(img, 0, 0, 192, 192); tex.needsUpdate = true; this.request(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SCEAU_ATTAQUE);
      return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
    });
  }
  private spriteMat(kind: string) {
    return this.got('spr' + kind, () => {
      const tex = canvasTex(64, 64, c => {
        if (kind[0] === 'n') { // PC : le nombre de pas seul, crème cerné d'un trait d'encre fin (choix d'Hervé, 22/12/2026)
          c.font = '700 44px Faustina, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
          c.strokeStyle = '#1c1613'; c.lineWidth = 7; c.strokeText(kind.slice(1), 32, 35); c.fillStyle = '#f7ecca'; c.fillText(kind.slice(1), 32, 35);
        } else {
          c.fillStyle = '#E3C468'; c.beginPath(); c.arc(32, 32, kind === 'dot' ? 16 : 25, 0, 7); c.fill(); c.strokeStyle = '#1c1916'; c.lineWidth = 3; c.stroke();
          if (kind !== 'dot') { c.fillStyle = '#1c1916'; c.font = '700 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(kind, 32, 34); }
        }
      });
      return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, ...(kind[0] === 'n' ? { depthTest: false, toneMapped: false, fog: false } : {}) });
    });
  }

  /** Cases de l'objectif : voile et contour rouges, et un étendard au fond d'une case (maquette A choisie par Hervé le 21/12/2026). */
  private drawGoal(v: BoardView) {
    const sig = v.goal ? [v.terrainKey, this.sx, this.yaw, this.big, v.goal.kanji, v.goal.cells.map(c => key(c.q, c.r)).join(' '), (v.goal.riz || []).join()].join('|') : '';
    if (sig === this.goalSig) return;
    this.goalSig = sig;
    this.buts.forEach(b => b.libere()); this.goalGroup.children.forEach(o => (o as THREE.Mesh).geometry?.dispose());
    this.goalGroup.clear(); this.buts = [];
    if (!v.goal) return;
    if (v.goal.riz) { // le riz se voit : ni cases rouges, ni grand étendard, une petite bannière par réserve encore entière (choix A d'Hervé, 02/01/2027)
      const dos = this.turn(0, -1), cote = this.turn(0.62, -0.1), sol = (x: number, z: number) => this.auSol(x, z, 0.1);
      v.goal.cells.forEach(c => {
        const w = this.w(c.q, c.r), x = w.x + dos.x * 0.45, z = w.z + dos.z * 0.45, brule = v.goal!.riz!.includes(key(c.q, c.r));
        this.goalGroup.add(reserve(x, z, sol, brule)); if (brule) return;
        const e = etendardObjectif(v.goal!.kanji, () => this.request()); e.objet.scale.setScalar(0.62); e.objet.position.set(x + cote.x, sol(x, z), z + cote.z); this.goalGroup.add(e.objet); this.buts.push(e);
      });
      return;
    }
    const set = new Set(v.goal.cells.map(c => key(c.q, c.r))), fills: THREE.BufferGeometry[] = [], edges: THREE.BufferGeometry[] = [];
    // coin i d'une case ; le bord entre les coins i et i + 1 touche la voisine NEAR[i]
    const NEAR = [[0, -1], [-1, 0], [-1, 1], [0, 1], [1, 0], [1, -1]], corner = (c: Hex, i: number) => { const p = toWorld(c.q, c.r), a = Math.PI / 2 + i * Math.PI / 3; return new THREE.Vector2((p.x + Math.cos(a)) * this.sx, p.z - Math.sin(a)); };
    v.goal.cells.forEach(c => {
      const t = this.terrain[key(c.q, c.r)] || 'plaine', w = this.w(c.q, c.r), y = markY(t) + 0.01;
      const f = new THREE.ShapeGeometry(hexShape(1)).rotateX(-Math.PI / 2); f.scale(this.sx, 1, 1); f.translate(w.x, y, w.z); fills.push(f);
      NEAR.forEach(([dq, dr], i) => {
        if (set.has(key(c.q + dq, c.r + dr))) return;
        const a = corner(c, i), b = corner(c, (i + 1) % 6), len = a.distanceTo(b);
        const g = new THREE.BoxGeometry(len + 0.05, 0.03, 0.07); g.rotateY(-Math.atan2(b.y - a.y, b.x - a.x)); g.translate((a.x + b.x) / 2, y + 0.03, (a.y + b.y) / 2); edges.push(g);
      });
    });
    const fm = new THREE.Mesh(merge(fills), this.got('goalf', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xb3352a, transparent: true, opacity: 0.26, depthWrite: false })));
    // le contour se devine à travers les hautes herbes : dessiné une 2e fois, pâle, sans tenir compte de ce qui est devant
    const eg = merge(edges), em = new THREE.Mesh(eg, this.got('goale', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xc3362b })));
    const eb = new THREE.Mesh(eg.clone(), this.got('goalb', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xc3362b, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false })));
    this.goalGroup.add(fm, em, eb);
    if (!v.goal.kanji) return; // le messager porte lui-même l'étendard : un second au bord ferait croire à deux cavaliers
    // étendard au fond de la case du milieu de la liste
    const c0 = v.goal.cells[Math.floor((v.goal.cells.length - 1) / 2)], t0 = this.terrain[key(c0.q, c0.r)] || 'plaine', w0 = this.w(c0.q, c0.r), back = this.turn(0, -1);
    // toile écrue, grand kanji noir, sans emblème : à ne pas confondre avec les fanions des clans (Hervé, 23/12/2026)
    const ban = etendardObjectif(v.goal.kanji, () => this.request()); ban.objet.position.set(w0.x + back.x * 0.72, TOP[t0], w0.z + back.z * 0.72);
    this.goalGroup.add(ban.objet); this.buts.push(ban);
  }
  /** Pour les tests : cases marquées comme objectif et étendard posé. */
  goal3d() { return { cells: this.last?.goal?.cells.length || 0, etendard: !!this.goalGroup.getObjectByName('etendard') }; }

  // ---------- mise à jour ----------
  private last: BoardView | null = null;
  update(v: BoardView) {
    this.last = v;
    if (v.terrainKey !== this.terrainKey) { this.buildTerrain(v); this.terrainKey = v.terrainKey; }
    this.drawGoal(v);
    const fast = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seen = new Set<number>();
    // chemin de ceux qui bougent, et case d'où vient chaque attaquant : l'attaquant et le défenseur se font face de part et d'autre du bord
    const chemins = new Map<number, Hex[]>(), board = new Set(v.cells.map(c => key(c.q, c.r)));
    v.pawns.forEach(p => {
      const e = this.pawns.get(p.id); if (!e || key(e.cell.q, e.cell.r) === key(p.q, p.r)) return;
      const cells = gridPath<Hex>(e.cell, { q: p.q, r: p.r }, c => key(c.q, c.r), c => HEX_DIRS.map(([dq, dr]) => ({ q: c.q + dq, r: c.r + dr })).filter(n => board.has(key(n.q, n.r))),
        c => (v.pawns.some(o => o.owner !== p.owner && o.q === c.q && o.r === c.r) ? Infinity : moveCost(v.terrain[key(c.q, c.r)] || 'plaine', p.type)));
      chemins.set(p.id, cells); e.de = cells[cells.length - 2];
    });
    /** Écart avec le centre de la case et regard, quand plusieurs pions s'y trouvent. */
    const duel = (p: PawnView) => {
      if (p.of <= 1) return null;
      const la = v.pawns.filter(o => o.q === p.q && o.r === p.r), att = la.filter(o => o.attacking), c = this.w(p.q, p.r);
      const cote = (o: PawnView) => { const d = this.pawns.get(o.id)?.de, w = d && key(d.q, d.r) !== key(o.q, o.r) ? this.w(d.q, d.r) : this.w(o.q + (o.owner ? 1 : -1), o.r); return { x: w.x - c.x, z: w.z - c.z }; };
      const chef = p.attacking ? p : att[0], s = chef ? cote(chef) : { x: SQ3 * this.sx, z: 0 };
      const memes = p.attacking ? att.filter(o => { const x = cote(o); return Math.hypot(x.x - s.x, x.z - s.z) < 0.1; }) : la.filter(o => !o.attacking);
      const o = placeDuel(!!p.attacking, s, memes.indexOf(p), memes.length);
      return { ...o, regard: chef ? Math.atan2(p.attacking ? -s.x : s.x, p.attacking ? -s.z : s.z) : null };
    };
    v.pawns.forEach(p => {
      seen.add(p.id);
      const sig = [p.type, p.owner, p.etendard, p.robe, p.owner ? aspectAdverse() : '', p.guard, p.level, this.yaw, this.figFor(p) ? 'fig' + (p.weapon || '') + (this.animFor(p) ? 'a' : '') : this.enRoute() ? 'route' : ''].join();
      let e = this.pawns.get(p.id);
      const t = this.terrain[key(p.q, p.r)] || 'plaine', w = this.w(p.q, p.r), du = duel(p), x = p.pose?.x ?? w.x + (du?.dx || 0), z = p.pose?.z ?? w.z + (du?.dz || 0);
      // le pion en bois sélectionné se soulève un peu ; pas la figurine, posée au sol, que l'anneau doré désigne déjà (Hervé, 20/12/2026 : petit sursaut au clic)
      const to = new THREE.Vector3(x, (p.pose ? this.sol?.(x, z) ?? TOP[t] : du?.dx || du?.dz ? this.auSol(x, z, TOP[t]) : TOP[t]) + (v.sel === p.id && !this.figFor(p) && !this.enRoute() ? 0.12 : 0), z);
      if (e && e.sig !== sig) { this.pawnGroup.remove(e.obj); const fresh = this.pawnObj(p); fresh.obj.position.copy(e.obj.position); const fo = fresh.obj.getObjectByName('figurine'), fe = e.obj.getObjectByName('figurine'); if (fo && fe) fo.rotation.y = fe.rotation.y; e.fan.libere(); e = { ...e, obj: fresh.obj, h: fresh.h, fan: fresh.fan, sig }; this.pawns.set(p.id, e); this.pawnGroup.add(e.obj); }
      if (!e) { const n = this.pawnObj(p); e = { obj: n.obj, fan: n.fan, sig, to: to.clone(), h: n.h, cell: { q: p.q, r: p.r } }; e.obj.position.copy(to); this.pawns.set(p.id, e); this.pawnGroup.add(e.obj); }
      e.obj.scale.setScalar(this.big ? PC_PAWN : 1);
      e.rest = p.pose?.regard ?? du?.regard ?? this.faceYaw(p.owner);
      // marche de case en case, tourné dans le sens de la marche, puis retour à sa pose (Hervé, 20/12/2026 : les pions sautaient d'une case à l'autre)
      const dest = key(p.q, p.r), moved = key(e.cell.q, e.cell.r) !== dest;
      if (fast) { e.obj.position.copy(to); e.walk = undefined; const fo = e.obj.getObjectByName('figurine'); if (fo) fo.rotation.y = e.rest; }
      else if (moved) {
        const cells = chemins.get(p.id) || [e.cell, { q: p.q, r: p.r }];
        const pts = [e.obj.position.clone(), ...cells.slice(1, -1).map(c => { const w = this.w(c.q, c.r); return new THREE.Vector3(w.x, TOP[v.terrain[key(c.q, c.r)] || 'plaine'], w.z); }), to.clone()];
        e.walk = { pts, t0: performance.now(), step: PLATEAU_STEP_MS, dest, turn: true };
        if (v.pawns.length === this.pawns.size) marcher(cells.slice(1).map(c => v.terrain[key(c.q, c.r)] || 'plaine'), p.type, PLATEAU_STEP_MS);
        this.walkSeen.push({ id: p.id, cells: pts.length - 1, ms: walkMs(e.walk), pts: pts.map(q => ({ x: q.x, z: q.z })) });
      } else if (e.walk) e.walk.pts[e.walk.pts.length - 1] = to.clone(); // même destination : on ne recommence pas la marche (sélection, autre pion sur la case)
      else if (e.obj.position.distanceTo(to) > 0.05) e.walk = { pts: [e.obj.position.clone(), to.clone()], t0: performance.now(), step: 380, dest, turn: false }; // place dans la case qui change
      e.to = to; e.cell = { q: p.q, r: p.r };
    });
    [...this.pawns.keys()].forEach(id => { if (!seen.has(id)) { const e = this.pawns.get(id)!; this.pawnGroup.remove(e.obj); e.fan.libere(); this.pawns.delete(id); } });
    const occ = new Set(v.pawns.map(p => key(p.q, p.r)));
    this.ecarter(occ);

    this.markGroup.children.forEach(o => { if ((o as THREE.Mesh).geometry && !(o instanceof THREE.Sprite)) (o as THREE.Mesh).geometry.dispose(); });
    this.markGroup.clear();
    const gold = this.got('goldm', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xe3c468, transparent: true, opacity: 0.32, depthWrite: false }));
    const rouge = (cache: boolean) => this.got('redm' + cache, () => new THREE.MeshBasicMaterial({ fog: false, color: 0xc3362b, transparent: true, opacity: cache ? 0.45 : 0.95, depthWrite: false, depthTest: !cache }));
    // forêt : voile vert clair, sinon le doré rendait la mousse brune comme la vase du marais (Hervé, 23/12/2026)
    const mousse = this.got('moussem', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xbfd06a, transparent: true, opacity: 0.26, depthWrite: false }));
    const eau = this.got('eaum', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xd3e2dc, transparent: true, opacity: 0.2, depthWrite: false })); // marais : l'eau reste bleue
    const ringGeo = (a: number, b: number) => this.got('ring' + a + b, () => new THREE.RingGeometry(a, b, 6, 1, Math.PI / 2).rotateX(-Math.PI / 2));
    v.marks.forEach(m => {
      const t = this.terrain[key(m.q, m.r)] || 'plaine', w = this.w(m.q, m.r), y = markY(t);
      if (m.attack) {
        // contour fin de la case, encore visible, plus pâle, là où les herbes et les rochers le cachent
        [false, true].forEach(cache => { const e = this.surSol(m.q, m.r, 0.88, 0.94, rouge(cache), 0.012) || new THREE.Mesh(ringGeo(0.88, 0.94), rouge(cache)); if (!e.userData.sol) { e.position.set(w.x, y + 0.012, w.z); e.scale.x = this.sx; } e.renderOrder = 4; this.markGroup.add(e); });
        const s = new THREE.Sprite(this.sceauMat()); s.position.set(w.x, y + 1.75, w.z); s.userData = { q: m.q, r: m.r, sceau: SCEAU_PX }; s.center.set(0.95, 0.5); /* à gauche de la hampe : le fanion et ses chevrons restent lisibles */ s.renderOrder = 10; this.markGroup.add(s);
      } else {
        if (!m.spot) { const f = this.surSol(m.q, m.r, 0, 0.9, t === 'bambou' ? mousse : t === 'riziere' ? eau : gold) || new THREE.Mesh(this.got('fill', () => new THREE.ShapeGeometry(hexShape(0.9)).rotateX(-Math.PI / 2)), gold); if (!f.userData.sol) { f.position.set(w.x, y, w.z); f.scale.x = this.sx; } this.markGroup.add(f); }
        const s = new THREE.Sprite(this.spriteMat(m.spot ? 'dot' : (this.big ? 'n' : '') + m.cost)); s.position.set(w.x, y + 0.3, w.z); s.userData = { q: m.q, r: m.r, rond: m.spot ? 0.5 : 0.7, pas: !m.spot && this.big }; s.renderOrder = 10; this.markGroup.add(s);
      }
    });
    if (this.big && this.fronts.size) v.pawns.forEach(p => { // paysage : vaguelettes autour d'un pion dans le marais
      if (this.terrain[key(p.q, p.r)] !== 'riziere') return; const w = this.w(p.q, p.r);
      [0.42, 0.56].forEach((r0, i) => { const m = new THREE.Mesh(this.got('rip' + i, () => new THREE.RingGeometry(r0, r0 + 0.03, 32).rotateX(-Math.PI / 2)), this.got('ripm', () => new THREE.MeshBasicMaterial({ color: 0xe8eee8, transparent: true, opacity: 0.5, depthWrite: false })));
        m.position.set(w.x, WATER_Y + 0.004, w.z); this.markGroup.add(m); });
    });
    if (v.sel !== null) {
      const p = v.pawns.find(x => x.id === v.sel);
      if (p) { // sur une montagne, cadre fin au bord du sommet : plus large, il coulait sur la marche de roche
        const t = this.terrain[key(p.q, p.r)] || 'plaine', w = this.w(p.q, p.r); const selm = this.got('selm', () => new THREE.MeshBasicMaterial({ fog: false, color: 0xe3c468 })), r = this.surSol(p.q, p.r, t === 'colline' ? 0.54 : 0.55, t === 'colline' ? 0.63 : 0.88, selm, 0.002) || new THREE.Mesh(ringGeo(0.55, 0.88), selm); if (!r.userData.sol) { r.position.set(w.x, markY(t) + 0.002, w.z); r.scale.x = this.sx; } this.markGroup.add(r); }
    }
    this.taillerRonds();
    this.request();
  }
  /** Voile ou contour d'une case, posé sur le relief du paysage : à plat, les bosses du sol le perçaient en plaques brunes (Hervé, 23/12/2026).
   *  a, b : rayons (0 = case pleine). Null sans paysage : le plan simple garde ses marques plates. */
  private surSol(q: number, r: number, a: number, b: number, mat: THREE.Material, plus = 0) {
    if (!this.big || !this.sol) return null;
    const c = this.w(q, r), t = this.terrain[key(q, r)], eau = t === 'riziere', mont = t === 'colline', { pos, idx } = voileCase(c.x, c.z, this.sx, a, b, (x, z) => (eau ? Math.max(this.sol!(x, z), WATER_Y) : this.sol!(x, z)) + (mont ? 0.035 : 0.02) + plus, mont); // marche de roche : voile plus fin, sinon elle le perce
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.userData.sol = true; m.renderOrder = 2; return m;
  }
  /** Case sous la souris arrêtée : un trait crème très fin, l'or restant au pion choisi. Renvoie le milieu de son bord du haut, à l'écran. */
  montrerCase(c: Hex | null) {
    this.survolGroup.children.forEach(o => (o as THREE.Mesh).geometry.dispose()); this.survolGroup.clear(); this.request();
    if (!c) return null;
    const t = this.terrain[key(c.q, c.r)] || 'plaine', w = this.w(c.q, c.r), y = markY(t);
    const mat = this.got('survolm', () => new THREE.MeshBasicMaterial({ color: 0xf3ead2, transparent: true, opacity: 0.7, depthWrite: false, depthTest: false }));
    const m = this.surSol(c.q, c.r, 0.9, 0.935, mat, 0.014) || new THREE.Mesh(new THREE.RingGeometry(0.9, 0.935, 6, 1, Math.PI / 2).rotateX(-Math.PI / 2), mat);
    if (!m.userData.sol) { m.position.set(w.x, y + 0.014, w.z); m.scale.x = this.sx; } m.renderOrder = 4; this.survolGroup.add(m);
    return this.toScreen(new THREE.Vector3(w.x, y, w.z - 0.98));
  }
  /** Le point de l'écran est-il dans le contour de cette case (un peu de marge au bord) ? */
  dansCase(c: Hex, clientX: number, clientY: number) {
    const w = this.w(c.q, c.r), y = markY(this.terrain[key(c.q, c.r)] || 'plaine');
    const p = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 3; return this.toScreen(new THREE.Vector3(w.x + Math.cos(a) * 1.03 * this.sx, y, w.z - Math.sin(a) * 1.03)); });
    return dansContour(p, clientX, clientY);
  }
  /** Repères des cases où aller : même taille à l'écran quel que soit le zoom (Hervé, 22/12/2026 : énormes quand on s'approche).
   *  Nombre de pas : en pixels, à la taille des textes du bandeau (22 px, soit la moitié de la hauteur de l'image avec sa marge). */
  private taillerRonds() {
    this.pawns.forEach(e => { const x = e.obj.getObjectByName('garde'), b = x?.userData.base as number | undefined; if (x && b) x.scale.setScalar(b / this.zoom); }); // écusson : même taille à l'écran de près
    this.markGroup.children.forEach(o => { const u = o.userData; if (u.sceau) o.scale.setScalar(u.sceau / this.pixels(o, 1)); if (u.rond) o.scale.setScalar(u.pas ? 32 / this.pixels(o, 1) : u.rond / (this.big ? this.zoom : 1)); });
  }
  /** Hauteur à l'écran, en pixels, d'un objet haut de `h` à cet endroit. */
  private pixels(o: THREE.Object3D, h: number) { const c = this.camera; return h * this.canvas.clientHeight * c.zoom / (2 * Math.tan(c.fov * Math.PI / 360) * c.position.distanceTo(o.position)); }
  /** Taille des repères de déplacement à l'écran, en pixels (pour les tests). */
  tailleRonds() { return this.markGroup.children.filter(o => o.userData.rond).map(o => this.pixels(o, o.scale.y)); }

  /** Sceaux d'attaque affichés : case, taille et place à l'écran, en pixels (pour les tests). */
  sceaux() { return this.markGroup.children.filter(o => o.userData.sceau).map(o => { const px = this.pixels(o, o.scale.y), c = this.toScreen(o.position.clone()); return { q: o.userData.q as number, r: o.userData.r as number, px, x: c.x - px * 0.45, y: c.y }; }); }

  // ---------- rendu à la demande ----------
  private request() { this.dirty = true; if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }
  private frame() {
    // une seule image en attente : un appel direct (tests) annule celle déjà demandée, sinon chaque appel en ajoutait une
    // et elles partaient toutes ensemble à l'image suivante (navigateur figé, partie complète bloquée sur GitHub le 21/12/2026)
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    const now = performance.now();
    let moving = false;
    // un peu de vie (Hervé, 18/12/2026) : les figurines respirent au repos (PC, cadence réduite) et marchent en se balançant
    const calm = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vivant = this.big && !calm && this.visible, breathe = vivant && !this.opts.couvert?.(), idleTick = breathe && now - this.idleAt >= 1000 / IDLE_FPS;
    let figs = 0;
    this.pawns.forEach((e, id) => {
      const fig = !!e.obj.getObjectByName('corps'); if (fig) figs++;
      let walk: number | null = null;
      let heading: number | null = null, turnDir: 'L' | 'R' | null = null, chemin = 0, longueur = 0;
      if (e.walk) {
        const w = walkAt(e.walk, now); longueur = cheminDe(e.walk.pts); chemin = longueur * w.steps / (e.walk.pts.length - 1);
        e.obj.position.set(w.pos.x, this.auSol(w.pos.x, w.pos.z, w.pos.y), w.pos.z); // suit le relief : petit, il s'enfonçait dans les pentes
        if (!fig) e.obj.position.y += Math.sin(Math.PI * w.cell) * 0.15; // pion en bois : un petit bond par case
        if (w.done) { e.obj.position.copy(e.to); e.walk = undefined; } else { moving = true; if (e.walk.turn) { walk = w.steps / 2; heading = w.yaw; this.legs.add(id); } } // jambes seulement pour une vraie marche (Hervé, 20/12/2026 : le pion sélectionné, soulevé, bougeait les jambes)
      }
      const fo = e.obj.getObjectByName('figurine');
      if (fo && e.rest !== undefined) { // tourné dans le sens de la marche, puis retour à sa pose face à l'ennemi
        const want = heading ?? e.rest, rate = Math.PI / TURN_MS * Math.max(16, now - (this.lastFrame || now));
        const dy = angleDiff(fo.rotation.y, want);
        if (Math.abs(dy) > 1e-3) { fo.rotation.y = turnToward(fo.rotation.y, want, rate); moving = true; }
        if (heading === null && Math.abs(dy) > TURN_STEPS) turnDir = dy > 0 ? 'L' : 'R'; // se tourne sur place : le cheval fait quelques pas
        if (heading !== null && Math.abs(angleDiff(fo.rotation.y, heading)) < 0.1 && !this.walkFaced.includes(id)) this.walkFaced.push(id);
      }
      const ctl = e.obj.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined;
      if (ctl) { // figurine animée (Meshy) : marche pendant le déplacement, attente sinon (à cadence réduite au repos)
        ctl.loop(walk !== null ? 'walk' : 'idle'); if (walk !== null && ctl.horse()) ctl.avancer(chemin, longueur); // le galop du cheval suit le chemin fait
        if (turnDir) ctl.turn(turnDir);
        if (walk !== null || idleTick || e.wasWalking || ctl.horse() === 'turn') { if (ctl.update(now)) moving = true; }
        e.wasWalking = walk !== null;
      } else if (fig && (walk !== null || idleTick || e.wasWalking)) { pose(animPart(e.obj)!, now, id * 1.7, breathe, undefined, walk); e.wasWalking = walk !== null; }
      if (this.big) { // fanion : suit le dos, se tourne comme une voile
        const cap = walk !== null ? heading : null, dt = (now - (this.lastFrame || now)) / 1000;
        if (calm) e.fan.repos(); else if (moving || idleTick || cap !== null || e.vire) { e.vire = e.fan.avance(e.vire || cap !== null ? dt : Math.max(dt, (now - (this.idleAt || now)) / 1000), cap); if (e.vire) moving = true; }
        this.suivreDos(e.obj);
      }
    });
    if (this.big) { if (idleTick) this.buts.forEach(b => b.avance((now - (this.idleAt || now)) / 1000, null)); if (this.volOies(now)) moving = true; if (this.effacerArbres(calm)) moving = true; this.fouler(); }
    this.lastFrame = now;
    if (idleTick) { this.idleAt = now; E.WIND.uTime.value = EAU_TEMPS.value = now / 1000; } // herbes hautes : le vent avance au même pas que la respiration
    if (this.visible) noterImage(now, moving);
    if ((this.dirty || moving || idleTick) && this.visible) this.renderNow();
    this.dirty = false;
    if (moving || (vivant && (figs || this.windy()))) this.raf = requestAnimationFrame(() => this.frame());
  }
  /** Hauteur du sol du paysage à cet endroit, au moins `y` : les petites figurines gardent les pieds dehors. */
  private auSol(x: number, z: number, y: number) { return this.big && this.sol ? Math.max(y, this.sol(x, z)) : y; }
  /** Pose le fanion dans le dos de la figurine, penché avec le buste. */
  private suivreDos(obj: THREE.Group) {
    const dos = obj.getObjectByName('dos'), fo = obj.getObjectByName('figurine'), b = fo?.userData.dos as THREE.Bone | null | undefined; if (!dos || !fo) return;
    const a = fo.rotation.y, v = new THREE.Vector3(0, FIG_H * 0.66, 0); dos.quaternion.identity();
    if (b) {
      obj.updateWorldMatrix(true, true); b.getWorldPosition(v);
      const h = fo.userData.hanches as THREE.Bone | null, k = h ? h.getWorldPosition(new THREE.Vector3()) : null;
      if (k) { const p = v.clone().sub(k).normalize().lerp(new THREE.Vector3(0, 1, 0), 0.55).normalize(); dos.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p); }
      obj.worldToLocal(v);
    }
    // au bord de l'écran, la perspective couche les hampes : redressées en partie, pour que les signes restent lisibles
    const M = this.camera.matrixWorldInverse, p0 = obj.position.clone().applyMatrix4(M), p1 = obj.position.clone().setY(obj.position.y + 1).applyMatrix4(M);
    const penche = Math.atan2(p1.x / -p1.z - p0.x / -p0.z, p1.y / -p1.z - p0.y / -p0.z);
    dos.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.camera.getWorldDirection(new THREE.Vector3()), -penche * 0.6));
    const r = 0.13 / PC_PAWN; dos.position.set(v.x - Math.sin(a) * r, v.y - 0.1 / PC_PAWN, v.z - Math.cos(a) * r);
  }
  /** Herbes hautes : écartées autour des pions, un peu plus devant ceux qui marchent. */
  private fouler() {
    const l = [...this.pawns.values()].sort((a, b) => +!!b.walk - +!!a.walk);
    E.PAS.value.forEach((p, i) => { const e = this.visible ? l[i] : undefined; if (e) p.set(e.obj.position.x, e.obj.position.z, e.walk ? 0.62 : 0.5, e.walk ? 0.5 : 0.35); else p.set(0, 0, 1, 0); });
  }
  /** Pour les tests : angle de la toile et marche en cours de chaque pion. */
  fanions3d() { return [...this.pawns].map(([id, e]) => ({ id, angle: e.fan.angle(), visible: !!e.obj.getObjectByName('dos')?.visible, marche: !!e.walk, echelle: e.obj.scale.x })); }
  /** Herbes hautes au vent dans le paysage affiché : la boucle continue pour les faire bouger. */
  private windy() { return !!this.decor?.visible && !!this.decor.getObjectByName('herbesHautes'); }
  /** Pour les tests : herbes hautes (nombre de touffes) et heure du vent. */
  /** Pour les tests : fond peint affiché (nombre de plans). */
  fond3d() { return this.backdrop.group.visible ? this.backdrop.group.children.length : 0; }
  wind3d() { const m = this.decor?.visible ? this.decor.getObjectByName('herbesHautes') as THREE.InstancedMesh | undefined : undefined; return { tufts: m ? m.count : 0, t: E.WIND.uTime.value }; }
  /** Un dessin ; pas de taches de feuillage sur le plateau : l'ombre des arbres qui balancent suffit (ombres3d.ts). */
  renderNow() { poserQualite('plateau'); reglerOmbre(); reglerBrume(this.amb.brume); MONT.on.value = MONT.sol.value ? 1 : 0; this.placerAnneaux(); this.fanionsLot.placer(this.big ? [...this.pawns.values()].map(e => e.fan).filter(f => !f.seul) : []); this.renderer.render(this.scene, this.camera); this.frames++; }
  /** Anneaux au sol des figurines : dessinés ensemble, un lot par clan, à la place de chaque anneau. */
  private placerAnneaux() {
    this.anneaux.forEach(l => { l.count = 0; });
    this.pawns.forEach(e => {
      const r = e.obj.getObjectByName('anneau') as THREE.Mesh | undefined; if (!r) return;
      const mat = r.material as THREE.Material, l = this.anneaux.get(mat) || new THREE.InstancedMesh(r.geometry, mat, 24);
      if (!this.anneaux.has(mat)) { l.name = 'anneaux'; l.frustumCulled = false; l.raycast = () => {}; l.renderOrder = r.renderOrder; l.receiveShadow = r.receiveShadow; l.count = 0; this.anneaux.set(mat, l); this.scene.add(l); }
      if (l.count >= 24) return; // jamais plus de 15 pions en jeu
      r.visible = false; r.updateWorldMatrix(true, false); l.setMatrixAt(l.count++, r.matrixWorld); l.instanceMatrix.needsUpdate = true;
    });
  }
  /** Temps qu'il reste aux marches en cours (ms) : l'adversaire attend que son pion soit arrivé avant d'enchaîner. */
  walkLeft() { let t = 0; const now = performance.now(); this.pawns.forEach(e => { if (e.walk) t = Math.max(t, e.walk.t0 + walkMs(e.walk) - now); }); return Math.max(0, t); }
  /** Pour les tests : relance l'image suivante (après avoir quitté le mode rapide). */
  poke() { this.request(); }

  // ---------- toucher ----------
  pick(clientX: number, clientY: number): Pick {
    this.scene.updateMatrixWorld(); // les pions ont pu bouger depuis la dernière image dessinée
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    // ce que l'œil voit en premier gagne : marque (chiffre doré, cible) ou pion, le plus proche ; sinon la case dessous
    let mh: THREE.Intersection | undefined = this.ray.intersectObjects(this.markGroup.children.filter(o => o instanceof THREE.Sprite), false)[0];
    let ph: THREE.Intersection | undefined = this.ray.intersectObjects(this.pawnGroup.children, true)[0];
    // un fanion passe devant la case du fond : le chiffre ou la case dorée qu'on vise à travers lui gagne, sauf si ce pion est une cible (Hervé, 23/12/2026)
    const th = this.ray.intersectObjects(this.proxies, false)[0], M = this.last?.marks || [];
    if (ph?.object.userData.fanion) {
      const e = this.pawns.get(ph.object.userData.id as number), ici = (h: Hex, attaque: boolean) => M.some(m => m.q === h.q && m.r === h.r && !!m.attack === attaque);
      if (e && !ici(e.cell, true) && (mh || (th && ici(th.object.userData as Hex, false)))) ph = undefined;
    }
    if (mh && ph) { if (mh.distance <= ph.distance) ph = undefined; else mh = undefined; }
    return { unitId: ph ? (ph.object.userData.id as number) : null, cell: th ? { q: th.object.userData.q, r: th.object.userData.r } : null, mark: mh ? { q: mh.object.userData.q, r: mh.object.userData.r } : null };
  }
  private toScreen(v: THREE.Vector3) {
    const r = this.canvas.getBoundingClientRect(), p = v.clone().project(this.camera);
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }
  /** Position à l'écran du centre d'une case (sol). */
  screenOf(q: number, r: number) { const t = this.terrain[key(q, r)] || 'plaine', w = this.w(q, r); return this.toScreen(new THREE.Vector3(w.x, Math.max(TOP[t], WATER_Y), w.z)); }
  /** Position à l'écran du dessus d'un pion (là où le joueur le touche). */
  screenOfUnit(id: number) { const e = this.pawns.get(id); if (!e) return null; const s = e.obj.scale.x; return this.toScreen(e.to.clone().add(new THREE.Vector3(0, e.h * s * 0.8, 0))); }
  /** Un point visible à toucher pour viser la case (q, r), comme le ferait un joueur si un pion la cache en partie. */
  tapCell(q: number, r: number) {
    const t = this.terrain[key(q, r)] || 'plaine', w = this.w(q, r), y = markY(t);
    const cand = [new THREE.Vector3(w.x, y + 0.3, w.z), new THREE.Vector3(w.x, y, w.z)];
    for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; cand.push(new THREE.Vector3(w.x + Math.cos(a) * 0.55, y, w.z - Math.sin(a) * 0.55)); }
    for (const v of cand) {
      const s = this.toScreen(v), p = this.pick(s.x, s.y);
      const pawn = p.unitId !== null ? this.pawns.get(p.unitId) : undefined;
      const hit = p.mark ? p.mark : pawn ? pawn.cell : p.cell;
      if (hit && hit.q === q && hit.r === r && this.free(s)) return s;
    }
    return null;
  }
  /** Un point visible du pion à toucher (dessus, puis corps). */
  tapUnit(id: number) {
    const e = this.pawns.get(id); if (!e) return null;
    const sc = e.obj.scale.x;
    for (const [fy, fx] of [[0.8, 0], [0.98, 0], [0.55, 0], [0.3, 0], [0.8, 0.15], [0.8, -0.15], [0.5, 0.2], [0.5, -0.2]]) {
      const s = this.toScreen(e.to.clone().add(new THREE.Vector3(fx * sc, e.h * sc * fy, 0)));
      if (this.pick(s.x, s.y).unitId === id && this.free(s)) return s;
    }
    return null;
  }
  /** Pour les tests : le point n'est caché par aucun panneau posé sur le plateau (journal, bandeau, boutons). */
  private free(s: { x: number; y: number }) { return typeof document === 'undefined' || document.elementFromPoint(s.x, s.y) === this.canvas; }
  /** Pour les tests : cases des pions dessinés. */
  /** Pour les tests : niveau affiché par les étoiles d'expérience de chaque pion (1 = aucune étoile) et position à l'écran. */
  xpShown() {
    return [...this.pawns.entries()].map(([id, e]) => { const v = new THREE.Vector3(), fig = !!e.obj.getObjectByName('figurine');
      if (this.big) { if (!e.fan.etoiles) return { id, level: 1, pt: null }; // milieu de la rangée d'étoiles, sur la toile
        const P = e.fan.toile.geometry.attributes.position, larg = P.count / 25; v.fromBufferAttribute(P, Math.round((ETOILES.de + ETOILES.a) / 2) * larg + (larg >> 1)); e.fan.toile.updateWorldMatrix(true, false);
        return { id, level: e.fan.etoiles + 1, pt: this.toScreen(e.fan.toile.localToWorld(v)), size: e.fan.largeur * ETOILES.rayon * 2, fig }; }
      const xs = e.obj.getObjectByName('xp'); if (!xs) return { id, level: 1, pt: null }; xs.getWorldPosition(v);
      return { id, level: xs.userData.level as number, pt: this.toScreen(v), size: xs.scale.y, fig }; });
  }
  pawnCells() { return [...this.pawns.entries()].map(([id, e]) => ({ id, ...e.to })); }
  /** Pour les tests : nombre de couleurs différentes à l'écran (un écran noir ou vide en a très peu). */
  sample() {
    this.renderNow();
    const gl = this.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), set = new Set<number>();
    for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { gl.readPixels(Math.floor(w * i / 24), Math.floor(h * j / 24), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); set.add((px[0] >> 3) << 10 | (px[1] >> 3) << 5 | (px[2] >> 3)); }
    return { colors: set.size, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, frames: this.frames };
  }
}
