/** Le camp en relief (Hervé, 29/12/2026) : toiles tendues (jinmaku) aux losanges des Hishi et feux de camp, dessinés par le code, posés sur le sol du plateau.
 *  Décor seulement : aucune règle n'en dépend. */
import * as THREE from 'three';

/** Une toile va d'un point à l'autre (x0, z0, x1, z1), à cette hauteur. */
export interface Campement { toiles: [number, number, number, number, number][]; feux: [number, number][] }
const TOILE = '#d9ccab', ROUGE = '#8f4536', PAN = 1.7;
const texture = (l: number, h: number, peindre: (k: CanvasRenderingContext2D, l: number, h: number) => void) => {
  const cv = document.createElement('canvas'); cv.width = Math.round(l); cv.height = Math.round(h); peindre(cv.getContext('2d')!, cv.width, cv.height);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const losange = (k: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => { k.fillStyle = c; k.beginPath(); k.moveTo(x, y - r); k.lineTo(x + r, y); k.lineTo(x, y + r); k.lineTo(x - r, y); k.fill(); };

function toile([x0, z0, x1, z1, H]: Campement['toiles'][number], sol: (x: number, z: number) => number): THREE.Object3D[] {
  const L = Math.hypot(x1 - x0, z1 - z0), pans = Math.max(1, Math.round(L / PAN)), ici = (u: number) => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u] as const;
  const map = texture(L * 180, H * 180, (k, l, h) => {
    k.fillStyle = TOILE; k.fillRect(0, 0, l, h); k.strokeStyle = '#6d5b4055'; k.lineWidth = 2; // lés cousus
    for (let i = 1; i < 5; i++) { k.beginPath(); k.moveTo(0, h * i / 5); k.lineTo(l, h * i / 5); k.stroke(); }
    k.fillStyle = ROUGE; k.fillRect(0, 0, l, h * 0.07); k.fillRect(0, h * 0.9, l, h * 0.1);
    for (let i = 0; i < pans; i++) { const x = l * (i + 0.5) / pans, y = h * 0.48, r = h * 0.25; losange(k, x, y, r, ROUGE); losange(k, x, y, r * 0.42, TOILE); }
  });
  const g = new THREE.PlaneGeometry(1, 1, 60, 8), p = g.attributes.position as THREE.BufferAttribute, nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, [x, z] = ici(u), pli = Math.sin(u * L * 5.2) * 0.06 * (1.2 - v) + Math.sin(u * L * 2.1) * 0.07 * (1 - v), creux = -0.07 * Math.sin((u * L / PAN % 1) * Math.PI) * v;
    p.setXYZ(i, x + nx * pli, sol(x, z) + 0.05 + H * v + creux, z + nz * pli);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, color: 0x9a8b79, emissive: 0x54493c, emissiveMap: map, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true;
  const bois = new THREE.MeshLambertMaterial({ color: 0x7a6248 }), piquet = new THREE.CylinderGeometry(0.035, 0.04, H + 0.35, 8);
  return [m, ...Array.from({ length: pans + 1 }, (_, i) => { const [x, z] = ici(i / pans), b = new THREE.Mesh(piquet, bois); b.position.set(x, sol(x, z) + (H + 0.35) / 2, z); b.castShadow = true; return b; })];
}
function feu([x, z]: [number, number], sol: (x: number, z: number) => number, fixe: boolean): THREE.Object3D[] {
  const y = sol(x, z), bois = new THREE.MeshLambertMaterial({ color: 0x3b2a1d }), buche = new THREE.CylinderGeometry(0.035, 0.045, 0.6, 7);
  const buches = Array.from({ length: 6 }, (_, i) => { const b = new THREE.Mesh(buche, bois); b.position.set(x, y + 0.14, z); b.rotation.set(1.15, i * 1.05, 0, 'YXZ'); return b; });
  const flamme = texture(128, 192, k => ([['#b8481c', 1], ['#d9772a', 0.7], ['#f0b45a', 0.4]] as const).forEach(([c, s]) => { k.fillStyle = c; k.beginPath(); k.moveTo(64, 190 - 180 * s); k.bezierCurveTo(64 + 14 * s, 190 - 120 * s, 64 + 62 * s, 190 - 80 * s, 64 + 40 * s, 188); k.lineTo(64 - 40 * s, 188); k.bezierCurveTo(64 - 62 * s, 190 - 70 * s, 64 - 20 * s, 190 - 100 * s, 64, 190 - 180 * s); k.fill(); }));
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flamme, toneMapped: false, fog: false, depthTest: false })); f.renderOrder = 50; f.center.set(0.5, 0); f.scale.set(0.27, 0.42, 1); f.position.set(x, y + 0.12, z);
  const halo = texture(128, 128, k => { const d = k.createRadialGradient(64, 64, 4, 64, 64, 64); d.addColorStop(0, '#ffb35c40'); d.addColorStop(1, '#ffb35c00'); k.fillStyle = d; k.fillRect(0, 0, 128, 128); });
  const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); h.scale.set(3, 3, 1); h.position.set(x, y + 0.4, z);
  const lumiere = new THREE.PointLight(0xffb26a, 9, 8, 1.3); lumiere.position.set(x, y + 1.1, z + 0.5);
  // la flamme vacille, sans jamais clignoter
  if (!fixe) f.onBeforeRender = () => { const t = performance.now() / 1000, v = Math.sin(t * 7.3) * 0.5 + Math.sin(t * 11.9) * 0.3; f.scale.set(0.27 - v * 0.012, 0.42 + v * 0.035, 1); lumiere.intensity = 9 + v * 0.7; };
  return [...buches, f, h, lumiere];
}
export function dresserCamp(c: Campement, sol: (x: number, z: number) => number, fixe = false): THREE.Group {
  const g = new THREE.Group(); g.name = 'campement'; g.add(...c.toiles.flatMap(t => toile(t, sol)), ...c.feux.flatMap(f => feu(f, sol, fixe))); return g;
}
export function plierCamp(g: THREE.Group) {
  g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh && !(o as THREE.Sprite).isSprite) return; if (m.isMesh) m.geometry.dispose(); const x = m.material as THREE.MeshLambertMaterial; x.map?.dispose(); x.dispose(); }); g.removeFromParent();
}
