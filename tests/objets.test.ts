// Objets modélisés Meshy (18/12/2026) : fichiers allégés, placement au fond des cases (jamais au centre, où se pose le pion),
// rien autour du plateau sans l'accord d'Hervé (le torii n'apparaît qu'en essai), outils de géométrie.
import { test } from 'vitest';
import assert from 'node:assert';
import { statSync, readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { natureBoard } from '../src/ui/nature3d';
import { toWorld } from '../src/ui/hexmath';
import { OBJETS, PINS, PINS_RONDS, PINS_TOUS_SENS, pinsDe, PIN_ROT, isPin, ROCHES, ROCHES_NUES, isRoche, rocheTaille, nearestInk, trim, toFloat, moussu, stoneOf, stoneTone, fromBaked, type Baked, type ObjetKey } from '../src/ui/objets3d';
import { forme, modele } from '../src/ui/decorfin';
import { INK } from '../src/ui/estampe3d';

/** Fichier du modèle détaillé d'un objet du jeu. */
const detail = (k: ObjetKey) => JSON.parse(readFileSync('src/assets/decor/' + modele(k) + '.json', 'utf8')) as Parameters<typeof forme>[0];

test('objets : les cinq fichiers sont là, légers (moins de 600 Ko chacun), au format préparé que le jeu publié sait servir', () => {
  const files = readdirSync('src/assets/objets');
  assert.ok(!files.some(f => f.endsWith('.glb')), 'aucun .glb : refusé à la mise en ligne');
  for (const k of OBJETS) {
    assert.ok(files.includes(k + '.json'), k); assert.ok(statSync('src/assets/objets/' + k + '.json').size < 600_000, k + ' trop lourd');
    const d = JSON.parse(readFileSync('src/assets/objets/' + k + '.json', 'utf8')) as Baked;
    assert.strictEqual(d.v, 1); assert.ok(!JSON.stringify(d).includes('data:'), 'aucune adresse data: à charger');
    const g = fromBaked(d); g.computeBoundingBox(); const bb = g.boundingBox!;
    assert.ok(Math.abs(bb.max.y - 1) < 0.02 && Math.abs(bb.min.y) < 0.02, k + ' : 1 de haut, posé à y = 0');
    assert.ok(Math.abs(bb.max.x + bb.min.x) < 0.05 && Math.abs(bb.max.z + bb.min.z) < 0.05, k + ' : centré');
    assert.ok(g.attributes.position.count % 3 === 0 && g.attributes.color.count === g.attributes.position.count);
    // une couleur par facette
    const c = g.attributes.color; for (let i = 0; i < c.count; i += 3) { assert.ok(c.getX(i) === c.getX(i + 2) && c.getY(i) === c.getY(i + 1)); if (i > 3000) break; }
  }
});

test('bambouseraie fluide : bambous et fougères restent légers (15,8 ms mesurées par Hervé, 22/12/2026 : trop juste)', () => {
  const facettes = (k: ObjetKey) => fromBaked(JSON.parse(readFileSync('src/assets/objets/' + k + '.json', 'utf8')) as Baked).attributes.position.count / 3;
  for (const [k, max] of [['bambou-loin', 8_000], ['bambou', 13_000], ['fougere', 12_000], ['fougere-petite', 2_700]] as const) assert.ok(facettes(k) <= max, `${k} : ${facettes(k)} facettes, ${max} au plus`);
  // sous-bois du plateau : le 23/12/2026, ses petites fougères prises en version entière alourdissaient le plateau de 45 %
  S.setSize(5, 'allonge'); const terrain = S.makeTerrain(42, true), bams = S.CELLS.filter(c => terrain[c.q + ',' + c.r] === 'bambou').length;
  const n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, objets: true }).poses.filter(p => p.k.startsWith('fougere')).reduce((s, p) => s + facettes(p.k), 0);
  assert.ok(bams > 0 && n / bams <= 35_000, `fougères : ${Math.round(n / bams)} facettes par case de forêt, 35 000 au plus`);
});

