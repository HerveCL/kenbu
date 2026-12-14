/* Kenbu – paysage naturel sur grand écran (PC), demandé par Hervé le 14/12/2026 : le plateau n'est plus un damier de tuiles
   mais un terrain continu (prairie, petites montagnes rocheuses, bosquets de bambous, marais avec roseaux), les cases
   hexagonales restent dessinées en filigrane. Même chose pour l'arène (grille 6×8 en filigrane sur un sol naturel).
   Les hauteurs au centre des cases restent celles des règles d'affichage (TOP) : pions, marques et toucher ne changent pas.
   Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hex, Player, TerrainKey } from '../engine/board';
import { toWorld, TOP, WATER_Y, ARENA_TOP } from './hexmath';
import { DecorKit } from './decor3d';

type G = THREE.BufferGeometry;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function h2(i: number, j: number, k = 0) { let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Bruit doux (valeurs interpolées) entre 0 et 1. */
export function vnoise(x: number, z: number, k = 0) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = h2(i, j, k), b = h2(i + 1, j, k), c = h2(i, j + 1, k), d = h2(i + 1, j + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function colorize(g: G, c: number | THREE.Color, k = 1) {
  const cc = (c instanceof THREE.Color ? c.clone() : new THREE.Color(c)).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
class Bag {
  parts: G[] = [];
  add(g: G, c: number | THREE.Color, k = 1) { this.parts.push(colorize(g.index ? g.toNonIndexed() : g, c, k)); }
  mesh(mat: THREE.Material, shadow = true) {
    if (!this.parts.length) return null;
    const m = new THREE.Mesh(mergeGeometries(this.parts, false)!, mat); this.parts.forEach(p => p.dispose()); this.parts = [];
    m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
const COL = {
  meadow: new THREE.Color(0x7c8a4c), meadow2: new THREE.Color(0x8d8c55), wild: new THREE.Color(0x5b6639), bambooFloor: new THREE.Color(0x56643a),
  rock: new THREE.Color(0x8b8476), rock2: new THREE.Color(0x6f695e), mud: new THREE.Color(0x4d4e36), shore: new THREE.Color(0x6b6f45),
};
const vmat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });

/** Ruban posé sur le sol le long d'une ligne (filigrane des cases, contour des zones de départ). */
function drape(bag: Bag, a: { x: number; z: number }, b: { x: number; z: number }, w: number, hf: (x: number, z: number) => number, lift: number, c: number) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / 0.12)), nx = -(b.z - a.z) / len * w / 2, nz = (b.x - a.x) / len * w / 2;
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = (t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }), p0 = p(i / n), p1 = p((i + 1) / n);
    const y0 = hf(p0.x, p0.z) + lift, y1 = hf(p1.x, p1.z) + lift;
    pos.push(p0.x - nx, y0, p0.z - nz, p1.x - nx, y1, p1.z - nz, p1.x + nx, y1, p1.z + nz, p0.x - nx, y0, p0.z - nz, p1.x + nx, y1, p1.z + nz, p0.x + nx, y0, p0.z + nz);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  bag.add(g, c);
}

// ---------------------------------------------------------------- plateau
export interface NatureBoardIn { cells: Hex[]; terrain: Record<string, TerrainKey>; zone: (q: number, r: number) => Player | -1; sx?: number }
const corner = (i: number) => { const a = Math.PI / 2 + i * Math.PI / 3; return { x: Math.cos(a), z: -Math.sin(a) }; };

