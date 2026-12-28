/* Kenbu – figurines animées (Meshy, squelette Mixamo ; daimyō des deux clans déposés par Hervé le 18/12/2026).
   Préparées par tools/objets/bake-anim.py (le jeu publié ne lit pas les .glb) : maillage texturé, squelette, animations par rôle.
   Une figurine animée remplace la figurine fixe de son rang et de son clan ; même anneau au sol, même contour à l'encre
   (qui suit le corps), arme accrochée à l'os de la main (elle suit le coup). Affichage PC seulement, comme les figurines fixes.
   Rôles : idle (attente, en boucle), walk (marche, en boucle pendant un déplacement), attack (coup), shoot (tir à l'arc),
   hit (coup reçu), death (chute, reste à terre), prudent (marche prudente, dans l'arène), garde (parade, dernière pose tenue tant qu'il est en garde). ?anim=non : figurines fixes, pour comparer. */
import { cadence, maintenant } from './horloge';
import * as THREE from 'three';
import { attendu, insister, jsonDe, nomFichier, recu } from './charger';
import { legerOn } from './leger';
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { INK } from './estampe3d';
import { PLATEAU_PAS } from './marche';
import type { Corde } from './arc3d';
import type { Robe } from './robes';
import { type Adverse, adverseDe, figMaterial, plateauMaterial, groundRing, ombrePieds, TRAIT, TRAIT_PLATEAU, weaponMesh, figKey, CORPS_PRETE, FIG_H, RIDER_SCALE } from './figurines3d';

export type AnimRole = 'idle' | 'walk' | 'attack' | 'shoot' | 'hit' | 'death' | 'turnL' | 'turnR' | 'prudent' | 'garde' | 'galop';
/** Ce que fait la figurine entre deux gestes. */
export type Allure = 'idle' | 'walk' | 'prudent' | 'garde';
interface BakedClip { name: string; d: number; n: number; /** allures du cheval (tools/objets/allures.mjs) : chemin fait en une foulée */ foulee?: number; tr: { b: number; k: 'r' | 't'; v: string }[] }
export interface BakedAnim {
  v: 1; size: [number, number, number]; pos: string; uv: string; idx: string; big: boolean; j: string; w: string;
  /** Figurine fine : normales lissées par-dessus les coutures de la texture (sinon le contour à l'encre s'y ouvre et perce). */
  lisse?: boolean;
  bones: { n: string; p: number; t: number[]; r: number[]; s: number[] }[]; ibm: string; fps: number; clips: Partial<Record<AnimRole, BakedClip>>;
}
export interface AnimFig { shootYaw?: number; foulee?: Partial<Record<AnimRole, number>>; horse?: AnimFig; /** cavalier : la même figurine sur chacune des deux robes (robes.ts) */ montures?: Record<Robe, AnimFig>; /** ce que la matière reteint (figurines3d.ts) */ teinte?: Adverse; key: string; geo: THREE.BufferGeometry; mat: THREE.Material; matPlateau?: THREE.Material; outline: THREE.Material; outlinePlateau?: THREE.Material; data: BakedAnim; clips: Partial<Record<AnimRole, THREE.AnimationClip>>; ibm: THREE.Matrix4[]; H: number }
export type AnimLib = Record<string, AnimFig>;

/** Durée voulue de chaque geste en jeu (secondes) : les animations de Meshy sont lentes (coup 2,8 s, chute 3 s). */
export const ROLE_SECONDS: Partial<Record<AnimRole, number>> = { attack: 1.1, shoot: 1.5, hit: 0.7, death: 1.5, /** parade : jouée une fois, puis sa dernière pose est tenue */ garde: 0.8 };
/** Un double coup a besoin de plus de temps, sinon le second va trop vite pour l'œil ; c'est lui qui porte (à 62 % du geste). */
const SECONDES_CLIP: Record<string, number> = { Double_Combo_Attack: 1.7 };
/** Durée d'un geste (secondes) pour cette figurine. */
export const secondes = (af: AnimFig, r: AnimRole, sinon = 1) => SECONDES_CLIP[af.data.clips[r]?.name || ''] || ROLE_SECONDS[r] || sinon;
/** Prise de l'arme dans la main (repère de l'os de la main, Mixamo) : axe qui va de l'auriculaire à l'index (la lame en sort),
 *  point de prise au creux du poing. Mesuré sur le daimyō Hishi (doigts complets). */
export const GRIP = {
  r: { axis: new THREE.Vector3(0.046, 0.01, -0.052).normalize(), at: new THREE.Vector3(0, 0.085, 0.02) },
  l: { axis: new THREE.Vector3(-0.045, 0.014, -0.047).normalize(), at: new THREE.Vector3(0, 0.085, 0.02) },
};

/** Repère d'une prise : la lame le long de `a`, le tranchant du côté de `b`. */
export const reperePrise = (a: THREE.Vector3, b: THREE.Vector3) => { const y = b.clone().addScaledVector(a, -b.dot(a)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, y, a.clone().cross(y))); };
/** Du repère « lame, tranchant » à celui des armes du jeu : lame en +y, tranchant en +x (côté bombé). */
const TRANCHANT = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)));
/** À pied : la lame sort du poing côté pouce, et le tranchant suit les doigts, donc il part devant quand le bras frappe
 *  (Hervé, 28/12/2026 : le sabre était bien tenu par la poignée, mais tourné du mauvais côté, le dos de la lame en avant). */
