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
import { eauVivante } from './eau3d';
import { isRoche, ROCHES, rocheTaille, PINS, PIN_ROT, PIN_H, BRANCHE_LONG, PETITES, peinture, type Pose, type Flore, type Branche, type ObjetKey } from './objets3d';
import { herbesDeSaison, pousse, saisonOn, TERRES } from './saisons';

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

/** Sol rocheux peint sur les montagnes du plateau : les triangles du sol où monte une colline, recouverts de l'image de roche
 *  (répétée tous les 1,6 environ), en fondu sur les bords de la colline ; même ombrage en aplats que le reste. */
function rocheColline(geo: THREE.BufferGeometry, info: (x: number, z: number) => { mount: number }, tex: THREE.Texture) {
  const P = geo.attributes.position, idx = geo.index!, w = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) w[i] = smooth(0.12, 0.5, info(P.getX(i), P.getZ(i)).mount);
  const keep: number[] = []; for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2); if (w[a] + w[b] + w[c] > 0) keep.push(a, b, c); }
  const g = new THREE.BufferGeometry(), map = new Map<number, number>(), pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [];
  for (const v of keep) { let n = map.get(v); if (n === undefined) { n = pos.length / 3; map.set(v, n); const x = P.getX(v), z = P.getZ(v);
    pos.push(x, P.getY(v) + 0.004, z); uv.push(x / 1.6, z / 1.6); col.push(1, 1, 1, w[v] * (0.85 + vnoise(x * 1.7, z * 1.7, 81) * 0.15)); } ix.push(n); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.MeshToonMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, gradientMap: E.toonRamp(), polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'rocheColline'; mesh.receiveShadow = true; return mesh;
}

// ---------------------------------------------------------------- plateau
export interface NatureBoardIn { cells: Hex[]; terrain: Record<string, TerrainKey>; zone: (q: number, r: number) => Player | -1; sx?: number;
  /** Objets modélisés (Meshy) au fond des collines et des bambouseraies, posés plus tard (objets3d.ts) ; sinon tout est dessiné par le code. */
  objets?: boolean;
  /** Herbes hautes au vent sur les cases de plaine (demande d'Hervé le 20/12/2026) ; false pour les retirer (?herbes=non). */
  herbes?: boolean;
  /** Fond peint (fond3d.ts) : le sol se perd dans la brume autour du champ de bataille et laisse voir la peinture. */
  fondu?: boolean;
  /** Sol rocheux peint (image Gemini d'Hervé, roche) posé sur les cases de colline (Hervé, 20/12/2026). */
  roche?: THREE.Texture;
  /** Nénuphars peints (image Gemini d'Hervé, 20/12/2026), à plat sur l'eau des marais ; sans elle, ceux du code. */
  nen?: THREE.Texture }
