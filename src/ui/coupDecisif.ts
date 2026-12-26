/* Kenbu – coup décisif (Hervé, 26/12/2026) : quand le dernier ennemi d'un combat ou un chef tombe, la mort est mise en scène.
   Quelques plans courts, puis l'image se fige en estampe, barrée d'un seul trait vermillon, et l'homme tombe. Une fois par combat,
   environ 5 s, un clic la passe, réglage dans Options > Partie. Affichage seulement : le coup est déjà joué par les règles.
   Quatre scènes selon l'arme et la troupe : duel au sabre, kanabō, flèche (gestes Mixamo assortis, src/assets/coups/,
   préparés par tools/objets/coups.mjs), et « bref » : le coup du jeu, vu de face (éclaireur, cavaliers).
   Les gestes sont gardés sans figurine : rotation de chaque os par rapport à son repos ; chaque figurine les prend d'après sa propre
   pose de repos (Pantin). Le temps de la scène suit l'horloge de l'arène ; le vent ralentit avec l'action et s'arrête avec l'estampe. */
import * as THREE from 'three';
import DONNEES from '../assets/coups/coups.json';
import type { Player, UnitType, WeaponKey } from '../engine/board';
import type { AnimCtl, AnimFig } from './anim3d';
import { fleche, trainee } from './arc3d';
import { Developpe, type Rendu } from './estampeVivante';
import { COUP, IMPACT, jouer, lot, type Bruit } from './son';
import { angleDiff } from './marche';

export type Genre = 'duel' | 'kanabo' | 'fleche' | 'bref';
interface Homme { id: number; owner: Player; type: UnitType }
/** Ce coup mérite-t-il une scène ? Un seul homme touché, et il meurt : dernier ennemi du joueur, ou un chef, dans un camp comme dans l'autre. */
export function decisif(c: { frappeur: Homme | null; blesses: number; morts: Homme[]; restants: Homme[] }): Homme | null {
  const m = c.morts[0]; if (!c.frappeur || c.blesses || c.morts.length !== 1 || m.owner === c.frappeur.owner) return null;
  return m.type === 'roi' || (m.owner === 1 && !c.restants.some(f => f.owner === 1)) ? m : null;
}
/** Scène selon l'arme et les troupes ; `tir` : la figurine a un vrai geste d'archer. */
export function genreDe(a: { type: UnitType; weapon: WeaponKey }, v: { type: UnitType }, tir = true): Genre {
  if (a.weapon === 'yumi') return tir ? 'fleche' : 'bref';
  if (a.type === 'monomi' || a.type === 'cavalier' || v.type === 'cavalier') return 'bref'; // l'éclaireur : un coup rapide, de face (Hervé, 26/12/2026)
  return a.weapon === 'kanabo' ? 'kanabo' : 'duel';
}

// ---------- plans ----------
type P3 = [number, number, number];
/** Caméra : le long de l'axe du coup (vers la victime), de côté, hauteur ; `v` = point regardé. */
interface Cam { p: P3; v: P3; fov: number }
interface Etat {
  /** vue du jeu, poussée vers les deux hommes (0 à 1) */ jeu?: number;
  /** temps du geste (s) : attaquant, victime (null : encore en garde) */ a?: number; b?: number | null;
  cam?: Cam; flou?: number; /** flou du décor : plein au-dessus de sol[0], nul sous sol[1] (part de la hauteur) */ sol?: [number, number]; vig?: number; /** longueur du sillage de la lame (s) */ lame?: number;
  encre?: number; trait?: number; /** vitesse du vent */ vent: number; /** flèche en vol (0 à 1) */ vol?: number; plantee?: boolean; /** arme du vaincu couchée au sol */ aTerre?: boolean; /** retour à la pose du jeu (0 à 1) */ retour?: number;
}
export interface Plan { nom: string; ms: number; f: (u: number, s: number) => Etat }
const S = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, L = (a: number, b: number, u: number) => a + (b - a) * u;
const mel = (a: Cam, b: Cam, u: number): Cam => ({ p: a.p.map((v, i) => L(v, b.p[i], u)) as P3, v: a.v.map((v, i) => L(v, b.v[i], u)) as P3, fov: L(a.fov, b.fov, u) });
/** Caméra qui tourne autour du milieu du duel. */
const autour = (ang: number, d: number, h: number, y: number, dx = 0, fov = 28): Cam => ({ p: [dx - Math.sin(ang) * d, -Math.cos(ang) * d, h], v: [dx, 0, y], fov });
const PI = Math.PI, ESTAMPE = 1150;
const entree: Plan = { nom: 'entree', ms: 300, f: u => ({ jeu: S(u), vent: 1 }) };
const retour = (a: number, b: number): Plan => ({ nom: 'retour', ms: 450, f: u => ({ jeu: 1 - S(u), a, b, aTerre: true, plantee: true, retour: S(u), vent: 1 }) });
const fige = (a: number, b: number, cam: Cam): Plan => ({ nom: 'estampe', ms: ESTAMPE, f: (_, s) => ({ a, b, cam, encre: Math.min(1, s / 0.1), trait: Math.min(1, s / 0.18), plantee: true, vent: 0 }) });

