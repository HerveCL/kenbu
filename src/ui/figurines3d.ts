/* Kenbu – figurines modélisées (Meshy, 1ʳᵉ déposée par Hervé le 18/12/2026 : ashigaru Mitsuboshi) à la place des pions en bois, sur PC.
   Sans socle depuis le 18/12/2026 (choix d'Hervé) : la figurine pose les pieds sur un anneau peint au sol, à la couleur du clan,
   avec les lignes de rang en dedans (3 daimyō, 2 kiba-musha, 1 ashigaru) ; ?socle=oui remet l'ancien socle laqué. L'arme, fabriquée ici par le code (même ombrage et même contour que le décor),
   est dans la main : à droite pour les sabres et le kanabō, à gauche pour l'arc. Une arme cachée (ennemi jamais combattu) n'est pas montrée.
   Fichiers préparés une fois pour toutes par tools/objets (bake) : ~32 000 facettes, vraie texture Meshy ravivée (<nom>.webp), position des mains
   (Hervé, 18/12/2026 : les 12 aplats de couleur étaient flous et les armures presque invisibles) ; ombrage 3 tons plus doux que le décor.
   Une figurine absente (pas encore modélisée) laisse le pion en bois ; le clan sans figurine prend celle de l'autre clan.
   ?figurines=non : pions en bois partout, pour comparer. Affichage PC seulement. */
import type { Robe } from './robes';
import { aChaqueAspect, ASPECTS, aspectDe, campDe, ombrageDoux, REGLAGES } from './aspectFig';
import { auChangement, BLASONS, cerneDe } from './blason';
import * as THREE from 'three';
import { attendu, insister, jsonDe, nomFichier } from './charger';
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { INK, toonRamp } from './estampe3d';
import { fromBaked, type Baked } from './objets3d';
import { corder, sansCorde, souple, type Bouts } from './arc3d';

/** Figurine préparée : en plus du format des objets, la position des deux mains (figurine de 1 de haut, face à +z). */
export interface BakedFig extends Baked {
  hands?: { r: [number, number, number]; l: [number, number, number] };
  /** figurine texturée (18/12/2026) : coordonnées de texture (16 bits, base64) ; la texture est <nom>.webp à côté du .json */
  uv?: string; tex?: boolean;
}
export const CLAN_FIG = ['hishi', 'mitsuboshi'] as const;
export const FIG_TYPES: UnitType[] = ['roi', 'cavalier', 'soldat', 'monomi', 'hatamoto'];
/** Corps prêté à une troupe dont la figurine manque (fichier non chargé, ?anim=non) : celui du fantassin de son clan. */
export const CORPS_PRETE: Partial<Record<UnitType, UnitType>> = { monomi: 'soldat', hatamoto: 'soldat' };
/** Clé d'une figurine : `<rang>-<clan>`, comme les fichiers de src/assets/figurines/. */
export const figKey = (type: UnitType, owner: Player) => `${type}-${CLAN_FIG[owner]}`;

/** Figurines, sauf ?figurines=non (pions en bois, pour comparer). */
export function figurinesOn() {
  if (typeof location === 'undefined') return true;
  return new URLSearchParams(location.search).get('figurines') !== 'non';
}

