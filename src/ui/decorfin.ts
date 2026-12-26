/** Décors détaillés (Hervé, 22/12/2026 : les précédents étaient trop simplifiés, on voyait les facettes). Modèles du catalogue Meshy (licence CC0,
 *  auteurs dans src/assets/decor/LISEZMOI.md) et originaux de nos rochers : la vraie peinture est gardée, ramenée aux teintes de l'estampe.
 *  Préparation : tools/objets/catalogue/. */
import * as THREE from 'three';
import { toonRamp } from './estampe3d';
import { enneiger, PLANTES, saisonOn, type Saison } from './saisons';
import { rendu } from './leger';
import type { Objet } from './objets3d';

const URLS = import.meta.glob('../assets/decor/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (f: string) => Object.entries(URLS).find(([k]) => k.endsWith('/' + f))?.[1];

/** Clarté médiane de la peinture de chaque pierre : toutes ramenées au même gris. */
const PIERRE: Record<string, number> = { pierres: 0.425, dalle: 0.74, dresse: 0.502, falaise: 0.498, rochers: 0.489 };
/** Peintures trop sombres (écorces) éclaircies. */
const CLAIR: Record<string, number> = { arbre: 0.62, souche: 0.8 };
/** Épaisseur de la neige : moins sur les herbes, et la dalle plate devenait toute blanche. */
const NEIGE_PART: Record<string, number> = { herbes: 0.55, buisson: 0.6, roseaux: 0.4, dalle: 0.22 };

/** Objet du jeu -> modèle détaillé. Les autres gardent leur modèle actuel. */
export function modele(k: string): string | null {
  const hiver = saisonOn() === 'hiver';
  return ({ pin: 'pin', pin2: 'cedre', 'cedre-jeune': 'cedre-jeune', 'cedre-loin': 'cedre-loin', pin3: 'pinhaut', matsu: 'matsu', pinroche: 'pinroche', souche: 'souche', souche2: 'souche2', tronc: 'tronc', troncmousse: 'troncmousse', rochers: 'rochers', dalle: 'dalle', dresse: 'dresse', falaise: 'falaise', pierres: 'pierres',
    'dresse-petit': 'dresse-petit', 'falaise-petit': 'falaise-petit', 'pierres-petit': 'pierres-petit', 'rochers-petit': 'rochers-petit', arbre: 'arbre', saule: 'saule', cerisier: 'cerisier', roseaux: 'roseaux', buisson: 'buisson', herbes: 'herbes', temple: 'temple', ferme: 'ferme', pont: 'pont', 'fort-porte': 'fort-porte', 'fort-tour': 'fort-tour', 'fort-logis': 'fort-logis', susuki: hiver ? 'herbes' : null } as Record<string, string | null>)[k] ?? null;
}

interface Fichier { v: 2 | 3; /** couleur par sommet, puis sorte (0 bois, 128 cœur du feuillage, 255 bouquet) : pins refaits */ col?: string; size: [number, number, number]; big: boolean; pos: string; uv: string; nor: string; idx: string }
const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
/** Reconstitue la forme : base à y = 0, centrée en x et z, 1 de haut. */
export function forme(d: Fichier) {
  const q = new Int16Array(b64(d.pos)), p = new Float32Array(q.length), [sx, sy, sz] = d.size;
  for (let i = 0; i < q.length; i += 3) { p[i] = q[i] / 32767 * sx / 2; p[i + 1] = (q[i + 1] / 32767 + 1) * sy / 2; p[i + 2] = q[i + 2] / 32767 * sz / 2; }
  const n8 = new Int8Array(b64(d.nor)), n = new Float32Array(n8.length); for (let i = 0; i < n.length; i++) n[i] = n8[i] / 127;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b64(d.uv)), 2, true));
  if (d.col) g.setAttribute('teinte', new THREE.BufferAttribute(new Uint8Array(b64(d.col)), 4, true));
  g.setIndex(new THREE.BufferAttribute(d.big ? new Uint32Array(b64(d.idx)) : new Uint16Array(b64(d.idx)), 1));
  return g;
}