/** Plans d'une scène. `D` : distance entre les deux cases ; `T` : moment où porte le coup du jeu (s) ; `m` : agrandissement quand un cavalier est là. */
export function plansDe(g: Genre, D: number, T = 0.66, m = 1): Plan[] {
  if (g === 'duel') { const cote = autour(PI - 0.3, 3.55, 1.95, 0.68); return [entree,
    { nom: 'garde', ms: 650, f: u => ({ a: L(3.9, 4.5, u), b: L(3.9, 4.5, u), cam: mel(autour(PI - 0.35, 4.3, 2.2, 0.72), autour(PI - 0.2, 4, 2.1, 0.72), u), flou: 2.2, sol: [0.38, 0.62], lame: 0.1, vig: 0.32, vent: 0.9 }) },
    { nom: 'elan', ms: 850, f: u => ({ a: L(4.5, 5.04, u), b: L(4.5, 5.04, u), cam: mel(autour(PI + 1.05, 3.2, 1.75, 0.85, -0.25, 26), autour(PI + 1, 2.9, 1.7, 0.85, -0.25, 26), S(u)), flou: 3.5, sol: [0.45, 0.75], lame: 0.08, vig: 0.4, vent: 0.6 }) },
    { nom: 'coup', ms: 750, f: u => ({ a: L(5.04, 5.34, u), b: L(5.04, 5.34, u), cam: autour(PI - 0.3, L(3.7, 3.55, u), 1.95, 0.68), flou: 3, sol: [0.4, 0.66], lame: 0.1, vig: 0.36, vent: 0.4 }) },
    fige(5.34, 5.34, cote),
    { nom: 'chute', ms: 1500, f: u => { const t = L(5.36, 7.2, u ** 1.25); return { a: t, b: t, cam: mel(autour(PI + 0.5, 4.1, 2.2, 0.6), autour(PI + 0.35, 4.6, 2.45, 0.48), S(u)), flou: 2, sol: [0.3, 0.55], vig: 0.32, vent: 1 }; } },
    retour(7.2, 7.4)]; }
  if (g === 'kanabo') { const cote: Cam = { p: [-0.35, 3.2, 1.45], v: [-0.3, 0, 0.66], fov: 30 }, d = (a: number, b: number, u: number) => ({ a: L(a, b, u), b: L(a, b, u) }); return [entree,
    { nom: 'pied', ms: 750, f: u => ({ ...d(1.13, 1.6, u), cam: mel({ p: [-0.75, 3.5, 1.35], v: [-0.5, 0, 0.72], fov: 30 }, { p: [-0.65, 3.35, 1.3], v: [-0.4, 0, 0.68], fov: 30 }, u), flou: 2.6, sol: [0.4, 0.66], vig: 0.34, vent: 0.7 }) },
    { nom: 'genoux', ms: 500, f: u => ({ ...d(1.68, 2.1, u), cam: mel({ p: [-2.1, 2.3, 1.75], v: [0.1, -0.1, 0.5], fov: 30 }, { p: [-2, 2.15, 1.7], v: [0.1, -0.1, 0.48], fov: 29 }, u), flou: 2.4, sol: [0.3, 0.55], vig: 0.36, vent: 0.7 }) },
    { nom: 'arme', ms: 850, f: u => ({ ...d(2.3, 2.74, u ** 0.9), cam: mel({ p: [1.15, 2.1, 0.75], v: [-0.75, 0, 0.92], fov: 32 }, { p: [1.05, 1.95, 0.72], v: [-0.7, 0, 0.95], fov: 31 }, S(u)), flou: 2.8, sol: [0.55, 0.85], lame: 0.1, vig: 0.4, vent: 0.5 }) },
    { nom: 'coup', ms: 320, f: u => ({ ...d(2.7, 2.83, u), cam: cote, flou: 3, sol: [0.4, 0.66], lame: 0.09, vig: 0.36, vent: 0.4 }) },
    fige(2.83, 2.83, cote),
    { nom: 'chute', ms: 1350, f: u => ({ ...d(2.85, 3.9, u ** 1.2), cam: mel({ p: [-0.2, 3.6, 1.7], v: [-0.2, 0, 0.55], fov: 30 }, { p: [0, 3.9, 1.95], v: [-0.15, 0, 0.42], fov: 30 }, S(u)), flou: 2, sol: [0.3, 0.55], vig: 0.32, aTerre: true, vent: 1 }) },
    retour(4.3, 4.6)]; }
  const haut = (c: Cam): Cam => ({ p: [c.p[0], c.p[1] * m, c.p[2] * m], v: [c.v[0], c.v[1], c.v[2] * m], fov: c.fov }); // un cavalier : plus loin, plus haut
  const chute: Plan = { nom: 'chute', ms: 1450, f: u => ({ a: g === 'fleche' ? 1.4 : L(T, T * 1.6, u), b: L(0.12, 2.1, u ** 1.2), plantee: true, cam: haut(mel({ p: [D - 1.5, 3, 1.75], v: [D + 0.1, 0, 0.58], fov: 30 }, { p: [D - 1.1, 3.3, 1.75], v: [D + 0.35, 0, 0.32], fov: 30 }, S(u))), flou: 2, sol: [0.3, 0.55], vig: 0.32, vent: 1 }) };
  if (g === 'fleche') { const cote = haut({ p: [D - 1.5, 2.7, 1.55], v: [D - 0.5, 0, 0.74], fov: 30 }); return [entree,
    { nom: 'corde', ms: 950, f: u => ({ a: L(0.42, 0.82, u), b: null, cam: haut(mel({ p: [2, 1.75, 1.15], v: [0.12, 0, 1], fov: 29 }, { p: [1.8, 1.5, 1.1], v: [0.14, 0, 1.06], fov: 26 }, S(u))), flou: 3, sol: [0.5, 0.85], vig: 0.36, vent: 0.8 }) },
    { nom: 'visee', ms: 600, f: u => ({ a: u < 0.75 ? L(0.8, 0.895, u / 0.75) : L(0.905, 0.96, (u - 0.75) / 0.25), b: null, ...(u >= 0.75 ? { vol: L(0.03, 0.3, (u - 0.75) / 0.25) } : {}), cam: haut(mel({ p: [-1.7, 0.75, 1.45], v: [D * 0.5, -0.05, 0.8], fov: 30 }, { p: [-1.6, 0.7, 1.42], v: [D * 0.5, -0.05, 0.8], fov: 28 }, u)), flou: 1.6, sol: [0.35, 0.7], vig: 0.4, vent: 0.4 }) },
    ...(D > 2.2 ? [{ nom: 'vol', ms: 650, f: (u: number): Etat => { const x = L(0.12, 0.8, u) * D; return { a: 1, b: null, vol: L(0.12, 0.8, u), cam: { p: [x - 0.62, 0.85, 1.2 * m], v: [x + 1, -0.1, 0.86 * m], fov: 36 }, flou: 2.2, sol: [0.6, 0.95], vig: 0.4, vent: 0.2 }; } }] : []),
    { nom: 'coup', ms: 260, f: u => ({ a: 1.1, b: u < 0.5 ? null : L(0, 0.1, (u - 0.5) / 0.5), ...(u < 0.5 ? { vol: L(0.6, 0.97, u / 0.5) } : { plantee: true }), cam: cote, flou: 2.6, sol: [0.4, 0.66], vig: 0.36, vent: 0.3 }) },
    fige(1.1, 0.1, cote), chute, retour(1.4, 2.3)]; }
  // le coup du jeu, vu de face : court et presque sans ralenti
  const cote = haut({ p: [D * 0.5 - 0.25, 3.1, 1.85], v: [D * 0.5 + 0.1, 0, 0.7], fov: 30 });
  return [entree,
    { nom: 'elan', ms: 650, f: u => ({ a: L(0, T * 0.45, u), b: null, cam: haut(mel({ p: [D + 1.9, 1.25, 1.95], v: [0.1, -0.1, 0.75], fov: 30 }, { p: [D + 1.75, 1.15, 1.85], v: [0.25, -0.1, 0.75], fov: 28 }, S(u))), flou: 2.6, sol: [0.4, 0.7], lame: 0.07, vig: 0.38, vent: 0.7 }) },
    { nom: 'coup', ms: 700, f: u => ({ a: L(T * 0.45, T, u), b: u < 0.9 ? null : L(0, 0.06, (u - 0.9) / 0.1), cam: cote, flou: 3, sol: [0.4, 0.66], lame: 0.09, vig: 0.36, vent: 0.7 }) },
    fige(T, 0.06, cote), chute, retour(T * 1.6, 2.3)];
}
export const dureeDe = (p: Plan[]) => p.reduce((s, x) => s + x.ms, 0);
/** Moment de la scène (ms) où commence ce plan. */
const debutDe = (p: Plan[], nom: string) => dureeDe(p.slice(0, p.findIndex(x => x.nom === nom)));
/** Plan et état à `ms` du début. */
export function etatA(plans: Plan[], ms: number) {
  let t = ms, i = 0; while (i < plans.length - 1 && t >= plans[i].ms) t -= plans[i++].ms; const p = plans[i];
  const s = Math.min(t, p.ms); return { nom: p.nom, e: p.f(s / p.ms, s / 1000) };
}

