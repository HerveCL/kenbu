/* Kenbu – un peu de vie sans squelette (accord d'Hervé le 18/12/2026, en attendant les figurines animées dans Meshy).
   Rien que des mouvements d'ensemble, faits par le code, sur le corps de la figurine (l'anneau au sol ne bouge pas) :
   respiration au repos (PC), pas balancés en marchant, élan vers l'avant pour frapper, recul quand on est touché, chute à la mort.
   Affichage seulement : les règles n'attendent jamais la fin d'un mouvement. */
import * as THREE from 'three';

export type FxKind = 'frappe' | 'tir' | 'touche' | 'mort';
/** Durée de chaque mouvement, en millisecondes. */
export const FX_MS: Record<FxKind, number> = { frappe: 420, tir: 380, touche: 420, mort: 900 };
/** Images par seconde de la respiration au repos : lente, inutile de tout redessiner 60 fois par seconde. */
export const IDLE_FPS = 24;

/** Respiration de la case du pion qui joue (Hervé, 23/12/2026) : 0 au plus sombre, 1 au plus clair, un battement lent toutes les 1,8 s. */
export const SOUFFLE_MS = 1800;
export const souffle = (ms: number) => 0.5 - 0.5 * Math.cos(ms * Math.PI * 2 / SOUFFLE_MS);

/** `lacher` : tir à l'arc, moment où la flèche quitte la corde (ms après t0). */
export interface Fx { kind: FxKind; t0: number; lacher?: number }

/** Partie qui bouge : le corps de la figurine (sans l'anneau au sol), sinon le pion entier. */
export function animPart(obj: THREE.Object3D): THREE.Object3D | null {
  const p = obj.getObjectByName('corps') || obj.children[0] || null;
  if (p && !p.userData.base) p.userData.base = { y: p.position.y, z: p.position.z, sy: p.scale.y };
  return p;
}

/** Remet la partie à sa pose de départ. */
export function rest(p: THREE.Object3D) {
  const b = p.userData.base; if (!b) return;
  p.position.y = b.y; p.position.z = b.z; p.scale.y = b.sy; p.rotation.x = 0; p.rotation.z = 0;
}

/** Pose à l'instant `now` (ms) : respiration (seed = décalage propre au pion), puis le mouvement en cours.
 *  Renvoie vrai tant que le mouvement n'est pas fini. `walk` : avancement d'un déplacement (0 → 1), ou null. */
export function pose(p: THREE.Object3D, now: number, seed: number, breathe: boolean, fx: Fx | undefined, walk: number | null, size = 1) {
  rest(p);
  const b = p.userData.base;
  if (breathe) p.scale.y = b.sy * (1 + 0.014 * Math.sin(now / 1000 * 2.2 + seed));
  if (walk !== null) { // deux pas : balancement de côté et petit rebond
    p.rotation.z = 0.09 * Math.sin(walk * Math.PI * 4);
    p.position.y = b.y + Math.abs(Math.sin(walk * Math.PI * 4)) * 0.05 * size;
  }
  if (!fx) return false;
  const k = (now - fx.t0) / FX_MS[fx.kind];
  if (k < 0) return true; // pas encore commencé (coup reçu en retard sur l'élan)
  const t = Math.min(1, k), arc = Math.sin(Math.PI * t);
  if (fx.kind === 'frappe') { // élan vers l'ennemi puis retour
    const s = t < 0.4 ? t / 0.4 : 1 - (t - 0.4) / 0.6, e = s * s * (3 - 2 * s);
    p.position.z = b.z + 0.32 * size * e; p.rotation.x = 0.28 * e;
  } else if (fx.kind === 'tir') { // l'archer se cale en arrière en lâchant la flèche
    p.position.z = b.z - 0.08 * size * arc; p.rotation.x = -0.12 * arc;
  } else if (fx.kind === 'touche') { // secoué vers l'arrière, tremble un instant
    p.position.z = b.z - 0.16 * size * arc; p.rotation.x = -0.22 * arc; p.rotation.z = 0.06 * Math.sin(t * Math.PI * 6) * (1 - t);
  } else { // mort : tombe à la renverse
    const e = t * t;
    p.rotation.x = -1.35 * e; p.position.y = b.y - 0.05 * size * e; p.position.z = b.z - 0.12 * size * e;
  }
  return k < 1;
}
