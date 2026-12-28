/* Kenbu – objets modélisés (Meshy, déposés par Hervé le 18/12/2026) pour le décor PC « estampe à l'encre » :
   pin sur rocher, rochers moussus, touffe de bambous, lanterne de pierre, torii. Fichiers allégés (de 15-166 Mo à 0,15-0,8 Mo :
   simplification, texture 1024 en webp, compression meshopt) dans src/assets/objets/, en glTF JSON (le jeu publié ne sert pas les .glb).
   Peinture « teintes de l'estampe » choisie par Hervé le 18/12/2026 : couleurs de la texture Meshy ramenées à la palette du jeu,
   une par facette, préparées une fois pour toutes (tools/objets/bake.html) ; ombrage à 3 tons et contour à l'encre.
   ?objets=non : objets dessinés par le code, pour comparer. Chargés à part, après le paysage. Affichage PC seulement. */
import { chargerFin, feuillage, matiereFeuilles, modele, sansContour } from './decorfin';
import { matiereNeige, saisonOn } from './saisons';
import { balancer, ombreAuVent, SOUPLE } from './ombres3d';
import * as THREE from 'three';
import { rendu } from './leger';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { INK, toonRamp } from './estampe3d';

/** Décors détaillés seulement (decorfin.ts) : arbre à feuilles, saule, pierres, petites pierres très légères. */
export type DecorFin = 'arbre' | 'saule' | 'cerisier' | 'roseaux' | 'buisson' | 'herbes' | 'souche2' | 'troncmousse' | 'cedre-jeune' | 'cedre-loin' | 'pierres' | 'pierres-petit' | 'dresse-petit' | 'falaise-petit' | 'rochers-petit' | 'temple' | 'ferme' | 'pont' | BatimentFort;
/** Porte, tour de guet et logis du fort d'Ōmi (Meshy, déposés par Hervé le 26/12/2026). */
export type BatimentFort = 'fort-porte' | 'fort-tour' | 'fort-logis';
export type ObjetKey = PinKey | DecorFin | 'rochers' | 'bambou' | 'bambou-loin' | 'lanterne' | 'torii' | RocheNue | Flore;
/** Troncs et massifs de végétation déposés par Hervé le 20/12/2026 (Meshy) : tronc couché, souche, bois flotté, iris, fougères, susuki. */
/* fougere-petite : même fougère en quatre fois et demie moins de facettes, pour le sous-bois au ras du sol des cases de forêt */
export type Flore = 'tronc' | 'souche' | 'flotte' | 'iris' | 'fougere' | 'fougere-petite' | 'susuki' | Branche;
/** Branches posées au sol, déposées par Hervé le 20/12/2026 au soir (Meshy) : tige de bambou coupée (arène bambouseraie),
 *  branche morte ramifiée (arènes colline et plaine). Debout chez Meshy, couchées à plat à la préparation (COUCHE). */
export type Branche = 'tige' | 'branche';
export const BRANCHES: Branche[] = ['tige', 'branche'];
export const FLORE: Flore[] = ['tronc', 'souche', 'flotte', 'iris', 'fougere', 'fougere-petite', 'susuki', ...BRANCHES];
/** Objets couchés à plat à la préparation (tools/objets/bake.ts) : leur « hauteur » devient leur épaisseur. */
export const COUCHE: ObjetKey[] = [...BRANCHES];
/** Longueur d'une branche couchée pour 1 d'épaisseur (taille du fichier préparé, vérifiée par tests/objets.test.ts). */
export const BRANCHE_LONG: Record<Branche, number> = { tige: 9.19, branche: 13.26 };
export const BOIS: Flore[] = ['tronc', 'souche', 'flotte'];
/** Rochers sans mousse déposés par Hervé le 18/12/2026 au soir : rocher dressé, dalle plate, petite falaise en gradins. */
export type RocheNue = 'dresse' | 'dalle' | 'falaise';
export const ROCHES_NUES: RocheNue[] = ['dresse', 'dalle', 'falaise'];
/** Pins noueux sur rocher : le premier (16/12) et deux autres déposés par Hervé le 19/12/2026 (Japanese Black Pine, Pine Bonsai Volumetric).
 *  Tous assez plats (Meshy part d'une image de profil) : posés face large vers la caméra (PIN_ROT), jamais par la tranche (demande d'Hervé). */