/** Bruits de la scène, calés sur les plans. */
export function bruitsDe(g: Genre, plans: Plan[], arme: WeaponKey, v: UnitType): { k: Bruit; dans: number; surPic?: boolean; force?: number }[] {
  const coup = debutDe(plans, 'estampe'), chute = debutDe(plans, 'chute'), cri: Bruit = v === 'cavalier' ? 'A17' : 'A15';
  const fin = [{ k: 'A20', dans: coup, force: 0.7 }, { k: cri, dans: chute + 60 }, { k: 'A16', dans: chute + (g === 'duel' ? 1330 : g === 'kanabo' ? 700 : 850), surPic: true }] as const;
  if (g === 'fleche') return [{ k: 'A5', dans: debutDe(plans, 'corde') + 150 }, { k: 'A6', dans: debutDe(plans, 'visee') + 450, surPic: true }, { k: 'A10', dans: coup - 130, surPic: true }, ...fin];
  if (g === 'kanabo') return [{ k: 'A12', dans: debutDe(plans, 'pied') + 380, surPic: true }, { k: 'A14', dans: debutDe(plans, 'pied') + 420, force: 0.8 }, { k: 'D7', dans: debutDe(plans, 'genoux') + 80 }, { k: COUP[arme], dans: coup - 60, surPic: true }, { k: IMPACT[arme], dans: coup, surPic: true }, ...fin];
  return [{ k: g === 'duel' ? 'A25' : 'D7', dans: 300, force: 0.5 }, { k: g === 'duel' ? COUP[arme] : 'D7', dans: debutDe(plans, g === 'duel' ? 'garde' : 'coup') + 350, surPic: true, force: 0.7 }, { k: arme === 'yumi' ? 'A7' : COUP[arme], dans: coup - 60, surPic: true }, { k: IMPACT[arme], dans: coup, surPic: true }, ...fin];
}