test('cinq pins (Hervé, 19, 22 et 23/12/2026) : formes en volume, toutes sur le plateau, trois sortes au plus par bataille', () => {
  assert.deepStrictEqual(PINS, ['pin', 'pin2', 'pin3', 'matsu', 'pinroche']);
  const tirages = new Set<string>();
  for (let g = 0; g < 60; g++) { const l = pinsDe(g); tirages.add([...l].sort().join()); assert.strictEqual(new Set(l).size, 3); assert.ok(l.some(k => PINS_RONDS.includes(k)), 'ni matsu ni pin sur rocher'); }
  assert.ok(tirages.size >= 9, 'bois variés : ' + tirages.size);
  for (const k of PINS) { // décors détaillés (22/12/2026) : de vrais arbres en volume, à la place des trois pins plats
    const [w, , d] = detail(k).size; assert.ok(Math.min(w, d) / Math.max(w, d) > 0.45, k + ' : plat');
    if (PINS_TOUS_SENS.includes(k)) assert.ok(Math.min(w, d) / Math.max(w, d) > 0.9, k + ' : posé dans tous les sens, il doit être aussi épais que large');
    if (k === 'pinroche') assert.ok(Math.min(w, d) / Math.max(w, d) > 0.7, 'pinroche : presque aussi épais que large, même sans son rocher');
  }
  // toutes les sortes apparaissent sur le plateau (sur quelques graines)
  S.setSize(5, 'allonge'); const seen = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 42, 2026]) { const terrain = S.makeTerrain(seed, true), l = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx: 1.2, objets: true }).poses.filter(p => isPin(p.k) && terrain[p.front!] === 'colline').map(p => p.k); assert.ok(new Set(l).size <= 3, 'trop de sortes sur les collines'); l.forEach(k => seen.add(k)); }
  assert.strictEqual(seen.size, 5, 'les cinq pins : ' + [...seen]);
}, 20000); // lit et décode trois gros fichiers : plus de 5 s sur une machine d'intégration chargée par les autres tests en parallèle

test('rochers sans mousse (Hervé, 18/12/2026) : dressé, dalle, petite falaise', () => {
  assert.deepStrictEqual(ROCHES_NUES, ['dresse', 'dalle', 'falaise']);
  for (const k of ROCHES_NUES) {
    const n = forme(detail(k)).index!.count / 3; assert.ok(n > 2000 && n < 12000, k + ' : assez de facettes pour la forme, pas trop pour le PC');
  }
  // formes : dalle plus large que haute, rocher dressé plus haut que large
  const size = (k: ObjetKey) => detail(k).size;
  assert.ok(size('dalle')[0] > 2.5, 'dalle plate'); assert.ok(size('dresse')[0] < 0.7, 'rocher dressé');
  // emprise au sol voisine pour les quatre sortes (aucune ne déborde de sa place sur la colline)
  for (const k of ROCHES) for (const a of [0, 1]) { const t = rocheTaille(k, a, 1, 1), w = t.h * size(k)[0] * t.sx; assert.ok(w > 0.3 && w < 2, k + ' emprise ' + w.toFixed(2)); }
});

