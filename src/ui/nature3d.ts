/* Kenbu – paysage naturel sur grand écran (PC), demandé par Hervé le 14/12/2026 : le plateau n'est plus un damier de tuiles
   mais un terrain continu (prairie, petites montagnes rocheuses, bosquets de bambous, marais avec roseaux), les cases
   hexagonales restent dessinées en filigrane. Même chose pour l'arène (grille 6×10 en filigrane sur un sol naturel).
   Les hauteurs au centre des cases restent celles des règles d'affichage (TOP) : pions, marques et toucher ne changent pas.
   Style « estampe à l'encre » (choix d'Hervé le 16/12/2026) : objets et matières dans estampe3d.ts. Affichage seulement. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hex, Player, TerrainKey } from '../engine/board';
import { W, H } from '../engine/arena';
import { toWorld, TOP, WATER_Y, ARENA_TOP, arCell, arWorld, AR_CASE } from './hexmath';
import * as E from './estampe3d';
import { longueur } from './distances';
import { eauVivante } from './eau3d';
import { EMPRISE, isRoche, ROCHES, rocheTaille, PINS, PINS_RONDS, PINS_TOUS_SENS, pinsDe, PIN_ROT, PIN_H, BRANCHE_LONG, PETITES, peinture, type Pose, type Flore, type Branche, type ObjetKey, type PinKey } from './objets3d';
import { abordsDe, construire, planter } from './abords';
import { herbesLointaines, ombreLointaine, planterLointain } from './lointain';
import type { Lieu } from './lieux';
import { herbesDeSaison, pousse, saisonOn, solForet, TERRES } from './saisons';
import { cerne, ZONE } from './blason';
import { MONT } from './decorfin';
import { casesHors, hauteur, paysDe } from './pays';
import { nappe } from './nappes';
import { maraisPlateau, type MaraisIn } from './marais3d';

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
export class Bag {
  parts: G[] = [];
  add(g: G, c: number | THREE.Color, k = 1) { this.parts.push(colorize(g.index ? g.toNonIndexed() : g, c, k)); }
  mesh(mat: THREE.Material, shadow = true) {
    if (!this.parts.length) return null;
    const m = new THREE.Mesh(mergeGeometries(this.parts, false)!, mat); this.parts.forEach(p => p.dispose()); this.parts = [];
    m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
export const COL = {
  meadow: new THREE.Color(0x7c8a4c), meadow2: new THREE.Color(0x8d8c55), wild: new THREE.Color(0x5b6639), bambooFloor: new THREE.Color(0x455c2f),
  rock: new THREE.Color(0x8b8476), rock2: new THREE.Color(0x6f695e), mud: new THREE.Color(0x4d4e36), shore: new THREE.Color(0x6b6f45),
};

/** Ruban posé sur le sol le long d'une ligne (filigrane des cases, contour des zones de départ). */
export function drape(bag: Bag, a: { x: number; z: number }, b: { x: number; z: number }, w: number, hf: (x: number, z: number) => number, lift: number, c: number) {
  const len = longueur(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / 0.12)), nx = -(b.z - a.z) / len * w / 2, nz = (b.x - a.x) / len * w / 2;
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
 *  (répétée tous les 1,6 environ), en fondu sur les bords de la colline ; même ombrage en aplats que le reste.
 *  Sert aussi aux cases de forêt : `poids` dit où poser l'image (0 à 1), `ech` sa taille, `ton` sa teinte, `pof` son rang au-dessus du sol. */
function rocheColline(geo: THREE.BufferGeometry, info: (x: number, z: number) => { mount: number }, tex: THREE.Texture, poids?: (x: number, z: number) => number, ech = 1.6, ton: [number, number, number] = [1, 1, 1], pof = -2) {
  const P = geo.attributes.position, idx = geo.index!, w = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) w[i] = poids ? poids(P.getX(i), P.getZ(i)) : smooth(0.12, 0.5, info(P.getX(i), P.getZ(i)).mount);
  const keep: number[] = []; for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2); if (w[a] + w[b] + w[c] > 0) keep.push(a, b, c); }
  const g = new THREE.BufferGeometry(), map = new Map<number, number>(), pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [];
  for (const v of keep) { let n = map.get(v); if (n === undefined) { n = pos.length / 3; map.set(v, n); const x = P.getX(v), z = P.getZ(v);
    pos.push(x, P.getY(v) + 0.004, z); uv.push(x / ech, z / ech); const k = poids ? 0.78 + vnoise(x * 2.1, z * 2.1, 83) * 0.44 : 1; // un peu plus clair ou plus sombre par endroits
    col.push(ton[0] * k, ton[1] * k, ton[2] * k, w[v] * (0.85 + vnoise(x * 1.7, z * 1.7, 81) * 0.15)); } ix.push(n); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.MeshToonMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, gradientMap: E.toonRamp(), polygonOffset: true, polygonOffsetFactor: pof });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'rocheColline'; mesh.receiveShadow = true; return mesh;
}

/** Roche des montagnes du plateau, en mailles trois fois plus fines que le sol : grandes dalles peintes, arêtes éclaircies, creux et flancs assombris
 *  (le relief se lit même à l'ombre), mousse au pied des rochers et sur les bords. Rend aussi la carte des hauteurs, pour fondre les rochers dans le sol. */
function montagnes(col: { x: number; z: number }[], info: (x: number, z: number) => { h: number; mount: number; pied: number }, roche: THREE.Texture, relief?: THREE.Texture, mousse?: THREE.Texture) {
  if (!col.length) return null;
  const pas = col.length > 24 ? 0.06 : 0.045, R = 1.6, x0 = Math.min(...col.map(c => c.x)) - R, z0 = Math.min(...col.map(c => c.z)) - R;
  const nx = Math.ceil((Math.max(...col.map(c => c.x)) + R - x0) / pas) + 1, nz = Math.ceil((Math.max(...col.map(c => c.z)) + R - z0) / pas) + 1;
  const H = new Float32Array(nx * nz), Mo = new Float32Array(nx * nz), Pi = new Float32Array(nx * nz), demi = new Uint16Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * pas, z = z0 + j * pas, n = j * nx + i;
    if (!col.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < R * R)) continue;
    const f = info(x, z); H[n] = f.h; Mo[n] = f.mount; Pi[n] = f.pied; demi[n] = THREE.DataUtils.toHalfFloat(f.h); }
  const at = (i: number, j: number) => H[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  const couche = (poids: (n: number, x: number, z: number) => number, ech: number, ton: readonly [number, number, number], mat: THREE.MeshToonMaterialParameters, pof: number, nom: string) => {
    const w = new Float32Array(nx * nz); for (let n = 0; n < w.length; n++) if (Mo[n] > 0.05) w[n] = poids(n, x0 + n % nx * pas, z0 + Math.floor(n / nx) * pas);
    const num = new Int32Array(nx * nz).fill(-1), P: number[] = [], U: number[] = [], C: number[] = [], N: number[] = [], I: number[] = [];
    const som = (n: number) => { if (num[n] >= 0) return num[n]; const i = n % nx, j = Math.floor(n / nx), x = x0 + i * pas, z = z0 + j * pas;
      const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * pas), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * pas), l = Math.sqrt(gx * gx + 1 + gz * gz);
      const c = H[n] - (at(i - 3, j) + at(i + 3, j) + at(i, j - 3) + at(i, j + 3)) / 4; // arête (+) ou creux (-)
      const k = (1 + Math.max(-0.5, Math.min(0.32, c * 6))) * (0.46 + 0.54 * smooth(0.42, 0.92, 1 / l)) * (0.86 + 0.18 * Mo[n]) * (1 - 0.3 * Pi[n]);
      P.push(x, H[n] + 0.004, z); U.push(x / ech, (z - H[n] * ROCHE_PENTE) / ech); N.push(-gx / l, 1 / l, -gz / l); C.push(ton[0] * k, ton[1] * k, ton[2] * k, w[n]); return num[n] = P.length / 3 - 1; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (w[a] + w[b] + w[c] + w[d] > 0) I.push(som(a), som(c), som(b), som(b), som(c), som(d)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, transparent: true, depthWrite: false, gradientMap: E.toonRamp(), polygonOffset: true, polygonOffsetFactor: pof, ...mat }));
    m.name = nom; m.receiveShadow = true; m.renderOrder = pof === -2 ? -2 : -1; return m;
  };
  const group = new THREE.Group(); group.name = 'montagnes';
  group.add(couche((n, x, z) => smooth(0.12, 0.5, Mo[n]) * (0.9 + vnoise(x * 1.7, z * 1.7, 81) * 0.1), ROCHE_ECH, ROCHE_TON, { map: roche, normalMap: relief ?? null, normalScale: new THREE.Vector2(1.2, 1.2) }, -2, 'rocheColline'));
  if (mousse) group.add(couche((n, x, z) => { const b = vnoise(x * 2.6, z * 2.6, 91) * 0.65 + vnoise(x * 7, z * 7, 92) * 0.35;
    return smooth(0.56, 0.7, b + Pi[n] * 0.2 + (1 - smooth(0.15, 0.7, Mo[n])) * 0.28 - smooth(0.6, 0.95, Mo[n]) * 0.3 - 0.02) * smooth(0.12, 0.3, Mo[n]); }, 1.3, [0.92, 0.9, 0.72], { map: mousse }, -3, 'mousseColline'));
  const hauteurs = new THREE.DataTexture(demi, nx, nz, THREE.RedFormat, THREE.HalfFloatType); hauteurs.minFilter = hauteurs.magFilter = THREE.LinearFilter; hauteurs.needsUpdate = true;
  return { group, hauteurs, cadre: [x0 - pas / 2, z0 - pas / 2, nx * pas, nz * pas] as [number, number, number, number] };
}

// ---------------------------------------------------------------- plateau
export interface NatureBoardIn { cells: Hex[]; terrain: Record<string, TerrainKey>; zone: (q: number, r: number) => Player | -1; sx?: number;
  /** Lieu autour du champ de bataille (abords.ts) ; sans lui, une simple prairie. */
  lieu?: Lieu | null;
  /** Objets modélisés (Meshy) au fond des collines et des bambouseraies, posés plus tard (objets3d.ts) ; sinon tout est dessiné par le code. */
  objets?: boolean;
  /** Herbes hautes au vent sur les cases de plaine (demande d'Hervé le 20/12/2026) ; false pour les retirer (?herbes=non). */
  herbes?: boolean;
  /** Terrain du pays (Game.pays) : il continue tout autour du plateau. */
  pays?: TerrainKey;
  /** Fond peint (fond3d.ts) : le sol se perd dans la brume autour du champ de bataille et laisse voir la peinture. */
  fondu?: boolean;
  /** Sol rocheux peint (image Gemini d'Hervé, roche) posé sur les cases de colline (Hervé, 20/12/2026). */
  roche?: THREE.Texture;
  /** Relief fin de cette roche (lumière sur les fissures). */
  relief?: THREE.Texture;
  /** Sol des cases de forêt : mousse de la saison et terre couverte d'aiguilles (Hervé, 23/12/2026, « Sous-bois vivant »). */
  foret?: { mousse: THREE.Texture; aig: THREE.Texture };
  /** Nénuphars peints (image Gemini d'Hervé, 20/12/2026), à plat sur l'eau des marais ; sans elle, ceux du code. */
  nen?: THREE.Texture;
  /** Vase peinte et vagues : rive fondue et eau vivante des marais (marais3d.ts) ; sans elles, une simple nappe unie. */
  marais?: MaraisIn }
