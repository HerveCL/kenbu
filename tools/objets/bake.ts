/* Kenbu – préparation des objets Meshy (à lancer avec `node tools/objets/bake.mjs`, voir LISEZMOI.md).
   Lit les GLB allégés de tools/objets/src (meshopt, texture webp), met chaque objet à 1 de haut, base à y = 0, retire le socle,
   peint chaque facette (paintFace : palette de l'estampe, pierre des rochers) et renvoie le format léger lu par le jeu (Baked). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { OBJETS, toFloat, trim, TRIM, paintFace, type ObjetKey, type Baked } from '../../src/ui/objets3d';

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

async function bake(key: ObjetKey): Promise<Baked> {
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./src/${key}.glb`); gl.scene.updateMatrixWorld(true);
  let src: THREE.Mesh | null = null; gl.scene.traverse(o => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
  const mesh = src as unknown as THREE.Mesh;
  let g = toFloat(mesh.geometry); g.applyMatrix4(mesh.matrixWorld);
  g.computeBoundingBox(); let b = g.boundingBox!; const s0 = new THREE.Vector3(); b.getSize(s0);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(1 / s0.y, 1 / s0.y, 1 / s0.y);
  if (TRIM[key]) g = trim(g, TRIM[key]!);
  g = g.index ? g.toNonIndexed() : g;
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
(window as unknown as { baked: Promise<Record<string, Baked>> }).baked = Promise.all(OBJETS.map(async k => [k, await bake(k)] as const)).then(Object.fromEntries);