// ---------- gestes ----------
interface Geste { t0: number; n: number; dirs: Record<string, THREE.Vector3>; q: Int16Array; h: Int16Array }
type NomGeste = keyof typeof DONNEES.gestes;
const OS = DONNEES.os, RANG = new Map(OS.map((n, i) => [n, i])), lus = new Map<NomGeste, Geste>();
const i16 = (s: string) => new Int16Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
function geste(n: NomGeste): Geste {
  let g = lus.get(n); if (g) return g;
  const d = DONNEES.gestes[n], dirs: Geste['dirs'] = {}; for (const [k, v] of Object.entries(d.dirs)) dirs[k] = new THREE.Vector3().fromArray(v);
  lus.set(n, g = { t0: d.t0, n: d.n, dirs, q: i16(d.q), h: i16(d.h) }); return g;
}
const cotes = (c: string) => ({ [c + 'Shoulder']: c + 'Arm', [c + 'Arm']: c + 'ForeArm', [c + 'ForeArm']: c + 'Hand', [c + 'Hand']: c + 'HandMiddle1', [c + 'UpLeg']: c + 'Leg', [c + 'Leg']: c + 'Foot', [c + 'Foot']: c + 'ToeBase' });
const SUITE: Record<string, string> = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', ...cotes('Left'), ...cotes('Right') };
type Pose = Map<string, THREE.Quaternion>;

/** Une figurine à pied qui joue un geste Mixamo, quelle que soit sa pose de repos. */
export class Pantin {
  readonly os = new Map<string, THREE.Object3D>();
  /** hauteur des hanches au repos (repère du corps) */ readonly ht: number;
  private repos: { nom: string; parent: number; q: THREE.Quaternion; w: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  private accords = new Map<Geste, Map<string, THREE.Quaternion>>();
  constructor(racine: THREE.Object3D, af: Pick<AnimFig, 'data'>) {
    racine.traverse(o => { if ((o as THREE.Bone).isBone && !this.os.has(o.name)) this.os.set(o.name, o); });
    const M: THREE.Matrix4[] = [];
    af.data.bones.forEach((b, i) => {
      const q = new THREE.Quaternion().fromArray(b.r); M[i] = new THREE.Matrix4().compose(new THREE.Vector3().fromArray(b.t), q, new THREE.Vector3().fromArray(b.s)); if (b.p >= 0) M[i].premultiply(M[b.p]);
      this.repos.push({ nom: b.n, parent: b.p, q, w: b.p >= 0 ? this.repos[b.p].w.clone().multiply(q) : q.clone(), p: new THREE.Vector3().setFromMatrixPosition(M[i]) });
    });
    this.ht = this.repos.find(r => r.nom === 'Hips')?.p.y || 0.95;
  }
  /** Pour chaque os : de sa pose de repos à celle du geste (l'os tourné comme celui de Mixamo au repos). */
  private accord(g: Geste) {
    let m = this.accords.get(g); if (m) return m;
    m = new Map(); const A: THREE.Quaternion[] = [], de = new Map(this.repos.map(r => [r.nom, r]));
    this.repos.forEach((r, i) => {
      const s = de.get(SUITE[r.nom]), d = g.dirs[r.nom];
      A[i] = s && d ? new THREE.Quaternion().setFromUnitVectors(s.p.clone().sub(r.p).normalize(), d) : r.parent >= 0 ? A[r.parent] : new THREE.Quaternion();
      if (RANG.has(r.nom)) m!.set(r.nom, A[i].clone().multiply(r.w));
    });
    this.accords.set(g, m); return m;
  }
  /** Rotation de chaque os à `t` secondes du geste ; les doigts gardent leur pose. */
  pose(nom: NomGeste, t: number, tour = 0): Pose {
    const g = geste(nom), k = Math.max(0, Math.min(g.n - 1.001, (t - g.t0) * DONNEES.fps)), i = Math.floor(k), u = k - i, K = this.accord(g), W: THREE.Quaternion[] = [], out: Pose = new Map(), b = new THREE.Quaternion(), N = OS.length * 4;
    const Y = tour ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tour) : null;
    this.repos.forEach((r, j) => {
      const c = RANG.get(r.nom), pw = r.parent >= 0 ? W[r.parent] : new THREE.Quaternion();
      if (c === undefined) { W[j] = pw.clone().multiply(this.os.get(r.nom)?.quaternion || r.q); return; }
      const w = new THREE.Quaternion().fromArray(g.q, i * N + c * 4).normalize(); w.slerp(b.fromArray(g.q, (i + 1) * N + c * 4).normalize(), u).multiply(K.get(r.nom)!); if (Y) w.premultiply(Y);
      W[j] = w; out.set(r.nom, pw.clone().invert().multiply(w));
    });
    return out;
  }
  /** Hanches (x, hauteur, z), 1 = hauteur au repos. */
  hanches(nom: NomGeste, t: number) { const g = geste(nom), k = Math.max(0, Math.min(g.n - 1.001, (t - g.t0) * DONNEES.fps)), i = Math.floor(k), u = k - i; return [0, 1, 2].map(c => L(g.h[i * 3 + c], g.h[i * 3 + 3 + c], u) / 8192) as P3; }
  appliquer(p: Pose, h: number) { p.forEach((q, n) => this.os.get(n)?.quaternion.copy(q)); this.os.get('Hips')?.position.set(0, h * this.ht, 0); }
  /** De combien les pieds passent sous le sol (repère du corps). */
  enfonce(racine: THREE.Object3D, sol: number) {
    racine.updateMatrixWorld(true); let m = 0; const p = new THREE.Vector3();
    for (const n of ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) { const o = this.os.get(n), r = this.repos.find(x => x.nom === n); if (o && r) m = Math.max(m, r.p.y * racine.getObjectByName('corps')!.getWorldScale(new THREE.Vector3()).y - (o.getWorldPosition(p).y - sol)); }
    return Math.min(0.14, m);
  }
}