/** Montagnes du plateau (Hervé, 23/12/2026, « Grandes dalles ») : teinte et échelle de la roche peinte, pour rejoindre le gris des rochers. */
const ROCHE_TON = [0.66, 0.66, 0.66] as const, ROCHE_ECH = 3.4;
/** Peinture glissée selon la hauteur : elle ne s'étire pas sur les parois tournées vers la caméra. */
const ROCHE_PENTE = 0.8;
/** Partie de chaque rocher enfouie sous le point le plus bas de son emprise : il sort du sol au lieu d'y être posé. */
const ENFOUI: Partial<Record<ObjetKey, number>> = { rochers: 0.14, dresse: 0.25, dalle: 0.1, falaise: 0.06 };
/** Profil d'une montagne, du sommet (1) à la plaine (0) : plateau où se tiennent les pions, marche de roche franche, replat, puis talus.
 *  Deux montagnes voisines sont reliées par une épaule de roche plus basse que les sommets (« Massif relié », Hervé, 23/12/2026 au soir). */
export function profilMontagne(d: number, x: number, z: number) {
  const e = d + (vnoise(x * 2.7, z * 2.7, 93) - 0.5) * 0.13 + (vnoise(x * 8, z * 8, 94) - 0.5) * 0.05;
  return 1 - 0.48 * smooth(0.7, 0.78, e) - 0.2 * smooth(0.95, 1.03, e) - 0.32 * smooth(0.98, 1.36, e);
}
/** Sol qui se perd dans la brume (fond peint) : entre ces deux distances au centre de la case la plus proche. */
const FADE = [1.9, 3.3];
/** Bois couché au sol : à moitié enfoncé, plutôt en travers. */
const COUCHES: ObjetKey[] = ['tronc', 'troncmousse', 'flotte'];
const corner = (i: number) => { const a = Math.PI / 2 + i * Math.PI / 3; return { x: Math.cos(a), z: -Math.sin(a) }; };