export type PinKey = 'pin' | 'pin2' | 'pin3' | 'matsu' | 'pinroche';
export const PINS: PinKey[] = ['pin', 'pin2', 'pin3', 'matsu', 'pinroche'];
/** Matsu et pin sur rocher (Hervé, 23/12/2026) : bien épais, ils se posent dans tous les sens. */
export const PINS_RONDS: PinKey[] = ['matsu', 'pinroche'];
/** Aussi épais que large : posé dans tous les sens. Sans son rocher (Hervé, 23/12/2026), `pinroche` l'est moins : face large vers la caméra. */
export const PINS_TOUS_SENS: PinKey[] = ['matsu'];
/** Trois sortes de pins par bataille sur les cinq, dont au moins un matsu ou un pin sur rocher : de la variété d'un combat à l'autre, sans rien à dessiner de plus. */
export function pinsDe(graine: number): PinKey[] {
  const n = Math.abs(Math.floor(graine)) % 12, neuf = PINS_RONDS[n % 2], reste = PINS.filter(k => k !== neuf), a = Math.floor(n / 2); // 6 paires parmi les 4 autres
  const paires = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]; return [neuf, ...paires[a].map(i => reste[i])];
}
export const isPin = (k: ObjetKey) => (PINS as ObjetKey[]).includes(k);
/** Écart maximal (radians) entre la face large d'un pin et la caméra : au-delà, on verrait qu'il est plat. */
export const PIN_ROT = 0.35;
/** Hauteur relative de chaque pin, pour une largeur voisine (le pin parasol est 1,5 fois plus large que le premier). */
export const PIN_H: Record<PinKey, number> = { pin: 1, pin2: 0.72, pin3: 0.9, matsu: 0.95, pinroche: 0.8 };
/** Toutes les sortes de rochers modélisés (amas moussu compris), mélangées sur les collines et dans l'arène. */
export const ROCHES: ObjetKey[] = ['rochers', ...ROCHES_NUES];
export const isRoche = (k: ObjetKey) => ROCHES.includes(k);
/** Hauteur (min, écart) de chaque rocher pour une emprise au sol voisine : la dalle est 4,5 fois plus large que haute, le rocher dressé 2 fois plus haut que large. */
const ROCHE_H: Record<string, [number, number]> = { rochers: [0.38, 0.4], falaise: [0.36, 0.34], dresse: [0.5, 0.35], dalle: [0.15, 0.08] };
/** Taille d'un rocher (a, b, c : tirages entre 0 et 1 ; scale : 1 sur les collines, plus dans l'arène) : hauteur, étirements. */
export function rocheTaille(k: ObjetKey, a: number, b: number, c: number, scale = 1) {
  const [h0, dh] = ROCHE_H[k] || ROCHE_H.rochers, h = (h0 + a * dh) * scale;
  if (k === 'rochers') return { h, sx: 0.6 + b * 0.9, sz: 0.6 + c * 0.7 };
  if (k === 'dresse') return { h, sx: 1 + b * 0.5, sz: 0.9 + c * 0.4 };
  return { h, sx: 0.85 + b * 0.35, sz: 0.85 + c * 0.35 };
}
export type Peinture = 'estampe';
/** Petites pierres très légères (décors détaillés) : autour de l'arène de colline et sur les collines du plateau. */
export const PETITES: ObjetKey[] = ['dresse-petit', 'falaise-petit', 'pierres-petit', 'rochers-petit', 'falaise-petit'];
/** Objets Meshy d'Hervé préparés dans src/assets/objets ; pins, rochers, souche et tronc viennent des décors détaillés (decorfin.ts, 22/12/2026). */
export const OBJETS: ObjetKey[] = ['bambou', 'bambou-loin', 'lanterne', 'torii', 'flotte', 'iris', 'fougere', 'fougere-petite', 'susuki', ...BRANCHES];

/** Objets modélisés, sauf ?objets=non (objets dessinés par le code, pour comparer). */
export function peinture(): Peinture | null {
  if (typeof location === 'undefined') return 'estampe';
  return new URLSearchParams(location.search).get('objets') === 'non' ? null : 'estampe';
}