export interface Fig { geo: THREE.BufferGeometry; outline: THREE.BufferGeometry; size: THREE.Vector3; hands: { r: THREE.Vector3; l: THREE.Vector3 }; mat?: THREE.Material }
export type FigLib = Record<string, Fig>;
const URLS = import.meta.glob('../assets/figurines/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const TEX_URLS = import.meta.glob('../assets/figurines/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const unb64 = (s: string) => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array((globalThis as unknown as { Buffer: { from(s: string, e: string): Uint8Array } }).Buffer.from(s, 'base64'));
/** Figurine texturée : sommets partagés, normales lissées (plus de facettes visibles), coordonnées de texture. */
export function fromBakedTex(d: BakedFig) {
  const q = new Int16Array(unb64(d.pos).slice().buffer), ib = unb64(d.idx).slice(), uq = new Uint16Array(unb64(d.uv!).slice().buffer), [sx, sy, sz] = d.size;
  const n = q.length / 3, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) {
    pos[v * 3] = q[v * 3] / 32767 * sx / 2; pos[v * 3 + 1] = (q[v * 3 + 1] / 32767 + 1) * sy / 2; pos[v * 3 + 2] = q[v * 3 + 2] / 32767 * sz / 2;
    uv[v * 2] = uq[v * 2] / 65535; uv[v * 2 + 1] = uq[v * 2 + 1] / 65535;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(d.big ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer), 1)); g.computeVertexNormals();
  return g;
}
/** Ombrage des figurines : 3 tons comme le décor, mais plus doux (le ton sombre du décor noircissait les armures). */
let figRampTex: THREE.DataTexture | null = null;
export const FIG_RAMP = [165, 215, 245, 255];
/** Force de la carte de relief des figurines fines. */
export const RELIEF = 2;
function figRamp() {
  if (figRampTex) return figRampTex;
  const d = new Uint8Array(FIG_RAMP.flatMap(v => [v, v, v, 255]));
  figRampTex = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); figRampTex.minFilter = figRampTex.magFilter = THREE.NearestFilter; figRampTex.needsUpdate = true; return figRampTex;
}
/** Matière d'une figurine texturée (sans texture, en test : gris neutre) ; carte de relief des figurines fines (hd.py). */
/** Contour des armes, un par camp. */
const lignes = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: INK.line, side: THREE.BackSide }));
const figMats: THREE.MeshToonMaterial[] = []; let lueur = 0;
/** Aspect du camp (aspectFig.ts) : ombrage et relief ; le contour et la peinture du plateau lisent leurs propres réglages. */
const habiller = (m: THREE.MeshToonMaterial) => { const a = ASPECTS[aspectDe(m.userData.camp)]; m.gradientMap = a.doux ? ombrageDoux() : figRamp(); m.normalScale.setScalar(RELIEF * a.relief); };
aChaqueAspect(() => { figMats.forEach(habiller); lignes.forEach((l, c) => { l.visible = ASPECTS[aspectDe(c as Player)].trait[0] > 0; }); });
const eclairer = (m: THREE.MeshToonMaterial) => { m.emissive.set(0xffffff).multiplyScalar(lueur); if (m.map && m.emissiveMap !== m.map) { m.emissiveMap = m.map; m.needsUpdate = true; } };
/** Lumière propre des figurines (0 = aucune) : à la nuit tombée, elles restent lisibles sur le décor sombre (ambiance3d.ts). */
export function figLueur(v: number) { if (v === lueur) return; lueur = v; figMats.forEach(eclairer); }
/** Copie transparente d'une figurine (pion qui cache une case) : suit la même lumière, un peu moins effacée la nuit. */
export function figMaterial(map: THREE.Texture | null, relief: THREE.Texture | null = null, adverse: Adverse = null, camp: Player = adverse ? campDe(adverse === 'homme' ? '-1' : adverse) : 0) {
  // relief renforcé (×2) : l'ombrage en tons et la peinture de Meshy, déjà ombrée, l'effaçaient presque
  const m = new THREE.MeshToonMaterial({ map, normalMap: relief, normalScale: new THREE.Vector2(RELIEF, RELIEF), color: map ? 0xffffff : 0x9a948a, gradientMap: figRamp(), side: THREE.DoubleSide });
  if (map && adverse) { m.userData.adverse = adverse; m.onBeforeCompile = sh => reteindre(sh, adverse); m.customProgramCacheKey = () => 'adverse-' + adverse; }
  m.userData.camp = camp; if (aspectDe(camp) !== 'actuel') habiller(m);
  figMats.push(m); if (lueur) eclairer(m); return m;
}
/** Figurines du camp adverse (dessinées pour Mitsuboshi) : les cordons et tissus bleus, puis les vêtements ocre, prennent les couleurs du clan
 *  rencontré ; peau, cuir et bois ne changent pas. Réglage commun : tout change d'un coup, sans refaire les figurines.
 *  Chevaux (Hervé, 27/12/2026) : la robe garde toujours sa peinture ; seul le harnais, rouge sur le brun, bleu sur le pommelé, prend la couleur du camp qui le monte. */