export function natureBoard(v: NatureBoardIn) {
  const SX = v.sx || 1, cells = v.cells.map(c => ({ x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z, t: v.terrain[c.q + ',' + c.r] as TerrainKey, q: c.q, r: c.r }));
  const xs = cells.map(c => c.x), zs = cells.map(c => c.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const OUT = -0.02;
  const cadre = { cx, cz, demi: (Math.max(...xs) - Math.min(...xs)) / 2, fond: Math.min(...zs), devant: Math.max(...zs) }, ab = v.lieu ? abordsDe(v.lieu, cadre, vnoise) : null;
  /** Le pays continue hors de la grille (pays.ts) : masses posées sur le même pas que les cases, mêmes sols, mêmes objets, moins nombreux. */
  const hors = ab && v.objets ? casesHors(cells, SX, paysDe(v.terrain, v.pays), cadre, ab, vnoise) : [];
  const bosses: { x: number; z: number; r: number }[] = [];
  const duTerrain = (t: TerrainKey) => [...cells, ...hors].filter(c => c.t === t);
  // cases voisines du même terrain réunies (Hervé, 23/12/2026 : elles ressemblaient à des boules indépendantes)
  const dMont = nappe(duTerrain('colline'), SX, (x, z) => 0.04 + vnoise(x * 3.7, z * 3.7, 127) * 0.3), dEau = nappe(duTerrain('riziere'), SX, (x, z) => 0.08 + vnoise(x * 3.7, z * 3.7, 124) * 0.3), dBois = nappe(duTerrain('bambou'), SX, (x, z) => vnoise(x * 3.7, z * 3.7, 125) * 0.2);
  /** Sol à l'endroit (x, z) : 0,22 sur la prairie, plateau de 0,68 au sommet des montagnes, cuvette sous l'eau au marais. */
  const info = (x: number, z: number) => {
    let dmin = 99, near = cells[0], bump = 0, dip = 0, bam = 0, mount = 0, marsh = 0, ridge = 0;
    for (const c of cells) {
      const X = x - c.x, Z = z - c.z; if (X > dmin && X > 1.1 || -X > dmin && -X > 1.1) continue; const d = Math.sqrt(X * X + Z * Z); // trop loin pour compter
      if (d < dmin) { dmin = d; near = c; }
      if (d < 1.1 && c.t === 'colline') // crête rocheuse au fond de la case (collines plus hautes, remarque d'Hervé) ; le centre reste plat pour le pion
        ridge = Math.max(ridge, smooth(0.45, 0.72, d) * (1 - smooth(0.82, 1.08, d)) * smooth(-0.1, 0.7, (c.z - z) / Math.max(d, 0.01)));
    }
    const dm = dMont(x, z), de = dEau(x, z), db = dBois(x, z);
    ridge *= 1 - 0.7 * smooth(0, 0.35, dmin - dm); // l'épaule entre deux sommets reste basse
    if (dm < 1.6) { bump = mount = v.objets ? profilMontagne(dm + ((vnoise(x * 1.3, z * 1.3, 128) - 0.5) * 0.42 + (vnoise(x * 3.3, z * 3.3, 129) - 0.5) * 0.16) * smooth(0.72, 0.95, dm), x, z) : 1 - smooth(0.42, 1.32, dm);
      // chaque sommet garde sa marche ; entre deux montagnes, une épaule de roche les relie
      let dc = dmin; if (v.objets) for (const c of hors) { const X = x - c.x; if (X < 2 && X > -2) dc = Math.min(dc, longueur(X, z - c.z)); } // case la plus proche, dehors compris
      if (v.objets) bump = Math.min(bump, 1 - 0.4 * smooth(0.72, 0.8, dc + (vnoise(x * 2.7, z * 2.7, 93) - 0.5) * 0.16 + (vnoise(x * 8, z * 8, 94) - 0.5) * 0.05)); }
    if (de < 1.6) { // rive : anses et pointes, puis un fin tremblé ; jamais au milieu de la case, où le pion se tient dans l'eau
      const dd = de + ((vnoise(x * 1.5, z * 1.5, 61) - 0.5) * 0.46 + (vnoise(x * 4.1, z * 4.1, 62) - 0.5) * 0.17 + (vnoise(x * 10, z * 10, 64) - 0.5) * 0.05) * smooth(0.25, 0.6, de);
      dip = 1 - smooth(0.58, 1.02, dd); marsh = 1 - smooth(0.7, 1.15, dd); }
    if (db < 1.1) bam = 1 - smooth(0.55, 1.0, db);
    const plat = ab && dmin > 0.95 ? 1 - smooth(1.65, 2.2, de) : 0; // autour d'un étang du dehors, le sol reste à plat, plus haut que l'eau
    const base = dmin <= 0.95 ? TOP.plaine : TOP.plaine + (OUT - TOP.plaine) * smooth(0.95, 2.4, dmin) * (1 - plat);
    const flat = smooth(0.3, 0.62, Math.min(dmin, 1)); // centre des cases plat : pions et marques posés juste
    const roc = 1 - smooth(0, 0.35, bump); let h = base + bump * (TOP.colline - TOP.plaine) * (hors.length ? hauteur(x, z, cadre) : 1) - roc * dip * (TOP.plaine - 0.03) + roc * (1 - dip) * bam * (TOP.bambou - TOP.plaine); // sol de la bambouseraie à sa hauteur de pose
    h += (vnoise(x * 1.7, z * 1.7) - 0.5) * 0.05 * flat;
    if (bump > 0) h += (vnoise(x * 3.1, z * 3.1, 2) - 0.5) * 0.22 * bump * (1 - bump) * 4 * flat;
    let pied = 0; // pied des rochers : le sol monte vers eux (jamais au centre d'une case)
    for (const b of bosses) { const X = x - b.x, Z = z - b.z; if (X > 2.4 || X < -2.4 || Z > 2.4 || Z < -2.4) continue; const d = longueur(X, Z); if (d < b.r * 1.6 + 0.12) pied = Math.max(pied, 1 - smooth(b.r * 0.55, b.r * 1.5 + 0.12, d)); }
    if (pied) h += pied * 0.13 * smooth(0.3, 0.55, dmin);
    h += ridge * (bosses.length ? 0.55 : 1) * (0.32 + vnoise(x * 2.6, z * 2.6, 63) * 0.25);
    // au loin : douces collines autour du champ de bataille
    const far = smooth(2.5, 9, dmin); h += ab ? ab.relief(x, z, dmin) * (1 - plat) : far * (vnoise(x * 0.16, z * 0.16, 5) * 1.6 - 0.25);
    return { h, dmin, near, bump, mount, marsh, bam, far, pied };
  };
  const hf = (x: number, z: number) => info(x, z).h;
  const r = (i: number, k: number) => h2(i, k, 77), neuf = !!v.objets;
  const pins = pinsDe(cells.reduce((t, c, i) => c.t === 'colline' ? t + i : t, 0)); // propres à chaque plateau
  /** Rochers et pin d'une montagne, choisis avant le sol : le sol monte autour de leur pied. */
  const pinDe = (ci: number) => { const pk = pins[Math.floor(r(ci, 86) * pins.length) % pins.length]; return r(ci, 91) > 0.3 ? pk : null; };
  const deLaMontagne = (c: { x: number; z: number }, ci: number) => {
    const side = r(ci, 97) > 0.5 ? 1 : -1, pk = pinDe(ci), l: { k: ObjetKey; x: number; z: number; h: number; sx: number; sz: number; rot: number }[] = [];
    (pk ? [0.3, -0.3] : [0.28, 0, -0.3]).forEach((da, i) => {
      const a = Math.PI * (0.5 + side * (da + (r(ci, 96 + i) - 0.5) * 0.12)), rr = (neuf ? 0.58 : 0.62) + r(ci, 60 + i) * (neuf ? 0.06 : 0.1);
      const k = ROCHES[(Math.floor(r(ci, 110) * ROCHES.length) + i) % ROCHES.length], t = rocheTaille(k, r(ci, 95 - i), r(ci, 80 + i), r(ci, 85 + i));
      l.push({ k, x: c.x + Math.cos(a) * rr * SX, z: c.z - Math.sin(a) * (neuf ? 0.62 : 0.68), h: t.h, sx: t.sx, sz: t.sz, rot: r(ci, 94 + i * 7) * 6.28 }); });
    return l;
  };
  const loinDesCases = (x: number, z: number) => cells.every(c => longueur(x - c.x, z - c.z) > 1.25);
  const taille = (p: { k: ObjetKey; h: number; sx?: number; sz?: number }) => { const e = EMPRISE[p.k]!; return [e[0] * p.h * (p.sx || 1), e[1] * p.h * (p.sz || 1)]; };
  if (neuf) cells.forEach((c, ci) => { if (c.t === 'colline') deLaMontagne(c, ci).forEach(p => { const [a, b] = taille(p); if (p.k !== 'dalle') bosses.push({ x: p.x, z: p.z, r: (a + b) / 2 }); }); });
  const rochersHors = hors.map((c, i) => c.t === 'colline' ? deLaMontagne(c, 900 + i).filter((p, j) => j < (c.loin || c.devant ? 1 : 2) && loinDesCases(p.x, p.z)).map(p => ({ ...p, h: p.h * Math.min(1.7, hauteur(p.x, p.z, cadre)) })) : []);
  rochersHors.flat().forEach(p => { const [a, b] = taille(p); if (p.k !== 'dalle') bosses.push({ x: p.x, z: p.z, r: (a + b) / 2 }); });
  /** Rocher posé pour de bon : base sous le point le plus bas de son emprise, étiré d'autant pour garder sa hauteur visible. */
  const assis = (p: Pose): Pose => {
    if (!neuf || !EMPRISE[p.k]) return p;
    const [a, b] = taille(p), co = Math.cos(p.rot), si = Math.sin(p.rot); let bas = 99;
    for (let i = 0; i < 12; i++) { const u = Math.cos(i * Math.PI / 6) * a * 0.92, w = Math.sin(i * Math.PI / 6) * b * 0.92; bas = Math.min(bas, hf(p.x + u * co + w * si, p.z - u * si + w * co)); }
    const y = bas - ENFOUI[p.k]! * p.h, h = Math.max(Math.min(p.h * 1.5, p.h + (hf(p.x, p.z) - bas) * 0.8), hf(p.x, p.z) - y + p.h * 0.5), f = p.h / h; // au moins la moitié visible au-dessus du sol
    return { ...p, y, h, sx: (p.sx || 1) * f, sz: (p.sz || 1) * f };
  };

  /** Herbe du dehors : la même que sur les cases, tirée vers un vert plus sourd et plus sombre (écart visible aussi en noir et blanc). */
  const herbesAbords = (l: readonly number[]) => { const vers = new THREE.Color({ printemps: 0x5c6c34, ete: 0x5d6b35, automne: 0x55502f, hiver: 0x9c9c94 }[saisonOn()]);
    return [...l, ...l].map((c, i) => new THREE.Color(c).lerp(vers, i % 2 ? 0.8 : 0.55).multiplyScalar(0.88).getHex()); };
  const MOUSSE_AUTOMNE = new THREE.Color(0x6e6b45);
  const LEVEE = new THREE.Color(v.lieu === 'barriere' ? 0x55534e : 0x5e5140); // flanc de la levée du fort d'Ōmi : terre battue, la neige n'y tient que par plaques
  const TERRE_CHEMIN = new THREE.Color(saisonOn() === 'hiver' ? 0x9a948a : 0xa08a66);
  // sol : grille régulière, couleurs par terrain
  const W = Math.max(...xs) - Math.min(...xs) + (ab ? 52 : 34), D = Math.max(...zs) - Math.min(...zs) + (ab ? 44 : 30), step = ab ? 0.19 : 0.13;
  const nx = Math.ceil(W / step), nz = Math.ceil(D / step);
  const geo = new THREE.PlaneGeometry(W, D, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate(cx, 0, cz);
  const T = TERRES[saisonOn()], c3 = (h: number) => new THREE.Color(h);
  const TON = T ? { ...COL, meadow: c3(T.pre[0]), meadow2: c3(T.pre[1]), wild: c3(T.friche), bambooFloor: c3(T.sousBois), shore: c3(T.rive), mud: c3(T.vase), rock: T.roche ? c3(T.roche[0]) : COL.rock, rock2: T.roche ? c3(T.roche[1]) : COL.rock2 } : COL;
  /** Le sol, sommet par sommet : relu par la roche, la mousse et l'eau au lieu d'être recalculé. */
  const vus: ReturnType<typeof info>[] = [], infoSol = (x: number, z: number) => vus[Math.round((z - cz + D / 2) / D * nz) * (nx + 1) + Math.round((x - cx + W / 2) / W * nx)];
  const pos = geo.attributes.position, CS = v.fondu ? 4 : 3, colA = new Float32Array(pos.count * CS), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), f = info(x, z); pos.setY(i, f.h); vus.push(f);
    if (CS === 4) colA[i * 4 + 3] = 1 - smooth(FADE[0], FADE[1], f.dmin + (vnoise(x * 0.8, z * 0.8, 71) - 0.5) * 0.9); // bord déchiré, comme un lavis
    const n1 = vnoise(x * 0.9, z * 0.9, 7);
    tmp.copy(TON.meadow).lerp(TON.meadow2, n1);
    tmp.lerp(TON.wild, smooth(0.9, 2.2, f.dmin) * 0.8);
    if (ab) { // le sol des cases continue dehors, puis se mêle : prairie, mousse, terre
      const v1 = vnoise(x * 0.33, z * 0.33, 51), dehors = smooth(0.95, 1.8, f.dmin); tmp.lerp(TON.meadow, dehors * 0.55); tmp.lerp(TON.bambooFloor, dehors * smooth(0.5, 0.72, v1) * 0.75);
      tmp.multiplyScalar(1 - (saisonOn() === 'automne' ? 0.26 : 0.14) * dehors); if (saisonOn() === 'automne') tmp.lerp(MOUSSE_AUTOMNE, dehors * 0.45);
      if (f.dmin > 0.9 && f.dmin < 4) { const w = { plaine: 0, bambou: 0, colline: 0, riziere: 0 } as Record<TerrainKey, number>; let s = 0; for (const c of cells) { const d = longueur(x - c.x, z - c.z); if (d < 5) { const q = 1 / (d * d * d * d); w[c.t] += q; s += q; } } // mélange des cases voisines, sans couture
        const e = (1 - smooth(1.3, 3.2, f.dmin + (vnoise(x * 0.8, z * 0.8, 53) - 0.5) * 1.8)) * smooth(0.9, 1.1, f.dmin); (['bambou', 'riziere', 'colline'] as const).forEach(t => tmp.lerp(t === 'bambou' ? TON.bambooFloor : t === 'riziere' ? TON.shore : TON.rock2, e * smooth(0.25, 0.8, w[t] / s + (vnoise(x * 1.7, z * 1.7, 58) - 0.5) * 0.3) * (t === 'colline' ? 0.6 : 0.8))); }
      const ch = ab.chemin(x, z), ri = ab.riviere(x, z), terre = TERRE_CHEMIN.clone().multiplyScalar(0.9 + vnoise(x * 3, z * 3, 52) * 0.25); tmp.lerp(TON.mud, (1 - smooth(0.9, 1.7, ri)) * 0.8); if (ab.terre(x, z)) tmp.lerp(LEVEE, ab.terre(x, z) * (saisonOn() === 'hiver' ? 0.25 + 0.75 * smooth(0.36, 0.52, vnoise(x * 3.4, z * 3.4, 57)) : 1));
      tmp.lerp(terre, (1 - smooth(0.34, 0.62, ch)) * smooth(0.9, 1.15, f.dmin) * (saisonOn() === 'hiver' ? 0.55 : 0.92)); }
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
  if (v.roche && neuf) { const m = montagnes(duTerrain('colline'), info, v.roche, v.relief, v.foret?.mousse); if (m) {
    out.add(m.group);
    for (let i = 0; i < pos.count; i++) { const f = vus[i]; if (f.mount > 0.5) pos.setY(i, pos.getY(i) - 0.05 * smooth(0.03, 0.12, f.mount) - 0.11 * smooth(0.24, 0.46, f.mount)); } // sol grossier rentré sous la roche fine
    MONT.sol.value = m.hauteurs; MONT.cadre.value.set(...m.cadre); MONT.roche.value = v.roche; MONT.ech.value.set(ROCHE_ECH, ROCHE_PENTE); MONT.ton.value.set(...ROCHE_TON); }
  } else if (v.roche) out.add(rocheColline(geo, infoSol, v.roche)); // sol rocheux peint sur les montagnes (Hervé, 20/12/2026)

  if (v.foret) { // sol de forêt « Sous-bois vivant » (choix C d'Hervé, 23/12/2026) : mousse peinte, puis plaques de terre et d'aiguilles
    const bord = (x: number, z: number) => { const f = infoSol(x, z); return f.bam <= 0 || f.mount > 0.3 || f.marsh > 0.3 ? 0 : smooth(0.05, 0.5, f.bam + (vnoise(x * 3, z * 3, 85) - 0.5) * 0.35); };
    const s = solForet(), plaques = (x: number, z: number) => s.plaques * bord(x, z) * smooth(0.5, 0.66, vnoise(x * 1.5, z * 1.5, 87) * 0.75 + vnoise(x * 5, z * 5, 88) * 0.25);
    const mousse = rocheColline(geo, infoSol, v.foret.mousse, bord, 2.0, s.mousse, -2), aig = rocheColline(geo, infoSol, v.foret.aig, plaques, 1.5, [0.56, 0.62, 0.62], -3);
    mousse.name = 'solForet'; mousse.renderOrder = -2; aig.name = 'solForetAiguilles'; aig.renderOrder = -1; out.add(mousse, aig);
  }
  // marais : rive et eau en mailles fines, le sol grossier rentré dessous
  const eaux = duTerrain('riziere');
  if (eaux.length && v.marais) { out.add(maraisPlateau(eaux, info, vnoise, v.marais));
    for (let i = 0; i < pos.count; i++) { const f = vus[i]; if (f.marsh > 0.4) pos.setY(i, pos.getY(i) - 0.1 * smooth(0.4, 0.7, f.marsh) * (1 - smooth(0.1, 0.4, f.mount))); }
  } else if (eaux.length) { const g = eaux.map(c => new THREE.CircleGeometry(1.15, 6).rotateX(-Math.PI / 2).scale(SX, 1, 1).translate(c.x, WATER_Y, c.z));
    const w = new THREE.Mesh(mergeGeometries(g, false)!, new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp() })); w.name = 'eau'; w.receiveShadow = true; out.add(w); }

  // reliefs (estampe) : rochers taillés et pins sur les collines, bambous, roseaux et nénuphars ; en couronne autour du centre
  const hero: G[] = [], inked: G[] = [], poses: Pose[] = [], feux: { x: number; y: number; z: number; h: number }[] = [] /* corbeilles à feu du fort d'Ōmi */, M = !!v.objets, nen: E.Nenuphar[] = [];
  /** Bambous et roseaux devant le centre de chaque case (côté caméra) : rendus transparents quand un pion est dans la case. */
  const fronts = new Map<string, THREE.Mesh>();
  /** Troncs, fougères, iris (Meshy, Hervé 20/12/2026) dans une case : petits (à l'échelle de la case), jamais au centre ni devant lui
   *  (côté caméra), pour ne pas cacher le pion ; liste de [objet, nombre, hauteur, écart de hauteur]. */
  const flore = (ci: number, c: { x: number; z: number }, l: [Flore | 'roseaux' | 'troncmousse', number, number, number][]) => {
    let j = 0; const places = Math.max(4, l.reduce((s, x) => s + x[1], 0)); // tout au fond de la case, jamais devant le pion
    for (const [k, n, h0, dh] of l) for (let i = 0; i < n; i++, j++) {
      const a = Math.PI * (0.08 + 0.84 * (j + 0.5 + (r(ci, 180 + j) - 0.5) * 0.6) / places), rr = 0.6 + r(ci, 190 + j) * 0.2;
      const x = c.x + Math.cos(a) * rr * SX, z = c.z - Math.sin(a) * rr * 0.9, h = h0 + r(ci, 200 + j) * dh;
      poses.push({ k, x, y: hf(x, z) - (COUCHES.includes(k) ? h * 0.2 : 0.02), z, h, rot: (COUCHES.includes(k) ? 0.3 : 0) + r(ci, 210 + j) * (COUCHES.includes(k) ? 0.8 : 6.28), ...(k === 'fougere-petite' ? SANS_TRAIT : {}) }); // même petite fougère que le sous-bois : un seul dessin
    }
  };
  cells.forEach((c, ci) => {
    const fb: G[] = [], put = (z: number, g: G) => (z > c.z + 0.1 ? fb : hero).push(g);
    if (c.t === 'colline') {
      const hasPine = !M || r(ci, 91) > 0.3;
      if (M) { // amas de rochers modélisés au fond, chacun étiré, tourné et plus ou moins enfoncé : formes variées (remarque d'Hervé le 18/12/2026)
        deLaMontagne(c, ci).forEach((p, i) => poses.push(neuf ? assis({ ...p, y: 0 }) : { ...p, y: hf(p.x, p.z) - 0.05 - r(ci, 70 + i) * 0.35 * p.h }));
      }
      for (let i = 0; i < 4; i++) { // gros rochers au fond de la case (vers le haut de l'écran), dressés : ils ne cachent pas le pion
        if (M) break; // objets modélisés : vraies petites pierres ci-dessous, plus de rochers à facettes (Hervé, 22/12/2026)
        const a = Math.PI * (0.1 + 0.8 * (i + r(ci, i)) / 4), rr = 0.7 + r(ci, i + 9) * 0.2, x = c.x + Math.cos(a) * rr * SX, z = c.z - Math.sin(a) * rr;
        inked.push(E.rock(x, hf(x, z) - 0.06, z, 0.26 + r(ci, i + 11) * 0.08, ci * 10 + i, 1.5 + r(ci, i + 3) * 0.8)); }
      for (let i = 0; i < 6; i++) { const a = r(ci, i + 20) * 6.28, rr = 0.6 + r(ci, i + 30) * (M ? 0.18 : 0.45), x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        if (M) { // au fond de la case seulement : jamais devant le pion
          const zb = c.z - Math.abs(Math.sin(a) * rr) - 0.05, k: ObjetKey = 'rochers-petit', h = 0.12 + r(ci, i + 40) * 0.12;
          if (neuf && deLaMontagne(c, ci).some(p => { const [a, b] = taille(p); return longueur(x - p.x, zb - p.z) < Math.max(a, b) * 0.95 + 0.06; })) continue; // jamais perchée sur un gros rocher
          // une seule sorte, tournée et étirée : moins d'appels de dessin
          poses.push({ k, x, y: hf(x, zb) - h * (neuf ? 0.34 : 0.2), z: zb, h, rot: r(ci, i + 44) * 6.28, sx: 0.75 + r(ci, i + 45) * 0.5, sz: 0.75 + r(ci, i + 46) * 0.5 }); continue; }
        inked.push(E.rock(x, hf(x, z) - 0.02, z, 0.07 + r(ci, i + 40) * 0.06, ci * 10 + i + 5, 0.8)); }
      if (M) { if (hasPine) { const a = Math.PI * (0.5 + (r(ci, 98) - 0.5) * 0.3), x = c.x + Math.cos(a) * 0.7 * SX, z = c.z - Math.sin(a) * 0.74, k = 0.8 + r(ci, 89) * 0.45;
        // trois pins mêlés (Hervé, 19/12/2026), face large vers la caméra (un pin plat vu par la tranche se remarque) : retourné ou non, à PIN_ROT près
        const pk = pins[Math.floor(r(ci, 86) * pins.length) % pins.length], rot = PINS_TOUS_SENS.includes(pk) ? r(ci, 92) * 6.28 : (r(ci, 92) < 0.5 ? 0 : Math.PI) + (r(ci, 84) - 0.5) * 2 * PIN_ROT;
        poses.push(assis({ front: c.q + ',' + c.r, k: pk, x, y: hf(x, z) - 0.06 - r(ci, 88) * 0.12, z, h: (1.0 + r(ci, 93) * 0.6) * PIN_H[pk], rot, sx: k, sz: k * (0.85 + r(ci, 87) * 0.3) })); } }
      else if (r(ci, 99) > 0.35) { const a = Math.PI * (0.3 + r(ci, 98) * 0.4), x = c.x + Math.cos(a) * 0.55 * SX, z = c.z - Math.sin(a) * 0.62; inked.push(E.pine(x, hf(x, z) - 0.03, z, 0.95, ci)); }
    } else if (c.t === 'bambou') {
      if (M) { // forêt (Hervé, 23/12/2026) : arbres élancés au fond de la case (grand pin au tronc nu, cèdre étroit), bambous bas à côté ; un arbre
        // large cacherait le pion de la case derrière. Devant le pion : plantes au ras du sol. Les arbres s'effacent quand un pion est derrière (front)
        const cd = r(ci, 301) < 0.5 ? 1 : -1, front = c.q + ',' + c.r;
        const pt = (a: number, rr: number) => { const x = c.x + Math.cos(a * Math.PI) * rr * SX, z = c.z - Math.sin(a * Math.PI) * rr; return { x, z, y: hf(x, z) - 0.03 }; };
        poses.push({ front, k: 'pin3', ...pt(0.5 + cd * 0.24, 0.8), h: 1.7 + r(ci, 302) * 0.2, rot: r(ci, 303) * 6.28 }, { front, k: 'pin2', ...pt(0.5 - cd * 0.01, 0.84), h: 1.25 + r(ci, 304) * 0.2, rot: r(ci, 305) * 6.28 });
        // quatre arbres au moins par case, de tailles différentes (Hervé, 23/12/2026) : un jeune cèdre et un petit pin sur les côtés, puis des pousses
        // de cèdre au pied des arbres ; elles restent vertes sous la neige, quand les fougères ont disparu
        poses.push({ front, k: 'cedre-jeune', ...pt(0.5 - cd * 0.42, 0.8), h: 0.85 + r(ci, 320) * 0.2, rot: r(ci, 321) * 6.28 }, { front, k: 'pin3', ...pt(0.5 + cd * 0.42, 0.84), h: 0.85 + r(ci, 322) * 0.25, rot: r(ci, 323) * 6.28 });
        for (let i = 0; i < 3; i++) poses.push({ k: 'cedre-loin', /* pousses minuscules : la version légère suffit */ ...pt(0.5 + [cd * 0.13, -cd * 0.32, cd * 0.33][i] + (r(ci, 330 + i) - 0.5) * 0.06, 0.6 + r(ci, 333 + i) * 0.08), h: 0.24 + r(ci, 336 + i) * 0.16, rot: r(ci, 339 + i) * 6.28 });
        for (let i = 0; i < 2; i++) poses.push({ front, k: 'bambou', ...pt(0.5 - cd * (0.13 + i * 0.13), 0.84 - i * 0.04), h: 0.8 + r(ci, i + 306) * 0.15, rot: r(ci, i + 307) * 6.28, sansTrait: true, teinte: VERT_BAMBOU });
        // bois mort discret, de temps en temps : un tronc couché, une souche, ou rien
        const bois = r(ci, 171); flore(ci, c, [['fougere-petite', 2, 0.28, 0.1], [bois < 0.35 ? (r(ci, 172) < 0.5 ? 'tronc' : 'troncmousse') : 'souche', bois < 0.7 ? 1 : 0, 0.17, 0.05]]);
        // sous-bois au ras du sol, sur le tour de la case ; le milieu reste libre pour les pions
        const tour = (k: ObjetKey, n: number, g: number, r0: number, r1: number, h0: number, h1: number) => { for (let i = 0; i < n; i++) poses.push({ k, ...pt(r(ci, g + i) * 2, r0 + r(ci, g + 10 + i) * r1), h: h0 + r(ci, g + 20 + i) * h1, rot: r(ci, g + 30 + i) * 6.28, ...(k === 'fougere-petite' ? SANS_TRAIT : {}) }); };
        tour('fougere-petite', 7, 400, 0.55, 0.33, 0.1, 0.09); tour('pierres-petit', 4, 440, 0.55, 0.3, 0.07, 0.07);
        if (r(ci, 482) < 0.5) poses.push({ k: 'tronc', ...pt(1.2 + r(ci, 480) * 0.6, 0.62), h: 0.09, rot: 0.3 + r(ci, 481) * 0.8 });
        [1.12, 1.88].forEach((a, i) => poses.push({ k: i ? 'buisson' : 'fougere-petite', ...pt(a, 0.8), h: 0.24, rot: r(ci, 310 + i) * 6.28, ...(i ? {} : SANS_TRAIT) }));
      } else for (let i = 0; i < 30; i++) { const a = r(ci, i) * 6.28, rr = 0.52 + r(ci, i + 50) * 0.42, x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        put(z, E.bambooCulm(x, hf(x, z), z, (1.0 + r(ci, i + 60) * 0.7) * (z > c.z + 0.15 ? 0.5 : 1), ci * 40 + i)); } // ?objets=non : tiges dessinées par le code
    } else if (c.t === 'riziere') {
      /** Vraie rive dans cette direction (rayon où l'eau s'arrête), ou null : l'eau continue chez la voisine. */
      const rive = (a: number) => { const ca = Math.cos(a) * SX, sa = Math.sin(a); for (let q = 0.5; q < 1; q += 0.05) if (hf(c.x + ca * q, c.z + sa * q) > WATER_Y - 0.01) return q; return null; };
      const bord = M ? (['iris', 'iris', 'roseaux', 'roseaux', 'roseaux'] as const).slice(0, 3 + Math.floor(r(ci, 174) * 3)) : [];
      bord.forEach((k, i) => { for (let e = 0; e < 5; e++) { // iris et roseaux les pieds au bord de l'eau, au fond de la case ; aucun en pleine eau
        const a = -Math.PI * (0.1 + 0.8 * r(ci, 220 + i * 5 + e)), q0 = rive(a); if (q0 === null) continue; const q = Math.min(q0, 0.8), x = c.x + Math.cos(a) * q * SX, z = c.z + Math.sin(a) * q; // jamais chez la voisine de derrière, devant son pion
        poses.push({ k, x, y: hf(x, z) - 0.02, z, h: 0.38 + r(ci, 250 + i) * 0.17, rot: r(ci, 255 + i) * 6.28 }); break; } });
      if (M) flore(ci, c, [[r(ci, 172) < 0.5 ? 'flotte' : 'souche', r(ci, 173) < 0.6 ? 1 : 0, 0.24, 0.08]]);
      for (let i = 0; i < 44; i++) { const a = r(ci, i) * 6.28, q = rive(a); if (q === null || vnoise(c.x + Math.cos(a) * 1.9, c.z + Math.sin(a) * 1.9, 126) < 0.36) continue; // par bouquets le long de la vraie rive ; le centre reste libre pour le pion
        const rr = q - 0.1 + r(ci, i + 50) * 0.17, x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
        put(z, E.reed(x, Math.max(hf(x, z), WATER_Y - 0.04), z, (0.35 + r(ci, i + 60) * 0.35) * (z > c.z + 0.15 ? 0.7 : 1), ci * 30 + i)); }
      if (v.nen) for (let i = 0; i < 3; i++) { // nénuphars peints d'Hervé : 3 massifs vers le bord de la case, jamais au centre (le pion)
        const a = (i + r(ci, i + 70) * 0.7) * 2.09, rr = 0.46 + r(ci, i + 80) * 0.16;
        nen.push({ x: c.x + Math.cos(a) * rr * SX, y: WATER_Y + 0.006, z: c.z + Math.sin(a) * rr, d: 0.44 + r(ci, i + 90) * 0.16, rot: r(ci, i + 95) * 6.28, i: Math.floor(r(ci, i + 99) * 6) }); }
      else for (let i = 0; i < 4; i++) { const a = r(ci, i + 70) * 6.28, rr = 0.3 + r(ci, i + 80) * 0.35; hero.push(E.lilyPad(c.x + Math.cos(a) * rr * SX, WATER_Y + 0.004, c.z + Math.sin(a) * rr, 0.07 + r(ci, i + 90) * 0.05, ci * 9 + i)); }
    }
    if (fb.length) { const fm = E.planteEncre(E.fusion(fb), true); fronts.set(c.q + ',' + c.r, fm); out.add(fm); }
  });
  hors.forEach((c, i) => { // dehors : les mêmes objets que sur les cases, moins nombreux ; tout reste bas devant le champ, pour ne rien cacher
    const ci = 900 + i, bas = c.devant, o: Partial<Pose> = c.loin && c.t === 'bambou' ? { loin: true } : {};
    const poser = (k: ObjetKey, a: number, rr: number, h: number, p: Partial<Pose> = {}) => { const x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr;
      if (loinDesCases(x, z) && ab!.libre(x, z, 0.75)) poses.push({ k, x, y: hf(x, z) - 0.04, z, h, rot: r(ci, 500 + Math.floor(a * 9)) * 6.28, ...o, ...p }); };
    if (c.t === 'colline') {
      rochersHors[i].forEach(p => poses.push(assis({ ...p, y: 0, ...o })));
      if (!bas && r(ci, 91) > 0.6) { const pk = pins[Math.floor(r(ci, 86) * pins.length) % pins.length], a = -Math.PI * (0.3 + r(ci, 98) * 0.4), x = c.x + Math.cos(a) * 0.7 * SX, z = c.z + Math.sin(a) * 0.74;
        if (loinDesCases(x, z)) poses.push(assis({ k: pk, x, y: hf(x, z) - 0.12, z, h: (1 + r(ci, 93) * 0.6) * PIN_H[pk], rot: r(ci, 92) < 0.5 ? 0 : Math.PI, ...o })); }
    } else if (c.t === 'bambou') { const n = bas ? 3 : 4;
      for (let j = 0; j < n; j++) { const grand = !bas && j === 0;
        poser(grand && !c.loin && r(ci, 520) < 0.25 ? 'pin3' : bas || c.loin || j > 0 ? 'cedre-loin' : 'cedre-jeune', (j + r(ci, 510 + j) * 0.7) * 6.28 / n, 0.3 + r(ci, 515 + j) * 0.55, bas ? 0.3 + r(ci, 525 + j) * 0.4 : grand ? 1.7 + r(ci, 530) * 0.7 : 0.8 + r(ci, 525 + j) * 0.8); }
      poser('fougere-petite', r(ci, 540) * 6.28, 0.5 + r(ci, 545) * 0.4, 0.14 + r(ci, 550) * 0.12, SANS_TRAIT);
    } else { // étang : iris, roseaux et joncs les pieds sur la vraie rive, nénuphars au large
      const rive = (a: number) => { for (let q = 0.4; q < 1.1; q += 0.06) if (hf(c.x + Math.cos(a) * SX * q, c.z + Math.sin(a) * q) > WATER_Y - 0.01) return q; return null; };
      for (let j = 0; j < 4; j++) { const a = (j + r(ci, 560 + j)) * 1.57, q = rive(a); if (q !== null) poser(j === 0 && r(ci, 565) < 0.4 ? 'iris' : 'roseaux', a, q, 0.36 + r(ci, 570 + j) * 0.2); }
      for (let j = 0; j < 18; j++) { const a = r(ci, j) * 6.28, q = rive(a); if (q === null) continue;
        const rr = q - 0.08 + r(ci, j + 50) * 0.16, x = c.x + Math.cos(a) * rr * SX, z = c.z + Math.sin(a) * rr; if (loinDesCases(x, z)) hero.push(E.reed(x, Math.max(hf(x, z), WATER_Y - 0.04), z, 0.32 + r(ci, j + 60) * 0.35, ci * 30 + j)); }
      if (v.nen && r(ci, 575) < 0.7) for (let j = 0; j < 2; j++) { const a = r(ci, 576 + j) * 6.28, rr = r(ci, 578 + j) * 0.55;
        nen.push({ x: c.x + Math.cos(a) * rr * SX, y: WATER_Y + 0.006, z: c.z + Math.sin(a) * rr, d: 0.42 + r(ci, 580 + j) * 0.2, rot: r(ci, 582 + j) * 6.28, i: Math.floor(r(ci, 584 + j) * 6) }); }
    }
  });
  if (pousse('iris') && nen.length && v.nen) out.add(E.nenuphars(nen, v.nen));
  if (hero.length || inked.length) { out.add(E.planteEncre(E.fusion([...hero, ...inked]))); }
  if (inked.length) out.add(E.inkOutline(mergeGeometries(inked, false)!, 0.016)); // contour à l'encre des rochers et des pins
  { // herbe en touffes (pas au centre des cases)
    const minX = Math.min(...xs) - 4, maxX = Math.max(...xs) + 4, minZ = Math.min(...zs) - 3, maxZ = Math.max(...zs) + 3;
    out.add(E.grass(6000, rr => { const x = minX + rr() * (maxX - minX), z = minZ + rr() * (maxZ - minZ), f = info(x, z);
      if (ab && (ab.chemin(x, z) < 0.5 || ab.riviere(x, z) < 1.2)) return null;
      if (f.dmin > (v.fondu ? FADE[0] + 0.4 : 3.4) || f.dmin < 0.42 || f.marsh > 0.7 || f.mount > 0.45 || f.bam > 0.6 || f.h < WATER_Y + 0.02 && !(ab && f.dmin > 1.1)) return null;
      return [x, f.h - 0.01, z, f.dmin > 1.2 ? 1.25 : 1]; }, 11, T?.herbes));
    if (v.herbes !== false) out.add(E.tallGrass(14000, rr => { // herbes hautes au vent : partout sur les plaines, et la prairie autour
      const x = minX + rr() * (maxX - minX), z = minZ + rr() * (maxZ - minZ), f = info(x, z);
      if (f.marsh > 0.2 || f.mount > 0.2 || f.bam > 0.25 || f.h < WATER_Y + 0.02 && !(ab && f.dmin > 1.1)) return null;
      // case qui contient le point : la plus proche une fois l'étirement en largeur retiré (les hexagones sont étirés)
      let nc = cells[0], nd = 99; for (const c of cells) { const d = longueur((x - c.x) / SX, z - c.z); if (d < nd) { nd = d; nc = c; } }
      const inBoard = nd <= 0.95;
      if (inBoard && nc.t !== 'plaine') return null;
      const lx = (x - nc.x) / SX, lz = z - nc.z, rr0 = longueur(lx, lz);
      if (inBoard) { // toute la tuile, centre compris (Hervé, 20/12/2026) ; un fin passage reste libre sur les traits des cases
        let e = 0; for (let k = 0; k < 6; k++) e = Math.max(e, lx * Math.cos(k * Math.PI / 3) + lz * Math.sin(k * Math.PI / 3));
        if (0.866 - e < 0.045) return null;
        return [x, f.h - 0.01, z, 0.25 * (0.85 + 0.15 * smooth(0, 0.5, rr0))];
      }
      if (ab) { if (nc.t !== 'plaine' || rr() < smooth(0.95, 1.5, f.dmin)) return null; return [x, f.h - 0.01, z, 0.27]; } // dehors : herbe plus verte et plus basse, ci-dessous
      if (f.dmin > FADE[1] || rr() < smooth(1.4, v.fondu ? FADE[0] + 0.3 : 3.2, f.dmin)) return null;
      return [x, f.h - 0.01, z, 0.3];
    }, 13, T?.herbes, v.fondu || ab ? undefined : { count: 2600, seed: 29, tones: T?.herbes || [...E.SECHE.slice(0, 2), ...E.VERTE.slice(0, 1)],
      // prairie autour du champ : touffes en massifs, de plus en plus rares (en plein jour, sans brume, le sol nu se voyait ; Hervé, 22/12/2026)
      place: rr => { const x = minX - 5 + rr() * (maxX - minX + 10), z = minZ - 4 + rr() * (maxZ - minZ + 5), f = info(x, z);
        if (f.dmin < 1.5 || vnoise(x * 0.6, z * 0.6, 83) < 0.6 || rr() < smooth(1.5, 6.5, f.dmin)) return null;
        return [x, f.h - 0.02, z, 0.17 + rr() * 0.12]; } }, 9, ab ? 3 : 4));
    if (ab && v.herbes !== false) { // au-dehors, l'herbe continue : plus verte, plus basse et en massifs, pour que le champ se lise
      const h = E.tallGrass(24000, rr => {
        const x = cx + (rr() - 0.5) * (2 * cadre.demi + 22), z = cadre.fond - 9 + rr() * (cadre.devant - cadre.fond + 19), f = info(x, z);
        if (f.dmin < 1.02 || f.marsh > 0.2 || f.mount > 0.2 || f.bam > 0.25 || !ab.libre(x, z, 0.5)) return null;
        if (f.near.t !== 'plaine' && f.dmin < 1.5 + vnoise(x * 1.2, z * 1.2, 55) * 0.8) return null; // le terrain de la case déborde d'abord
        const massif = vnoise(x * 0.62, z * 0.62, 154) * 0.65 + vnoise(x * 1.6, z * 1.6, 59) * 0.35 - 0.05 - 0.34 * smooth(1, 6, f.dmin);
        return rr() > (1 - 0.3 * smooth(1.2, 3, f.dmin)) * smooth(-0.13, 0.13, massif) ? null : [x, f.h - 0.01, z, 0.2 + 0.1 * smooth(3, 9, f.dmin)];
      }, 31, herbesAbords(T?.herbes || E.SECHE), undefined, 5, 2);
      h.name = 'herbesAbords'; out.add(h);
    }
  }

  // filigrane des cases + contour des zones de départ, posés sur le sol
  const edges = new Map<string, { a: { x: number; z: number }; b: { x: number; z: number }; n: number; zones: number[] }>();
  cells.forEach(c => { const zn = v.zone(c.q, c.r); for (let i = 0; i < 6; i++) {
    const p = corner(i), q = corner((i + 1) % 6), a = { x: c.x + p.x * SX, z: c.z + p.z }, b = { x: c.x + q.x * SX, z: c.z + q.z };
    const k = Math.round((a.x + b.x) * 50) + ',' + Math.round((a.z + b.z) * 50), e = edges.get(k);
    if (e) { e.n++; e.zones.push(zn); } else edges.set(k, { a, b, n: 1, zones: [zn] });
  } });
  const surf = (x: number, z: number) => Math.max(hf(x, z), WATER_Y); // les traits passent sur l'eau, jamais dessous
  const grid = new Bag(), zones = new Bag(); // les deux zones de départ en un seul dessin
  edges.forEach(e => {
    const mx = (e.a.x + e.b.x) / 2, mz = (e.a.z + e.b.z) / 2, roc = cells.filter(c => c.t === 'colline' && longueur((mx - c.x) / SX, mz - c.z) < 1).length === 2; // entre deux montagnes, sur la roche déjà pleine de fissures sombres, le trait est clair
    drape(grid, e.a, e.b, 0.035, surf, roc ? 0.03 : 0.012, roc ? 0xe6dcc2 : 0x1c1a14);
    for (const p of [0, 1] as const) { const inP = e.zones.filter(z => z === p).length; if (inP === 1 && (e.n === 1 || e.zones.some(z => z !== p))) {
      const bord = cerne(p); if (bord) drape(zones, e.a, e.b, 0.15, surf, 0.014, new THREE.Color(bord).getHex()); // zone blanche bordée d'encre pour la neige, zone noire bordée d'ocre pour la nuit
      drape(zones, e.a, e.b, 0.075, surf, 0.016, new THREE.Color(ZONE[p]).getHex()); } }
  });
  // forceSinglePass : sinon three.js dessine deux fois tout ce qui est transparent et visible des deux côtés ; à plat sur le sol, une fois suffit
  const trait = (opacity: number, f: number) => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, forceSinglePass: true, vertexColors: true, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: f, fog: false }); // fog : jamais voilés par la brume
  const gm = grid.mesh(trait(0.34, -2), false), zm = zones.mesh(trait(0.85, -3), false);
  if (gm) { gm.renderOrder = 2; gm.name = 'grille'; out.add(gm); }
  if (zm) { zm.renderOrder = 3; zm.name = 'zones'; out.add(zm); }

  if (M) { // lanternes et torii (Hervé, 18/12/2026) : une lanterne au fond de 2 cases de plaine de chaque zone de départ ;
    // un seul torii, au fond du champ de bataille, au milieu, juste derrière les cases
    for (const p of [0, 1] as const) {
      const zc = cells.filter(c => v.zone(c.q, c.r) === p && c.t === 'plaine').sort((a, b) => a.z - b.z);
      [zc[0], zc[zc.length - 1]].filter(Boolean).forEach((c, i) => { const x = c.x + (i ? 0.5 : -0.5) * SX, z = c.z - 0.62; poses.push({ k: 'lanterne', x, y: hf(x, z) - 0.02, z, h: 0.8, rot: 0.3 }); });
    }
    if (ab && v.lieu) { const c = construire(v.lieu, cadre, ab, hf, vnoise, { galets: v.roche, vagues: v.marais?.vagues, soleil: v.marais?.soleil }); out.add(c.group); feux.push(...c.feux); poses.push(...c.poses, ...planter(v.lieu, cadre, ab, { info, bruit: vnoise }, paysDe(v.terrain, v.pays))); }
    const back = Math.min(...zs) - 1.7; poses.push({ k: 'torii', x: cx, y: hf(cx, back) - 0.05, z: back, h: 1.5, rot: 0 });
  }
  // pas de décor autour du plateau (forêt, camps retirés à la demande d'Hervé le 14/12/2026)
  return { group: out, height: hf, fronts, poses, feux };
}

