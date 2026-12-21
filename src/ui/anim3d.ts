/* Kenbu – figurines animées (Meshy, squelette Mixamo ; daimyō des deux clans déposés par Hervé le 18/12/2026).
   Préparées par tools/objets/bake-anim.py (le jeu publié ne lit pas les .glb) : maillage texturé, squelette, animations par rôle.
   Une figurine animée remplace la figurine fixe de son rang et de son clan ; même anneau au sol, même contour à l'encre
   (qui suit le corps), arme accrochée à l'os de la main (elle suit le coup). Affichage PC seulement, comme les figurines fixes.
   Rôles : idle (attente, en boucle), walk (marche, en boucle pendant un déplacement), attack (coup), shoot (tir à l'arc),
   hit (coup reçu), death (chute, reste à terre). ?anim=non : figurines fixes, pour comparer. */
import * as THREE from 'three';
import { legerOn } from './leger';
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { INK } from './estampe3d';
import { figMaterial, groundRing, weaponMesh, figKey, FIG_H, RIDER_SCALE } from './figurines3d';

export type AnimRole = 'idle' | 'walk' | 'attack' | 'shoot' | 'hit' | 'death';
interface BakedClip { name: string; d: number; n: number; tr: { b: number; k: 'r' | 't'; v: string }[] }
export interface BakedAnim {
  v: 1; size: [number, number, number]; pos: string; uv: string; idx: string; big: boolean; j: string; w: string;
  /** Figurine fine : normales lissées par-dessus les coutures de la texture (sinon le contour à l'encre s'y ouvre et perce). */
  lisse?: boolean;
  bones: { n: string; p: number; t: number[]; r: number[]; s: number[] }[]; ibm: string; fps: number; clips: Partial<Record<AnimRole, BakedClip>>;
}
export interface AnimFig { shootYaw?: number; key: string; geo: THREE.BufferGeometry; mat: THREE.Material; outline: THREE.Material; data: BakedAnim; clips: Partial<Record<AnimRole, THREE.AnimationClip>>; ibm: THREE.Matrix4[]; H: number }
export type AnimLib = Record<string, AnimFig>;

/** Durée voulue de chaque geste en jeu (secondes) : les animations de Meshy sont lentes (coup 2,8 s, chute 3 s). */
export const ROLE_SECONDS: Partial<Record<AnimRole, number>> = { attack: 1.1, shoot: 1.3, hit: 0.7, death: 1.5 };
/** Prise de l'arme dans la main (repère de l'os de la main, Mixamo) : axe qui va de l'auriculaire à l'index (la lame en sort),
 *  point de prise au creux du poing. Mesuré sur le daimyō Hishi (doigts complets). */
export const GRIP = {
  r: { axis: new THREE.Vector3(0.046, 0.01, -0.052).normalize(), at: new THREE.Vector3(0, 0.085, 0.02) },
  l: { axis: new THREE.Vector3(-0.045, 0.014, -0.047).normalize(), at: new THREE.Vector3(0, 0.085, 0.02) },
};

/** Arc pendant le tir : debout, penché vers l'avant de la figurine (+z). */
export const BOW_UP = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0.2).normalize());

export function animOn() {
  if (typeof location === 'undefined') return true;
  return new URLSearchParams(location.search).get('anim') !== 'non';
}

const unb64 = (s: string) => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array((globalThis as unknown as { Buffer: { from(s: string, e: string): Uint8Array } }).Buffer.from(s, 'base64'));
const f32 = (s: string) => new Float32Array(unb64(s).slice().buffer);

