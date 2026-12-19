/* Kenbu – paysage naturel sur grand écran (PC), demandé par Hervé le 14/12/2026 : le plateau n'est plus un damier de tuiles
   mais un terrain continu (prairie, petites montagnes rocheuses, bosquets de bambous, marais avec roseaux), les cases
   hexagonales restent dessinées en filigrane. Même chose pour l'arène (grille 6×8 en filigrane sur un sol naturel).
   Les hauteurs au centre des cases restent celles des règles d'affichage (TOP) : pions, marques et toucher ne changent pas.
   Style « estampe à l'encre » (choix d'Hervé le 16/12/2026) : objets et matières dans estampe3d.ts. Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hex, Player, TerrainKey } from '../engine/board';
import { toWorld, TOP, WATER_Y, ARENA_TOP } from './hexmath';
import * as E from './estampe3d';
import { ROCHES, rocheTaille, PINS, PIN_ROT, PIN_H, type Pose } from './objets3d';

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
export interface NatureBoardIn { cells: Hex[]; terrain: Record<string, TerrainKey>; zone: (q: number, r: number) => Player | -1; sx?: number;
  /** Objets modélisés (Meshy) au fond des collines et des bambouseraies, posés plus tard (objets3d.ts) ; sinon tout est dessiné par le code. */
  objets?: boolean }
const corner = (i: number) => { const a = Math.PI / 2 + i * Math.PI / 3; return { x: Math.cos(a), z: -Math.sin(a) }; };