// ---------------------------------------------------------------- arène
/** Arène du terrain (demande d'Hervé le 20/12/2026 : tuiles et décor extérieur propres à chaque terrain).
 *  « sol » : sol continu du terrain ; « avant » : l'arène d'avant (sol neutre, rien autour).
 *  Autour : pentes rocheuses et pins (colline), eau, roseaux et nénuphars (marais), forêt de bambous (bambouseraie), herbes hautes (plaine) ;
 *  puis le sol se perd dans la brume sur le fond peint (fondu). Les objets modélisés à poser sont rendus dans userData.poses. */
export interface NatureArenaOpts { style?: 'sol' | 'avant'; fondu?: boolean; herbes?: boolean;
  /** Sols photographiés du terrain (Poly Haven, CC0 ; textures choisies par Hervé le 20/12/2026), mêlés en 2 ou 3 zones ;
   *  variante : tirage de la version (zones, sol dominant) propre à chaque combat. */
  sol?: { couches: SolCouche[]; variante?: number };
  /** Écorce photographiée des troncs tombés du marais (Poly Haven, CC0). */
  ecorce?: SolCouche;
  /** Nénuphars peints (image Gemini d'Hervé, 20/12/2026), à plat sur l'eau du marais ; sans elle, ceux du code. */
  nen?: THREE.Texture;
  /** Eau vivante du marais (essais du 21/12/2026, ?eau=A|B) : style et carte des vagues ; sans elle, l'eau d'avant. */
  eau?: { style: 'A' | 'B'; vagues: THREE.Texture; soleil?: THREE.Vector3; fond?: THREE.Color };
  /** Embuscade : la caméra commence derrière les bandits, à droite ; aucun arbre ne doit les cacher (embuscades, 27/12/2026). */
  guet?: boolean }
