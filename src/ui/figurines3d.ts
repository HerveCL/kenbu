/* Kenbu – figurines modélisées (Meshy, 1ʳᵉ déposée par Hervé le 18/12/2026 : ashigaru Mitsuboshi) à la place des pions en bois, sur PC.
   Chaque figurine se tient sur un socle de bois laqué : dessus à la couleur du clan, lignes de rang laquées sur le pourtour
   (3 daimyō, 2 kiba-musha, 1 ashigaru), comme les pions. L'arme, fabriquée ici par le code (même ombrage et même contour que le décor),
   est dans la main : à droite pour les sabres et le kanabō, à gauche pour l'arc. Une arme cachée (ennemi jamais combattu) n'est pas montrée.
   Fichiers préparés une fois pour toutes par tools/objets (bake) : sommets entiers, une couleur par facette, position des mains.
   Une figurine absente (pas encore modélisée) laisse le pion en bois ; le clan sans figurine prend celle de l'autre clan.
   ?figurines=non : pions en bois partout, pour comparer. Affichage PC seulement. */
import * as THREE from 'three';
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { INK, toonRamp } from './estampe3d';
import { fromBaked, type Baked } from './objets3d';

/** Figurine préparée : en plus du format des objets, la position des deux mains (figurine de 1 de haut, face à +z). */
export interface BakedFig extends Baked { hands?: { r: [number, number, number]; l: [number, number, number] } }
export const CLAN_FIG = ['hishi', 'mitsuboshi'] as const;
export const FIG_TYPES: UnitType[] = ['roi', 'cavalier', 'soldat'];
/** Clé d'une figurine : `<rang>-<clan>`, comme les fichiers de src/assets/figurines/. */
export const figKey = (type: UnitType, owner: Player) => `${type}-${CLAN_FIG[owner]}`;

/** Figurines, sauf ?figurines=non (pions en bois, pour comparer). */
export function figurinesOn() {
  if (typeof location === 'undefined') return true;
  return new URLSearchParams(location.search).get('figurines') !== 'non';
}

export interface Fig { geo: THREE.BufferGeometry; outline: THREE.BufferGeometry; size: THREE.Vector3; hands: { r: THREE.Vector3; l: THREE.Vector3 } }
export type FigLib = Record<string, Fig>;
const URLS = import.meta.glob('../assets/figurines/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
let cache: Promise<FigLib> | null = null;

/** Coque gonflée le long des normales (contour à l'encre, comme les objets du décor). */
function hull(g: THREE.BufferGeometry, w: number) {
  const base = new THREE.BufferGeometry(); base.setAttribute('position', g.attributes.position.clone());
  const o = mergeByPos(base); o.computeVertexNormals();
  const p = o.attributes.position, n = o.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  return o;
}
/** Fusionne les sommets de même position (sans dépendre des autres attributs). */
function mergeByPos(g: THREE.BufferGeometry) {
  const p = g.attributes.position, map = new Map<string, number>(), pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(j);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); return o;
}

export function prepareFig(d: BakedFig): Fig {
  const geo = fromBaked(d), h = d.hands;
  return {
    geo, outline: hull(geo, 0.006), size: new THREE.Vector3(...d.size),
    hands: { r: new THREE.Vector3(...(h?.r || [-0.2, 0.45, 0])), l: new THREE.Vector3(...(h?.l || [0.2, 0.45, 0])) },
  };
}

