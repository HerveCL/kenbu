/** Étendards en relief du plateau (Hervé, 23/12/2026) : chaque guerrier porte dans le dos un fanion (sashimono) à la couleur de son clan,
 *  emblème, chevrons de rang et sigle de sa troupe en crème, sur une hampe de bambou ; toile écrue à grand kanji noir pour les cases d'un objectif.
 *  La toile est orientée comme une voile : au repos dans le sens du vent (celui des herbes), en marche derrière le guerrier.
 *  Images : tools/etendards/tisser.py. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TYPE_KEYS, type Player, type UnitType } from '../engine/board';
import { toonRamp } from './estampe3d';
import { rendu } from './leger';
import { angleDiff } from './marche';
import { auChangement, signesEncre } from './blason';
import { TEAM } from './pictos';

const URLS = import.meta.glob('../assets/etendards/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (n: string) => URLS[`../assets/etendards/${n}.webp`];
/** Largeur de la toile par rapport à sa hauteur : étroite et haute. */
const RATIO = 1 / 3.7;
/** Tailles (unités du plateau) : hampe et toile, pour un guerrier et pour un objectif. */
export const FANION = { hampe: 1.34, toile: 0.98 };
export const OBJECTIF = { hampe: 2.5, toile: 1.5 };
/** Sens du vent, celui des herbes hautes : vers la droite, un peu vers le fond (angle de la toile autour de la hampe). */
export const VENT = 0.12;
/** Angle de la toile en marche : à l'opposé du sens de la marche (`cap` = angle de la figurine, 0 = vers la caméra). */
export const voileEnMarche = (cap: number) => Math.atan2(Math.cos(cap), -Math.sin(cap));

/** Un point de la toile : u du bord tenu (0) au bord libre (1), v de haut (0) en bas (1), `elan` 0 au repos, 1 en marche (toile tendue,
 *  qui claque plus vite). Le haut est tenu par la traverse, le côté de la hampe par les liens : seul le bas du bord libre flotte vraiment. */
export function onde(u: number, v: number, t: number, w: number, elan = 0): [number, number, number] {
  const a = u * (0.12 + 0.88 * v) * w * (0.75 + 0.25 * Math.sin(t * 0.7)) * (1 - 0.25 * elan);
  return [
    u * w * (1 - 0.05 * v * (1 + Math.sin(5 * v - 2.6 * t))),
    u * v * w * (0.1 * Math.sin(1.3 * t + 3 * v) + 0.28 * elan),
    a * (0.42 * Math.sin(5 * v + 3.2 * u - 2.6 * t) + 0.16 * Math.sin(11 * v - 4.1 * t + 2 * u)),
  ];
}

/** Étoiles de niveau cousues sur la toile, sous le sigle (choix C d'Hervé, 24/12/2026, contre des étoiles au-dessus du fanion) : rangées de la
 *  toile qui les portent (entre le sigle du taishō, le plus bas, et la bande du bas de Yukishiro), rayon, écart et, à quatre étoiles, distance des deux lignes en parts de la largeur. */
