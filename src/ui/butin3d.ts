/** Essai (01/01/2027) : réserves de riz, oies qui s'envolent et cape du messager, dessinées par le code. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
type Sol = (x: number, z: number) => number;
const lam = (c: number, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e });
/** Un sac de paille (tawara) couché, avec ses liens. */
function sac(x: number, y: number, z: number, lacet: number) {
  const corps = new THREE.CapsuleGeometry(0.125, 0.2, 5, 14); corps.scale(1, 1, 1);
  const bouts = [-1, 1].map(s => { const c = new THREE.CylinderGeometry(0.1, 0.118, 0.045, 14); c.translate(0, s * 0.215, 0); return c; });
  const liens = [-0.1, 0, 0.1].map(h => { const t = new THREE.TorusGeometry(0.133, 0.012, 5, 18); t.rotateX(Math.PI / 2); t.translate(0, h, 0); return t; });
  const pose = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.rotateX(Math.PI / 2); n.rotateY(lacet); n.translate(x, y, z); return n; };
  return { paille: [corps, ...bouts].map(pose), corde: liens.map(pose) };
}
export function reserve(x: number, z: number, sol: Sol, brule: boolean): THREE.Group {
  const g = new THREE.Group(), y = sol(x, z), paille: THREE.BufferGeometry[] = [], corde: THREE.BufferGeometry[] = [];
  const P = brule ? [[-0.3, 0.07, 0.05, 0.3], [0.02, 0.06, 0.1, -0.4], [0.3, 0.07, 0, 1.1]] : [[-0.39, 0.13, 0, 0], [-0.13, 0.13, 0.02, 0.05], [0.13, 0.13, -0.01, -0.04], [0.39, 0.13, 0, 0.03], [-0.26, 0.345, 0, 0.03], [0, 0.345, 0.01, -0.03], [0.26, 0.345, 0, 0], [-0.13, 0.56, 0, 0.02], [0.13, 0.56, 0, -0.03]];
  P.forEach(([dx, dy, dz, a]) => { const s = sac(x + dx, y + dy, z + dz, a); paille.push(...s.paille); corde.push(...s.corde); });
  const m = new THREE.Mesh(mergeGeometries(paille)!, lam(brule ? 0x2a221c : 0xd9bd7c, brule ? 0 : 0x3a2c12)), c = new THREE.Mesh(mergeGeometries(corde)!, lam(brule ? 0x15110e : 0x7d5c2e));
  m.castShadow = c.castShadow = m.receiveShadow = true;
  const trait = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x241a12, side: THREE.BackSide })); trait.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.014;'); };
  g.add(m, c, trait);
  if (brule) { // cendre, braises et fumée
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const k = cv.getContext('2d')!;
    const d = k.createRadialGradient(128, 128, 20, 128, 128, 126); d.addColorStop(0, '#14100df0'); d.addColorStop(0.6, '#1d1712b0'); d.addColorStop(1, '#1d171200'); k.fillStyle = d; k.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 12 + (i * 37) % 62; k.fillStyle = i % 3 ? '#c9451f' : '#e9a04a'; k.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 4, 3); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); s.position.set(x, y + 0.05, z + 0.04); s.renderOrder = 3; g.add(s);
    const fc = document.createElement('canvas'); fc.width = 200; fc.height = 420; const f = fc.getContext('2d')!;
    for (let i = 0; i < 46; i++) { const u = i / 46, yy = 400 - u * 380, xx = 80 + Math.sin(u * 6) * 16 * u + u * 46 + ((i * 53) % 17 - 8) * (0.4 + u), r = 22 + u * 42, q = f.createRadialGradient(xx, yy, 0, xx, yy, r); const o = Math.round(105 * (1 - u) + 14).toString(16).padStart(2, '0'); q.addColorStop(0, '#2b2622' + o); q.addColorStop(1, '#2b262200'); f.fillStyle = q; f.fillRect(0, 0, 200, 420); }
    const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, transparent: true, depthWrite: false })); sp.center.set(0.42, 0); sp.scale.set(1.25, 2.1, 1); sp.position.set(x, y + 0.1, z); sp.renderOrder = 40; g.add(sp);
  }
  return g;
}
/** Oies sauvages qui quittent un bois en désordre : quelqu'un s'y cache. */
export function oies(x: number, z: number, y: number): THREE.Group {
  const g = new THREE.Group(), P = [[0, 0], [0.5, -0.28], [0.95, 0.12], [-0.42, 0.34], [0.35, 0.5], [1.35, -0.3], [-0.75, -0.12], [1.55, 0.42]];
  P.forEach(([dx, dz], i) => {
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 150; const k = cv.getContext('2d')!; k.translate(100, 80); k.lineJoin = 'round';
    const haut = [0.9, -0.25, 0.5][i % 3], aile = (s: number) => { k.moveTo(s * 6, -6); k.quadraticCurveTo(s * 34, -46 * haut - 8, s * 82, -34 * haut); k.quadraticCurveTo(s * 50, -18 * haut + 4, s * 10, 12); };
    const corps = () => { k.beginPath(); aile(1); aile(-1); k.moveTo(8, 34); k.quadraticCurveTo(13, 0, 5, -22); k.quadraticCurveTo(3, -42, 0, -50); k.quadraticCurveTo(-3, -42, -5, -22); k.quadraticCurveTo(-13, 0, -8, 34); k.closePath(); };
    corps(); k.strokeStyle = '#efe4c8'; k.lineWidth = 9; k.stroke(); k.fillStyle = '#2a241f'; k.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthTest: false, transparent: true, rotation: 0.75 + ((i * 37) % 10 - 5) * 0.09 })); s.renderOrder = 45; s.scale.set(0.66, 0.5, 1); s.position.set(x + dx * 0.9 - 0.3, y + 1.5 + (i % 3) * 0.28 + dx * 0.25, z + dz); g.add(s);
  });
  return g;
}
/** La cape gonflée (horo) que portent dans le dos les messagers d'une armée, avec son signe. */
export function horo(x: number, y: number, z: number, signe: string): THREE.Group {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const k = cv.getContext('2d')!;
  k.fillStyle = '#e2d3ac'; k.fillRect(0, 0, 1024, 512); k.fillStyle = '#8f4536'; k.fillRect(0, 300, 1024, 75);
  k.strokeStyle = '#4a3826d0'; k.lineWidth = 9; for (let i = 0; i < 12; i++) { k.beginPath(); k.moveTo(i * 85.3, 0); k.lineTo(i * 85.3, 512); k.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; void signe;
  const geo = new THREE.SphereGeometry(0.25, 28, 20); geo.scale(0.9, 1.25, 1); { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const h = a.getY(i) / 0.31; a.setX(i, a.getX(i) * (1 - 0.1 * h)); a.setZ(i, a.getZ(i) * (1 - 0.1 * h)); } geo.computeVertexNormals(); }
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, emissive: 0x3a2f22 })); m.castShadow = true;
  const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x241a12, side: THREE.BackSide })); o.scale.setScalar(1.06); g.add(m, o); g.position.set(x, y, z); g.rotation.z = -0.3; return g;
}
/** Disque « ? » posé sur une case où quelqu'un peut se cacher. */
export function doute(x: number, y: number, z: number): THREE.Sprite {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const k = cv.getContext('2d')!; k.fillStyle = '#1d2023e8'; k.beginPath(); k.arc(64, 64, 56, 0, 7); k.fill(); k.strokeStyle = '#efe4c8'; k.lineWidth = 5; k.stroke(); k.fillStyle = '#efe4c8'; k.font = '700 84px Faustina, serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('?', 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthTest: false })); s.scale.set(0.6, 0.6, 1); s.position.set(x, y + 0.7, z); s.renderOrder = 46; return s;
}
