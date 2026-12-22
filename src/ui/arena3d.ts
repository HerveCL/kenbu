/* Kenbu – arène en relief (Three.js), vue haute choisie par Hervé (maquette A, 14/12/2026) : dalles carrées dans un cadre de bois,
   rochers ou bambous pour les obstacles, mêmes pions en bois que le plateau. Au-dessus de chaque pion, toujours face à l'écran :
   pastille d'arme, barre de PV en crans, dégâts prévus (−N). Affichage seulement : les règles restent dans src/engine/arena.ts.
   Rendu seulement quand quelque chose change (batterie du téléphone). */
import { pousse, solDeSaison } from './saisons';
import * as THREE from 'three';
import { rendu } from './leger';
import type { Player, TerrainKey, UnitType, WeaponKey } from '../engine/board';
import { token, RANK } from './pictos';
import { weaponPicto } from './weaponArt';
import { currentTheme } from './theme';
import { bindZoomPan, orbitDir, clampOrbit } from './zoomPan';
import { marksWidth, drawMarks, MARK_H, MARK_PX, type Mark } from './marques3d';
import { camGoal, camOn, camWider, camAt, camMs, OVERVIEW, type CamView } from './arenaCam';
import { pcLook, isBig, safeNdc, areneStyle, fondStyle, herbesOn } from './decor3d';
import { natureArena, solVersion, solRepeat, SOL_PEINT, SOL_MOYENNE, type SolCouche } from './nature3d';
import { Backdrop } from './fond3d';
import { eauStyle, EAU_TEMPS } from './eau3d';
/** Sols photographiés (Poly Haven, CC0 ; voir src/assets/sols/LISEZMOI.md) : couleur « nom.webp », relief « nom-relief.webp ». */
const SOL_URLS = import.meta.glob('../assets/sols/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const solUrl = (nom: string) => SOL_URLS['../assets/sols/' + nom + '.webp'];
import { charger, poser, peinture, ROCHES, rocheTaille } from './objets3d';
import { pose, animPart, FX_MS, IDLE_FPS, type Fx, type FxKind } from './vie3d';
import { loadAnimFigs, pickAnim, buildAnimFigure, animOn, MOUNTED_H, ROLE_SECONDS, type AnimLib, type AnimCtl, type AnimRole } from './anim3d';
/** Geste de la figurine animée pour chaque mouvement de vie. */
const FX_ROLE: Record<FxKind, AnimRole> = { frappe: 'attack', tir: 'shoot', touche: 'hit', mort: 'death' };
const ctlOf = (o: THREE.Object3D) => o.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined;
import { coup, marcher, jouer } from './son';
import { TURN_MS, TURN_STEPS, angleDiff, gridPath, walkAt, walkMs, turnToward, STEP_MS, type Walk } from './marche';
/** Temps pour un demi-tour de l'attaquant vers sa cible (ms) : il se tourne d'abord, puis frappe (TURN_MS, marche.ts). */
export { TURN_MS, angleDiff };
/** Moment du geste de l'attaquant où le coup porte (part de sa durée) : le défenseur réagit alors. */
export const HIT_AT: Record<'frappe' | 'tir', number> = { frappe: 0.6, tir: 0.7 };
/** Durée d'un geste (ms) : celle de l'animation Meshy si la figurine en a une, sinon celle du petit mouvement fait en code. */
const fxDur = (o: THREE.Object3D, k: FxKind) => ctlOf(o) ? (ROLE_SECONDS[FX_ROLE[k]] || 1) * 1000 : FX_MS[k];
import { loadFigurines, pickFig, buildFigure, figEfface, figurinesOn, socleStyle, FIG_H, type FigLib } from './figurines3d';
import type { Pose } from './objets3d';
import { Ambiance, type AmbianceLieu } from './ambiance3d';
import { surHeure } from './heures';
import * as E from './estampe3d';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAWN_H, RANK_LINES, rankLineY, PAWN_W, sqWorld, sqCell, sqSize, ARENA_TOP, ARENA_PAWN } from './hexmath';
import type { SqGrid } from './hexmath';
import { MAQ, CW, cellPoly } from './hexmath';
import { drape, Bag } from './nature3d';
import { camTiltFor, hash, paint, merge, canvasTex, woodTex, groundTex, pawnProfile, TERRAIN_COL, RANK_COL, TEAM, FACE_CAM, drawStars } from './board3d';

export interface ArenaFig {
  id: number; owner: Player; type: UnitType; weapon: WeaponKey; x: number; y: number; hp: number; max: number;
  active: boolean; focus: boolean; target?: { dmg: number; kill: boolean };
  /** Niveau d'expérience : une étoile par niveau gagné. */
  level?: number;
}
export interface ArenaView3D { key: string; w: number; h: number; terrain: TerrainKey; obs: string[]; figs: ArenaFig[]; reach: { x: number; y: number }[] }
/** `id`, `cell` : pion et case exactement sous le doigt ; `near` : pion dont la silhouette est sous la souris quand `id` est vide. */
export interface ArenaPick { id: number | null; cell: { x: number; y: number } | null; near?: number | null }

// couleurs des dalles : celles de l'arène 2D (le marais de l'arène est une eau grise, sans creux)
const TILE_COL: Record<TerrainKey, number> = { ...TERRAIN_COL, riziere: 0x6d7b7b };
const HP_COL = ['#c0644f', '#7b93bf'];
/** Lames d'armure sur un canevas de 440×62 : pointe en bas, cernées d'encre ; PV perdus = lame sombre, PV que le coup enlèverait = rouge. */
const LAME_COL = ['#e08b74', '#93abc9'];
function drawLames(c: CanvasRenderingContext2D, owner: number, hp: number, max: number, loss: number) {
  const w = 432 / max, g = max > 12 ? 1 : 2; c.lineJoin = 'round'; c.strokeStyle = '#171513'; c.lineWidth = 5;
  for (let i = 0; i < max; i++) {
    const x0 = 4 + i * w + g, x1 = 4 + (i + 1) * w - g;
    c.beginPath(); c.moveTo(x0, 5); c.lineTo(x1, 5); c.lineTo(x1, 41); c.lineTo((x0 + x1) / 2, 56); c.lineTo(x0, 41); c.closePath();
    c.stroke(); c.fillStyle = i < hp - loss ? LAME_COL[owner] : i < hp ? '#d2392b' : '#3a342d'; c.fill();
  }
}

/** L'arène est toujours posée en longueur (essai demandé par Hervé le 14/12/2026 : debout, elle coupait les pions du haut sur téléphone). */
export const ARENA_LONG = true;
/** Hauteur du cadre des dégâts annoncés sur PC, en cases à la vue d'ensemble (0,25 avant ; ne grossit plus avec le zoom). */
const DMG_H = 0.145;
/** Taille des figurines dans l'arène par rapport au plateau (une case de l'arène est plus petite). */
const ARENA_FIG = 0.8;

export class Arena3D {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  private sun = new THREE.DirectionalLight(0xffe9d2, 3.2);
  private decor = new THREE.Group();
  private figGroup = new THREE.Group();
  private markGroup = new THREE.Group();
  private proxy: THREE.Mesh;
  private figs = new Map<number, { obj: THREE.Group; sig: string; to: THREE.Vector3; tween?: { from: THREE.Vector3; t0: number }; cell: { x: number; y: number }; walk?: Walk; hp: number; owner: Player; fx?: Fx; fxOn?: Fx; wasWalking?: boolean; restYaw?: number; aim?: { yaw: number; until: number; faced?: boolean; frames?: number }; f?: ArenaFig; hpAt?: { t0: number; old: number } }>();
  /** Pions tombés au dernier coup : ils finissent leur chute avant de disparaître. */
  private dying: { obj: THREE.Group; fx: Fx; on?: boolean; id?: number; hp?: number }[] = [];
  /** Pion qui jouait à la vue précédente : c'est lui qui vient de frapper si un ennemi perd des PV. */
  private prevActive: { id: number; weapon: WeaponKey } | null = null;
  private idleAt = 0;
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
  /** Heure (performance.now) où le dernier coup reçu ou la dernière chute finit. */
  private fxUntil = 0;
  /** Temps qu'il reste (ms) avant la fin des gestes en cours : l'adversaire attend avant d'enchaîner. */
  fxLeft() { return Math.max(0, this.fxUntil - performance.now()); }
  /** Pour les tests : centre d'une case dans le monde. */
  cellWorld(x: number, y: number) { return sqWorld(x, y, this.g); }
  /** Temps qu'il reste aux marches en cours (ms). */
  walkLeft() { let t = 0; const now = performance.now(); this.figs.forEach(e => { if (e.walk) t = Math.max(t, e.walk.t0 + walkMs(e.walk) - now); }); return Math.max(0, t); }
  private key = '';
  private g: SqGrid = { w: 6, h: 8 };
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
  solInfo: { terrain: TerrainKey; index: number; noms: string[] } | null = null;
  /** Pour les tests : sols photographiés arrivés (couleur + relief comptent pour deux). */
  solsLoaded = 0;
  /** Pour les tests : le sol de l'arène est-il la photo du terrain ? */
  solPhoto() { const g = this.extra?.getObjectByName('natureGround') as THREE.Mesh | undefined; return !!this.extra?.visible && (g?.material as THREE.Material | undefined)?.name === 'solPhoto'; }
  /** Pour les tests : fond peint affiché (nombre de plans) et style des cases. */
  fond3d() { return this.backdrop?.group.visible ? this.backdrop.group.children.length : 0; }
  dalles3d() { return !!this.extra?.visible && !!this.extra.getObjectByName('dalles'); }
  /** Objets modélisés du paysage PC : en cours de chargement, posés, en erreur (lu par les tests du navigateur). */
  objets: '' | 'charge' | 'ok' | 'erreur' = '';
  private floor: THREE.Object3D | null = null;
  private big = false;
  private ink: E.LightSet;
  /** Heure de la journée (heures.ts). */
  readonly amb: Ambiance; private lanternes: AmbianceLieu['lanternes'] = [];
  frames = 0;
  /** Pour les tests : taille des voiles dorés (cases atteignables, case du pion qui joue) et du cadre doré, en cases. */
  goldSizes() {
    const size = (o: THREE.Object3D) => { const b = new THREE.Box3().setFromObject(o), s = new THREE.Vector3(); b.getSize(s); return Math.min(s.x, s.z); }; // cases de côté 1
    const out: number[] = [];
    this.markGroup.children.forEach(m => { if (m.name === 'veil') out.push(size(m)); });
    this.figGroup.traverse(o => { if (o.name === 'act' || o.name === 'actfill') out.push(size(o)); });
    return out;
  }