export function natureBoard(v: NatureBoardIn) {
  const SX = v.sx || 1, cells = v.cells.map(c => ({ x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z, t: v.terrain[c.q + ',' + c.r] as TerrainKey, q: c.q, r: c.r }));
  const xs = cells.map(c => c.x), zs = cells.map(c => c.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const OUT = -0.02;
  /** Sol à l'endroit (x, z) : 0,22 sur la prairie, plateau de 0,68 au sommet des montagnes, cuvette sous l'eau au marais. */
  const info = (x: number, z: number) => {
    let dmin = 99, near = cells[0], bump = 0, dip = 0, bam = 0, mount = 0, marsh = 0;
    for (const c of cells) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < dmin) { dmin = d; near = c; }
      if (d > 1.5) continue;
      if (c.t === 'colline') { const f = 1 - smooth(0.42, 1.32, d); bump = Math.max(bump, f); mount = Math.max(mount, f); }
      else if (c.t === 'riziere') { const f = 1 - smooth(0.6, 1.04, d); dip = Math.max(dip, f); marsh = Math.max(marsh, 1 - smooth(0.7, 1.15, d)); }
      else if (c.t === 'bambou') bam = Math.max(bam, 1 - smooth(0.55, 1.0, d));
    }
    const base = dmin <= 0.95 ? TOP.plaine : TOP.plaine + (OUT - TOP.plaine) * smooth(0.95, 2.4, dmin);
    const flat = smooth(0.3, 0.62, Math.min(dmin, 1)); // centre des cases plat : pions et marques posés juste
    let h = base + bump * (TOP.colline - TOP.plaine) - (bump > 0 ? 0 : dip * (TOP.plaine - 0.03)) + (bump > 0 || dip > 0 ? 0 : bam * (TOP.bambou - TOP.plaine)); // sol de la bambouseraie à sa hauteur de pose
    h += (vnoise(x * 1.7, z * 1.7) - 0.5) * 0.05 * flat;
    if (bump > 0) h += (vnoise(x * 3.1, z * 3.1, 2) - 0.5) * 0.22 * bump * (1 - bump) * 4 * flat;
    // au loin : douces collines autour du champ de bataille
    const far = smooth(2.5, 9, dmin); h += far * (vnoise(x * 0.16, z * 0.16, 5) * 1.6 - 0.25);
    return { h, dmin, near, bump, mount, marsh, bam, far };
  };
  const hf = (x: number, z: number) => info(x, z).h;

  // sol : grille régulière, couleurs par terrain
  const W = Math.max(...xs) - Math.min(...xs) + 34, D = Math.max(...zs) - Math.min(...zs) + 30, step = 0.13;
  const nx = Math.ceil(W / step), nz = Math.ceil(D / step);
  const geo = new THREE.PlaneGeometry(W, D, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate(cx, 0, cz);
  const pos = geo.attributes.position, colA = new Float32Array(pos.count * 3), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), f = info(x, z); pos.setY(i, f.h);
    const n1 = vnoise(x * 0.9, z * 0.9, 7);
    tmp.copy(COL.meadow).lerp(COL.meadow2, n1);
    tmp.lerp(COL.wild, smooth(0.9, 2.2, f.dmin) * 0.8);
    if (f.bam) tmp.lerp(COL.bambooFloor, f.bam);
    if (f.mount) tmp.lerp(vnoise(x * 2.3, z * 2.3, 3) > 0.5 ? COL.rock : COL.rock2, smooth(0.15, 0.6, f.mount));
    if (f.marsh) tmp.lerp(f.h < WATER_Y ? COL.mud : COL.shore, f.marsh);
    const k = 0.92 + vnoise(x * 4, z * 4, 9) * 0.16; colA[i * 3] = tmp.r * k; colA[i * 3 + 1] = tmp.g * k; colA[i * 3 + 2] = tmp.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, vmat()); ground.receiveShadow = true; ground.name = 'natureGround';
  const out = new THREE.Group(); out.name = 'nature'; out.add(ground);

  // eau des marais
  const water: G[] = [];
  cells.filter(c => c.t === 'riziere').forEach(c => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const p = corner(i); i ? s.lineTo(p.x * 1.02 * SX, -p.z * 1.02) : s.moveTo(p.x * 1.02 * SX, -p.z * 1.02); } const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); g.translate(c.x, WATER_Y, c.z); water.push(g); });
  if (water.length) { const w = new THREE.Mesh(mergeGeometries(water, false)!, new THREE.MeshStandardMaterial({ color: 0x7d9a98, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.78 })); w.receiveShadow = true; out.add(w); }

  // reliefs : rochers des montagnes, bambous, roseaux (en couronne autour du centre : la place du pion reste libre)
  const bag = new Bag(), r = (i: number, k: number) => h2(i, k, 77);
  /** Bambous devant le centre de chaque case (côté caméra) : rendus transparents quand un pion est dans la case. */
  const fronts = new Map<string, THREE.Mesh>();
  cells.forEach((c, ci) => {
    const fb = new Bag(), pick = (z: number) => (z > c.z + 0.1 ? fb : bag);
    if (c.t === 'colline') {
      for (let i = 0; i < 4; i++) { // pics rocheux plutôt au fond de la case (vers le haut de l'écran) : ils ne cachent pas le pion
        const a = Math.PI * (0.1 + 0.8 * (i + r(ci, i)) / 4), rr = 0.66 + r(ci, i + 9) * 0.22, x = c.x + Math.cos(a) * rr, z = c.z - Math.sin(a) * rr, hh = 0.6 + r(ci, i + 3) * 0.6;
        bag.add(new THREE.DodecahedronGeometry(0.3, 0).scale(1, hh / 0.3 * 0.9, 0.9).rotateY(r(ci, i + 5) * 6).translate(x, hf(x, z) + hh * 0.35, z), r(ci, i + 7) > 0.5 ? COL.rock : COL.rock2, 0.95);
      }
      for (let i = 0; i < 5; i++) { const a = r(ci, i + 20) * 6.28, rr = 0.6 + r(ci, i + 30) * 0.5, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        bag.add(new THREE.DodecahedronGeometry(0.09 + r(ci, i + 40) * 0.08, 0).translate(x, hf(x, z) + 0.04, z), COL.rock2); }
    } else if (c.t === 'bambou') {
      for (let i = 0; i < 24; i++) {
        const a = r(ci, i) * 6.28, rr = 0.55 + r(ci, i + 50) * 0.36, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        const front = z > c.z + 0.15 ? 0.55 : 1; // devant le pion (vers la caméra) : tiges plus basses
        const hh = (0.75 + r(ci, i + 60) * 0.5) * front, y = hf(x, z), lean = (r(ci, i + 70) - 0.5) * 0.16;
        pick(z).add(new THREE.CylinderGeometry(0.024, 0.03, hh, 5).translate(0, hh / 2, 0).rotateZ(lean).translate(x, y, z), new THREE.Color(0xa4ad6a).multiplyScalar(0.8 + r(ci, i + 80) * 0.35));
        for (let j = 0; j < 3; j++) { // feuilles fines en éventail, en haut de la tige
          const la = r(ci, i * 3 + j + 100) * 6.28, ly = y + hh * (0.72 + j * 0.12);
          pick(z).add(new THREE.ConeGeometry(0.06, 0.34, 3).scale(1, 1, 0.4).rotateZ(Math.PI / 2 - 0.35).rotateY(la).translate(x - lean * hh * 0.8 + Math.cos(la) * 0.1, ly, z - Math.sin(la) * 0.1), new THREE.Color(0x6a8442).multiplyScalar(0.85 + r(ci, i + 95) * 0.3));
        }
      }
    } else if (c.t === 'riziere') {
      for (let i = 0; i < 18; i++) {
        const a = r(ci, i) * 6.28, rr = 0.6 + r(ci, i + 50) * 0.38, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr, hh = 0.25 + r(ci, i + 60) * 0.35;
        pick(z).add(new THREE.ConeGeometry(0.025, hh, 3).translate(x, Math.max(hf(x, z), WATER_Y - 0.05) + hh / 2, z), new THREE.Color(0x77744a).multiplyScalar(0.8 + r(ci, i + 70) * 0.4));
      }
    }
    const fm = fb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, transparent: true }));
    if (fm) { fronts.set(c.q + ',' + c.r, fm); out.add(fm); }
  });
  const rel = bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true })); if (rel) out.add(rel);

  // filigrane des cases + contour des zones de départ, posés sur le sol
  const edges = new Map<string, { a: { x: number; z: number }; b: { x: number; z: number }; n: number; zones: number[] }>();
  cells.forEach(c => { const zn = v.zone(c.q, c.r); for (let i = 0; i < 6; i++) {
    const p = corner(i), q = corner((i + 1) % 6), a = { x: c.x + p.x * SX, z: c.z + p.z }, b = { x: c.x + q.x * SX, z: c.z + q.z };
    const k = Math.round((a.x + b.x) * 50) + ',' + Math.round((a.z + b.z) * 50), e = edges.get(k);
    if (e) { e.n++; e.zones.push(zn); } else edges.set(k, { a, b, n: 1, zones: [zn] });
  } });
  const grid = new Bag(), zbag = [new Bag(), new Bag()];
  edges.forEach(e => {
    drape(grid, e.a, e.b, 0.035, hf, 0.012, 0x1c1a14);
    for (const p of [0, 1] as const) { const inP = e.zones.filter(z => z === p).length; if (inP === 1 && (e.n === 1 || e.zones.some(z => z !== p))) drape(zbag[p], e.a, e.b, 0.075, hf, 0.016, 0xffffff); }
  });
  const gm = grid.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false);
  if (gm) { gm.renderOrder = 2; out.add(gm); }
  [0x9a3b2c, 0x3d5f8f].forEach((c, p) => { const m = zbag[p].mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: c, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), false); if (m) { m.renderOrder = 3; out.add(m); } });

  // autour : forêt, camps des clans, collines (décor de la maquette précédente, posé sur le sol naturel)
  const x0 = Math.min(...xs) - 1.8, x1 = Math.max(...xs) + 1.8, z0 = Math.min(...zs) - 1.6, z1 = Math.max(...zs) + 1.6;
  const k = new DecorKit(OUT), rr = (i: number) => h2(i, 3, 91);
  k.camp(x0 - 0.3, z0 - 0.6, 0, 1); k.camp(x1 + 0.3, z0 - 0.6, 1, -1);
  for (let i = 0; i < 40; i++) { // lisière de forêt : au fond et sur les côtés, jamais devant
    const t = rr(i), side = i % 3, x = side === 0 ? x0 - 2 + t * (x1 - x0 + 4) : side === 1 ? x0 - 2.5 - rr(i + 50) * 4 : x1 + 2.5 + rr(i + 50) * 4;
    const z = side === 0 ? z0 - 2.6 - rr(i + 100) * 3 : z0 - 1 + rr(i + 150) * (z1 - z0 + 1);
    const y = hf(x, z) - OUT; k.y0 = OUT + y; (i % 5 === 0 ? k.bush(x, z, 1 + rr(i + 200) * 0.5) : k.pine(x, z, 0.9 + rr(i + 200) * 0.7)); k.y0 = OUT;
  }
  const dm = k.mesh(); out.add(dm);
  return { group: out, height: hf, fronts };
}