export const PRISE_PIED = reperePrise(GRIP.r.axis, new THREE.Vector3(0, 1, 0)).multiply(TRANCHANT);
/** Prise des deux cavaliers (repère de leur main droite ; Hervé, 26/12/2026 : ils ne tenaient pas leur sabre, la poignée passait à côté du poing).
 *  La lame sort du côté du pouce, à l'inverse de `GRIP`, et leurs doigts se referment plus loin du poignet que ceux des figurines à pied. */
export const PRISE_CAVALIER = (() => {
  const { axis, at } = GRIP.r, y = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize(), doigts = new THREE.Vector3(0, 1, 0);
  const lame = axis.clone().negate();
  return { lame, at: at.clone().addScaledVector(y, 0.07).addScaledVector(axis.clone().cross(y), -0.043),
    tenue: reperePrise(lame, doigts).multiply(TRANCHANT) };
})();

/** Le coup du cavalier va et vient : un revers qui balaie devant lui, puis la lame qui s'abat. Sans tour de poignet, le revers partait le dos de la lame en avant
 *  (Hervé, 28/12/2026). Il la retourne dans son poing juste avant, presque à l'arrêt, puis la remet derrière lui avant d'abattre. `u` : avancée du geste (0 à 1) ; rendu : radians. */
export const retourDeLame = (u: number) => { const S = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); }; return -Math.PI * (S(0.165, 0.205) - S(0.315, 0.355)); };

/** Bras du sabre au repos, à cheval : écarté du corps, puis avant-bras plié (radians). Laissée pendante, la main se perdait dans les pans de l'armure ;
 *  l'avant-bras levé relève aussi la pointe. */
const EN_SELLE: [string, THREE.Vector3, number][] = [['RightArm', new THREE.Vector3(0, 0, 1), -0.32], ['RightForeArm', new THREE.Vector3(1, 0, 0), -0.55]];
const places = new WeakSet<THREE.AnimationClip>();
/** Corrige l'attente une fois pour toutes, dans le geste lui-même : les fondus vers les autres gestes restent doux. */
function mettreEnSelle(clip: THREE.AnimationClip, mixer: THREE.AnimationMixer, a: THREE.AnimationAction, body: THREE.Object3D, bones: THREE.Object3D[]) {
  if (places.has(clip)) return; places.add(clip); a.play();
  for (const [nom, axe, angle] of EN_SELLE) {
    const os = bones.find(b => b.name === nom), t = clip.tracks.find(t => t.name === nom + '.quaternion'); if (!os?.parent || !t) continue;
    mixer.setTime(0); body.updateMatrixWorld(true);
    const p = body.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(os.parent.getWorldQuaternion(new THREE.Quaternion())), R = new THREE.Quaternion().setFromAxisAngle(axe.clone().applyQuaternion(p.invert()), angle), q = new THREE.Quaternion();
    for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).premultiply(R).toArray(t.values, i);
  }
  mixer.setTime(0);
}

/** Arc de l'éclaireur et du garde du corps hors du tir, dans le repère du corps : debout, un peu penché vers l'avant, corde vers l'archer.
 *  Leur pose de combat lève le poing gauche devant la poitrine : l'arc suivait le poing, à plat contre eux (Hervé, 26/12/2026).
 *  Les autres, bras baissé, le portent le long du corps. */
export const ARC_PRET: Partial<Record<UnitType, THREE.Quaternion>> = (() => {
  const y = new THREE.Vector3(0.14, 1, 0.34).normalize(), z = new THREE.Vector3(0.35, 0, 1), x = new THREE.Vector3().crossVectors(y, z).normalize(); z.crossVectors(x, y);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return { monomi: q, hatamoto: q };
})();
const PORTE: AnimRole[] = ['idle', 'walk', 'prudent', 'garde', 'hit'];

/** Tir à l'arc (Hervé, 24/12/2026 : voir la corde se tendre) : le geste Mixamo prend une flèche dans le dos, l'encoche, tire la corde et s'arrête
 *  corde tendue. Part du geste (0 à 1) où la main droite saisit la corde, et où l'on voit la flèche ; il commence un peu après le début, main déjà partie. */
export const TIR = { debut: 0.12, fleche: 0.42, corde: 0.6, /** parts du temps avant le départ de la flèche : la corde commence à se tendre, puis elle est tendue à fond */ tendre: 0.42, tendu: 0.82 };
/** Avancement du geste de tir `ms` après son début, la flèche partant à `lacher` : la flèche est encochée, la corde se tend sans hâte,
 *  reste tendue un instant, puis l'archer garde la pose. */
export function gesteTir(ms: number, lacher: number) {
  const t = Math.min(1, Math.max(0, ms / lacher)), a = TIR.tendre, b = TIR.tendu;
  if (t < a) return TIR.debut + (TIR.corde - TIR.debut) * t / a;
  const u = Math.min(1, (t - a) / (b - a)); return TIR.corde + (1 - TIR.corde) * (1 - (1 - u) ** 2);
}

export function animOn() {
  if (typeof location === 'undefined') return true;
  return new URLSearchParams(location.search).get('anim') !== 'non';
}

const unb64 = (s: string) => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array((globalThis as unknown as { Buffer: { from(s: string, e: string): Uint8Array } }).Buffer.from(s, 'base64'));
const f32 = (s: string) => new Float32Array(unb64(s).slice().buffer);

/** Contour à l'encre qui suit le corps animé : la coque est gonflée après le calcul du squelette. Fin (choix d'Hervé, 27/12/2026 : le trait d'avant,
 *  deux fois plus épais, mangeait les détails des armures) ; reculé d'un rien (`RECUL`), il ne perce plus en éclats noirs dans les plis.
 *  Sur le plateau, où les figurines sont petites, le trait d'avant : plus épais et sans recul (`TRAIT_PLATEAU`). */