// ---------- la scène ----------
export interface Acteur { id: number; obj: THREE.Group; /** sa case */ to: THREE.Vector3; type: UnitType; weapon: WeaponKey; af: AnimFig; ctl: AnimCtl }
export interface Lieu { scene: THREE.Scene; camera: THREE.PerspectiveCamera; figures: THREE.Group; /** repères à cacher */ caches: THREE.Object3D[]; obstacles: { x: number; z: number }[]; hauteur: (x: number, z: number) => number; demi: { x: number; z: number }; nuit: boolean; vent: (dt: number) => void }
/** Geste du jeu avancé pas à pas, hors de l'horloge de l'arène. */
class Meneur {
  private t = -1; private h = 1e7;
  constructor(private ctl: AnimCtl, private lancer: () => void) {}
  aller(t: number) {
    if (this.t < 0) { this.ctl.last = 0; this.ctl.once = null; this.ctl.update(this.h); this.lancer(); this.t = 0; }
    while (this.t < t - 1e-6) { const d = Math.min(0.05, t - this.t); this.t += d; this.h += d * 1000; this.ctl.update(this.h); }
  }
}
/** Coup du jeu : part du geste où la lame touche (relevé image par image ; l'éclaireur frappe deux fois, c'est la seconde). */
const PORTE = (t: UnitType) => t === 'monomi' ? 0.615 : t === 'cavalier' ? 0.43 : 0.6;
/** Flèche lâchée après ce temps dans le geste du tir (ms). */
const LACHER = 900;