  constructor(private canvas: HTMLCanvasElement, private onPick: (p: ArenaPick) => void, private opts: { fast: () => boolean; onLost: () => void; onView?: (zoomed: boolean) => void; onImpact?: () => void; /** pion survolé à la souris, et le haut de sa tête à l'écran */ onHover?: (id: number | null, x: number, y: number) => void }) {
    const mobile = matchMedia('(pointer: coarse)').matches;
    const R = rendu(); // ?leger : version allégée pour les tests et les captures (src/ui/leger.ts)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: R.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(R.pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    this.renderer.shadowMap.enabled = R.ombres;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const BG = currentTheme().bg3d;
    this.renderer.setClearColor(BG);
    this.scene.background = new THREE.Color(BG);
    // même lumière que le plateau : rasante, chaude, venue du fond à gauche
    this.sun.position.set(-9, 11, -7); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
    const hemi = new THREE.HemisphereLight(0xc4ccd8, 0x4a3a2a, 1.7);
    this.scene.add(this.sun, this.sun.target, hemi);
    this.ink = E.lightSet(this.renderer, this.sun, hemi);
    const rim = new THREE.DirectionalLight(0x7f95c0, 0.45); rim.position.set(8, 5, 10); this.scene.add(rim);
    this.amb = new Ambiance({ scene: this.scene, camera: this.camera, sun: this.sun, hemi, rim });
    surHeure(() => { if (this.key) { this.applyBig(); this.request(); } });
    this.scene.add(this.decor, this.figGroup, this.markGroup, this.camera);
    // plan invisible au niveau des dalles : sert à trouver la case touchée
    this.proxy = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
    this.proxy.position.y = ARENA_TOP; this.proxy.updateMatrixWorld();

    this.bindView();
    canvas.addEventListener('click', e => {
      if (this.dragged) { this.dragged = false; return; } // fin d'un glisser : pas un toucher
      const p = this.pick(e.clientX, e.clientY), near = p.id === null && this.big ? this.outlineAt(e.clientX, e.clientY) : null; if (p.id !== null || p.cell || near !== null) this.onPick({ ...p, near });
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.opts.onLost(); });
    new ResizeObserver(() => this.resize()).observe(canvas);
    // sols peints de l'arène chargés d'avance, pendant la partie sur le plateau : prêts au premier combat (Hervé, 21/12/2026 : sol noir au chargement) ;
    // taille de la fenêtre et non du dessin : l'arène est encore cachée (0 × 0) à ce moment-là
    setTimeout(() => pcLook() === 'N' && isBig(innerWidth, innerHeight) && [...new Set(Object.values(SOL_PEINT).flatMap(v => v[0]))].forEach(n => this.sol(n, solRepeat(n))), 1500);
  }

  setVisible(v: boolean) { const was = this.visible; this.visible = v; if (!v) { this.mouse = null; this.refreshHover(); } if (v && !was) { this.resize(); this.request(); } }
  private got<T>(k: string, make: () => T): T { if (!this.cache.has(k)) this.cache.set(k, make()); return this.cache.get(k) as T; }