export const ETOILES = { de: 16, a: 21, rayon: 0.155, pas: 0.3, ligne: 0.285 };
/** Or sur les toiles colorées, encre sur les toiles claires (Yukishiro, Homura), où l'or se perdrait. */
export const COUL_ETOILES = ['#efc65c', '#2a2b30'];
const cache = new Map<string, unknown>();
const got = <T,>(k: string, f: () => T): T => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k) as T; };
/** Toile éclairée par la scène, plus un peu de lumière propre : à contre-jour, les signes doivent rester lisibles. */
const matToile = (map: THREE.Texture, propre: number) => new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: new THREE.Color().setScalar(propre), emissiveMap: map });
function regler(t: THREE.Texture) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
/** Les toiles des deux clans, une par troupe, côte à côte dans une seule image : tous les fanions se dessinent d'un coup. */
const NT = TYPE_KEYS.length, COLS = 2 * NT, colonne = (owner: Player, type: UnitType) => (owner ? NT : 0) + TYPE_KEYS.indexOf(type);
function toilesClans(pret: () => void) {
  return got('clans', () => {
    const cv = document.createElement('canvas'); cv.width = 320 * COLS; cv.height = 1185;
    const c = cv.getContext('2d')!, tex = regler(new THREE.CanvasTexture(cv));
    let tour = 0;
    const peindre = (camp: number, clan: string) => { const n = ++tour; for (let k = 0; k < NT; k++) {
      const x = (camp * NT + k) * 320; c.fillStyle = TEAM[camp]; c.fillRect(x, 0, 320, 1185);
      const im = new Image(); im.onload = () => { if (camp && n !== tour) return; c.drawImage(im, x, 0, 320, 1185); tex.needsUpdate = true; pret(); }; im.src = url(`${clan}-${TYPE_KEYS[k]}`);
    } tex.needsUpdate = true; };
    peindre(0, 'hishi'); auChangement(a => peindre(1, a)); // toiles de l'adversaire refaites quand on change de clan
    return matToile(tex, 0.34);
  });
}
/** Toile écrue, grand kanji à l'encre ; redessinée quand la toile puis la police japonaise arrivent. */
function toileObjectif(kanji: string, pret: () => void) {
  return got('k' + kanji, () => {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 1185;
    const c = cv.getContext('2d')!, tex = regler(new THREE.CanvasTexture(cv)), im = new Image();
    const dessin = () => {
      c.fillStyle = '#d6c9ac'; c.fillRect(0, 0, 320, 1185); if (im.complete && im.naturalWidth) c.drawImage(im, 0, 0, 320, 1185);
      c.fillStyle = '#1c1613'; c.globalAlpha = 0.93; c.font = '800 268px "Shippori Mincho",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(kanji, 160, 330); c.globalAlpha = 1;
      tex.needsUpdate = true; pret();
    };
    im.onload = dessin; im.src = url('ecru'); dessin();
    document.fonts?.load('800 268px "Shippori Mincho"', kanji).then(dessin).catch(() => { /* police absente : kanji du système */ });
    return matToile(tex, 0.34);
  });
}

/** 0 à 3 étoiles côte à côte, quatre deux par deux à la même taille, une ligne en or et une à l'encre : une seule image pour tous les fanions. */
function matEtoiles() {
  return got('etoiles', () => {
    const L = 256, H = Math.round(L * (ETOILES.a - ETOILES.de) / NY / RATIO), cv = document.createElement('canvas'); cv.width = L * 5; cv.height = H * 2;
    const c = cv.getContext('2d')!;
    COUL_ETOILES.forEach((col, l) => { c.fillStyle = col; for (let n = 1; n < 5; n++) for (let i = 0; i < n; i++) {
      const col4 = n === 4 ? i % 2 - 0.5 : i - (n - 1) / 2, rang4 = n === 4 ? (i >> 1) - 0.5 : 0;
      const x = L * (n + 0.5 + col4 * ETOILES.pas), y = H * (l + 0.5) + L * (0.01 + rang4 * ETOILES.ligne); c.beginPath();
      for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = L * ETOILES.rayon * (j % 2 ? 0.46 : 1); c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); c.fill();
    } });
    const map = regler(new THREE.CanvasTexture(cv)), m = matToile(map, 0.34); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; return m;
  });
}

/** Hampe de bambou à nœuds, traverse, liens ; `dos` : étui de bois et cordes qui la tiennent au dos du guerrier. */
function monture(ht: number, toile: number, dos: boolean, trait: boolean) {
  const w = toile * RATIO, r = ht * 0.0075, top = ht * 0.975, jeu = w * 0.12, L: THREE.BufferGeometry[] = [];
  const pose = (g: THREE.BufferGeometry, col: number, x = 0, y = 0, rz = 0) => {
    if (rz) g.rotateZ(rz); g.translate(x, y, 0); const n = g.index ? g.toNonIndexed() : g, c = new THREE.Color(col), a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(n);
  };
  const k = trait ? 1.5 : 1, bambou = 0x9a8250;
  pose(new THREE.CylinderGeometry(r * k, r * k, ht + (trait ? r : 0), 8), bambou, 0, ht / 2);
  pose(new THREE.CylinderGeometry(r * 0.8 * k, r * 0.8 * k, w * 1.22 + (trait ? r : 0), 8), bambou, w * 0.55, top, Math.PI / 2);
  if (!trait) {
    for (let i = 1; i < 7; i++) pose(new THREE.CylinderGeometry(r * 1.3, r * 1.3, r * 0.8, 8), 0x6f5b33, 0, ht * i / 7);
    for (let i = 0; i < 6; i++) pose(new THREE.BoxGeometry(jeu * 1.5, r * 1.3, r * 2.6), 0xd8cbb0, jeu * 0.45, top - r * 2 - toile * (0.03 + i * 0.186));
    pose(new THREE.TorusGeometry(r * 1.7, r * 0.45, 5, 10).rotateX(Math.PI / 2), 0xd8cbb0, 0, top - r);
    if (dos) {
      pose(new THREE.BoxGeometry(0.05, 0.15, 0.05), 0x2b1d14, 0, 0.075);
      for (const y of [0.035, 0.12]) pose(new THREE.TorusGeometry(0.033, 0.007, 5, 12).rotateX(Math.PI / 2), 0xcdbf9f, 0, y);
    }
  }
  return mergeGeometries(L, false)!;
}