/** Arbre ou gros rocher qui cacherait les bandits quand la caméra commence derrière eux. */
export const devantLeGuet = (p: { x: number; z: number; h: number }, hx: number, hz: number) => p.h > 0.5 && p.x > hx * 0.8 && p.z > -hz * 1.15;
export interface SolCouche { map: THREE.Texture; normal?: THREE.Texture }
/** Sols peints (src/assets/sols, LISEZMOI) : noms des fichiers. */
export type SolNom = 'peint-roche' | 'peint-prairie' | 'peint-mousse' | 'peint-vase';
/** Sols peints au style des objets (images Gemini d'Hervé, 20/12/2026 : roche, prairie, vase ; 23/12/2026 : mousse de la forêt), par défaut.
 *  Un seul sol par terrain, sans mélange (Hervé, 20/12/2026 : mêler des terrains différents n'a pas de sens). */
/** Répétitions du sol sur l'arène (13 par défaut). */
export const SOL_REPEAT: Partial<Record<SolNom, number>> = {};
/** Couleur moyenne de chaque sol : posée tout de suite, en attendant l'image (Hervé, 21/12/2026 : sol noir une ou deux secondes au chargement de l'arène). */
export const SOL_MOYENNE: Record<string, string> = {
  'peint-mousse-automne': '#6d623d', 'peint-mousse-hiver': '#a0a4a0', 'peint-prairie-automne': '#867258', 'peint-prairie-hiver': '#b6b7b2', 'peint-prairie-printemps': '#9f9e72', 'peint-roche-hiver': '#a8a79e', 'peint-vase-hiver': '#60594d', // saisons
  'peint-mousse': '#626745',
  'peint-prairie': '#a79766', 'peint-roche': '#a09d91', 'peint-vase': '#564e3f',
};
export const solRepeat = (nom: string) => SOL_REPEAT[nom as SolNom] ?? 13;
export const SOL_PEINT: Record<TerrainKey, SolNom[][]> = {
  colline: [['peint-roche', 'peint-roche', 'peint-roche']], riziere: [['peint-vase', 'peint-vase', 'peint-vase']],
  bambou: [['peint-mousse', 'peint-mousse', 'peint-mousse']], plaine: [['peint-prairie', 'peint-prairie', 'peint-prairie']],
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
    const r = longueur(x / ex, z / ez), d = dEdge(x, z), dp = smooth(-0.2, 1.4, d);
    c.copy(sh).lerp(deep, dp * (0.7 + vnoise(x * 0.8, z * 0.8, 66) * 0.3));
    ca[i * 4] = c.r; ca[i * 4 + 1] = c.g; ca[i * 4 + 2] = c.b; ca[i * 4 + 3] = (0.36 + dp * 0.52) * (1 - smooth(k - 0.08, k, r));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(ca, 4));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.07, metalness: 0.2, normalMap: rippleTex(), normalScale: new THREE.Vector2(0.6, 0.6) });
  const w = new THREE.Mesh(geo, m); w.name = 'eau'; w.receiveShadow = true; return w;
}
/** Même nappe (couleurs, bords, profondeur), dessinée par l'eau vivante d'eau3d.ts : plan non tourné, z du monde = −y. */
function eauMaraisVive(ex: number, ez: number, big: number, Y: number, dEdge: (x: number, z: number) => number, vive: NonNullable<NatureArenaOpts['eau']>) {
  const geo = new THREE.PlaneGeometry(ex * big * 2.2, ez * big * 2.2, big > 2 ? 170 : 110, big > 2 ? 130 : 80);
  const pos = geo.attributes.position, ca = new Float32Array(pos.count * 4), pr = new Float32Array(pos.count), sh = new THREE.Color(0x5d6f6c), deep = new THREE.Color(0x2c3f43), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = -pos.getY(i), a = Math.atan2(z / ez, x / ex), k = big + (vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 65) - 0.5) * 0.3;
    const r = longueur(x / ex, z / ez), d = dEdge(x, z), dp = smooth(-0.2, 1.4, d);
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
  const sortes: [ObjetKey, number, number][] = terrain === 'colline' ? ([['pin', 1.8, 0.68], ['pin3', 2.4, 0.46], ['pin2', 2.3, 0.46], ['matsu', 1.85, 0.46], ['pinroche', 1.4, 0.46]] as [PinKey, number, number][]).filter(([k]) => pinsDe(variante).includes(k))
    : s === 'printemps' ? [['arbre', 2.4, 0.62], ['cerisier', 2.3, 0.55]] : s === 'hiver' ? [['arbre', 2.4, 0.62], ['saule', 2.3, 0.62]] : [['arbre', 2.4, 0.62]];
  const total = 2 + Math.floor(r() * 5), out: Pose[] = [], libre = (x: number, z: number, d: number) => Math.max(Math.abs(x) - hx, -z - hz) >= d && z < hz - 0.7;
  const poser = (x: number, z: number, k: ObjetKey, h: number, place: number, ecart: number) => {
    if (!libre(x, z, Math.max(0.7, place * h)) || Math.abs(x) > hx + 2.6 || z < -hz - 2 || out.some(p => longueur(p.x - x, p.z - z) < ecart)) return false;
    out.push({ k, x, y: 0, z, h, rot: r() * 6.28, sx: 0.9 + r() * 0.2, sz: 0.9 + r() * 0.2 }); return true; };
  let cote = r() < 0.5 ? -1 : 1;
  for (let essai = 0; essai < 60 && out.length < total; essai++) {
    const [k, h0, place] = sortes[Math.floor(r() * sortes.length)], h = h0 * (0.8 + r() * 0.3), rond = PINS_RONDS.includes(k as PinKey), fond = r() < 0.15 && out.length > 0; // le premier toujours sur un côté, bien visible
    const x = fond ? (r() - 0.5) * 2 * hx : cote * (hx + place * h + r() * (rond ? 0.15 : 0.5)), z = fond ? -hz - place * h - r() * 0.4 : rond ? -hz + 1.1 + r() * hz * 0.6 // troncs tordus : vers le fond, où l'arbre se voit en entier
      : -hz + (out.length ? 0.3 : 1.2) + r() * (2 * hz - (out.length ? 1.1 : 2.2));
    if (!poser(x, z, k, h, place, 2)) continue;
    if (r() < 0.7) cote = -cote; // le plus souvent de l'autre côté, mais pas toujours
    for (let i = Math.floor(r() * 3), t = 0; i > 0 && t < 14 && out.length < total; t++) { // compagnons serrés, plus petits
      const a = r() * 6.28, d = h * (0.3 + r() * 0.3); if (poser(x + Math.cos(a) * d, z + Math.sin(a) * d, r() < 0.7 ? k : sortes[Math.floor(r() * sortes.length)][0], h * (0.55 + r() * 0.35), place, 0.6)) i--; }
  }
  return out;
}