export function natureBoard(v: NatureBoardIn) {
  const SX = v.sx || 1, cells = v.cells.map(c => ({ x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z, t: v.terrain[c.q + ',' + c.r] as TerrainKey, q: c.q, r: c.r }));
  const xs = cells.map(c => c.x), zs = cells.map(c => c.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const OUT = -0.02;
  /** Sol à l'endroit (x, z) : 0,22 sur la prairie, plateau de 0,68 au sommet des montagnes, cuvette sous l'eau au marais. */
  const info = (x: number, z: number) => {
    let dmin = 99, near = cells[0], bump = 0, dip = 0, bam = 0, mount = 0, marsh = 0, ridge = 0;
    const wob = (vnoise(x * 2.4, z * 2.4, 61) - 0.5) * 0.5; // bords du marais irréguliers (remarque d'Hervé : trop ronds)
    for (const c of cells) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < dmin) { dmin = d; near = c; }
      if (d > 1.5) continue;
      if (c.t === 'colline') { const f = 1 - smooth(0.42, 1.32, d); bump = Math.max(bump, f); mount = Math.max(mount, f);
        // crête rocheuse au fond de la case (collines plus hautes, remarque d'Hervé) ; le centre reste plat pour le pion
        ridge = Math.max(ridge, smooth(0.45, 0.72, d) * (1 - smooth(0.82, 1.08, d)) * smooth(-0.1, 0.7, (c.z - z) / Math.max(d, 0.01))); }
      else if (c.t === 'riziere') { const dd = d + wob; const f = 1 - smooth(0.6, 1.04, dd); dip = Math.max(dip, f); marsh = Math.max(marsh, 1 - smooth(0.7, 1.15, dd)); }
      else if (c.t === 'bambou') bam = Math.max(bam, 1 - smooth(0.55, 1.0, d));
    }
    const base = dmin <= 0.95 ? TOP.plaine : TOP.plaine + (OUT - TOP.plaine) * smooth(0.95, 2.4, dmin);
    const flat = smooth(0.3, 0.62, Math.min(dmin, 1)); // centre des cases plat : pions et marques posés juste
    let h = base + bump * (TOP.colline - TOP.plaine) - (bump > 0 ? 0 : dip * (TOP.plaine - 0.03)) + (bump > 0 || dip > 0 ? 0 : bam * (TOP.bambou - TOP.plaine)); // sol de la bambouseraie à sa hauteur de pose
    h += (vnoise(x * 1.7, z * 1.7) - 0.5) * 0.05 * flat;
    if (bump > 0) h += (vnoise(x * 3.1, z * 3.1, 2) - 0.5) * 0.22 * bump * (1 - bump) * 4 * flat;
    h += ridge * (0.32 + vnoise(x * 2.6, z * 2.6, 63) * 0.25);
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
    E.inkGround(tmp);
    const k = 0.92 + vnoise(x * 4, z * 4, 9) * 0.16; colA[i * 3] = tmp.r * k; colA[i * 3 + 1] = tmp.g * k; colA[i * 3 + 2] = tmp.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, E.groundMat(W / 2.2, D / 2.2)); ground.receiveShadow = true; ground.name = 'natureGround';
  const out = new THREE.Group(); out.name = 'nature'; out.add(ground);

  // eau des marais
  const water: G[] = [];
  cells.filter(c => c.t === 'riziere').forEach(c => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const p = corner(i); i ? s.lineTo(p.x * 1.02 * SX, -p.z * 1.02) : s.moveTo(p.x * 1.02 * SX, -p.z * 1.02); } const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); g.translate(c.x, WATER_Y, c.z); water.push(g); });
  if (water.length) { const w = new THREE.Mesh(mergeGeometries(water, false)!, new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp(), transparent: true, opacity: 0.9 })); w.receiveShadow = true; out.add(w); }

  // reliefs (estampe) : rochers taillés et pins sur les collines, bambous, roseaux et nénuphars ; en couronne autour du centre
  const r = (i: number, k: number) => h2(i, k, 77), hero: G[] = [], inked: G[] = [], poses: Pose[] = [], M = !!v.objets;
  /** Bambous et roseaux devant le centre de chaque case (côté caméra) : rendus transparents quand un pion est dans la case. */
  const fronts = new Map<string, THREE.Mesh>();
  cells.forEach((c, ci) => {
    const fb: G[] = [], put = (z: number, g: G) => (z > c.z + 0.1 ? fb : hero).push(g);
    if (c.t === 'colline') {
      const side = r(ci, 97) > 0.5 ? 1 : -1; // objets modélisés : amas de rochers d'un côté du fond, pin de l'autre
      const hasPine = !M || r(ci, 91) > 0.3;
      if (M) { // amas de rochers modélisés au fond, chacun étiré, tourné et plus ou moins enfoncé : formes variées (remarque d'Hervé le 18/12/2026)
        const das = hasPine ? [0.3, -0.3] : [0.28, 0, -0.3];
        das.forEach((da, i) => {
          const a = Math.PI * (0.5 + side * (da + (r(ci, 96 + i) - 0.5) * 0.12)), x = c.x + Math.cos(a) * (0.62 + r(ci, 60 + i) * 0.1) * SX, z = c.z - Math.sin(a) * 0.68;
          // sorte de rocher (rochers sans mousse d'Hervé, 18/12/2026) : amas moussu, rocher dressé, dalle, petite falaise, jamais deux pareils sur une colline
          const k = ROCHES[(Math.floor(r(ci, 110) * ROCHES.length) + i) % ROCHES.length], t = rocheTaille(k, r(ci, 95 - i), r(ci, 80 + i), r(ci, 85 + i)), sink = r(ci, 70 + i) * 0.35 * t.h;
          poses.push({ k, x, y: hf(x, z) - 0.05 - sink, z, h: t.h, rot: r(ci, 94 + i * 7) * 6.28, sx: t.sx, sz: t.sz }); });
      }
      for (let i = 0; i < 4; i++) { // gros rochers au fond de la case (vers le haut de l'écran), dressés : ils ne cachent pas le pion
        if (M && (i === 0 || i === 3 || r(ci, i + 50) < 0.4)) continue; // avec les objets modélisés : un ou deux rochers taillés seulement, pour varier
        const a = Math.PI * (0.1 + 0.8 * (i + r(ci, i)) / 4), rr = 0.7 + r(ci, i + 9) * 0.2, x = c.x + Math.cos(a) * rr * SX, z = c.z - Math.sin(a) * rr;
        inked.push(E.rock(x, hf(x, z) - 0.06, z, 0.26 + r(ci, i + 11) * 0.08, ci * 10 + i, 1.5 + r(ci, i + 3) * 0.8)); }
      for (let i = 0; i < 6; i++) { const a = r(ci, i + 20) * 6.28, rr = 0.6 + r(ci, i + 30) * 0.45, x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        inked.push(E.rock(x, hf(x, z) - 0.02, z, 0.07 + r(ci, i + 40) * 0.06, ci * 10 + i + 5, 0.8)); }
      if (M) { if (hasPine) { const a = Math.PI * (0.5 + (r(ci, 98) - 0.5) * 0.3), x = c.x + Math.cos(a) * 0.7 * SX, z = c.z - Math.sin(a) * 0.74, k = 0.8 + r(ci, 89) * 0.45;
        // trois pins mêlés (Hervé, 19/12/2026), face large vers la caméra (un pin plat vu par la tranche se remarque) : retourné ou non, à PIN_ROT près
        const pk = PINS[Math.floor(r(ci, 86) * PINS.length) % PINS.length], rot = (r(ci, 92) < 0.5 ? 0 : Math.PI) + (r(ci, 84) - 0.5) * 2 * PIN_ROT;
        poses.push({ k: pk, x, y: hf(x, z) - 0.06 - r(ci, 88) * 0.12, z, h: (1.0 + r(ci, 93) * 0.6) * PIN_H[pk], rot, sx: k, sz: k * (0.85 + r(ci, 87) * 0.3) }); } }
      else if (r(ci, 99) > 0.35) { const a = Math.PI * (0.3 + r(ci, 98) * 0.4), x = c.x + Math.cos(a) * 0.55 * SX, z = c.z - Math.sin(a) * 0.62; inked.push(E.pine(x, hf(x, z) - 0.03, z, 0.95, ci)); }
    } else if (c.t === 'bambou') {
      if (M) for (let i = 0; i < 3; i++) { // touffes modélisées au fond de la case ; devant, les tiges basses dessinées restent (elles s'effacent)
        const a = Math.PI * (0.18 + 0.64 * (i + 0.2 + r(ci, i + 120) * 0.6) / 3), rr = 0.66 + r(ci, i + 130) * 0.16, x = c.x + Math.cos(a) * rr * SX, z = c.z - Math.sin(a) * rr;
        poses.push({ k: 'bambou', x, y: hf(x, z) - 0.02, z, h: 1.1 + r(ci, i + 140) * 0.25, rot: r(ci, i + 150) * 6.28 }); }
      for (let i = 0; i < 30; i++) { const a = r(ci, i) * 6.28, rr = 0.52 + r(ci, i + 50) * 0.42, x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        if (M && z <= c.z + 0.1 && i % 3) continue; // au fond : les touffes modélisées remplacent la plupart des tiges
        put(z, E.bambooCulm(x, hf(x, z), z, (1.0 + r(ci, i + 60) * 0.7) * (z > c.z + 0.15 ? 0.5 : 1), ci * 40 + i)); } // devant le pion : tiges plus basses
    } else if (c.t === 'riziere') {
      for (let i = 0; i < 26; i++) { const a = r(ci, i) * 6.28, rr = 0.56 + r(ci, i + 50) * 0.42, // plus de roseaux (Hervé, 18/12/2026) ; le centre reste libre pour le pion
        x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        put(z, E.reed(x, Math.max(hf(x, z), WATER_Y - 0.04), z, (0.35 + r(ci, i + 60) * 0.35) * (z > c.z + 0.15 ? 0.7 : 1), ci * 30 + i)); }
      for (let i = 0; i < 4; i++) { const a = r(ci, i + 70) * 6.28, rr = 0.3 + r(ci, i + 80) * 0.35; hero.push(E.lilyPad(c.x + Math.cos(a) * rr * SX, WATER_Y + 0.004, c.z + Math.sin(a) * rr, 0.07 + r(ci, i + 90) * 0.05, ci * 9 + i)); }
      const w = E.wisp(c.x, WATER_Y + 0.12 + r(ci, 5) * 0.1, c.z, ci); if (w) out.add(w);
    }
    if (fb.length) { const fm = new THREE.Mesh(mergeGeometries(fb, false)!, E.inkMat(true)); fm.castShadow = fm.receiveShadow = true; fronts.set(c.q + ',' + c.r, fm); out.add(fm); }
  });
  if (hero.length || inked.length) { const hm = new THREE.Mesh(mergeGeometries([...hero, ...inked], false)!, E.inkMat()); hm.castShadow = hm.receiveShadow = true; out.add(hm); }
  if (inked.length) out.add(E.inkOutline(mergeGeometries(inked, false)!, 0.016)); // contour à l'encre des rochers et des pins
  { // herbe en touffes (pas au centre des cases), brume au loin
    const minX = Math.min(...xs) - 4, maxX = Math.max(...xs) + 4, minZ = Math.min(...zs) - 3, maxZ = Math.max(...zs) + 3;
    out.add(E.grass(6000, rr => { const x = minX + rr() * (maxX - minX), z = minZ + rr() * (maxZ - minZ), f = info(x, z);
      if (f.dmin < 0.42 || f.marsh > 0.5 || f.mount > 0.45 || f.bam > 0.6 || f.h < WATER_Y + 0.02) return null;
      return [x, f.h - 0.01, z, f.dmin > 1.2 ? 1.25 : 1]; }, 11));
    const fog = E.fogLayers(cx, cz, (Math.max(...xs) - Math.min(...xs)) / 2 + 1.3, (Math.max(...zs) - Math.min(...zs)) / 2 + 1.2, W, D, [0.5, 1.1, 1.8]); out.add(fog);
  }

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

  if (M) { // lanternes et torii (Hervé, 18/12/2026) : une lanterne au fond de 2 cases de plaine de chaque zone de départ ;
    // un seul torii, au fond du champ de bataille, au milieu, juste derrière les cases
    for (const p of [0, 1] as const) {
      const zc = cells.filter(c => v.zone(c.q, c.r) === p && c.t === 'plaine').sort((a, b) => a.z - b.z);
      [zc[0], zc[zc.length - 1]].filter(Boolean).forEach((c, i) => { const x = c.x + (i ? 0.5 : -0.5) * SX, z = c.z - 0.62; poses.push({ k: 'lanterne', x, y: hf(x, z) - 0.02, z, h: 0.8, rot: 0.3 }); });
    }
    const back = Math.min(...zs) - 1.7; poses.push({ k: 'torii', x: cx, y: hf(cx, back) - 0.05, z: back, h: 1.5, rot: 0 });
  }
  // pas de décor autour du plateau (forêt, camps retirés à la demande d'Hervé le 14/12/2026)
  return { group: out, height: hf, fronts, poses };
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
    E.inkGround(tmp);
    const k = 0.92 + vnoise(x * 4, z * 4, 9) * 0.16; ca[i * 3] = tmp.r * k; ca[i * 3 + 1] = tmp.g * k; ca[i * 3 + 2] = tmp.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(ca, 3)); geo.computeVertexNormals();
  const g = new THREE.Mesh(geo, E.groundMat(S / 2.2, S / 2.2)); g.receiveShadow = true; out.add(g);
  if (wet) { // nappe d'eau aux bords irréguliers (pas une ellipse)
    const sh = new THREE.Shape(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, k = 0.82 + (vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 65) - 0.5) * 0.3, px = Math.cos(a) * ex * k, pz = Math.sin(a) * ez * k; i ? sh.lineTo(px, pz) : sh.moveTo(px, pz); }
    const w = new THREE.Mesh(new THREE.ShapeGeometry(sh, 2).rotateX(-Math.PI / 2).translate(0, Y + 0.005, 0), new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp(), transparent: true, opacity: 0.6 })); w.receiveShadow = true; out.add(w); }
  if (wet) { // roseaux et massettes (Hervé, 18/12/2026 : plus de roseaux dans les marais) : touffes serrées autour de l'arène,
    // et petites touffes aux coins des cases, jamais au centre où se tient le pion
    const reeds: G[] = [], rr = (k: number) => h2(k, 7, 31);
    for (let i = 0; i < 110; i++) { const side = i % 4, t = rr(i) * 2 - 1, out_ = 0.25 + rr(i + 200) * 1.3;
      const x = side < 2 ? t * (hx + 0.6) : (side === 2 ? -1 : 1) * (hx + out_), z = side < 2 ? (side ? -1 : 1) * (hz + out_) : t * (hz + 0.6);
      reeds.push(E.reed(x, hf(x, z), z, 0.45 + rr(i + 400) * 0.4, 900 + i)); }
    for (let i = 0; i < 18; i++) { const cx = Math.floor(rr(i + 600) * (Math.round(ex) - 1)) + 1 - hx, cz = Math.floor(rr(i + 700) * (Math.round(ez) - 1)) + 1 - hz;
      reeds.push(E.reed(cx + (rr(i + 800) - 0.5) * 0.12, hf(cx, cz), cz + (rr(i + 850) - 0.5) * 0.12, 0.22 + rr(i + 500) * 0.12, 1000 + i)); }
    const m = new THREE.Mesh(mergeGeometries(reeds, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; m.name = 'roseaux'; out.add(m);
  }
  if (!wet) out.add(E.grass(2500, rr => { const x = (rr() - 0.5) * (ex + 6), z = (rr() - 0.5) * (ez + 6), fx = x + hx - Math.floor(x + hx) - 0.5, fz = z + hz - Math.floor(z + hz) - 0.5;
    if (Math.abs(x) < hx && Math.abs(z) < hz && Math.hypot(fx, fz) < 0.34) return null; return [x, hf(x, z) - 0.01, z, Math.abs(x) < hx && Math.abs(z) < hz ? 0.8 : 1.2]; }, 5));
  out.add(E.fogLayers(0, 0, hx + 1.0, hz + 1.0, S, S, [Y + 0.5, Y + 1.1]));
  // grille en filigrane
  const grid = new Bag(), lift = wet ? 0.07 : 0.01;
  for (let i = 0; i <= ex; i++) drape(grid, { x: -hx + i, z: -hz }, { x: -hx + i, z: hz }, 0.03, hf, lift, 0x1c1a14);
  for (let j = 0; j <= ez; j++) drape(grid, { x: -hx, z: -hz + j }, { x: hx, z: -hz + j }, 0.03, hf, lift, 0x1c1a14);
  const gm = grid.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false)!;
  gm.renderOrder = 2; out.add(gm);
  // pas de décor autour de l'arène (retiré à la demande d'Hervé le 14/12/2026)
  return out;
}
