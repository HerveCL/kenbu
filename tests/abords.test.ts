import { afterEach, test } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { forme } from '../src/ui/decorfin';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard, vnoise } from '../src/ui/nature3d';
import { abordsDe, PONT_BOUT } from '../src/ui/abords';
import { siteDe } from '../src/engine/sites';
import { deLaPorte, falaise, RIVAGE, rivage } from '../src/ui/barriereKiyomi';
import { DEBARCADERE, enceinte, LAC_Y, rive } from '../src/ui/fortLac';
import { FONDS, LIEUX_BATAILLE, lieuPartie, lieuProvince, lireLieu } from '../src/ui/lieux';
import { orbitDir, TILT_BAS } from '../src/ui/zoomPan';
import { setSaison } from '../src/ui/saisons';
import { toWorld } from '../src/ui/hexmath';

afterEach(() => setSaison('ete'));
const SX = 1.2;
/** Grille plus grande qu'aujourd'hui (79 cases), pour les versions futures. */
const grande: S.Hex[] = []; for (let r = -4; r <= 4; r++) for (let q = -5; q <= 5; q++) if (Math.abs(q + r) <= 5) grande.push({ q, r });
const cadreDe = (cells: S.Hex[]) => { const l = cells.map(c => ({ x: toWorld(c.q, c.r).x * SX, z: toWorld(c.q, c.r).z })), xs = l.map(c => c.x), zs = l.map(c => c.z), a = Math.min(...xs), b = Math.max(...xs); return { l, cadre: { cx: (a + b) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2, demi: (b - a) / 2, fond: Math.min(...zs), devant: Math.max(...zs) } }; };