export interface Voile { /** avance le vent et l'orientation ; vrai tant que la toile pivote */ avance(dt: number, cap: number | null): boolean; /** se dessine seul, hors du lot des fanions */ seul?: boolean; /** toile à sa place de repos, sans mouvement */ repos(): void; angle(): number; objet: THREE.Group; toile: THREE.Mesh; /** colonne de sa toile dans l'image commune */ col: number; /** étoiles de niveau, 0 à 4 */ etoiles: number; haut: number; largeur: number; libere(): void }
const NX = 8, NY = 24;
/** Invisible, mais touché par le clic : la hampe et la toile de chaque fanion, dessinées ensemble par `lotFanions`. */
const fantome = () => got('fantome', () => new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
/** `mat` absent : fanion d'un guerrier, dessiné avec les autres par `lotFanions`. */
function etendard(mat: THREE.Material | null, ht: number, toile: number, dos: boolean, graine: number): Voile {
  const g = new THREE.Group(); g.name = 'etendard';
  const w = toile * RATIO, top = ht * 0.975 - ht * 0.015, k = `${ht}|${toile}|${dos}`;
  const bois = new THREE.Mesh(got('b' + k, () => monture(ht, toile, dos, false)), mat ? matBois() : fantome()); bois.castShadow = true; g.add(bois);
  if (mat && rendu().contourObjets) { const o = new THREE.Mesh(got('t' + k, () => monture(ht, toile, dos, true)), got('encre', () => new THREE.MeshBasicMaterial({ color: 0x1c1613, side: THREE.BackSide }))); o.raycast = () => {}; g.add(o); }
  const geo = new THREE.PlaneGeometry(w, toile, NX, NY), p = geo.attributes.position as THREE.BufferAttribute;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(w / 2, top - toile / 2, 0), toile * 0.75); // la toile bouge : sphère fixe et large, pour le clic
  const m = new THREE.Mesh(geo, mat || fantome()); m.name = 'toile'; m.castShadow = true; g.add(m);
  let t = graine * 1.7, ang = VENT, vit = 0, elan = 0;
  const onduler = () => {
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const v = j / NY, [x, y, z] = onde(i / NX, v, t, w, elan); p.setXYZ(j * (NX + 1) + i, w * 0.12 + x, top - v * toile + y, z); }
    p.needsUpdate = true; geo.computeVertexNormals(); g.rotation.y = ang;
  };
  onduler();
  return {
    objet: g, toile: m, col: 0, etoiles: 0, haut: ht, largeur: w, angle: () => ang,
    avance(dt, cap) {
      dt = Math.min(0.05, dt); elan += ((cap === null ? 0 : 1) - elan) * Math.min(1, dt * 5); t += dt * (1 + 0.9 * elan);
      // ressort amorti : la toile prend le vent, dépasse un peu, puis se cale, comme une voile qui vire
      vit += (angleDiff(ang, cap === null ? VENT : voileEnMarche(cap)) * 55 - vit * 9) * dt; ang += vit * dt;
      onduler(); return Math.abs(vit) > 0.06;
    },
    repos() { if (ang !== VENT || elan) { ang = VENT; vit = elan = 0; onduler(); } },
    libere() { geo.dispose(); },
  };
}
/** Fanion porté dans le dos par un guerrier du plateau. */
export const fanion = (owner: Player, type: UnitType, graine: number, etoiles = 0): Voile => Object.assign(etendard(null, FANION.hampe, FANION.toile, true, graine), { col: colonne(owner, type), etoiles });
const matBois = () => got('bois', () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() }));
/** Hampe et son trait d'encre en une seule forme (trait : même forme un peu plus grosse, retournée). */
function hampeEncree() {
  const b = monture(FANION.hampe, FANION.toile, true, false); if (!rendu().contourObjets) return b;
  const t = monture(FANION.hampe, FANION.toile, true, true);
  for (const n of ['position', 'normal', 'uv', 'color']) { const a = t.attributes[n]; if (!a) continue;
    for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const v = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, v); } }
  const e = new THREE.Color(0x1c1613), c = t.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, e.r, e.g, e.b);
  return mergeGeometries([b, t], false)!;
}
/** Tous les fanions des guerriers en trois dessins (hampes, toiles, étoiles) au lieu de cinq par pion ; `placer` suit chaque fanion avant chaque image. */
export function lotFanions(pret: () => void, max = 24) {
  const N = (NX + 1) * (NY + 1), groupe = new THREE.Group(); groupe.name = 'fanions';
  const bois = new THREE.InstancedMesh(hampeEncree(), matBois(), max), geo = new THREE.BufferGeometry(), modele = new THREE.PlaneGeometry(1, 1, NX, NY).index!;
  const pos = new THREE.BufferAttribute(new Float32Array(max * N * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(max * N * 3), 3), uv = new THREE.BufferAttribute(new Float32Array(max * N * 2), 2), index: number[] = [];
  for (let k = 0; k < max; k++) for (let i = 0; i < modele.count; i++) index.push(k * N + modele.getX(i));
  geo.setIndex(index); geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('uv', uv);
  // étoiles : mêmes points que la toile, donc mêmes plis et même vent, sur ses seules rangées du bas
  const geoE = new THREE.BufferGeometry(), uvE = new THREE.BufferAttribute(new Float32Array(max * N * 2), 2), { de, a: fin } = ETOILES, indexE: number[] = [], parE = (fin - de) * NX * 6;
  for (let k = 0; k < max; k++) for (let i = de * NX * 6; i < fin * NX * 6; i++) indexE.push(k * N + modele.getX(i));
  geoE.setIndex(indexE); geoE.setAttribute('position', pos); geoE.setAttribute('normal', nor); geoE.setAttribute('uv', uvE);
  const etoiles = new THREE.Mesh(geoE, matEtoiles()); etoiles.name = 'etoiles'; etoiles.renderOrder = 3; etoiles.frustumCulled = false; etoiles.raycast = () => {}; groupe.add(etoiles);
  const toiles = new THREE.Mesh(geo, toilesClans(pret)), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const m of [bois, toiles]) { m.castShadow = true; m.frustumCulled = false; m.raycast = () => {}; groupe.add(m); }
  bois.name = 'hampes'; toiles.name = 'toiles';
  return { groupe, placer(fans: Voile[]) {
    const n = Math.min(max, fans.length); groupe.visible = n > 0; bois.count = n; geo.setDrawRange(0, n * modele.count); geoE.setDrawRange(0, n * parE); etoiles.visible = fans.some(f => f.etoiles > 0);
    for (let k = 0; k < n; k++) {
      const f = fans[k], m = f.toile, P = m.geometry.attributes.position, Q = m.geometry.attributes.normal, U = m.geometry.attributes.uv;
      f.objet.updateWorldMatrix(true, true); bois.setMatrixAt(k, f.objet.matrixWorld); nm.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < N; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.setXYZ(k * N + i, v.x, v.y, v.z);
        v.fromBufferAttribute(Q, i).applyNormalMatrix(nm); nor.setXYZ(k * N + i, v.x, v.y, v.z);
        uv.setXY(k * N + i, (f.col + 0.01 + 0.98 * U.getX(i)) / COLS, U.getY(i)); // un cheveu en dedans : la toile voisine ne déborde pas
        uvE.setXY(k * N + i, (f.etoiles + 0.01 + 0.98 * U.getX(i)) / 5, 1 - ((Math.floor(i / (NX + 1)) - de) / (fin - de) + (f.col >= NT && signesEncre(1) ? 1 : 0)) / 2);
      }
    }
    bois.instanceMatrix.needsUpdate = pos.needsUpdate = nor.needsUpdate = uv.needsUpdate = uvE.needsUpdate = true;
  } };
}
/** Étendard blanc du messager, porté dans le dos à la place du fanion de son clan (Hervé, 02/01/2027 : « uniquement en étendard blanc »). */
export const fanionObjectif = (kanji: string, graine: number, pret: () => void): Voile => Object.assign(etendard(toileObjectif(kanji, pret), FANION.hampe, FANION.toile, true, graine), { seul: true });
/** Étendard planté sur une case d'objectif. */
export const etendardObjectif = (kanji: string, pret: () => void) => etendard(toileObjectif(kanji, pret), OBJECTIF.hampe, OBJECTIF.toile, false, 3);