/** Sol qui se perd dans la brume (fond peint) : entre ces deux distances au centre de la case la plus proche. */
const FADE = [1.9, 3.3];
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
  const T = TERRES[saisonOn()], c3 = (h: number) => new THREE.Color(h);
  const TON = T ? { ...COL, meadow: c3(T.pre[0]), meadow2: c3(T.pre[1]), wild: c3(T.friche), bambooFloor: c3(T.sousBois), shore: c3(T.rive), mud: c3(T.vase), rock: T.roche ? c3(T.roche[0]) : COL.rock, rock2: T.roche ? c3(T.roche[1]) : COL.rock2 } : COL;
  const pos = geo.attributes.position, CS = v.fondu ? 4 : 3, colA = new Float32Array(pos.count * CS), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), f = info(x, z); pos.setY(i, f.h);
    if (CS === 4) colA[i * 4 + 3] = 1 - smooth(FADE[0], FADE[1], f.dmin + (vnoise(x * 0.8, z * 0.8, 71) - 0.5) * 0.9); // bord déchiré, comme un lavis
    const n1 = vnoise(x * 0.9, z * 0.9, 7);
    tmp.copy(TON.meadow).lerp(TON.meadow2, n1);
    tmp.lerp(TON.wild, smooth(0.9, 2.2, f.dmin) * 0.8);
    if (f.bam) tmp.lerp(TON.bambooFloor, f.bam);
    if (f.mount) tmp.lerp(vnoise(x * 2.3, z * 2.3, 3) > 0.5 ? TON.rock : TON.rock2, smooth(0.15, 0.6, f.mount));
    if (f.marsh) tmp.lerp(f.h < WATER_Y ? TON.mud : TON.shore, f.marsh);
    E.inkGround(tmp);
    const k = 0.92 + vnoise(x * 4, z * 4, 9) * 0.16; colA[i * CS] = tmp.r * k; colA[i * CS + 1] = tmp.g * k; colA[i * CS + 2] = tmp.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colA, CS)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, E.groundMat(W / 2.2, D / 2.2)); ground.receiveShadow = true; ground.name = 'natureGround';
  if (CS === 4) { const gm0 = ground.material as THREE.Material; gm0.transparent = true; ground.renderOrder = -1; }
  const out = new THREE.Group(); out.name = 'nature'; out.add(ground);
  if (v.roche) out.add(rocheColline(geo, info, v.roche)); // sol rocheux peint sur les montagnes (Hervé, 20/12/2026)

  // eau des marais
  const water: G[] = [];
  cells.filter(c => c.t === 'riziere').forEach(c => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const p = corner(i); i ? s.lineTo(p.x * 1.02 * SX, -p.z * 1.02) : s.moveTo(p.x * 1.02 * SX, -p.z * 1.02); } const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); g.translate(c.x, WATER_Y, c.z); water.push(g); });
  if (water.length) { const w = new THREE.Mesh(mergeGeometries(water, false)!, new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp(), transparent: true, opacity: 0.9 })); w.receiveShadow = true; out.add(w); }

  // reliefs (estampe) : rochers taillés et pins sur les collines, bambous, roseaux et nénuphars ; en couronne autour du centre
  const r = (i: number, k: number) => h2(i, k, 77), hero: G[] = [], inked: G[] = [], poses: Pose[] = [], M = !!v.objets, nen: E.Nenuphar[] = [], voiles: [number, number, number][] = [];
  /** Bambous et roseaux devant le centre de chaque case (côté caméra) : rendus transparents quand un pion est dans la case. */
  const fronts = new Map<string, THREE.Mesh>();
  /** Troncs, fougères, iris (Meshy, Hervé 20/12/2026) dans une case : petits (à l'échelle de la case), jamais au centre ni devant lui
   *  (côté caméra), pour ne pas cacher le pion ; liste de [objet, nombre, hauteur, écart de hauteur]. */
  const flore = (ci: number, c: { x: number; z: number }, l: [Flore | 'roseaux', number, number, number][]) => {
    let j = 0; const places = Math.max(4, l.reduce((s, x) => s + x[1], 0)); // tout au fond de la case, jamais devant le pion
    for (const [k, n, h0, dh] of l) for (let i = 0; i < n; i++, j++) {
      const a = Math.PI * (0.08 + 0.84 * (j + 0.5 + (r(ci, 180 + j) - 0.5) * 0.6) / places), rr = 0.6 + r(ci, 190 + j) * 0.2;
      const x = c.x + Math.cos(a) * rr * SX, z = c.z - Math.sin(a) * rr * 0.9, h = h0 + r(ci, 200 + j) * dh;
      poses.push({ k, x, y: hf(x, z) - (k === 'tronc' || k === 'flotte' ? h * 0.2 : 0.02), z, h, rot: (k === 'tronc' || k === 'flotte' ? 0.3 : 0) + r(ci, 210 + j) * (k === 'tronc' || k === 'flotte' ? 0.8 : 6.28) });
    }
  };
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
        if (M) break; // objets modélisés : vraies petites pierres ci-dessous, plus de rochers à facettes (Hervé, 22/12/2026)
        const a = Math.PI * (0.1 + 0.8 * (i + r(ci, i)) / 4), rr = 0.7 + r(ci, i + 9) * 0.2, x = c.x + Math.cos(a) * rr * SX, z = c.z - Math.sin(a) * rr;
        inked.push(E.rock(x, hf(x, z) - 0.06, z, 0.26 + r(ci, i + 11) * 0.08, ci * 10 + i, 1.5 + r(ci, i + 3) * 0.8)); }
      for (let i = 0; i < 6; i++) { const a = r(ci, i + 20) * 6.28, rr = 0.6 + r(ci, i + 30) * (M ? 0.18 : 0.45), x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        if (M) { // au fond de la case seulement : jamais devant le pion
          const zb = c.z - Math.abs(Math.sin(a) * rr) - 0.05, k: ObjetKey = 'rochers-petit', h = 0.12 + r(ci, i + 40) * 0.12; // une seule sorte, tournée et étirée : moins d'appels de dessin
          poses.push({ k, x, y: hf(x, zb) - h * 0.2, z: zb, h, rot: r(ci, i + 44) * 6.28, sx: 0.75 + r(ci, i + 45) * 0.5, sz: 0.75 + r(ci, i + 46) * 0.5 }); continue; }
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
      if (M) flore(ci, c, [['fougere', 2, 0.32, 0.12], ['tronc', r(ci, 171) < 0.55 ? 1 : 0, 0.22, 0.06]]);
      for (let i = 0; i < 30; i++) { const a = r(ci, i) * 6.28, rr = 0.52 + r(ci, i + 50) * 0.42, x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        if (M && z <= c.z + 0.1 && i % 3) continue; // au fond : les touffes modélisées remplacent la plupart des tiges
        put(z, E.bambooCulm(x, hf(x, z), z, (1.0 + r(ci, i + 60) * 0.7) * (z > c.z + 0.15 ? 0.5 : 1), ci * 40 + i)); } // devant le pion : tiges plus basses
    } else if (c.t === 'riziere') {
      if (M) flore(ci, c, [['iris', 2, 0.4, 0.16], ['roseaux', 1 + Math.floor(r(ci, 174) * 3), 0.42, 0.17], [r(ci, 172) < 0.5 ? 'flotte' : 'souche', r(ci, 173) < 0.6 ? 1 : 0, 0.24, 0.08]]);
      for (let i = 0; i < 26; i++) { const a = r(ci, i) * 6.28, rr = 0.56 + r(ci, i + 50) * 0.42, // plus de roseaux (Hervé, 18/12/2026) ; le centre reste libre pour le pion
        x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        put(z, E.reed(x, Math.max(hf(x, z), WATER_Y - 0.04), z, (0.35 + r(ci, i + 60) * 0.35) * (z > c.z + 0.15 ? 0.7 : 1), ci * 30 + i)); }
      if (v.nen) for (let i = 0; i < 3; i++) { // nénuphars peints d'Hervé : 3 massifs vers le bord de la case, jamais au centre (le pion)
        const a = (i + r(ci, i + 70) * 0.7) * 2.09, rr = 0.46 + r(ci, i + 80) * 0.16;
        nen.push({ x: c.x + Math.cos(a) * rr * SX, y: WATER_Y + 0.006, z: c.z + Math.sin(a) * rr, d: 0.44 + r(ci, i + 90) * 0.16, rot: r(ci, i + 95) * 6.28, i: Math.floor(r(ci, i + 99) * 6) }); }
      else for (let i = 0; i < 4; i++) { const a = r(ci, i + 70) * 6.28, rr = 0.3 + r(ci, i + 80) * 0.35; hero.push(E.lilyPad(c.x + Math.cos(a) * rr * SX, WATER_Y + 0.004, c.z + Math.sin(a) * rr, 0.07 + r(ci, i + 90) * 0.05, ci * 9 + i)); }
      voiles.push([c.x, WATER_Y + 0.12 + r(ci, 5) * 0.1, c.z]);
    }
    if (fb.length) { const fm = new THREE.Mesh(mergeGeometries(fb, false)!, E.inkMat(true)); fm.castShadow = fm.receiveShadow = true; fronts.set(c.q + ',' + c.r, fm); out.add(fm); }
  });
  const brume = E.wisps(voiles, 3); if (brume) out.add(brume);
  if (pousse('iris') && nen.length && v.nen) out.add(E.nenuphars(nen, v.nen));
  if (hero.length || inked.length) { const hm = new THREE.Mesh(mergeGeometries([...hero, ...inked], false)!, E.inkMat()); hm.castShadow = hm.receiveShadow = true; out.add(hm); }
  if (inked.length) out.add(E.inkOutline(mergeGeometries(inked, false)!, 0.016)); // contour à l'encre des rochers et des pins
  { // herbe en touffes (pas au centre des cases), brume au loin
    const minX = Math.min(...xs) - 4, maxX = Math.max(...xs) + 4, minZ = Math.min(...zs) - 3, maxZ = Math.max(...zs) + 3;
    out.add(E.grass(6000, rr => { const x = minX + rr() * (maxX - minX), z = minZ + rr() * (maxZ - minZ), f = info(x, z);
      if (f.dmin > (v.fondu ? FADE[0] + 0.4 : 3.4) || f.dmin < 0.42 || f.marsh > 0.5 || f.mount > 0.45 || f.bam > 0.6 || f.h < WATER_Y + 0.02) return null;
      return [x, f.h - 0.01, z, f.dmin > 1.2 ? 1.25 : 1]; }, 11, T?.herbes));
    if (v.herbes !== false) out.add(E.tallGrass(14000, rr => { // herbes hautes au vent : partout sur les plaines, et la prairie autour
      const x = minX + rr() * (maxX - minX), z = minZ + rr() * (maxZ - minZ), f = info(x, z);
      if (f.marsh > 0.2 || f.mount > 0.2 || f.bam > 0.25 || f.h < WATER_Y + 0.02) return null;
      // case qui contient le point : la plus proche une fois l'étirement en largeur retiré (les hexagones sont étirés)
      let nc = cells[0], nd = 99; for (const c of cells) { const d = Math.hypot((x - c.x) / SX, z - c.z); if (d < nd) { nd = d; nc = c; } }
      const inBoard = nd <= 0.95;
      if (inBoard && nc.t !== 'plaine') return null;
      const lx = (x - nc.x) / SX, lz = z - nc.z, rr0 = Math.hypot(lx, lz);
      if (inBoard) { // toute la tuile, centre compris (Hervé, 20/12/2026) ; un fin passage reste libre sur les traits des cases
        let e = 0; for (let k = 0; k < 6; k++) e = Math.max(e, lx * Math.cos(k * Math.PI / 3) + lz * Math.sin(k * Math.PI / 3));
        if (0.866 - e < 0.045) return null;
        return [x, f.h - 0.01, z, 0.25 * (0.85 + 0.15 * smooth(0, 0.5, rr0))];
      }
      if (f.dmin > FADE[1] || rr() < smooth(1.4, v.fondu ? FADE[0] + 0.3 : 3.2, f.dmin)) return null;
      return [x, f.h - 0.01, z, 0.3];
    }, 13, T?.herbes, v.fondu ? undefined : { count: 2600, seed: 29, tones: T?.herbes || [...E.SECHE.slice(0, 2), ...E.VERTE.slice(0, 1)],
      // prairie autour du champ : touffes en massifs, de plus en plus rares (en plein jour, sans brume, le sol nu se voyait ; Hervé, 22/12/2026)
      place: rr => { const x = minX - 5 + rr() * (maxX - minX + 10), z = minZ - 4 + rr() * (maxZ - minZ + 5), f = info(x, z);
        if (f.dmin < 1.5 || vnoise(x * 0.6, z * 0.6, 83) < 0.6 || rr() < smooth(1.5, 6.5, f.dmin)) return null;
        return [x, f.h - 0.02, z, 0.17 + rr() * 0.12]; } }));
    const fog = E.fogLayers(cx, cz, (Math.max(...xs) - Math.min(...xs)) / 2 + 1.3, (Math.max(...zs) - Math.min(...zs)) / 2 + 1.2, W, D, v.fondu ? [0.5, 1.1] : [0.5, 1.1, 1.8]); out.add(fog); // avec le fond peint : brume plus légère, la peinture se voit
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
  if (gm) { gm.renderOrder = 2; gm.name = 'grille'; out.add(gm); }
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
/** Arène du terrain (demande d'Hervé le 20/12/2026 : tuiles et décor extérieur propres à chaque terrain).
 *  style « dalles » : chaque case est une dalle du terrain (pierre grise et cailloux en colline, pierres mouillées à fleur d'eau au marais,
 *  terre sombre et feuilles mortes en bambouseraie, mottes d'herbe en plaine), joints creusés entre elles ;
 *  « sol » : sol continu du terrain, grille en filigrane ; « avant » : l'arène d'avant (sol neutre, rien autour).
 *  Autour : pentes rocheuses et pins (colline), eau, roseaux et nénuphars (marais), forêt de bambous (bambouseraie), herbes hautes (plaine) ;
 *  puis le sol se perd dans la brume sur le fond peint (fondu). Les objets modélisés à poser sont rendus dans userData.poses. */
export interface NatureArenaOpts { style?: 'dalles' | 'sol' | 'avant'; fondu?: boolean; herbes?: boolean;
  /** Sols photographiés du terrain (Poly Haven, CC0 ; textures choisies par Hervé le 20/12/2026), mêlés en 2 ou 3 zones ;
   *  variante : tirage de la version (zones, sol dominant) propre à chaque combat. */
  sol?: { couches: SolCouche[]; variante?: number };
  /** Écorce photographiée des troncs tombés du marais (Poly Haven, CC0). */
  ecorce?: SolCouche;
  /** Nénuphars peints (image Gemini d'Hervé, 20/12/2026), à plat sur l'eau du marais ; sans elle, ceux du code. */
  nen?: THREE.Texture;
  /** Eau vivante du marais (essais du 21/12/2026, ?eau=A|B) : style et carte des vagues ; sans elle, l'eau d'avant. */
  eau?: { style: 'A' | 'B'; vagues: THREE.Texture; soleil?: THREE.Vector3; fond?: THREE.Color } }
export interface SolCouche { map: THREE.Texture; normal?: THREE.Texture }
/** Sols peints (src/assets/sols, LISEZMOI) : noms des fichiers. */
export type SolNom = 'peint-roche' | 'peint-prairie' | 'peint-feuilles' | 'peint-vase';
/** Sols peints au style des objets (images Gemini d'Hervé, 20/12/2026 : roche, prairie, feuilles de bambou, vase), par défaut.
 *  Un seul sol par terrain, sans mélange (Hervé, 20/12/2026 : mêler des terrains différents n'a pas de sens). */
/** Répétitions du sol sur l'arène (13 par défaut) : feuilles de bambou plus petites (Hervé, 20/12/2026 : pas trop grosses). */
export const SOL_REPEAT: Partial<Record<SolNom, number>> = { 'peint-feuilles': 15 };
/** Couleur moyenne de chaque sol : posée tout de suite, en attendant l'image (Hervé, 21/12/2026 : sol noir une ou deux secondes au chargement de l'arène). */
export const SOL_MOYENNE: Record<string, string> = {
  'peint-feuilles-hiver': '#5b5143', 'peint-prairie-automne': '#867258', 'peint-prairie-hiver': '#b6b7b2', 'peint-prairie-printemps': '#9f9e72', 'peint-roche-hiver': '#a8a79e', 'peint-vase-hiver': '#60594d', // saisons
  'peint-feuilles': '#423829',
  'peint-prairie': '#a79766', 'peint-roche': '#a09d91', 'peint-vase': '#564e3f',
};
export const solRepeat = (nom: string) => SOL_REPEAT[nom as SolNom] ?? 13;
export const SOL_PEINT: Record<TerrainKey, SolNom[][]> = {
  colline: [['peint-roche', 'peint-roche', 'peint-roche']], riziere: [['peint-vase', 'peint-vase', 'peint-vase']],
  bambou: [['peint-feuilles', 'peint-feuilles', 'peint-feuilles']], plaine: [['peint-prairie', 'peint-prairie', 'peint-prairie']],
};
/** Version du sol d'un combat : tirée de sa disposition (obstacles), la même tant que dure le combat. */
export function solVersion(terrain: TerrainKey, cle: string) {
  let h = 2166136261; for (let i = 0; i < cle.length; i++) { h ^= cle.charCodeAt(i); h = Math.imul(h, 16777619); }
  h >>>= 0; const vs = SOL_PEINT[terrain];
  return { index: h % vs.length, noms: vs[h % vs.length], variante: (h >>> 8) % 997 };
}
/** Poids des sols en un point : 1er partout, 2e en grandes plaques, 3e en taches (une zone sur trois à peu près). */
export function solPoids(x: number, z: number, variante = 0): [number, number, number] {
  const o = variante * 7.31, n1 = vnoise(x * 0.32 + o, z * 0.32 - o, 91), n2 = vnoise(x * 0.55 - o, z * 0.55 + o, 92);
  return [1, smooth(0.5, 0.64, n1) * 1.6, smooth(0.6, 0.72, n2) * 1.9]; // 2e sol sur un quart à un tiers de la grille : le sol du terrain domine
}
/** Vaguelettes de l'eau du marais : carte de relief faite de sinus (se répète sans couture), calculée une fois. */
let ripples: THREE.DataTexture | null = null;
function rippleTex() {
  if (ripples) return ripples;
  const N = 128, d = new Uint8Array(N * N * 4), T = Math.PI * 2 / N;
  const hgt = (x: number, y: number) => Math.sin(x * T * 3 + Math.sin(y * T * 2) * 1.5) + 0.6 * Math.sin(y * T * 5 + Math.cos(x * T * 3) * 2) + 0.35 * Math.sin((x + y) * T * 9);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1), n = new THREE.Vector3(-dx, -dy, 2.5).normalize(), i = (y * N + x) * 4;
    d[i] = (n.x * 0.5 + 0.5) * 255; d[i + 1] = (n.y * 0.5 + 0.5) * 255; d[i + 2] = (n.z * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  ripples = new THREE.DataTexture(d, N, N); ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping; ripples.repeat.set(9, 9); ripples.needsUpdate = true;
  return ripples;
}
/** Eau du marais sur sol photographié (Hervé, 20/12/2026 : de la vraie eau) : claire sur les cases (on voit la vase), plus sombre et
 *  plus profonde autour, bords irréguliers, vaguelettes qui accrochent la lumière. */
function eauMarais(ex: number, ez: number, big: number, Y: number, dEdge: (x: number, z: number) => number, vive?: NatureArenaOpts['eau']) {
  if (vive) return eauMaraisVive(ex, ez, big, Y, dEdge, vive);
  const geo = new THREE.PlaneGeometry(ex * big * 2.2, ez * big * 2.2, 110, 80).rotateX(-Math.PI / 2).translate(0, Y + 0.005, 0);
  const pos = geo.attributes.position, ca = new Float32Array(pos.count * 4), sh = new THREE.Color(0x5d6f6c), deep = new THREE.Color(0x34484b), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z / ez, x / ex), k = big + (vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 65) - 0.5) * 0.3;
    const r = Math.hypot(x / ex, z / ez), d = dEdge(x, z), dp = smooth(-0.2, 1.4, d);
    c.copy(sh).lerp(deep, dp * (0.7 + vnoise(x * 0.8, z * 0.8, 66) * 0.3));
    ca[i * 4] = c.r; ca[i * 4 + 1] = c.g; ca[i * 4 + 2] = c.b; ca[i * 4 + 3] = (0.36 + dp * 0.52) * (1 - smooth(k - 0.08, k, r));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(ca, 4));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.07, metalness: 0.2, normalMap: rippleTex(), normalScale: new THREE.Vector2(0.6, 0.6) });
  const w = new THREE.Mesh(geo, m); w.name = 'eau'; w.receiveShadow = true; return w;
}
/** Même nappe (couleurs, bords, profondeur), dessinée par l'eau vivante d'eau3d.ts : plan non tourné, z du monde = −y. */
function eauMaraisVive(ex: number, ez: number, big: number, Y: number, dEdge: (x: number, z: number) => number, vive: NonNullable<NatureArenaOpts['eau']>) {
  const geo = new THREE.PlaneGeometry(ex * big * 2.2, ez * big * 2.2, 110, 80);
  const pos = geo.attributes.position, ca = new Float32Array(pos.count * 4), pr = new Float32Array(pos.count), sh = new THREE.Color(0x5d6f6c), deep = new THREE.Color(0x2c3f43), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = -pos.getY(i), a = Math.atan2(z / ez, x / ex), k = big + (vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 65) - 0.5) * 0.3;
    const r = Math.hypot(x / ex, z / ez), d = dEdge(x, z), dp = smooth(-0.2, 1.4, d);
    c.copy(sh).lerp(deep, dp * (0.7 + vnoise(x * 0.8, z * 0.8, 66) * 0.3));
    ca[i * 4] = c.r; ca[i * 4 + 1] = c.g; ca[i * 4 + 2] = c.b; ca[i * 4 + 3] = (0.3 + dp * 0.55) * (1 - smooth(k - 0.08, k, r)); pr[i] = dp;
  }
  geo.setAttribute('aEau', new THREE.BufferAttribute(ca, 4)); geo.setAttribute('aProf', new THREE.BufferAttribute(pr, 1));
  return eauVivante(geo, Y + 0.005, vive.style, vive.vagues, vive.soleil, vive.fond);
}
/** Sol photographié mêlant 3 textures : poids par sommet (attribut « splat »), transitions affinées par la clarté des photos
 *  (les cailloux et les pierres passent devant la terre), relief mêlé de la même façon. */
