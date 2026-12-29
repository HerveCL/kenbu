/* Barrière de Kiyomi, en Suruga (site final de la deuxième année, choisi par Hervé, 29/12/2026) : une porte de bois en travers de la route, entre la mer et
   la falaise ; le temple au-dessus. Provisoire : la porte, les tours et le logis sont ceux du fort d'Ōmi, en attendant les objets Meshy d'Hervé (crédit de retour
   le 16/01/2027) ; mer, falaise, palissade et panneau de la loi sont dessinés ici. Réservée à la dernière bataille de l'année 2. Même repère que `abords.ts`. */
import * as THREE from 'three';
import * as E from './estampe3d';
import { LAC_Y, barque, corbeille, distRive, etendue, palissade, type Feu, type Outils } from './fortLac';
import type { Pose } from './objets3d';

type P2 = [number, number];
const ad = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Rivage : la mer ferme le fond du champ à gauche et au milieu, puis s'éloigne derrière la porte. */
export const RIVAGE: P2[] = [[-40, 2], [-20, -0.5], [-13, -1.7], [-8, -2.5], [-3, -2.3], [1.5, -2.45], [4.6, -2.2], [6.3, -2.35], [7.7, -3.3], [9.4, -5.4], [11.6, -8.6], [15, -14], [40, -40]];
/** Pied de la falaise, de devant vers le fond ; la roche est à droite. */
export const FALAISE: P2[] = [[17, 12], [15, 6.5], [13, 3.2], [11.7, 1.2], [11.2, -0.6], [11.5, -2.8], [13, -5.6], [16, -10], [26, -20]];
/** La porte, en travers de la bande de terre. u le long de la barrière (vers la falaise), v au-delà. */
export const PORTE_K = { x: 8.75, z: -0.95, rot: -0.42, h: 1.85 };
const C = Math.cos(PORTE_K.rot), S = Math.sin(PORTE_K.rot), HAUT = 2.7;
export const deLaPorte = (u: number, v: number): P2 => [PORTE_K.x + u * C - v * S, PORTE_K.z - u * S - v * C];
/** Le temple, sur la falaise. */
export const TEMPLE_K = { x: 13.6, z: -0.7, h: 2.3 };
export const rivage = (x: number, z: number) => distRive(RIVAGE, x, z);
/** Distance au pied de la falaise : positive dans la roche. */
export function falaise(x: number, z: number) {
  let m = 99, xf = z >= FALAISE[0][1] ? FALAISE[0][0] : FALAISE[FALAISE.length - 1][0];
  for (let i = 0; i + 1 < FALAISE.length; i++) { const [ax, az] = FALAISE[i], [bx, bz] = FALAISE[i + 1], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); if (z <= az && z > bz) xf = ax + ux * (z - az) / uz; }
  return x > xf ? m : -m;
}
/** Hauteur du sol : la grève, puis la falaise en gradins. `terre` = relief sans la mer ni la roche. */
export function solDeKiyomi(x: number, z: number, terre: number, bruit: (x: number, z: number, k?: number) => number) {
  const tr = (bruit(x * 1.1, z * 1.1, 71) - 0.5) * 0.55 + (bruit(x * 3.2, z * 3.2, 72) - 0.5) * 0.18, w = rivage(x, z) + tr, plage = 0.14 * ad(0, 0.9, w) * (1 - ad(3, 6, w));
  const plat = terre * ad(0.6, 4, w) * (1 - ad(-3.4, -1.2, falaise(x, z)) * 0.8), h = -0.75 + (plat + plage + 0.75) * ad(-1.1, 0.35, w), f = falaise(x, z) + (bruit(x * 0.9, z * 0.9, 81) - 0.5) * 0.9 + (bruit(x * 2.6, z * 2.6, 82) - 0.5) * 0.3;
  const seuil = 0.24 * (1 - ad(-0.9, 0.5, barrage(x, z))) * ad(-0.1, 0.8, w); // la porte et le logis au sec, sur une petite levée de terre
  if (f < -0.3) return h + seuil;
  const t = Math.hypot((x - TEMPLE_K.x) / 2.3, (z - TEMPLE_K.z) / 2.1), sommet = HAUT + (bruit(x * 0.35, z * 0.35, 83) - 0.4) * 1.1 * ad(0.9, 1.5, t) + ad(3, 9, f) * 1.1 * ad(1, 2, t), bas = ad(0, 5, z) * 0.9; // plus basse vers l'avant : elle ne cache jamais le champ
  return h + seuil + (sommet - bas) * (0.5 * ad(-0.2, 0.35, f) + 0.14 * ad(0.35, 0.85, f) + 0.36 * ad(0.85, 1.35, f));
}
/** Roche à nu : 1 sur la paroi, 0 ailleurs. */
export const paroi = (x: number, z: number) => { const f = falaise(x, z); return ad(-0.55, -0.05, f) * (1 - ad(1.5, 2.3, f)); };
/** Écart à la barrière et à son logis, négatif dedans : ni arbre ni rocher tiré au hasard. */
export const barrage = (x: number, z: number) => { const X = x - PORTE_K.x, Z = z - PORTE_K.z, u = X * C - Z * S, v = -X * S - Z * C; return Math.max(Math.abs(u) - 3.4, v - 3.6, -v - 1); };

