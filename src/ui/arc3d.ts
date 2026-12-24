/* Kenbu – l'arc qui se tend et la flèche (Hervé, 24/12/2026 : visualiser la flèche, très rapide, et la tension de la corde).
   Le modèle Meshy de l'arc garde son bois ; sa corde, figée, est remplacée par deux brins qui suivent la main droite, et les branches
   plient juste assez pour que la corde garde sa longueur. Repère de l'arc (celui de weaponMesh) : debout le long de +y, la prise à
   l'origine, la cible vers +z, la corde du côté de l'archer (-z). Affichage seulement. */
import * as THREE from 'three';
import { INK } from './estampe3d';

/** Bouts de l'arc, où la corde est attachée (repère de l'arc). */
export interface Bouts { haut: THREE.Vector3; bas: THREE.Vector3 }
const CORDE = 0xe9e2cf, BAMBOU = 0x8a6d42, PLUME = 0xb5a684, SILLAGE = 0xa8946c, FER = 0x3a3632;
/** Longueur de la flèche, pour une figurine de 1 de haut. */
export const FLECHE = 0.52;
/** Finesse de la flèche et de sa traînée : un quart de moins que le premier affinage (Hervé, 24/12/2026). */
const FINESSE = 0.75;
/** En vol, la flèche est à peine épaissie, pour rester visible à la vue d'ensemble (Hervé, 24/12/2026 : 1,8 était trop épais et trop clair). */
export const EN_VOL = 1.1;

/** Bois seul, sans la corde figée du modèle (arc Meshy debout, 1 de long, pommeau à y = 0) : la corde est un fil droit derrière le bois. */
export function sansCorde(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position, c = g.attributes.color, pos: number[] = [], col: number[] = [];
  const corde = (i: number) => p.getZ(i) < -0.0465 && p.getZ(i) > -0.0585 && p.getY(i) > 0.06 && p.getY(i) < 0.94;
  for (let t = 0; t < p.count; t += 3) {
    const n = +corde(t) + +corde(t + 1) + +corde(t + 2), ys = [0, 1, 2].map(k => p.getY(t + k)), my = (ys[0] + ys[1] + ys[2]) / 3;
    if (n === 3 || (n > 0 && my > 0.085 && my < 0.915)) continue;
    for (let k = 0; k < 3; k++) { pos.push(p.getX(t + k), p.getY(t + k), p.getZ(t + k)); col.push(c.getX(t + k), c.getY(t + k), c.getZ(t + k)); }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.computeVertexNormals();
  return out;
}

/** Où va un point du bois quand l'arc est plié à fond : les bouts reculent vers l'archer et se rapprochent. */
function plier(v: THREE.Vector3, b: Bouts) {
  const s = Math.min(1.05, v.y >= 0 ? v.y / b.haut.y : v.y / b.bas.y), l = v.y >= 0 ? b.haut.y : -b.bas.y;
  return new THREE.Vector3(0, -Math.sign(v.y) * l * 0.22 * s ** 3, -l * 0.55 * s * s);
}
/** Prépare le bois (et son contour) à plier : une seconde forme, mélangée à la première. */
export function souple(g: THREE.BufferGeometry, b: Bouts) {
  const p = g.attributes.position, d = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) plier(v.fromBufferAttribute(p, i), b).toArray(d, i * 3);
  g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)]; g.morphTargetsRelative = true;
  return g;
}

/** Pli de l'arc (0 au repos) pour que la corde, tirée jusqu'à `main`, garde sa longueur. */
export function pli(b: Bouts, main: THREE.Vector3) {
  const L = b.haut.distanceTo(b.bas), ph = plier(b.haut, b), pb = plier(b.bas, b);
  const long = (k: number) => b.haut.clone().addScaledVector(ph, k).distanceTo(main) + b.bas.clone().addScaledVector(pb, k).distanceTo(main);
  if (long(0) <= L + 1e-6) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (long(m) > L) lo = m; else hi = m; }
  return hi;
}

let mats: { brin: THREE.Material; encre: THREE.Material; fleche: THREE.Material } | null = null;
const M = () => (mats ??= { brin: new THREE.MeshBasicMaterial({ vertexColors: true }), encre: new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide }), fleche: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) });
let brinGeo: THREE.BufferGeometry | null = null, flecheGeo: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;

/** Un brin de corde, 1 de long le long de +y : fil clair, et coque d'encre retournée (vue de l'intérieur seulement) en guise de contour  ; un quart plus fine qu'au premier essai : à la moitié, on ne la voyait plus assez (Hervé, 24/12/2026). */
function brin() {
  if (brinGeo) return brinGeo;
  const pos: number[] = [], col: number[] = [];
  ([[0.0024, CORDE, false], [0.0052, INK.line, true]] as const).forEach(([r, c, retourne]) => {
    const a = new THREE.CylinderGeometry(r, r, 1, 5).translate(0, 0.5, 0).toNonIndexed().attributes.position, k = new THREE.Color(c);
    for (let t = 0; t < a.count; t += 3) for (const i of retourne ? [t, t + 2, t + 1] : [t, t + 1, t + 2]) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); col.push(k.r, k.g, k.b); }
  });
  brinGeo = new THREE.BufferGeometry(); brinGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); brinGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return brinGeo;
}