function solMelange(c: SolCouche[]) {
  const [a, b = a, d = b] = c;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: a.map, normalMap: a.normal || null, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1, metalness: 0 });
  m.name = 'solPhoto';
  const nb = a.normal && b.normal && d.normal;
  m.onBeforeCompile = sh => {
    sh.uniforms.map2 = { value: b.map }; sh.uniforms.map3 = { value: d.map };
    if (nb) { sh.uniforms.nor2 = { value: b.normal }; sh.uniforms.nor3 = { value: d.normal }; }
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 splat;\nvarying vec3 vSplat;\nvoid main() {\n vSplat = splat;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform sampler2D map2;\nuniform sampler2D map3;\n' + (nb ? 'uniform sampler2D nor2;\nuniform sampler2D nor3;\n' : '') + 'varying vec3 vSplat;\nvoid main() {\n vec3 sW = vec3(1.0, 0.0, 0.0);')
      .replace('#include <map_fragment>', `
        vec4 t1 = texture2D(map, vMapUv), t2 = texture2D(map2, vMapUv * 0.83 + vec2(0.37, 0.11)), t3 = texture2D(map3, vMapUv * 1.17 + vec2(0.71, 0.53));
        vec3 lum = vec3(dot(t1.rgb, vec3(0.3, 0.59, 0.11)), dot(t2.rgb, vec3(0.3, 0.59, 0.11)), dot(t3.rgb, vec3(0.3, 0.59, 0.11)));
        sW = pow(max(vSplat * (0.45 + lum * 1.6), vec3(0.0)), vec3(6.0)); sW /= (sW.x + sW.y + sW.z + 1e-6);
        diffuseColor *= t1 * sW.x + t2 * sW.y + t3 * sW.z;`);
    if (nb) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(
      'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz',
      'vec3 mapN = (texture2D( normalMap, vNormalMapUv ).xyz * sW.x + texture2D( nor2, vNormalMapUv * 0.83 + vec2(0.37, 0.11) ).xyz * sW.y + texture2D( nor3, vNormalMapUv * 1.17 + vec2(0.71, 0.53) ).xyz * sW.z)'));
  };
  m.customProgramCacheKey = () => 'solMelange' + (nb ? 'N' : '');
  return m;
}
/** Arbres autour de l'arène, propres à chaque combat (Hervé, 22/12/2026 : plus quatre arbres systématiques, un par coin) : 2 à 6 arbres,
 *  seuls ou en bosquets serrés, à des distances inégales, sur les côtés et au fond ; jamais sur les cases ni devant. */