/** Les petites touffes de bambous sont presque grises dans leur peinture : ramenées à un vert sourd, sinon elles paraissent mortes. */
const VERT_BAMBOU = [0.66, 0.92, 0.42] as const;
/** Petites fougères au ras du sol : sans contour à l'encre (invisible à cette taille, il doublait leur poids), peinture assombrie d'autant. */
const SANS_TRAIT = { sansTrait: true, teinte: [0.72, 0.72, 0.72] } as const;
/** Forêt mêlée autour de l'arène (choix A d'Hervé, 23/12/2026, à la place de la bambouseraie) : cèdres, grands pins et arbres à feuilles tirés du
 *  combat (ni cerisier ni saule, et aucun arbre en fleurs au printemps : Hervé, 23/12/2026), trois bosquets de bambous groupés (jamais mêlés un à un aux arbres : c'était confus), plantes basses devant et dans les coins.
 *  Jamais d'arbre sur les cases ni devant : ils cacheraient les pions. */
export function foret(hx: number, hz: number, variante: number): Pose[] {
  let n = 0; const r = () => h2(variante * 17 + 3, n++, 58), out: Pose[] = [], pris: [number, number, number][] = [];
  const bord = (x: number, z: number) => Math.max(Math.abs(x) - hx, Math.abs(z) - hz);
  const planter = (k: ObjetKey, x: number, z: number, h: number, ecart: number, place: number) => {
    if (Math.max(Math.abs(x) - hx, -z - hz) < place || z > hz - 0.6 || pris.some(p => longueur(p[0] - x, p[1] - z) < (ecart + p[2]) / 2)) return false;
    pris.push([x, z, ecart]); out.push({ k, x, y: 0, z, h, rot: r() * 6.28, sx: 0.9 + r() * 0.2, sz: 0.9 + r() * 0.2, ...(k === 'bambou-loin' ? { sansTrait: true } : k === 'arbre' ? { vert: true } : {}) }); return true; };
  // les trois sortes d'abord, puis au hasard ; sorte, hauteur, largeur à laisser libre à côté des cases (par rapport à la hauteur)
  const S: [ObjetKey, number, number][] = [['pin2', 3.0, 0.3], ['pin3', 2.9, 0.25], ['arbre', 2.6, 0.42], ['pin2', 2.4, 0.3], ['arbre', 2.2, 0.42]];
  for (let t = 0, m = 0; t < 400 && m < 20; t++) { const [k, h0, pl] = S[m < 3 ? m : Math.floor(r() * S.length)], h = h0 * (0.85 + r() * 0.3);
    if (planter(k, (r() - 0.5) * 2 * (hx + 3.6), -hz - 2.8 + r() * (2 * hz + 2), h, 1.25, pl * h + 0.15)) m++; }
  for (let g = 0; g < 3; g++) { const cx = (g % 2 ? 1 : -1) * (hx + 0.9 + r() * 1.8), cz = -hz - 0.6 + r() * hz * 1.8;
    for (let i = 0; i < 4; i++) planter('bambou-loin', cx + (r() - 0.5) * 1.1, cz + (r() - 0.5) * 1.1, 1.7 + r() * 0.6, 0.45, 0.5); }
  // toutes les places prises par les arbres : au moins une touffe de bambous quand même
  for (let t = 0; t < 200 && !out.some(p => p.k === 'bambou-loin'); t++) planter('bambou-loin', (r() < 0.5 ? -1 : 1) * (hx + 0.6 + r() * 3), -hz + r() * hz * 1.8, 1.8, 0.45, 0.5);
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 2 * (hx + 2.6), z = r() < 0.4 ? hz + 0.3 + r() * 0.8 : (r() - 0.5) * 2 * hz, h = 0.3 + r() * 0.16, rot = r() * 6.28;
    if (bord(x, z) >= 0.25) out.push({ k: i % 4 ? 'fougere' : 'buisson', x, y: 0, z, h, rot }); }
  return out;
}
/** Obstacle de l'arène de forêt : souches (deux sortes), troncs couchés (deux sortes), rochers ou touffe de bambous, jamais deux fois de suite le même
 *  (Hervé, 23/12/2026) ; un seul gros objet par case, avec une fougère au pied. (x, z) : centre de la case ; t : tirages entre 0 et 1. */