  // ---------- décor ----------
  private build(v: ArenaView3D) {
    this.decor.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.decor.clear();
    // arène posée en longueur, sur PC comme sur téléphone : ton clan à gauche, l'adversaire à droite (choix d'Hervé, 14/12/2026)
    const n = this.g = { w: v.w, h: v.h, rot: ARENA_LONG }, { ex, ez } = sqSize(n), tiles: THREE.BufferGeometry[] = [];
    for (let y = 0; y < n.h; y++) for (let x = 0; x < n.w; x++) {
      const w = sqWorld(x, y, n), c = new THREE.Color(TILE_COL[v.terrain]).multiplyScalar(((x + y) % 2 ? 0.9 : 1) * (0.96 + hash(x, y) * 0.08));
      tiles.push(paint(new THREE.BoxGeometry(0.96, ARENA_TOP, 0.96).translate(w.x, ARENA_TOP / 2, w.z), c));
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
      this.solInfo = st !== 'avant' ? { terrain: v.terrain, index: sv.index, noms: sv.noms } : null;
      const so = st !== 'avant' ? { couches: sv.noms.map(n => this.sol(n, solRepeat(n))), variante: sv.variante } : undefined;
      const d = natureArena(ex, ez, v.terrain, { style: st, fondu, herbes: herbesOn(), sol: so,
        nen: v.terrain === 'riziere' && peinture() ? this.nen() : undefined,
        eau: v.terrain === 'riziere' && so && eauStyle() !== 'avant' ? { style: eauStyle() as 'A' | 'B', vagues: this.vagues(), soleil: this.sun.position, fond: this.scene.background as THREE.Color } : undefined }); this.extra = d; this.floor = classic; this.decor.add(d);
      // fond peint du terrain (Hervé, 20/12/2026), accroché à la caméra
      if (this.backdrop) this.camera.remove(this.backdrop.group);
      this.backdrop = fondu ? new Backdrop(v.terrain, fondStyle(), 23) : null;
      if (this.backdrop) this.camera.add(this.backdrop.group);
    }
    this.applyBig(); if (MAQ && this.extra) this.maqGrille(v);

    // obstacles : touffes de bambous dans la bambouseraie, rochers ailleurs (comme l'arène 2D)
    const rocks: THREE.BufferGeometry[] = [], cane: THREE.BufferGeometry[] = [];
    v.obs.forEach(k => {
      const [x, y] = k.split(',').map(Number), w = sqWorld(x, y, n);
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
    // le téléphone garde ces obstacles simples ; le grand écran (paysage) a ceux de l'estampe
    const simple = this.extra ? this.floor as THREE.Group : this.decor;
    if (rocks.length) { const m = new THREE.Mesh(merge(rocks), new THREE.MeshStandardMaterial({ color: 0x6e675d, roughness: 0.95, flatShading: true })); m.castShadow = m.receiveShadow = true; simple.add(m); }
    if (cane.length) { const m = new THREE.Mesh(merge(cane), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); m.castShadow = m.receiveShadow = true; simple.add(m); }
    if (this.extra) { // estampe (choix d'Hervé le 16/12/2026) : rochers taillés cernés d'encre, touffes de bambous à feuilles
      const ink: THREE.BufferGeometry[] = [], cul: THREE.BufferGeometry[] = [], paint = peinture(), poses: Pose[] = paint ? (this.extra.userData.poses as Pose[] || []).filter(p => pousse(p.k)) : [];
      v.obs.forEach((k, oi) => {
        const [x, y] = k.split(',').map(Number), w = sqWorld(x, y, n);
        if (paint) { // objets modélisés (Meshy) : touffes de bambous, amas de rochers, lanternes en plaine
          const lant = v.terrain === 'plaine' && oi % 2 === 0; // une lanterne sur deux obstacles de la plaine (Hervé, 18/12/2026)
          if (MAQ && v.terrain === 'bambou') { [[-0.26, -0.12], [0.26, -0.14], [0, 0.16]].forEach(([dx, dz], q) => poses.push({ k: 'bambou', x: w.x + dx * CW, y: ARENA_TOP - 0.02, z: w.z + dz, h: 1.15 + hash(x, y, 3 + q) * 0.3, rot: hash(x, y, q) * 6.28 }));
            for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + hash(x, y, i), r = 0.12 + hash(x, y, i + 9) * 0.24; cul.push(E.bambooCulm(w.x + Math.cos(a) * r * CW, ARENA_TOP, w.z + Math.sin(a) * r, 0.95 + hash(x, y, i + 3) * 0.5, x * 100 + y * 10 + i)); } }
          else if (v.terrain === 'bambou') [-1, 1].forEach(sd => poses.push({ k: 'bambou', x: w.x + sd * 0.17, y: ARENA_TOP - 0.02, z: w.z + sd * (hash(x, y, 8) - 0.5) * 0.3, h: 1.15 + hash(x, y, 3 + sd) * 0.3, rot: hash(x, y, sd) * 6.28 }));
          else poses.push(lant ? { k: 'lanterne', x: w.x, y: ARENA_TOP - 0.02, z: w.z, h: 0.85, rot: 0.4 }
            : (() => { // sorte de rocher tirée au hasard parmi les quatre (rochers sans mousse d'Hervé, 18/12/2026)
              const rk = ROCHES[Math.floor(hash(x, y, 11) * ROCHES.length) % ROCHES.length], t = rocheTaille(rk, hash(x, y, 2), hash(x, y, 7), hash(x, y, 9), 1.25);
              return { k: rk, x: w.x, y: ARENA_TOP - 0.04 - hash(x, y, 5) * 0.2 * t.h, z: w.z, h: t.h * (MAQ ? 1.12 : 1), rot: MAQ ? Math.round(hash(x, y) * 2) * Math.PI + (hash(x, y, 4) - 0.5) * 0.6 : hash(x, y) * 6.28, sx: t.sx, sz: t.sz }; })());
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
        this.attente = () => { this.objets = 'charge'; charger(poses).then(lib => { if (this.extra !== ex0) return; ex0.add(poser(lib, poses).group); this.objets = 'ok'; this.request(); })
          .catch(e => { console.warn('objets 3D', e); this.objets = 'erreur'; }); };
        if (this.big) this.poserObjets();
      }
    }
    this.fit();
  }

  /** Vue haute (68°) depuis le bas de l'arène, derrière le clan du joueur ; cadrée pour que toute l'arène et les têtes du fond tiennent. */
  private fit() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300, cam = this.camera, { ex, ez } = sqSize(this.g), hx = ex / 2, hz = ez / 2;
    cam.aspect = w / h;
    const tilt = camTiltFor(this.big) * Math.PI / 180, dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    const pts: THREE.Vector3[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push(new THREE.Vector3(sx * (hx - 0.02), 0, sz * (hz - 0.02))); // cadrage serré sur les cases : pions plus grands sur téléphone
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
  private applyView(marks = true) {
    const cam = this.camera; this.placeCam();
    this.backdrop?.place(cam.fov, cam.aspect, this.pan.x, this.pan.z, this.zoom);
    this.opts.onView?.(this.offView()); this.refreshMarks();
    if (marks) this.refreshFade();
    this.request();
  }

  // ---------- caméra qui accompagne le pion qui joue (Hervé, 21/12/2026 ; PC seulement, voir arenaCam.ts) ----------
  private manual = false; // le joueur a zoomé ou déplacé la vue : la caméra ne bouge plus toute seule jusqu'à « Vue d'ensemble »
  private parked: number | null = null; // « Vue d'ensemble » demandée pendant l'action de ce pion : la caméra repart au pion suivant
  private camNow: CamView = OVERVIEW; private camTo: CamView = OVERVIEW;
  private glide: { from: CamView; t0: number; dur: number } | null = null;
  private held: { id: number; turn: number | null } | null = null; // pion cliqué par le joueur : la vue reste sur lui jusqu'au pion suivant
  private free = { x: 0, z: 0 }; // écart déjà pris par la vue quand le joueur saisit la caméra : pas de saut au premier glissement
  get follows() { return this.big && new URLSearchParams(location.search).get('cam') !== 'non'; }
  private get auto() { return this.follows || this.camTo !== OVERVIEW || !!this.glide; }
  /** Vue changée par le joueur (bouton « Vue d'ensemble » à montrer) : la caméra automatique ne compte pas. */
  offView() { return (this.zoom > 1.01 && (this.manual || !!this.held || !this.auto)) || this.turned(); }
  /** Temps qu'il reste au glissement de la caméra (ms) : l'adversaire attend qu'elle soit posée. */
  camLeft() { return this.glide ? Math.max(0, this.glide.t0 + this.glide.dur - performance.now()) : 0; }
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
  /** Clic sur un portrait ou une figurine (Hervé, 22/12/2026) : la vue glisse vers ce pion, sans changer l'angle ni le zoom choisis (juste un peu plus près si toute l'arène est montrée). */
  focusOn(id: number) {
    const f = this.last?.figs.find(o => o.id === id); if (!f || !this.follows) return;
    const w = sqWorld(f.x, f.y, this.g), from = this.realView(), m = this.midGround();
    const to = camOn({ x: w.x - m.x + from.x, z: w.z - m.z + from.z }, from.zoom); // le milieu de la vue d'ensemble n'est pas tout à fait celui de l'arène : écart retiré, pour un vrai centrage
    this.held = { id, turn: this.last!.figs.find(o => o.active)?.id ?? null }; this.parked = null; this.camTo = to;
    if (this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.glide = null; this.showCam(to); this.applyView(); return; }
    this.camNow = from; this.glide = { from, t0: performance.now(), dur: camMs(from, to) * 0.7 }; this.request();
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
    if (this.manual || this.held) return;
    const at = (c: { x: number; y: number }) => { const w = sqWorld(c.x, c.y, this.g); return { x: w.x, z: w.z }; };
    const act = v.figs.find(f => f.active); if (act && act.id === this.parked) return; this.parked = null;
    const foes = act ? v.figs.filter(f => f.owner !== act.owner) : [];
    const d = (f: ArenaFig) => Math.max(Math.abs(f.x - act!.x), Math.abs(f.y - act!.y)), near = foes.length ? [foes.reduce((a, b) => (d(b) < d(a) ? b : a))] : [];
    const { ex, ez } = sqSize(this.g), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const half = { x: ex / 2, z: ez / 2 }, on = act && this.follows && !still ? at(act) : null, around = act ? [...near, ...foes.filter(f => f.target), ...v.reach].map(at) : [];
    let to = camGoal(on, around, half, this.camTo);
    if (on && !this.turned()) { // cases dorées et cibles vraiment à l'écran, pas sous le bandeau : sinon la vue s'élargit
      const vus = [on, ...around], was = this.camNow; // les essais ci-dessous déplacent la caméra : on la remet où elle était
      if (to === this.camTo && !this.fits(to, vus)) to = camGoal(on, around, half, OVERVIEW);
      while (to.zoom > 1 && !this.fits(to, vus)) to = camWider(to, half);
      this.showCam(was); this.placeCam();
    }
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
    const { ex, ez } = sqSize(this.g), k = 1 - 1 / this.zoom, hx = Math.max((ex / 2) * k + 0.3 * k, this.free.x), hz = Math.max((ez / 2) * k + 0.3 * k, this.free.z);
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
  private release() { this.manual = false; this.glide = null; this.held = null; this.free = { x: 0, z: 0 }; this.camNow = this.camTo = OVERVIEW; this.parked = this.prevActive?.id ?? null; }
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
  private topOf(f: { type: UnitType; owner: Player }) { return this.figFor(f) ? FIG_H * ARENA_FIG * (this.animFor(f)?.horse ? MOUNTED_H : 1) : PAWN_H[f.type]; }
  /** Pion sous la souris, le plus proche de la caméra : son contour à l'écran suffit (chercher dans les facettes des figurines fines serait trop lent). */
  private hovered(): number | null { return this.mouse && this.big ? this.outlineAt(this.mouse.x, this.mouse.y) : null; }
  private outlineAt(x: number, y: number): number | null {
    let best: number | null = null, d0 = Infinity; const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.figs.forEach((e, id) => { if (!e.f) return;
      const at = e.obj.position, r = this.animFor(e.f)?.horse ? 0.55 : 0.32, d = at.distanceTo(this.camera.position); if (d >= d0) return;
      const foot = this.toScreen(at), side = this.toScreen(at.clone().addScaledVector(right, r)), head = this.toScreen(at.clone().add(new THREE.Vector3(0, this.topOf(e.f) + 0.05, 0))), w = side.x - foot.x;
      if (Math.abs(x - (foot.x + head.x) / 2) <= w && y >= head.y && y <= foot.y + w * 0.5) { best = id; d0 = d; } });
    return best;
  }
  private refreshHover() {
    const id = this.hovered(), was = this.hover; if (id === null && was === null) return;
    this.hover = id; if (id !== was) { this.refreshMarks(); this.request(); }
    const e = id !== null ? this.figs.get(id) : null, s = e ? this.toScreen(e.obj.position.clone().add(new THREE.Vector3(0, this.topOf(e.f!) + (e.f!.target ? 0.1 + ((this.allMarks ? MARK_H : 0) + DMG_H) / this.zoom : 0.06), 0))) : { x: 0, y: 0 };
    this.opts.onHover?.(id, s.x, s.y);
  }
  /** Touche Alt tenue : repères de tous les pions. */
  showAllMarks(on: boolean) { if (this.allMarks !== on) { this.allMarks = on; this.refreshMarks(); this.request(); } }
  /** Repères montrés ou non, toujours à la même taille à l'écran quel que soit le zoom. */
  private refreshMarks() {
    const h = MARK_H / this.zoom, low = this.allMarks ? h : 0; // sans repères, le cadre des dégâts descend
    this.figs.forEach((e, id) => { const m = e.obj.getObjectByName('marques'), d = e.obj.getObjectByName('dmg'); if (!m || !e.f) return;
      // dégâts annoncés : petit cadre (Hervé, 21/12/2026), posé juste au-dessus de la ligne de repères
      if (d) { const dh = DMG_H / this.zoom; d.scale.set(dh * 2, dh, 1); d.position.y = (m.userData.top as number) + 0.1 + low + dh / 2; }
      m.visible = this.allMarks && id !== this.hover; m.scale.set(h * (m.userData.ratio as number), h, 1); m.position.y = (m.userData.top as number) + 0.07 + h / 2; });
  }
  /** Pour les tests : repères visibles (id → hauteur à l'écran, en points). */
  marksShown() { const o: Record<number, number> = {}; this.figs.forEach((e, id) => { const m = e.obj.getObjectByName('marques'); if (!m?.visible) return; const a = m.getWorldPosition(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(m.scale.y / 2);
    o[id] = this.toScreen(a.clone().sub(up)).y - this.toScreen(a.clone().add(up)).y; }); return o; }
  private zp = { dragged: false };
  private get dragged() { return this.zp.dragged; }
  private set dragged(v: boolean) { this.zp.dragged = v; }
  /** Molette (PC), pincement à deux doigts (téléphone), glisser quand la vue est zoomée. */
  private bindView() {
    this.canvas.addEventListener('pointermove', e => { this.mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; if (this.big && this.visible) this.refreshHover(); });
    this.canvas.addEventListener('pointerleave', () => { this.mouse = null; this.refreshHover(); });
    this.zp = bindZoomPan(this.canvas, { zoomed: () => this.zoomed(), zoomAt: (x, y, f) => this.zoomAt(x, y, f), orbit: (a, b) => this.orbit(a, b), panBy: (x0, y0, x1, y1) => {
      const a = this.ground(x0, y0), b = this.ground(x1, y1); if (!a || !b) return;
      this.takeOver(); this.pan.sub(b.sub(a)); this.clampPan(); this.applyView();
    } });
  }

  /** Objets du décor à charger dès que la vue est en grand écran (le téléphone ne les montre pas : rien à télécharger). */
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
    const { ex, ez } = sqSize(this.g), v = this.last; this.amb.appliquer(big, { lanternes: this.lanternes, ex, ez, hauteurMin: 32, terrain: v?.terrain });
    if (big && !this.figurines && figurinesOn()) { // figurines modélisées (Meshy), chargées à part : remplacent les pions dès qu'elles arrivent
      this.figurines = 'charge';
      Promise.all([loadFigurines(), animOn() ? loadAnimFigs() : Promise.resolve({} as AnimLib)]).then(([lib, al]) => { this.figLib = lib; this.animLib = al; this.figurines = 'ok'; if (this.last) this.update(this.last); this.request(); })
        .catch(e => { console.warn('figurines 3D', e); this.figurines = 'erreur'; });
    }
  }
  /** Figurines modélisées (PC) : en cours de chargement, prêtes, en erreur (lu par les tests du navigateur). */
  figurines: '' | 'charge' | 'ok' | 'erreur' = '';
  private figLib: FigLib | null = null;
  private figFor(f: { type: UnitType; owner: Player }) { return this.big ? pickFig(this.figLib, f.type, f.owner) : null; }
  private animLib: AnimLib | null = null;
  /** Figurine animée (Meshy) pour ce pion, s'il y en a une : remplace la figurine fixe. */
  private animFor(f: { type: UnitType; owner: Player }) { return this.big && this.figLib && socleStyle() === 'anneau' ? pickAnim(this.animLib, f.type, f.owner) : null; }
  /** Pour les tests : figurines posées (id, arme tenue). */
  figures3d() { return [...this.figs].filter(([, e]) => e.obj.getObjectByName('figurine')).map(([id, e]) => ({ id, weapon: (e.obj.getObjectByName('arme')?.userData.weapon as WeaponKey | undefined) || null, socle: !!e.obj.getObjectByName('socle'), anneau: !!e.obj.getObjectByName('anneau'), anim: (e.obj.getObjectByName('figurine')?.userData.anim as AnimCtl | undefined)?.now() || null })); }
  /** Pour les tests : grand écran avec décor actif. */
  bigView() { return this.big; }
  /** Pour les tests : arène posée en longueur (PC), et où tombe à l'écran une case donnée. */
  lengthwise() { return !!this.g.rot; }
  /** Pour les tests : inclinaison réelle de la caméra, en degrés. */
  camTilt() { const d = new THREE.Vector3(); this.camera.getWorldDirection(d); return Math.round(-Math.asin(d.y) * 180 / Math.PI); }
  cellScreen(x: number, y: number) { const w = sqWorld(x, y, this.g); return this.toScreen(new THREE.Vector3(w.x, ARENA_TOP, w.z)); }
  /** Pour les tests : haut de la tête d'un pion à l'écran. */
  headScreen(id: number) { const e = this.figs.get(id); return e ? this.toScreen(e.to.clone().add(new THREE.Vector3(0, FIG_H * ARENA_FIG, 0))) : null; }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.applyBig();
    if (this.key) this.fit();
  }

  // ---------- pions ----------
  private spriteTex(k: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    return this.got('st' + k, () => new THREE.SpriteMaterial({ map: canvasTex(w, h, draw), transparent: true, depthWrite: false }));
  }
  private flatTex(k: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, top = false) {
    // barre de PV : cachée par un pion posé devant elle, sauf pour le pion qui joue ou celui qu'on a touché, dont la barre passe par-dessus (choix d'Hervé, 15/12/2026)
    return this.got('ft' + k + (top ? ':top' : ''), () => new THREE.MeshBasicMaterial({ map: canvasTex(w, h, draw), transparent: true, depthWrite: false, depthTest: !top }));
  }
  private svgSprite(k: string, svg: string) {
    return this.got('sv' + k, () => {
      const tex = canvasTex(64, 64, () => {});
      const img = new Image();
      img.onload = () => { (tex.image as HTMLCanvasElement).getContext('2d')!.drawImage(img, 0, 0, 64, 64); tex.needsUpdate = true; this.request(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    });
  }
  /** Repères de la figurine (Hervé, 21/12/2026) : chevrons de rang, arme, étoiles d'expérience, à la place du rond blanc (voir marques3d.ts). */
  private addMarks(g: THREE.Group, f: ArenaFig, top: number) {
    const ns = (f.level || 1) - 1, ms: Mark[] = [{ k: 'rang', type: f.type, owner: f.owner }, { k: 'arme', weapon: f.weapon }, ...(ns > 0 ? [{ k: 'etoiles' as const, n: ns }] : [])];
    const s = new THREE.Sprite(this.got('mq' + JSON.stringify(ms), () => { const t = canvasTex(marksWidth(ms), MARK_PX, () => {});
      drawMarks((t.image as HTMLCanvasElement).getContext('2d')!, ms, drawStars).then(() => { t.needsUpdate = true; this.request(); });
      return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); }));
    s.name = 'marques'; s.renderOrder = 5; Object.assign(s.userData, { weapon: f.weapon, rank: RANK[f.type], level: f.level || 1, ratio: marksWidth(ms) / MARK_PX, top }); g.add(s); // taille et visibilité : refreshMarks
  }
  /** Barre de PV (PV montrés : ceux d'avant le coup tant que le coup n'a pas porté, Hervé 21/12/2026). */
  private hpMesh(f: ArenaFig, hp: number) {
    // barre de PV en crans ; les crans que l'attaque enlèverait sont en rouge
    const loss = f.target && hp === f.hp ? f.target.dmg : 0;
    // posée à plat sur le bord bas de la case, devant le pion : elle ne cache plus le picto du dessus (demande d'Hervé)
    const lam = !!this.figFor(f), top = !!(f.active || f.focus); // PC : lames d'armure, comme dans les bandeaux (Hervé, 22/12/2026) ; le téléphone garde ses crans
    const geo = lam ? this.got('hpl', () => new THREE.PlaneGeometry(0.88, 0.125).rotateX(-Math.PI / 2)) : this.got('hpg', () => new THREE.PlaneGeometry(0.84, 0.085).rotateX(-Math.PI / 2));
    const mat = lam ? this.flatTex(`hl${f.owner}:${hp}/${f.max}-${loss}`, 440, 62, c => drawLames(c, f.owner, hp, f.max, loss), top) : this.flatTex(`hp${f.owner}:${hp}/${f.max}-${loss}`, 200, 28, c => {
      c.fillStyle = '#000000aa'; c.fillRect(0, 0, 200, 28);
      const w = 196 / f.max;
      for (let i = 0; i < f.max; i++) { c.fillStyle = i < hp - loss ? HP_COL[f.owner] : i < hp ? '#e0473a' : '#3a3a3a'; c.fillRect(2 + i * w + 1, 3, Math.max(1, w - 2), 22); }
    }, top);
    const hb = new THREE.Mesh(geo, mat);
    hb.name = 'hp'; hb.position.set(0, 0.016, 0.432); hb.renderOrder = f.active || f.focus ? 7 : 1; hb.userData.top = f.active || f.focus;
    return hb;
  }
  /** Pastille des cases où aller : cernée d'encre, lisible aussi sur l'herbe sèche (Hervé, 22/12/2026). */
  private dotMat() {
    return this.got('dot', () => new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, c => {
      c.fillStyle = '#1b1916'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#e3c468'; c.beginPath(); c.arc(32, 32, 26, 0, 7); c.fill(); }) }));
  }
  /** Remplace la barre de PV d'un pion (PV montrés). */
  private setBar(obj: THREE.Object3D, f: ArenaFig, hp: number) {
    const old = obj.getObjectByName('hp'); if (old && (old.userData.hp === hp)) return;
    const hb = this.hpMesh(f, hp); hb.userData.hp = hp; hb.userData.id = f.id; // le toucher et les tests reconnaissent le pion par son numéro
    const par = old?.parent || obj, i = old ? par.children.indexOf(old) : -1; // même place parmi les enfants : à égalité de distance, la barre reste devant le cadre doré
    if (old && i >= 0) { par.children[i] = hb; hb.parent = par; old.parent = null; } else obj.add(hb);
  }
  /** PV à montrer ailleurs (frise, fiche) : ceux d'avant le coup tant qu'il n'a pas porté (Hervé, 21/12/2026). */
  shownHp(key: string, id: number, hp: number) {
    if (key !== this.key || this.opts.fast()) return hp;
    const now = performance.now(), e = this.figs.get(id);
    if (e) return e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : hp < e.hp && this.prevActive ? e.hp : hp; // coup pas encore vu par l'arène : il sera montré à l'impact
    const d = this.dying.find(x => x.id === id); return d && d.fx.t0 > now && d.hp !== undefined ? d.hp : hp;
  }
  /** Pour les tests : étoiles d'expérience montrées au-dessus de chaque pion (id → nombre). */
  starsShown() { const m: Record<number, number> = {}; this.figs.forEach((e, id) => { const x = e.obj.getObjectByName('marques'); m[id] = x ? (x.userData.level as number) - 1 : 0; }); return m; }
  /** Pour les tests : barres de PV montrées (id → PV). */
  barsHp() { const m: Record<number, number> = {}; this.figs.forEach((e, id) => { const hb = e.obj.getObjectByName('hp'); m[id] = hb?.userData.hp ?? e.hp; }); return m; }
  private figObj(f: ArenaFig) {
    const fig = this.figFor(f);
    const H = fig ? FIG_H * ARENA_FIG : PAWN_H[f.type];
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
    const lac = this.got('lac' + f.owner, () => new THREE.MeshStandardMaterial({ color: RANK_COL[f.owner], roughness: 0.32, metalness: 0.05 }));
    const capMat = this.got('cap' + f.type + f.owner, () => {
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
      const fo = { type: f.type, owner: f.owner, weapon: f.weapon, radius: 0.3 * PAWN_W * ARENA_PAWN / ARENA_FIG, lines: RANK_LINES[f.type], lacquer: new THREE.Color(RANK_COL[f.owner]).getHex(), top: new THREE.Color(TEAM[f.owner]).getHex(), wood, style: socleStyle() };
      const af = this.animFor(f), fg = af ? buildAnimFigure(af, fo) : buildFigure(fig, fo);
      fg.scale.setScalar(ARENA_FIG); if (f.active && !fg.getObjectByName('anneau')) fg.position.y = 0.08; g.add(fg); // sans socle, l'anneau reste au sol, sous la barre de PV
    } else { body.add(m1, m2, m3); g.add(body); }

    const top = this.topOf(f);
    if (!fig) { // pions en bois (téléphone) : pastille d'arme (même picto que partout ailleurs)
      const ws = new THREE.Sprite(this.svgSprite('w' + f.weapon, `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#E3D7BC" stroke="#1c1916" stroke-width="2.5"/><g style="color:#2A2623">${weaponPicto(f.weapon, 52).replace('<svg ', '<svg x="6" y="6" ')}</g></svg>`));
      ws.name = 'wpn'; ws.userData.weapon = f.weapon; ws.scale.setScalar(0.36); ws.position.set(-0.3, H + 0.2, 0); ws.renderOrder = 5; g.add(ws);
    } else this.addMarks(g, f, top);
    { const hb = this.hpMesh(f, f.hp); hb.userData.hp = f.hp; g.add(hb); }
    const ringGeo = (a: number, b: number) => this.got('ring' + a + b, () => new THREE.RingGeometry(a, b, 40).rotateX(-Math.PI / 2));
    if (f.active && MAQ) { g.add(this.maqCase(0.34)); }
    if (f.active && !MAQ) { // pion qui joue : cadre doré vif sur sa case + anneau doré autour de la base (visible même sur la plaine beige, remarque d'Hervé)
      const gold = this.got('gold', () => new THREE.MeshBasicMaterial({ color: 0xf5b82e }));
      const frame = new THREE.Mesh(this.got('actframe', () => {
        const sh = new THREE.Shape([new THREE.Vector2(-0.5, -0.5), new THREE.Vector2(0.5, -0.5), new THREE.Vector2(0.5, 0.5), new THREE.Vector2(-0.5, 0.5)]);
        sh.holes.push(new THREE.Path([new THREE.Vector2(-0.42, -0.42), new THREE.Vector2(-0.42, 0.42), new THREE.Vector2(0.42, 0.42), new THREE.Vector2(0.42, -0.42)]));
        return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
      }), gold);
      frame.name = 'act'; frame.position.y = 0.008; g.add(frame);
      // la case du pion qui joue est dorée en entier, jusqu'aux bords (remarque d'Hervé le 15/12/2026)
      const fill = new THREE.Mesh(this.got('actfillg', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), this.got('actfill', () => new THREE.MeshBasicMaterial({ color: 0xf5b82e, transparent: true, opacity: 0.35, depthWrite: false })));
      fill.name = 'actfill'; fill.position.y = 0.006; g.add(fill);
      const r = new THREE.Mesh(ringGeo(0.41, 0.47), gold); r.position.y = 0.011; g.add(r);
    }
    if (f.focus && !f.active) { const r = new THREE.Mesh(ringGeo(0.4, 0.47), this.got('cream', () => new THREE.MeshBasicMaterial({ color: 0xf1e8d4 }))); r.position.y = 0.012; g.add(r); }
    if (f.target) {
      // pas d'anneau rouge sous la cible (Hervé, 15/12/2026) : l'étiquette « −N » et les crans rouges de la barre de PV suffisent
      const txt = '−' + f.target.dmg + (f.target.kill ? '†' : '');
      const t = new THREE.Sprite(this.spriteTex('dmg' + txt, 96, 48, c => { // pion en bois : taille d'avant ; figurines : refreshMarks
        c.fillStyle = '#D2392B'; c.fillRect(2, 2, 92, 44); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(2, 2, 92, 44);
        c.fillStyle = '#fff'; c.font = '700 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 48, 26);
      }));
      t.name = 'dmg'; t.userData.txt = txt; t.scale.set(0.5, 0.25, 1); t.position.set(0, top + 0.42, 0); t.renderOrder = 6; g.add(t);
    }
    g.traverse(o => { o.userData.id = f.id; });
    return g;
  }

  // ---------- mise à jour ----------
  update(v: ArenaView3D) {
    this.last = v;
    // nouveau combat : vue d'ensemble, et on oublie tous les pions du combat précédent (sinon un pion absent du nouveau combat
    // « tombait » une seconde au début : bug vu par Hervé le 19/12/2026 ; les numéros des pions repartent de zéro à chaque combat)
    const fresh = v.key !== this.key;
    if (fresh) {
      this.key = v.key; this.zoom = 1; this.pan.set(0, 0, 0); this.release(); this.build(v);
      this.figs.forEach(e => this.figGroup.remove(e.obj)); this.figs.clear();
      this.dying.forEach(d => this.figGroup.remove(d.obj)); this.dying = [];
      this.prevActive = null; this.parked = null; this.fxUntil = 0;
    }
    const fast = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seen = new Set<number>(), now = performance.now();
    // un peu de vie (Hervé, 18/12/2026) : qui vient de frapper prend son élan, l'ennemi touché recule, celui qui tombe finit sa chute
    const hurt = v.figs.filter(f => { const e = this.figs.get(f.id); return e && f.hp < e.hp; }).map(f => f.id);
    const gone = [...this.figs.keys()].filter(id => !v.figs.some(f => f.id === id));
    const atk = this.prevActive && this.figs.get(this.prevActive.id), struck = [...hurt, ...gone].filter(id => atk && this.figs.get(id)?.owner !== atk.owner);
    // le défenseur ne réagit qu'une fois le geste de l'attaquant fini (Hervé, 19/12/2026 : la flèche touchait avant la fin du tir)
    // et l'attaquant se tourne d'abord vers sa cible (Hervé, 19/12/2026 : il frappait parfois de dos ou de profil)
    let hitDelay = 0;
    if (!fast && atk && struck.length && !fresh) {
      const kind: FxKind = this.prevActive!.weapon === 'yumi' ? 'tir' : 'frappe', fo = atk.obj.getObjectByName('figurine');
      // l'archer animé tire de profil, le bras de l'arc sur le côté : on tourne le corps pour que ce bras vise la cible (Hervé, 20/12/2026)
      const tgt = this.figs.get(struck[0])!, d = tgt.to.clone().sub(atk.to), yaw = Math.atan2(d.x, d.z) - (kind === 'tir' ? (fo?.userData.shootYaw as number || 0) : 0);
      const turn = (atk.walk ? Math.max(0, atk.walk.t0 + walkMs(atk.walk) - now) : 0) + (fo && Math.abs(angleDiff(fo.rotation.y, yaw)) > 0.15 ? TURN_MS : 0); // il finit d'abord sa marche
      atk.fx = { kind, t0: now + turn }; this.fxSeen.push(kind);
      // le coup porte vers la fin du geste, pas après (Hervé, 20/12/2026 : l'impact venait un peu trop tard)
      const dur = fxDur(atk.obj, kind); hitDelay = turn + dur * HIT_AT[kind]; this.fxNeed.push({ delay: hitDelay, dur, turn });
      atk.aim = { yaw, until: now + hitDelay + 350 }; this.aimSeen.push({ id: this.prevActive!.id, yaw, target: struck[0] });
    }
    if (!fresh && atk && struck.length) { // bruitages calés sur le geste et sur l'impact
      const kind: FxKind = this.prevActive!.weapon === 'yumi' ? 'tir' : 'frappe', far = (id: number) => { const c = this.figs.get(id)!.cell; return Math.max(Math.abs(c.x - atk.cell.x), Math.abs(c.y - atk.cell.y)); };
      coup(this.prevActive!.weapon, far(struck[0]) <= 1, fast ? 0 : hitDelay - fxDur(atk.obj, kind) * HIT_AT[kind], hitDelay, struck.map(id => {
        const e = this.figs.get(id)!, n = v.figs.find(f => f.id === id);
        return { type: e.f?.type || 'soldat', mort: !n, recule: !!n && (n.x !== e.cell.x || n.y !== e.cell.y) };
      }));
    }
    v.figs.forEach(f => {
      seen.add(f.id);
      const sig = [f.type, f.owner, f.weapon, f.hp, f.max, f.active, f.focus, f.target ? f.target.dmg + '' + f.target.kill : '', this.figFor(f) ? 'fig' + (this.animFor(f) ? 'a' : '') : ''].join();
      const w = sqWorld(f.x, f.y, this.g), to = new THREE.Vector3(w.x, ARENA_TOP, w.z);
      let e = this.figs.get(f.id);
      if (e && e.sig !== sig) { this.figGroup.remove(e.obj); const o = this.figObj(f); o.position.copy(e.obj.position); const fo = o.getObjectByName('figurine'), fe = e.obj.getObjectByName('figurine'); if (fo && fe) fo.rotation.y = fe.rotation.y; e = { ...e, obj: o, sig }; this.figs.set(f.id, e); this.figGroup.add(o); }
      if (!e) { const o = this.figObj(f); o.position.copy(to); e = { obj: o, sig, to: to.clone(), cell: { x: f.x, y: f.y }, hp: f.hp, owner: f.owner }; this.figs.set(f.id, e); this.figGroup.add(o); }
      if (!fast && f.hp < e.hp && !fresh) { e.fx = { kind: 'touche', t0: now + (struck.includes(f.id) ? hitDelay : 0) }; this.fxSeen.push('touche'); if (struck.includes(f.id)) { this.fxGap.push(e.fx.t0 - now); this.fxGapNeed.push(hitDelay); } this.fxUntil = Math.max(this.fxUntil, e.fx.t0 + fxDur(e.obj, 'touche')); }
      // les PV ne baissent qu'à l'impact, pas avant le geste de l'attaquant (Hervé, 21/12/2026)
      if (!fast && f.hp < e.hp && !fresh && e.fx && e.fx.t0 > now) e.hpAt = { t0: e.fx.t0, old: e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : e.hp };
      if (fast || fresh) e.hpAt = undefined;
      e.hp = f.hp; e.f = f;
      if (e.hpAt) this.setBar(e.obj, f, e.hpAt.old);
      // un pion repoussé (kanabō) ne recule qu'au moment du coup, pas avant le geste de l'attaquant (Hervé, 20/12/2026)
      const moved = e.cell.x !== f.x || e.cell.y !== f.y;
      if (!fast && moved && struck.includes(f.id)) { e.tween = { from: e.obj.position.clone(), t0: now + hitDelay }; this.pushSeen.push({ id: f.id, delay: hitDelay }); }
      else if (!fast && moved) { // marche de case en case, tourné dans le sens de la marche (Hervé, 20/12/2026 : les pions sautaient d'une case à l'autre)
        const obs = new Set(v.obs), cells = gridPath(e.cell, { x: f.x, y: f.y }, c => c.x + ',' + c.y,
          c => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy })).filter(n => n.x >= 0 && n.y >= 0 && n.x < v.w && n.y < v.h),
          c => (obs.has(c.x + ',' + c.y) || v.figs.some(o => o.owner !== f.owner && o.x === c.x && o.y === c.y) ? Infinity : 1));
        const pts = [e.obj.position.clone(), ...cells.slice(1, -1).map(c => { const w = sqWorld(c.x, c.y, this.g); return new THREE.Vector3(w.x, ARENA_TOP, w.z); }), to.clone()];
        e.walk = { pts, t0: now, step: STEP_MS }; e.tween = undefined; this.walkSeen.push({ id: f.id, cells: pts.length - 1, ms: walkMs(e.walk) });
        marcher(Array(pts.length - 1).fill(v.terrain), f.type, STEP_MS);
      } else if (fast || !e.walk) { e.obj.position.copy(to); e.tween = undefined; e.walk = undefined; }
      e.cell = { x: f.x, y: f.y };
      e.to = to;
    });
    [...this.figs.keys()].forEach(id => {
      if (seen.has(id)) return;
      const e = this.figs.get(id)!; this.figs.delete(id);
      if (!fast && !fresh) { // tombé au combat : il finit sa chute, puis disparaît
        const t0 = now + (struck.includes(id) ? hitDelay : 0);
        e.obj.traverse(o => { if (o.name === 'wpn' || o.name === 'dmg' || o.name === 'marques' || (o.name === 'hp' && t0 <= now)) o.visible = false; }); // barre de PV jusqu'à l'impact
        if (t0 > now && e.f) this.setBar(e.obj, e.f, e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : e.hp);
        this.dying.push({ obj: e.obj, fx: { kind: 'mort', t0 }, id, hp: e.hpAt && e.hpAt.t0 > now ? e.hpAt.old : e.hp }); this.fxSeen.push('mort'); if (struck.includes(id)) { this.fxGap.push(t0 - now); this.fxGapNeed.push(hitDelay); } this.fxUntil = Math.max(this.fxUntil, t0 + fxDur(e.obj, 'mort'));
      } else this.figGroup.remove(e.obj);
    });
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
      const me = sqWorld(f.x, f.y, this.g), c = foes.reduce((a, e) => { const w = sqWorld(e.x, e.y, this.g); return { x: a.x + w.x / foes.length, z: a.z + w.z / foes.length }; }, { x: 0, z: 0 });
      const dx = c.x - me.x, dz = c.z - me.z, l = Math.hypot(dx, dz) || 1;
      // un peu tournées vers la caméra (vue de 3/4 plutôt que de profil), sauf le cavalier : toujours de profil, vers la gauche ou la droite,
      // sinon son cheval, de biais ou vers le fond, déborde sur le bord de la case et cache sa barre de PV
      // figurine animée aussi de profil : au repos, son sabre pointe devant elle et cachait sa barre de PV (nodachi, e2e du 18/12/2026)
      const long = ((o.getObjectByName('base') || o.getObjectByName('anneau'))?.scale.z || 1) > 1 || !!o.userData.animated;
      const e = this.figs.get(f.id)!, first = e.restYaw === undefined;
      e.restYaw = long ? (Math.abs(dx) > 0.01 ? Math.sign(dx) : f.owner === 0 ? 1 : -1) * Math.PI / 2 : Math.atan2(dx / l, dz / l + FACE_CAM);
      if (first || fast) { o.rotation.y = e.aim && !fast ? e.aim.yaw : e.restYaw; if (fast) e.aim = undefined; }
    });

    // cases atteignables : voile doré sur toute la case (remarque d'Hervé le 15/12/2026) et point
    this.markGroup.clear();
    const veil = this.got('veil', () => new THREE.MeshBasicMaterial({ color: 0xe3c468, transparent: true, opacity: 0.3, depthWrite: false }));
    const dot = this.dotMat();
    const vg = this.got('veilg', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), dg = this.got('dotg', () => new THREE.CircleGeometry(0.135, 28).rotateX(-Math.PI / 2));
    if (MAQ) this.maqPortee(v);
    (MAQ ? [] : v.reach).forEach(c => {
      const w = sqWorld(c.x, c.y, this.g);
      const a = new THREE.Mesh(vg, veil); a.position.set(w.x, ARENA_TOP + 0.005, w.z); a.name = 'veil';
      const b = new THREE.Mesh(dg, dot); b.position.set(w.x, ARENA_TOP + 0.01, w.z); b.name = 'dot'; b.userData.cell = c.x + ',' + c.y;
      this.markGroup.add(a, b);
    });
    this.follow(v, now, fast);
    this.refreshFade(); this.refreshMarks(); this.refreshHover();
    this.request();
  }
  /** Solution A d'Hervé (15/12/2026) : un pion devant une case marquée devient presque transparent, sauf le pion qui joue et les cibles ;
   *  une pastille dorée cachée par l'un de ceux-là (restés pleins) est dessinée par-dessus lui.
   *  « Devant » = la case juste devant, et aussi tout pion qui recouvre à l'écran une case marquée plus loin que lui (cavalier plus haut,
   *  caméra tournée ou inclinée : partie PC sur GitHub du 21/12/2026, pastille cachée deux cases derrière un pion). Refait à chaque mouvement de caméra. */
  private refreshFade() {
    const v = this.last; if (!v) return;
    const key = (x: number, y: number) => { const w = sqWorld(x, y, this.g); return Math.round(w.x * 2) / 2 + ',' + Math.round(w.z * 2) / 2; };
    const front = (x: number, y: number) => { const [a, b] = key(x, y).split(',').map(Number); return a + ',' + (b + 1); };
    const marked = this.markedCells(v), cam = this.camera;
    cam.updateMatrixWorld();
    const markPts = [...v.reach, ...v.figs.filter(f => f.target)].map(c => { const w = sqWorld(c.x, c.y, this.g); const p = new THREE.Vector3(w.x, ARENA_TOP + 0.01, w.z);
      return { cell: c.x + ',' + c.y, d: p.distanceTo(cam.position), s: p.clone().project(cam) }; });
    // rectangle à l'écran de chaque pion posé sur sa case (pas en pleine marche), avec une marge
    const rect = (f: { x: number; y: number }, obj: THREE.Object3D) => {
      const b = new THREE.Box3().setFromObject(obj); if (b.isEmpty()) return null;
      const r = Math.max(Math.abs(b.min.x - obj.position.x), Math.abs(b.max.x - obj.position.x), Math.abs(b.min.z - obj.position.z), Math.abs(b.max.z - obj.position.z)) + 0.08;
      const w = sqWorld(f.x, f.y, this.g), y1 = b.max.y - obj.position.y + 0.08; let x0 = 9, x1 = -9, y0 = 9, yy1 = -9;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sy of [0, 1]) { const q = new THREE.Vector3(w.x + sx * r, ARENA_TOP + sy * y1, w.z + sz * r).project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); yy1 = Math.max(yy1, q.y); }
      return { x0, x1, y0, y1: yy1, d: new THREE.Vector3(w.x, ARENA_TOP, w.z).distanceTo(cam.position) };
    };
    const covers = (R: ReturnType<typeof rect>, m: (typeof markPts)[number]) => !!R && R.d < m.d - 0.3 && m.s.x >= R.x0 && m.s.x <= R.x1 && m.s.y >= R.y0 && m.s.y <= R.y1;
    const coveredBySolid = new Set<string>();
    v.figs.forEach(f => {
      const e = this.figs.get(f.id); if (!e) return;
      const k = key(f.x, f.y), here = f.x + ',' + f.y, R = rect(f, e.obj);
      const hides = markPts.filter(m => m.cell !== here && covers(R, m));
      const fade = !MAQ && !f.active && !f.target && ([...marked].some(m => { const [a, b] = m.split(',').map(Number); return a + ',' + (b + 1) === k; }) || hides.length > 0);
      this.setFade(e.obj, fade);
      if (!fade) { hides.forEach(m => coveredBySolid.add(m.cell)); coveredBySolid.add('front:' + k); }
    });
    const topDot = this.got('dotTop', () => Object.assign(this.dotMat().clone(), { depthTest: false, depthWrite: false }));
    const dot = this.dotMat();
    this.markGroup.children.forEach(m => { if (m.name !== 'dot') return; const c = m.userData.cell as string, [x, y] = c.split(',').map(Number);
      const top = coveredBySolid.has('front:' + front(x, y)) || coveredBySolid.has(c);
      (m as THREE.Mesh).material = top ? topDot : dot; m.renderOrder = top ? 8 : 0; });
  }
  /** Cases marquées (atteignables, ou occupées par une cible), en coordonnées du monde arrondies au demi. */
  private markedCells(v: ArenaView3D) {
    const k = (x: number, y: number) => { const w = sqWorld(x, y, this.g); return Math.round(w.x * 2) / 2 + ',' + Math.round(w.z * 2) / 2; };
    return new Set([...v.reach.map(c => k(c.x, c.y)), ...v.figs.filter(f => f.target).map(f => k(f.x, f.y))]);
  }
  private setFade(obj: THREE.Object3D, on: boolean) {
    obj.userData.faded = on;
    (obj.children[0] as THREE.Group).traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const orig = (m.userData.orig ??= m.material) as THREE.Material;
      m.material = on ? this.got('fade' + orig.uuid, () => { const c = orig.clone(); c.transparent = true; c.opacity = 0.3; c.depthWrite = false; figEfface(c, orig); return c; }) : orig;
    });
  }
  /** Pour les tests : pions rendus transparents. */
  fadedIds() { return [...this.figs].filter(([, e]) => e.obj.userData.faded).map(([id]) => id); }
  /** Pour les tests : cases dorées dont le centre est caché par un pion opaque. */
  hiddenMarks() {
    const v = this.last; if (!v) return -1;
    this.scene.updateMatrixWorld();
    const onTop = (m?: THREE.Object3D) => !!m && ((m as THREE.Mesh).material as THREE.Material).depthTest === false;
    const dotOf = (c: { x: number; y: number }) => this.markGroup.children.find(m => m.name === 'dot' && m.userData.cell === c.x + ',' + c.y);
    const pts = [...v.reach.filter(c => !onTop(dotOf(c))).map(c => ({ c, own: -1 })), ];
    let n = 0;
    for (const { c, own } of pts) {
      const w = sqWorld(c.x, c.y, this.g), p = new THREE.Vector3(w.x, ARENA_TOP + 0.01, w.z), dir = p.clone().sub(this.camera.position);
      const dist = dir.length(); this.ray.set(this.camera.position, dir.normalize()); this.ray.camera = this.camera;
      const hit = this.ray.intersectObjects(this.figGroup.children, true).find(h => h.distance < dist - 0.05 && (h.object as THREE.Mesh).isMesh && !(h.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.transparent);
      if (hit) { let o: THREE.Object3D | null = hit.object; while (o && o.parent !== this.figGroup) o = o.parent; if (o && o.userData.id !== own) n++; }
    }
    return n;
  }

  // ---------- maquettes du quadrillage ----------
  private maqBords(cells: { x: number; y: number }[]) { // bords, avec leur nombre d'apparitions
    const P = cellPoly(), e = new Map<string, { a: { x: number; z: number }; b: { x: number; z: number }; n: number }>(), r = (n: number) => Math.round(n * 50);
    cells.forEach(c => { const w = sqWorld(c.x, c.y, this.g); P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = { x: w.x + p[0], z: w.z + p[1] }, b = { x: w.x + q[0], z: w.z + q[1] };
      const k = [r(a.x) + ',' + r(a.z), r(b.x) + ',' + r(b.z)].sort().join('|'), o = e.get(k); if (o) o.n++; else e.set(k, { a, b, n: 1 }); }); });
    return [...e.values()]; }
  private maqLigne(L: { a: { x: number; z: number }; b: { x: number; z: number } }[], w: number, col: number, op: number, lift: number, order: number) {
    const hf = this.extra!.userData.hf as (x: number, z: number) => number, bag = new Bag(); L.forEach(l => drape(bag, l.a, l.b, w, hf, lift, col));
    const m = bag.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: col, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false); if (m) { m.renderOrder = order; m.receiveShadow = false; } return m; }
  private maqGrille(v: ArenaView3D) {
    const cells: { x: number; y: number }[] = []; for (let x = 0; x < v.w; x++) for (let y = 0; y < v.h; y++) cells.push({ x, y });
    const B = this.maqBords(cells), sombre = v.terrain === 'bambou' || v.terrain === 'riziere', col = sombre ? 0xe6dcc0 : 0x1c1a14, lift = v.terrain === 'riziere' ? 0.07 : 0.012;
    // au repos : trait à peine visible, et de courtes marques aux coins des cases
    const T = 0.13, t = B.flatMap(({ a, b }) => { const l = Math.hypot(b.x - a.x, b.z - a.z), k = T / l, at = (s: number) => ({ x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s }); return [{ a, b: at(k) }, { a: at(1 - k), b }]; });
    const l1 = this.maqLigne(B, 0.02, col, sombre ? 0.13 : 0.16, lift, 2), l2 = this.maqLigne(t, 0.034, col, sombre ? 0.5 : 0.62, lift, 2); if (l1) this.extra!.add(l1); if (l2) this.extra!.add(l2);
    // obstacle : lavis d'encre sur toute sa case
    const obs = v.obs.map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; });
    obs.forEach(o => { const w = sqWorld(o.x, o.y, this.g), m = this.maqPoly(0.97, 0x14110d, sombre ? 0.5 : 0.34); m.position.set(w.x, ARENA_TOP + lift * 0.9 + 0.002, w.z); m.renderOrder = 2; this.extra!.add(m); });
  }
  private maqPoly(k: number, col: number, op: number) { const s = new THREE.Shape(cellPoly().map(p => new THREE.Vector2(p[0] * k, -p[1] * k)));
    return new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 })); }
  private maqCase(op: number) { const m = this.maqPoly(1, 0xf0b93a, op); m.position.y = 0.012; m.name = 'act'; m.renderOrder = 3; return m; }
  private maqPortee(v: ArenaView3D) {
    const act = v.figs.find(f => f.active); if (!v.reach.length || !this.extra) return; const lift = v.terrain === 'riziere' ? 0.075 : 0.02;
    v.reach.forEach(c => { const w = sqWorld(c.x, c.y, this.g), m = this.maqPoly(1, 0xf1d58a, v.terrain === 'bambou' ? 0.2 : 0.3); m.position.set(w.x, ARENA_TOP + lift, w.z); m.renderOrder = 3; m.name = 'dot'; m.userData.cell = c.x + ',' + c.y; const g = new THREE.Group(); g.add(m); this.markGroup.add(g); });
    const B = this.maqBords([...v.reach, ...(act ? [act] : [])]);
    [this.maqLigne(B.filter(b => b.n > 1), 0.022, 0x2a2010, 0.45, lift + 0.004, 4), this.maqLigne(B.filter(b => b.n === 1), 0.085, 0x1a150c, 0.75, lift + 0.004, 4), this.maqLigne(B.filter(b => b.n === 1), 0.045, 0xf3c64c, 1, lift + 0.01, 5)].forEach(m => m && this.markGroup.add(m)); }

  // ---------- rendu à la demande ----------
  private request() { this.dirty = true; if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }
  private frame() {
    // une seule image en attente : un appel direct (tests) annule celle déjà demandée, sinon chaque appel en ajoutait une
    // et elles partaient toutes ensemble à l'image suivante (navigateur figé, partie complète bloquée sur GitHub le 21/12/2026)
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    const now = performance.now();
    let moving = false;
    // respiration au repos sur PC (figurines), à cadence réduite ; rien quand le joueur demande moins de mouvements
    const calm = this.opts.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const breathe = this.big && !calm && this.visible, idleTick = breathe && now - this.idleAt >= 1000 / IDLE_FPS;
    if (this.glide) { // caméra en route vers le pion qui joue
      const { from, t0, dur } = this.glide, k = (now - t0) / dur;
      if (k >= 1) { this.glide = null; this.showCam(this.camTo); this.applyView(); } else { moving = true; if (k > 0) { this.showCam(camAt(from, this.camTo, k)); this.applyView(false); } }
    }
    this.figs.forEach((e, id) => {
      if (e.hpAt) { if (now >= e.hpAt.t0) { e.hpAt = undefined; if (e.f) this.setBar(e.obj, e.f, e.f.hp); this.dirty = true; this.opts.onImpact?.(); } else moving = true; }
      let walk: number | null = null;
      let heading: number | null = null, turnDir: 'L' | 'R' | null = null;
      if (e.walk) {
        const w = walkAt(e.walk, now); e.obj.position.set(w.pos.x, w.pos.y, w.pos.z);
        if (!e.obj.getObjectByName('corps')) e.obj.position.y += Math.sin(Math.PI * w.cell) * 0.12; // pion en bois : un petit bond par case
        if (w.done) { e.obj.position.copy(e.to); e.walk = undefined; } else { moving = true; walk = w.steps / 2; heading = w.yaw; }
      }
      if (e.tween && now < e.tween.t0) { e.obj.position.copy(e.tween.from); moving = true; } // recul en attente du coup
      else if (e.tween) {
        const k = Math.min(1, (now - e.tween.t0) / 320), s = k * k * (3 - 2 * k);
        e.obj.position.lerpVectors(e.tween.from, e.to, s); e.obj.position.y += Math.sin(Math.PI * k) * (e.obj.getObjectByName('corps') ? 0.06 : 0.25);
        if (k >= 1) { e.obj.position.copy(e.to); e.tween = undefined; } else { moving = true; walk = k; }
      }
      const fo = e.obj.getObjectByName('figurine');
      if (fo && e.restYaw !== undefined) { // se tourne en douceur vers sa cible pendant le coup, puis revient à sa pose
        // tourné vers sa cible ? vérifié avant d'abandonner la visée : sur une machine très lente (CI, 21/12/2026), une seule image
        // tourne le pion d'un coup et la suivante arrive plus de 2 s après, la visée était abandonnée avant d'être notée
        if (e.aim && !e.aim.faced && !heading && Math.abs(angleDiff(fo.rotation.y, e.aim.yaw)) < 0.05) { e.aim.faced = true; this.aimFaced.push(id); }
        // l'abandon au bout de 2 s ne compte qu'après quelques images : la première image après le coup pouvait arriver plus de 2 s après lui,
        // la visée sautait avant que le pion ait pu se tourner (CI, 21/12/2026)
        if (e.aim) e.aim.frames = (e.aim.frames || 0) + 1;
        if (e.aim && now > e.aim.until && (e.aim.faced || (now > e.aim.until + 2000 && e.aim.frames! > 3))) e.aim = undefined;
        const want = e.aim && !heading ? e.aim.yaw : heading ?? e.restYaw, dy = angleDiff(fo.rotation.y, want);
        if (heading !== null && Math.abs(dy) < 0.1 && !this.walkFaced.includes(id)) this.walkFaced.push(id);
        if (e.aim && Math.abs(dy) < 0.05 && !e.aim.faced) { e.aim.faced = true; this.aimFaced.push(id); }
        if (Math.abs(dy) > 1e-3) { fo.rotation.y = turnToward(fo.rotation.y, want, Math.PI / TURN_MS * Math.max(16, now - (this.lastFrame || now))); moving = true; }
        if (heading === null && Math.abs(dy) > TURN_STEPS) turnDir = dy > 0 ? 'L' : 'R'; // se tourne sur place : le cheval fait quelques pas
      }
      const p = animPart(e.obj); if (!p) return;
      const ctl = ctlOf(e.obj);
      if (ctl) { // figurine animée (Meshy) : vrais gestes (coup, tir, coup reçu) à la place des mouvements d'ensemble
        if (e.fx && e.fxOn !== e.fx) { e.fxOn = e.fx; ctl.play(FX_ROLE[e.fx.kind], Math.max(0, e.fx.t0 - now)); }
        ctl.loop(walk !== null ? 'walk' : 'idle');
        if (turnDir) ctl.turn(turnDir);
        if (e.fx || walk !== null || idleTick || e.wasWalking || ctl.horse() === 'turn') { const on = ctl.update(now) || (!!e.fx && now < e.fx.t0); if (on) moving = true; else e.fx = undefined; }
        e.wasWalking = walk !== null;
      } else if (e.fx || walk !== null || idleTick || e.wasWalking) { const on = pose(p, now, id * 1.7, breathe && !!e.obj.getObjectByName('corps'), e.fx, walk); if (on) moving = true; else e.fx = undefined; e.wasWalking = walk !== null; }
    });
    this.dying = this.dying.filter(d => {
      if (now >= d.fx.t0) { const hb = d.obj.getObjectByName('hp'); if (hb?.visible) { hb.visible = false; this.dirty = true; this.opts.onImpact?.(); } }
      const ctl = ctlOf(d.obj);
      if (ctl) { // figurine animée : elle joue sa chute, reste un instant à terre, puis disparaît
        if (!d.on) { d.on = true; ctl.play('death', Math.max(0, d.fx.t0 - now)); }
        if (ctl.update(now) || now < d.fx.t0 + 400 || now - ctl.started < 1000 * 1.5 + 500 + Math.max(0, d.fx.t0 - ctl.started)) { moving = true; return true; }
      } else { const p = animPart(d.obj); if (p && pose(p, now, 0, false, d.fx, null)) { moving = true; return true; } }
      this.figGroup.remove(d.obj); this.dirty = true; return false; });
    if (idleTick) { this.idleAt = now; E.WIND.uTime.value = now / 1000; if (this.eauFixe === null) EAU_TEMPS.value = now / 1000; } // herbes hautes au vent (arène de plaine)
    this.lastFrame = now;
    if ((this.dirty || moving || idleTick) && this.visible) { this.renderer.render(this.scene, this.camera); this.frames++; if (this.mouse) this.refreshHover(); }
    this.dirty = false;
    if (moving) this.raf = requestAnimationFrame(() => this.frame());
    else if (breathe && (this.figs.size || !!this.extra?.getObjectByName('herbesHautes') || !!this.extra?.getObjectByName('eau')?.userData.eau)) this.raf = requestAnimationFrame(() => this.frame());
  }
  renderNow() { this.renderer.render(this.scene, this.camera); this.frames++; }

  // ---------- toucher ----------
  pick(clientX: number, clientY: number): ArenaPick {
    this.scene.updateMatrixWorld();
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const fh = this.ray.intersectObjects(this.figGroup.children, true)[0];
    const th = this.ray.intersectObject(this.proxy, false)[0];
    return { id: fh ? (fh.object.userData.id as number) : null, cell: th ? sqCell(th.point.x, th.point.z, this.g) : null };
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
    const w = sqWorld(x, y, this.g);
    for (const [dx, dz] of [[0, 0], [0, 0.35], [-0.35, 0.3], [0.35, 0.3], [-0.38, 0], [0.38, 0], [0, -0.38]]) {
      const s = this.toScreen(new THREE.Vector3(w.x + dx, ARENA_TOP, w.z + dz)), p = this.pick(s.x, s.y);
      if (p.id === null && p.cell && p.cell.x === x && p.cell.y === y) return s;
    }
    return null;
  }
  /** Pour les tests : position, arme et dégâts affichés de chaque pion, et où tombent les cases au bord de l'écran. */
  shown() {
    const cv = this.canvas.getBoundingClientRect(), n = this.g;
    const corners = [[0, 0], [n.w - 1, 0], [0, n.h - 1], [n.w - 1, n.h - 1]].map(([x, y]) => { const w = sqWorld(x, y, n); return this.toScreen(new THREE.Vector3(w.x, ARENA_TOP, w.z)); });
    const inside = corners.every(p => p.x > cv.left && p.x < cv.right && p.y > cv.top && p.y < cv.bottom);
    const figs = [...this.figs.entries()].map(([id, e]) => {
      const c = sqCell(e.to.x, e.to.z, n), wpn = e.obj.getObjectByName('wpn') || e.obj.getObjectByName('marques'), dmg = e.obj.getObjectByName('dmg'), top = new THREE.Vector3();
      e.obj.getObjectByName('hp')!.getWorldPosition(top);
      const t = this.toScreen(top);
      // barre de PV visible : dessinée par-dessus les autres pions, et son propre pion ne la cache pas (milieu et bouts)
      let hpBy = '';
      const hp = e.obj.getObjectByName('hp')!, hpVisible = [-0.3, 0, 0.3].every(dx => {
        const p = new THREE.Vector3(dx, 0, 0).applyMatrix4(hp.matrixWorld), dir = p.clone().sub(this.camera.position).normalize();
        this.ray.set(this.camera.position, dir); this.ray.camera = this.camera; // les sprites en ont besoin
        const hit = this.ray.intersectObjects(this.figGroup.children, true).filter(h => !(h.object instanceof THREE.Sprite) && h.object.userData.id === id)[0];
        if (hit && hit.object !== hp) { let o: THREE.Object3D | null = hit.object; const path: string[] = []; while (o && o !== e.obj) { if (o.name) path.push(o.name); o = o.parent; } hpBy = path.join('<') || 'pion'; }
        return !!hit && hit.object === hp && (hp as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.depthTest === !hp.userData.top;
      });
      return { id, x: c?.x, y: c?.y, weapon: wpn?.userData.weapon as string, dmg: dmg ? dmg.userData.txt as string : null, topIn: t.y > cv.top && t.x > cv.left && t.x < cv.right, hpVisible, hpBy, hpTop: !!e.obj.getObjectByName('hp')!.userData.top, active: !!e.obj.getObjectByName('act') };
    });
    return { inside, figs, marks: this.markGroup.children.length / 2 };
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
