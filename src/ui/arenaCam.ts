/** Caméra de l'arène qui accompagne le pion qui joue (PC seulement ; « cadrage de l'action » choisi par Hervé le 21/12/2026) :
 *  la vue montre le pion qui joue, l'ennemi le plus proche, ses cibles et les cases où il peut aller. Contre les va-et-vient, elle ne bouge
 *  que si ce groupe n'est plus à l'écran, elle ne sort jamais de l'arène et elle glisse en douceur.
 *  Calcul seul, sans dessin : positions en cases, (0, 0) = milieu de l'arène. `?cam=non` : caméra fixe, pour comparer. */
export interface Pt { x: number; z: number }
/** Vue : point du sol au centre de l'écran et grossissement (1 = toute l'arène). */
export interface CamView extends Pt { zoom: number }
export const OVERVIEW: CamView = { x: 0, z: 0, zoom: 1 };

const ZOOM_MIN = 1.1, ZOOM_MAX = 1.6;
/** Place gardée autour du groupe cadré, en cases. */
const MARGIN = 1.2;
/** Place gardée au fond de la vue (en cases) pour la tête, l'arme et les étoiles des pions de la dernière rangée, sinon coupées en haut de l'écran. */
export const HEAD = 0.7;

/** Vue voulue pour le pion qui joue (`null` : toute l'arène). `around` : ennemi le plus proche, cibles et cases atteignables ; `half` : demi-taille de l'arène ; `cur` : vue actuelle (rendue telle quelle si elle convient). */
export function camGoal(active: Pt | null, around: Pt[], half: Pt, cur: CamView): CamView {
  if (!active) return OVERVIEW;
  const at = (x: number, z: number, zoom: number): CamView => { // le bord de la vue ne dépasse pas le bord de l'arène
    const k = 1 - 1 / zoom, lim = (v: number, h: number) => Math.max(-h * k, Math.min(h * k, v));
    return { x: lim(x, half.x), z: Math.max(-half.z * k - HEAD * Math.min(1, k * 4), Math.min(half.z * k, z)), zoom };
  };
  // entièrement à l'écran, à `m` cases du bord (et la tête sous les boutons du haut)
  const hx = half.x / cur.zoom, hz = half.z / cur.zoom, eps = 1e-6;
  const seen = (p: Pt, m: number) => Math.abs(p.x - cur.x) <= hx - m + eps && p.z - cur.z <= hz - m + eps && cur.z - p.z <= hz - HEAD + eps;
  const g = [active, ...around], xs = g.map(p => p.x), zs = g.map(p => p.z);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs) - HEAD, z1 = Math.max(...zs);
  const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, half.x / ((x1 - x0) / 2 + MARGIN), half.z / ((z1 - z0) / 2 + MARGIN)));
  // tout le groupe est déjà à l'écran, à une taille voisine : on ne touche à rien
  if (cur.zoom > 1 && g.every(p => seen(p, 0.5)) && zoom / cur.zoom < 1.4) return cur;
  return at((x0 + x1) / 2, (z0 + z1) / 2, zoom);
}

/** Vue centrée sur le pion cliqué, même au bord de l'arène ; le zoom du joueur est gardé, sauf si toute l'arène est montrée : on s'approche juste assez pour le centrer. */
export const FOCUS_ZOOM = 1.35;
export const camOn = (p: Pt, zoom: number): CamView => ({ x: p.x, z: p.z - HEAD / 2, zoom: zoom > 1.05 ? zoom : FOCUS_ZOOM });

/** Même vue, un cran moins rapprochée, jusqu'à toute l'arène : la vue réelle, en perspective, montre un peu moins de cases devant que prévu ici. */
export function camWider(v: CamView, half: Pt): CamView {
  const zoom = v.zoom - 0.06; if (zoom < 1.05) return OVERVIEW;
  const k = 1 - 1 / zoom;
  return { x: Math.max(-half.x * k, Math.min(half.x * k, v.x)), z: Math.max(-half.z * k - HEAD * Math.min(1, k * 4), Math.min(half.z * k, v.z)), zoom };
}

/** Durée du glissement (ms) : plus long quand la vue va loin, jamais brusque. */
export const camMs = (a: CamView, b: CamView) => Math.min(1200, 700 + 120 * Math.hypot(b.x - a.x, b.z - a.z));
/** Vue entre deux vues, à l'avancée k (0..1) : départ et arrivée en douceur. */
export function camAt(a: CamView, b: CamView, k: number): CamView {
  const u = Math.max(0, Math.min(1, k)), s = u * u * u * (u * (u * 6 - 15) + 10);
  return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, zoom: a.zoom * Math.pow(b.zoom / a.zoom, s) };
}
