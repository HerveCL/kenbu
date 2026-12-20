/* Kenbu – fond peint derrière le plateau et l'arène (demande d'Hervé le 20/12/2026 : une sensation de profondeur grâce à des décors peints).
   Plusieurs plans peints à la main par le code (lavis d'encre sur papier washi), posés de plus en plus loin derrière le champ de bataille et
   tournés vers la caméra, comme les toiles peintes d'un théâtre : plus ils sont loin, plus ils sont pâles et bleutés (perspective aérienne),
   et ils glissent les uns devant les autres quand on zoome ou qu'on déplace la vue. Le pied de chaque plan se perd dans la brume.
   Propositions : A montagnes à l'encre, B paravent aux nuages d'or et soleil, C château sur sa colline et fumées de bataille.
   Le relief peint suit le terrain : montagnes (colline), bambouseraie (bambous), marais (plaine d'eau, roseaux), plaine (collines et pins).
   Affichage PC seulement. Sans navigateur (tests) : aucun plan. */
import * as THREE from 'three';
import type { TerrainKey } from '../engine/board';
import type { FondStyle } from './decor3d';

function h2(i: number, j: number, k = 0) { let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function n1(x: number, k: number) { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return h2(i, 0, k) * (1 - s) + h2(i + 1, 0, k) * s; }
const fbm = (x: number, k: number, oct = 5) => { let a = 0, w = 0.5, f = 1, t = 0; for (let o = 0; o < oct; o++) { a += n1(x * f, k + o * 13) * w; t += w; w *= 0.5; f *= 2.03; } return a / t; };
/** Crêtes : bruit « plié » qui fait des sommets pointus. */
const ridged = (x: number, k: number) => { let a = 0, w = 0.55, f = 1, t = 0; for (let o = 0; o < 5; o++) { a += (1 - Math.abs(n1(x * f, k + o * 7) * 2 - 1)) * w; t += w; w *= 0.5; f *= 2.1; } return a / t; };
function rng(seed: number) { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

export type FondKind = 'plateau' | TerrainKey;
interface Layer { col: [number, number, number]; base: number; amp: number; shape: 'ciel' | 'pics' | 'collines' | 'plat' | 'bambous'; pins: number; line: number }
const mix = (a: [number, number, number], b: [number, number, number], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as [number, number, number];
const FAR: [number, number, number] = [170, 175, 178], NEAR: [number, number, number] = [52, 60, 50], PAPER: [number, number, number] = [207, 198, 176];

/** Plans du fond, du plus loin (0, le ciel) au plus proche. base, amp : hauteur de la crête, en part de la hauteur de l'écran comptée du bas. */
function screenLayers(kind: FondKind): Layer[] {
  const out: Layer[] = [{ col: PAPER, base: 1, amp: 0, shape: 'ciel', pins: 0, line: 0 }], n = 4;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), col = mix(FAR, NEAR, t), b = 0.7 - t * 0.16; // les plans proches descendent plus bas sur l'écran
    if (kind === 'colline') out.push({ col, base: b - 0.04, amp: 0.26 - t * 0.06, shape: 'pics', pins: i >= 2 ? 10 : 0, line: i >= 1 ? 1 : 0 });
    else if (kind === 'riziere') out.push({ col: mix(col, [112, 128, 126], 0.3), base: b - 0.04, amp: i < 2 ? 0.14 - t * 0.05 : 0.03, shape: i < 2 ? 'collines' : 'plat', pins: i === 1 ? 5 : 0, line: i >= 2 ? 1 : 0 });
    else if (kind === 'bambou') out.push({ col: mix(col, [88, 104, 76], 0.25 + t * 0.2), base: i === 0 ? b : b - 0.06, amp: i === 0 ? 0.2 : 0.18, shape: i === 0 ? 'pics' : 'bambous', pins: 0, line: 0 });
    else out.push({ col, base: b, amp: i === 0 ? 0.24 : 0.15 - t * 0.04, shape: i === 0 ? 'pics' : 'collines', pins: i >= 1 ? 4 + i * 3 : 0, line: i >= 2 ? 1 : 0 });
  }
  return out;
}

const rgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/** Pin peint : tronc coudé, plateaux d'aiguilles en nuages (silhouette). */
function pinePaint(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: [number, number, number], r: () => number) {
  c.strokeStyle = rgba(col, 0.95); c.lineCap = 'round'; c.lineWidth = Math.max(1, s * 0.08);
  let px = x, py = y; const pts: [number, number][] = [[px, py]];
  for (let i = 0; i < 4; i++) { px += (r() - 0.5) * s * 0.35; py -= s * 0.28; pts.push([px, py]); }
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.stroke();
  c.fillStyle = rgba(col, 0.92);
  [[0.95, 0.55], [0.7, 0.42], [0.5, 0.36], [0.82, 0.3]].forEach(([t, w], i) => {
    const p = pts[Math.min(4, Math.round(t * 4))], dx = i ? (r() - 0.5) * s * 0.5 : 0;
    c.beginPath(); c.ellipse(p[0] + dx, p[1] - s * 0.03, s * w * 0.55, s * w * 0.16, 0, 0, Math.PI * 2); c.fill();
  });
}

/** Château (tenshu) : socle de pierre en talus, trois étages blancs à toits sombres aux bords relevés. */
function castle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: [number, number, number]) {
  const stone = mix(col, [150, 146, 136], 0.35), wall: [number, number, number] = [222, 216, 200], roof = mix(col, [40, 44, 46], 0.5);
  c.fillStyle = rgba(stone, 1); c.beginPath(); c.moveTo(x - s * 0.62, y); c.lineTo(x + s * 0.62, y); c.lineTo(x + s * 0.5, y - s * 0.3); c.lineTo(x - s * 0.5, y - s * 0.3); c.closePath(); c.fill();
  let yy = y - s * 0.3;
  [[0.44, 0.24], [0.33, 0.2], [0.22, 0.18]].forEach(([w, h]) => {
    c.fillStyle = rgba(wall, 1); c.fillRect(x - s * w, yy - s * h, s * w * 2, s * h);
    c.fillStyle = rgba(mix(wall, roof, 0.6), 1); for (let k = -1; k <= 1; k++) c.fillRect(x + k * s * w * 0.55 - s * 0.025, yy - s * h * 0.65, s * 0.05, s * h * 0.3); // fenêtres
    yy -= s * h;
    c.fillStyle = rgba(roof, 1); c.beginPath(); // toit aux coins relevés
    c.moveTo(x - s * (w + 0.12), yy + s * 0.01); c.quadraticCurveTo(x - s * w * 0.6, yy - s * 0.02, x - s * w * 0.45, yy - s * 0.09);
    c.lineTo(x + s * w * 0.45, yy - s * 0.09); c.quadraticCurveTo(x + s * w * 0.6, yy - s * 0.02, x + s * (w + 0.12), yy + s * 0.01); c.closePath(); c.fill();
    yy -= s * 0.06;
  });
  c.fillStyle = rgba(roof, 1); c.beginPath(); c.moveTo(x - s * 0.12, yy); c.lineTo(x + s * 0.12, yy); c.lineTo(x, yy - s * 0.1); c.closePath(); c.fill();
}

