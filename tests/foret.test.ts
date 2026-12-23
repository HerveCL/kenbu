// Forêt mêlée à la place de la bambouseraie (choix A d'Hervé, 23/12/2026) : arène, obstacles variés, plateau, noms.
import { test } from 'vitest';
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import * as S from '../src/engine/board';
import { foret, natureBoard, obstacleForet, OBSTACLES_FORET } from '../src/ui/nature3d';
import type { Pose } from '../src/ui/objets3d';
import { modele } from '../src/ui/decorfin';
import { AR_CASE, toWorld } from '../src/ui/hexmath';

const taille = (k: string) => JSON.parse(readFileSync(modele(k) ? `src/assets/decor/${modele(k)}.json` : `src/assets/objets/${k}.json`, 'utf8')).size as number[];
const haut = (p: Pose) => ['pin2', 'pin3', 'arbre', 'bambou-loin'].includes(p.k);

test('forêt autour de l\'arène : plusieurs sortes d\'arbres et quelques bambous, jamais sur les cases ni devant, les mêmes quand on reprend le combat', () => {
  for (let v = 0; v < 200; v++) {
    const l = foret(4.6, 3, v); assert.deepStrictEqual(l, foret(4.6, 3, v));
    const n = (k: string) => l.filter(p => p.k === k).length;
    assert.ok(n('pin2') + n('pin3') + n('arbre') >= 14, `${v} : trop peu d'arbres`); for (const k of ['pin2', 'pin3', 'arbre', 'bambou-loin']) assert.ok(n(k) >= 1, `${v} : pas de ${k}`);
    assert.ok(n('bambou-loin') <= 12, 'les bambous ne dominent plus');
    for (const p of l) { assert.ok(Math.abs(p.x) > 4.6 || Math.abs(p.z) > 3, `${p.k} sur les cases`); if (haut(p)) assert.ok(p.z <= 2.4, `${p.k} devant les cases`); else assert.ok(p.h < 0.5, 'devant : plantes basses'); }
  }
});

test('obstacles de la forêt : deux souches, deux troncs couchés, rochers, bambous ; tous différents de leur voisin, à la taille de la case', () => {
  assert.strictEqual(new Set(OBSTACLES_FORET).size, 6);
  for (const k of ['souche', 'souche2', 'tronc', 'troncmousse', 'rochers', 'bambou']) assert.ok((OBSTACLES_FORET as readonly string[]).includes(k), k);
  for (let i = 0; i < 60; i++) {
    const t = (k: number) => ((i * 37 + k * 61) % 100) / 100, l = obstacleForet(i, 2, 1, t), gros = l.filter(p => p.k !== 'fougere');
    assert.strictEqual(gros[0].k, OBSTACLES_FORET[i % 6]); assert.notStrictEqual(gros[0].k, obstacleForet(i + 1, 2, 1, t)[0].k);
    for (const p of l) { assert.ok(existsSync(modele(p.k) ? `src/assets/decor/${modele(p.k)}.json` : `src/assets/objets/${p.k}.json`)); assert.ok(Math.hypot(p.x - 2, p.z - 1) < 0.5, 'dans sa case'); }
    if (gros.length === 1) { const s = taille(gros[0].k), large = Math.max(s[0], s[2]) * gros[0].h; assert.ok(large > 0.65 && large < AR_CASE * 1.15, `${gros[0].k} : ${large.toFixed(2)} de large`); }
    // les trois touffes de bambous étaient perdues depuis l'arène en hexagones : leur ligne était passée dans un commentaire
    else assert.ok(gros.length === 3 && gros.every(p => p.k === 'bambou'), 'trois touffes de bambous');
  }
});

test('forêt du plateau : arbres élancés et bambous bas au fond de la case, qui s\'effacent devant un pion ; rien de haut devant lui', () => {
  S.setSize(5, 'allonge'); const terrain = S.makeTerrain(42, true), n = natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx: 1.2, objets: true });
  const cases = S.CELLS.filter(c => terrain[S.key(c.q, c.r)] === 'bambou'); assert.ok(cases.length);
  for (const c of cases) { const l = n.poses.filter(p => p.front === S.key(c.q, c.r)), z = toWorld(c.q, c.r).z;
    assert.deepStrictEqual(l.map(p => p.k).sort(), ['bambou', 'bambou', 'pin2', 'pin3']); assert.ok(l.every(p => p.z < z - (p.k === 'bambou' ? 0 : 0.3)), 'arbre pas au fond de la case, bambou devant'); }
  assert.ok(!n.poses.some(p => p.k === 'arbre'), 'un arbre large cache le pion de la case derrière');
});

test('nom du terrain : « Forêt » partout, plus de bambouseraie dans les textes du jeu (règles inchangées)', () => {
  assert.strictEqual(S.TERRAINS.bambou.name, 'Forêt'); assert.strictEqual(S.TERRAINS.bambou.cost, 2);
  for (const f of ['src/main.ts', 'src/ui/campagne.ts', 'src/ui/terrainText.ts', 'src/engine/board.ts']) assert.ok(!/bambouseraie|Bambous/i.test(readFileSync(f, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), f);
});
