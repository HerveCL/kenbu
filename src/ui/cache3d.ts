/** Kenbu – un arbre cache-t-il vraiment un pion ? (Hervé, 23/12/2026 : des arbres qui ne masquaient rien étaient transparents, d'autres qui
 *  masquaient un pion ne l'étaient pas.) La vraie forme de l'arbre est rangée dans une grille de petits cubes, et on suit le regard,
 *  du pion jusqu'à la caméra. Aucun affichage : testé sans navigateur. */
export interface P3 { x: number; y: number; z: number }
/** Forme d'un modèle : facettes de chaque cube (numéros de points, trois par trois), coin bas de la grille, côté d'un cube. */
export interface Volume { cubes: Map<number, number[]>; pos: ArrayLike<number>; n: [number, number, number]; o: [number, number, number]; c: number }

/** Range les facettes d'un modèle dans une grille (`fin` cubes sur le plus grand côté). */
export function volume(pos: ArrayLike<number>, idx: ArrayLike<number> | null, fin = 28): Volume {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); }
  const c = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-6) / fin, n = [0, 1, 2].map(k => Math.floor((hi[k] - lo[k]) / c) + 1) as [number, number, number];
  const v: Volume = { cubes: new Map(), pos, n, o: lo as [number, number, number], c }, nb = idx ? idx.length : pos.length / 3;
  for (let t = 0; t + 2 < nb; t += 3) {
    const [a, b, d] = [0, 1, 2].map(k => (idx ? idx[t + k] : t + k) * 3), long = (p: number, q: number) => Math.hypot(pos[p] - pos[q], pos[p + 1] - pos[q + 1], pos[p + 2] - pos[q + 2]);
    const m = Math.max(1, Math.ceil(Math.max(long(a, b), long(b, d), long(d, a)) / c)); // grande facette : autant de points que de cubes traversés
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) {
      const u = i / m, w = j / m, r = 1 - u - w, q = [0, 1, 2].map(k => Math.floor((pos[a + k] * r + pos[b + k] * u + pos[d + k] * w - lo[k]) / c));
      const cube = Math.min(q[0], n[0] - 1) + n[0] * (Math.min(q[1], n[1] - 1) + n[1] * Math.min(q[2], n[2] - 1)), l = v.cubes.get(cube);
      if (!l) v.cubes.set(cube, [a, b, d]); else if (l[l.length - 3] !== a || l[l.length - 2] !== b || l[l.length - 1] !== d) l.push(a, b, d);
    }
  }
  return v;
}
/** Le trait qui part de a, long de d, perce-t-il cette facette ? */
function perce(P: ArrayLike<number>, i: number, j: number, k: number, a: number[], d: number[]) {
  const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], wx = P[k] - P[i], wy = P[k + 1] - P[i + 1], wz = P[k + 2] - P[i + 2];
  const hx = d[1] * wz - d[2] * wy, hy = d[2] * wx - d[0] * wz, hz = d[0] * wy - d[1] * wx, det = ux * hx + uy * hy + uz * hz; if (Math.abs(det) < 1e-12) return false;
  const sx = a[0] - P[i], sy = a[1] - P[i + 1], sz = a[2] - P[i + 2], m = (sx * hx + sy * hy + sz * hz) / det; if (m < 0 || m > 1) return false;
  const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (w < 0 || m + w > 1) return false;
  const l = (wx * qx + wy * qy + wz * qz) / det; return l > 0 && l < 1;
}
/** Le trait de p à q (dans le repère du modèle) rencontre-t-il le modèle ? Les cubes disent où chercher, les vraies facettes répondent :
 *  un cube plein bouchait le jour entre les branches, et un pin s'effaçait sans cacher personne (23/12/2026). */
export function coupe(v: Volume, p: P3, q: P3) {
  const a = [p.x, p.y, p.z], d = [q.x - p.x, q.y - p.y, q.z - p.z]; let t0 = 0, t1 = 1;
  for (let k = 0; k < 3; k++) {
    const bas = v.o[k], haut = bas + v.n[k] * v.c;
    if (Math.abs(d[k]) < 1e-9) { if (a[k] < bas || a[k] > haut) return false; continue; }
    const u = (bas - a[k]) / d[k], w = (haut - a[k]) / d[k]; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w));
  }
  if (t0 >= t1) return false;
  const pas = v.c * 0.4 / Math.hypot(d[0], d[1], d[2]);
  for (let t = t0, vu = -1; t <= t1; t += pas) {
    const [x, y, z] = [0, 1, 2].map(k => Math.floor((a[k] + d[k] * t - v.o[k]) / v.c));
    if (x < 0 || y < 0 || z < 0 || x >= v.n[0] || y >= v.n[1] || z >= v.n[2]) continue;
    const cube = x + v.n[0] * (y + v.n[1] * z); if (cube === vu) continue; vu = cube;
    const l = v.cubes.get(cube); if (l) for (let i = 0; i < l.length; i += 3) if (perce(v.pos, l[i], l[i + 1], l[i + 2], a, d)) return true;
  }
  return false;
}
/** Part cachée du pion (corps ou fanion) à partir de laquelle l'arbre s'efface ; une fois effacé, il ne revient que s'il ne cache presque
 *  plus rien, pour ne pas clignoter quand le fanion bouge au vent. */
export const CACHE = { des: 0.25, garde: 0.1 };
export const aEffacer = (part: number, efface: boolean) => part >= (efface ? CACHE.garde : CACHE.des) && part > 0;
/** Ce qui reste d'un arbre effacé. */
export const EFFACE = 0.32;
