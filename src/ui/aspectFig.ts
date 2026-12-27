/** Aspect des figurines (essai demandé par Hervé, 27/12/2026 ; atelier F9, onglet « Figurines ») : le jeu garde « actuel » partout ailleurs.
 *  Chaque camp a le sien, pour comparer deux hommes côte à côte. Tout passe par des réglages partagés : rien n'est refait quand l'aspect change. */
import * as THREE from 'three';
import type { Player } from '../engine/board';

export type Aspect = 'actuel' | 'fin' | 'meshy';
interface Reglage { nom: string; /** contour à l'encre : part de son épaisseur, puis recul en profondeur (plus d'éclats noirs dans les plis) */ trait: [number, number]; /** ombrage doux au lieu des quatre tons d'estampe */ doux: boolean; /** force de la carte de relief, en part de celle du jeu */ relief: number; /** plateau : exposant qui éclaircit la peinture (plus petit, plus clair), puis part de la teinte du clan dans les noirs */ plateau: [number, number] }
export const ASPECTS: Record<Aspect, Reglage> = {
  actuel: { nom: 'Jeu actuel', trait: [1, 0], doux: false, relief: 1, plateau: [0.72, 1] },
  fin: { nom: 'Trait fin', trait: [0.5, 0.04], doux: false, relief: 1, plateau: [0.72, 1] },
  // la figurine de Meshy, avec seulement la peinture ravivée du jeu ; sur le plateau, éclaircie davantage, sans teinte de clan
  meshy: { nom: 'Meshy ravivée', trait: [0, 0], doux: true, relief: 0.5, plateau: [0.64, 0] },
};
const vus: [Aspect, Aspect] = ['actuel', 'actuel'];
/** Réglages lus par les matières de chaque camp. */
export const REGLAGES = [0, 1].map(() => ({ uTrait: { value: new THREE.Vector2(1, 0) }, uPlateau: { value: new THREE.Vector2(0.72, 1) } }));
export const aspectDe = (camp: Player) => vus[camp];
/** Camp d'une figurine, d'après son fichier (« roi-hishi ») ou le harnais de son cheval (« brun-1 »). */
export const campDe = (cle: string): Player => (/(mitsuboshi|-1)$/.test(cle) ? 1 : 0);
let douxTex: THREE.DataTexture | null = null;
/** Ombrage continu : 130 à l'ombre, 255 en pleine lumière. */
export function ombrageDoux() {
  if (douxTex) return douxTex;
  const d = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const v = 130 + 125 * i / 255; d.set([v, v, v, 255], i * 4); }
  douxTex = new THREE.DataTexture(d, 256, 1, THREE.RGBAFormat); douxTex.minFilter = douxTex.magFilter = THREE.LinearFilter; douxTex.needsUpdate = true; return douxTex;
}
const suivent: (() => void)[] = [];
/** Appelé à chaque changement d'aspect (matières déjà créées). */
export function aChaqueAspect(f: () => void) { suivent.push(f); }
export function setAspect(camp: Player, a: Aspect) {
  if (vus[camp] === a) return; vus[camp] = a;
  REGLAGES[camp].uTrait.value.set(...ASPECTS[a].trait); REGLAGES[camp].uPlateau.value.set(...ASPECTS[a].plateau); suivent.forEach(f => f());
}