// ---------------------------------------------------------------- arène
export function natureArena(ex: number, ez: number, terrain: TerrainKey) {
  const hx = ex / 2, hz = ez / 2, out = new THREE.Group(); out.name = 'natureArena';
  const wet = terrain === 'riziere', Y = ARENA_TOP;
  const hf = (x: number, z: number) => {
    const d = Math.max(Math.abs(x) - hx, Math.abs(z) - hz); // distance au bord de la grille
    let h = Y + (vnoise(x * 1.6, z * 1.6) - 0.5) * 0.03 * smooth(-0.3, 0.2, d);
    if (wet) h -= 0.05;
    h += smooth(0.5, 6, d) * (vnoise(x * 0.2, z * 0.2, 4) * 1.2 - 0.3);
    if (terrain === 'colline') h += smooth(0.8, 4, d) * vnoise(x * 0.5, z * 0.5, 8) * 1.4;
    return h;
  };
  const base = { plaine: COL.meadow, bambou: COL.bambooFloor, colline: COL.rock, riziere: COL.mud }[terrain];
  const S = 40, geo = new THREE.PlaneGeometry(S, S, 220, 220); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, ca = new Float32Array(pos.count * 3), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, hf(x, z));
    const d = Math.max(Math.abs(x) - hx, Math.abs(z) - hz);
    tmp.copy(base).lerp(terrain === 'colline' ? COL.rock2 : COL.meadow2, vnoise(x, z, 6) * 0.5).lerp(COL.wild, smooth(0, 3, d) * 0.6);
    const k = 0.92 + vnoise(x * 4, z * 4, 9) * 0.16; ca[i * 3] = tmp.r * k; ca[i * 3 + 1] = tmp.g * k; ca[i * 3 + 2] = tmp.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(ca, 3)); geo.computeVertexNormals();
  const g = new THREE.Mesh(geo, vmat()); g.receiveShadow = true; out.add(g);
  if (wet) { const w = new THREE.Mesh(new THREE.CircleGeometry(1, 40).scale(ex * 0.82, ez * 0.82, 1).rotateX(-Math.PI / 2).translate(0, Y + 0.005, 0), new THREE.MeshStandardMaterial({ color: 0x7d9a98, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.55 })); w.receiveShadow = true; out.add(w); }
  // grille en filigrane
  const grid = new Bag(), lift = wet ? 0.07 : 0.01;
  for (let i = 0; i <= ex; i++) drape(grid, { x: -hx + i, z: -hz }, { x: -hx + i, z: hz }, 0.03, hf, lift, 0x1c1a14);
  for (let j = 0; j <= ez; j++) drape(grid, { x: -hx, z: -hz + j }, { x: hx, z: -hz + j }, 0.03, hf, lift, 0x1c1a14);
  const gm = grid.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false)!;
  gm.renderOrder = 2; out.add(gm);
  // alentours selon le terrain du combat
  const bag = new Bag(), k = new DecorKit(Y), r = (i: number, j = 0) => h2(i, j, 55);
  for (let i = 0; i < 70; i++) {
    const a = r(i) * 6.28, far = 0.9 + r(i, 1) * 5, x = Math.cos(a) * (hx + far), z = Math.sin(a) * (hz + far);
    if (z > hz + 0.3) continue; // le bas de l'écran (côté joueur) reste dégagé
    const y = hf(x, z);
    if (terrain === 'bambou') {
      const hh = 1.4 + r(i, 2) * 1.2;
      bag.add(new THREE.CylinderGeometry(0.03, 0.04, hh, 5).translate(x, y + hh / 2, z), new THREE.Color(0x9aa463).multiplyScalar(0.8 + r(i, 3) * 0.3));
      bag.add(new THREE.IcosahedronGeometry(0.28, 0).scale(1, 0.7, 1).translate(x, y + hh, z), 0x5f7a3c);
    } else if (terrain === 'colline' || (terrain === 'plaine' && i % 4 === 0)) {
      const s = 0.22 + r(i, 2) * 0.4; bag.add(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.75, 0.9).rotateY(r(i, 4) * 6).translate(x, y + s * 0.3, z), r(i, 5) > 0.5 ? COL.rock : COL.rock2);
    } else if (terrain === 'riziere') {
      for (let j = 0; j < 4; j++) { const hh = 0.3 + r(i, j + 6) * 0.4; bag.add(new THREE.ConeGeometry(0.03, hh, 3).translate(x + (r(i, j + 10) - 0.5) * 0.4, y + hh / 2, z + (r(i, j + 12) - 0.5) * 0.4), 0x77744a); }
    }
    if (far > 3 && i % 2 === 0 && terrain !== 'bambou') { k.y0 = y; k.pine(x, z, 0.8 + r(i, 7) * 0.5); }
  }
  const m = bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }), false); if (m) out.add(m);
  if (k.parts.length) out.add(k.mesh());
  return out;
}
