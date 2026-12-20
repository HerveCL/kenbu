/* Kenbu – préparation des objets Meshy (à lancer avec `node tools/objets/bake.mjs`, voir LISEZMOI.md).
   Lit les GLB allégés de tools/objets/src (meshopt, texture webp), met chaque objet à 1 de haut, base à y = 0, retire le socle,
   peint chaque facette (paintFace : palette de l'estampe, pierre des rochers) et renvoie le format léger lu par le jeu (Baked). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BakedFig } from '../../src/ui/figurines3d';
import { OBJETS, COUCHE, toFloat, trim, TRIM, paintFace, type ObjetKey, type Baked } from '../../src/ui/objets3d';

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
function pixels(tex: THREE.Texture | null) {
  const im = tex?.image as (CanvasImageSource & { width: number; height: number }) | undefined; if (!im) return null;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height);
}
function sample(img: ImageData, u: number, v: number, out: THREE.Color) {
  const x = Math.min(img.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * img.width))), y = Math.min(img.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * img.height)));
  const k = (y * img.width + x) * 4; return out.setRGB(img.data[k] / 255, img.data[k + 1] / 255, img.data[k + 2] / 255, THREE.SRGBColorSpace);
}

/** Facettes au plus par objet : les pins du 19/12 (aiguilles en milliers de petits morceaux) résistent à la simplification ;
 *  au-delà, on retire les plus petites facettes (bouts d'aiguilles, invisibles à l'écran) pour rester sous 600 Ko. */