test('abords : aucune case ne bouge, ni chemin ni torrent sur les cases, même avec une grille plus grande', () => {
  S.setSize(5, 'allonge');
  for (const cells of [S.CELLS.slice(), grande]) for (const lieu of [...LIEUX_BATAILLE, 'fort', 'barriere'] as const) {
    const { l, cadre } = cadreDe(cells), a = abordsDe(lieu, cadre, vnoise);
    for (const c of l) for (let k = 0; k < 13; k++) { // centre et tour de chaque case
      const x = c.x + (k ? Math.cos(k * Math.PI / 6) * 0.95 : 0), z = c.z + (k ? Math.sin(k * Math.PI / 6) * 0.95 : 0), d = Math.min(...l.map(q => Math.hypot(x - q.x, z - q.z)));
      assert.strictEqual(Math.abs(a.relief(x, z, d)), 0, `${lieu}, ${cells.length} cases`); assert.ok(a.riviere(x, z) > 1.2, `${lieu}, ${cells.length} cases : torrent sur une case en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (d < 0.8) assert.ok(a.chemin(x, z) > 0.3, `${lieu}, ${cells.length} cases : chemin sur une case en ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});
test('abords : arbres et objets hors des cases, du chemin et du torrent, dans les quatre saisons ; rien sous un clic', () => {
  S.setSize(5, 'allonge'); const cells = S.CELLS.slice(), { l, cadre } = cadreDe(cells), dans = (p: { x: number; z: number }) => Math.min(...l.map(c => Math.hypot(p.x - c.x, p.z - c.z))) < 1.2;
  const poser = (lieu: (typeof LIEUX_BATAILLE)[number] | null) => natureBoard({ cells, terrain: S.makeTerrain(42, true), zone: S.zoneOf, sx: SX, objets: true, lieu });
  const sans = poser(null); assert.ok(!sans.group.getObjectByName('abords'));
  (['printemps', 'ete', 'automne', 'hiver'] as const).forEach((s, i) => {
    const lieu = LIEUX_BATAILLE[i % LIEUX_BATAILLE.length]; setSaison(s); const n = poser(lieu), g = n.group.getObjectByName('abords')!, a = abordsDe(lieu, cadre, vnoise);
    assert.ok(g, s); if (lieu === 'temple') { const t = n.poses.filter(p => p.k === 'temple'); assert.strictEqual(t.length, 1); /* temple de Meshy (Hervé, 23/12/2026) : près du champ, mais jamais sur une case */ assert.ok(Math.min(...l.map(c => Math.hypot(t[0].x - c.x, t[0].z - c.z))) > 2.9, 'temple sur une case'); assert.ok(t[0].z > cadre.fond - 3, 'temple hors de la vue habituelle'); }
    if (lieu === 'hameau') { const t = n.poses.filter(p => p.k === 'ferme'), d = t.map(f => Math.min(...l.map(c => Math.hypot(f.x - c.x, f.z - c.z)))); assert.strictEqual(t.length, 5); assert.ok(Math.min(...d) > 2.9, 'ferme sur une case'); assert.ok(t.some(f => f.z > cadre.fond - 3), 'aucune ferme dans la vue habituelle'); assert.ok(t.every(f => a.chemin(f.x, f.z) > 1.1), 'ferme sur le chemin'); assert.ok(g.getObjectByName('clotures')); }
    if (lieu === 'torrent') { const [t, ...reste] = n.poses.filter(p => p.k === 'pont'); assert.ok(t && !reste.length); assert.ok(a.riviere(t.x, t.z) < 0.5 && a.chemin(t.x, t.z) < 0.5, 'le pont ne passe pas du chemin au chemin par-dessus l\'eau'); assert.ok(t.z > cadre.fond - 4, 'pont hors de la vue habituelle');
      for (const s of [-1.6, 1.6]) { const x = t.x + Math.cos(t.rot) * s, z = t.z - Math.sin(t.rot) * s, sol = a.relief(x, z, Math.min(...l.map(c => Math.hypot(x - c.x, z - c.z)))), bout = t.y + PONT_BOUT * t.h; assert.ok(a.chemin(x, z) < 0.6, 'le pont ne tombe pas sur le chemin'); assert.ok(bout > sol - 0.05 && bout < sol + 0.45, `bout du pont à ${(bout - sol).toFixed(2)} du sol`); } }
    assert.strictEqual(n.poses.filter(dans).length, sans.poses.filter(dans).length, s + ' : objets ajoutés sur les cases');
    for (const p of n.poses.filter(p => ['pin3', 'cedre-jeune', 'arbre'].includes(p.k) && !dans(p))) { assert.ok(a.chemin(p.x, p.z) > 0.7 && a.riviere(p.x, p.z) > 1.3, `${lieu} : ${p.k} sur le chemin ou dans l'eau`); assert.ok(Number.isFinite(p.y)); }
    const hits: THREE.Intersection[] = []; g.traverse(o => o.raycast(new THREE.Raycaster(new THREE.Vector3(0, 30, -8), new THREE.Vector3(0, -1, 0)), hits)); assert.strictEqual(hits.length, 0);
    let f = 0; g.traverse(o => { const q = (o as THREE.Mesh).geometry; if (q) { f += (q.index ? q.index.count : q.attributes.position.count) / 3; for (const v of q.attributes.position.array) assert.ok(Number.isFinite(v)); } }); assert.ok(f < 40000, `${lieu} : ${f} facettes`);
  });
}, 60000);
test('lieux : fixes pour une bataille, tous tirés, jamais deux fois le même de suite en campagne', () => {
  assert.ok(FONDS.some(f => f.id === 'aucun')); const vus = new Set<string>();
  for (let s = 1; s < 60; s++) { vus.add(lieuPartie(s)); assert.strictEqual(lieuPartie(s), lieuPartie(s)); for (let e = 1; e < 8; e++) { assert.ok(LIEUX_BATAILLE.includes(lieuProvince(s, e))); assert.notStrictEqual(lieuProvince(s, e), lieuProvince(s, e - 1)); } }
  assert.strictEqual(vus.size, LIEUX_BATAILLE.length); assert.strictEqual(lireLieu('?lieu=hameau'), 'hameau'); assert.strictEqual(lireLieu('?lieu=lune'), null);
});
test('caméra au plus bas : l’horizon reste hors de l’image', () => {
  const e = Math.asin(orbitDir({ x: 0, y: Math.sin(40 * Math.PI / 180), z: Math.cos(40 * Math.PI / 180) }, 0, -2, TILT_BAS).y);
  assert.ok(Math.abs(e - TILT_BAS) < 1e-9); assert.ok(e - 15 * Math.PI / 180 > 5 * Math.PI / 180);
});
test('temple de Meshy : modèle léger et fin, la lumière des fenêtres tombe bien sur les fenêtres', () => {
  const g = forme(JSON.parse(readFileSync('src/assets/decor/temple.json', 'utf8'))), p = g.attributes.position, n = g.attributes.normal; assert.ok(existsSync('src/assets/decor/temple.webp'));
  const f = g.index!.count / 3; assert.ok(f > 40000 && f < 60000, f + ' facettes');
  let devant = 0, cote = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x); if (y < 0.265 || y > 0.36) continue;
    if (z > 0.2 && z < 0.3 && ax > 0.188 && ax < 0.312 && Math.abs(n.getX(i)) > 0.7) devant++; if (x > 0.3 && x < 0.37 && z > 0.113 && z < 0.232 && Math.abs(n.getZ(i)) > 0.7) cote++; } // flancs des barreaux
  assert.ok(devant > 40 && cote > 20, `barreaux : ${devant} devant, ${cote} sur le côté`);
});
test('ferme et pont de Meshy : modèles légers et fins, lumière sur les fenêtres de la ferme, tablier du pont à sa place', () => {
  const lire = (n: string) => { assert.ok(existsSync(`src/assets/decor/${n}.webp`)); return forme(JSON.parse(readFileSync(`src/assets/decor/${n}.json`, 'utf8'))); }, F = lire('ferme'), P = lire('pont');
  assert.ok(F.index!.count / 3 > 30000 && F.index!.count / 3 < 45000); assert.ok(P.index!.count / 3 > 12000 && P.index!.count / 3 < 20000);
  const p = F.attributes.position, n = F.attributes.normal; let devant = 0, cote = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0.18 || y > 0.29) continue;
    if (z > 0.28 && z < 0.43 && x > 0.28 && x < 0.39 && Math.abs(n.getX(i)) > 0.7) devant++; if (x > 0.54 && x < 0.65 && z > -0.015 && z < 0.13 && Math.abs(n.getZ(i)) > 0.7) cote++; }
  assert.ok(devant > 20 && cote > 10, `barreaux : ${devant} devant, ${cote} sur le côté`);
  const q = P.attributes.position; let m = -1e9, haut = 0; for (let i = 0; i < q.count; i++) m = Math.max(m, q.getX(i)); for (let i = 0; i < q.count; i++) if (q.getX(i) > m - 0.03 && Math.abs(q.getZ(i)) < 0.3) haut = Math.max(haut, q.getY(i));
  assert.ok(Math.abs(haut - PONT_BOUT) < 0.05, 'bout du tablier à ' + haut.toFixed(3));
});
test('fort d\'Ōmi (Hervé, 26/12/2026) : lac et fort hors des cases, rien ne flotte ni ne se noie, dans les quatre saisons', () => {
  S.setSize(5, 'allonge'); const cells = S.CELLS.slice(), { l, cadre } = cadreDe(cells), a = abordsDe('fort', cadre, vnoise), loin = (x: number, z: number) => Math.min(...l.map(c => Math.hypot(x - c.x, z - c.z)));
  for (const s of ['printemps', 'ete', 'automne', 'hiver'] as const) for (const pays of ['plaine', 'riziere'] as const) {
    setSaison(s); const n = natureBoard({ cells, terrain: S.makeTerrain(42, true), pays, zone: S.zoneOf, sx: SX, objets: true, lieu: 'fort' }), g = n.group.getObjectByName('abords')!, un = (k: string) => n.poses.filter(p => p.k === k);
    assert.strictEqual(un('fort-porte').length, 1); assert.strictEqual(un('fort-tour').length, 2); assert.strictEqual(un('fort-logis').length, 1); assert.strictEqual(un('pont').length, 1);
    for (const p of [...un('fort-porte'), ...un('fort-tour'), ...un('fort-logis'), ...un('pont')]) assert.ok(loin(p.x, p.z) > 2.2, p.k + ' trop près des cases');
    for (const p of [...un('fort-porte'), ...un('fort-tour'), ...un('fort-logis')]) assert.ok(p.y > LAC_Y + 0.15, p.k + ' les pieds dans l\'eau');
    const [porte] = un('fort-porte'), [pont] = un('pont'); assert.ok(porte.z > cadre.fond - 1.5, 'porte hors de la vue habituelle'); assert.ok(n.height(pont.x, pont.z) < LAC_Y - 0.2, 'pas d\'eau sous le pont');
    assert.strictEqual(n.feux.length, 2); // corbeilles à feu, allumées le soir
    for (const p of n.poses.filter(p => ['pin', 'pin2', 'pin3', 'matsu', 'cedre-jeune', 'cedre-loin', 'arbre', 'bambou', 'falaise', 'dresse'].includes(p.k))) assert.ok(n.height(p.x, p.z) > LAC_Y - 0.05 || loin(p.x, p.z) < 1.3, `${p.k} dans le lac en ${(p.x - cadre.cx).toFixed(1)}, ${(p.z - cadre.fond).toFixed(1)}`);
    let f = 0; g.traverse(o => { const q = (o as THREE.Mesh).geometry; if (q) { f += (q.index ? q.index.count : q.attributes.position.count) / 3; for (const v of q.attributes.position.array) if (!Number.isFinite(v)) assert.fail('point perdu'); } }); assert.ok(f < 70000, f + ' facettes');
  }
  for (const c of l) assert.ok(rive(c.x - cadre.cx, c.z - cadre.fond) > 1.5 && enceinte(c.x - cadre.cx, c.z - cadre.fond) < -1.2, 'lac ou fort sur une case'); assert.ok(a.chemin(cadre.cx + DEBARCADERE[0], cadre.fond + DEBARCADERE[1]) < 0.4, 'le pont ne mène pas au chemin');
}, 60000);
test('fort d\'Ōmi : réservé à la bataille du château, visible dans l\'atelier, modèles légers et fins', () => {
  assert.ok(FONDS.some(f => f.id === 'fort')); assert.ok(!(LIEUX_BATAILLE as string[]).includes('fort')); assert.strictEqual(lireLieu('?lieu=fort'), 'fort'); assert.match(readFileSync('src/ui/campagne.ts', 'utf8'), /n\.kind === 'chateau' \? siteDe\(n\.province\)\.lieu/);
  for (const [n, max] of [['porte', 45000], ['tour', 26000], ['logis', 43000]] as const) { const g = forme(JSON.parse(readFileSync(`src/assets/decor/fort-${n}.json`, 'utf8'))), f = g.index!.count / 3; assert.ok(f > 20000 && f < max, `${n} : ${f} facettes`); assert.ok(existsSync(`src/assets/decor/fort-${n}.webp`)); }
});
test('barrière de Kiyomi (Hervé, 29/12/2026) : mer et falaise hors des cases, porte visible et bien posée, réservée à la fin de l\'année 2', () => {
  assert.ok(FONDS.some(f => f.id === 'barriere')); assert.ok(!(LIEUX_BATAILLE as string[]).includes('barriere')); assert.strictEqual(siteDe('Suruga').lieu, 'barriere'); assert.strictEqual(siteDe('Ōmi').lieu, 'fort');
  assert.match(readFileSync('src/ui/campagne.ts', 'utf8'), /kiyomi \? 'automne'/); // jamais de neige à la barrière
  S.setSize(5, 'allonge'); const cells = S.CELLS.slice(), { l, cadre } = cadreDe(cells), a = abordsDe('barriere', cadre, vnoise), loin = (x: number, z: number) => Math.min(...l.map(c => Math.hypot(x - c.x, z - c.z)));
  for (const c of l) assert.ok(rivage(c.x - cadre.cx, c.z - cadre.fond) > 1.5 && falaise(c.x - cadre.cx, c.z - cadre.fond) < -1.2, 'mer ou falaise sur une case');
  for (const pays of ['plaine', 'riziere'] as const) {
    setSaison('automne'); const n = natureBoard({ cells, terrain: S.makeTerrain(42, true), pays, zone: S.zoneOf, sx: SX, objets: true, lieu: 'barriere' }), un = (k: string) => n.poses.filter(p => p.k === k), batis = ['fort-porte', 'fort-tour', 'fort-logis', 'temple'].map(k => { assert.strictEqual(un(k).length, 1, k); return un(k)[0]; });
    for (const p of batis) { assert.ok(loin(p.x, p.z) > 2, p.k + ' trop près des cases'); assert.ok(p.y > LAC_Y + 0.1, p.k + ' les pieds dans l\'eau'); }
    assert.ok(batis[0].z > cadre.fond - 1.6, 'porte hors de la vue habituelle'); assert.ok(batis[3].y > batis[0].y + 1.5, 'le temple n\'est pas au-dessus de la porte'); assert.strictEqual(n.feux.length, 2);
    for (const p of n.poses.filter(p => ['pin', 'pin2', 'pin3', 'matsu', 'cedre-jeune', 'cedre-loin', 'arbre', 'bambou'].includes(p.k))) assert.ok(n.height(p.x, p.z) > LAC_Y - 0.05 || loin(p.x, p.z) < 1.3, `${p.k} dans la mer en ${(p.x - cadre.cx).toFixed(1)}, ${(p.z - cadre.fond).toFixed(1)}`);
  }
  const [px, pz] = deLaPorte(0, 0); assert.ok(a.chemin(cadre.cx + px, cadre.fond + pz) < 0.5, 'la route ne passe pas par la porte'); assert.ok(RIVAGE.length > 5);
}, 60000);