/** Contour à l'encre qui suit le corps animé : la coque est gonflée après le calcul du squelette. */
function outlineMat(w: number) {
  const m = new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n  transformed += normalize(objectNormal) * ${w.toFixed(5)};`); };
  m.customProgramCacheKey = () => 'kenbu-outline-' + w;
  return m;
}

/** Direction du tir dans le repère de la figurine (angle autour de la verticale, 0 = devant, +z) : au tir à l'arc (Mixamo),
 *  le corps se met de profil et le bras de l'arc part sur le côté. On la mesure une fois, au milieu du geste, de l'épaule
 *  gauche à la main gauche (Hervé, 20/12/2026 : l'archer ne tirait pas vers sa cible). */
export function shootYaw(af: AnimFig) {
  if (af.shootYaw !== undefined) return af.shootYaw;
  const clip = af.clips.shoot; if (!clip) return (af.shootYaw = 0);
  const root = new THREE.Group(), bones = af.data.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); o.scale.fromArray(b.s); return o; });
  af.data.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i]));
  const mixer = new THREE.AnimationMixer(root), a = mixer.clipAction(clip); a.play(); mixer.setTime(clip.duration * 0.6);
  root.updateMatrixWorld(true);
  const sh = bones.find(b => b.name === 'LeftArm' || b.name === 'LeftShoulder'), hd = bones.find(b => b.name === 'LeftHand');
  if (!sh || !hd) return (af.shootYaw = 0);
  const d = hd.getWorldPosition(new THREE.Vector3()).sub(sh.getWorldPosition(new THREE.Vector3()));
  return (af.shootYaw = Math.hypot(d.x, d.z) > 1e-4 ? Math.atan2(d.x, d.z) : 0);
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
  return { key, geo: g, mat: figMaterial(map, relief), outline: outlineMat(0.006 * d.size[1]), data: d, clips, ibm, H: d.size[1] };
}

const URLS = import.meta.glob('../assets/figurines-anim/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const TEX_URLS = import.meta.glob('../assets/figurines-anim/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
let cache: Promise<AnimLib> | null = null;
export function loadAnimFigs(): Promise<AnimLib> {
  const tex = async (u: string | undefined, color: boolean) => {
    const t = u ? await new THREE.TextureLoader().loadAsync(u) : null;
    if (t) { t.flipY = false; if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; }
    return t;
  };
  if (!cache) cache = Promise.all(Object.entries(animFiles(Object.keys(URLS), hdOn())).map(async ([k, f]) => {
    const d = await (await fetch(URLS[f])).json() as BakedAnim;
    const [map, relief] = await Promise.all([tex(TEX_URLS[f.replace('.json', '.webp')], true), tex(TEX_URLS[f.replace('.json', '-relief.webp')], false)]);
    return [k, prepareAnim(k, d, map, relief)] as const;
  })).then(e => Object.fromEntries(e));
  return cache;
}
/** Figurine animée de ce rang et de ce clan, s'il y en a une (sinon la figurine fixe). */
export function pickAnim(lib: AnimLib | null, type: UnitType, owner: Player) { return lib?.[figKey(type, owner)] || null; }

/** Commande d'une figurine animée posée dans la scène. */
export interface AnimCtl {
  mixer: THREE.AnimationMixer; role: AnimRole; once: AnimRole | null; started: number;
  /** Lance un geste (une fois) ; la figurine revient ensuite à l'attente (ou à la marche), sauf la mort. */
  play(role: AnimRole, delayMs?: number): void;
  /** Marche ou attente, selon que le pion se déplace. */
  loop(role: 'idle' | 'walk'): void;
  /** Avance l'animation jusqu'à l'instant `now` (ms) ; vrai tant qu'un geste est en cours. */
  update(now: number): boolean;
  last: number;
  /** Pour les tests : geste joué en ce moment. */
  now(): AnimRole;
}

export function buildAnimFigure(af: AnimFig, opts: { type: UnitType; owner: Player; weapon?: WeaponKey; radius: number; lines: number; lacquer: number; top: number }) {
  const g = new THREE.Group(); g.name = 'figurine'; g.userData.animated = true;
  const ring = groundRing(opts.radius, opts.top, opts.lacquer, opts.lines); ring.name = 'anneau'; ring.userData.lines = opts.lines; ring.position.y = 0.006; g.add(ring);
  const body = new THREE.Group(); body.name = 'corps'; body.scale.setScalar(FIG_H / af.H); g.add(body);
  const d = af.data, bones = d.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); o.scale.fromArray(b.s); return o; });
  d.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : body).add(bones[i]));
  const skel = new THREE.Skeleton(bones, af.ibm.map(m => m.clone()));
  const mesh = new THREE.SkinnedMesh(af.geo, af.mat), ol = new THREE.SkinnedMesh(af.geo, af.outline);
  [mesh, ol].forEach(m => { m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; });
  mesh.castShadow = true; ol.raycast = () => {};
  body.add(ol, mesh);
  let bow: { w: THREE.Object3D; hand: THREE.Bone; grip: THREE.Quaternion } | null = null;
  if (opts.weapon) { // arme dans la main : droite (sabres, kanabō), gauche (arc) ; à sa longueur de jeu (figurine de 1 de haut)
    const w = weaponMesh(opts.weapon), side = opts.weapon === 'yumi' ? 'l' : 'r', hand = bones.find(b => b.name === (side === 'l' ? 'LeftHand' : 'RightHand'));
    if (hand) {
      w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), GRIP[side].axis); w.position.copy(GRIP[side].at);
      w.scale.setScalar(af.H * (opts.type === 'cavalier' ? RIDER_SCALE : 1)); hand.add(w);
      if (side === 'l') bow = { w, hand, grip: w.quaternion.clone() };
    }
  }
  const mixer = new THREE.AnimationMixer(body);
  /** Pendant le tir, l'arc se redresse (debout, un peu penché vers l'avant) quelle que soit l'orientation du poing :
   *  chez les ashigaru, le poing tendu tenait l'arc à plat. Suit le poids du geste de tir (fondu d'entrée et de sortie). */
  const bowUpright = () => {
    if (!bow) return;
    const sa = af.clips.shoot ? mixer.existingAction(af.clips.shoot) : null, k = sa && sa.isRunning() ? sa.getEffectiveWeight() : 0;
    if (k <= 0) { bow.w.quaternion.copy(bow.grip); return; }
    body.updateMatrixWorld(true);
    const qb = body.getWorldQuaternion(new THREE.Quaternion()), qh = bow.hand.getWorldQuaternion(new THREE.Quaternion());
    const rel = qb.invert().multiply(qh); // main dans le repère du corps
    const up = rel.invert().multiply(BOW_UP); // arc debout, exprimé dans le repère de la main
    bow.w.quaternion.copy(bow.grip).slerp(up, Math.min(1, k));
  };
  const act = (r: AnimRole) => { const c = af.clips[r]; return c ? mixer.clipAction(c) : null; };
  const ctl: AnimCtl = {
    mixer, role: 'idle', once: null, started: 0, last: 0,
    loop(r) {
      if (ctl.once === 'death' || (ctl.role === r && !ctl.once)) { ctl.role = r; return; }
      const prev = ctl.role; ctl.role = r; if (ctl.once) return; // le geste en cours finit d'abord
      const a = act(r), p = act(prev); if (!a) return;
      a.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play(); if (p && p !== a) p.fadeOut(0.2);
      if (r === 'idle') a.time = Math.random() * (af.clips.idle?.duration || 1); // les figurines ne respirent pas toutes ensemble
    },
    play(r, delayMs = 0) {
      if (!af.clips[r] && r === 'shoot') r = 'attack'; // pas de tir chez ce daimyō : un coup
      const a = act(r); if (!a) return;
      const cur = ctl.once ? act(ctl.once) : act(ctl.role);
      ctl.once = r; ctl.started = performance.now();
      const dur = a.getClip().duration, want = ROLE_SECONDS[r] || dur;
      a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = dur / want;
      a.startAt(mixer.time + delayMs / 1000).fadeIn(0.12).play(); if (cur && cur !== a) cur.fadeOut(0.12 + delayMs / 1000);
    },
    update(now) {
      const dt = ctl.last ? Math.min(0.1, (now - ctl.last) / 1000) : 0; ctl.last = now;
      mixer.update(dt); bowUpright();
      if (ctl.once && ctl.once !== 'death') {
        const a = act(ctl.once)!;
        if (!a.isRunning() && a.time >= a.getClip().duration - 1e-3) { const done = ctl.once; ctl.once = null; const b = act(ctl.role)!; b.reset().setLoop(THREE.LoopRepeat, Infinity).play(); b.crossFadeFrom(act(done)!, 0.2, false); }
      }
      return !!ctl.once && ctl.once !== 'death' || (ctl.once === 'death' && act('death')!.isRunning());
    },
    now() { return ctl.once || ctl.role; },
  };
  const idle = act('idle'); if (idle) { idle.play(); idle.time = Math.random() * idle.getClip().duration; }
  mixer.update(0);
  g.userData.anim = ctl; g.userData.shootYaw = shootYaw(af);
  return g;
}