export const RECUL = 0.04;
export function outlineMat(w: number, recul = RECUL) {
  const m = new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n  transformed += normalize(objectNormal) * ${w.toFixed(5)};`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n  vec4 recul = projectionMatrix * (mvPosition - vec4(0., 0., ${recul.toFixed(3)}, 0.)); gl_Position.z = recul.z / recul.w * gl_Position.w;`); };
  m.customProgramCacheKey = () => 'kenbu-outline-' + w + '-' + recul;
  return m;
}

/** Direction du tir dans le repère de la figurine (angle autour de la verticale, 0 = devant, +z) : au tir à l'arc (Mixamo),
 *  le corps se met de profil et le bras de l'arc part sur le côté. On la mesure une fois, corde tendue, de la main
 *  droite à la main gauche : c'est la ligne de la flèche (Hervé, 20/12/2026 : l'archer ne tirait pas vers sa cible). */
export function shootYaw(af: AnimFig) {
  if (af.shootYaw !== undefined) return af.shootYaw;
  const clip = af.clips.shoot; if (!clip) return (af.shootYaw = 0);
  const root = new THREE.Group(), bones = af.data.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); o.scale.fromArray(b.s); return o; });
  af.data.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i]));
  const mixer = new THREE.AnimationMixer(root), a = mixer.clipAction(clip); a.play(); mixer.setTime(clip.duration * 0.999);
  root.updateMatrixWorld(true);
  const sh = bones.find(b => b.name === 'RightHand'), hd = bones.find(b => b.name === 'LeftHand');
  if (!sh || !hd) return (af.shootYaw = 0);
  const d = hd.getWorldPosition(new THREE.Vector3()).sub(sh.getWorldPosition(new THREE.Vector3()));
  return (af.shootYaw = Math.hypot(d.x, d.z) > 1e-4 ? Math.atan2(d.x, d.z) : 0);
}

/** Distance parcourue par une boucle de marche (repère de la figurine), pieds posés au sol : un pied posé doit rester
 *  sur place, il recule donc de ce que le corps avance. Mesurée une fois ; sert à régler les jambes sur le chemin fait. */
export function foulee(af: AnimFig, role: AnimRole) {
  const vu = af.data.clips[role]?.foulee ?? af.foulee?.[role]; if (vu !== undefined) return vu;
  const clip = af.clips[role]; let total = 0;
  if (clip) {
    const root = new THREE.Group(), bones = af.data.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); o.scale.fromArray(b.s); return o; });
    af.data.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i]));
    const pieds = bones.filter(b => /^(Left|Right)ToeBase$|^(front|rear)Toe/.test(b.name)), mixer = new THREE.AnimationMixer(root), N = 60; mixer.clipAction(clip).play();
    const pos = Array.from({ length: N + 1 }, (_, i) => { mixer.setTime(clip.duration * Math.min(i / N, 0.9999)); root.updateMatrixWorld(true); return pieds.map(b => b.getWorldPosition(new THREE.Vector3())); });
    // un pied posé recule d'un pas régulier : vitesse médiane de chaque pied pendant qu'il recule (le cheval lève à peine les siens, on ne peut pas se fier à leur hauteur)
    const v = pieds.map((_, j) => { const r = pos.slice(1).map((p, i) => pos[i][j].z - p[j].z).filter(d => d > 0).sort((a, b) => a - b); return (r[r.length >> 1] || 0) * N; });
    total = v.reduce((a, b) => a + b, 0) / (v.length || 1);
  }
  return ((af.foulee ??= {})[role] = total);
}

/** Figurines fines (Hervé, 21/12/2026 : personnages un peu faibles ; tools/objets/hd.py) : forme de l'original détaillé,
 *  peinture 2048 px et carte de relief, à la place de la version animée de Meshy (≈ 10 000 facettes) quand il y en a une.
 *  ?fines=non : anciennes figurines, pour comparer. */
export function hdOn() {
  if (typeof location === 'undefined') return true;
  return new URLSearchParams(location.search).get('fines') !== 'non' && !legerOn(); // version allégée (?leger) : figurines d'avant
}
/** Fichiers à charger : pour chaque figurine, sa version fine (« -hd ») si elle existe et qu'on la veut, sinon l'ancienne. */
export function animFiles(files: string[], hd: boolean): Record<string, string> {
  const name = (f: string) => f.split('/').pop()!.replace('.json', '');
  const out: Record<string, string> = {};
  for (const f of files) { const n = name(f); if (!n.endsWith('-hd')) out[n] = f; }
  if (hd) for (const f of files) { const n = name(f); if (n.endsWith('-hd') && out[n.slice(0, -3)]) out[n.slice(0, -3)] = f; }
  return out;
}

/** Normales par position et non par sommet : les sommets doublés le long des coutures de la texture reçoivent la même
 *  normale (somme des normales des facettes qui les touchent, pondérées par l'aire, comme tools/objets/hd.py). */
