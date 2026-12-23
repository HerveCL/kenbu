/* Le versant (choix d'Hervé, 23/12/2026) : le champ de bataille est au bord d'un terrain plat ; au fond seulement, le sol descend vers une
   vallée habitée (rivière, rizières, hameau, temple) puis des montagnes au lavis. À gauche, à droite et devant, le terrain continue à niveau :
   tout est placé par rapport au bord de la grille, pour qu'une grille plus grande garde le même paysage.
   Affichage seulement, aucune ombre portée, cinq dessins au plus. ?vallee=non pour comparer. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as E from './estampe3d';
import { REGLAGES, type Heure } from './heures';
import { saisonOn } from './saisons';

type G = THREE.BufferGeometry;
type Bruit = (x: number, z: number, seed?: number) => number;
/** Couleur qui désigne une fenêtre : sombre le jour, éclairée au crépuscule et la nuit (voir `aerer`). */
const FENETRE = 0.99;
/** Décors de fond du plateau. Un nouveau décor (Fuji, mer, château…) s'ajoute ici : l'atelier des décors (F9) le propose alors tout seul. */
export type Fond = 'vallee' | 'aucun';
export const FONDS: { id: Fond; nom: string }[] = [{ id: 'vallee', nom: 'Vallée' }, { id: 'aucun', nom: 'Aucun' }];
let fond: Fond = typeof location !== 'undefined' && new URLSearchParams(location.search).get('vallee') === 'non' ? 'aucun' : 'vallee';
export const fondOn = () => fond;
export function setFond(f: Fond) { fond = f; }
export const valleeOn = () => fond !== 'aucun';

/** Profondeur de la vallée sous le champ de bataille. */
export const CREUX = 5;
const LARGE = 190, LONG = 150, RECUL = -34; // étendue du sol lointain, et son centre en profondeur
const adouci = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TEMPLE = { x: -17, z: -14.5, h: 4.6 }, HAMEAU = { x: 11.5, z: -23.5 }, PONT = 10.5;
const riviere = (x: number) => -19 + 3.6 * Math.sin(x * 0.13 + 0.5) + 1.6 * Math.sin(x * 0.31 + 2) - x * 0.1;

/** Repère de la vallée : x depuis le milieu du champ, z depuis une ligne fixe derrière sa dernière rangée. */
export interface Bord { /** milieu du champ */ cx: number; /** origine en profondeur */ cz: number; /** demi-largeur du champ */ demi: number }
export function bordDe(xs: number[], zs: number[]): Bord {
  return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: Math.min(...zs) + 4.5, demi: (Math.max(...xs) - Math.min(...xs)) / 2 };
}

/** Hauteur ajoutée au sol en (x, z) du plateau ; dmin = distance au centre de la case la plus proche. Nulle sur les cases. */
export function relief(b: Bord, bruit: Bruit, X: number, Z: number, dmin: number) {
  const x = X - b.cx, z = Z - b.cz, sol = adouci(2, 8, dmin) * (bruit(x * 0.2, z * 0.2, 96) - 0.4) * 1.1; // terrain à niveau, à peine ondulé
  // d : distance au rebord, qui longe le fond du champ ; jamais plus que la distance aux cases
  const d = Math.min(dmin - 1, -5.6 - z + (bruit(x * 0.16, 3, 95) - 0.5) * 2.4 - adouci(b.demi + 1, b.demi + 12, Math.abs(x)) * 1.5);
  if (d <= 0) return sol;
  const e = d + (bruit(x * 0.28, z * 0.28, 91) - 0.5) * 2.6 * adouci(0.2, 3, d);
  let h = -CREUX * (adouci(0.9, 6.8, e) * 0.84 + adouci(5.4, 13.8, e) * 0.16);
  h += adouci(3, 9, d) * (bruit(x * 0.17, z * 0.17, 92) - 0.5) * 2.6 + adouci(4, 8, d) * (bruit(x * 0.6, z * 0.6, 93) - 0.5) * 0.35;
  h += TEMPLE.h * (1 - adouci(0.9, 6.5, Math.hypot((x - TEMPLE.x) / 1.25, z - TEMPLE.z))) * adouci(2, 5, d); // éperon du temple
  if (d > 5) h += (-CREUX - 0.25 - h) * (1 - adouci(0.9, 4.2, Math.abs(z - riviere(x)))) * adouci(5, 8, d); // plaine de la rivière
  return sol + h + adouci(24, 56, d) * (1.5 + bruit(x * 0.09, z * 0.09, 94) * 8);
}