const MAX_FACES = 36000;
/** Le susuki (20/12/2026, des milliers de brins fins) reste au-dessus de 600 Ko à 36 000 facettes. */
const MAX_BY: Partial<Record<ObjetKey, number>> = { susuki: 32000 };
function cap(g: THREE.BufferGeometry, max: number) {
  const P = g.attributes.position, n = P.count / 3; if (n <= max) return g;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), area = new Float32Array(n);
  for (let t = 0; t < n; t++) { a.fromBufferAttribute(P, t * 3); b.fromBufferAttribute(P, t * 3 + 1); c.fromBufferAttribute(P, t * 3 + 2); area[t] = b.sub(a).cross(c.sub(a)).length(); }
  const cut = Float32Array.from(area).sort()[n - max], keep: number[] = []; for (let t = 0; t < n && keep.length < max; t++) if (area[t] >= cut) keep.push(t);
  const out = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(g.attributes)) { const k = at.itemSize, f = new Float32Array(keep.length * 3 * k);
    keep.forEach((t, j) => { for (let v = 0; v < 3; v++) for (let i = 0; i < k; i++) f[(j * 3 + v) * k + i] = at.getComponent(t * 3 + v, i); }); out.setAttribute(name, new THREE.BufferAttribute(f, k)); }
  return out;
}
async function bake(key: ObjetKey): Promise<Baked> {
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./src/${key}.glb`); gl.scene.updateMatrixWorld(true);
  let src: THREE.Mesh | null = null; gl.scene.traverse(o => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
  const mesh = src as unknown as THREE.Mesh;
  let g = toFloat(mesh.geometry); g.applyMatrix4(mesh.matrixWorld);
  if (COUCHE.includes(key)) g.rotateX(Math.PI / 2); // branches debout chez Meshy : couchées à plat, la longueur le long de z
  g.computeBoundingBox(); let b = g.boundingBox!; const s0 = new THREE.Vector3(); b.getSize(s0);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(1 / s0.y, 1 / s0.y, 1 / s0.y);
  if (TRIM[key]) g = trim(g, TRIM[key]!);
  g = g.index ? g.toNonIndexed() : g;
  g = cap(g, MAX_BY[key] ?? MAX_FACES);
  const img = pixels((mesh.material as THREE.MeshStandardMaterial).map), uv = g.attributes.uv, P = g.attributes.position, n = P.count;
  const col = new Uint8Array(n), c = new THREE.Color(), sc = new THREE.Color(), a = new THREE.Vector3(), bb = new THREE.Vector3(), d = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    c.setRGB(0, 0, 0); if (img && uv) for (let j = 0; j < 3; j++) c.add(sample(img, uv.getX(i + j), uv.getY(i + j), sc)); c.multiplyScalar(1 / 3);
    a.fromBufferAttribute(P, i); bb.fromBufferAttribute(P, i + 1); d.fromBufferAttribute(P, i + 2);
    const ny = e1.subVectors(bb, a).cross(e2.subVectors(d, a)).normalize().y, p = paintFace(key, c, (a.y + bb.y + d.y) / 3, ny, i);
    col[i] = Math.round(p.r * 255); col[i + 1] = Math.round(p.g * 255); col[i + 2] = Math.round(p.b * 255);
  }
  // sommets partagés (position seule), boîte recentrée après le retrait du socle
  const onlyPos = new THREE.BufferGeometry(); onlyPos.setAttribute('position', P);
  const m = mergeVertices(onlyPos, 1e-5); m.computeBoundingBox(); b = m.boundingBox!;
  const size: [number, number, number] = [Math.max(Math.abs(b.min.x), b.max.x) * 2, b.max.y, Math.max(Math.abs(b.min.z), b.max.z) * 2];
  const mp = m.attributes.position, q = new Int16Array(mp.count * 3);
  for (let i = 0; i < mp.count; i++) { q[i * 3] = Math.round(mp.getX(i) / (size[0] / 2) * 32767); q[i * 3 + 1] = Math.round((mp.getY(i) / size[1] * 2 - 1) * 32767); q[i * 3 + 2] = Math.round(mp.getZ(i) / (size[2] / 2) * 32767); }
  const big = mp.count > 65535, ia = big ? new Uint32Array(m.index!.array) : new Uint16Array(m.index!.array);
  const fc = new Uint8Array(n); for (let t = 0; t < n; t += 3) { fc[t] = col[t]; fc[t + 1] = col[t + 1]; fc[t + 2] = col[t + 2]; } // une couleur par facette (au 1er sommet)
  return { v: 1, size, pos: b64(new Uint8Array(q.buffer)), idx: b64(new Uint8Array(ia.buffer)), big, col: b64(fc) };
}
/** Figurine (tools/objets/src/<rang>-<clan>.glb) : mise à 1 de haut, face à +z, couleurs de la texture réduites à 12 aplats
 *  (moyennes des facettes regroupées, k-moyennes), position des deux mains (bas des bras, de chaque côté). */
async function bakeFig(name: string): Promise<BakedFig> {
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./src/${name}.glb`); gl.scene.updateMatrixWorld(true);
  let src: THREE.Mesh | null = null; gl.scene.traverse(o => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
  const mesh = src as unknown as THREE.Mesh;
  let g = toFloat(mesh.geometry); g.applyMatrix4(mesh.matrixWorld);
  // arme (arme-<nom>) : couchée le long de x chez Meshy, mise debout le long de y, pommeau (ou bas de l'arc) en bas
  const arme = name.startsWith('arme-');
  if (arme) g.rotateZ(ARME_FLIP.includes(name) ? -Math.PI / 2 : Math.PI / 2);
  g.computeBoundingBox(); const b0 = g.boundingBox!, s0 = new THREE.Vector3(); b0.getSize(s0);
  g.translate(-(b0.min.x + b0.max.x) / 2, -b0.min.y, -(b0.min.z + b0.max.z) / 2); g.scale(1 / s0.y, 1 / s0.y, 1 / s0.y);
  const gi = g; // figurine : géométrie indexée d'origine (sommets partagés, coordonnées de texture), gardée telle quelle
  g = g.index ? g.toNonIndexed() : g;
  const img = pixels((mesh.material as THREE.MeshStandardMaterial).map), uv = g.attributes.uv, P = g.attributes.position, n = P.count;
  const faces: THREE.Color[] = [], sc = new THREE.Color();
  for (let i = 0; i < n; i += 3) { const c = new THREE.Color(0, 0, 0); if (img && uv) for (let j = 0; j < 3; j++) c.add(sample(img, uv.getX(i + j), uv.getY(i + j), sc)); faces.push(c.multiplyScalar(1 / 3)); }
  // k-moyennes (12 couleurs), départ réparti sur les clartés
  const K = arme ? 8 : 12, sorted = faces.slice().sort((a, b) => a.getHSL({ h: 0, s: 0, l: 0 }).l - b.getHSL({ h: 0, s: 0, l: 0 }).l);
  let cent = Array.from({ length: K }, (_, k) => sorted[Math.floor((k + 0.5) / K * sorted.length)].clone());
  const lab = new Int32Array(faces.length);
  for (let it = 0; it < 12; it++) {
    faces.forEach((c, f) => { let bd = 1e9; cent.forEach((p, k) => { const d = (c.r - p.r) ** 2 * 3 + (c.g - p.g) ** 2 * 4 + (c.b - p.b) ** 2 * 2; if (d < bd) { bd = d; lab[f] = k; } }); });
    const sum = cent.map(() => [0, 0, 0, 0]); faces.forEach((c, f) => { const s = sum[lab[f]]; s[0] += c.r; s[1] += c.g; s[2] += c.b; s[3]++; });
    cent = cent.map((p, k) => sum[k][3] ? new THREE.Color(sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]) : p);
  }
  const col = new Uint8Array(n);
  faces.forEach((_, f) => { const c = cent[lab[f]], i = f * 3; col[i] = Math.round(c.r * 255); col[i + 1] = Math.round(c.g * 255); col[i + 2] = Math.round(c.b * 255); });
  // mains : de chaque côté, le point le plus bas des bras (sommets écartés du corps au-dessus des genoux), moyenné sur 3 cm
  // cavalier : mains sur les rênes, au-dessus du garrot (les plus écartées entre la selle et les épaules, à l'avant du buste)
  const mounted = name.startsWith('cavalier');
  const hand = (side: number): [number, number, number] => {
    const pts: THREE.Vector3[] = []; const v = new THREE.Vector3();
    if (mounted) {
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); if (side * v.x > 0.04 && v.y > 0.55 && v.y < 0.68 && v.z > 0.02 && v.z < 0.3) pts.push(v.clone()); }
      const far = Math.max(...pts.map(p => side * p.x)), near = pts.filter(p => side * p.x > far - 0.03), c = new THREE.Vector3();
      near.forEach(p => c.add(p)); c.multiplyScalar(1 / near.length); return [c.x, c.y, c.z];
    }
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); if (side * v.x > 0.17 && v.y > 0.33 && v.y < 0.7) pts.push(v.clone()); }
    const lo = Math.min(...pts.map(p => p.y)), near = pts.filter(p => p.y < lo + 0.03), c = new THREE.Vector3();
    near.forEach(p => c.add(p)); c.multiplyScalar(1 / near.length); return [c.x, c.y + 0.02, c.z];
  };
  const onlyPos = new THREE.BufferGeometry(); onlyPos.setAttribute('position', P);
  const m = mergeVertices(onlyPos, 1e-5); m.computeBoundingBox(); const b = m.boundingBox!;
  const size: [number, number, number] = [Math.max(Math.abs(b.min.x), b.max.x) * 2, b.max.y, Math.max(Math.abs(b.min.z), b.max.z) * 2];
  const mp = m.attributes.position, q = new Int16Array(mp.count * 3);
  for (let i = 0; i < mp.count; i++) { q[i * 3] = Math.round(mp.getX(i) / (size[0] / 2) * 32767); q[i * 3 + 1] = Math.round((mp.getY(i) / size[1] * 2 - 1) * 32767); q[i * 3 + 2] = Math.round(mp.getZ(i) / (size[2] / 2) * 32767); }
  const big = mp.count > 65535, ia = big ? new Uint32Array(m.index!.array) : new Uint16Array(m.index!.array);
  // la main droite de la figurine est du côté -x (elle regarde vers +z)
  if (!arme) return { ...textured(gi, img!), hands: { r: hand(-1), l: hand(1) } };
  return { v: 1, size, pos: b64(new Uint8Array(q.buffer)), idx: b64(new Uint8Array(ia.buffer)), big, col: b64(col), ...(arme ? {} : { hands: { r: hand(-1), l: hand(1) } }) };
}
/** Figurine texturée (Hervé le 18/12/2026 : les aplats étaient trop flous, les couleurs des armures presque invisibles) :
 *  sommets entiers, coordonnées de texture sur 16 bits, et la vraie texture Meshy (1024 px), ravivée : couleurs plus saturées, sombres éclaircis. */