/** Palette vers laquelle la peinture « estampe » ramène chaque facette. */
const PAL = [INK.rockA, INK.rockB, INK.rockC, 0xa9a598, INK.moss, 0x7d8660, INK.bark, 0x5a4a3c, INK.pine, INK.pineTop,
  INK.culm, INK.culmNode, INK.leaf, INK.leaf2, 0x9a3b2c, 0x7a2e24, 0x2b2724].map(c => new THREE.Color(c));
/** Couleur de la palette la plus proche (distance pondérée, à peu près perceptuelle). */
export function nearestInk(c: THREE.Color) {
  let best = PAL[0], bd = 1e9;
  for (const p of PAL) { const dr = c.r - p.r, dg = c.g - p.g, db = c.b - p.b, rm = (c.r + p.r) / 2, d = (2 + rm) * dr * dr + 4 * dg * dg + (3 - rm) * db * db; if (d < bd) { bd = d; best = p; } }
  return best;
}

/** Un objet prêt à poser : base à y = 0, centré en x/z, 1 de haut. */
export interface Objet { geo: THREE.BufferGeometry; mat: THREE.Material; outline: THREE.BufferGeometry; size: THREE.Vector3; sansTrait?: boolean; feuilles?: { geo: THREE.BufferGeometry; mat: THREE.Material } }
type Lib = Record<ObjetKey, Objet>;
// fichiers préparés par tools/objets (JSON : le jeu publié ne sert pas les .glb)
const URLS = import.meta.glob('../assets/objets/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Attributs compressés (entiers normalisés, meshopt) recopiés en flottants : sinon la mise à l'échelle les écrête à ±1. */
export function toFloat(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) {
    const n = a.count, k = a.itemSize, f = new Float32Array(n * k);
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) f[i * k + j] = a.getComponent(i, j);
    g.setAttribute(name, new THREE.BufferAttribute(f, k));
  }
  if (src.index) g.setIndex(Array.from(src.index.array as ArrayLike<number>));
  return g;
}

/** Épaisseur du contour (pour 1 de haut) : fine sur les feuilles, sinon elles se noient dans l'encre. */
const LINE: Partial<Record<ObjetKey, number>> = { pin: 0.007, pin2: 0.007, pin3: 0.007, bambou: 0.003, rochers: 0.014, lanterne: 0.012, torii: 0.01, dresse: 0.012, dalle: 0.02, falaise: 0.012,
  tronc: 0.01, souche: 0.012, flotte: 0.01, iris: 0.003, fougere: 0.003, 'fougere-petite': 0.003, susuki: 0.002, tige: 0.06, branche: 0.06 };

const MOSS = [INK.moss, 0x7d8660, INK.pine, INK.pineTop, INK.leaf, INK.leaf2, INK.culm, INK.culmNode].map(c => new THREE.Color(c)), STONE = [INK.rockB, INK.rockA, INK.rockC, 0xa9a598].map(c => new THREE.Color(c));
const isMoss = (p: THREE.Color) => MOSS.some(m => m.equals(p));
/** Pierre de même clarté qu'une couleur donnée. */
export function stoneOf(c: THREE.Color) { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return STONE[Math.min(3, Math.max(0, Math.floor((l - 0.25) / 0.12)))]; }
const tone = new THREE.Color();
/** Ton de pierre d'une facette : clair dessus, sombre sur les flancs et dessous, légères strates (comme estampe3d.rock). */
export function stoneTone(ny: number, y: number, i: number) {
  const band = Math.sin(y * 23) * 0.5 + 0.5, A = STONE[1], B = STONE[0], C = STONE[2];
  tone.copy(A).lerp(B, Math.max(0, band * 0.35 + (1 - ny) * 0.35)).lerp(C, Math.min(1, Math.max(0, (ny - 0.5) / 0.4)) * 0.7);
  return tone.clone().multiplyScalar(0.94 + (((i * 2246822519) >>> 0) % 100) / 100 * 0.12);
}
/** La mousse devient de la pierre, sauf un peu sur le dessus des rochers ; les aiguilles du pin (en haut) restent vertes. */
export function moussu(k: ObjetKey, y: number, ny: number, i: number) {
  if (isPin(k)) return y < 0.32;
  if (k === 'rochers' || k === 'lanterne') return !(ny > 0.8 && ((i * 2654435761) >>> 0) % 100 < 35);
  return false;
}