export function smoothAcrossSeams(g: THREE.BufferGeometry, q: Int16Array) {
  const n = q.length / 3, id = new Int32Array(n), seen = new Map<string, number>();
  for (let v = 0; v < n; v++) { const k = q[v * 3] + ',' + q[v * 3 + 1] + ',' + q[v * 3 + 2]; let i = seen.get(k); if (i === undefined) seen.set(k, i = seen.size); id[v] = i; }
  const p = g.getAttribute('position').array as Float32Array, ix = g.getIndex()!.array, acc = new Float64Array(seen.size * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) {
    const i0 = ix[t], i1 = ix[t + 1], i2 = ix[t + 2];
    a.fromArray(p, i0 * 3); b.fromArray(p, i1 * 3).sub(a); c.fromArray(p, i2 * 3).sub(a); b.cross(c);
    for (const v of [i0, i1, i2]) { acc[id[v] * 3] += b.x; acc[id[v] * 3 + 1] += b.y; acc[id[v] * 3 + 2] += b.z; }
  }
  const nr = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let v = 0; v < n; v++) { a.set(acc[id[v] * 3], acc[id[v] * 3 + 1], acc[id[v] * 3 + 2]).normalize(); nr.setXYZ(v, a.x, a.y, a.z); }
  nr.needsUpdate = true;
}

export function prepareAnim(key: string, d: BakedAnim, map: THREE.Texture | null, relief: THREE.Texture | null = null): AnimFig {
  const q = new Int16Array(unb64(d.pos).slice().buffer), uq = new Uint16Array(unb64(d.uv).slice().buffer), ib = unb64(d.idx).slice();
  const [sx, sy, sz] = d.size, n = q.length / 3, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) {
    pos[v * 3] = q[v * 3] / 32767 * sx / 2; pos[v * 3 + 1] = (q[v * 3 + 1] / 32767 + 1) * sy / 2; pos[v * 3 + 2] = q[v * 3 + 2] / 32767 * sz / 2;
    uv[v * 2] = uq[v * 2] / 65535; uv[v * 2 + 1] = uq[v * 2 + 1] / 65535;
  }
  const w = unb64(d.w), wf = new Float32Array(w.length); for (let i = 0; i < w.length; i++) wf[i] = w[i] / 255;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(unb64(d.j)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wf, 4));
  g.setIndex(new THREE.BufferAttribute(d.big ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer), 1)); g.computeVertexNormals(); g.computeBoundingSphere();
  if (d.lisse) smoothAcrossSeams(g, q);
  const m = f32(d.ibm), ibm = d.bones.map((_, i) => new THREE.Matrix4().fromArray(m, i * 16));
  const clips: AnimFig['clips'] = {};
  (Object.keys(d.clips) as AnimRole[]).forEach(role => {
    const c = d.clips[role]!, times = Float32Array.from({ length: c.n }, (_, k) => c.d * k / (c.n - 1));
    const tracks = c.tr.map(t => {
      const name = d.bones[t.b].n;
      if (t.k === 'r') { const r = new Int16Array(unb64(t.v).slice().buffer), v = Float32Array.from(r, x => x / 32767); return new THREE.QuaternionKeyframeTrack(name + '.quaternion', times, v); }
      return new THREE.VectorKeyframeTrack(name + '.position', times, f32(t.v));
    });
    clips[role] = new THREE.AnimationClip(role, c.d, tracks);
  });
  return { key, geo: g, teinte: adverseDe(key), mat: figMaterial(map, relief, adverseDe(key)), outline: outlineMat(TRAIT * d.size[1]), data: d, clips, ibm, H: d.size[1] };
}