const ARME_URLS = import.meta.glob('../assets/armes3d/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Armes modélisées (Meshy, déposées par Hervé le 18/12/2026, à la place de celles du code jugées trop grossières) : debout, pommeau à y = 0, 1 de long. */
const armesMeshy: Partial<Record<WeaponKey, THREE.BufferGeometry>> = {};
/** Où la main tient chaque arme, en part de sa longueur depuis le pommeau (milieu de la poignée ; prise de l'arc). */
export const WEAPON_GRIP: Record<WeaponKey, number> = { wakizashi: 0.15, katana: 0.13, nodachi: 0.13, kanabo: 0.13, yumi: 0.36 };
/** Arme Meshy prête à tenir : à sa longueur de jeu, la main (point de prise) à l'origine. */
export function prepareArme(w: WeaponKey, d: Baked) {
  const g = fromBaked(d), L = WEAPON_3D_LEN[w];
  g.scale(L * WEAPON_THIN, L, L * WEAPON_THIN); g.translate(0, -WEAPON_GRIP[w] * L, 0); return g;
}
export function armesChargees() { return Object.keys(armesMeshy) as WeaponKey[]; }

/** Charge les figurines disponibles, et les armes modélisées, une seule fois. */
export function loadFigurines(): Promise<FigLib> {
  if (!cache) cache = Promise.all([
    ...Object.entries(ARME_URLS).map(async ([f, url]) => {
      const w = f.split('/').pop()!.replace('.json', '') as WeaponKey;
      armesMeshy[w] = prepareArme(w, await (await fetch(url)).json() as Baked); geoCache.delete('w' + w); geoCache.delete('wo' + w);
      return null;
    }),
    ...Object.entries(URLS).map(async ([f, url]) => {
      const k = f.split('/').pop()!.replace('.json', '');
      return [k, prepareFig(await (await fetch(url)).json() as BakedFig)] as const;
    }),
  ]).then(e => Object.fromEntries(e.filter(x => x) as [string, Fig][]));
  return cache;
}

/** Figurine à montrer pour ce rang et ce clan : la sienne, sinon celle de l'autre clan (le socle dit à qui elle est), sinon aucune. */
export function pickFig(lib: FigLib | null, type: UnitType, owner: Player): Fig | null {
  if (!lib) return null;
  return lib[figKey(type, owner)] || lib[figKey(type, (1 - owner) as Player)] || null;
}

// ---------- armes (fabriquées par le code) ----------
/** Longueur de chaque arme pour une figurine de 1 de haut (proportions des vraies armes pour un homme de 1,60 m). */
// réduites le 18/12/2026 (Hervé : trop grosses, surtout nodachi, kanabō et arc), puis sabres et kanabō rallongés d'un tiers (Hervé, 19 h)
export const WEAPON_3D_LEN: Record<WeaponKey, number> = { wakizashi: 0.4, katana: 0.56, nodachi: 0.77, kanabo: 0.56, yumi: 0.9 };
/** Épaisseur des armes Meshy par rapport à leurs proportions d'origine (Meshy épaissit les objets longs). */
export const WEAPON_THIN = 0.75;
const M = (c: number) => new THREE.Color(c);
const STEEL = M(0xd8d6cc), STEEL_D = M(0x9c9a92), HANDLE = M(0x2b2724), TSUBA = M(0x5a4a3c), WOOD = M(0x6b5240), WOOD_L = M(0x8c6c4f), IRON = M(0x3a3632), STRING = M(0xe9e2cf);

/** Pièce colorée : chaque sommet reçoit la couleur (aplats, comme les objets du décor). */
function part(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.index ? g.toNonIndexed() : g, k = n.attributes.position.count, a = new Float32Array(k * 3);
  for (let i = 0; i < k; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  n.deleteAttribute('uv'); n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n;
}
function joinParts(parts: THREE.BufferGeometry[]) {
  let n = 0; parts.forEach(p => { n += p.attributes.position.count; });
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  parts.forEach(p => { pos.set(p.attributes.position.array as Float32Array, o * 3); col.set(p.attributes.color.array as Float32Array, o * 3); o += p.attributes.position.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/** Lame de sabre légèrement courbe, tranchant vers -z, de y = y0 à y0 + len (le long de +y). */
function blade(len: number, w: number, y0: number) {
  const N = 10, pos: number[] = [], tw = 0.012;
  const at = (t: number) => { const y = y0 + t * len, bend = 0.05 * len * t * t, ww = t > 0.9 ? w * (1 - (t - 0.9) / 0.1 * 0.85) : w; return { y, z: bend, ww }; };
  for (let i = 0; i < N; i++) {
    const a = at(i / N), b = at((i + 1) / N);
    const q = (p: { y: number; z: number; ww: number }) => [[0, p.y, p.z + p.ww / 2], [tw / 2, p.y, p.z - p.ww / 2 * 0.2], [-tw / 2, p.y, p.z - p.ww / 2 * 0.2], [0, p.y, p.z - p.ww / 2]];
    const A = q(a), B = q(b);
    // dos (côté +z) épais, tranchant (côté -z) fin : section en losange aplati
    [[0, 1], [1, 3], [3, 2], [2, 0]].forEach(([i0, i1]) => pos.push(...A[i0], ...A[i1], ...B[i1], ...A[i0], ...B[i1], ...B[i0]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
/** Sabre (wakizashi, katana, nodachi) : poignée noire, garde ronde, lame claire ; la main tient la poignée à y = 0. */
function sword(len: number) {
  const grip = len * 0.26, w = 0.028 + len * 0.012;
  return joinParts([
    part(new THREE.CylinderGeometry(0.016, 0.017, grip, 8).translate(0, -grip * 0.3, 0), HANDLE),
    part(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 14).translate(0, grip * 0.7, 0), TSUBA),
    part(blade(len - grip * 1.5 - 0.006, w, grip * 0.7 + 0.006), STEEL), // du pommeau (-0,8 poignée) à la pointe : len
    part(new THREE.CylinderGeometry(0.02, 0.016, 0.03, 8).translate(0, grip * 0.7 - 0.02, 0), STEEL_D),
  ]);
}
/** Kanabō : massue de bois cerclée de fer, octogonale, plus épaisse au bout, hérissée de clous. */
function kanabo(len: number) {
  const grip = len * 0.22, parts = [
    part(new THREE.CylinderGeometry(0.018, 0.02, grip, 8).translate(0, -grip * 0.3, 0), HANDLE),
    part(new THREE.CylinderGeometry(0.05, 0.026, len - grip * 1.5, 8).translate(0, grip * 0.7 + (len - grip * 1.5) / 2, 0), WOOD),
    part(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 8).translate(0, len - grip * 0.8 - 0.01, 0), IRON),
    part(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 8).translate(0, grip * 0.7 + (len - grip * 1.5) * 0.45, 0), IRON),
  ];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
    const t = 0.5 + i * 0.13, y = grip * 0.7 + (len - grip * 1.5) * t, r = 0.026 + 0.024 * t, a = (j + (i % 2) * 0.5) / 8 * Math.PI * 2;
    parts.push(part(new THREE.ConeGeometry(0.008, 0.018, 4).rotateZ(-Math.PI / 2).rotateY(-a).translate(Math.cos(a) * r, y, Math.sin(a) * r), IRON));
  }
  return joinParts(parts);
}
/** Yumi : grand arc asymétrique (prise au tiers bas), corde claire ; la main tient la prise à y = 0. */
function yumi(len: number) {
  const N = 16, pts: THREE.Vector3[] = [], lo = -len / 3, hi = len * 2 / 3;
  for (let i = 0; i <= N; i++) { const t = i / N, y = lo + t * len, u = (y - (lo + hi) / 2) / (len / 2); pts.push(new THREE.Vector3(0, y, 0.11 * (1 - u * u) + 0.02 * Math.sin(u * 3))); }
  const limb = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.011, 5);
  const str = new THREE.CylinderGeometry(0.003, 0.003, len * 0.995, 3).translate(0, (lo + hi) / 2, pts[0].z);
  return joinParts([part(limb, WOOD_L), part(str, STRING), part(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 8).translate(0, 0, 0.11 * (1 - (((lo + hi) / 2 - 0) / (len / 2)) ** 2)), HANDLE)]);
}
export function weaponGeo(w: WeaponKey) {
  const L = WEAPON_3D_LEN[w];
  return w === 'kanabo' ? kanabo(L) : w === 'yumi' ? yumi(L) : sword(L);
}

const geoCache = new Map<string, THREE.BufferGeometry>();
let toonMat: THREE.MeshToonMaterial | null = null, lineMat: THREE.MeshBasicMaterial | null = null;
const mats = () => {
  if (!toonMat) toonMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  if (!lineMat) lineMat = new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide });
  return { toon: toonMat, line: lineMat };
};
const cached = (k: string, make: () => THREE.BufferGeometry) => { if (!geoCache.has(k)) geoCache.set(k, make()); return geoCache.get(k)!; };

/** Le cavalier n'occupe que le haut de sa figurine (le cheval compte dans la hauteur) : ses armes sont réduites d'autant. */
export const RIDER_SCALE = 0.75;
/** Arme en main, prête à poser dans le repère de la figurine (1 de haut, face à +z).
 *  Sabres et kanabō : tenus à droite, pointés droit devant, perpendiculaires au corps (demande d'Hervé le 18/12/2026).
 *  Yumi : tenu à gauche, debout devant lui. */
export function weaponInHand(fig: Fig, w: WeaponKey) {
  const { toon, line } = mats();
  const g = new THREE.Group(); g.name = 'arme'; g.userData.weapon = w;
  const geo = cached('w' + w, () => armesMeshy[w] || weaponGeo(w)), ol = cached('wo' + w, () => hull(geo, 0.004));
  g.add(new THREE.Mesh(ol, line), new THREE.Mesh(geo, toon));
  if (w === 'yumi') { g.position.copy(fig.hands.l); g.rotation.set(0, Math.PI / 2, 0); }
  const rider = fig.size.z > 0.5; // cavalier (figurine longue : le cheval)
  if (w !== 'yumi') { g.position.copy(fig.hands.r); g.rotation.set(Math.PI / 2 - (rider ? 0.5 : 0.12), 0, 0); } // pointe devant, perpendiculaire au corps ; le cavalier la relève au-dessus de l'encolure
  if (rider) g.scale.setScalar(RIDER_SCALE);
  return g;
}

/** Hauteur de la figurine (socle compris) en unités du jeu, et du socle. */
export const FIG_H = 1.7, SOCLE_H = 0.12;

/** Essai du 18/12/2026 (Hervé : « que les figurines ne soient plus de simples pions ») : sans socle, le clan et le rang se lisent autrement.
 *  ?socle=anneau : anneau peint au sol (couleur du clan, lignes de rang) ; ?socle=banniere : sashimono (bannière dans le dos) à la couleur du clan,
 *  chevrons du rang dessus, et ombre teintée au sol ; ?socle=mixte : les deux. Sans réglage : le socle laqué actuel. */
export type SocleStyle = 'socle' | 'anneau' | 'banniere' | 'mixte';
export function socleStyle(): SocleStyle {
  if (typeof location === 'undefined') return 'socle';
  const v = new URLSearchParams(location.search).get('socle');
  return v === 'anneau' || v === 'banniere' || v === 'mixte' ? v : 'socle';
}
function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
/** Anneau peint au sol : voile de la couleur du clan, bord franc, lignes de rang en dedans. */
function groundRing(r: number, top: number, lacquer: number, lines: number, ring: boolean) {
  const k = [top, lacquer, lines, ring].join();
  if (!ringMats.has(k)) ringMats.set(k, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: tex(256, 256, c => {
      const C = 128, R = 128 / 1.15;
      const gr = c.createRadialGradient(C, C, R * 0.2, C, C, R);
      gr.addColorStop(0, 'rgba(20,16,12,.42)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); // ombre douce sous les pieds
      c.fillStyle = gr; c.beginPath(); c.arc(C, C, R, 0, 7); c.fill();
      if (!ring) { c.globalAlpha = 0.45; c.fillStyle = hex(top); c.beginPath(); c.arc(C, C, R * 0.78, 0, 7); c.fill(); return; }
      c.globalAlpha = 0.32; c.fillStyle = hex(top); c.beginPath(); c.arc(C, C, R * 0.9, 0, 7); c.fill();
      c.globalAlpha = 1; c.strokeStyle = hex(top); c.lineWidth = R * 0.14; c.beginPath(); c.arc(C, C, R * 0.88, 0, 7); c.stroke();
      c.strokeStyle = hex(lacquer); c.lineWidth = R * 0.035;
      for (let i = 0; i < lines; i++) { c.beginPath(); c.arc(C, C, R * (0.71 - i * 0.075), 0, 7); c.stroke(); }
    }) }));
  return new THREE.Mesh(cached('ring' + r, () => new THREE.PlaneGeometry(r * 2.3, r * 2.3).rotateX(-Math.PI / 2)), ringMats.get(k)!);
}
const ringMats = new Map<string, THREE.Material>();
/** Sashimono : hampe dans le dos, traverse en haut, bannière à la couleur du clan avec les chevrons du rang. */
const flagMats = new Map<string, THREE.Material>();
function sashimono(fig: Fig, top: number, lines: number) {
  const g = new THREE.Group(); g.name = 'banniere';
  const rider = fig.size.z > 0.5, z = rider ? -0.11 : -fig.size.z * 0.42, y0 = rider ? 0.62 : 0.42, y1 = 1.3, fw = 0.2, fh = 0.34;
  const pole = new THREE.MeshToonMaterial({ color: 0x2b2724, gradientMap: toonRamp() });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, y1 - y0, 6).translate(0, (y1 + y0) / 2, z), pole);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, fw + 0.02, 6).rotateZ(Math.PI / 2).translate(0, y1 - 0.01, z - 0.012), pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh, 1, 6).translate(0, y1 - 0.015 - fh / 2, z - 0.014),
    flagMats.get(top + ',' + lines) || flagMats.set(top + ',' + lines, new THREE.MeshToonMaterial({ gradientMap: toonRamp(), side: THREE.DoubleSide, map: tex(128, 218, c => {
      c.fillStyle = hex(top); c.fillRect(0, 0, 128, 218);
      c.strokeStyle = '#e9dfc6'; c.lineWidth = 14; c.lineJoin = 'miter';
      const y0c = 109 - (lines - 1) * 17;
      for (let i = 0; i < lines; i++) { const y = y0c + i * 34 + 14; c.beginPath(); c.moveTo(22, y); c.lineTo(64, y - 34); c.lineTo(106, y); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, 128, 10);
    }) })).get(top + ',' + lines)!);
  // la bannière ondule un peu (bas plus en arrière) : moins plate qu'un panneau
  const pa = flag.geometry.attributes.position;
  for (let i = 0; i < pa.count; i++) { const t = (y1 - 0.015 - pa.getY(i)) / fh; pa.setZ(i, pa.getZ(i) - 0.03 * t * t + 0.012 * Math.sin(pa.getX(i) * 25)); }
  flag.geometry.computeVertexNormals();
  [p, bar, flag].forEach(m => { m.castShadow = true; });
  g.add(p, bar, flag); return g;
}