/** Socle plat livré par Meshy sous l'objet (terre claire) : retiré, le sol du paysage le remplace. */
export const TRIM: Partial<Record<ObjetKey, number>> = { bambou: 0.03, rochers: 0.025 };
/** Retire les triangles entièrement sous la hauteur y0 (le socle). */
export function trim(src: THREE.BufferGeometry, y0: number) {
  const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position, keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) >= y0) keep.push(i);
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const k = a.itemSize, f = new Float32Array(keep.length * 3 * k);
    keep.forEach((i, t) => { for (let v = 0; v < 3; v++) for (let j = 0; j < k; j++) f[(t * 3 + v) * k + j] = a.getComponent(i + v, j); });
    out.setAttribute(name, new THREE.BufferAttribute(f, k));
  }
  return out;
}

/** Palette des troncs et des plantes (20/12/2026) : celle du jeu, plus la paille et les plumets du susuki, le violet éteint des iris,
 *  le bois pâle du bois flotté et l'écorce brune (sinon tout tombait dans le vert ou le gris). */
const PAL_FLORE = [...PAL, ...[0xb8a565, 0xd0bb7c, 0xe2d8bb, 0x9f8a55, 0x6b5a86, 0x8a74a3, 0xb0a898, 0x7c756a, 0x5e4c3a, 0x86934f].map(c => new THREE.Color(c))];
function nearestFlore(c: THREE.Color) {
  let best = PAL_FLORE[0], bd = 1e9;
  for (const p of PAL_FLORE) { const dr = c.r - p.r, dg = c.g - p.g, db = c.b - p.b, rm = (c.r + p.r) / 2, d = (2 + rm) * dr * dr + 4 * dg * dg + (3 - rm) * db * db; if (d < bd) { bd = d; best = p; } }
  return best;
}
/** Couleur d'une facette pour la peinture « estampe » (choix d'Hervé le 18/12/2026) : couleur de la texture Meshy ramenée à la palette ;
 *  rochers (et rocher du pin) peints comme la pierre du jeu, clair dessus, sombre sur les flancs, un peu de mousse sur le dessus
 *  seulement (remarque d'Hervé : trop moussus). Sert à la préparation des fichiers (tools/objets). */
export function paintFace(key: ObjetKey, c: THREE.Color, y: number, ny: number, i: number) {
  if ((FLORE as ObjetKey[]).includes(key)) return nearestFlore(c).clone();
  if ((ROCHES_NUES as ObjetKey[]).includes(key)) { // rochers sans mousse : pierre du jeu, fissures sombres de la texture gardées
    const t = stoneTone(ny, y, i), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return l < 0.2 ? t.multiplyScalar(0.72) : t; }
  const p = nearestInk(c);
  if (key === 'rochers' || (isPin(key) && y < 0.32 && (isMoss(p) || STONE.some(t => t.equals(p))))) return moussu(isPin(key) ? 'rochers' : key, y, ny, i) ? stoneTone(ny, y, i) : MOSS[0];
  if (isMoss(p) && moussu(key, y, ny, i)) return stoneOf(c);
  return p;
}

/** Fichier préparé (tools/objets/bake.html) : sommets entiers (16 bits) dans la boîte de l'objet, triangles, une couleur par facette.
 *  Aucun décodeur ni adresse data:/blob: à charger : marche sous la politique de sécurité du jeu publié. */
export interface Baked { v: 1; size: [number, number, number]; pos: string; idx: string; big: boolean; col: string }
const b64 = (s: string) => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array((globalThis as unknown as { Buffer: { from(s: string, e: string): Uint8Array } }).Buffer.from(s, 'base64'));
/** Reconstitue la géométrie (une couleur par facette, normales par facette : l'aplat de l'estampe). */
export function fromBaked(d: Baked) {
  const q = new Int16Array(b64(d.pos).buffer), ib = b64(d.idx), idx = d.big ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer), col = b64(d.col);
  const n = idx.length, pos = new Float32Array(n * 3), c = new Float32Array(n * 3), [sx, sy, sz] = d.size;
  for (let t = 0; t < n; t++) {
    const v = idx[t]; pos[t * 3] = q[v * 3] / 32767 * sx / 2; pos[t * 3 + 1] = (q[v * 3 + 1] / 32767 + 1) * sy / 2; pos[t * 3 + 2] = q[v * 3 + 2] / 32767 * sz / 2;
    const f = Math.floor(t / 3) * 3; c[t * 3] = col[f] / 255; c[t * 3 + 1] = col[f + 1] / 255; c[t * 3 + 2] = col[f + 2] / 255;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return g;
}