/** Flèche le long de +z, l'encoche à l'origine : bambou, trois plumes claires, pointe de fer. */
export function fleche(): THREE.Group {
  if (!flecheGeo) {
    const pos: number[] = [], col: number[] = [], ink: number[] = [];
    const ajoute = (g: THREE.BufferGeometry, c: number | null) => { const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position, k = new THREE.Color(c ?? 0);
      for (let i = 0; i < a.count; i++) { (c === null ? ink : pos).push(a.getX(i), a.getY(i), a.getZ(i)); if (c !== null) col.push(k.r, k.g, k.b); } };
    const tige = (r: number, l: number, z: number) => new THREE.CylinderGeometry(r, r, l, 6).rotateX(Math.PI / 2).translate(0, 0, z);
    ajoute(tige(0.0055, FLECHE, FLECHE / 2), BAMBOU); ajoute(tige(0.0095, FLECHE + 0.008, FLECHE / 2), null);
    ajoute(new THREE.ConeGeometry(0.012, 0.05, 6).rotateX(Math.PI / 2).translate(0, 0, FLECHE + 0.015), FER); ajoute(new THREE.ConeGeometry(0.018, 0.066, 6).rotateX(Math.PI / 2).translate(0, 0, FLECHE + 0.015), null);
    for (let i = 0; i < 3; i++) { const s = new THREE.Shape([[0, 0.02], [0.03, 0.03], [0.03, 0.11], [0, 0.14]].map(([y, z]) => new THREE.Vector2(z, y))); ajoute(new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2).rotateZ(i * Math.PI * 2 / 3), PLUME); }
    const g = new THREE.BufferGeometry(), e = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); e.setAttribute('position', new THREE.Float32BufferAttribute(ink, 3));
    [g, e].forEach(x => x.scale(FINESSE, FINESSE, 1));
    flecheGeo = [g, e];
  }
  const o = new THREE.Group(); o.name = 'fleche'; o.add(new THREE.Mesh(flecheGeo[1], M().encre), new THREE.Mesh(flecheGeo[0], M().fleche)); o.children.forEach(m => { m.raycast = () => {}; }); return o;
}

/** Corde vivante d'un arc tenu en main. */
export interface Corde { /** tire la corde jusqu'à ce point (repère de l'arc), ou la relâche (null) */ tirer(main: THREE.Vector3 | null): void; pli: number; milieu: THREE.Vector3; fleche: THREE.Group; bouts: Bouts }

/** Pose la corde et la flèche (cachée) sur l'arc `g` ; `bois` : les formes à plier avec elle. */
export function corder(g: THREE.Group, bois: THREE.Mesh[], b: Bouts): Corde {
  const cordes = new THREE.InstancedMesh(brin(), M().brin, 2); cordes.name = 'corde'; cordes.frustumCulled = false; cordes.raycast = () => {}; g.add(cordes); // les deux brins en un seul dessin
  const f = fleche(); f.visible = false; g.add(f);
  const Y = new THREE.Vector3(0, 1, 0), ph = plier(b.haut, b), pb = plier(b.bas, b), repos = b.haut.clone().lerp(b.bas, b.haut.y / (b.haut.y - b.bas.y));
  const co: Corde = { pli: 0, milieu: repos.clone(), fleche: f, bouts: b, tirer(main) {
    co.milieu.copy(main || repos); co.pli = main ? pli(b, main) : 0;
    bois.forEach(m => { if (m.morphTargetInfluences) m.morphTargetInfluences[0] = co.pli; });
    [b.haut.clone().addScaledVector(ph, co.pli), b.bas.clone().addScaledVector(pb, co.pli)].forEach((bout, i) => {
      const d = bout.sub(co.milieu), l = d.length();
      cordes.setMatrixAt(i, new THREE.Matrix4().compose(co.milieu, new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, l, 1)));
    });
    cordes.instanceMatrix.needsUpdate = true;
  } };
  co.tirer(null);
  return co;
}

/** Durée du vol (ms) pour une distance en cases : un éclair, mais assez pour que l'œil suive. */
export const volMs = (cases: number) => 90 + 25 * cases;
/** Traînée derrière la flèche en vol : un trait de pinceau qui s'efface, cœur bambou bordé d'encre pour se lire sur la neige comme la nuit. */
export function trainee(): THREE.Group {
  const o = new THREE.Group(); o.name = 'trainee';
  ([[0.013, INK.line, 0.6, 4], [0.0065, SILLAGE, 0.95, 5]] as const).forEach(([r, color, force, ordre]) => {
    const g = new THREE.CylinderGeometry(r * FINESSE, r * FINESSE * 0.15, 1, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5), p = g.attributes.position, c = new Float32Array(p.count * 4), k = new THREE.Color(color);
    for (let i = 0; i < p.count; i++) c.set([k.r, k.g, k.b, p.getZ(i) > -0.5 ? force : 0], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); m.raycast = () => {}; m.renderOrder = ordre; o.add(m);
  });
  return o;
}
