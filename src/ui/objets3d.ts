/* Kenbu – objets modélisés (Meshy, déposés par Hervé le 18/12/2026) pour le décor PC « estampe à l'encre » :
   pin sur rocher, rochers moussus, touffe de bambous, lanterne de pierre, torii. Fichiers allégés (de 15-166 Mo à 0,15-0,8 Mo :
   simplification, texture 1024 en webp, compression meshopt) dans src/assets/objets/.
   Peinture « estampe » choisie par Hervé le 18/12/2026 (?objets=couleur pour comparer, ?objets=non pour les objets du code) :
   - couleur : la texture peinte par Meshy, ombrée en aplats comme le reste ;
   - estampe : la texture ramenée à la palette de l'estampe (une couleur par facette, tons INK), sans texture.
   Les deux gardent l'ombrage à 3 tons et le contour à l'encre. Chargés à part, après le paysage. Affichage PC seulement. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { INK, toonRamp } from './estampe3d';

export type ObjetKey = 'pin' | 'rochers' | 'bambou' | 'lanterne' | 'torii';
export type Peinture = 'couleur' | 'estampe';
export const OBJETS: ObjetKey[] = ['pin', 'rochers', 'bambou', 'lanterne', 'torii'];

/** Peinture choisie dans l'adresse (?objets=couleur|estampe|non) ; « non » garde les objets dessinés par le code. */
export function peinture(): Peinture | null {
  if (typeof location === 'undefined') return 'estampe';
  const q = new URLSearchParams(location.search).get('objets');
  return q === 'non' ? null : q === 'couleur' ? 'couleur' : 'estampe';
}

/** Essai des lanternes et des torii (?proposer=1), montré à Hervé avant décision. */
export const proposer = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('proposer') === '1';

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
export interface Objet { geo: THREE.BufferGeometry; mat: THREE.Material; outline: THREE.BufferGeometry; size: THREE.Vector3 }
type Lib = Record<ObjetKey, Objet>;
const URLS = import.meta.glob('../assets/objets/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const cache = new Map<Peinture, Promise<Lib>>();

function sample(img: ImageData, u: number, v: number, out: THREE.Color) {
  const x = Math.min(img.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * img.width))), y = Math.min(img.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * img.height)));
  const k = (y * img.width + x) * 4; return out.setRGB(img.data[k] / 255, img.data[k + 1] / 255, img.data[k + 2] / 255, THREE.SRGBColorSpace);
}
function pixels(tex: THREE.Texture | null) {
  const im = tex?.image as (CanvasImageSource & { width: number; height: number }) | undefined; if (!im) return null;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return null;
  x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height);
}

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
const LINE: Record<ObjetKey, number> = { pin: 0.007, bambou: 0.003, rochers: 0.014, lanterne: 0.012, torii: 0.01 };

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
  if (k === 'pin') return y < 0.32;
  if (k === 'rochers' || k === 'lanterne') return !(ny > 0.8 && ((i * 2654435761) >>> 0) % 100 < 35);
  return false;
}

/** Socle plat livré par Meshy sous l'objet (terre claire) : retiré, le sol du paysage le remplace. */
const TRIM: Partial<Record<ObjetKey, number>> = { bambou: 0.03, rochers: 0.025 };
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