for (const seed of [1, 42, 2026]) test(`objets (graine ${seed}) : posés au fond des collines et des forêts, loin du centre des cases`, () => {
  S.setSize(5, 'allonge');
  const terrain = S.makeTerrain(seed, true), cells = S.CELLS.slice();
  const off = natureBoard({ cells, terrain, zone: S.zoneOf, sx: 1.2 }), on = natureBoard({ cells, terrain, zone: S.zoneOf, sx: 1.2, objets: true });
  assert.strictEqual(off.poses.length, 0, 'sans objets : tout dessiné par le code');
  const hills = cells.filter(c => terrain[c.q + ',' + c.r] === 'colline').length, bams = cells.filter(c => terrain[c.q + ',' + c.r] === 'bambou').length;
  // pins des collines ; ceux de la forêt (Hervé, 23/12/2026) ont leur propre test (foret.test.ts)
  const pins = on.poses.filter(p => isPin(p.k) && terrain[p.front!] === 'colline'), rocks = on.poses.filter(p => isRoche(p.k));
  assert.ok(pins.length <= hills && (hills < 3 || pins.length >= 1), 'un pin sur la plupart des collines, pas toutes');
  assert.ok(rocks.length >= hills * 2, 'au moins deux amas de rochers par colline');
  // variété (remarque d'Hervé le 18/12/2026 : trop répétitif) : tailles et étirements différents
  const sig = (p: { h: number; sx?: number }) => p.h.toFixed(2) + '/' + (p.sx || 1).toFixed(2);
  assert.ok(new Set(rocks.map(sig)).size === rocks.length, 'chaque amas de rochers a sa forme');
  // rochers sans mousse d'Hervé (18/12/2026) : les quatre sortes mêlées, jamais deux pareilles sur une même colline
  if (rocks.length >= 4) assert.ok(new Set(rocks.map(p => p.k)).size >= 3, 'au moins trois sortes de rochers mêlées');
  if (pins.length > 1) assert.ok(new Set(pins.map(sig)).size === pins.length, 'chaque pin a sa forme');
  // pins plats (Hervé, 19/12/2026) : toujours face large vers la caméra (rotation proche de 0 ou d'un demi-tour), jamais par la tranche
  for (const p of pins.filter(p => !PINS_TOUS_SENS.includes(p.k as never))) { const a = ((p.rot % Math.PI) + Math.PI) % Math.PI, d = Math.min(a, Math.PI - a); assert.ok(d <= PIN_ROT + 1e-9, `pin ${p.k} vu par la tranche (${d.toFixed(2)} rad)`); }
  assert.strictEqual(on.poses.filter(p => p.k === 'bambou').length, bams * 2, 'deux touffes de bambous basses par forêt');
  for (const p of on.poses.filter(p => p.k !== 'torii' && p.k !== 'lanterne')) {
    const near = cells.map(c => { const w = toWorld(c.q, c.r); return { d: Math.hypot((p.x - w.x * 1.2) / 1.2, p.z - w.z), z: w.z }; }).sort((a, b) => a.d - b.d)[0];
    assert.ok(near.d > 0.5, `${p.k} trop près du centre d'une case (${near.d.toFixed(2)})`);
    // devant : plantes au ras du sol, et (sous-bois choisi par Hervé, 23/12/2026) cailloux et branche couchée, encore plus bas, à la cheville des pions
    const ras = (p.h < 0.25 && ['fougere', 'fougere-petite', 'buisson'].includes(p.k)) || (p.h < 0.15 && ['pierres-petit', 'tronc'].includes(p.k));
    assert.ok(p.z < near.z || ras, `${p.k} devant le pion (côté caméra)`);
    if (isRoche(p.k)) continue; // gros rochers des montagnes : ancrés sous toute leur emprise, règle plus stricte dans montagnes.test.ts
    const gy = on.height(p.x, p.z); assert.ok(p.y <= gy + 0.05 && p.y > gy - 0.1 - 0.35 * p.h, `${p.k} posé sur le sol (ou un peu enfoncé)`);
  }
});

test('objets : un seul torii, derrière le plateau au milieu ; deux lanternes dans chaque zone de départ (Hervé, 18/12/2026)', () => {
  S.setSize(5, 'allonge');
  for (const seed of [1, 42, 2026]) {
    const terrain = S.makeTerrain(seed, true), cells = S.CELLS.slice(), n = natureBoard({ cells, terrain, zone: S.zoneOf, objets: true });
    const t = n.poses.filter(p => p.k === 'torii'); assert.strictEqual(t.length, 1, 'un seul torii');
    const zs = cells.map(c => toWorld(c.q, c.r).z), xs = cells.map(c => toWorld(c.q, c.r).x);
    assert.ok(t[0].z < Math.min(...zs) - 1, 'torii hors des cases, au fond'); assert.ok(Math.abs(t[0].x - (Math.min(...xs) + Math.max(...xs)) / 2) < 0.5, 'torii au milieu');
    const l = n.poses.filter(p => p.k === 'lanterne'); assert.strictEqual(l.length, 4, 'deux lanternes par zone');
    for (const p of l) { const c = cells.map(c => ({ c, d: Math.hypot(p.x - toWorld(c.q, c.r).x, p.z - toWorld(c.q, c.r).z) })).sort((a, b) => a.d - b.d)[0];
      assert.ok(S.zoneOf(c.c.q, c.c.r) !== -1, 'lanterne dans une zone de départ'); assert.ok(c.d > 0.5, 'lanterne loin du centre de la case'); }
    assert.strictEqual(natureBoard({ cells, terrain, zone: S.zoneOf }).poses.length, 0);
  }
}, 20000); // construit six paysages complets (roche des collines comprise) : 6 s sur la machine d'intégration GitHub, au-delà des 5 s par défaut