// ---------- air et heure ----------
/** Couleurs du lointain selon l'heure : l'air (ce vers quoi tout pâlit) et la teinte de l'horizon peint. */
const AIR = { uAir: { value: new THREE.Color(0xd3cdbb) }, uTeinte: { value: new THREE.Color(0xffffff) }, uNappe: { value: new THREE.Color(0xe6e0d0) }, uNappeForce: { value: 0.8 }, uNuit: { value: 0 } };
const TON: Record<Heure, { air: number; teinte: number; nappe: number; force: number }> = {
  jour: { air: 0xd3cdbb, teinte: 0xffffff, nappe: 0xe6e0d0, force: 0.8 },
  aube: { air: 0xdac8cb, teinte: 0xffe9e2, nappe: 0xf3dfdf, force: 1 },
  crepuscule: { air: 0xc39a86, teinte: 0xf0bd9c, nappe: 0xe2b096, force: 0.7 },
  nuit: { air: 0x2b364c, teinte: 0x444f66, nappe: 0x55658a, force: 0.45 },
};
/** Accorde le lointain à l'heure de la bataille (ambiance3d.ts) ; null : lumière habituelle. */
export function reglerAir(h: Heure | null) {
  const t = TON[h || 'jour'];
  AIR.uAir.value.set(t.air); AIR.uTeinte.value.set(t.teinte); AIR.uNappe.value.set(t.nappe); AIR.uNappeForce.value = t.force; AIR.uNuit.value = REGLAGES[h || 'jour'].lanternes ? (h === 'nuit' ? 1 : 0.6) : 0;
}
/** Voile d'air : tout pâlit avec la distance et au fond de la vallée. */
export function aerer<T extends THREE.Material>(m: T, fenetres = false): T {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey.bind(m)();
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r); sh.uniforms.uAir = AIR.uAir; sh.uniforms.uNuit = AIR.uNuit;
    sh.vertexShader = 'varying vec3 vAir;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vAir = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vAir; uniform vec3 uAir; uniform float uNuit;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', `
      { float r = length(vAir.xz * vec2(.8, 1.)), a = smoothstep(11., 75., r) * .66 + (1. - smoothstep(${(-CREUX - 1).toFixed(1)}, ${(-CREUX + 7.5).toFixed(1)}, vAir.y)) * smoothstep(10., 24., r) * .12;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))), smoothstep(12., 50., r) * .3);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, min(.72, a));${fenetres ? ' if (vColor.b < .001 && vColor.r > .98) gl_FragColor.rgb = mix(uAir * .22, vec3(1.05, .4, .07), uNuit);' : ''} }
      #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => cle + '|air' + fenetres; (m as unknown as THREE.MeshToonMaterial).fog = false; return m;
}

// ---------- petits volumes, une couleur par pièce ----------
const teint = (g: G, c: number, k = 1) => {
  const t = new THREE.Color(c).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) t.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const bloc = (l: number, h: number, p: number, x: number, y: number, z: number, c: number) => teint(new THREE.BoxGeometry(l, h, p).translate(x, y, z), c);
const poser = (gs: G[], x: number, y: number, z: number, rot: number, s: number) => gs.map(g => g.scale(s, s, s).rotateY(rot).translate(x, y, z));
/** Toits sous la neige en hiver. */
const enneige = (c: number) => (saisonOn() === 'hiver' ? new THREE.Color(c).lerp(new THREE.Color(0xe6e6e1), 0.78).getHex() : c);
/** Toit à quatre pans : débord, pente cassée, faîte. */
function toit(prof: number, long: number, h: number, faite: number, c: number) {
  const P: number[] = [], tour = (a: number, b: number, y: number) => [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]];
  const R = [tour(long / 2 + 0.12, prof / 2 + 0.12, 0), tour(long * 0.36, prof * 0.25, h * 0.55), tour(faite / 2, 0.012, h)];
  for (let s = 0; s < 2; s++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.push(...R[s][i], ...R[s + 1][j], ...R[s][j], ...R[s][i], ...R[s + 1][i], ...R[s + 1][j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return teint(g, enneige(c));
}
function ferme(r: () => number) {
  const l = 1 + r() * 0.35, chaume = [0x8d7a55, 0x7c6c4e, 0x978460][Math.floor(r() * 3)];
  return [bloc(l * 0.86, 0.34, 0.57, 0, 0.17, 0, 0xb5aa8f), bloc(l * 0.88, 0.13, 0.59, 0, 0.065, 0, 0x4f4234), ...[-0.25, 0.05, 0.3].map(x => bloc(0.1, 0.27, 0.6, x * l, 0.143, 0, 0x3f352b)),
    toit(0.7, l, 0.52, l * 0.5, chaume).translate(0, 0.34, 0), bloc(l * 0.54, 0.06, 0.09, 0, 0.87, 0, 0x54483a)];
}
function pagode() {
  const g = [bloc(1.5, 0.22, 1.5, 0, 0.11, 0, 0x8b8880)]; let y = 0.22;
  for (let i = 0; i < 3; i++) {
    const a = 1 - i * 0.2; g.push(bloc(a * 0.8, 0.46, a * 0.8, 0, y + 0.23, 0, 0xb9ac8f), bloc(a * 0.83, 0.07, a * 0.83, 0, y + 0.36, 0, 0x6d4336));
    for (const u of [-1, 1]) for (const v of [-1, 1]) g.push(bloc(0.07, 0.46, 0.07, u * a * 0.4, y + 0.23, v * a * 0.4, 0x6d4336));
    y += 0.44; g.push(toit(a * 1.25, a * 1.25, 0.3, 0.05, 0x474a4b).translate(0, y, 0)); y += 0.2;
  }
  g.push(teint(new THREE.CylinderGeometry(0.02, 0.035, 0.75, 6).translate(0, y + 0.4, 0), 0x3b3a36)); return g;
}
const salle = () => [bloc(2, 0.16, 1.3, 0, 0.08, 0, 0x8b8880), bloc(1.6, 0.5, 0.95, 0, 0.4, 0, 0xb9ac8f), ...[-0.75, -0.38, 0, 0.38, 0.75].map(x => bloc(0.08, 0.5, 1, x, 0.4, 0, 0x6d4336)), toit(1.3, 2, 0.72, 1.25, 0x474a4b).translate(0, 0.64, 0)];
const feuillu = (r: () => number, s: number, c: number) => [0, 1, 2].map(() => { const q = s * (0.34 + r() * 0.2);
  return teint(new THREE.IcosahedronGeometry(q, 1).scale(1, 0.72, 1).translate((r() - 0.5) * s * 0.7, s * (0.34 + r() * 0.42), (r() - 0.5) * s * 0.6), c, 0.82 + r() * 0.32); });
const cedre = (r: () => number, s: number, c: number) => [0, 1, 2].map(i => teint(new THREE.ConeGeometry(s * (0.3 - i * 0.075), s * 0.62, 6, 1, true).rotateY(r() * 6).translate(0, s * (0.36 + i * 0.3), 0), c, 0.85 + i * 0.1 + r() * 0.12));

/** Ruban posé au sol le long d'une ligne (rivière, chemins). */
function ruban(pts: { x: number; z: number }[], large: (i: number) => number, y: (x: number, z: number) => number, c: number) {
  const P: number[] = []; let a: number[] | null = null;
  pts.forEach((q, i) => {
    const n = pts[Math.min(pts.length - 1, i + 1)], b = pts[Math.max(0, i - 1)], dx = n.x - b.x, dz = n.z - b.z, l = Math.hypot(dx, dz) || 1, w = large(i) / 2;
    const ax = q.x - dz / l * w, az = q.z + dx / l * w, bx = q.x + dz / l * w, bz = q.z - dx / l * w, s = [ax, y(ax, az), az, bx, y(bx, bz), bz];
    if (a) P.push(...a, ...s.slice(0, 3), ...a.slice(3), ...s); // deux facettes par pas
    a = s;
  });
  return plat(P, c);
}
/** Facettes posées au sol, toutes tournées vers le haut et éclairées comme un sol plat. */
function plat(P: number[], c: number, k = 1) {
  for (let i = 0; i < P.length; i += 9) if ((P[i + 5] - P[i + 2]) * (P[i + 6] - P[i]) < (P[i + 3] - P[i]) * (P[i + 8] - P[i + 2])) for (let j = 0; j < 3; j++) [P[i + 3 + j], P[i + 6 + j]] = [P[i + 6 + j], P[i + 3 + j]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return teint(g, c, k);
}
const courbe = (pts: number[][], n: number) => new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(a[0], 0, a[1]))).getPoints(n);

export interface ValleeIn {
  bord: Bord; bruit: Bruit;
  /** Hauteur du sol et distance aux cases, en coordonnées du plateau. */
  sol: (x: number, z: number) => { h: number; dmin: number };
  /** Vrai là où le sol détaillé du plateau est déjà dessiné. */
  dessine: (x: number, z: number) => boolean;
  /** Couleur du sol, la même que celle du plateau. */
  couleur: (x: number, z: number, c: THREE.Color) => void;
}

export function vallee(v: ValleeIn) {
  const { bord: b, bruit } = v, out = new THREE.Group(); out.name = 'vallee'; out.position.set(b.cx, 0, b.cz);
  const r = E.rng(4711), s = saisonOn(), sol = (x: number, z: number) => v.sol(x + b.cx, z + b.cz), h = (x: number, z: number) => sol(x, z).h;

  // sol : mailles larges, percé sous le sol détaillé du plateau (un peu enfoncé sur le bord commun)
  const g = new THREE.PlaneGeometry(LARGE, LONG, 210, 166).rotateX(-Math.PI / 2).translate(0, 0, RECUL), p = g.attributes.position, C = new Float32Array(p.count * 3), c = new THREE.Color(), dedans = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); dedans[i] = v.dessine(x + b.cx, z + b.cz) ? 1 : 0;
    p.setY(i, h(x, z) - (dedans[i] ? 0.6 : 0)); v.couleur(x + b.cx, z + b.cz, c); c.toArray(C, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
  const ix = g.index!.array, garde: number[] = [];
  for (let i = 0; i < ix.length; i += 3) if (!(dedans[ix[i]] && dedans[ix[i + 1]] && dedans[ix[i + 2]])) garde.push(ix[i], ix[i + 1], ix[i + 2]);
  g.setIndex(garde); out.add(nommer(new THREE.Mesh(g, aerer(E.groundMat(LARGE / 2.2, LONG / 2.2))), 'valleeSol'));

  const flat: G[] = [], obj: G[] = [], hiver = s === 'hiver';
  // rivière, sa berge et son reflet
  const riv = Array.from({ length: 220 }, (_, i) => ({ x: -75 + i * 0.7, z: riviere(-75 + i * 0.7) })), lit = (i: number) => 1.5 + bruit(i * 0.08, 3, 7) * 1.1;
  flat.push(ruban(riv, i => lit(i) + 0.5, () => -CREUX - 0.05, hiver ? 0xb4b6b3 : 0xa39a78), ruban(riv, lit, () => -CREUX - 0.02, 0xa9b9b8), ruban(riv, i => lit(i) * 0.3, () => -CREUX, 0xc6cfca));
  // rizières en damier irrégulier le long de la rivière
  const riz = { printemps: [0xb3c0bb, 0x9db0a6, 0x8fa067], ete: [0x8c9f57, 0x7d9350, 0x9aa964], automne: [0xc2a34f, 0xb39248, 0xa98f55], hiver: [0xc6c9c8, 0xb7bbba, 0xd2d3cf] }[s];
  const pris = (x: number, z: number) => Math.hypot(x - HAMEAU.x, z - HAMEAU.z) < 4.6 || Math.abs(x - PONT) < 1.2 || Math.hypot((x - TEMPLE.x) / 1.25, z - TEMPLE.z) < 5.6;
  for (let i = -26; i < 30; i++) for (const cote of [-1, 1]) for (let j = 0; j < 4; j++) {
    const x = i * 1.75, z = riviere(x) + cote * (2.1 + j * 1.35);
    if (pris(x, z) || sol(x, z).dmin < 8.4 || bruit(i * 0.35, j * 0.5 + cote * 3, 61) < 0.36) continue;
    const coin = (u: number, w: number) => { const X = x + u * 0.82; return [X, riviere(X) + cote * (2.1 + (j + w * 0.46) * 1.35)]; }, A = [coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)];
    const y = Math.max(...A.map(a => h(a[0], a[1]))) + 0.05, mx = A.reduce((t, a) => t + a[0], 0) / 4, mz = A.reduce((t, a) => t + a[1], 0) / 4;
    const carre = (e: number, yy: number, cc: number, k = 1) => plat([0, 1, 2, 0, 2, 3].flatMap(q => [mx + (A[q][0] - mx) * e, yy, mz + (A[q][1] - mz) * e]), cc, k);
    flat.push(carre(1.06, y, hiver ? 0x8b8d89 : 0x5f6540), carre(0.88, y + 0.03, riz[Math.floor(r() * 3)], (hiver ? 0.74 : 0.56) + r() * 0.14));
  }
  // chemins : un de chaque côté du champ, à niveau ; un troisième descend au pont et au hameau
  const terre = hiver ? 0xa5a39b : 0xb5a37c, d = b.demi, zc = zMilieu(v, b), auSol = (x: number, z: number) => h(x, z) + 0.06;
  for (const k of [-1, 1]) flat.push(ruban(courbe([[0.9, 0.5], [4, 1.1], [8, -0.4], [13, 0.7], [20, 0.2], [30, 1.6], [48, -1]].map(a => [k * (d + a[0]), zc + k * -a[1]]), 150), () => 0.45, auSol, terre));
  flat.push(ruban(courbe([[3.5, -6], [6.5, -9], [9, -12.5], [PONT, -15.5], [PONT, -20], [11.5, -24], [15, -30], [16, -38], [24, -48]], 150), () => 0.42, auSol, terre));
  { const z = riviere(PONT); for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; obj.push(bloc(0.75, 0.07, 0.46, PONT, -CREUX + 0.1 + (1 - 4 * t * t) * 0.2, z - t * 3.4, 0x6a5038)); } }
  // hameau, fermes isolées, temple
  const fermes = [[-2.4, 1.2, 0.2], [-0.6, 2.1, -0.3], [2, 1.5, 0.5], [-3, -1.4, 1.4], [-0.9, -0.9, 0.1], [2.6, -0.9, -0.5], [1.3, -2.6, 1.2], [4.1, 0.6, 0.3], [-1.6, -3, 0.7]].map(([x, z, a]) => [HAMEAU.x + x, HAMEAU.z + z, a]).concat([[-6, -24.6, 0.3], [-3.8, -25.4, -0.4], [-13, -27.5, 0.2], [30, -27, 0.4], [32.5, -28, 1]]);
  const fenetre = (x: number, y: number) => { const g = new THREE.PlaneGeometry(0.17, 0.16).translate(x, y, 0.32), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [FENETRE, 0.5, 0]).flat(), 3)); g.deleteAttribute('uv'); return g.toNonIndexed(); };
  fermes.forEach(([x, z, a], i) => { const y = h(x, z) + 0.02, t = 0.95 + r() * 0.25; obj.push(...poser(ferme(r), x, y, z, a, t)); if (i % 4 !== 3) flat.push(...poser([fenetre(-0.1, 0.2), ...(i % 2 ? [] : [fenetre(0.18, 0.2)])], x, y, z, a, t)); });
  flat.push(...poser([fenetre(0, 0.45).translate(0, 0, 0.12)], TEMPLE.x + 1, h(TEMPLE.x + 1, TEMPLE.z), TEMPLE.z, 0.3, 1.15));
  obj.push(...poser(pagode(), TEMPLE.x + 1, h(TEMPLE.x + 1, TEMPLE.z) - 0.02, TEMPLE.z, 0.3, 1.15), ...poser(salle(), TEMPLE.x - 1.7, h(TEMPLE.x - 1.7, TEMPLE.z - 0.6), TEMPLE.z - 0.6, 0.12, 0.95));
  // arbres : lisières, bosquets, pentes
  const verts = { printemps: [0x5e7444, 0x6d8450, 0x4c6240], ete: [0x4b5f3a, 0x586c42, 0x3f5236], automne: [0x8c5f34, 0x6b6238, 0x9a4f30], hiver: [0x7d7d72, 0x8d8c82, 0x5c6458] }[s];
  for (let i = 0, n = 0; i < 7000 && n < 520; i++) {
    const x = (r() - 0.5) * 84, z = 8 - Math.pow(r(), 0.8) * 58, f = sol(x, z), dd = f.dmin - 1;
    if (dd < 8 || Math.abs(z - riviere(x)) < 1.9 || Math.abs(x - PONT) < 1 && z > -26 || Math.hypot(x - HAMEAU.x, z - HAMEAU.z) < 4 && r() < 0.85 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 2.9 || z > -5 && Math.abs(z - zc) < 2.2) continue;
    const den = bruit(x * 0.16, z * 0.16, 77); if (den < (Math.abs(z - riviere(x)) < 7.8 ? 0.6 : z > -6 ? 0.58 : 0.42)) continue; n++;
    const t = 0.65 + r() * 0.55, l = bruit(x * 0.1, z * 0.1, 78) > 0.47 ? cedre(r, t * 1.25, hiver ? 0x4e5a50 : 0x3d5140) : feuillu(r, t, verts[Math.floor(r() * 3)]);
    obj.push(...l.map(q => q.translate(x, f.h - 0.05, z)));
  }
  obj.forEach(q => q.hasAttribute('normal') || q.computeVertexNormals());
  const trait = E.inkOutline(mergeGeometries(obj, false)!, 0.024); aerer(trait.material as THREE.Material);
  out.add(nommer(new THREE.Mesh(mergeGeometries([...flat, ...obj], false)!, aerer(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: E.toonRamp(), side: THREE.DoubleSide }), true)), 'valleeVie'), nommer(trait, 'valleeTrait'));
  out.add(nommer(horizon(bruit, hiver), 'horizon'));
  const n = nappes(bruit); if (n) out.add(nommer(n, 'nappes'));
  out.traverse(o => { o.raycast = () => {}; o.frustumCulled = false; }); // jamais sous un clic
  return out;
}
const nommer = <T extends THREE.Object3D>(o: T, n: string) => { o.name = n; return o; };
/** Milieu du champ en profondeur, dans le repère de la vallée (les chemins de côté y arrivent). */
function zMilieu(v: ValleeIn, b: Bord) { let z = 0, n = 0; for (let q = -5; q < 60; q += 0.5) if (v.sol(b.cx, b.cz + q).dmin < 1) { z += q; n++; } return n ? z / n : 0; }

/** Ciel de papier et quatre chaînes de montagnes au lavis, du plus proche au plus pâle : un seul dessin. */
function horizon(bruit: Bruit, hiver: boolean) {
  const P: number[] = [], C: number[] = [], I: number[] = [], pale = new THREE.Color(0xd3cdbb), neige = new THREE.Color(0xe9e8e2), li = new THREE.Color(), N = 640, H = 12;
  const ciel = new THREE.SphereGeometry(230, 32, 40), q = ciel.attributes.position, haut = new THREE.Color(0xaeb6b3), bas = new THREE.Color(0xe2d9c3);
  for (let i = 0; i < q.count; i++) { P.push(q.getX(i), q.getY(i), q.getZ(i)); li.copy(bas).lerp(haut, adouci(0.02, 0.5, q.getY(i) / 230)); C.push(li.r, li.g, li.b); }
  I.push(...ciel.index!.array);
  [{ R: 62, y: 5, a: 7, c: 0x6f7873 }, { R: 84, y: 9, a: 11, c: 0x8b9290 }, { R: 118, y: 14, a: 19, c: 0xa6aaa6 }, { R: 160, y: 20, a: 29, c: 0xbfbfb6 }].forEach((m, k) => {
    const base = new THREE.Color(m.c), debut = P.length / 3;
    const crete = (a: number) => { let v = 0, w = 0.56, f = 3.1 + k * 0.6, t = 0; for (let o = 0; o < 5; o++) { v += (1 - Math.abs(bruit(a * f + 40, k * 9 + o, 33) * 2 - 1)) * w; t += w; w *= 0.46; f *= 2.15; } return m.y * 0.35 + m.a * Math.pow(v / t, 1.7) * (0.55 + bruit(a * 1.7, k, 35) * 0.9); };
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI / 2 + (i / N - 0.5) * 4, y = crete(a), pente = crete(a + 0.012) - y;
      for (let j = 0; j <= H; j++) {
        const t = j / H, R = m.R - (1 - t) * 6; P.push(Math.cos(a) * R, -CREUX - 2 + (y + CREUX + 2) * t, Math.sin(a) * R);
        const strie = (bruit(a * 46 + (1 - t) * pente * 9, t * 5, 36) - 0.5) * 0.3 * Math.pow(t, 5) * (1 - k * 0.2), ombre = Math.max(-0.2, Math.min(0.14, pente * 0.5 / (1 + k)));
        li.copy(base).multiplyScalar(1 + ombre + strie).lerp(pale, Math.min(1, Math.pow(1 - t, 0.8) * 1.12));
        if (hiver) li.lerp(neige, t * 0.5 * (bruit(a * 60, t * 6, 37) > 0.45 ? 1 : 0.2));
        if (j === H) li.multiplyScalar(0.4 + k * 0.13); // trait d'encre sur la crête
        C.push(li.r, li.g, li.b);
      }
      if (i) for (let j = 0; j < H; j++) { const u = debut + (i - 1) * (H + 1) + j, e = u + H + 1; I.push(u, e, u + 1, e, e + 1, u + 1); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.uniforms.uTeinte = AIR.uTeinte; sh.fragmentShader = 'uniform vec3 uTeinte;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= uTeinte;\n#include <tonemapping_fragment>'); };
  m.customProgramCacheKey = () => 'kenbu-horizon'; return new THREE.Mesh(g, m);
}

/** Bancs de brume dans les creux de la vallée, loin des cases : un seul dessin. */
function nappes(bruit: Bruit) {
  if (typeof document === 'undefined') return null;
  const L = 256, H = 64, cv = document.createElement('canvas'); cv.width = L; cv.height = H; const c = cv.getContext('2d'); if (!c) return null;
  const id = c.createImageData(L, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const u = i / L, w = j / H, a = adouci(0, 0.22, u) * adouci(0, 0.22, 1 - u) * adouci(0, 0.45, w) * adouci(0, 0.45, 1 - w) * adouci(0.28, 0.72, bruit(u * 7, w * 5, 5) * 0.65 + bruit(u * 19, w * 11, 6) * 0.35); id.data.set([255, 255, 255, a * 255], (j * L + i) * 4); }
  c.putImageData(id, 0, 0);
  const bancs = [[30, -52, 60, 12, 3], [-9, -44, 60, 12, 3], [38, -36, 40, 10, 2], [4, -31, 40, 9, 1.4], [-30, -27, 34, 9, 1.6], [24, -21, 18, 6, 0.8], [-7, -18, 16, 5, 1]]; // du plus loin au plus proche
  const g = mergeGeometries(bancs.map(([x, z, l, p, y]) => new THREE.PlaneGeometry(l, p).rotateX(-0.95).translate(x, -CREUX + y + 0.6, z)), false)!;
  const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false });
  m.onBeforeCompile = sh => { sh.uniforms.uNappe = AIR.uNappe; sh.uniforms.uNappeForce = AIR.uNappeForce; sh.fragmentShader = 'uniform vec3 uNappe; uniform float uNappeForce;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor = vec4(uNappe, gl_FragColor.a * uNappeForce);\n#include <tonemapping_fragment>'); };
  m.customProgramCacheKey = () => 'kenbu-nappes'; const o = new THREE.Mesh(g, m); o.renderOrder = 1; return o;
}