function textured(g: THREE.BufferGeometry, img: ImageData): BakedFig {
  g.computeBoundingBox(); const b = g.boundingBox!;
  const size: [number, number, number] = [Math.max(Math.abs(b.min.x), b.max.x) * 2, b.max.y, Math.max(Math.abs(b.min.z), b.max.z) * 2];
  const P = g.attributes.position, U = g.attributes.uv, q = new Int16Array(P.count * 3), uq = new Uint16Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    q[i * 3] = Math.round(P.getX(i) / (size[0] / 2) * 32767); q[i * 3 + 1] = Math.round((P.getY(i) / size[1] * 2 - 1) * 32767); q[i * 3 + 2] = Math.round(P.getZ(i) / (size[2] / 2) * 32767);
    uq[i * 2] = Math.round(Math.min(1, Math.max(0, U.getX(i))) * 65535); uq[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, U.getY(i))) * 65535);
  }
  const big = P.count > 65535, ia = big ? new Uint32Array(g.index!.array) : new Uint16Array(g.index!.array);
  // texture ravivée : saturation ×SAT autour de la clarté, sombres relevés (gamma)
  const d = img.data;
  for (let k = 0; k < d.length; k += 4) {
    const r = d[k] / 255, gg = d[k + 1] / 255, bl = d[k + 2] / 255, y = 0.3 * r + 0.59 * gg + 0.11 * bl;
    const f = (c: number) => Math.round(Math.pow(Math.min(1, Math.max(0, y + (c - y) * TEX_SAT)), TEX_GAMMA) * 255);
    d[k] = f(r); d[k + 1] = f(gg); d[k + 2] = f(bl);
  }
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d')!.putImageData(img, 0, 0);
  return { v: 1, size, pos: b64(new Uint8Array(q.buffer)), idx: b64(new Uint8Array(ia.buffer)), big, col: '', uv: b64(new Uint8Array(uq.buffer)), tex: c.toDataURL('image/webp', 0.9) };
}
const TEX_SAT = 1.35, TEX_GAMMA = 0.85;
/** Armes dont le pommeau est du côté +x chez Meshy (retournées pour l'avoir en bas). */
const ARME_FLIP: string[] = ['arme-wakizashi', 'arme-katana', 'arme-nodachi', 'arme-kanabo'];
const FIGS = (new URLSearchParams(location.search).get('figs') || '').split(',').filter(Boolean);
(window as unknown as { baked: Promise<Record<string, Baked>> }).baked = FIGS.length
  ? Promise.all(FIGS.map(async k => [k.startsWith('arme-') ? '../armes3d/' + k.slice(5) : '../figurines/' + k, await bakeFig(k)] as const)).then(Object.fromEntries)
  : Promise.all(OBJETS.map(async k => [k, await bake(k)] as const)).then(Object.fromEntries);