/** La loi des Mitsuboshi, clouée sur un panneau devant la porte : deux poteaux, des planches, un petit toit. */
function panneau(o: Outils, [x, z]: P2, rot: number) {
  const X = x + o.cx, Z = z + o.fond, y = o.hf(X, Z) - 0.05, met = (g: THREE.BufferGeometry, k: number) => o.bois(g.rotateY(rot).translate(X, y, Z), k);
  for (const c of [-1, 1]) met(new THREE.BoxGeometry(0.07, 0.95, 0.07).translate(0.4 * c, 0.47, 0), 1);
  for (let i = 0; i < 3; i++) met(new THREE.BoxGeometry(0.76, 0.145, 0.03).translate(0, 0.46 + i * 0.152, 0.02), 1.75 + i * 0.06);
  for (const c of [-1, 1]) met(new THREE.BoxGeometry(1.02, 0.03, 0.22).rotateX(0.5 * c).translate(0, 0.99, 0.085 * c), 0.75);
  for (let i = 0; i < 4; i++) met(new THREE.BoxGeometry(0.025, 0.3 + (i % 2) * 0.04, 0.012).translate(-0.24 + i * 0.16, 0.62, 0.042), 0.18); // les colonnes d'écriture
}
export function construireBarriere(o: Outils): { eau: THREE.Mesh; poses: Pose[]; feux: Feu[] } {
  const poses: Pose[] = [], r = E.rng(1539), mettre = (k: Pose['k'], [x, z]: P2, h: number, rot: number, y?: number, plus: Partial<Pose> = {}) => { const X = x + o.cx, Z = z + o.fond; poses.push({ k, x: X, y: y ?? o.hf(X, Z) - 0.03, z: Z, h, rot, ...plus }); };
  mettre('fort-porte', deLaPorte(0, 0.2), PORTE_K.h, PORTE_K.rot); mettre('fort-tour', deLaPorte(-1.75, 0.95), 2.2, PORTE_K.rot); mettre('fort-logis', deLaPorte(0.9, 2.75), 1.45, PORTE_K.rot + 0.25);
  mettre('temple', [TEMPLE_K.x, TEMPLE_K.z], TEMPLE_K.h, -0.75);
  // la palissade ferme tout : d'un côté jusque dans la mer, de l'autre contre la roche
  palissade(o, deLaPorte(-4, -0.1), deLaPorte(-1.1, -0.1), 5); palissade(o, deLaPorte(1.1, -0.1), deLaPorte(2.7, -0.1), 7);
  panneau(o, deLaPorte(-1.75, -0.85), PORTE_K.rot);
  const feux = [corbeille(o, deLaPorte(-1.3, -0.35)), corbeille(o, deLaPorte(1.3, -0.35))];
  barque(o, -6.2, -2.05, 0.5); barque(o, -4.9, -2.0, 0.32, 0.92); // tirées sur la grève
  for (let i = 0; i < 90; i++) { // la paroi : gros blocs au pied et sur les gradins
    const j = Math.floor(r() * (FALAISE.length - 2)), t = r(), x = FALAISE[j][0] + (FALAISE[j + 1][0] - FALAISE[j][0]) * t + (r() - 0.35) * 1.7, z = FALAISE[j][1] + (FALAISE[j + 1][1] - FALAISE[j][1]) * t; if (z > 7 || z < -11 || barrage(x, z) < 0.1 && falaise(x, z) < 0.1) continue;
    const f = falaise(x, z), h = f < 0 ? 0.2 + r() * 0.4 : 0.6 + r() * 0.75; mettre(f < 0 ? 'rochers-petit' : (['falaise', 'dresse', 'dalle', 'falaise'] as const)[i % 4], [x, z], h, r() * 6.28, o.hf(x + o.cx, z + o.fond) - h * 0.55); }
  for (let i = 0, n = 0; i < 400 && n < 7; i++) { const x = 11.5 + r() * 9, z = -9 + r() * 13; if (falaise(x, z) < 1.5 || Math.hypot(x - TEMPLE_K.x, z - TEMPLE_K.z) < 2.4) continue; n++; mettre(n % 2 ? 'matsu' : 'pin3', [x, z], 1.5 + r() * 0.8, r() * 6.28); } // pins penchés du bord
  for (let i = 0, n = 0; i < 900 && n < 34; i++) { const x = -18 + r() * 27, z = -5 + r() * 7, w = rivage(x, z); if (Math.abs(w + 0.15) > 0.5 || barrage(x, z) < 0.3 || Math.abs(x) < 1.3 || Math.abs(x + 5.5) < 1.7) continue; n++; const h = 0.14 + r() * r() * 0.5; mettre(h > 0.38 ? 'rochers' : 'rochers-petit', [x, z], h, r() * 6.28, Math.max(LAC_Y - 0.12, o.hf(x + o.cx, z + o.fond) - h * 0.3)); } // pierres noires, mouillées
  return { eau: etendue(o, rivage, { peu: 0x7d8b80, creux: 0x4a5d5b, bord: 0xd3d6cd, large: 0.2, fort: 0.85, mer: true }), poses, feux };
}