const URLS = import.meta.glob('../assets/figurines-anim/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const TEX_URLS = import.meta.glob('../assets/figurines-anim/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
let cache: Promise<AnimLib> | null = null;
export function loadAnimFigs(): Promise<AnimLib> {
  const tex = async (f: string, color: boolean) => {
    const u = TEX_URLS[f]; if (u) attendu(nomFichier(f));
    const t = u ? await insister(() => new THREE.TextureLoader().loadAsync(u)) : null;
    if (t) { recu(nomFichier(f)); t.flipY = false; if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; }
    return t;
  };
  if (!cache) for (const f of Object.values(animFiles(Object.keys(URLS), hdOn()))) for (const n of [f, f.replace('.json', '.webp'), f.replace('.json', '-relief.webp')]) if (n === f || TEX_URLS[n]) attendu(nomFichier(n)); // tout annoncer d'abord : le total ne grandit pas en route
  if (!cache) cache = Promise.all(Object.entries(animFiles(Object.keys(URLS), hdOn())).map(async ([k, f]) => {
    const d = await jsonDe<BakedAnim>(URLS[f], nomFichier(f));
    const [map, relief] = await Promise.all([tex(f.replace('.json', '.webp'), true), tex(f.replace('.json', '-relief.webp'), false)]);
    return [k, prepareAnim(k, d, map, relief)] as const;
  })).then(e => pairHorses(Object.fromEntries(e)));
  return cache;
}
/** Le même cheval, harnaché pour un camp : seule sa matière change. */
function seller(h: AnimFig, teinte: Adverse): AnimFig { const m = h.mat as THREE.MeshToonMaterial; return { ...h, teinte, mat: figMaterial(m.map, m.normalMap, teinte) }; }
/** Cavaliers (Hervé, 21/12/2026) : le cavalier et son cheval sont deux figurines animées (« cavalier-<clan> », « cheval-<clan> »),
 *  réunies ici ; un cavalier sans son cheval (ou l'inverse) n'est pas animé : la figurine fixe reste. */
export function pairHorses(lib: AnimLib): AnimLib {
  const out: AnimLib = {};
  for (const [k, af] of Object.entries(lib)) {
    if (k.startsWith('cheval-')) continue;
    if (k.startsWith('cavalier-')) { const h = lib['cheval-' + k.slice(9)]; if (!h) continue; af.horse = h; const b = lib['cheval-hishi'], p = lib['cheval-mitsuboshi'], owner = k.endsWith('-hishi') ? 0 : 1;
      if (b && p) af.montures = { brun: { ...af, horse: seller(b, `brun-${owner}`) }, pommele: { ...af, horse: seller(p, `pommele-${owner}`) } }; }
    out[k] = af;
  }
  return out;
}
/** Figurine animée de ce rang et de ce clan, s'il y en a une (sinon la figurine fixe) ; un cavalier monte le cheval de sa robe. */
export function pickAnim(lib: AnimLib | null, type: UnitType, owner: Player, robe?: Robe) { const pret = CORPS_PRETE[type], af = lib?.[figKey(type, owner)] || (pret && lib?.[figKey(pret, owner)]) || null; return (robe && af?.montures?.[robe]) || af; }

/** Commande d'une figurine animée posée dans la scène. */
export interface AnimCtl {
  mixer: THREE.AnimationMixer; role: AnimRole; once: AnimRole | null; started: number;
  /** Lance un geste (une fois) ; la figurine revient ensuite à l'attente (ou à la marche), sauf la mort. */
  play(role: AnimRole, delayMs?: number, /** tir : moment où la flèche part, en ms après le début du geste */ lacherMs?: number): void;
  /** Marche, attente ou garde ; une figurine sans marche prudente ni parade garde sa marche et son attente. */
  loop(role: Allure): void;
  /** En marche : les jambes suivent le chemin fait (distance depuis le départ, dans la scène), pour que les pieds posés ne glissent pas. */
  avancer(chemin: number, /** longueur de toute la marche : le cheval part et s'arrête alors les pieds au sol */ total?: number): void;
  /** Durée d'un geste (secondes). */
  secondes(role: AnimRole): number;
  /** Avance l'animation jusqu'à l'instant `now` (ms) ; vrai tant qu'un geste est en cours. */
  update(now: number): boolean;
  last: number;
  /** Pour les tests : geste joué en ce moment. */
  now(): AnimRole;
  /** Cavalier : le cheval fait quelques pas quand la figurine se tourne sur place (L : vers sa gauche). */
  turn(dir: 'L' | 'R'): void;
  turnEnd?: number;
  /** Pour les tests : ce que fait le cheval (null sans cheval). */
  horse(): 'idle' | 'walk' | 'turn' | null;
}

/** Squelette, corps peint et contour d'une figurine animée, posés dans `parent`. */
function rig(af: AnimFig, parent: THREE.Object3D, mat: THREE.Material = af.mat, trait: THREE.Material = af.outline) {
  const d = af.data, bones = d.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); o.scale.fromArray(b.s); return o; });
  d.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : parent).add(bones[i]));
  const skel = new THREE.Skeleton(bones, af.ibm.map(m => m.clone()));
  const mesh = new THREE.SkinnedMesh(af.geo, mat), ol = new THREE.SkinnedMesh(af.geo, trait);
  [mesh, ol].forEach(m => { m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; });
  mesh.castShadow = true; ol.raycast = () => {};
  parent.add(ol, mesh);
  const mixer = new THREE.AnimationMixer(parent);
  const act = (r: AnimRole) => { const c = af.clips[r]; return c ? mixer.clipAction(c) : null; };
  return { bones, mixer, act };
}

/** Cavalier sur son cheval (Hervé, 21/12/2026) : taille du cavalier par rapport au cheval (un homme debout ≈ 1,2 fois la hauteur
 *  du cheval au garrot, petits chevaux japonais), point d'assise sur la selle (repère du cheval, mesuré sur le cheval Hishi),
 *  point d'assise du cavalier (entre les cuisses, repère du cavalier, mesuré sur le cavalier Hishi). */
export const SADDLE = { riderScale: 0.84, seat: new THREE.Vector3(0, 1.08, -0.05), riderSeat: new THREE.Vector3(0, 0.72, 0.02), bone: 'spine_04' };
/** Cavalier monté plus grand que les figurines à pied (Hervé, 21/12/2026 : le cavalier, à la bonne taille sur son cheval,
 *  paraissait trop petit à côté des daimyō et des ashigaru) : hauteur totale, cheval et cavalier, par rapport à FIG_H. */
export const MOUNTED_H = 1.2;
/** Moment de chaque allure où le cheval a le poids sur ses pattes : il part de là et s'y arrête. */
const POSE_CHEVAL = { walk: 0.2, galop: 0.3 };
/** Pas du cheval quand le cavalier se tourne sur place (début de son demi-tour Meshy, accéléré). */
const HORSE_TURN = { part: 0.5, speed: 1.6 };