export function bosquets(terrain: 'plaine' | 'colline', hx: number, hz: number, variante: number): Pose[] {
  let n = 0; const r = () => h2(variante * 13 + 7, n++, 57), s = saisonOn();
  // sorte, hauteur, largeur à laisser libre à côté des cases (par rapport à la hauteur)
  const sortes: [ObjetKey, number, number][] = terrain === 'colline' ? [['pin', 1.8, 0.68], ['pin3', 2.4, 0.46], ['pin2', 2.3, 0.46]]
    : s === 'printemps' ? [['arbre', 2.4, 0.62], ['cerisier', 2.3, 0.55]] : s === 'hiver' ? [['arbre', 2.4, 0.62], ['saule', 2.3, 0.62]] : [['arbre', 2.4, 0.62]];
  const total = 2 + Math.floor(r() * 5), out: Pose[] = [], libre = (x: number, z: number, d: number) => Math.max(Math.abs(x) - hx, -z - hz) >= d && z < hz - 0.7;
  const poser = (x: number, z: number, k: ObjetKey, h: number, place: number, ecart: number) => {
    if (!libre(x, z, Math.max(0.7, place * h)) || Math.abs(x) > hx + 2.6 || z < -hz - 2 || out.some(p => Math.hypot(p.x - x, p.z - z) < ecart)) return false;
    out.push({ k, x, y: 0, z, h, rot: r() * 6.28, sx: 0.9 + r() * 0.2, sz: 0.9 + r() * 0.2 }); return true; };
  let cote = r() < 0.5 ? -1 : 1;
  for (let essai = 0; essai < 60 && out.length < total; essai++) {
    const [k, h0, place] = sortes[Math.floor(r() * sortes.length)], h = h0 * (0.8 + r() * 0.3), fond = r() < 0.15 && out.length > 0; // le premier toujours sur un côté, bien visible
    const x = fond ? (r() - 0.5) * 2 * hx : cote * (hx + place * h + r() * 0.5), z = fond ? -hz - place * h - r() * 0.4 : -hz + (out.length ? 0.3 : 1.2) + r() * (2 * hz - (out.length ? 1.1 : 2.2));
    if (!poser(x, z, k, h, place, 2)) continue;
    if (r() < 0.7) cote = -cote; // le plus souvent de l'autre côté, mais pas toujours
    for (let i = Math.floor(r() * 3), t = 0; i > 0 && t < 14 && out.length < total; t++) { // compagnons serrés, plus petits
      const a = r() * 6.28, d = h * (0.3 + r() * 0.3); if (poser(x + Math.cos(a) * d, z + Math.sin(a) * d, r() < 0.7 ? k : sortes[Math.floor(r() * sortes.length)][0], h * (0.55 + r() * 0.35), place, 0.6)) i--; }
  }
  return out;
}

