/** Caméra de l'arène qui accompagne le pion qui joue (PC seulement ; « cadrage de l'action » choisi par Hervé le 21/12/2026) :
 *  la vue montre le pion qui joue et les cases où il peut aller, puis autant que possible ses cibles et l'ennemi le plus proche. À chaque
 *  nouveau pion, elle glisse vers lui ; pendant son tour, elle ne bouge que si ce groupe n'est plus à l'écran. Elle ne sort jamais de l'arène.
 *  Même grossissement du début à la fin du combat (Hervé, 27/12/2026 : à chaque tour, elle avançait puis reculait) : elle glisse sans zoomer.
 *  Calcul seul, sans dessin : positions en cases, (0, 0) = milieu de l'arène. `?cam=non` : caméra fixe, pour comparer. */
export interface Pt { x: number; z: number }
/** Vue : point du sol au centre de l'écran et grossissement (1 = toute l'arène). */
export interface CamView extends Pt { zoom: number }
export const OVERVIEW: CamView = { x: 0, z: 0, zoom: 1 };

/** Grossissement du combat : assez près pour suivre l'action, assez large pour montrer toutes les cases d'un pion rapide. */
export const COMBAT_ZOOM = 1.3;
/** Place gardée au fond de la vue (en cases) pour la tête, l'arme et les étoiles des pions de la dernière rangée, sinon coupées en haut de l'écran. */
export const HEAD = 0.7;
/** En dessous de ce chemin (en cases), la vue ne se déplace pas : un si petit mouvement ne montre rien de plus. */
const PETIT = 0.5;

/** Ces points sont-ils dans la vue, à plat (sans perspective ni bandeau) ? */
export const dansVue = (half: Pt) => (v: CamView, pts: Pt[]) => pts.every(p => Math.abs(p.x - v.x) <= half.x / v.zoom + 1e-6 && Math.abs(p.z - v.z) <= half.z / v.zoom + 1e-6);

/** Vue voulue pour le pion qui joue (`null` : toute l'arène). `cases` : où il peut aller, toujours montrées ; `autour` : cibles et ennemi le plus proche, montrés si la vue le permet ;
 *  `half` : demi-taille de l'arène ; `cur` : vue actuelle (rendue telle quelle si elle convient) ; `zoom` : grossissement du combat, qui ne baisse que si les cases n'y tiennent pas ;
 *  `nouveau` : un autre pion vient de prendre la main ; `voit` : ces points sont-ils vraiment à l'écran avec cette vue ? */
export function camGoal(actif: Pt | null, cases: Pt[], autour: Pt[], half: Pt, cur: CamView, zoom = COMBAT_ZOOM, nouveau = true, voit = dansVue(half)): CamView {
  if (!actif) return OVERVIEW;
  const tete = { x: actif.x, z: actif.z - HEAD }, du = [actif, tete, ...cases], tout = [...du, ...autour];
  const milieu = (l: Pt[]) => { const xs = l.map(p => p.x), zs = l.map(p => p.z); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }; };
  if (!nouveau && Math.abs(cur.zoom - zoom) < 1e-6 && voit(cur, tout)) return cur; // tout est déjà à l'écran : on ne touche à rien
  const a = milieu(tout), b = milieu(du);
  for (let z = zoom; z >= 1.05; z -= 0.05) {
    const k = 1 - 1 / z, lim = (v: number, h: number) => Math.max(-h * k, Math.min(h * k, v)); // le bord de la vue ne dépasse pas le bord de l'arène
    const vue = (p: Pt, q: Pt, t: number): CamView => ({ x: lim(p.x + (q.x - p.x) * t, half.x), z: Math.max(-half.z * k - HEAD * Math.min(1, k * 4), Math.min(half.z * k, p.z + (q.z - p.z) * t)), zoom: z });
    const T = [0, 0.25, 0.5, 0.75, 1], pion = { x: actif.x, z: actif.z - HEAD / 2 };
    // au plus près du pion qui joue tant que tout le groupe se voit ; sinon, du groupe entier vers le pion et ses cases seulement
    const v = T.map(t => vue(pion, a, t)).find(o => voit(o, tout)) || T.map(t => vue(a, b, t)).find(o => voit(o, du));
    if (v) return Math.abs(cur.zoom - z) < 1e-6 && Math.hypot(v.x - cur.x, v.z - cur.z) < PETIT && voit(cur, du) ? cur : v;
  }
  return OVERVIEW;
}

/** Vue centrée sur le pion cliqué, même au bord de l'arène ; le zoom du joueur est gardé, sauf si toute l'arène est montrée : on s'approche juste assez pour le centrer. */
export const camOn = (p: Pt, zoom: number): CamView => ({ x: p.x, z: p.z - HEAD / 2, zoom: zoom > 1.05 ? zoom : COMBAT_ZOOM });

/** Durée du glissement (ms) : plus long quand la vue va loin, jamais brusque. */
export const camMs = (a: CamView, b: CamView) => Math.min(1200, 700 + 120 * Math.hypot(b.x - a.x, b.z - a.z));
/** Vue entre deux vues, à l'avancée k (0..1) : départ et arrivée en douceur. */
export function camAt(a: CamView, b: CamView, k: number): CamView {
  const u = Math.max(0, Math.min(1, k)), s = u * u * u * (u * (u * 6 - 15) + 10);
  return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, zoom: a.zoom * Math.pow(b.zoom / a.zoom, s) };
}