test('objets : peinture estampe = couleurs de la palette ; socle retiré ; attributs compressés recopiés sans écrêtage', () => {
  assert.strictEqual(nearestInk(new THREE.Color(INK.moss)).getHex(), INK.moss);
  assert.strictEqual(nearestInk(new THREE.Color(0xc23a2a)).getHex(), 0x9a3b2c, 'rouge du torii');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 1], 3));
  assert.strictEqual(trim(g, 0.03).attributes.position.count, 3, 'triangle du socle retiré, l\'autre gardé');
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Int16Array([32767, 0, -32767]), 3, true));
  const f = toFloat(q); f.scale(3, 3, 3); assert.ok(Math.abs(f.attributes.position.getX(0) - 3) < 1e-3, 'mise à l\'échelle après décompression');
});

test('objets : objets modélisés par défaut (peinture « estampe », choix d\'Hervé le 18/12/2026)', async () => {
  const { peinture } = await import('../src/ui/objets3d');
  assert.strictEqual(peinture(), 'estampe');
});

test('objets : peu de mousse (remarque d\'Hervé le 18/12/2026) ; aiguilles du pin gardées', () => {
  let kept = 0; for (let i = 0; i < 300; i += 3) if (!moussu('rochers', 0.5, 0.95, i)) kept++;
  assert.ok(kept > 0 && kept < 60, 'un peu de mousse sur le dessus seulement : ' + kept + '/100');
  for (let i = 0; i < 30; i += 3) assert.ok(moussu('rochers', 0.5, 0.3, i), 'pas de mousse sur les flancs');
  assert.ok(!moussu('pin', 0.7, 0.2, 0), 'aiguilles du pin vertes'); assert.ok(moussu('pin', 0.1, 0.9, 0), 'mousse du rocher du pin en pierre');
  for (const ny of [-0.5, 0.2, 0.95]) { const t = stoneTone(ny, 0.4, 7); assert.ok(Math.abs(t.r - t.g) < 0.05 && Math.abs(t.g - t.b) < 0.05, 'pierre grise'); }
  assert.ok(stoneTone(0.95, 0.4, 0).r > stoneTone(-0.5, 0.4, 0).r, 'dessus plus clair que les flancs');
  const s = stoneOf(new THREE.Color(INK.moss)); assert.ok(Math.abs(s.r - s.g) < 0.05 && Math.abs(s.g - s.b) < 0.05, 'ton de pierre gris');
});

test('fougères d\'un vert plus vif et plus clair que les bambous (Hervé, 20/12/2026)', async () => {
  const { fromBaked, raviver } = await import('../src/ui/objets3d');
  const { readFileSync } = await import('node:fs');
  const moy = (key: 'fougere' | 'bambou', vif: boolean) => {
    const g = fromBaked(JSON.parse(readFileSync(`src/assets/objets/${key}.json`, 'utf8')));
    if (vif) raviver(key, g);
    const c = g.getAttribute('color'), k = new THREE.Color(), h = { h: 0, s: 0, l: 0 }; let s = 0, l = 0, n = 0;
    for (let i = 0; i < c.count; i++) { k.setRGB(c.getX(i), c.getY(i), c.getZ(i)).getHSL(h); if (h.h > 0.15 && h.h < 0.45 && h.s > 0.08) { s += h.s; l += h.l; n++; } }
    return { s: s / n, l: l / n, n };
  };
  const avant = moy('fougere', false), apres = moy('fougere', true), bambou = moy('bambou', true);
  assert.ok(apres.n > 1000, 'fougère sans vert');
  assert.ok(apres.s > avant.s * 1.3 && apres.l > avant.l + 0.08, 'fougère pas plus vive ni plus claire');
  assert.ok(apres.s > bambou.s + 0.1 && apres.l > bambou.l + 0.05, 'fougère encore proche du vert des bambous');
});