function prepare(src: THREE.Mesh, paint: Peinture, key: ObjetKey): Objet {
  let g = toFloat(src.geometry); g.applyMatrix4(src.matrixWorld);
  g.computeBoundingBox(); const b = g.boundingBox!, size = new THREE.Vector3(); b.getSize(size);
  const k = 1 / size.y; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); size.multiplyScalar(k);
  if (TRIM[key]) g = trim(g, TRIM[key]);
  const map = (src.material as THREE.MeshStandardMaterial).map;
  let mat: THREE.Material;
  if (paint === 'couleur') {
    if (map) map.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.MeshToonMaterial({ map, gradientMap: toonRamp(), side: THREE.DoubleSide });
  } else { // une couleur par facette, prise dans la texture puis ramenée à la palette de l'estampe
    const img = pixels(map); g = g.index ? g.toNonIndexed() : g;
    const uv = g.attributes.uv, n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(), s = new THREE.Color();
    const pos = g.attributes.position, e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      if (img && uv) { c.setRGB(0, 0, 0); for (let j = 0; j < 3; j++) c.add(sample(img, uv.getX(i + j), uv.getY(i + j), s)); c.multiplyScalar(1 / 3); }
      else c.set(INK.rockA);
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); d.fromBufferAttribute(pos, i + 2);
      const ny = e1.subVectors(b, a).cross(e2.subVectors(d, a)).normalize().y, y = (a.y + b.y + d.y) / 3;
      let p = nearestInk(c);
      // rochers (et rocher du pin) : pierre peinte comme les rochers du code (clair dessus, sombre sur les flancs), un peu de mousse
      // sur le dessus seulement (remarque d'Hervé le 18/12/2026 : trop moussus)
      if (key === 'rochers' || (key === 'pin' && y < 0.32 && (isMoss(p) || STONE.some(t => t.equals(p))))) p = moussu(key === 'pin' ? 'rochers' : key, y, ny, i) ? stoneTone(ny, y, i) : MOSS[0];
      else if (isMoss(p) && moussu(key, y, ny, i)) p = stoneOf(c);
      for (let j = 0; j < 3; j++) { col[(i + j) * 3] = p.r; col[(i + j) * 3 + 1] = p.g; col[(i + j) * 3 + 2] = p.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
    mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  }
  const base = g.clone(); ['color', 'uv', 'normal'].forEach(a => base.hasAttribute(a) && base.deleteAttribute(a));
  const outline = mergeVertices(base, 1e-3); base.dispose(); outline.computeVertexNormals();
  const op = outline.attributes.position, on = outline.attributes.normal, w = LINE[key]; // contour : coque gonflée le long des normales
  for (let i = 0; i < op.count; i++) op.setXYZ(i, op.getX(i) + on.getX(i) * w, op.getY(i) + on.getY(i) * w, op.getZ(i) + on.getZ(i) * w);
  return { geo: g, mat, outline, size };
}

/** Charge les cinq objets une seule fois par peinture. */
export function loadObjets(paint: Peinture): Promise<Lib> {
  let p = cache.get(paint);
  if (!p) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    p = Promise.all(OBJETS.map(async k => {
      const url = Object.entries(URLS).find(([f]) => f.endsWith('/' + k + '.glb'))![1];
      const gl = await loader.loadAsync(url); gl.scene.updateMatrixWorld(true);
      let mesh: THREE.Mesh | null = null; gl.scene.traverse(o => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
      return [k, prepare(mesh!, paint, k)] as const;
    })).then(e => Object.fromEntries(e) as Lib);
    cache.set(paint, p);
  }
  return p;
}

/** Où poser un objet : position du pied, hauteur voulue, rotation autour de la verticale ; front = devant un pion (peut s'effacer). */
export interface Pose { k: ObjetKey; x: number; y: number; z: number; h: number; rot: number; front?: string; /** étirement en largeur et en profondeur (variété) */ sx?: number; sz?: number }

/** Pose les objets (un appel de dessin par sorte d'objet, plus leur contour). Les objets « devant » une case vont dans fronts. */
export function poser(lib: Lib, poses: Pose[]) {
  const out = new THREE.Group(); out.name = 'objets';
  const fronts = new Map<string, THREE.Object3D[]>();
  const by = new Map<string, Pose[]>();
  poses.forEach(p => { const key = p.k + '|' + (p.front || ''); (by.get(key) || by.set(key, []).get(key)!).push(p); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  by.forEach((list, key) => {
    const [k, front] = key.split('|') as [ObjetKey, string], o = lib[k];
    const mat = front ? (o.mat.clone() as THREE.MeshToonMaterial) : o.mat; if (front) mat.transparent = true;
    const mesh = new THREE.InstancedMesh(o.geo, mat, list.length);
    const line = new THREE.InstancedMesh(o.outline, new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide, transparent: !!front }), list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.rot); m.compose(v.set(p.x, p.y, p.z), q, s.set(p.h * (p.sx || 1), p.h, p.h * (p.sz || 1))); mesh.setMatrixAt(i, m); line.setMatrixAt(i, m);
    });
    mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'objet-' + k; line.name = 'ink'; line.raycast = () => {}; mesh.raycast = () => {};
    out.add(line, mesh);
    if (front) fronts.set(front, [...(fronts.get(front) || []), mesh, line]);
  });
  return { group: out, fronts };
}