export type Adverse = 'homme' | `${Robe}-${Player}` | null;
export const adverseDe = (cle: string): Adverse => (!cle.endsWith('-mitsuboshi') ? null : cle.startsWith('cheval') ? 'pommele-1' : 'homme');
const ARMURE = { uPart: { value: 0 }, uCordons: { value: new THREE.Vector3() }, uToile: { value: new THREE.Vector3() }, uSombre: { value: 1 } };
auChangement(a => { const c = BLASONS[a].armure; ARMURE.uPart.value = c ? 1 : 0; ARMURE.uSombre.value = c?.plateau ?? 1; if (c) { ARMURE.uCordons.value.set(...c.cordons); ARMURE.uToile.value.set(...c.toile); } });
/** Couleur du harnais de chaque camp ; `uPart` nul : ce cheval porte déjà la bonne. */
const HARNAIS: Record<'hishi' | 'mitsuboshi', [number, number, number]> = { hishi: [0.72, 0.22, 0.18], mitsuboshi: [0.37, 0.46, 0.6] };
const harnais = (c: [number, number, number]) => ({ uPart: { value: 1 }, uCordons: { value: new THREE.Vector3(...c) } });
const SELLES = { 'brun-0': harnais(HARNAIS.hishi), 'pommele-0': harnais(HARNAIS.hishi), 'brun-1': harnais(HARNAIS.mitsuboshi), 'pommele-1': harnais(HARNAIS.mitsuboshi) };
SELLES['brun-0'].uPart.value = 0;
auChangement(a => { const c = BLASONS[a].armure; (['brun-1', 'pommele-1'] as const).forEach(k => SELLES[k].uCordons.value.set(...(c?.cordons || HARNAIS.mitsuboshi))); SELLES['pommele-1'].uPart.value = c ? 1 : 0; });
interface Sh { uniforms: Record<string, unknown>; fragmentShader: string }
const EMISSIF = `#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= mix(texture2D(emissiveMap, vEmissiveMapUv).rgb, diffuseColor.rgb, uPart);
#endif`;
function reteindre(sh: Sh, adverse: NonNullable<Adverse>) {
  if (adverse !== 'homme') { // cheval : le harnais seul
    Object.assign(sh.uniforms, SELLES[adverse]);
    sh.fragmentShader = 'uniform float uPart; uniform vec3 uCordons;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  if (uPart > 0.) { vec3 a = pow(diffuseColor.rgb, vec3(1. / 2.2)); float mx = max(max(a.r, max(a.g, a.b)), .01), l = dot(a, vec3(.3, .59, .11));
  float cuir = ${adverse.startsWith('brun') ? 'smoothstep(.4, .55, (a.r - a.b) / mx) * (1. - smoothstep(.17, .25, (a.g - a.b) / max(a.r - a.b, .01)))' : 'smoothstep(.06, .16, (a.b - a.r) / mx)'};
  diffuseColor.rgb = pow(clamp(mix(a, uCordons * (.42 + .95 * l), cuir), 0., 1.), vec3(2.2)); }`).replace('#include <emissivemap_fragment>', EMISSIF);
    return;
  }
  Object.assign(sh.uniforms, ARMURE);
  sh.fragmentShader = 'uniform float uPart, uSombre; uniform vec3 uCordons, uToile;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  if (uPart > 0.) { vec3 a = pow(diffuseColor.rgb, vec3(1. / 2.2)); float mx = max(a.r, max(a.g, a.b)), mn = min(a.r, min(a.g, a.b)), l = dot(a, vec3(.3, .59, .11));
  float bleu = smoothstep(.03, .13, (a.b - a.r) / max(mx, .01));
  float ocre = step(a.b, a.r) * smoothstep(.2, .32, (mx - mn) / max(mx, .01)) * smoothstep(.55, .68, (a.g - a.b) / max(a.r - a.b, .01));
  a = mix(a, uCordons * (.42 + .95 * l), bleu); a = mix(a, uToile * (.3 + .95 * l), ocre);
  diffuseColor.rgb = pow(clamp(a, 0., 1.), vec3(2.2)); }`).replace('#include <emissivemap_fragment>', EMISSIF);
}
/** Figurines du plateau, deux fois plus petites (Hervé, 23/12/2026) : peinture plus claire, et parties sombres de l'armure tirées vers la
 *  couleur du clan, sinon les daimyō faisaient une tache noire. L'arène garde la peinture d'origine. */