/** Fougères d'un vert plus vif et plus clair, pour ne pas se confondre avec les bambous (Hervé, 20/12/2026).
 *  Seuls les tons verts changent ; tiges brunes et ombres gardent leur couleur. */
export const FOUGERE_VIF = { hue: 0.25, sat: 1.6, light: 0.13 };
const hsl = { h: 0, s: 0, l: 0 };
export function raviver(key: ObjetKey, g: THREE.BufferGeometry) {
  if (key !== 'fougere' && key !== 'fougere-petite') return;
  const c = g.getAttribute('color') as THREE.BufferAttribute, k = new THREE.Color();
  for (let i = 0; i < c.count; i++) {
    k.setRGB(c.getX(i), c.getY(i), c.getZ(i)).getHSL(hsl);
    if (hsl.h < 0.15 || hsl.h > 0.45 || hsl.s < 0.08) continue;
    k.setHSL(hsl.h * 0.5 + FOUGERE_VIF.hue * 0.5, Math.min(0.75, hsl.s * FOUGERE_VIF.sat), Math.min(0.7, hsl.l + FOUGERE_VIF.light));
    c.setXYZ(i, k.r, k.g, k.b);
  }
  c.needsUpdate = true;
}

function prepare(d: Baked, key: ObjetKey): Objet {
  const g = fromBaked(d), size = new THREE.Vector3(...d.size);
  raviver(key, g);
  const mat = matiereNeige(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide }));
  if (!rendu().contourObjets) return { geo: g, mat, outline: new THREE.BufferGeometry(), size }; // ?leger : contour ni préparé ni dessiné
  const base = g.clone(); ['color', 'normal'].forEach(a => base.deleteAttribute(a));
  const outline = mergeVertices(base, 1e-3); base.dispose(); outline.computeVertexNormals();
  const op = outline.attributes.position, on = outline.attributes.normal, w = LINE[key] ?? 0.012; // contour : coque gonflée le long des normales
  for (let i = 0; i < op.count; i++) op.setXYZ(i, op.getX(i) + on.getX(i) * w, op.getY(i) + on.getY(i) * w, op.getZ(i) + on.getZ(i) * w);
  return { geo: g, mat, outline, size };
}

/** Charge les objets une seule fois chacun. Le plateau ne charge pas les troncs et les plantes de l'arène (FLORE) : leur préparation
 *  (contour de plusieurs dizaines de milliers de facettes) retardait la première image du plateau sur une machine lente. */
const one = new Map<ObjetKey, Promise<Objet>>();
function loadObjets(keys: ObjetKey[]): Promise<Lib> {
  return Promise.all(keys.map(k => {
    if (!one.has(k)) one.set(k, (async () => {
      const url = Object.entries(URLS).find(([f]) => f.endsWith('/' + k + '.json'))![1];
      return prepare(await (await fetch(url)).json() as Baked, k);
    })());
    return one.get(k)!.then(o => [k, o] as const);
  })).then(e => Object.fromEntries(e) as Lib);
}
/** Charge les objets à poser, et seulement ceux-là : décors détaillés (Hervé, 22/12/2026) ou objets d'Hervé. */
export async function charger(poses: Pose[]): Promise<Lib> {
  const keys = [...new Set(poses.map(p => p.k))], lib = {} as Lib;
  await Promise.all(keys.map(async k => { const m = modele(k); lib[k] = m ? { ...await chargerFin(m), sansTrait: sansContour(m) } : (await loadObjets([k]))[k]; }));
  const f = lib.arbre && await matiereFeuilles(saisonOn(), poses.some(p => p.vert)); if (f) lib.arbre.feuilles = { geo: feuillage(lib.arbre.geo), mat: f };
  return lib;
}
/** Objets du plateau, chargés d'abord (tout sauf les troncs et les plantes). */
export const OBJETS_PLATEAU: ObjetKey[] = [...PINS, 'cedre-jeune', 'cedre-loin', 'bambou', 'lanterne', 'torii', 'temple', 'ferme', 'pont', 'fort-porte', 'fort-tour', 'fort-logis', ...ROCHES, ...PETITES];
/** Troncs et plantes du plateau (Hervé, 20/12/2026 : bambouseraies et marais), chargés après la première image du plateau. */
export const FLORE_PLATEAU: (Flore | 'roseaux' | 'troncmousse' | 'buisson')[] = ['tronc', 'troncmousse', 'souche', 'flotte', 'iris', 'fougere', 'fougere-petite', 'roseaux', 'buisson'];