export function buildAnimFigure(af: AnimFig, opts: { type: UnitType; owner: Player; weapon?: WeaponKey; radius: number; lines: number; lacquer: number; top: number; /** sur le plateau : figurines plus petites, peinture éclaircie, pas plus courts */ plateau?: boolean; /** arène : ombre douce au lieu de l'anneau du clan */ sansRond?: boolean }) {
  const peint = (a: AnimFig, clan: Player | null) => (opts.plateau ? (a.matPlateau ??= plateauMaterial((a.mat as THREE.MeshToonMaterial).map, (a.mat as THREE.MeshToonMaterial).normalMap, clan, a.teinte)) : a.mat);
  const trait = (a: AnimFig) => (opts.plateau ? (a.outlinePlateau ??= outlineMat(TRAIT_PLATEAU * a.H, 0)) : a.outline);
  const g = new THREE.Group(); g.name = 'figurine'; g.userData.animated = true;
  const ring = opts.sansRond ? ombrePieds(opts.radius) : groundRing(opts.radius, opts.top); ring.name = 'anneau'; ring.position.y = 0.006; g.add(ring);
  const body = new THREE.Group(); body.name = 'corps'; g.add(body);
  const hf = af.horse;
  // cavalier : le cheval est la figurine de base, le cavalier est assis sur sa selle et suit le dos du cheval
  let riderBox = body as THREE.Object3D, horse: ReturnType<typeof rig> | null = null, total = af.H;
  if (hf) {
    horse = rig(hf, body, peint(hf, null), trait(hf));
    const k = SADDLE.riderScale * hf.H / af.H; // cavalier ramené à la taille du cheval
    total = Math.max(hf.H, SADDLE.seat.y + (af.H - SADDLE.riderSeat.y) * k);
    body.updateMatrixWorld(true);
    const back = horse.bones.find(b => b.name === SADDLE.bone) || horse.bones[0];
    const want = new THREE.Matrix4().compose(SADDLE.seat.clone().sub(SADDLE.riderSeat.clone().multiplyScalar(k)), new THREE.Quaternion(), new THREE.Vector3(k, k, k));
    const local = back.matrixWorld.clone().invert().multiply(want);
    riderBox = new THREE.Group(); riderBox.name = 'cavalier'; local.decompose(riderBox.position, riderBox.quaternion, riderBox.scale); back.add(riderBox);
    ring.scale.z = Math.max(1, hf.data.size[2] * FIG_H * MOUNTED_H / total / 2 / opts.radius * 0.85); // anneau ovale sous le cheval
  }
  body.scale.setScalar(FIG_H * (hf ? MOUNTED_H : 1) / total);
  const { bones, mixer, act } = rig(af, riderBox, peint(af, opts.owner), trait(af));
  if (hf && af.clips.idle) mettreEnSelle(af.clips.idle, mixer, act('idle')!, body, bones);
  if (opts.plateau) { const a = act('walk'); if (a) a.timeScale = PLATEAU_PAS; g.userData.dos = bones.find(b => b.name === 'Spine2') || null; g.userData.hanches = bones.find(b => b.name === 'Hips') || null; }
  let bow: { w: THREE.Object3D; hand: THREE.Bone; grip: THREE.Quaternion; corde: Corde; droite: THREE.Bone | undefined; paume: THREE.Vector3 } | null = null;
  let lame: THREE.Object3D | null = null; // sabre du cavalier, retourné dans son poing entre les deux passes de son coup
  if (opts.weapon) { // arme dans la main : droite (sabres, kanabō), gauche (arc) ; à sa longueur de jeu, à l'échelle du porteur
    const w = weaponMesh(opts.weapon), side = opts.weapon === 'yumi' ? 'l' : 'r', hand = bones.find(b => b.name === (side === 'l' ? 'LeftHand' : 'RightHand'));
    if (hand) {
      let unit = 1; for (let o: THREE.Object3D | null = hand; o && o !== riderBox; o = o.parent) unit *= o.scale.x; // os en centimètres (cavalier Meshy)
      if (side === 'r') w.quaternion.copy(PRISE_PIED); else w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), GRIP.l.axis);
      w.position.copy(GRIP[side].at).divideScalar(unit);
      if (hf && side === 'r') { w.quaternion.copy(PRISE_CAVALIER.tenue); w.position.copy(PRISE_CAVALIER.at).divideScalar(unit); lame = w; } // à cheval, à pleine main
      w.scale.setScalar(af.H * (opts.type === 'cavalier' && !hf ? RIDER_SCALE : 1) / unit); hand.add(w);
      if (side === 'l') bow = { w, hand, grip: w.quaternion.clone(), corde: w.userData.corde as Corde, droite: bones.find(b => b.name === 'RightHand'), paume: GRIP.r.at.clone().divideScalar(unit) };
    }
  }
  /** Pendant le tir, l'arc se redresse, face à la cible, quelle que soit l'orientation du poing :
   *  chez les ashigaru, le poing tendu tenait l'arc à plat. Suit le poids du geste de tir (fondu d'entrée et de sortie). */
  const BOW_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), shootYaw(af));
  let tir: { t0: number; lacher: number; dur: number; clip: number } | null = null;
  const bowUpright = () => {
    if (!bow) return;
    if (!tir && (bow.corde.pli || bow.corde.fleche.visible)) { bow.corde.tirer(null); bow.corde.fleche.visible = false; } // tir fini ou interrompu
    const poids = (r: AnimRole) => { const a = af.clips[r] ? mixer.existingAction(af.clips[r]!) : null; return a && (r !== 'shoot' || a.isRunning()) && a.enabled ? a.getEffectiveWeight() : 0; };
    const ks = poids('shoot'), pret = ARC_PRET[opts.type], kp = pret ? PORTE.reduce((s, r) => s + poids(r), 0) : 0, k = ks + kp;
    if (k <= 0) { bow.w.quaternion.copy(bow.grip); return; }
    body.updateMatrixWorld(true);
    const qb = body.getWorldQuaternion(new THREE.Quaternion()), qh = bow.hand.getWorldQuaternion(new THREE.Quaternion());
    const rel = qb.invert().multiply(qh); // main dans le repère du corps
    const up = rel.invert().multiply(pret ? pret.clone().slerp(BOW_UP, Math.min(1, ks / k)) : BOW_UP); // arc debout, exprimé dans le repère de la main
    bow.w.quaternion.copy(bow.grip).slerp(up, Math.min(1, k));
  };
  const retourner = () => {
    if (!lame) return; const a = ctl.once === 'attack' ? act('attack') : null, k = a ? retourDeLame(a.time / a.getClip().duration) : 0;
    lame.quaternion.copy(PRISE_CAVALIER.tenue); if (k) lame.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), k));
  };
  /** La corde suit la main droite, la flèche posée dessus ; lâchée, elle claque et tremble un instant. */
  const tendre = () => {
    if (!bow || !tir || !bow.droite) return;
    const ms = (mixer.time - tir.t0) * 1000, co = bow.corde, c = gesteTir(ms, tir.lacher);
    if (ms < 0) return;
    bow.w.updateWorldMatrix(true, true);
    const main = bow.w.worldToLocal(bow.droite.localToWorld(bow.paume.clone())), z0 = co.bouts.haut.z;
    if (ms < tir.lacher) {
      const k = Math.min(1, Math.max(0, (c - TIR.corde + 0.04) / 0.08)); // la main saisit la corde sans à-coup
      if (k > 0) { co.tirer(null); const m = co.milieu.clone().lerp(main, k); m.z = Math.min(m.z, z0); co.tirer(m); } else co.tirer(null);
      const f = co.fleche; f.visible = c >= TIR.fleche;
      if (f.visible) { f.position.copy(k > 0.5 ? co.milieu : main); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.03, 0.04).sub(f.position).normalize()); }
    } else {
      co.fleche.visible = false; const d = ms - tir.lacher; co.tirer(null);
      if (d < 260) { const m = co.milieu.clone(); m.z += 0.05 * Math.sin(d / 14) * (1 - d / 260); co.tirer(m); }
    }
  };
  // le cheval marche ou attend ; il fait quelques pas quand le cavalier se tourne sur place
  let hRole: 'idle' | 'walk' = 'idle', hTurn: THREE.AnimationAction | null = null, dying: THREE.AnimationAction | null = null;
  // Son allure va avec sa vitesse (Hervé, 26/12/2026 : marche et galop « très bizarres », et le pas de Meshy courait) : une case d'arène se fait au trot, une case du plateau, deux fois plus longue pour lui, au petit galop
  const trotte: AnimRole = opts.plateau && hf?.clips.galop ? 'galop' : 'walk', allure = (r: 'idle' | 'walk') => horse!.act(r === 'walk' ? trotte : r);
  const horseLoop = (r: 'idle' | 'walk') => {
    if (!horse || hRole === r || dying) return;
    const a = allure(r), p = allure(hRole); hRole = r; if (!a) return;
    a.timeScale = 1; a.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.25).play(); if (p) p.fadeOut(0.25);
    if (hTurn) { hTurn.fadeOut(0.25); hTurn = null; }
  };
  /** Reprend une allure depuis son début ; la garde n'est pas une boucle : sa dernière pose est tenue (`tenue` : tout de suite, après un coup reçu). */
  const relancer = (a: THREE.AnimationAction, r: AnimRole, tenue = false) => {
    a.reset(); if (r !== 'garde') return a.setLoop(THREE.LoopRepeat, Infinity);
    const d = a.getClip().duration; a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = d / ROLE_SECONDS.garde!; if (tenue) a.time = d * 0.999; return a;
  };
  /** L'allure d'avant un geste ne s'efface qu'au début du geste, pas pendant l'attente : sinon la figurine se figeait peu à peu (Hervé, 26/12/2026). */
  let effacer: { a: THREE.AnimationAction; m: THREE.AnimationMixer; t: number }[] = [];
  const effacerA = (a: THREE.AnimationAction | null, m: THREE.AnimationMixer, fondu: number, delayMs: number) => { if (!a) return; if (delayMs > 0) effacer.push({ a, m, t: m.time + delayMs / 1000 }); else a.fadeOut(fondu); };
  const ctl: AnimCtl = {
    mixer, role: 'idle', once: null, started: 0, last: 0,
    secondes: r => secondes(af, r),
    loop(r) {
      if (!af.clips[r] && !(hf && (r === 'walk' || r === 'prudent'))) r = r === 'prudent' ? 'walk' : 'idle'; // à cheval, c'est le cheval qui marche
      horseLoop(r === 'walk' || r === 'prudent' ? 'walk' : 'idle');
      if (hf && (r === 'walk' || r === 'prudent')) r = 'idle'; // à cheval, le cavalier reste assis : c'est le cheval qui marche
      if (ctl.once === 'death' || (ctl.role === r && !ctl.once)) { ctl.role = r; return; }
      const prev = ctl.role; ctl.role = r;
      if (ctl.once && r !== 'walk' && r !== 'prudent') return; // le geste en cours finit d'abord
      if (ctl.once) { act(ctl.once)?.fadeOut(0.15); ctl.once = null; tir = null; effacer = []; } // il part : les jambes d'abord, sinon il glissait figé dans son geste
      const a = act(r), p = act(prev); if (!a) return;
      relancer(a, r).play(); if (ctl.last) a.fadeIn(0.2); if (p && p !== a) { if (ctl.last) p.fadeOut(0.2); else p.stop(); } // figurine redessinée en pleine marche : tout de suite dans le pas
      if (r === 'idle') a.time = Math.random() * (af.clips.idle?.duration || 1); // les figurines ne respirent pas toutes ensemble
    },
    avancer(chemin, longueur) {
      const f = hf || af, m = horse || { act }, r: AnimRole = hf ? trotte : ctl.role, a = m.act(r); if (!a || !['walk', 'prudent', 'galop'].includes(r)) return;
      const d = foulee(f, r) * body.getWorldScale(new THREE.Vector3()).x; if (d < 1e-3) return;
      let u = chemin / d;
      if (hf && longueur) { const pas = r === 'galop' ? 1 : 0.5; u = POSE_CHEVAL[r === 'galop' ? 'galop' : 'walk'] + chemin / longueur * Math.max(pas, Math.round(longueur / d / pas) * pas); } // foulées entières (demi-foulées au trot), à peine étirées : jamais arrêté en l'air
      a.timeScale = 0; a.time = (u % 1) * a.getClip().duration;
    },
    turn(dir) {
      if (!horse || hRole !== 'idle' || hTurn || dying) return;
      const a = horse.act(dir === 'L' ? 'turnL' : 'turnR'), idle = horse.act('idle'); if (!a) return;
      a.reset().setLoop(THREE.LoopOnce, 1); a.timeScale = HORSE_TURN.speed; a.fadeIn(0.15).play(); if (idle) idle.fadeOut(0.15);
      hTurn = a; ctl.turnEnd = horse.mixer.time + a.getClip().duration * HORSE_TURN.part / HORSE_TURN.speed;
    },
    turnEnd: 0,
    play(r, delayMs = 0, lacherMs) {
      if (r !== 'shoot') tir = null;
      if (!af.clips[r] && r === 'shoot') r = 'attack'; // pas de tir chez ce daimyō : un coup
      if (!af.clips[r] && r === 'garde') r = 'hit'; // pas de parade : un coup reçu
      if (r === 'death' && horse && horse.act('death')) { // le cheval tombe (Hervé, 21/12/2026) et emporte son cavalier, qui reprend sa pose assise
        const hd = horse.act('death')!, d = hd.getClip().duration, want = ROLE_SECONDS.death || d;
        hd.reset().setLoop(THREE.LoopOnce, 1); hd.clampWhenFinished = true; hd.timeScale = d / want;
        hd.startAt(horse.mixer.time + delayMs / 1000).fadeIn(0.15).play();
        for (const k of ['idle', 'walk', 'galop', 'turnL', 'turnR'] as const) { const x = horse.act(k); if (x && x !== hd && (x.isRunning() || x.timeScale === 0)) effacerA(x, horse.mixer, 0.15, delayMs); }
        hTurn = null; dying = hd;
        const cur = ctl.once ? act(ctl.once) : act(ctl.role); effacerA(cur, mixer, 0.3, delayMs);
        ctl.once = 'death'; ctl.started = maintenant(); return;
      }
      const a = act(r); if (!a) return;
      const cur = ctl.once ? act(ctl.once) : act(ctl.role);
      ctl.once = r; ctl.started = maintenant();
      const dur = a.getClip().duration, want = secondes(af, r, dur);
      a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = dur / want;
      if (r === 'shoot') { tir = { t0: mixer.time + delayMs / 1000, lacher: lacherMs ?? want * 600, dur: want, clip: dur }; a.time = TIR.debut * dur; a.timeScale = 1e-4; } // son rythme est réglé dans update()
      a.startAt(mixer.time + delayMs / 1000).fadeIn(0.12).play(); if (cur !== a) effacerA(cur, mixer, 0.12, delayMs);
    },
    update(now) {
      const dt = ctl.last ? Math.min(0.1 * cadence(), (now - ctl.last) / 1000) : 0; ctl.last = now;
      if (tir) { // rythme du tir : gesteTir ; corde tendue, la fin du geste est tenue jusqu'au bout de sa durée
        const a = act('shoot')!, ms = (mixer.time + dt - tir.t0) * 1000;
        if (ms >= tir.dur * 1000) { a.time = tir.clip; a.timeScale = 1; tir = null; } else if (ms > 0) a.time = Math.min(0.999, gesteTir(ms, tir.lacher)) * tir.clip;
      }
      effacer = effacer.filter(e => { if (e.m.time < e.t) return true; e.a.fadeOut(0.12); return false; });
      mixer.update(dt);
      let turning = false;
      if (horse) {
        horse.mixer.update(dt);
        if (hTurn) { // les pas du demi-tour s'arrêtent à mi-chemin : retour à l'attente
          if (horse.mixer.time >= (ctl.turnEnd || 0)) { const idle = horse.act('idle'); if (idle) { idle.reset().setLoop(THREE.LoopRepeat, Infinity).play(); idle.crossFadeFrom(hTurn, 0.3, false); } hTurn = null; }
          else turning = true;
        }
      }
      bowUpright(); tendre(); retourner();
      if (ctl.once && ctl.once !== 'death') {
        const a = act(ctl.once)!;
        if (!a.isRunning() && a.time >= a.getClip().duration - 1e-3) { const done = ctl.once; ctl.once = null; const b = relancer(act(ctl.role)!, ctl.role, true).play(); b.crossFadeFrom(act(done)!, 0.2, false); }
      }
      return turning || !!ctl.once && ctl.once !== 'death' || (ctl.once === 'death' && !!(dying || act('death'))?.isRunning());
    },
    now() { return ctl.once || ctl.role; },
    horse: () => (horse ? (hTurn ? 'turn' : hRole) : null),
  };
  const idle = act('idle'); if (idle) { idle.play(); idle.time = Math.random() * idle.getClip().duration; }
  if (horse) { const hi = horse.act('idle'); if (hi) { hi.play(); hi.time = Math.random() * hi.getClip().duration; } horse.mixer.update(0); }
  mixer.update(0); bowUpright();
  g.userData.anim = ctl; g.userData.shootYaw = shootYaw(af);
  return g;
}