export const OBSTACLES_FORET = ['souche2', 'tronc', 'rochers', 'souche', 'troncmousse', 'bambou'] as const;
export function obstacleForet(i: number, x: number, z: number, t: (k: number) => number): Pose[] {
  const k = OBSTACLES_FORET[i % OBSTACLES_FORET.length], y = ARENA_TOP, sens = (t(1) < 0.5 ? 0 : Math.PI) + (t(2) - 0.5) * 0.9; // troncs plutôt en travers : on voit leur longueur
  const p = (k: ObjetKey, dx: number, dz: number, h: number, rot: number, plus: Partial<Pose> = {}): Pose => ({ k, x: x + dx, y: y - 0.04, z: z + dz, h, rot, ...plus });
  if (k === 'bambou') return ([[-0.26, -0.12, 1.25], [0.26, -0.14, 1.1], [0, 0.16, 1.0]] as const).map(([dx, dz, h], q) => p('bambou', dx * 1.15, dz, h, t(3 + q) * 6.28, { sansTrait: true, teinte: VERT_BAMBOU }));
  const cote = t(6) < 0.5 ? -1 : 1, herbe = p('fougere', cote * 0.36, 0.24, 0.22 + t(7) * 0.05, t(8) * 6.28);
  if (k === 'souche2') return [p(k, 0, 0, 0.66, t(1) * 6.28), herbe];
  if (k === 'souche') return [p(k, 0, 0, 0.95, t(1) * 6.28), herbe, p('fougere', -cote * 0.36, 0.14, 0.22, t(9) * 6.28)];
  if (k === 'tronc') return [p(k, 0, 0, 0.58, sens), herbe];
  if (k === 'troncmousse') return [p(k, 0, 0, 0.42, sens, { sz: 1.15 }), herbe];
  return [p(k, 0, -0.05, 0.72, t(1) * 6.28), herbe];
}