export class CoupDecisif {
  readonly genre: Genre; readonly plans: Plan[]; readonly duree: number;
  /** début (heure de l'arène) */ t0 = 0;
  /** pour les tests et l'interface */ plan = '';
  private axe: THREE.Vector3; private flanc: THREE.Vector3; private origine: THREE.Vector3; private milieu: THREE.Vector3; private dir: number; private cote = 1;
  private pa: Pantin | null; private pv: Pantin | null; private ma: Meneur; private mv: Meneur; private D: number; private T = 0;
  private trait3d = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  private traces: { t: number; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  private depart: { p: THREE.Vector3; q: THREE.Quaternion; fov: number; near: number };
  private vu: { o: THREE.Object3D; v: boolean }[] = [];
  private repos: { pose: Pose; h: THREE.Vector3; cap: number } | null = null;
  private vol: THREE.Group | null = null; private vise: { de: THREE.Vector3; d: THREE.Vector3; long: number; k: number; tot: number; plante: THREE.Matrix4 } | null = null;
  private armeV: THREE.Object3D | null; private armeV0 = new THREE.Matrix4();
  private dernier = -1; private taire: (() => void) | null = null; private etat: Etat = { vent: 1 };
  constructor(private a: Acteur, private v: Acteur, private l: Lieu, private image: Developpe) {
    const d = v.to.clone().sub(a.to); d.y = 0; this.D = d.length(); this.axe = d.normalize(); this.flanc = new THREE.Vector3(-this.axe.z, 0, this.axe.x); this.dir = Math.atan2(this.axe.x, this.axe.z);
    this.genre = genreDe(a, v, !!a.af.clips.shoot); this.milieu = a.to.clone().add(v.to).multiplyScalar(0.5);
    const monte = !!a.af.horse || !!v.af.horse, T = a.ctl.secondes('attack') * PORTE(a.type);
    this.plans = plansDe(this.genre, this.D, T, monte ? 1.3 : 1); this.duree = dureeDe(this.plans);
    this.origine = this.genre === 'duel' ? this.milieu : this.genre === 'kanabo' ? v.to : a.to;
    this.pa = a.af.horse ? null : new Pantin(a.obj, a.af); this.pv = v.af.horse ? null : new Pantin(v.obj, v.af);
    this.ma = new Meneur(a.ctl, () => a.ctl.play(this.genre === 'fleche' ? 'shoot' : 'attack', 0, this.genre === 'fleche' ? LACHER : undefined));
    this.mv = new Meneur(v.ctl, () => v.ctl.play('death'));
    const c = l.camera; this.depart = { p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov, near: c.near };
    this.armeV = this.arme(v); if (this.armeV) { this.armeV.updateMatrix(); this.armeV0.copy(this.armeV.matrix); }
    this.trait3d.name = 'sillage'; this.trait3d.frustumCulled = false; this.trait3d.renderOrder = 7; this.trait3d.visible = false; l.scene.add(this.trait3d);
    this.cote = a.af.horse && this.genre === 'bref' ? 1 : this.choisirCote(); // à cheval, il frappe sur sa droite
    this.T = T;
  }
  private arme(x: Acteur) { let m: THREE.Object3D | undefined; const n = x.weapon === 'yumi' ? 'LeftHand' : 'RightHand'; x.obj.traverse(o => { if (!m && o.name === n) m = o.children.find(c => !(c as THREE.Bone).isBone); }); return m || null; }
  private pt(p: P3, cote = this.cote) { return this.origine.clone().setY(0).addScaledVector(this.axe, p[0]).addScaledVector(this.flanc, p[1] * cote).setY(p[2]); }
  /** Le coup peut se filmer des deux côtés : on garde celui où rien ne gêne, plutôt au-dessus des cases que dans les fourrés. */
  private choisirCote() {
    const gene = (c: number) => { let s = c < 0 ? 0.3 : 0;
      for (const p of this.plans) for (const u of [0, 1]) { const e = p.f(u, u * p.ms / 1000); if (!e.cam) continue;
        const o = this.pt(e.cam.p, c), d = this.milieu.clone().sub(o).setY(0), n = d.length(); d.normalize();
        for (const x of this.l.obstacles) { const r = new THREE.Vector3(x.x - o.x, 0, x.z - o.z), k = r.dot(d); if (k > -0.4 && k < n && r.addScaledVector(d, -k).length() < 0.62) s += 1; }
        s += 0.35 * (Math.max(0, Math.abs(o.x) - this.l.demi.x) + Math.max(0, Math.abs(o.z) - this.l.demi.z)); }
      return s; };
    return gene(1) <= gene(-1) ? 1 : -1;
  }
  commencer(now: number) {
    this.t0 = now; const cacher = (o: THREE.Object3D) => { this.vu.push({ o, v: o.visible }); o.visible = false; };
    this.l.caches.forEach(cacher); this.l.figures.children.forEach(x => x.children.forEach(o => { if (o.name !== 'figurine') cacher(o); })); // vie, emblème : de tous les pions
    this.taire = lot(() => bruitsDe(this.genre, this.plans, this.a.weapon, this.v.type).forEach(b => jouer(b.k, b)));
  }
  /** Avance jusqu'à `now` ; faux quand la scène est finie. */
  avancer(now: number): boolean {
    const ms = now - this.t0; if (ms >= this.duree) return false;
    const { nom, e } = etatA(this.plans, ms); this.plan = nom; this.etat = e;
    this.l.vent(this.dernier < 0 ? 0 : Math.min(100, now - this.dernier) * e.vent); this.dernier = now;
    if (nom === 'entree') { this.a.ctl.update(now); this.v.ctl.update(now); } else this.poser(e);
    this.cadrer(e); this.sillage(e, ms); return true;
  }
  private fig(x: Acteur) { return x.obj.getObjectByName('figurine')!; }
  private ech(x: Acteur) { return this.fig(x).scale.x * (x.obj.getObjectByName('corps')?.scale.x || 1); }
  /** Pose une figurine : cap, et décalage dans son propre repère depuis `o`. */
  private placer(x: Acteur, o: THREE.Vector3, cap: number, X = 0, Z = 0) { this.fig(x).rotation.y = cap; x.obj.rotation.y = 0; x.obj.position.set(o.x + X * Math.cos(cap) + Z * Math.sin(cap), x.to.y, o.z - X * Math.sin(cap) + Z * Math.cos(cap)); }
  private poser(e: Etat) {
    const { a, v, pa, pv, dir, genre } = this; if (e.a === undefined) return;
    if (!this.repos) { // pose du jeu, reprise à la fin
      const pose: Pose = new Map(); pa?.os.forEach((o, n) => { if (RANG.has(n)) pose.set(n, o.quaternion.clone()); });
      this.repos = { pose, h: pa?.os.get('Hips')?.position.clone() || new THREE.Vector3(), cap: dir };
    }
    if ((genre === 'duel' || genre === 'kanabo') && pa && pv) {
      const sa = this.ech(a) * pa.ht, sv = this.ech(v) * pv.ht, s = (sa + sv) / 2, G = genre === 'duel' ? ['duelA', 'duelV'] as const : ['kanaboA', 'kanaboV'] as const;
      const ha = pa.hanches(G[0], e.a), hv = pv.hanches(G[1], e.b!); pa.appliquer(pa.pose(G[0], e.a), ha[1]); pv.appliquer(pv.pose(G[1], e.b!), hv[1]);
      if (genre === 'duel') { this.placer(a, this.milieu, dir - PI / 2, (ha[0] - 0.92) * s, ha[2] * s); this.placer(v, this.milieu, dir - PI / 2, (hv[0] - 0.92) * s, hv[2] * s); } // le duel se joue le long de x, son milieu à 0,92
      else { this.placer(a, v.to.clone().addScaledVector(this.axe, -2.66 * s), dir, ha[0] * s, ha[2] * s); this.placer(v, v.to.clone().addScaledVector(this.axe, 0.33 * s * S((e.b! - 1.28) / 0.4)), dir + PI, hv[0] * s, hv[2] * s); } // il recule sous le coup de pied
    } else {
      this.ma.aller(Math.min(e.a, genre === 'fleche' ? 1.42 : 9)); this.placer(a, a.to, dir - (genre === 'fleche' ? this.fig(a).userData.shootYaw as number || 0 : 0));
      if (genre === 'bref') this.elancer(e.a);
      if (pv) { // en garde, puis il tombe en arrière
        const m = e.b === null || e.b === undefined ? 0 : S(e.b / 0.16), t = e.b || 0, p = pv.pose('duelV', 3.45, -1.5 * PI), h = pv.hanches('duelV', 3.45), c = pv.hanches('chute', t);
        if (m) { const q = pv.pose('chute', t); p.forEach((x, n) => x.slerp(q.get(n)!, m)); }
        pv.appliquer(p, L(h[1], c[1], m)); this.placer(v, v.to, dir + PI, 0, m * c[2] * pv.ht * this.ech(v));
      } else { if (e.b !== null && e.b !== undefined) this.mv.aller(e.b); this.placer(v, v.to, dir + PI); }
    }
    for (const [x, p] of [[a, pa], [v, pv]] as const) if (p) x.obj.position.y = x.to.y + p.enfonce(x.obj, x.to.y); // les pieds se posent, ils ne s'enfoncent pas
    a.obj.updateMatrixWorld(true); this.coucherArme(!!e.aTerre && genre === 'kanabo'); v.obj.updateMatrixWorld(true);
    if (genre === 'fleche') this.tirer(e);
    if (e.retour) { // le vainqueur reprend sa place et sa pose
      const k = e.retour, f = this.fig(a); a.obj.position.lerp(a.to, k); f.rotation.y += angleDiff(f.rotation.y, this.repos.cap) * k;
      if (pa) { this.repos.pose.forEach((q, n) => pa.os.get(n)?.quaternion.slerp(q, k)); pa.os.get('Hips')?.position.lerp(this.repos.h, k); }
    }
  }
  /** Coup du jeu : ici, l'homme avance vraiment sur sa cible, et le cavalier passe à sa hauteur, elle sur sa droite. */
  private elancer(t: number) {
    const { a, v, D } = this, k = S(t / (this.T * 0.92)), recul = S((t / this.T - 1) / 0.6), // une fois le coup porté, un pas en arrière
       hips = this.pa?.os.get('Hips');
    if (!hips) { a.obj.position.addScaledVector(this.axe, (D - 0.4) * k).addScaledVector(this.flanc, -0.45 * k); a.ctl.loop(t > 0 && t < this.T * 0.9 ? 'walk' : 'idle'); return; }
    a.obj.updateMatrixWorld(true); const h = hips.getWorldPosition(new THREE.Vector3()).sub(a.to), cheval = !!v.af.horse;
    a.obj.position.addScaledVector(this.axe, L(0, D - (cheval ? 0.75 : 0.68), k) - 0.35 * recul - h.dot(this.axe)).addScaledVector(this.flanc, (cheval ? 0.5 * this.cote * k : 0) - h.dot(this.flanc));
    if (cheval) this.fig(a).rotation.y += 0.4 * this.cote * k;
  }
  /** Kanabō : l'arme du vaincu gît à côté de lui, au lieu de lui traverser le corps en tombant. */
  private coucherArme(non: boolean) {
    const w = this.armeV; if (!w?.parent) return;
    if (!non) w.matrix.copy(this.armeV0); else {
      w.parent.updateWorldMatrix(true, false); const M = this.armeV0.clone().premultiply(w.parent.matrixWorld), e = new THREE.Vector3().setFromMatrixScale(M), A = this.pt([-0.35, 0.72, 0.21]), Y = this.pt([0.3, 0.95, 0.21]).sub(A).normalize(), X = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
      w.matrix.makeBasis(X, Y, Z).scale(e).setPosition(A).premultiply(w.parent.matrixWorld.clone().invert());
    }
    w.matrix.decompose(w.position, w.quaternion, w.scale);
  }
  private tirer(e: Etat) {
    const { v } = this, cible = (this.pv?.os.get('Spine2') || v.obj.getObjectByName('cavalier') || v.obj);
    if (!this.vise) { // d'où part la flèche : de la corde tendue
      const f = this.a.obj.getObjectByName('fleche'); if (!f || !f.visible || e.a! < 0.8) return;
      const de = f.getWorldPosition(new THREE.Vector3()), k = f.getWorldScale(new THREE.Vector3()).x, b = this.pv ? cible.getWorldPosition(new THREE.Vector3()) : v.to.clone().setY(1.55), d = b.clone().sub(de), long = 0.52 * k, tot = Math.max(0.05, d.length() - long + 0.06); d.normalize();
      this.vol = new THREE.Group(); this.vol.name = 'vol'; this.vol.add(fleche(), trainee()); this.vol.children[0].scale.setScalar(k); this.vol.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); this.l.figures.add(this.vol);
      this.vol.position.copy(de).addScaledVector(d, tot); this.vol.updateMatrixWorld(true); this.vise = { de, d, long, k, tot, plante: cible.matrixWorld.clone().invert().multiply(this.vol.matrixWorld) };
    }
    const f = this.vol!, V = this.vise; f.visible = e.vol !== undefined || (!!e.plantee && !e.retour);
    if (e.vol !== undefined) { f.position.copy(V.de).addScaledVector(V.d, V.tot * e.vol); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V.d); f.scale.setScalar(1); f.children[1].visible = true; f.children[1].scale.set(V.k * 0.8, V.k * 0.8, Math.max(0.01, Math.min(1.1, V.tot * e.vol))); }
    else if (e.plantee) { cible.updateWorldMatrix(true, false); cible.matrixWorld.clone().multiply(V.plante).decompose(f.position, f.quaternion, f.scale); f.scale.setScalar(1); f.children[1].visible = false; }
    f.updateMatrixWorld(true);
  }
  private cadrer(e: Etat) {
    const c = this.l.camera, d = this.depart, m = this.milieu.clone().setY(0.7);
    if (e.cam) {
      const p = this.pt(e.cam.p), v = this.pt(e.cam.v); p.y = Math.max(p.y, this.l.hauteur(p.x, p.z) + 0.45); c.fov = e.cam.fov; c.position.copy(p); c.lookAt(v);
      // ce qui passe devant l'objectif (branche, rocher) est coupé, jamais le sol qu'on voit en bas de l'image
      const pente = Math.asin(Math.max(-1, Math.min(1, (p.y - v.y) / p.distanceTo(v)))) + c.fov * PI / 360, f = v.clone().sub(p).normalize();
      const sol = pente > 0.02 ? (p.y - 0.16) / Math.sin(pente) * Math.cos(c.fov * PI / 360) * 0.9 : 99, pres = Math.min(...[this.a, this.v].map(x => x.obj.position.clone().setY(0.7).sub(p).dot(f)).filter(x => x > 0.3), this.vol?.visible ? this.vol.position.clone().sub(p).dot(f) : 99) - 0.75;
      c.near = Math.max(0.1, Math.min(sol, pres));
    } else { // la vue du jeu, un peu poussée vers eux
      c.fov = d.fov; c.near = d.near; c.position.copy(d.p).addScaledVector(m.clone().sub(d.p), e.jeu! * 0.3); c.quaternion.copy(d.q); const q = c.quaternion.clone(); c.lookAt(m); q.slerp(c.quaternion, e.jeu!); c.quaternion.copy(q);
    }
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** Sillage de la lame de l'attaquant : un voile d'encre claire, là où elle vient de passer. */
  private sillage(e: Etat, ms: number) {
    const w = this.arme(this.a); this.trait3d.visible = false; if (!e.lame || !w || this.a.weapon === 'yumi') { this.traces = []; return; }
    let l = 0; w.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) { if (!g.boundingBox) g.computeBoundingBox(); l = Math.max(l, g.boundingBox!.max.y); } });
    const t = e.a!; if (this.traces.length && (t < this.traces[0].t || this.traces[0].t < t - 0.4)) this.traces = [];
    this.traces.unshift({ t, a: w.localToWorld(new THREE.Vector3(0, l * 0.55, 0)), b: w.localToWorld(new THREE.Vector3(0, l * 0.98, 0)) }); this.traces = this.traces.filter(x => t - x.t <= e.lame!); void ms;
    const T = this.traces; if (T.length < 2) return;
    let long = 0; for (let i = 1; i < T.length; i++) long += T[i].b.distanceTo(T[i - 1].b);
    const f = Math.min(1, Math.max(0, (long - 0.12) / 0.45)); if (!f) return;
    const pos: number[] = [], col: number[] = [], ix: number[] = []; T.forEach((x, i) => { const k = 0.42 * f * (1 - (t - x.t) / e.lame!) ** 1.5; pos.push(...x.a.toArray(), ...x.b.toArray()); for (const z of [0.3, 1]) col.push(0.9, 0.8, 0.62, k * z); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); this.trait3d.geometry.dispose(); this.trait3d.geometry = g; this.trait3d.visible = true;
  }
  /** Le trait vermillon, en pixels d'une image de 720 de haut autour du point touché. */
  private courbe(): [number, number][] {
    const c = this.l.camera, asp = c.aspect * 720, px = (v: THREE.Vector3): [number, number] => { v.project(c); return [(v.x + 1) / 2 * asp, (1 - v.y) / 2 * 720]; }, s = this.cote;
    if (this.genre === 'fleche' && this.vise && this.vol) { const z = (d: number) => px(this.vol!.position.clone().addScaledVector(this.vise!.d, d * this.vise!.long)), a = z(-2.3), b = z(-1.1), d = z(0.1); return [[a[0], a[1] - 6], [b[0], b[1] - 46], [d[0], d[1] - 2]]; }
    const o = this.pv?.os.get('Spine1') || this.v.obj, [x, y] = px(o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, this.pv ? 0 : 1.1, 0)));
    const T = this.genre === 'kanabo' ? [[-330, -165], [20, -75], [330, -235]] : [[-215, 60], [60, 110], [390, -150]];
    return T.map(([u, v]) => [x + u * s, y + v]);
  }
  /** Dessine l'image de cet instant. */
  dessiner(r: THREE.WebGLRenderer) {
    const { e, l } = { e: this.etat, l: this.l }, c = l.camera, acteurs = [this.a.obj, this.v.obj, ...(this.vol ? [this.vol] : [])], caches: THREE.Object3D[] = [];
    if (e.cam) { const D = c.position.distanceTo(this.milieu); l.figures.children.forEach(o => { if (acteurs.includes(o as THREE.Group) || !o.visible) return; if (o.position.distanceTo(c.position) < D + 0.9 || o.position.distanceTo(this.milieu) < 1.3) { o.visible = false; caches.push(o); } }); }
    const R: Rendu = { flou: e.flou || 0, sol: e.sol || [0, 0], vig: e.vig || 0, encre: e.encre || 0, trait: e.trait || 0, clair: l.nuit && e.cam ? 1.35 : 1, courbe: e.encre ? this.courbe() : null };
    this.image.dessiner(r, l.scene, c, e.cam ? R : null, acteurs, this.trait3d.visible ? this.trait3d : null, this.milieu);
    caches.forEach(o => { o.visible = true; });
  }
  /** Rend la scène au jeu : caméra, repères, flèche. `passe` : le joueur a cliqué, les bruits à venir se taisent. */
  finir(passe: boolean) {
    if (passe) this.taire?.();
    const c = this.l.camera, d = this.depart; c.fov = d.fov; c.near = d.near; c.position.copy(d.p); c.quaternion.copy(d.q); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.vu.forEach(x => { x.o.visible = x.v; }); this.vu = []; if (this.vol) this.l.figures.remove(this.vol); this.l.scene.remove(this.trait3d); this.trait3d.geometry.dispose(); this.trait3d.material.dispose(); this.image.vider();
    this.a.obj.position.copy(this.a.to); this.fig(this.a).rotation.y = this.dir;
    if (passe || !this.repos) this.v.obj.visible = false;
  }
  /** Vers où regarde le vainqueur après son coup. */
  get cap() { return this.dir; }
}
