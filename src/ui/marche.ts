// Marche des pions en relief, de case en case (Hervé, 20/12/2026 : les pions « sautaient » d'une case à l'autre, sans se tourner
// dans le sens de la marche). Affichage seulement : le chemin est recalculé ici, les règles restent dans engine/.

/** Durée d'un demi-tour sur place (ms). */
export const TURN_MS = 260;
/** Cavalier : au-delà de cet angle (radians), le cheval fait quelques pas quand la figurine se tourne sur place (Hervé, 21/12/2026). */
export const TURN_STEPS = 0.5;

/** Durée d'un pas d'une case à la suivante (ms). */
export const STEP_MS = 560;

/** Plateau : pas plus lent (Hervé, 23/12/2026 : avec des figurines deux fois plus petites, on aime les voir voyager). */
export const PLATEAU_STEP_MS = 800;
/** Plateau : petits pas rapides, pour que les pieds glissent moins sur ces cases, grandes pour eux. */
export const PLATEAU_PAS = 2;

export interface P3 { x: number; y: number; z: number }
/** Arène : démarrage et arrêt brefs (ms), pris en plus des pas. Avant, l'élan prenait une demi-case à chaque bout : sur un déplacement d'une
 *  case, le pion filait deux fois trop vite pour ses jambes et semblait surfer (Hervé, 26/12/2026). */
export const ELAN_MS = 160;
/** Arène : au-delà de cet angle (radians), le pion se tourne d'abord (ms), puis part ; il ne recule plus en glissant. */
export const PIVOT = Math.PI / 3, PIVOT_MS = 170;
export interface Walk { pts: P3[]; t0: number; step: number; /** démarrage et arrêt brefs (ms) ; sans lui, une demi-case d'élan à chaque bout */ elan?: number }

/** Plus court chemin de `from` à `to` dans une grille quelconque (cases repérées par une clé), `cost` = coût d'entrée ou Infinity si fermé. */
export function gridPath<C>(from: C, to: C, keyOf: (c: C) => string, around: (c: C) => C[], cost: (c: C) => number): C[] {
  const kf = keyOf(from), kt = keyOf(to);
  if (kf === kt) return [from];
  const best = new Map<string, number>([[kf, 0]]), prev = new Map<string, C>(), cells = new Map<string, C>([[kf, from]]);
  const open: { c: C; d: number }[] = [{ c: from, d: 0 }];
  while (open.length) {
    open.sort((a, b) => a.d - b.d);
    const cur = open.shift()!, kc = keyOf(cur.c);
    if (kc === kt) break;
    if (cur.d > (best.get(kc) ?? Infinity)) continue;
    for (const n of around(cur.c)) {
      const kn = keyOf(n), c = kn === kt ? 1 : cost(n); if (!isFinite(c)) continue;
      const d = cur.d + c;
      if (d >= (best.get(kn) ?? Infinity)) continue;
      best.set(kn, d); prev.set(kn, cur.c); cells.set(kn, n); open.push({ c: n, d });
    }
  }
  if (!prev.has(kt)) return [from, to]; // aucun chemin : tout droit
  const out: C[] = [to];
  let k = kt;
  while (k !== kf) { const p = prev.get(k)!; out.unshift(p); k = keyOf(p); }
  return out;
}

/** Durée totale d'une marche (ms). */
export const walkMs = (w: Walk) => (w.pts.length - 1) * w.step + (w.elan || 0);

/** Où en est la marche à l'instant `now` : position, direction du pas en cours, avancée dans la case (0..1) et en tout (0..1). */
export function walkAt(w: Walk, now: number) {
  const n = w.pts.length - 1, u = Math.min(1, Math.max(0, (now - w.t0) / walkMs(w)));
  // vitesse régulière, en démarrant et en s'arrêtant en douceur (une demi-case d'élan à chaque bout)
  const a = w.elan ? w.elan / walkMs(w) : Math.min(0.5 / n, 0.5), s = u < a ? u * u / (2 * a * (1 - a)) : u > 1 - a ? 1 - (1 - u) * (1 - u) / (2 * a * (1 - a)) : (u - a / 2) / (1 - a);
  const x = Math.min(n - 1e-9, s * n), i = Math.max(0, Math.floor(x)), f = Math.min(1, x - i), p = w.pts[i], q = w.pts[i + 1];
  const pos = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f };
  const dx = q.x - p.x, dz = q.z - p.z;
  return { pos, yaw: Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : null, cell: f, steps: x, done: u >= 1 };
}

/** Longueur au sol d'un chemin. */
export const cheminDe = (p: P3[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);

/** Écart d'angle ramené entre -π et π. */
export const angleDiff = (a: number, b: number) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Tourne `cur` vers `want` d'au plus `rate` radians ; renvoie le nouvel angle. */
export const turnToward = (cur: number, want: number, rate: number) => { const d = angleDiff(cur, want); return Math.abs(d) <= rate ? cur + d : cur + Math.sign(d) * rate; };
