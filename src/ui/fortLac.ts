/* Fort d'Ōmi, 1538 (place C « Le fort du lac » choisie par Hervé, 26/12/2026) : le lac ferme tout le fond du champ ; au bout d'un pont, à droite, un fort
   de terre et de bois sur sa levée. Porte, tour et logis : modèles Meshy d'Hervé ; terre, palissades, barques et eau : dessinées ici.
   Seul lieu propre à une province, réservé à la bataille du château. Même repère que `abords.ts` : x depuis le milieu du champ, z depuis sa dernière rangée. */
import * as THREE from 'three';
import * as E from './estampe3d';
import { distanceLigne, longueur } from './distances';
import { eauVivante } from './eau3d';
import type { Pose } from './objets3d';

type P2 = [number, number];
const ad = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Rive du lac, de gauche à droite : elle longe le fond du champ, puis descend le long de son coin droit. */
export const RIVE: P2[] = [[-40, 1.5], [-20, -0.6], [-13, -1.7], [-8, -2.5], [-3, -2.35], [1.5, -2.5], [4.6, -2.05], [6.4, -0.45], [7.8, 1.65], [9.6, 3.6], [12.5, 5.1], [18, 6.6], [40, 9.9]];
/** Hauteur de l'eau, un peu sous l'herbe du champ. */
export const LAC_Y = 0.03;
/** Porte du fort et sens où elle regarde (vers le champ). L'enceinte se mesure depuis elle : u le long du rempart, v vers l'intérieur. */
export const PORTE = { x: 9.05, z: -0.5, rot: -0.5, h: 1.85 };
const ENCEINTE = { u0: -3.3, u1: 5.6, v1: 7.5 }, LEVEE = 0.62, SEUIL = 0.34, C = Math.cos(PORTE.rot), S = Math.sin(PORTE.rot);
/** Du plan du fort au repère du champ, et retour. */
export const duFort = (u: number, v: number): P2 => [PORTE.x + u * C - v * S, PORTE.z - u * S - v * C];
const auFort = (x: number, z: number): P2 => { const X = x - PORTE.x, Z = z - PORTE.z; return [X * C - Z * S, -X * S - Z * C]; };
/** Le pont : milieu, longueur du tablier. */
export const PONT = { v: -1.72, h: 1.3, long: 2.7 };
/** Où le chemin quitte la terre. */
export const DEBARCADERE = duFort(0, PONT.v - PONT.long / 2 - 0.1);

/** Distance à la rive : positive sur la terre ferme, négative dans l'eau (le fort n'y compte pas). */
export const rive = (x: number, z: number) => distRive(RIVE, x, z);
const LIGNES = new Map<P2[], (x: number, z: number) => number>();
export function distRive(l: P2[], x: number, z: number) {
  let zr = 0; for (let i = 0; i + 1 < l.length; i++) { const ax = l[i][0], bx = l[i + 1][0]; if (x >= ax && x < bx) zr = l[i][1] + (l[i + 1][1] - l[i][1]) * (x - ax) / (bx - ax); }
  let d = LIGNES.get(l); if (!d) LIGNES.set(l, d = distanceLigne(l)); const m = d(x, z);
  return z > zr ? m : -m;
}
/** Distance au bord de la levée du fort : positive dessus. */
export function enceinte(x: number, z: number) { const [u, v] = auFort(x, z); return Math.min(u - ENCEINTE.u0, ENCEINTE.u1 - u, v + 0.42, ENCEINTE.v1 - v); }
/** Hauteur du sol autour du lac : `terre` = relief sans le lac. */
export function solDuLac(x: number, z: number, terre: number, bruit: (x: number, z: number, k?: number) => number) {
  const tr = (bruit(x * 1.1, z * 1.1, 71) - 0.5) * 0.55 + (bruit(x * 3.2, z * 3.2, 72) - 0.5) * 0.18, w = rive(x, z) + tr, plage = 0.14 * ad(0, 0.9, w) * (1 - ad(3, 6, w)) /* la rive reste au-dessus de l'eau, même là où le chemin la creuse */, h = -0.75 + (terre * ad(0.6, 4, w) + plage + 0.75) * ad(-1.1, 0.35, w);
  const e = enceinte(x, z); if (e < -0.7) return h;
  const [u, v] = auFort(x, z), porte = (1 - ad(0.95, 1.25, Math.abs(u))) * (1 - ad(0.6, 1.7, v)), haut = LEVEE + (SEUIL - LEVEE) * porte + (bruit(x * 1.3, z * 1.3, 73) - 0.5) * 0.06;
  return Math.max(h, -0.75 + (haut + 0.75) * ad(-0.62, 0.02, e + (bruit(x * 2.1, z * 2.1, 74) - 0.5) * 0.14));
}
/** Terre à nu : 1 sur le flanc de la levée, 0 ailleurs. */
export const flanc = (x: number, z: number) => { const e = enceinte(x, z); return ad(-0.75, -0.55, e) * (1 - ad(-0.08, 0.1, e)); };