/** Où poser un objet : position du pied, hauteur voulue, rotation autour de la verticale ; front = groupe d'arbres qui s'efface quand il cache un pion. */
/** Demi-largeurs de chaque rocher pour 1 de haut. */
export const EMPRISE: Partial<Record<ObjetKey, [number, number]>> = { rochers: [0.75, 0.5], dresse: [0.23, 0.2], dalle: [2.1, 1.45], falaise: [0.8, 0.6] };
export interface Pose { k: ObjetKey; x: number; y: number; z: number; h: number; rot: number; /** petite pierre ou plante basse posée sur une case de l'arène, près de son bord */ surCase?: boolean; front?: string; /** arbre à feuilles vertes même au printemps, sans fleurs (forêt) */ vert?: boolean; /** étirement en largeur et en profondeur (variété) */ sx?: number; sz?: number; /** sans contour à l'encre : forêt de bambous autour de l'arène, où le trait se perd dans le feuillage (1,5 million de facettes de moins) */ sansTrait?: boolean; /** au loin, derrière le champ : hors de la zone des ombres, sans ombre portée */ loin?: boolean; /** couleur qui multiplie la peinture (rouge, vert, bleu) ; sans trait et sans teinte : 0,5 partout */ teinte?: readonly [number, number, number] }

/** Sans le trait d'encre, le feuillage paraît plus pâle : peinture assombrie d'autant. */
const TON = new THREE.Color();
/** Copie d'une matière qui peut s'effacer seule (clone() perd les teintes ajoutées à la compilation). */
function copieMat<M extends THREE.Material>(m: M) { const c = m.clone() as M; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; }
/** Matières des ombres qui balancent, une par souplesse et par feuillage. */
const ombres = new Map<string, THREE.Material>();
const ombre = (cle: string, souple: number) => ombres.get(cle) || ombres.set(cle, ombreAuVent(souple)).get(cle)!;
/** Dessin commun d'un objet et sa copie seule : place dans le lot, et sa matrice. */
interface Partage { lots: THREE.InstancedMesh[]; i: number; m: THREE.Matrix4 }
const RIEN = new THREE.Matrix4().makeScale(0, 0, 0);
/** Sort un groupe d'arbres du dessin commun pour l'effacer seul (`seul`), ou l'y remet. */
export function aPart(objs: THREE.Object3D[], seul: boolean) {
  objs.forEach(o => { o.visible = seul; (o.userData.partage as Partage[] | undefined)?.forEach(p => p.lots.forEach(l => { l.setMatrixAt(p.i, seul ? RIEN : p.m); l.instanceMatrix.needsUpdate = true; })); });
}
/** Profondeur d'un arbre effacé, sans aucune couleur, dessinée juste avant lui : seule la feuille la plus proche se voit ensuite. Sans elle, les
 *  dizaines de couches de feuilles transparentes s'ajoutaient et un arbre touffu restait presque plein (Hervé, 23/12/2026). */
export function fondArbre(arbre: THREE.InstancedMesh) {
  const mat = copieMat(arbre.material as THREE.Material); mat.colorWrite = false; mat.depthWrite = true; mat.transparent = true; mat.opacity = 1; // « transparent » : après tout le reste, juste avant l'arbre
  const f = new THREE.InstancedMesh(arbre.geometry, mat, arbre.count); f.instanceMatrix = arbre.instanceMatrix; f.name = 'fond-arbre'; f.renderOrder = 6; f.castShadow = f.receiveShadow = false; f.raycast = () => {};
  return f;
}
/** Un même dessin pour les objets de près et ceux du loin, mais seuls les `n` premiers portent une ombre : moitié moins de dessins par image. */
function ombreDesPremiers(l: THREE.InstancedMesh, n: number) {
  const tous = l.count; if (n >= tous) return;
  l.onBeforeShadow = () => { l.count = n; }; l.onAfterShadow = () => { l.count = tous; };
}
/** Trop bas pour que leur ombre se voie. */
const SANS_OMBRE: ObjetKey[] = ['fougere-petite', 'pierres-petit'];
/** Pose les objets (un appel de dessin par sorte d'objet, plus leur contour). Ceux qui peuvent cacher un pion (`front` : leur groupe) ont aussi
 *  une copie seule dans fronts, cachée : elle ne coûte rien tant qu'aucun pion n'est derrière (`aPart`). */