const images = new Map<string, Promise<THREE.Texture | null>>();
function image(f: string, couleur: boolean, retourne = false) {
  if (!images.has(f)) images.set(f, new Promise(ok => { const u = url(f); if (!u) return ok(null);
    new THREE.TextureLoader().load(u, t => { t.flipY = retourne; t.anisotropy = 4; if (couleur) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, () => ok(null)); }));
  return images.get(f)!;
}

/** Pierres du plateau (montagnes) : même gris que le sol peint, et bas de chaque rocher fondu dans ce sol (hauteur du sol lue dans une image). */
export const MONT = { on: { value: 0 }, sol: { value: null as THREE.Texture | null }, cadre: { value: new THREE.Vector4(0, 0, 1, 1) }, roche: { value: null as THREE.Texture | null }, ech: { value: new THREE.Vector2(1, 0) }, ton: { value: new THREE.Vector3(1, 1, 1) } };
/** Rocher d'une montagne du plateau (Hervé, 23/12/2026 : trois pierres trop différentes, posées les unes sur les autres) : gris du sol,
 *  un peu de mousse sur le dessus, et pied fondu dans la roche peinte du sol, avec une ombre de contact. */
function pierreDuSol(n: string) {
  const med = PIERRE[n]; if (!med) return '';
  return `if (uMont > 0.) { vec3 b = pow(peint, vec3(1. / 2.2)); float lb = dot(b, vec3(.3, .59, .11));
    float hs = texture2D(uSolH, (vOu.xz - uCadre.xy) / uCadre.zw).r, d = vOu.y - hs, gr = sin(vOu.x * 23. + vOu.z * 9.) * sin(vOu.z * 19. - vOu.x * 7.);
    vec3 p = vec3(1., .982, .925) * clamp(.46 * pow(lb / ${med.toFixed(3)}, .85), 0., .72);
    float ms = smoothstep(.72, .94, normalize(vHaut).y + gr * .16 + (lb - ${med.toFixed(3)}) * .3) * smoothstep(${n === 'dalle' ? '-.1, .9' : '-.7, .1'}, sin(vOu.x * 5.1 + vOu.z * 3.3) * sin(vOu.z * 6.3 - vOu.x * 2.7) + gr * .3); p = mix(p, vec3(.37, .385, .25) * (.6 + lb * .8), ms * .8);
    p = mix(pow(texture2D(uRoche, vec2(vOu.x, vOu.z - hs * uEch.y) / uEch.x).rgb * uTon, vec3(1. / 2.2)), p, smoothstep(0., .11, d + gr * .025));
    a = p * mix(.74, 1., smoothstep(-.01, .16, d)); }`;
}

/** Fenêtres éclairées de l'intérieur au crépuscule et la nuit (0 à 1, réglé par `ambiance3d.ts`). */
export const FENETRES = { value: 0 };
/** Temple et ferme de Meshy (Hervé, 23 et 24/12/2026) : lumière entre les barreaux des fenêtres et dans les claires-voies des portes (places lues sur le modèle, 1 de haut). */
const LUMIERE = (f: string) => `{ vec3 v = vLieu; float ax = abs(v.x); ${f}
  totalEmissiveRadiance += vec3(1., .46, .13) * uFenetres * min(f, 1.) * smoothstep(.12, .015, dot(texture2D(map, vMapUv).rgb, vec3(.3, .59, .11))); }`;
const LUEUR: Record<string, string> = {
  temple: LUMIERE(`float devant = step(.2, v.z) * step(v.z, .3), cote = step(.3, v.x) * step(v.x, .37),
  f = devant * (step(.188, ax) * step(ax, .312) * step(.265, v.y) * step(v.y, .36) + step(ax, .13) * step(.275, v.y) * step(v.y, .337)) + cote * step(.113, v.z) * step(v.z, .232) * step(.265, v.y) * step(v.y, .36);`),
  ferme: LUMIERE(`float mur = step(.28, abs(v.z)) * step(abs(v.z), .43), cote = step(.54, ax) * step(ax, .65),
  f = mur * (step(.272, v.x) * step(v.x, .4) * step(.18, v.y) * step(v.y, .29) + step(-.356, v.x) * step(v.x, -.25) * step(.22, v.y) * step(v.y, .285)) + cote * step(-.025, v.z) * step(v.z, .14) * step(.18, v.y) * step(v.y, .285);`),
  // logis du fort d'Ōmi : fenêtres tendues de papier clair, éclairées du dedans
  'fort-logis': `totalEmissiveRadiance += vec3(1., .5, .17) * uFenetres * .8 * step(.185, vLieu.y) * step(vLieu.y, .305) * smoothstep(.45, .65, dot(texture2D(map, vMapUv).rgb, vec3(.3, .59, .11)));`,
};

/** Peinture ramenée aux teintes de l'estampe : tons assourdis, pierres au même gris. */
function teintes(n: string) {
  return `vec3 peint = diffuseColor.rgb; vec3 a = pow(diffuseColor.rgb, vec3(1. / 2.2)); float l0 = dot(a, vec3(.3, .59, .11)), vert = smoothstep(0., .08, a.g - max(a.r, a.b) * .97);
  a = mix(mix(vec3(l0), a, .6) * vec3(1.02, .99, .94), mix(vec3(l0), a, .7) * vec3(1.05, 1., .86), vert); a = pow(max(a, 0.), vec3(.8)) * mix(1.02, 1.12, vert);
  ${CLAIR[n] ? `a = pow(a, vec3(${CLAIR[n].toFixed(2)})) * vec3(.98, .93, .88);` : ''}
  ${PIERRE[n] ? `a = mix(vec3(dot(a, vec3(.33))), a, .4) * vec3(1., .985, .94); a = pow(max(a / ${(PIERRE[n] ** 0.8).toFixed(3)}, 0.), vec3(1.35)) * .40;` : ''}
  ${n === 'tronc' || n === 'troncmousse' ? 'a *= vec3(.98, .94, .82);' : ''}
  ${n === 'herbes' ? 'a = uPlante * (.4 + 1.05 * l0);' : ''}
  ${n === 'buisson' ? 'a = mix(uPlante * (.35 + 1.25 * l0), vec3(.86, .83, .74), step(1. - .16 * uFleurs, fract(sin(dot(floor(vOu * 17.), vec3(12.99, 78.23, 37.72))) * 43758.5)));' : ''}
  ${n === 'pont' ? 'a = pow(mix(vec3(dot(a, vec3(.3, .59, .11))), a, .85), vec3(.8)) * 1.02;' : ''}
  ${n === 'temple' || n === 'ferme' || n.startsWith('fort-') ? 'a = mix(vec3(dot(a, vec3(.3, .59, .11))), a, 1.3) * .86;' : ''}
  ${pierreDuSol(n)}
  diffuseColor.rgb = pow(clamp(a, 0., 1.), vec3(2.2));`;
}

/** Pins refaits (Hervé, 23/12/2026 : de près, peinture floue, feuillage en paquets, tronc violet) : bois à la plume et bouquets d'aiguilles peints,
 *  les mêmes images pour tous ; la couleur vient de chaque sommet. Une seule matière par arbre. Préparation : tools/objets/catalogue/pins.py. */
export const PINS_REFAITS = ['cedre', 'cedre-jeune', 'cedre-loin', 'pinhaut', 'pin', 'matsu', 'pinroche'];
async function chargerPin(n: string): Promise<Objet> {
  const [d, map, ecorce] = await Promise.all([fetch(url(n + '.json')!).then(r => r.json()) as Promise<Fichier>, image('aiguilles.webp', true), image('ecorce.webp', false)]);
  if (ecorce) ecorce.wrapS = ecorce.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshToonMaterial({ map, gradientMap: toonRamp(), side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => { enneiger(sh as never, 0.8, undefined, 0.58); // neige sur le dessus des branches seulement : la forêt reste verte en hiver (Hervé, 23/12/2026 : on ne la reconnaissait plus)
    sh.uniforms.uEcorce = { value: ecorce };
    sh.vertexShader = 'attribute vec4 teinte; varying vec4 vTeinte; varying vec3 vBois, vCote;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTeinte = teinte; vBois = position; vCote = abs(normal);');
    sh.fragmentShader = 'uniform sampler2D uEcorce; varying vec4 vTeinte; varying vec3 vBois, vCote;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
    { vec3 b = vBois * 4.5; float e = mix(texture2D(uEcorce, b.xy).g, texture2D(uEcorce, b.zy).g, smoothstep(.35, .65, vCote.x / max(vCote.x + vCote.z, .001)));
      vec4 f = texture2D(map, vMapUv); float fg = pow(f.g, .4545), k = vTeinte.a > .75 ? .28 + .95 * fg : vTeinte.a > .25 ? 1. : .25 + 1.15 * e;
      if (vTeinte.a > .75 && f.a < .4) discard;
      diffuseColor.rgb = pow(clamp(vTeinte.rgb * k, 0., 1.), vec3(2.2)); }`); };
  mat.customProgramCacheKey = () => 'pin-refait';
  return { geo: forme(d), mat, outline: new THREE.BufferGeometry(), size: new THREE.Vector3(...d.size) };
}

const faits = new Map<string, Promise<Objet>>();
export function chargerFin(n: string): Promise<Objet> {
  if (!faits.has(n)) faits.set(n, PINS_REFAITS.includes(n) ? chargerPin(n) : (async () => {
    const m = n.replace('-petit', ''), [d, map, relief] = await Promise.all([fetch(url(n + '.json')!).then(r => r.json()) as Promise<Fichier>, image(m + '.webp', true), image(m + '-relief.webp', false)]);
    const geo = forme(d), mat = new THREE.MeshToonMaterial({ map, normalMap: relief, gradientMap: toonRamp(), side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => { enneiger(sh as never, NEIGE_PART[m] ?? 1);
      if (m === 'herbes' || m === 'buisson') { sh.uniforms.uPlante = PLANTES[m]; sh.uniforms.uFleurs = PLANTES.fleurs; sh.fragmentShader = 'uniform vec3 uPlante; uniform float uFleurs;\n' + sh.fragmentShader; }
      if (LUEUR[m]) { sh.uniforms.uFenetres = FENETRES; sh.vertexShader = 'varying vec3 vLieu;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLieu = position;');
        sh.fragmentShader = 'uniform float uFenetres; varying vec3 vLieu;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + LUEUR[m]); }
      if (PIERRE[m]) { Object.assign(sh.uniforms, { uMont: MONT.on, uSolH: MONT.sol, uCadre: MONT.cadre, uRoche: MONT.roche, uEch: MONT.ech, uTon: MONT.ton });
        sh.fragmentShader = 'uniform float uMont; uniform vec2 uEch; uniform sampler2D uSolH, uRoche; uniform vec4 uCadre; uniform vec3 uTon;\n' + sh.fragmentShader; }
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{' + teintes(m) + '}'); };
    mat.customProgramCacheKey = () => 'fin-' + m;
    const outline = new THREE.BufferGeometry();
    if (PIERRE[m] && rendu().contourObjets) { // trait d'encre fin sur les pierres seulement : sur le feuillage, il noircissait tout
      const p = (geo.attributes.position.array as Float32Array).slice(), v = geo.attributes.normal.array; for (let i = 0; i < p.length; i++) p[i] += v[i] * 0.011;
      outline.setAttribute('position', new THREE.BufferAttribute(p, 3)); outline.setIndex(geo.index);
    }
    return { geo, mat, outline, size: new THREE.Vector3(...d.size) };
  })());
  return faits.get(n)!;
}
/** Objets sans contour à l'encre (végétation, bois). */
export const sansContour = (n: string) => !PIERRE[n.replace('-petit', '')];

/** Feuillage de l'arbre nu : bouquets de feuilles ou de fleurs peintes, étagés au bout des rameaux. Rien en hiver. */
let bouquets: THREE.BufferGeometry | null = null;
export function feuillage(tronc: THREE.BufferGeometry) {
  if (bouquets) return bouquets;
  let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), H = 2.75;
  const P = tronc.attributes.position, tips: THREE.Vector3[] = [], cen: THREE.Vector3[] = [];
  for (let i = 0; i < P.count; i++) { const p = V(P.getX(i) * H, P.getY(i) * H, P.getZ(i) * H); if (p.y > 1.15 && Math.hypot(p.x, p.z, (p.y - 1.75) * 1.1) > 0.72) tips.push(p); }
  for (let i = tips.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [tips[i], tips[j]] = [tips[j], tips[i]]; }
  for (const t of tips) if (!cen.some(c => c.distanceTo(t) < 0.35)) cen.push(t);
  const po: number[] = [], no: number[] = [], uv: number[] = [], co: number[] = [], ix: number[] = [];
  const carte = (c: THREE.Vector3, d: THREE.Vector3, sz: number, ao: number) => {
    const q = Math.floor(R() * 4), u0 = q % 2 * 0.5, v0 = (q >> 1) * 0.5, a = R() * 6.28; let u = V(1, 0, 0).cross(d); if (u.lengthSq() < 0.01) u = V(0, 0, 1); u.normalize();
    const v = d.clone().cross(u), U = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), W = d.clone().cross(U), b = po.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const p = c.clone().addScaledVector(U, x * sz).addScaledVector(W, y * sz).addScaledVector(d, (x || y ? -0.22 : 0) * sz), n = d.clone().multiplyScalar(0.75).addScaledVector(U, x * 0.4).addScaledVector(W, y * 0.4).normalize(), k = 0.5 + 0.55 * ao;
      po.push(p.x / H, p.y / H, p.z / H); no.push(n.x, n.y, n.z); uv.push(u0 + (x + 1) * 0.25, v0 + (y + 1) * 0.25); co.push(k, k, k);
    }
    ix.push(b, b + 1, b + 4, b + 1, b + 2, b + 4, b + 2, b + 3, b + 4, b + 3, b, b + 4);
  };
  for (const c of cen) {
    const z = 0.25 * (0.75 + R() * 0.55), n = 20, cr = c.clone().sub(V(0, 1.7, 0)).normalize();
    for (let i = 0; i < n; i++) {
      const y = 1 - 1.55 * (i + 0.5) / n, a = i * 2.39996 + R(), q = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * q, y, Math.sin(a) * q), e = 0.55 + 0.5 * R();
      const p = V(c.x + d.x * z * 1.25 * e, c.y + d.y * z * 0.45 * e, c.z + d.z * z * 1.25 * e), dd = d.multiplyScalar(0.7).addScaledVector(cr, 0.35).add(V((R() - 0.5) * 0.5, 0.65, (R() - 0.5) * 0.5)).normalize();
      carte(p, dd, 0.17 * (0.75 + R() * 0.5), Math.max(0, Math.min(1, 0.45 + 0.55 * y + (c.y - 1.8) * 0.42)));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setIndex(ix);
  return bouquets = g;
}
const COULEUR: Record<Saison, string> = {
  printemps: 'a = mix(vec3(dot(a, vec3(.33))), a, 1.15) * vec3(1.02, .97, .96);', ete: 'a = vec3(.50, .53, .31) * (.35 + 1.5 * dot(a, vec3(.33)));', automne: 'a = mix(vec3(dot(a, vec3(.33))), a, .75) * vec3(1.05, 1.03, .96);', hiver: '',
};
const JEUNES = 'a = vec3(.53, .60, .30) * (.38 + 1.5 * dot(a, vec3(.33)));';
/** vert : jeunes feuilles au printemps au lieu des fleurs (forêt : ni cerisier ni arbre en fleurs, Hervé, 23/12/2026). */
export async function matiereFeuilles(s: Saison, vert = false) {
  if (s === 'hiver') return null;
  const map = await image(s === 'printemps' && !vert ? 'fleurs.webp' : 'feuilles.webp', true); if (!map) return null;
  const mat = new THREE.MeshToonMaterial({ map, alphaTest: 0.42, vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 a = pow(diffuseColor.rgb, vec3(1. / 2.2)); ' + (vert && s === 'printemps' ? JEUNES : COULEUR[s]) + ' diffuseColor.rgb = pow(clamp(a, 0., 1.), vec3(2.2)); }'); };
  mat.customProgramCacheKey = () => 'feuilles-' + s + (vert ? '-vert' : '');
  return mat;
}