/** Figurine complète : socle laqué (lignes de rang), figurine, arme en main si elle est connue. Face à +z : la tourner vers l'ennemi. */
export function buildFigure(fig: Fig, opts: { type: UnitType; owner: Player; weapon?: WeaponKey; radius: number; lines: number; lacquer: number; top: number; wood: THREE.Material; style?: SocleStyle }) {
  const { toon, line } = mats();
  const g = new THREE.Group(); g.name = 'figurine';
  const r = opts.radius, style = opts.style || 'socle';
  if (style !== 'socle') { // essai sans socle : la figurine pose les pieds dans l'herbe
    const ring = groundRing(r, opts.top, opts.lacquer, opts.lines, style !== 'banniere'); ring.name = 'anneau'; ring.position.y = 0.02;
    ring.scale.z = Math.max(1, fig.size.z * FIG_H / 2 / r * 0.85); g.add(ring);
    const body = new THREE.Group(); body.name = 'corps';
    const m = new THREE.Mesh(fig.geo, toon), o = new THREE.Mesh(fig.outline, line); m.castShadow = true; o.raycast = () => {};
    body.add(o, m);
    if (opts.weapon) body.add(weaponInHand(fig, opts.weapon));
    if (style !== 'anneau') body.add(sashimono(fig, opts.top, opts.lines));
    body.scale.setScalar(FIG_H); g.add(body);
    return g;
  }
  const socle = new THREE.Mesh(cached('socle' + r, () => new THREE.CylinderGeometry(r, r * 1.04, SOCLE_H, 36).translate(0, SOCLE_H / 2, 0)), opts.wood);
  const lac = new THREE.MeshStandardMaterial({ color: opts.lacquer, roughness: 0.32, metalness: 0.05 });
  // dessus du socle : laque sourde du clan (bengara ou aigo), lignes de rang plus vives comme sur les pions
  const top = new THREE.Mesh(cached('stop' + r, () => new THREE.CircleGeometry(r * 0.97, 36).rotateX(-Math.PI / 2).translate(0, SOCLE_H + 0.002, 0)), new THREE.MeshStandardMaterial({ color: opts.top, roughness: 0.55 }));
  socle.name = 'socle'; top.name = 'socle-dessus'; socle.castShadow = socle.receiveShadow = true;
  // socle ovale sous une figurine longue (cavalier : le cheval dépasserait d'un socle rond)
  const oval = Math.max(1, fig.size.z * (FIG_H - SOCLE_H) / 2 / r * 0.85), base = new THREE.Group(); base.name = 'base'; base.scale.z = oval;
  base.add(socle, top); g.add(base);
  // lignes de rang : anneaux laqués sur le pourtour du socle (3 daimyō, 2 kiba-musha, 1 ashigaru)
  for (let i = 0; i < opts.lines; i++) {
    const h = SOCLE_H * 0.13, y = SOCLE_H * (opts.lines === 1 ? 0.5 : 0.22 + i * (0.56 / (opts.lines - 1)));
    const band = new THREE.Mesh(cached('band' + r + i + opts.lines, () => new THREE.CylinderGeometry(r * 1.025, r * 1.03, h, 36, 1, true).translate(0, y, 0)), lac);
    band.name = 'rang'; base.add(band);
  }
  const body = new THREE.Group(); body.name = 'corps';
  const m = new THREE.Mesh(fig.geo, toon), o = new THREE.Mesh(fig.outline, line);
  m.castShadow = true; o.raycast = () => {};
  body.add(o, m);
  if (opts.weapon) body.add(weaponInHand(fig, opts.weapon));
  const s = FIG_H - SOCLE_H; body.scale.setScalar(s); body.position.y = SOCLE_H;
  g.add(body);
  return g;
}
