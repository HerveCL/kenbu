/** Kenbu – dessins des batailles à surprise (choix d'Hervé, 02/01/2027), faits par le code : réserves de riz du village, envol d'oies au-dessus d'un bois où l'on se cache. */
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
/** Une oie vue de dessus, ailes levées, à plat ou baissées : trois images communes à toutes. */
const ailes: THREE.CanvasTexture[] = [];
const oie = (pose: number) => ailes[pose] ||= (() => {
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 150; const k = cv.getContext('2d')!; k.translate(100, 80); k.lineJoin = 'round';
  const haut = [0.9, 0.35, -0.25][pose], aile = (s: number) => { k.moveTo(s * 6, -6); k.quadraticCurveTo(s * 34, -46 * haut - 8, s * 82, -34 * haut); k.quadraticCurveTo(s * 50, -18 * haut + 4, s * 10, 12); };
  const corps = () => { k.beginPath(); aile(1); aile(-1); k.moveTo(8, 34); k.quadraticCurveTo(13, 0, 5, -22); k.quadraticCurveTo(3, -42, 0, -50); k.quadraticCurveTo(-3, -42, -5, -22); k.quadraticCurveTo(-13, 0, -8, 34); k.closePath(); };
  corps(); k.strokeStyle = '#efe4c8'; k.lineWidth = 9; k.stroke(); k.fillStyle = '#2a241f'; k.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
/** Durée de l'envol, du premier battement à la dernière oie partie. */
export const ENVOL_MS = 5200;
const doux = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
/** Des oies sauvages quittent un bois en désordre : quelqu'un s'y cache (vieux signe d'embuscade, 1087). Une seule fois par bataille (Hervé, 02/01/2027).
 *  `cap` : sens du vol, au sol. `avancer` rend faux quand tout le monde est parti. */
export function oies(x: number, z: number, y: number, cap: { x: number; z: number }): { objet: THREE.Group; avancer(ms: number): boolean; libere(): void } {
  const objet = new THREE.Group(); objet.name = 'oies';
  const P = [[0, 0], [0.5, -0.28], [0.95, 0.12], [-0.42, 0.34], [0.35, 0.5], [1.35, -0.3], [-0.75, -0.12], [1.55, 0.42]];
  const vol = P.map(([dx, dz], i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: oie(i % 3), fog: false, depthTest: false, depthWrite: false, transparent: true, opacity: 0, rotation: (cap.x > 0 ? -0.95 : 0.95) + ((i * 37) % 10 - 5) * 0.06 }));
    s.renderOrder = 45; s.raycast = () => {}; objet.add(s); return { s, dx, dz, part: ((i * 5) % 8) * 150, vite: 0.9 + ((i * 3) % 5) * 0.06, bat: 95 + (i * 13) % 30 };
  });
  return { objet,
    avancer(ms) {
      vol.forEach(({ s, dx, dz, part, vite, bat }, i) => {
        const t = Math.max(0, ms - part), k = t / (ENVOL_MS - 1050), loin = 12 * vite * (k * k * 0.6 + k * 0.4), monte = doux(t / 900);
        s.visible = t > 0 && ms < ENVOL_MS; s.material.map = oie([0, 1, 2, 1][Math.floor(t / bat + i) % 4]);
        s.material.opacity = doux(t / 260) * (1 - doux((ms - ENVOL_MS + 900) / 900));
        s.position.set(x + dx * 0.55 + cap.x * loin + Math.sin(t / 420 + i) * 0.1, y + 0.3 + monte * (1.1 + (i % 3) * 0.28) + k * 1.6, z + dz + cap.z * loin); s.scale.set(0.66, 0.5, 1).multiplyScalar(0.55 + 0.45 * monte);
      });
      return ms < ENVOL_MS;
    },
    libere() { vol.forEach(v => v.s.material.dispose()); },
  };
}