export function natureArena(ex: number, ez: number, terrain: TerrainKey, o: NatureArenaOpts = {}) {
  const hx = ex / 2, hz = ez / 2, out = new THREE.Group(); out.name = 'natureArena';
  const style = o.style || 'avant', themed = style !== 'avant', dal = style === 'dalles';
  const wet = terrain === 'riziere', Y = ARENA_TOP, poses: Pose[] = []; out.userData.poses = poses;
  const R = (i: number, k: number) => h2(i, k, 31);
  /** distance au bord de la grille (négative dedans) */
  const dEdge = (x: number, z: number) => Math.max(Math.abs(x) - hx, Math.abs(z) - hz);
  const hf = (x: number, z: number) => {
    const d = dEdge(x, z);
    let h = Y + (vnoise(x * 1.6, z * 1.6) - 0.5) * 0.03 * smooth(-0.3, 0.2, d);
    if (wet) h -= 0.05;
    if (dal && d < 0.05) h -= wet ? 0.03 : 0.035; // joints creusés entre les dalles
    h += smooth(0.5, 6, d) * (vnoise(x * 0.2, z * 0.2, 4) * 1.2 - 0.3);
    if (terrain === 'colline') h += themed ? smooth(0.35, 2.6, d) * (0.5 + vnoise(x * 0.6, z * 0.6, 8) * 2.2) : smooth(0.8, 4, d) * vnoise(x * 0.5, z * 0.5, 8) * 1.4; // la montagne monte autour
    if (themed && wet) h -= smooth(0.2, 1.2, d) * 0.12; // l'eau s'étend autour
    return h;
  };
  const C = {
    plaine: [COL.meadow, COL.meadow2], bambou: [new THREE.Color(0x4f553a), new THREE.Color(0x5e5738)], colline: [new THREE.Color(0x8e8b84), new THREE.Color(0x77746d)], riziere: [COL.mud, COL.shore],
  }[terrain];
  const base = themed ? C[0] : { plaine: COL.meadow, bambou: COL.bambooFloor, colline: COL.rock, riziere: COL.mud }[terrain];
  const fade = (x: number, z: number) => o.fondu ? 1 - smooth(2.4, 4.2, dEdge(x, z) + (vnoise(x * 0.7, z * 0.7, 71) - 0.5) * 1.2) : 1;
  const S = 40, geo = new THREE.PlaneGeometry(S, S, 220, 220); geo.rotateX(-Math.PI / 2);
  const CS = o.fondu ? 4 : 3, pos = geo.attributes.position, ca = new Float32Array(pos.count * CS), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = hf(x, z); pos.setY(i, h);
    const d = dEdge(x, z);
    if (themed && o.sol) { // sol photographié : la couleur ne fait que le nuancer (plaques plus sombres ou plus claires, bords assombris)
      const v0 = 0.82 + vnoise(x * 0.9, z * 0.9, 6) * 0.3;
      tmp.setRGB(v0, v0, v0);
      if (terrain === 'colline') tmp.multiply(new THREE.Color(1, 1, 1).lerp(new THREE.Color(0.78, 0.86, 0.66), smooth(0.45, 0.8, vnoise(x * 0.7, z * 0.7, 12)) * smooth(0.4, 1.6, d))); // mousse sur les pentes
      tmp.multiplyScalar(1 - smooth(0.5, 4, d) * 0.25);
    } else if (themed) {
      tmp.copy(C[0]).lerp(C[1], vnoise(x * 1.3, z * 1.3, 6));
      if (terrain === 'colline') tmp.lerp(COL.wild, smooth(0.3, 0.9, vnoise(x * 0.9, z * 0.9, 12)) * smooth(0.6, 2, d) * 0.5); // un peu d'herbe rase sur les pentes
      else if (terrain === 'plaine') tmp.lerp(COL.wild, smooth(0, 3, d) * 0.5);
      else if (terrain === 'bambou') tmp.lerp(new THREE.Color(0x3d4630), smooth(0, 2, d) * 0.6);
      else tmp.lerp(COL.mud, smooth(-0.5, 1, d));
    } else tmp.copy(base).lerp(terrain === 'colline' ? COL.rock2 : COL.meadow2, vnoise(x, z, 6) * 0.5).lerp(COL.wild, smooth(0, 3, d) * 0.6);
    if (!(themed && o.sol)) E.inkGround(tmp);
    const k = 0.92 + vnoise(x * 4, z * 4, 9) * 0.16; ca[i * CS] = tmp.r * k; ca[i * CS + 1] = tmp.g * k; ca[i * CS + 2] = tmp.b * k;
    if (CS === 4) ca[i * 4 + 3] = fade(x, z);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(ca, CS)); geo.computeVertexNormals();
  let gmat: THREE.Material = E.groundMat(S / 2.2, S / 2.2);
  if (themed && o.sol) { // une répétition de la photo tous les 3 cases environ, décalée des cases (le motif ne revient pas à chaque case) ; relief léger qui accroche la lumière rasante
    const sp = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) sp.set(solPoids(pos.getX(i), pos.getZ(i), o.sol.variante), i * 3);
    geo.setAttribute('splat', new THREE.BufferAttribute(sp, 3));
    gmat = solMelange(o.sol.couches);
  }
  const g = new THREE.Mesh(geo, gmat); g.receiveShadow = true; g.name = 'natureGround'; out.add(g);
  if (CS === 4) { (g.material as THREE.Material).transparent = true; g.renderOrder = -1; }
  if (wet) { // nappe d'eau aux bords irréguliers (pas une ellipse) ; plus grande autour de l'arène du marais
    const sh = new THREE.Shape(), big = themed ? 1.55 : 0.82; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, k = big + (vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 65) - 0.5) * 0.3, px = Math.cos(a) * ex * k, pz = Math.sin(a) * ez * k; i ? sh.lineTo(px, pz) : sh.moveTo(px, pz); }
    if (themed && o.sol) out.add(eauMarais(ex, ez, big, Y, dEdge, o.eau)); else {
    const w = new THREE.Mesh(new THREE.ShapeGeometry(sh, 2).rotateX(-Math.PI / 2).translate(0, Y + (dal ? -0.012 : 0.005), 0), new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp(), transparent: true, opacity: o.sol ? 0.42 : themed ? 0.72 : 0.6 })); w.receiveShadow = true; out.add(w); } }

  // dalles : une par case, bords un peu irréguliers, teinte propre au terrain
  if (dal) {
    const tiles: G[] = [], bits: G[] = [], inked: G[] = [];
    const tc = { colline: [0x9a978f, 0x86837b], riziere: [0x6f7466, 0x5d6356], bambou: [0x5c5440, 0x4e4836], plaine: [0x8e9461, 0x7f8756] }[terrain];
    for (let i = 0; i < Math.round(ex); i++) for (let j = 0; j < Math.round(ez); j++) {
      const cx = -hx + i + 0.5, cz = -hz + j + 0.5, s = new THREE.Shape(), id = i * 31 + j;
      for (let k = 0; k < 8; k++) { const a = Math.PI / 4 + k * Math.PI / 4, cr = k % 2 === 0, rr = (cr ? 0.455 * Math.SQRT2 * 0.93 : 0.455) + (R(id, k) - 0.5) * 0.04;
        const px = Math.cos(a) * rr, pz = Math.sin(a) * rr; k ? s.lineTo(px, pz) : s.moveTo(px, pz); }
      const th = wet ? 0.05 : 0.06, t = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 1, steps: 1 });
      t.rotateX(-Math.PI / 2); t.translate(cx, Y - th - 0.015, cz); // dessus de la dalle à la hauteur des pions
      const col = new THREE.Color(tc[(i + j) % 2]).multiplyScalar(0.92 + R(id, 9) * 0.16);
      tiles.push(colorize(t.index ? t.toNonIndexed() : t, col));
      if (terrain === 'colline') for (let k = 0; k < 2 + Math.floor(R(id, 11) * 2); k++) { // cailloux aux coins, jamais au centre
        const a = Math.PI / 4 + Math.floor(R(id, 20 + k) * 4) * Math.PI / 2 + (R(id, 30 + k) - 0.5) * 0.5, rr = 0.34 + R(id, 40 + k) * 0.08;
        inked.push(E.rock(cx + Math.cos(a) * rr, Y - 0.02, cz + Math.sin(a) * rr, 0.035 + R(id, 50 + k) * 0.03, id * 7 + k, 0.8)); }
      if (terrain === 'bambou') for (let k = 0; k < 6; k++) { // feuilles de bambou tombées
        const a = R(id, 60 + k) * 6.28, rr = 0.12 + R(id, 70 + k) * 0.3, L = 0.09 + R(id, 80 + k) * 0.05;
        bits.push(colorize(new THREE.PlaneGeometry(L, L * 0.22).rotateX(-Math.PI / 2).rotateY(R(id, 90 + k) * 6.28).translate(cx + Math.cos(a) * rr, Y + 0.003, cz + Math.sin(a) * rr), new THREE.Color([0x9b8a55, 0x7d7a4a, 0xa8925c][k % 3]))); }
      if (terrain === 'riziere' && R(id, 12) > 0.6) { const a = R(id, 13) * 6.28; bits.push(E.lilyPad(cx + Math.cos(a) * 0.5, Y - 0.008, cz + Math.sin(a) * 0.5, 0.06 + R(id, 14) * 0.03, id)); }
    }
    const tm = new THREE.Mesh(mergeGeometries(tiles, false)!, E.inkMat()); tm.receiveShadow = true; tm.castShadow = false; tm.name = 'dalles'; out.add(tm);
    if (bits.length) { const m = new THREE.Mesh(mergeGeometries(bits, false)!, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: E.toonRamp(), side: THREE.DoubleSide })); m.receiveShadow = true; out.add(m); }
    if (inked.length) { const m = new THREE.Mesh(mergeGeometries(inked, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; out.add(m); out.add(E.inkOutline(mergeGeometries(inked, false)!, 0.008)); }
  } else if (themed && terrain === 'colline' && !o.sol) { // sol continu : cailloux semés (le sol photographié a déjà les siens)
    const inked: G[] = [];
    for (let k = 0; k < 70; k++) { const x = (R(k, 1) - 0.5) * ex, z = (R(k, 2) - 0.5) * ez, fx = x + hx - Math.floor(x + hx) - 0.5, fz = z + hz - Math.floor(z + hz) - 0.5;
      if (Math.hypot(fx, fz) < 0.32) continue; inked.push(E.rock(x, hf(x, z) - 0.015, z, 0.03 + R(k, 3) * 0.035, k, 0.8)); }
    const m = new THREE.Mesh(mergeGeometries(inked, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; out.add(m); out.add(E.inkOutline(mergeGeometries(inked, false)!, 0.008));
  }

  // décor autour de l'arène, propre au terrain (Hervé, 20/12/2026 : « on doit se croire dans une montagne »)
  /** Point au hasard autour de la grille, entre d0 et d1 du bord, plutôt au fond et sur les côtés (le devant reste dégagé pour la vue). */
  const around = (k: number, d0: number, d1: number) => {
    for (let t = 0; t < 12; t++) { const x = (R(k, 100 + t) - 0.5) * (ex + 2 * d1), z = -hz - d1 + R(k, 200 + t) * (ez + d1 + d0 + 0.6), d = dEdge(x, z);
      if (d >= d0 && d <= d1) return { x, z, d }; }
    return null;
  };
  if (themed) {
    if (terrain === 'colline') {
      const inked: G[] = [];
      for (let k = 0; k < 40; k++) { const p = around(k, 0.45, 2.6); if (!p) continue;
        if (peinture()) { // vraies petites pierres à moitié enterrées, à la place des rochers à facettes (Hervé, 22/12/2026)
          const rk = PETITES[k % PETITES.length], h = (0.16 + R(k, 3) * 0.22 * (0.6 + p.d * 0.4)) * (rk === 'dresse-petit' ? 1.7 : rk === 'falaise-petit' ? 1.25 : 1.05);
          poses.push({ k: rk, x: p.x, y: hf(p.x, p.z) - h * (0.15 + R(k, 21) * 0.2), z: p.z, h, rot: R(k, 22) * 6.28, sx: 0.85 + R(k, 23) * 0.4, sz: 0.85 + R(k, 24) * 0.4 }); continue; }
        inked.push(E.rock(p.x, hf(p.x, p.z) - 0.06, p.z, 0.16 + R(k, 3) * 0.22 * (0.6 + p.d * 0.4), 300 + k, 1.2 + R(k, 4) * 0.8)); }
      if (inked.length) { const m = new THREE.Mesh(mergeGeometries(inked, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; out.add(m); out.add(E.inkOutline(mergeGeometries(inked, false)!, 0.014)); }
      for (let k = 0; k < 16; k++) { const p = around(k + 50, 0.7, 2.8); if (!p) continue; const rk = ROCHES[k % ROCHES.length], t = rocheTaille(rk, R(k, 5), R(k, 6), R(k, 7), 1.5 + p.d * 0.3);
        poses.push({ k: rk, x: p.x, y: hf(p.x, p.z) - 0.08 - R(k, 8) * 0.2 * t.h, z: p.z, h: t.h, rot: R(k, 9) * 6.28, sx: t.sx, sz: t.sz }); }
      for (let k = 0; k < (peinture() ? 0 : 7); k++) { const p = around(k + 90, 1.0, 2.8); if (!p) continue; const pk = PINS[k % PINS.length];
        poses.push({ k: pk, x: p.x, y: hf(p.x, p.z) - 0.08, z: p.z, h: (1.0 + R(k, 10) * 0.5) * PIN_H[pk], rot: (R(k, 11) < 0.5 ? 0 : Math.PI) + (R(k, 12) - 0.5) * 2 * PIN_ROT, sx: 0.9, sz: 0.9 }); }
    } else if (terrain === 'bambou') { // forêt de bambous serrée autour
      const cul: G[] = [];
      for (let k = 0; k < 26; k++) { const p = around(k + 400, 0.55, 2.6); if (!p) continue; poses.push({ k: 'bambou-loin', x: p.x, y: hf(p.x, p.z) - 0.02, z: p.z, h: 1.3 + R(k, 13) * 0.6, rot: R(k, 14) * 6.28, sansTrait: true }); }
      for (let k = 0; k < 170; k++) { const p = around(k + 500, 0.35, 2.4); if (!p) continue; cul.push(E.bambooCulm(p.x, hf(p.x, p.z), p.z, (0.9 + R(k, 15) * 1.1) * (p.z > hz ? 0.45 : 1), 700 + k)); }
      // la forêt continue jusque dans les coins de l'écran, devant compris (Hervé, 20/12/2026) : bosquets serrés aux quatre coins
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 70; k++) {
        const id = k + (sx > 0 ? 100 : 0) + (sz > 0 ? 200 : 0), x = sx * (hx + 0.3 + R(id, 81) * 3.6), z = sz * (hz - 1.2 + R(id, 82) * 3.8);
        if (dEdge(x, z) < 0.3) continue; const front = sz > 0;
        if (k < 7) poses.push({ k: 'bambou-loin', x, y: hf(x, z) - 0.02, z, h: (1.2 + R(id, 83) * 0.5) * (front ? 0.8 : 1), rot: R(id, 84) * 6.28, sansTrait: true });
        else cul.push(E.bambooCulm(x, hf(x, z), z, (0.9 + R(id, 85) * 1.0) * (front ? 0.8 : 1), 1900 + id));
      }
      const m = new THREE.Mesh(mergeGeometries(cul, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; out.add(m);
    } else if (terrain === 'plaine' && o.herbes !== false) {
      out.add(E.tallGrass(5000, rr => { const x = (rr() - 0.5) * (ex + 7), z = (rr() - 0.5) * (ez + 7), d = dEdge(x, z); if (d < 0.12 || d > 3.2 || rr() > fade(x, z)) return null; return [x, hf(x, z) - 0.01, z, z > hz ? 0.22 : 0.32]; }, 17));
      // plus de pins autour de l'arène de plaine (Hervé, 20/12/2026) : troncs couchés et rochers à la place, plus bas
    }
  }
  if (themed && peinture()) { // massifs Meshy d'Hervé (20/12/2026) autour de la grille : susuki (plaine, colline), fougères (bambouseraie, colline)
    const v = o.sol?.variante || 0, put = (k: 'susuki' | 'fougere' | 'buisson' | 'herbes', n: number, seed: number, h0: number, dh: number, d0 = 0.3, d1 = 2.4) => {
      for (let i = 0; i < n; i++) { const p = around(i + seed + v, d0, d1); if (!p) continue; poses.push({ k, x: p.x, y: hf(p.x, p.z) - 0.03, z: p.z, h: (h0 + R(i, seed % 97) * dh) * (p.z > hz ? 0.7 : 1), rot: R(i + v, seed % 89) * 6.28 }); } };
    if (terrain === 'plaine' || terrain === 'colline') {
      const arbres = bosquets(terrain, hx, hz, v); // les gros rochers s'écartent : ils cachaient les pins de la colline
      for (let i = poses.length - 1; i >= 0; i--) if (isRoche(poses[i].k) && arbres.some(a => Math.hypot(a.x - poses[i].x, a.z - poses[i].z) < 1.2)) poses.splice(i, 1);
      poses.push(...arbres.map(p => ({ ...p, y: hf(p.x, p.z) - 0.04 }))); }
    if (terrain === 'plaine') put('susuki', 14, 1900, 0.5, 0.3);
    // buissons et herbes hautes du catalogue (Hervé, 22/12/2026), autour de la grille ; en hiver, le susuki est déjà fait de ces herbes
    if (terrain === 'plaine') { put('buisson', 6, 3000, 0.42, 0.25, 0.4, 2.4); if (saisonOn() !== 'hiver') put('herbes', 6, 3050, 0.36, 0.16, 0.35, 2.2); }
    if (terrain === 'colline') put('buisson', 5, 3100, 0.36, 0.2, 0.4, 2.2);
    if (terrain === 'bambou') put('buisson', 4, 3150, 0.34, 0.16, 0.3, 1.2);
    if (terrain === 'colline') { put('susuki', 7, 1950, 0.4, 0.25, 0.4, 2.0); put('fougere', 6, 2000, 0.25, 0.15, 0.3, 1.6); }
    if (terrain === 'bambou') put('fougere', 16, 2050, 0.28, 0.17, 0.25, 2.0);
    // bois mort et rochers (Hervé, 20/12/2026) : souches et troncs couchés sur la colline, rochers et troncs couchés dans la bambouseraie
    const bois = (n: number, seed: number) => { for (let i = 0; i < n; i++) { const p = around(i + seed + v, 0.35, 2.2); if (!p) continue; const kind = i % 2 ? 'souche' : 'tronc';
      const h = kind === 'souche' ? 0.3 + R(i, 61) * 0.16 : 0.26 + R(i, 62) * 0.1; poses.push({ k: kind, x: p.x, y: hf(p.x, p.z) - (kind === 'souche' ? 0.03 : h * 0.15), z: p.z, h, rot: R(i + v, 63) * 6.28 }); } };
    if (terrain === 'colline') { bois(5, 2100); // plus quelques troncs couchés (Hervé, 20/12/2026)
      for (let i = 0; i < 4; i++) { const p = around(i + 2600 + v, 0.4, 2.2); if (!p) continue; const h = 0.26 + R(i, 68) * 0.1;
        poses.push({ k: 'tronc', x: p.x, y: hf(p.x, p.z) - h * 0.15, z: p.z, h, rot: R(i + v, 69) * 6.28 }); } }
    // branches au sol d'Hervé (20/12/2026, couchées à plat) : tige de bambou coupée dans la bambouseraie, branche morte ramifiée sur la colline et dans la plaine
    const branches = (k: Branche, n: number, seed: number, l0: number, dl: number) => { for (let i = 0; i < n; i++) { const p = around(i + seed + v, 0.15, 1.9); if (!p) continue;
      const h = (l0 + R(i, seed % 83) * dl) * (p.z > hz ? 0.8 : 1) / BRANCHE_LONG[k]; poses.push({ k, x: p.x, y: hf(p.x, p.z) - h * 0.3, z: p.z, h, rot: R(i + v, seed % 79) * 6.28 }); } };
    if (terrain === 'bambou') branches('tige', 18, 2400, 0.8, 0.6); // davantage (Hervé, 20/12/2026 : très bien, en ajouter)
    if (terrain === 'colline') branches('branche', 6, 2450, 0.8, 0.4);
    if (terrain === 'plaine') branches('branche', 7, 2500, 0.8, 0.4);
    if (terrain === 'plaine') { // Hervé, 20/12/2026 : troncs couchés et rochers dans les herbes, plus de pins
      for (let i = 0; i < 5; i++) { const p = around(i + 2300 + v, 0.4, 2.3); if (!p) continue; const h = 0.26 + R(i, 64) * 0.12;
        poses.push({ k: 'tronc', x: p.x, y: hf(p.x, p.z) - h * 0.15, z: p.z, h, rot: R(i + v, 65) * 6.28 }); }
      for (let i = 0, n = 0; i < 40 && n < 2; i++) { const p = around(i + 2700 + v, 0.4, 1.6); if (!p || p.z > hz - 0.3) continue; n++; const h = 0.3 + R(i, 70) * 0.14; // deux souches (Hervé, 20/12/2026), pas devant (cachées par la barre du bas)
        poses.push({ k: 'souche', x: p.x, y: hf(p.x, p.z) - 0.03, z: p.z, h, rot: R(i + v, 71) * 6.28 }); }
      for (let i = 0; i < 6; i++) { const p = around(i + 2350 + v, 0.4, 2.4); if (!p) continue; const rk = ROCHES[(i + v) % ROCHES.length], t = rocheTaille(rk, R(i, 77), R(i, 78), R(i, 79), 0.8 + R(i, 80) * 0.5);
        poses.push({ k: rk, x: p.x, y: hf(p.x, p.z) - 0.05 - R(i, 66) * 0.2 * t.h, z: p.z, h: t.h, rot: R(i + v, 67) * 6.28, sx: t.sx, sz: t.sz }); }
    }
    if (terrain === 'bambou') { bois(4, 2150);
      for (let i = 0; i < 6; i++) { const p = around(i + 2200 + v, 0.35, 2.2); if (!p) continue; const rk = ROCHES[(i + v) % ROCHES.length], t = rocheTaille(rk, R(i, 71), R(i, 72), R(i, 73), 0.8 + R(i, 74) * 0.5);
        poses.push({ k: rk, x: p.x, y: hf(p.x, p.z) - 0.05 - R(i, 75) * 0.2 * t.h, z: p.z, h: t.h, rot: R(i + v, 76) * 6.28, sx: t.sx, sz: t.sz }); } }
  }
  if (themed && terrain !== 'plaine') { // massifs de végétation (Hervé, 20/12/2026) : aux coins des cases (jamais au centre, où se tient le pion) et autour
    const corners: [number, number][] = [];
    for (let i = 0; i <= Math.round(ex); i++) for (let j = 0; j <= Math.round(ez); j++) if (R(i * 17 + j, 1300) < (terrain === 'riziere' ? 0.25 : 0.45)) corners.push([-hx + i, -hz + j]);
    const tones = terrain === 'colline' ? [...E.SECHE.slice(0, 2), ...E.VERTE.slice(0, 2)] : E.VERTE;
    out.add(E.tallGrass(terrain === 'bambou' ? 3200 : 2600, rr => {
      if (rr() < 0.45 && corners.length) { const c = corners[Math.floor(rr() * corners.length)], a = rr() * 6.28, d0 = rr() * 0.17, x = c[0] + Math.cos(a) * d0, z = c[1] + Math.sin(a) * d0;
        return [x, Math.max(hf(x, z), wet ? Y - 0.05 : -9) - 0.01, z, 0.11 + rr() * 0.06]; }
      const x = (rr() - 0.5) * (ex + 6), z = (rr() - 0.5) * (ez + 6), d = dEdge(x, z);
      if (d < 0.15 || d > 3 || vnoise(x * 1.1, z * 1.1, 77) < 0.5) return null; // en massifs, pas en tapis
      return [x, hf(x, z) - 0.01, z, (z > hz ? 0.14 : 0.2) + rr() * 0.08];
    }, 19, herbesDeSaison(tones)));
  }
  if (wet) { // roseaux et massettes (Hervé, 18/12/2026 : plus de roseaux dans les marais) : touffes serrées autour de l'arène,
    // et petites touffes aux coins des cases, jamais au centre où se tient le pion
    const reeds: G[] = [], rr = (k: number) => h2(k, 7, 31), nOut = themed ? (peinture() ? 110 : 200) : 110, spread = themed ? 2.4 : 1.3;
    for (let i = 0; i < nOut; i++) { const side = i % 4, t = rr(i) * 2 - 1, out_ = 0.25 + rr(i + 200) * spread;
      const x = side < 2 ? t * (hx + 0.6) : (side === 2 ? -1 : 1) * (hx + out_), z = side < 2 ? (side ? -1 : 1) * (hz + out_) : t * (hz + 0.6);
      reeds.push(E.reed(x, Math.max(hf(x, z), Y - 0.06), z, (0.45 + rr(i + 400) * 0.4) * (side === 0 ? 0.6 : 1), 900 + i)); }
    for (let i = 0; i < 18; i++) { const cx = Math.floor(rr(i + 600) * (Math.round(ex) - 1)) + 1 - hx, cz = Math.floor(rr(i + 700) * (Math.round(ez) - 1)) + 1 - hz;
      reeds.push(E.reed(cx + (rr(i + 800) - 0.5) * 0.12, hf(cx, cz), cz + (rr(i + 850) - 0.5) * 0.12, 0.22 + rr(i + 500) * 0.12, 1000 + i)); }
    if (themed && o.nen) { // nénuphars peints d'Hervé (20/12/2026) : massifs autour de la grille, jamais dans la zone quadrillée
      const nen: E.Nenuphar[] = [];
      for (let i = 0; i < 44; i++) { const p = around(i + 1200, 0.3, 2.2); if (p) nen.push({ x: p.x, y: Y - 0.006, z: p.z, d: 0.75 + rr(i) * 0.4, rot: rr(i + 40) * 6.28, i: Math.floor(rr(i + 80) * 6) }); }
      // aucun nénuphar sur la grille (Hervé, 20/12/2026) : seulement dans l'eau autour
      if (pousse('iris')) out.add(E.nenuphars(nen, o.nen));
    } else if (themed) for (let i = 0; i < 40; i++) { const p = around(i + 1200, 0.3, 2.2); if (p) reeds.push(E.lilyPad(p.x, Y - 0.01, p.z, 0.07 + rr(i) * 0.06, i)); }
    const m = new THREE.Mesh(mergeGeometries(reeds, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; m.name = 'roseaux'; out.add(m);
    if (themed) { // eau du marais avec troncs, rochers et végétation (Hervé, 20/12/2026) : troncs tombés à moitié noyés, souches, rochers dans l'eau
      const logs: G[] = [], v = o.sol?.variante || 0, meshy = !!peinture();
      if (meshy) { // troncs Meshy d'Hervé (20/12/2026) : tronc couché, bois flotté, souche, à moitié dans l'eau ; iris au bord de l'eau
        for (let k = 0; k < 9; k++) { const p = around(k + 1500 + v, 0.4, 2.4); if (!p) continue; const kind = (['tronc', 'flotte', 'souche'] as const)[k % 3];
          const h = kind === 'souche' ? 0.32 + R(k, 22) * 0.18 : kind === 'tronc' ? 0.3 + R(k, 23) * 0.12 : 0.26 + R(k, 23) * 0.1;
          poses.push({ k: kind, x: p.x, y: Y - (kind === 'souche' ? 0.04 : h * 0.3), z: p.z, h, rot: R(k + v, 25) * 6.28 }); }
        // roseaux et massettes du catalogue (Hervé, 22/12/2026) : par touffes de 1 à 3, à la place de la moitié de ceux du code
        for (let k = 0; k < 13; k++) { const p = around(k + 3200 + v, 0.35, 2.2); if (!p) continue;
          for (let i = 0; i < 1 + Math.floor(R(k + v, 43) * 3); i++) { const x = p.x + (R(k * 3 + i, 44) - 0.5) * 0.7 * (i ? 1 : 0), z = p.z + (R(k * 3 + i, 45) - 0.5) * 0.6 * (i ? 1 : 0); if (dEdge(x, z) < 0.25) continue;
            poses.push({ k: 'roseaux', x, y: Y - 0.08, z, h: (0.85 + R(k * 3 + i, 46) * 0.45) * (z > hz ? 0.6 : 1), rot: R(k * 3 + i + v, 47) * 6.28 }); } }
        for (let k = 0; k < 4; k++) { const p = around(k + 3300 + v, 0.9, 2.4); if (p) poses.push({ k: 'buisson', x: p.x, y: Y - 0.07, z: p.z, h: (0.4 + R(k, 48) * 0.2) * (p.z > hz ? 0.7 : 1), rot: R(k + v, 49) * 6.28 }); }
        for (let k = 0; k < 12; k++) { const p = around(k + 1700 + v, 0.25, 1.8); if (!p) continue; poses.push({ k: 'iris', x: p.x, y: Y - 0.06, z: p.z, h: 0.42 + R(k, 41) * 0.25, rot: R(k + v, 42) * 6.28 }); }
      }
      for (let k = 0; k < (meshy ? 0 : 9); k++) { const p = around(k + 1500 + v, 0.35, 2.4); if (!p) continue;
        const r = 0.08 + R(k + v, 21) * 0.08, stump = k % 3 === 2, L = stump ? 0.12 + R(k, 22) * 0.18 : 0.8 + R(k + v, 23) * 1.1;
        const c = new THREE.CylinderGeometry(r * (stump ? 1.1 : 0.8), r * (stump ? 1.4 : 1), L, 9, 1, false);
        if (!stump) { c.rotateZ(Math.PI / 2 + (R(k, 24) - 0.5) * 0.25); c.rotateY(R(k + v, 25) * 6.28); }
        c.translate(p.x, Y - 0.05 + (stump ? L / 2 - 0.04 : r * 0.35), p.z); logs.push(c);
        if (!stump && R(k, 26) > 0.4) { const b = new THREE.CylinderGeometry(r * 0.25, r * 0.4, L * 0.35, 6); b.translate(0, L * 0.17, 0); b.rotateZ(0.9); b.rotateY(R(k, 27) * 6.28); b.translate(p.x, Y + r * 0.6, p.z); logs.push(b); } }
      if (logs.length) { const lg = mergeGeometries(logs, false)!;
        const lm = E.inkMat();
        const m = new THREE.Mesh(lg, lm); m.name = 'troncs'; m.castShadow = m.receiveShadow = true; out.add(m); out.add(E.inkOutline(lg, 0.008)); }
      for (let k = 0; k < 7; k++) { const p = around(k + 1600 + v, 0.4, 2.6); if (!p) continue; const rk = ROCHES[(k + v) % ROCHES.length], t = rocheTaille(rk, R(k, 31), R(k, 32), R(k, 33), 0.7 + R(k, 34) * 0.6);
        poses.push({ k: rk, x: p.x, y: Y - 0.08 - R(k, 35) * 0.3 * t.h, z: p.z, h: t.h, rot: R(k + v, 36) * 6.28, sx: t.sx, sz: t.sz }); }
    }
    if (themed) { const w = E.wisps([-4, 0, 4].map(x => [x, Y + 0.3, -hz - 1.2]), 40); if (w) out.add(w); }
  }
  if (!wet) out.add(E.grass(themed && terrain !== 'plaine' ? 1200 : 2500, rr => { const x = (rr() - 0.5) * (ex + 6), z = (rr() - 0.5) * (ez + 6), fx = x + hx - Math.floor(x + hx) - 0.5, fz = z + hz - Math.floor(z + hz) - 0.5;
    if (Math.abs(x) < hx && Math.abs(z) < hz && (Math.hypot(fx, fz) < (dal ? 0.62 : 0.34))) return null; if (rr() > fade(x, z)) return null; return [x, hf(x, z) - 0.01, z, Math.abs(x) < hx && Math.abs(z) < hz ? 0.8 : 1.2]; }, 5));
  if (!o.fondu) out.add(E.fogLayers(0, 0, hx + 1.0, hz + 1.0, S, S, [Y + 0.5, Y + 1.1]));
  // grille en filigrane (les dalles se suffisent : traits plus légers)
  const grid = new Bag(), lift = wet ? 0.07 : 0.01;
  if (!dal) {
    for (let i = 0; i <= ex; i++) drape(grid, { x: -hx + i, z: -hz }, { x: -hx + i, z: hz }, 0.03, hf, lift, 0x1c1a14);
    for (let j = 0; j <= ez; j++) drape(grid, { x: -hx, z: -hz + j }, { x: hx, z: -hz + j }, 0.03, hf, lift, 0x1c1a14);
    const gm = grid.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false)!;
    gm.renderOrder = 2; gm.name = 'grille'; out.add(gm);
  }
  return out;
}