export function natureArena(ex: number, ez: number, terrain: TerrainKey, o: NatureArenaOpts = {}) {
  const hx = ex / 2, hz = ez / 2, out = new THREE.Group(); out.name = 'natureArena';
  const themed = (o.style || 'avant') !== 'avant';
  const wet = terrain === 'riziere', Y = ARENA_TOP, poses: Pose[] = []; out.userData.poses = poses;
  const R = (i: number, k: number) => h2(i, k, 31);
  /** distance au bord de la grille (négative dedans) */
  const dEdge = (x: number, z: number) => Math.max(Math.abs(x) - hx, Math.abs(z) - hz);
  /** Le pays continue au-delà des abords, jusqu'au bord de l'image (Hervé, 24/12/2026 ; lointain.ts). */
  const loin = themed && !o.fondu && !!peinture();
  const hf = (x: number, z: number) => {
    const d = dEdge(x, z);
    let h = Y + (vnoise(x * 1.6, z * 1.6) - 0.5) * 0.03 * smooth(-0.3, 0.2, d);
    if (wet) h -= 0.05;
    h += smooth(0.5, 6, d) * (vnoise(x * 0.2, z * 0.2, 4) * 1.2 - 0.3);
    if (loin && wet) h += smooth(2, 5, d) * ((vnoise(x * 0.55, z * 0.55, 84) - 0.5) * 0.9 - 0.12); // un marécage, pas un lac : mares et bancs de terre jusqu'au loin
    if (terrain === 'colline') h += themed ? smooth(0.35, 2.6, d) * (0.5 + vnoise(x * 0.6, z * 0.6, 8) * 2.2) : smooth(0.8, 4, d) * vnoise(x * 0.5, z * 0.5, 8) * 1.4; // la montagne monte autour
    if (themed && wet) h -= smooth(0.2, 1.2, d) * 0.12; // l'eau s'étend autour
    return h;
  };
  const C = {
    plaine: [COL.meadow, COL.meadow2], bambou: [new THREE.Color(0x5c6640), new THREE.Color(0x66643f)], colline: [new THREE.Color(0x8e8b84), new THREE.Color(0x77746d)], riziere: [COL.mud, COL.shore],
  }[terrain];
  const base = themed ? C[0] : { plaine: COL.meadow, bambou: COL.bambooFloor, colline: COL.rock, riziere: COL.mud }[terrain];
  const fade = (x: number, z: number) => o.fondu ? 1 - smooth(2.4, 4.2, dEdge(x, z) + (vnoise(x * 0.7, z * 0.7, 71) - 0.5) * 1.2) : 1;
  const dehors = { hf, dEdge, bruit: vnoise, eau: wet ? Y : undefined }, auLoin = loin ? planterLointain(terrain, hx, hz, o.sol?.variante || 0, dehors).filter(p => !o.guet || !devantLeGuet(p, hx, hz)) : [], ombre = ombreLointaine(auLoin);
  const S = loin ? 48 : 40, geo = new THREE.PlaneGeometry(S, S, S * 5.5, S * 5.5); geo.rotateX(-Math.PI / 2);
  if (loin) { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 + (u.getX(i) - 0.5) * S / 40, 0.5 + (u.getY(i) - 0.5) * S / 40); } // plus grand (écran très large, caméra au plus bas), même peinture à la même échelle
  const CS = o.fondu ? 4 : 3, pos = geo.attributes.position, ca = new Float32Array(pos.count * CS), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = hf(x, z); pos.setY(i, h);
    const d = dEdge(x, z);
    if (themed && o.sol) { // sol photographié : la couleur ne fait que le nuancer (plaques plus sombres ou plus claires, bords assombris)
      const v0 = 0.82 + vnoise(x * 0.9, z * 0.9, 6) * 0.3;
      tmp.setRGB(v0, v0, v0);
      if (terrain === 'colline') tmp.multiply(new THREE.Color(1, 1, 1).lerp(saisonOn() === 'hiver' ? new THREE.Color(1.12, 1.16, 1.22) : new THREE.Color(0.78, 0.86, 0.66), smooth(0.45, 0.8, vnoise(x * 0.7, z * 0.7, 12)) * smooth(0.4, 1.6, d))); // mousse sur les pentes, neige en hiver
      tmp.multiplyScalar(1 - smooth(0.5, 4, d) * 0.25);
      if (loin && wet) { const s = saisonOn(), t = smooth(-0.02, 0.16, h - Y + (vnoise(x * 2.2, z * 2.2, 85) - 0.5) * 0.12) * smooth(1.8, 3, d); tmp.multiply(new THREE.Color(1, 1, 1).lerp(s === 'hiver' ? new THREE.Color(2.5, 2.7, 3.0) : s === 'automne' ? new THREE.Color(1.15, 1.0, 0.62) : new THREE.Color(0.82, 1.12, 0.5), t)); } // bancs de terre verdis en haut, vase nue et mouillée au bord
    } else if (themed) {
      tmp.copy(C[0]).lerp(C[1], vnoise(x * 1.3, z * 1.3, 6));
      if (terrain === 'colline') tmp.lerp(COL.wild, smooth(0.3, 0.9, vnoise(x * 0.9, z * 0.9, 12)) * smooth(0.6, 2, d) * 0.5); // un peu d'herbe rase sur les pentes
      else if (terrain === 'plaine') tmp.lerp(COL.wild, smooth(0, 3, d) * 0.5);
      else if (terrain === 'bambou') tmp.lerp(new THREE.Color(0x3d4630), smooth(0, 2, d) * 0.6);
      else tmp.lerp(COL.mud, smooth(-0.5, 1, d));
    } else tmp.copy(base).lerp(terrain === 'colline' ? COL.rock2 : COL.meadow2, vnoise(x, z, 6) * 0.5).lerp(COL.wild, smooth(0, 3, d) * 0.6);
    if (!(themed && o.sol)) E.inkGround(tmp);
    const k = (0.92 + vnoise(x * 4, z * 4, 9) * 0.16) * ombre(x, z); ca[i * CS] = tmp.r * k; ca[i * CS + 1] = tmp.g * k; ca[i * CS + 2] = tmp.b * k;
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
    if (themed && o.sol) out.add(eauMarais(ex, ez, loin ? 2.7 : big, Y, dEdge, o.eau)); else {
    const w = new THREE.Mesh(new THREE.ShapeGeometry(sh, 2).rotateX(-Math.PI / 2).translate(0, Y + 0.005, 0), new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp(), transparent: true, opacity: o.sol ? 0.42 : themed ? 0.72 : 0.6 })); w.receiveShadow = true; out.add(w); } }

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
    } else if (terrain === 'bambou') { // forêt mêlée (Hervé, 23/12/2026)
      if (peinture()) poses.push(...foret(hx, hz, o.sol?.variante || 0).map(p => ({ ...p, y: hf(p.x, p.z) - 0.05 })));
      else { const cul: G[] = []; for (let k = 0; k < 170; k++) { const p = around(k + 500, 0.35, 2.4); if (p) cul.push(E.bambooCulm(p.x, hf(p.x, p.z), p.z, (0.9 + R(k, 15) * 1.1) * (p.z > hz ? 0.45 : 1), 700 + k)); }
        const m = new THREE.Mesh(mergeGeometries(cul, false)!, E.inkMat()); m.castShadow = m.receiveShadow = true; out.add(m); }
    } else if (terrain === 'plaine' && o.herbes !== false) {
      out.add(E.tallGrass(5000, rr => { const x = (rr() - 0.5) * (ex + 7), z = (rr() - 0.5) * (ez + 7), d = dEdge(x, z); if (d < 0.02 + vnoise(x * 1.7, z * 1.7, 31) * 0.75 || d > 3.2 || rr() > fade(x, z)) return null; return [x, hf(x, z) - 0.01, z, (z > hz ? 0.22 : 0.32) * (0.6 + 0.4 * smooth(0.1, 1.3, d))]; }, 17, undefined, undefined, 9, 3));
      // plus de pins autour de l'arène de plaine (Hervé, 20/12/2026) : troncs couchés et rochers à la place, plus bas
    }
  }
  if (themed && peinture()) { // massifs Meshy d'Hervé (20/12/2026) autour de la grille : susuki (plaine, colline), fougères (bambouseraie, colline)
    const v = o.sol?.variante || 0, put = (k: 'susuki' | 'fougere' | 'buisson' | 'herbes', n: number, seed: number, h0: number, dh: number, d0 = 0.3, d1 = 2.4) => {
      for (let i = 0; i < n; i++) { const p = around(i + seed + v, d0, d1); if (!p) continue; poses.push({ k, x: p.x, y: hf(p.x, p.z) - 0.03, z: p.z, h: (h0 + R(i, seed % 97) * dh) * (p.z > hz ? 0.7 : 1), rot: R(i + v, seed % 89) * 6.28 }); } };
    if (terrain === 'plaine' || terrain === 'colline') {
      const arbres = bosquets(terrain, hx, hz, v); // les gros rochers s'écartent : ils cachaient les pins de la colline
      for (let i = poses.length - 1; i >= 0; i--) if (isRoche(poses[i].k) && arbres.some(a => longueur(a.x - poses[i].x, a.z - poses[i].z) < 1.2)) poses.splice(i, 1);
      poses.push(...arbres.map(p => ({ ...p, y: hf(p.x, p.z) - 0.04 }))); }
    if (terrain === 'plaine') put('susuki', 14, 1900, 0.5, 0.3);
    // buissons et herbes hautes du catalogue (Hervé, 22/12/2026), autour de la grille ; en hiver, le susuki est déjà fait de ces herbes
    if (terrain === 'plaine') { put('buisson', 6, 3000, 0.42, 0.25, 0.4, 2.4); if (saisonOn() !== 'hiver') put('herbes', 6, 3050, 0.36, 0.16, 0.35, 2.2); }
    if (terrain === 'colline') put('buisson', 5, 3100, 0.36, 0.2, 0.4, 2.2);
    if (terrain === 'colline') { put('susuki', 7, 1950, 0.4, 0.25, 0.4, 2.0); put('fougere', 6, 2000, 0.25, 0.15, 0.3, 1.6); }
    // bois mort et rochers (Hervé, 20/12/2026) : souches et troncs couchés sur la colline, rochers et troncs couchés dans la bambouseraie
    const bois = (n: number, seed: number) => { for (let i = 0; i < n; i++) { const p = around(i + seed + v, 0.35, 2.2); if (!p) continue; const kind: ObjetKey = i % 2 ? 'souche' : 'tronc';
      const h = kind === 'souche' ? 0.3 + R(i, 61) * 0.16 : 0.26 + R(i, 62) * 0.1; poses.push({ k: kind, x: p.x, y: hf(p.x, p.z) - (kind === 'souche' ? 0.03 : h * 0.15), z: p.z, h, rot: R(i + v, 63) * 6.28 }); } };
    if (terrain === 'colline') { bois(5, 2100); // plus quelques troncs couchés (Hervé, 20/12/2026)
      for (let i = 0; i < 4; i++) { const p = around(i + 2600 + v, 0.4, 2.2); if (!p) continue; const h = 0.26 + R(i, 68) * 0.1;
        poses.push({ k: 'tronc', x: p.x, y: hf(p.x, p.z) - h * 0.15, z: p.z, h, rot: R(i + v, 69) * 6.28 }); } }
    // branches au sol d'Hervé (20/12/2026, couchées à plat) : tige de bambou coupée dans la bambouseraie, branche morte ramifiée sur la colline et dans la plaine
    const branches = (k: Branche, n: number, seed: number, l0: number, dl: number) => { for (let i = 0; i < n; i++) { const p = around(i + seed + v, 0.15, 1.9); if (!p || (terrain === 'bambou' && p.z > hz)) continue; // en forêt, pas devant : ils passaient sous le bandeau
      const h = (l0 + R(i, seed % 83) * dl) * (p.z > hz ? 0.8 : 1) / BRANCHE_LONG[k]; poses.push({ k, x: p.x, y: hf(p.x, p.z) - h * 0.3, z: p.z, h, rot: R(i + v, seed % 79) * 6.28 }); } };
    if (terrain === 'bambou') { branches('branche', 7, 2400, 0.8, 0.4); branches('tige', 7, 2430, 0.8, 0.5); }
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
    if (terrain === 'bambou') { // forêt : bois mort des deux sortes et rochers au pied des arbres
      const B: [ObjetKey, number][] = [['troncmousse', 0.3], ['souche2', 0.36], ['tronc', 0.3], ['souche', 0.4]];
      for (let i = 0; i < 6; i++) { const p = around(i + 2150 + v, 0.4, 2.0); if (!p) continue; const [k, h0] = B[(i + v) % B.length], h = h0 + R(i, 61) * 0.1;
        poses.push({ k, x: p.x, y: hf(p.x, p.z) - (k.startsWith('souche') ? 0.03 : h * 0.15), z: p.z, h, rot: R(i + v, 63) * 6.28 }); }
      for (let i = 0; i < 6; i++) { const p = around(i + 2200 + v, 0.35, 2.2); if (!p) continue; const rk = (['falaise', 'dalle'] as const)[(i + v) % 2], t = rocheTaille(rk, R(i, 71), R(i, 72), R(i, 73), 0.8 + R(i, 74) * 0.5);
        poses.push({ k: rk, x: p.x, y: hf(p.x, p.z) - 0.05 - R(i, 75) * 0.2 * t.h, z: p.z, h: t.h, rot: R(i + v, 76) * 6.28, sx: t.sx, sz: t.sz }); } }
  }
  if (themed && terrain !== 'plaine') { // massifs de végétation (Hervé, 20/12/2026) : autour de la grille, jamais sur les cases (Hervé, 22/12/2026 : elles brouillaient le quadrillage)
    const tones = terrain === 'colline' ? [...E.SECHE.slice(0, 2), ...E.VERTE.slice(0, 2)] : E.VERTE;
    out.add(E.tallGrass(terrain === 'bambou' ? 3200 : 2600, rr => {
      const x = (rr() - 0.5) * (ex + 6), z = (rr() - 0.5) * (ez + 6), d = dEdge(x, z);
      if (d < 0.15 || d > 3 || vnoise(x * 1.1, z * 1.1, 77) < 0.5) return null; // en massifs, pas en tapis
      return [x, hf(x, z) - 0.01, z, (z > hz ? 0.14 : 0.2) + rr() * 0.08];
    }, 19, herbesDeSaison(tones)));
  }
  if (wet) { // roseaux et massettes (Hervé, 18/12/2026 : plus de roseaux dans les marais) : touffes serrées autour de l'arène, jamais sur les cases (22/12/2026)
    const reeds: G[] = [], rr = (k: number) => h2(k, 7, 31), nOut = themed ? (peinture() ? 110 : 200) : 110, spread = themed ? 2.4 : 1.3;
    for (let i = 0; i < nOut; i++) { const side = i % 4, t = rr(i) * 2 - 1, out_ = 0.25 + rr(i + 200) * spread;
      const x = side < 2 ? t * (hx + 0.6) : (side === 2 ? -1 : 1) * (hx + out_), z = side < 2 ? (side ? -1 : 1) * (hz + out_) : t * (hz + 0.6);
      reeds.push(E.reed(x, Math.max(hf(x, z), Y - 0.06), z, (0.45 + rr(i + 400) * 0.4) * (side === 0 ? 0.6 : 1), 900 + i)); }
    if (themed && o.nen) { // nénuphars peints d'Hervé (20/12/2026) : massifs autour de la grille, jamais dans la zone quadrillée
      const nen: E.Nenuphar[] = [];
      for (let i = 0; i < 44; i++) { const p = around(i + 1200, 0.3, 2.2); if (p) nen.push({ x: p.x, y: Y - 0.006, z: p.z, d: 0.75 + rr(i) * 0.4, rot: rr(i + 40) * 6.28, i: Math.floor(rr(i + 80) * 6) }); }
      // aucun nénuphar sur la grille (Hervé, 20/12/2026) : seulement dans l'eau autour
      if (pousse('iris')) out.add(E.nenuphars(nen, o.nen));
    } else if (themed) for (let i = 0; i < 40; i++) { const p = around(i + 1200, 0.3, 2.2); if (p) reeds.push(E.lilyPad(p.x, Y - 0.01, p.z, 0.07 + rr(i) * 0.06, i)); }
    const m = E.planteEncre(E.fusion(reeds)); m.name = 'roseaux'; out.add(m);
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
  }
  if (!wet) out.add(E.grass(themed && terrain !== 'plaine' ? 1200 : 2500, rr => { const x = (rr() - 0.5) * (ex + 6), z = (rr() - 0.5) * (ez + 6), dedans = dEdge(x, z) < 0;
    if (dedans && vnoise(x * 1.3, z * 1.3, 5) < 0.62) return null; if (rr() > fade(x, z)) return null; return [x, hf(x, z) - 0.01, z, dedans ? 0.5 : 1.2]; }, 5)); // herbe rase sur les cases, par plaques
  if (loin) { // au-delà : le même pays, sans coupure
    if (o.guet) for (let i = poses.length - 1; i >= 0; i--) if (devantLeGuet(poses[i], hx, hz)) poses.splice(i, 1);
    poses.push(...auLoin);
    if (terrain !== 'plaine' || o.herbes !== false) out.add(herbesLointaines(terrain, hx, hz, terrain === 'plaine' ? herbesDeSaison(E.SECHE) : terrain === 'colline' ? herbesDeSaison([...E.SECHE.slice(0, 2), ...E.VERTE.slice(0, 2)]) : herbesDeSaison(E.VERTE), dehors));
  }
  if (themed) solDesCases();
  /** Le sol du dehors continue sur les cases (Hervé, 26/12/2026 : trop de différence entre le décor et l'arène), en plus ras : herbe courte par plaques,
   *  presque absente le long des bords de case (de fins sillons qui dessinent la grille), petites pierres (fougères basses en forêt) près des bords, jamais au milieu. */
  function solDesCases() {
    const g = { w: W, h: H }, k8 = W * H / 48 /* même densité quelle que soit la taille */, P = terrain === 'plaine', hiver = saisonOn() === 'hiver';
    /** Case sous un point : son numéro + 1 et la distance à son bord. */
    const sous = (x: number, z: number) => { const c = arCell(x, z, g); if (!c) return null; const w = arWorld(c.x, c.y, g), dx = Math.abs(x - w.x), dz = Math.abs(z - w.z);
      return { i: c.x * g.h + c.y + 1, bord: AR_CASE / 2 - Math.max(dx, dx / 2 + dz * Math.sqrt(3) / 2) }; };
    if (o.herbes !== false) {
      const seuil = P ? 0.3 : terrain === 'bambou' ? 0.42 : terrain === 'colline' ? 0.55 : 0.56, tons = P ? E.SECHE : terrain === 'colline' ? [...E.SECHE.slice(0, 2), ...E.VERTE.slice(0, 2)] : E.VERTE;
      const m = E.tallGrass(Math.round((P ? 15000 : 9000) * k8), rr => { const x = (rr() - 0.5) * (ex + 2.4), z = (rr() - 0.5) * (ez + 2.4), d = dEdge(x, z), c = sous(x, z); if (!c && d > 0.9) return null;
        const n = vnoise(x * 0.95 + 3, z * 0.95, 41) * 0.65 + vnoise(x * 2.6, z * 2.6, 42) * 0.35; if (n < seuil - (c ? 0 : 0.12) || (n < seuil + 0.12 && rr() < 0.55)) return null;
        if (c && c.bord < 0.045 && rr() < 0.88) return null;
        return [x, hf(x, z) - 0.008 + (wet ? 0.02 : 0), z, (P ? 0.1 : 0.085) + smooth(seuil, 0.85, n) * 0.05 + smooth(-0.9, 0.5, d) * 0.05, 1.5, c ? c.i : 0]; }, 23, herbesDeSaison(tons), undefined, 6, 1); // un seul triangle par brin : à cette hauteur, la courbure ne se voit pas (fluidité, 26/12/2026)
      m.name = 'herbesCases'; out.add(m);
    }
    for (let i = 0, n = 0; i < 400 && n < (terrain === 'colline' ? 34 : wet ? 12 : 20) * k8; i++) {
      const x = (R(i, 301) - 0.5) * ex, z = (R(i, 302) - 0.5) * ez, c = sous(x, z); if (!c || c.bord > 0.17 || c.bord < 0.03) continue; n++;
      if (terrain === 'bambou' && !hiver) { poses.push({ k: 'fougere-petite', x, y: hf(x, z) - 0.01, z, h: 0.13 + R(i, 303) * 0.07, rot: R(i, 304) * 6.28, surCase: true, ...SANS_TRAIT }); continue; }
      const h = 0.045 + R(i, 305) * 0.05; poses.push({ k: 'pierres-petit', x, y: hf(x, z) - h * 0.3, z, h, rot: R(i, 306) * 6.28, sx: 0.9 + R(i, 307) * 0.6, sz: 0.9 + R(i, 308) * 0.6, surCase: true }); } // une seule sorte par arène, étirée et tournée : chaque sorte de plus coûte trois dessins à chaque image
  }
  out.userData.hf = hf; // hauteur du sol : la grille et la zone de déplacement (arena3d.ts) s'y posent
  return out;
}