export function plateauMaterial(map: THREE.Texture | null, relief: THREE.Texture | null, clan: Player | null, adverse: Adverse = null) {
  const m = figMaterial(map, relief, adverse, clan ?? undefined); if (!map) return m;
  const avant = m.onBeforeCompile;
  const c = clan === null ? null : clan ? '.33, .43, .60' : '.66, .29, .22';
  m.onBeforeCompile = (sh, r) => { sh.uniforms.uPlateau = REGLAGES[m.userData.camp].uPlateau; sh.fragmentShader = 'uniform vec2 uPlateau;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 a = pow(diffuseColor.rgb, vec3(uPlateau.x / 2.2)); float l = dot(a, vec3(.3, .59, .11));
  a = mix(vec3(l), a, 1.18);
  ${c ? `a = mix(a, vec3(${c}) * (.35 + 1.5 * l), ${adverse ? '(1. - uPart) * ' : ''}uPlateau.y * .28 * (1. - smoothstep(.25, .55, l)));` : ''}
  ${adverse === 'homme' ? 'a *= uSombre;' : ''}
  diffuseColor.rgb = pow(clamp(a, 0., 1.), vec3(2.2)); }`); if (adverse) avant.call(m, sh, r); };
  m.customProgramCacheKey = () => 'plateau-' + clan + adverse; return m;
}
let cache: Promise<FigLib> | null = null;

/** Coque gonflée le long des normales (contour à l'encre, comme les objets du décor). */
function hull(g: THREE.BufferGeometry, w: number) {
  const base = new THREE.BufferGeometry(); base.setAttribute('position', (g.index ? g.toNonIndexed() : g).attributes.position.clone()); // figurine texturée : indexée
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

export function prepareFig(d: BakedFig, map: THREE.Texture | null = null, cle = ''): Fig {
  const geo = d.uv ? fromBakedTex(d) : fromBaked(d), h = d.hands;
  return {
    geo, ...(d.uv ? { mat: figMaterial(map, null, adverseDe(cle)) } : {}), outline: hull(geo, 0.006), size: new THREE.Vector3(...d.size),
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
  const g = w === 'yumi' ? sansCorde(fromBaked(d)) : fromBaked(d), L = WEAPON_3D_LEN[w]; // la corde de l'arc est refaite à part (arc3d.ts)
  g.scale(L * WEAPON_THIN, L, L * WEAPON_THIN); g.translate(0, -WEAPON_GRIP[w] * L, 0); return g;
}
export function armesChargees() { return Object.keys(armesMeshy) as WeaponKey[]; }

/** Charge les figurines disponibles, et les armes modélisées, une seule fois. */
export function loadFigurines(): Promise<FigLib> {
  if (!cache) Object.keys(URLS).forEach(f => attendu(nomFichier(f))); // leurs images, petites, ne sont pas comptées
  if (!cache) cache = Promise.all([
    ...Object.entries(ARME_URLS).map(async ([f, url]) => {
      const w = f.split('/').pop()!.replace('.json', '') as WeaponKey;
      armesMeshy[w] = prepareArme(w, await jsonDe<Baked>(url)); geoCache.delete('w' + w); geoCache.delete('wo' + w);
      return null;
    }),
    ...Object.entries(URLS).map(async ([f, url]) => {
      const k = f.split('/').pop()!.replace('.json', ''), d = await jsonDe<BakedFig>(url, nomFichier(f));
      const tu = d.tex ? TEX_URLS[f.replace('.json', '.webp')] : null;
      const map = tu ? await insister(() => new THREE.TextureLoader().loadAsync(tu)) : null;
      if (map) { map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }
      return [k, prepareFig(d, map, k)] as const;
    }),
  ]).then(e => Object.fromEntries(e.filter(x => x) as [string, Fig][]));
  return cache;
}

/** Figurine à montrer pour ce rang et ce clan : la sienne, sinon celle de l'autre clan (le socle dit à qui elle est), sinon un corps prêté, sinon aucune. */
export function pickFig(lib: FigLib | null, type: UnitType, owner: Player): Fig | null {
  if (!lib) return null;
  const de = (t: UnitType) => lib[figKey(t, owner)] || lib[figKey(t, (1 - owner) as Player)], pret = CORPS_PRETE[type];
  return de(type) || (pret && de(pret)) || null;
}

// ---------- armes (fabriquées par le code) ----------
/** Longueur de chaque arme pour une figurine de 1 de haut (proportions des vraies armes pour un homme de 1,60 m). */
// réduites le 18/12/2026 (Hervé : trop grosses, surtout nodachi, kanabō et arc), puis sabres et kanabō rallongés d'un tiers (Hervé, 19 h)
export const WEAPON_3D_LEN: Record<WeaponKey, number> = { wakizashi: 0.4, katana: 0.56, nodachi: 0.77, kanabo: 0.56, yumi: 0.9 };
/** Épaisseur des armes Meshy par rapport à leurs proportions d'origine (Meshy épaissit les objets longs). */
export const WEAPON_THIN = 0.75;
const M = (c: number) => new THREE.Color(c);
const STEEL = M(0xd8d6cc), STEEL_D = M(0x9c9a92), HANDLE = M(0x2b2724), TSUBA = M(0x5a4a3c), WOOD = M(0x6b5240), WOOD_L = M(0x8c6c4f), IRON = M(0x3a3632);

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
/** Yumi : grand arc asymétrique (prise au tiers bas) ; la main tient la prise à y = 0. La corde est posée à part (arc3d.ts). */
function yumi(len: number) {
  const N = 16, pts: THREE.Vector3[] = [], lo = -len / 3, hi = len * 2 / 3;
  for (let i = 0; i <= N; i++) { const t = i / N, y = lo + t * len, u = (y - (lo + hi) / 2) / (len / 2); pts.push(new THREE.Vector3(0, y, 0.11 * (1 - u * u) + 0.02 * Math.sin(u * 3))); }
  const limb = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.011, 5);
  return joinParts([part(limb, WOOD_L), part(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 8).translate(0, 0, 0.11 * (1 - (((lo + hi) / 2 - 0) / (len / 2)) ** 2)), HANDLE)]);
}
export function weaponGeo(w: WeaponKey) {
  const L = WEAPON_3D_LEN[w];
  return w === 'kanabo' ? kanabo(L) : w === 'yumi' ? yumi(L) : sword(L);
}

const geoCache = new Map<string, THREE.BufferGeometry>();
let toonMat: THREE.MeshToonMaterial | null = null;
const mats = (camp: Player) => {
  if (!toonMat) toonMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  return { toon: toonMat, line: lignes[camp] };
};
const cached = (k: string, make: () => THREE.BufferGeometry) => { if (!geoCache.has(k)) geoCache.set(k, make()); return geoCache.get(k)!; };

/** Le cavalier n'occupe que le haut de sa figurine (le cheval compte dans la hauteur) : ses armes sont réduites d'autant. */
export const RIDER_SCALE = 0.75;
/** Bouts de l'arc, là où s'attache la corde : le haut et le bas du bois. */
function boutsDe(g: THREE.BufferGeometry): Bouts {
  if (g.userData.bouts) return g.userData.bouts as Bouts;
  const p = g.attributes.position; let hi = -Infinity, lo = Infinity; for (let i = 0; i < p.count; i++) { hi = Math.max(hi, p.getY(i)); lo = Math.min(lo, p.getY(i)); }
  const at = (y0: number, y1: number) => { const v = new THREE.Vector3(); let n = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) >= y0 && p.getY(i) <= y1) { v.x += p.getX(i); v.y += p.getY(i); v.z += p.getZ(i); n++; } return v.divideScalar(n || 1); };
  const L = hi - lo; return (g.userData.bouts = { haut: at(hi - L * 0.045, hi), bas: at(lo, lo + L * 0.045) });
}
/** Arme en main, prête à poser dans le repère de la figurine (1 de haut, face à +z).
 *  Sabres et kanabō : tenus à droite, pointés droit devant, perpendiculaires au corps (demande d'Hervé le 18/12/2026).
 *  Yumi : tenu à gauche, debout devant lui. */
/** Arme seule (contour à l'encre compris), à sa longueur de jeu pour une figurine de 1 de haut, la main (point de prise) à l'origine, le long de +y. */
export function weaponMesh(w: WeaponKey, camp: Player = 0) {
  const { toon, line } = mats(camp);
  const g = new THREE.Group(); g.name = 'arme'; g.userData.weapon = w;
  const geo = cached('w' + w, () => armesMeshy[w] || weaponGeo(w)), ol = cached('wo' + w, () => hull(geo, 0.004));
  if (w === 'yumi') { const b = boutsDe(geo); [geo, ol].forEach(x => { if (!x.morphAttributes.position) souple(x, b); }); }
  const bois = [new THREE.Mesh(ol, line), new THREE.Mesh(geo, toon)]; g.add(...bois);
  if (w === 'yumi') g.userData.corde = corder(g, bois, boutsDe(geo));
  return g;
}
export function weaponInHand(fig: Fig, w: WeaponKey) {
  const g = weaponMesh(w);
  if (w === 'yumi') { g.position.copy(fig.hands.l); g.rotation.set(0, Math.PI / 2, 0); }
  const rider = fig.size.z > 0.5; // cavalier (figurine longue : le cheval)
  if (w !== 'yumi') { g.position.copy(fig.hands.r); g.rotation.set(Math.PI / 2 - (rider ? 0.5 : 0.12), 0, 0); } // pointe devant, perpendiculaire au corps ; le cavalier la relève au-dessus de l'encolure
  if (rider) g.scale.setScalar(RIDER_SCALE);
  return g;
}

/** Hauteur de la figurine (socle compris) en unités du jeu, et du socle. */
export const FIG_H = 1.7, SOCLE_H = 0.12;

/** Sans socle (choix d'Hervé le 18/12/2026, essai A) : la figurine pose les pieds dans l'herbe, sur un anneau peint au sol
 *  (couleur du clan, ombre douce). ?socle=oui : l'ancien socle laqué, pour comparer. */
export type SocleStyle = 'socle' | 'anneau';
export function socleStyle(): SocleStyle {
  if (typeof location === 'undefined') return 'anneau';
  return new URLSearchParams(location.search).get('socle') === 'oui' ? 'socle' : 'anneau';
}
function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null; // tests sans navigateur : pas de dessin
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
/** Anneau peint au sol : voile de la couleur du clan, bord franc. Plus de lignes de rang en dedans (Hervé, 21/12/2026 : peu lisibles, pas nécessaires). */
export function groundRing(r: number, top: number) {
  const k = String(top), bord = cerneDe(top), pale = bord === '#1c1613'; // anneau blanc cerné d'encre (neige), anneau noir cerné d'ocre (nuit)
  if (!ringMats.has(k)) ringMats.set(k, new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: tex(256, 256, c => {
      const C = 128, R = 128 / 1.15;
      const gr = c.createRadialGradient(C, C, R * 0.2, C, C, R);
      gr.addColorStop(0, 'rgba(20,16,12,.42)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); // ombre douce sous les pieds
      c.fillStyle = gr; c.beginPath(); c.arc(C, C, R, 0, 7); c.fill();
      c.globalAlpha = pale ? 0.5 : 0.32; c.fillStyle = pale ? '#1c1613' : hex(top); c.beginPath(); c.arc(C, C, R * 0.9, 0, 7); c.fill();
      if (bord) { c.globalAlpha = 1; c.strokeStyle = bord; c.lineWidth = R * 0.24; c.beginPath(); c.arc(C, C, R * 0.88, 0, 7); c.stroke(); }
      c.globalAlpha = 1; c.strokeStyle = hex(top); c.lineWidth = R * 0.14; c.beginPath(); c.arc(C, C, R * 0.88, 0, 7); c.stroke();
    }) }));
  return new THREE.Mesh(cached('ring' + r, () => new THREE.PlaneGeometry(r * 2.3, r * 2.3).rotateX(-Math.PI / 2)), ringMats.get(k)!);
}
const ringMats = new Map<string, THREE.Material>();
/** Arène (Hervé, 24/12/2026 : le rond de clan ne servait à rien) : plus de couleur au sol, seulement une ombre d'encre douce qui pose les pieds. */
export function ombrePieds(r: number) {
  if (!ringMats.has('ombre')) ringMats.set('ombre', new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: tex(256, 256, c => {
      const C = 128, R = 128 / 1.15, gr = c.createRadialGradient(C, C, R * 0.1, C, C, R * 0.95);
      gr.addColorStop(0, 'rgba(20,16,12,.5)'); gr.addColorStop(0.55, 'rgba(20,16,12,.3)'); gr.addColorStop(1, 'rgba(20,16,12,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
    }) }));
  const m = new THREE.Mesh(cached('ring' + r, () => new THREE.PlaneGeometry(r * 2.3, r * 2.3).rotateX(-Math.PI / 2)), ringMats.get('ombre')!); m.userData.ombre = true; return m;
}
/** Pion dont la figurine n'est pas encore arrivée : seulement son anneau (ou son ombre) au sol, jamais l'ancien pion en bois (Hervé, 24/12/2026).
 *  Le « corps » vide reçoit les mouvements du pion sans rien montrer. */
export function pionEnAttente(r: number, top: number, sansRond = false) {
  const g = new THREE.Group(); g.name = 'attente';
  const sol = sansRond ? ombrePieds(r) : groundRing(r, top); sol.name = 'anneau'; sol.position.y = 0.006;
  const corps = new THREE.Group(); corps.name = 'corps'; g.add(sol, corps); return g;
}
/** Figurine complète : anneau au sol (ou, avec ?socle=oui, socle laqué avec les lignes de rang), figurine, arme en main si elle est connue. Face à +z : la tourner vers l'ennemi. */
export function buildFigure(fig: Fig, opts: { type: UnitType; owner: Player; weapon?: WeaponKey; radius: number; lines: number; lacquer: number; top: number; wood: THREE.Material; style?: SocleStyle; /** arène : ombre douce au lieu de l'anneau du clan */ sansRond?: boolean }) {
  const { toon, line } = mats(0);
  const g = new THREE.Group(); g.name = 'figurine';
  const r = opts.radius, style = opts.style || 'anneau';
  if (style === 'anneau') { // sans socle : la figurine pose les pieds dans l'herbe, sur l'anneau de son clan
    const ring = opts.sansRond ? ombrePieds(r) : groundRing(r, opts.top); ring.name = 'anneau'; ring.position.y = 0.006; // sous la barre de PV de l'arène (posée à 0,016)
    ring.scale.z = Math.max(1, fig.size.z * FIG_H / 2 / r * 0.85); g.add(ring);
    const body = new THREE.Group(); body.name = 'corps';
    const m = new THREE.Mesh(fig.geo, fig.mat || toon), o = new THREE.Mesh(fig.outline, line); m.castShadow = true; o.raycast = () => {};
    body.add(o, m);
    if (opts.weapon) body.add(weaponInHand(fig, opts.weapon));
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
  const m = new THREE.Mesh(fig.geo, fig.mat || toon), o = new THREE.Mesh(fig.outline, line);
  m.castShadow = true; o.raycast = () => {};
  body.add(o, m);
  if (opts.weapon) body.add(weaponInHand(fig, opts.weapon));
  const s = FIG_H - SOCLE_H; body.scale.setScalar(s); body.position.y = SOCLE_H;
  g.add(body);
  return g;
}