/** Outils de dessin prêtés par `abords.ts`. */
export interface Outils { cx: number; fond: number; hf(x: number, z: number): number; bois(g: THREE.BufferGeometry, clair?: number): void; bruit(x: number, z: number, k?: number): number; hiver: boolean; vagues?: THREE.Texture; soleil?: THREE.Vector3 }

/** Barque à fond plat : coque en larges planches, arrière carré, avant relevé, deux bancs, une rame couchée. */
export function barque(o: Outils, x: number, z: number, rot: number, s = 1) {
  const pl = (g: THREE.BufferGeometry, k = 1) => o.bois(g.scale(s, s, s).rotateY(rot).translate(x + o.cx, LAC_Y + 0.01, z + o.fond), k);
  const N = 9, coupe = (i: number) => { const t = i / N, l = 0.27 * (t < 0.55 ? 0.86 + 0.14 * t / 0.55 : Math.pow(1 - (t - 0.55) / 0.45, 0.7)) + 0.012, y = 0.2 * Math.pow(Math.max(0, t - 0.45) / 0.55, 2); return { x: -1.05 + 2.1 * t, l, b: l * 0.68, y, h: y + 0.23 + 0.05 * t }; };
  const p: number[] = [], uv: number[] = [], quad = (a: number[], b: number[], c: number[], d: number[], u: number, v: number) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(v, u, v, u + 0.11, v + 0.2, u + 0.11, v, u, v + 0.2, u + 0.11, v + 0.2, u); };
  for (let i = 0; i < N; i++) { const a = coupe(i), b = coupe(i + 1), u = i * 0.1;
    for (const c of [-1, 1]) { quad([a.x, a.y, a.b * c], [b.x, b.y, b.b * c], [b.x, b.h, b.l * c], [a.x, a.h, a.l * c], u, 0.12); quad([a.x, a.h, a.l * c], [b.x, b.h, b.l * c], [b.x, b.h, b.l * c * 0.84], [a.x, a.h, a.l * c * 0.84], u, 0.6); quad([a.x, a.h, a.l * c * 0.84], [b.x, b.h, b.l * c * 0.84], [b.x, b.y + 0.05, b.b * c * 0.8], [a.x, a.y + 0.05, a.b * c * 0.8], u, 0.35); }
    quad([a.x, a.y + 0.05, -a.b * 0.8], [b.x, b.y + 0.05, -b.b * 0.8], [b.x, b.y + 0.05, b.b * 0.8], [a.x, a.y + 0.05, a.b * 0.8], u, 0.72); }
  { const a = coupe(0); quad([a.x, a.y, -a.b], [a.x, a.y, a.b], [a.x, a.h, a.l], [a.x, a.h, -a.l], 0, 0.3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); pl(g, 1.25);
  for (const X of [-0.5, 0.25]) pl(new THREE.BoxGeometry(0.15, 0.03, 0.5).translate(X, 0.2, 0), 1.45);
  pl(new THREE.BoxGeometry(1.35, 0.025, 0.035).rotateY(0.09).translate(-0.12, 0.27, 0.1), 1.6);
}
/** Palissade : pieux serrés et inégaux, taillés en pointe, deux traverses du côté du fort. */
export function palissade(o: Outils, a: P2, b: P2, graine: number) {
  const L = longueur(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.15), r = E.rng(graine), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t + o.cx, z = a[1] + (b[1] - a[1]) * t + o.fond, y = o.hf(x, z) - 0.1, h = 0.66 + r() * 0.13, q = 0.06 + r() * 0.012;
    o.bois(new THREE.CylinderGeometry(q * 0.94, q, h, 6, 1, true).translate(0, h / 2, 0).rotateZ((r() - 0.5) * 0.05).rotateY(r() * 6).translate(x, y, z), 1.15 + r() * 0.6); o.bois(new THREE.ConeGeometry(q * 0.94, 0.11, 6, 1, true).translate(0, h + 0.055, 0).rotateY(r() * 6).translate(x, y, z), 1.7 + r() * 0.3); }
  for (const k of [0.22, 0.5]) { const m = Math.max(1, Math.round(L / 1.6)); for (let i = 0; i < m; i++) { const t = (i + 0.5) / m, x = a[0] + (b[0] - a[0]) * t + o.cx, z = a[1] + (b[1] - a[1]) * t + o.fond; o.bois(new THREE.BoxGeometry(L / m, 0.05, 0.04).translate(0, 0, -0.08).rotateY(ry).translate(x, o.hf(x, z) + k, z), 1.4); } }
}
/** Pied de la levée : rondins serrés et inégaux, battus dans la vase pour que les vagues n'emportent pas la terre. */
function soutien(o: Outils, a: P2, b: P2, graine: number) {
  const L = longueur(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.17), r = E.rng(graine);
  for (let i = 0; i <= n; i++) { const t = i / n, h = 0.62 + r() * 0.14, q = 0.075 + r() * 0.018; o.bois(new THREE.CylinderGeometry(q * 0.93, q, h, 7, 1).translate(0, h / 2, 0).rotateZ((r() - 0.5) * 0.06).rotateY(r() * 6).translate(a[0] + (b[0] - a[0]) * t + o.cx, LAC_Y - 0.3, a[1] + (b[1] - a[1]) * t + o.fond + (r() - 0.5) * 0.04), 0.95 + r() * 0.5); }
}
/** Corbeille à feu (kagaribi) : trois perches liées, une corbeille de fer, des bûches ; allumée à la nuit tombée. Rend la place de la flamme. */
export function corbeille(o: Outils, [x, z]: P2) {
  const X = x + o.cx, Z = z + o.fond, y = o.hf(X, Z) - 0.04, H = 0.62;
  for (let i = 0; i < 3; i++) o.bois(new THREE.CylinderGeometry(0.018, 0.022, H * 1.12, 5, 1, true).translate(0, H * 0.56, 0).rotateZ(0.34).translate(0.19, 0, 0).rotateY(i * 2.094 + 0.4).translate(X, y, Z), 0.9);
  o.bois(new THREE.CylinderGeometry(0.15, 0.085, 0.15, 9, 1, true).translate(X, y + H + 0.02, Z), 0.3); for (let i = 0; i < 4; i++) o.bois(new THREE.CylinderGeometry(0.026, 0.026, 0.27, 5).rotateZ(1.35).rotateY(i * 0.8).translate(X, y + H + 0.07 + i * 0.022, Z), 1.1);
  return { x: X, y: y + H + 0.27 - 0.8 * 0.62, z: Z, h: 0.8 };
}
/** L'eau : transparente au bord, sombre au large ; l'hiver, un liseré de glace pâle contre la rive. */
const lac = (o: Outils) => etendue(o, rive, { peu: o.hiver ? 0x87928f : 0x82907c, creux: o.hiver ? 0x4d5f66 : 0x4c625f, bord: 0xc9d0cf, large: 0.17, fort: o.hiver ? 0.62 : 0 });
/** Lac ou mer : `bord`, `large`, `fort` = le liseré contre la rive, glace d'un lac ou écume d'une mer. */
export function etendue(o: Outils, rive: (x: number, z: number) => number, t: { peu: number; creux: number; bord: number; large: number; fort: number; /** la mer va plus loin qu'un lac */ mer?: boolean }) {
  const xs: number[] = [], zs: number[] = []; for (let x = -27; x <= 27; x += 0.24) xs.push(x); for (let z = 11; z > -21; z -= z > -6 ? 0.24 : 0.8) zs.push(z); if (t.mer) { for (let i = 1; i < 9; i++) { xs.unshift(-27 - i * 4); xs.push(27 + i * 4); } for (let z = -24; z > -62; z -= 4) zs.push(z); }
  const P: number[] = [], C: number[] = [], F: number[] = [], N: number[] = [], I: number[] = [], H = new Float32Array(xs.length * zs.length), L = new Uint8Array(xs.length * zs.length) /* 1 : au bord du lac ; les creux des marais du champ ont déjà leur eau */, peu = new THREE.Color(t.peu), creux = new THREE.Color(t.creux), glace = new THREE.Color(t.bord), c = new THREE.Color();
  zs.forEach((z, j) => xs.forEach((x, i) => { L[j * xs.length + i] = +(rive(x, z) < 1.1); const X = x + o.cx, Z = z + o.fond, p = LAC_Y - (H[j * xs.length + i] = o.hf(X, Z)), f = ad(0, 0.5, p), g = t.fort ? (1 - ad(t.large - 0.04, t.large, p + (o.bruit(X * 1.7, Z * 1.7, 75) - 0.5) * 0.26 + (o.bruit(X * 5, Z * 5, 77) - 0.5) * 0.08)) * t.fort : 0;
    c.copy(peu).lerp(creux, f).lerp(glace, g); P.push(X, -Z, 0); C.push(c.r, c.g, c.b, ad(-0.01, 0.05, p) * (0.6 + 0.36 * Math.max(f, g))); F.push(0.6 * f * (1 - g)); N.push(0, 0, 1); }));
  const w = xs.length; for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, b = a + 1, d = a + w, e = d + 1; if (L[a] && L[b] && L[d] && L[e] && Math.min(H[a], H[b], H[d], H[e]) < LAC_Y) I.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aEau', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aProf', new THREE.Float32BufferAttribute(F, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  if (o.vagues) return eauVivante(g, LAC_Y, 'A', o.vagues, o.soleil);
  const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: E.INK.water, gradientMap: E.toonRamp() })); m.rotation.x = -Math.PI / 2; m.position.y = LAC_Y; m.name = 'eau'; return m; // essais sans peinture
}
/** Flamme à allumer le soir, mesurée comme une lanterne. */
export interface Feu { x: number; y: number; z: number; h: number }
/** Tout le fort et son lac ; rend l'eau à part, et les objets d'Hervé à poser. */
export function construireFort(o: Outils): { eau: THREE.Mesh; poses: Pose[]; feux: Feu[] } {
  const poses: Pose[] = [], mettre = (k: Pose['k'], [x, z]: P2, h: number, rot: number, y?: number, plus: Partial<Pose> = {}) => { const X = x + o.cx, Z = z + o.fond; poses.push({ k, x: X, y: y ?? o.hf(X, Z) - 0.03, z: Z, h, rot, ...plus }); };
  mettre('fort-porte', duFort(0, 0.25), PORTE.h, PORTE.rot); mettre('fort-tour', duFort(-2.5, 0.75), 2.4, PORTE.rot); mettre('fort-tour', duFort(4.6, 0.85), 2.4, PORTE.rot); mettre('fort-logis', duFort(1.3, 3), 1.8, PORTE.rot);
  { const [x, z] = duFort(0, PONT.v), X = x + o.cx, Z = z + o.fond; poses.push({ k: 'pont', x: X, y: 0.3 - 0.56 * PONT.h, z: Z, h: PONT.h, rot: PORTE.rot + Math.PI / 2, sz: 0.85 }); }
  const { u0, u1, v1 } = ENCEINTE, d = 0.2; palissade(o, duFort(u0 + d, -0.12), duFort(-1.12, -0.12), 5); palissade(o, duFort(1.12, -0.12), duFort(u1 - d, -0.12), 7); palissade(o, duFort(u0 + d, v1 - d), duFort(u0 + d, -0.12), 9); palissade(o, duFort(u1 - d, -0.12), duFort(u1 - d, v1 - d), 11);
  soutien(o, duFort(u0 - 0.36, -0.8), duFort(-0.85, -0.8), 13); soutien(o, duFort(0.85, -0.8), duFort(u1 + 0.36, -0.8), 15); soutien(o, duFort(u0 - 0.38, 4.2), duFort(u0 - 0.38, -0.8), 17);
  const feux = [corbeille(o, duFort(-1.32, -0.3)), corbeille(o, duFort(1.32, -0.3))];
  barque(o, -5.6, -3.7, 0.28); barque(o, -2.2, -4.7, -0.2, 0.95); barque(o, 5.6, -2.75, 1.9, 0.9);
  const r = E.rng(1538); for (let i = 0, n = 0; i < 900 && n < 46; i++) { // la rive : roseaux par bouquets, quelques pierres mouillées ; rien devant le pont
    const x = -17 + r() * 27, z = -4 + r() * 8, w = rive(x, z), X = x + o.cx, Z = z + o.fond, h = o.hf(X, Z); if (Math.abs(w) > 0.6 || h > LAC_Y + 0.05 || h < LAC_Y - 0.22 || enceinte(x, z) > -1 || longueur(x - DEBARCADERE[0], z - DEBARCADERE[1]) < 1.3 || Math.abs(x) < 1.3) continue;
    if (o.bruit(x * 0.7, z * 0.7, 76) > 0.5) { mettre('roseaux', [x, z], 0.36 + r() * 0.24, r() * 6.28); n++; } else if (r() < 0.35) { mettre('rochers-petit', [x, z], 0.14 + r() * 0.2, r() * 6.28); n++; } }
  for (let i = 0; i < 26; i++) { const bord = r(), p = bord < 0.72 ? duFort(ENCEINTE.u0 + r() * (u1 - u0), -1 - r() * 0.26) : duFort(u0 - 0.6 - r() * 0.24, r() * 5), [u] = auFort(...p); if (Math.abs(u) < 1.15) continue; // pierres au pied de la levée, contre les vagues
    const h = 0.16 + r() * r() * 0.34; mettre(h > 0.36 ? 'rochers' : 'rochers-petit', p, h, r() * 6.28, Math.max(LAC_Y - 0.1, o.hf(p[0] + o.cx, p[1] + o.fond) - h * 0.25)); }
  return { eau: lac(o), poses, feux };
}