export function poser(lib: Lib, poses: Pose[], contour = rendu().contourObjets, /** false : petites plantes et bois mort du plateau, trop bas pour que leur ombre se voie */ ombres = true) {
  const out = new THREE.Group(); out.name = 'objets';
  const fronts = new Map<string, THREE.Object3D[]>();
  const by = new Map<string, Pose[]>();
  poses.forEach(p => { const key = p.k + '|' + (p.sansTrait ? 1 : ''); (by.get(key) || by.set(key, []).get(key)!).push(p); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  by.forEach((tous, key) => {
    const [k, sansTrait] = key.split('|') as [ObjetKey, string], o = lib[k];
    const pres = tous.filter(p => !p.loin), list = [...pres, ...tous.filter(p => p.loin)], porte = ombres && !!pres.length && !SANS_OMBRE.includes(k); // ceux de près d'abord : eux seuls portent une ombre (`ombreDesPremiers`)
    const mesh = new THREE.InstancedMesh(o.geo, o.mat, list.length);
    const vent = SOUPLE[k]; if (vent) { balancer(o.mat, vent); if (o.feuilles) balancer(o.feuilles.mat, vent); } // arbres et plantes au vent, leur ombre avec eux (Hervé, 23/12/2026)
    // contour à l'encre, sauf en version allégée (?leger : moitié moins de facettes)
    const line = contour && !sansTrait && !o.sansTrait ? new THREE.InstancedMesh(o.outline, new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide }), list.length) : null;
    const teintes = list.some(p => p.teinte);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.rot); m.compose(v.set(p.x, p.y, p.z), q, s.set(p.h * (p.sx || 1), p.h, p.h * (p.sz || 1))); mesh.setMatrixAt(i, m); line?.setMatrixAt(i, m); if (sansTrait || teintes) mesh.setColorAt(i, p.teinte ? TON.setRGB(...p.teinte) : TON.setScalar(sansTrait ? 0.5 : 1));
    });
    if (vent) { mesh.customDepthMaterial = ombre(k, vent); if (line) balancer(line.material as THREE.Material, vent); }
    mesh.castShadow = porte; ombreDesPremiers(mesh, pres.length); mesh.receiveShadow = true; mesh.name = 'objet-' + k; mesh.raycast = () => {};
    if (line) { line.name = 'ink'; line.raycast = () => {}; out.add(line); }
    out.add(mesh);
    if (o.feuilles) { const f = new THREE.InstancedMesh(o.feuilles.geo, o.feuilles.mat, list.length); f.instanceMatrix = mesh.instanceMatrix; f.castShadow = porte; ombreDesPremiers(f, pres.length); f.receiveShadow = true; if (vent) f.customDepthMaterial = ombre(k + '-feuilles', vent); f.name = 'feuillage'; f.raycast = () => {}; out.add(f); }
    const lots = line ? [mesh, line] : [mesh];
    for (const front of new Set(list.map(p => p.front || ''))) {
      if (!front) continue;
      const ids = list.flatMap((p, i) => (p.front === front ? [i] : [])), copies = lots.map((l, n) => new THREE.InstancedMesh(l.geometry, n ? l.material : copieMat(o.mat), ids.length));
      const partage = ids.map((i, j): Partage => { const p = { lots, i, m: new THREE.Matrix4() }; mesh.getMatrixAt(i, p.m); copies.forEach(c => c.setMatrixAt(j, p.m)); if (mesh.instanceColor) { mesh.getColorAt(i, TON); copies[0].setColorAt(j, TON); } return p; });
      copies.forEach((c, n) => { c.name = lots[n].name; c.visible = false; c.raycast = () => {}; if (!n) { c.castShadow = c.receiveShadow = true; if (vent) c.customDepthMaterial = ombre(k, vent); c.userData.partage = partage; } out.add(c); });
      lots.forEach(l => l.computeBoundingSphere()); // la place d'un arbre sorti du lot reste comptée
      fronts.set(front, [...(fronts.get(front) || []), ...copies]);
    }
  });
  return { group: out, fronts };
}