/** Colonne de fumée de bataille : volutes grises qui montent et s'élargissent. */
function smoke(c: CanvasRenderingContext2D, x: number, y: number, h: number, r: () => number) {
  for (let i = 0; i < 26; i++) {
    const t = i / 25, px = x + Math.sin(t * 5 + r()) * h * 0.06 + t * h * 0.25, py = y - t * h, rad = h * (0.04 + t * 0.12);
    const g = c.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, `rgba(92,90,86,${0.38 * (1 - t * 0.6)})`); g.addColorStop(1, 'rgba(96,94,90,0)');
    c.fillStyle = g; c.beginPath(); c.arc(px, py, rad, 0, Math.PI * 2); c.fill();
  }
  const g = c.createRadialGradient(x, y, 0, x, y, h * 0.05); g.addColorStop(0, 'rgba(214,104,52,0.75)'); g.addColorStop(1, 'rgba(214,104,52,0)'); // lueur du feu
  c.fillStyle = g; c.beginPath(); c.arc(x, y, h * 0.05, 0, Math.PI * 2); c.fill();
}

/** Bande de nuages d'or (suyari-gasumi des paravents) : longue bande aux bouts arrondis, feuille d'or et liseré. */
function goldCloud(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number) {
  const lobes = 3 + Math.floor(r() * 3), g = c.createLinearGradient(0, y - h, 0, y + h);
  g.addColorStop(0, 'rgba(226,196,120,0.97)'); g.addColorStop(1, 'rgba(196,160,82,0.97)');
  c.beginPath();
  c.moveTo(x, y + h * 0.5);
  for (let i = 0; i <= lobes; i++) { const px = x + w * i / lobes; c.quadraticCurveTo(px - w / lobes / 2, y - h * (0.6 + r() * 0.5), px, y - h * 0.5); }
  c.arc(x + w, y, h * 0.5, -Math.PI / 2, Math.PI / 2);
  c.lineTo(x, y + h * 0.5); c.arc(x, y, h * 0.5, Math.PI / 2, Math.PI * 1.5); c.closePath();
  c.fillStyle = g; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(150,112,48,0.8)'; c.stroke();
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(250,226,160,${0.2 + r() * 0.3})`; c.fillRect(x + r() * w, y - h * 0.3 + r() * h * 0.6, 2 + r() * 6, 1 + r() * 2); } // paillettes
}

/** Une toile peinte (canvas) : crête, lavis qui se perd dans la brume vers le bas, coups de pinceau, pins ou bambous. */
function paintLayer(L: Layer, li: number, n: number, kind: FondKind, style: FondStyle, seed: number, W: number, H: number) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, r = rng(seed * 101 + li * 7), k = seed + li * 31;
  if (li === 0) { // ciel : papier un peu plus clair en haut
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgba(mix(PAPER, [236, 232, 220], 0.7), 1)); g.addColorStop(1, rgba(PAPER, 1));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (style === 'B' || style === 'C') { // soleil rouge pâle derrière les montagnes
      const sx = W * (style === 'B' ? 0.1 : 0.9), sy = H * 0.16, sr = H * 0.075; // dans un coin : le milieu est caché par le champ de bataille
      c.fillStyle = style === 'B' ? 'rgba(196,72,48,0.85)' : 'rgba(205,120,82,0.6)'; c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const footY = H * (1 - L.base) + H * 0.3; // le lavis s'efface ici : en dessous, la brume (et le champ de bataille)
  const ridge = (x: number) => { const u = x / W * (L.shape === 'pics' ? 7 : 4.5);
    const v = L.shape === 'pics' ? ridged(u, k) * 0.75 + fbm(u * 3, k + 5) * 0.25 : L.shape === 'plat' ? fbm(u * 2, k) : fbm(u, k, 4);
    return H * (1 - L.base - L.amp * v); };
  // lavis : couleur pleine sous la crête, qui pâlit vers le bas (pied dans la brume)
  if (L.shape !== 'bambous') {
    const top = Math.min(...Array.from({ length: 64 }, (_, i) => ridge(i / 63 * W)));
    const g = c.createLinearGradient(0, top, 0, footY);
    g.addColorStop(0, rgba(L.col, 0.97)); g.addColorStop(0.5, rgba(mix(L.col, PAPER, 0.3), 0.85)); g.addColorStop(1, rgba(mix(L.col, PAPER, 0.9), 0));
    c.fillStyle = g; c.beginPath(); c.moveTo(0, footY);
    for (let x = 0; x <= W; x += 4) c.lineTo(x, Math.min(ridge(x), footY));
    c.lineTo(W, footY); c.closePath(); c.fill();
    // coups de pinceau secs le long des pentes (kasure)
    c.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const x = r() * W, y0 = ridge(x), d = r() * H * 0.2, y = y0 + d, a = (ridge(x + 6) - ridge(x - 6)) / 12;
      c.strokeStyle = rgba(mix(L.col, [30, 32, 30], 0.35), 0.14 * (1 - d / (H * 0.2))); c.lineWidth = 1 + r() * 3;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10 + r() * 24, y + a * (10 + r() * 24) + r() * 8); c.stroke();
    }
    if (L.line) { // trait d'encre sur la crête, épaisseur variable
      c.strokeStyle = rgba(mix(L.col, [24, 24, 22], 0.55), 0.7);
      for (let x = 0; x < W; x += 6) { c.lineWidth = 1 + fbm(x / 60, k + 3) * 3.5; c.beginPath(); c.moveTo(x, ridge(x) + 1); c.lineTo(x + 6, ridge(x + 6) + 1); c.stroke(); }
    }
    for (let i = 0; i < L.pins; i++) { const x = (i + 0.2 + r() * 0.6) / L.pins * W; pinePaint(c, x, ridge(x) + 4, H * (0.012 + li * 0.006) * (0.7 + r() * 0.6), mix(L.col, [26, 32, 26], 0.45), r); }
  } else { // bambouseraie peinte : tiges à nœuds et feuilles en pointes, plus pâles vers le bas
    const nC = 110 + li * 40;
    for (let i = 0; i < nC; i++) {
      const x = r() * W, top = ridge(x) - r() * H * 0.15, w = 3 + r() * (3 + li * 2), lean = (r() - 0.5) * 30, col = mix(L.col, PAPER, r() * 0.35);
      const g = c.createLinearGradient(0, top, 0, footY); g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(1, rgba(col, 0));
      c.strokeStyle = g; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x, footY); c.lineTo(x + lean, top); c.stroke();
      c.strokeStyle = rgba(mix(col, [20, 24, 18], 0.4), 0.5); c.lineWidth = w + 2;
      for (let y = top + 20 + r() * 30; y < footY - 60; y += 40 + r() * 30) { const xx = x + lean * (1 - (y - top) / (footY - top)); c.beginPath(); c.moveTo(xx - w / 2 - 1, y); c.lineTo(xx + w / 2 + 1, y); c.stroke(); }
      c.fillStyle = rgba(mix(col, [30, 44, 28], 0.35), 0.85);
      for (let j = 0; j < 7; j++) { const ly = top + r() * H * 0.25, lx = x + lean * (1 - (ly - top) / (footY - top)), a = (r() - 0.5) * 2.2 + (r() > 0.5 ? 0 : Math.PI), len = 18 + r() * 26;
        c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(lx + Math.cos(a) * len * 0.5, ly + Math.sin(a) * len * 0.5 - 6, lx + Math.cos(a) * len, ly + Math.sin(a) * len + 8); c.quadraticCurveTo(lx + Math.cos(a) * len * 0.5, ly + Math.sin(a) * len * 0.5 + 2, lx, ly); c.fill(); }
    }
  }
  if (kind === 'riziere' && li === n - 1) { // roseaux au pied du plan le plus proche
    c.strokeStyle = rgba(mix(L.col, [40, 40, 30], 0.3), 0.7); c.lineCap = 'round';
    for (let i = 0; i < 260; i++) { const x = r() * W, y = footY - H * (0.12 + r() * 0.12), h = 16 + r() * 36, b = (r() - 0.5) * 16; c.lineWidth = 1 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + b * 0.3, y - h * 0.6, x + b, y - h); c.stroke(); }
  }
  if (style === 'C') { // château sur la colline du plan du milieu, fumées de bataille devant les montagnes
    if (li === n - 2 && kind !== 'bambou') { const x = W * 0.86, y = ridge(x) + 4; castle(c, x, y, H * 0.08, L.col); }
    if (li === n - 1) [0.05, 0.14, 0.8].forEach(fx => smoke(c, W * fx, H * (1 - L.base) + H * 0.05, H * (0.28 + r() * 0.1), r));
  }
  if (style === 'B' && li >= 1) for (let i = 0; i < 4; i++) { // nuages d'or entre les plans de montagnes, surtout dans les coins de l'écran
    const w = W * (0.16 + r() * 0.12), left = i % 2 === 0, x = left ? -w * 0.2 + r() * W * 0.12 : W - w * 0.8 - r() * W * 0.12;
    goldCloud(c, x, H * (1 - L.base) + H * (0.02 + (i >> 1) * 0.09 + r() * 0.04), w, H * 0.05, r);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Fond peint « à l'estampe » : la caméra regarde le champ de bataille de haut (50°), elle ne voit jamais l'horizon. Comme dans un lavis,
 *  le sol se perd dans la brume autour du champ de bataille et, au-delà, on voit une peinture : ciel de papier, chaînes de montagnes
 *  de plus en plus pâles. Les plans sont accrochés à la caméra (toujours derrière tout) et glissent un peu, chacun à sa vitesse,
 *  quand on déplace ou zoome la vue : les plus proches bougent plus, d'où la profondeur. */
export class Backdrop {
  readonly group = new THREE.Group();
  private planes: { m: THREE.Mesh; par: number }[] = [];
  constructor(readonly kind: FondKind, readonly style: FondStyle, seed = 7) {
    this.group.name = 'fondPeint';
    if (style === 'non' || typeof document === 'undefined') return;
    const L = screenLayers(kind), n = L.length;
    L.forEach((ly, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: paintLayer(ly, i, n, kind, style, seed, 2048, 1152), depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      // dessinés avec les objets opaques, avant eux (renderOrder) : mélange alpha « à la main » (le mélange normal est coupé pour l'opaque)
      Object.assign(m.material, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      m.renderOrder = -100 + i; m.raycast = () => {}; m.frustumCulled = false; m.name = 'fond' + i;
      this.planes.push({ m, par: i / (n - 1) }); this.group.add(m);
    });
  }
  /** À chaque vue : taille d'écran (fov vertical en degrés, aspect), déplacement (x, z) et zoom de la vue. */
  place(fov: number, aspect: number, panX: number, panZ: number, zoom: number) {
    const D = 150, hh = Math.tan(fov * Math.PI / 360) * D, hw = hh * aspect, slack = 1.18;
    // la peinture garde ses proportions : elle couvre l'écran en largeur, coupée en bas si l'écran est plus haut que 16/9
    const w = Math.max(hw * 2, hh * 2 * 16 / 9) * slack, h = w * 9 / 16;
    this.planes.forEach(({ m, par }) => {
      const k = 1 + (zoom - 1) * (0.04 + par * 0.12);
      m.scale.set(w * k, h * k, 1);
      m.position.set(-panX * hw * (0.004 + par * 0.02), hh - h * k / 2 + hh * 0.06 + panZ * hh * (0.004 + par * 0.018), -D); // haut de la peinture collé au haut de l'écran
    });
  }
}
