// Saisons et décors détaillés (Hervé, 22/12/2026) : décor seulement, aucune règle ne change.
import { afterEach, test } from 'vitest';
import assert from 'node:assert';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { aLucioles, herbesDeSaison, NEIGE, poserSaison, pousse, saisonOn, saisonPartie, SAISONS, setSaison, solDeSaison, TERRES } from '../src/ui/saisons';
import { feuillage, forme, modele } from '../src/ui/decorfin';
import { natureArena, natureBoard } from '../src/ui/nature3d';
import { OBJETS, type Pose } from '../src/ui/objets3d';
import * as THREE from 'three';
import * as S from '../src/engine/board';

afterEach(() => setSaison('ete'));
const lire = (n: string) => JSON.parse(readFileSync('src/assets/decor/' + n + '.json', 'utf8'));

test('été par défaut : sols et herbes du jeu, pas de neige', () => {
  assert.strictEqual(saisonOn(), 'ete'); assert.strictEqual(NEIGE.value, 0);
  assert.strictEqual(solDeSaison('peint-prairie'), 'peint-prairie'); assert.deepStrictEqual(herbesDeSaison([1, 2]), [1, 2]); assert.ok(pousse('fougere'));
});

test('hiver : neige, sols enneigés, ni fougères ni iris ; chaque sol de saison existe', () => {
  setSaison('hiver'); assert.strictEqual(NEIGE.value, 1); assert.ok(!pousse('fougere') && !pousse('iris') && pousse('rochers'));
  assert.notDeepStrictEqual(herbesDeSaison([1]), [1]);
  for (const s of SAISONS) { setSaison(s); for (const n of ['peint-prairie', 'peint-roche', 'peint-feuilles', 'peint-vase']) assert.ok(existsSync(`src/assets/sols/${solDeSaison(n)}.webp`), solDeSaison(n)); }
  setSaison('ete'); assert.strictEqual(NEIGE.value, 0);
});

test('modèles détaillés : 1 de haut, posés à y = 0, centrés, avec leur peinture, et le dossier reste sous 11 Mo', () => {
  const f = readdirSync('src/assets/decor'); assert.ok(!f.some(x => x.endsWith('.glb')));
  assert.ok(f.reduce((t, x) => t + statSync('src/assets/decor/' + x).size, 0) < 11e6);
  for (const x of f.filter(x => x.endsWith('.json'))) {
    const n = x.slice(0, -5), g = forme(lire(n)); g.computeBoundingBox(); const b = g.boundingBox!;
    assert.ok(Math.abs(b.min.y) < 0.02 && Math.abs(b.max.y - 1) < 0.02, n); assert.ok(Math.abs(b.min.x + b.max.x) < 0.05 && Math.abs(b.min.z + b.max.z) < 0.05, n);
    assert.ok(f.includes(n.replace('-petit', '') + '.webp'), n + ' : peinture');
    assert.ok(g.index!.count / 3 < (n.endsWith('-petit') ? 3000 : 60000), n + ' : trop de facettes');
    // Colline à 12 ms sur le PC d'Hervé (22/12/2026) : les pins des coins comptaient 40 000 à 59 000 facettes, minuscules à l'écran
    if (['pin', 'cedre', 'pinhaut', 'saule'].includes(n)) assert.ok(g.index!.count / 3 <= 25000, n + ' : trop lourd pour la Colline');
  }
});

test('feuillage : bouquets autour des branches, jamais au ras du sol', () => {
  const g = feuillage(forme(lire('arbre'))), p = g.attributes.position; assert.ok(p.count > 2000 && p.count < 120000, String(p.count));
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) > 0.2);
});

test('arènes, en toute saison : arbres et pierres détaillés posés hors des cases, tous avec un modèle', () => {
  for (const s of SAISONS) for (const t of ['plaine', 'colline', 'bambou', 'riziere'] as const) {
    setSaison(s);
    const out = natureArena(6, 8, t, { style: 'dalles' }), poses = out.userData.poses as Pose[];
    for (const p of poses.filter(p => ['arbre', 'saule', 'pin', 'pin2', 'pin3'].includes(p.k) || p.k.endsWith('-petit'))) {
      assert.ok(modele(p.k), p.k); assert.ok(Math.abs(p.x) > 3 || Math.abs(p.z) > 4, `${s} ${t} ${p.k} sur les cases`);
    }
    if (t === 'colline') assert.ok(poses.some(p => p.k.endsWith('-petit')));
  }
});

test('saison d\'une partie simple : la même à chaque reprise, les quatre sortent à peu près autant', () => {
  const n: Record<string, number> = {}; for (let g = 1; g <= 2000; g++) { assert.strictEqual(saisonPartie(g), saisonPartie(g)); n[saisonPartie(g)] = (n[saisonPartie(g)] || 0) + 1; }
  for (const s of SAISONS) assert.ok(n[s] > 350, s + ' ' + n[s]);
  assert.deepStrictEqual(SAISONS.filter(s => { setSaison(s); return aLucioles(); }), ['printemps', 'ete']);
  poserSaison('automne'); assert.strictEqual(saisonOn(), 'automne');
});

test('plateau : la prairie change de couleur à chaque saison, la neige est claire, ni iris ni fougères en hiver, mêmes places qu\'en été', () => {
  S.setSize(5, 'allonge'); const terrain = S.makeTerrain(42, true), cells = S.CELLS.slice(), vus = new Set<string>();
  const moyenne = () => { const n = natureBoard({ cells, terrain, zone: S.zoneOf, sx: 1.2, objets: true }), c = (n.group.getObjectByName('natureGround') as THREE.Mesh).geometry.attributes.color; let t = 0, k = 0;
    for (let i = 0; i < c.count; i += 7) { t += c.getX(i) + c.getY(i) + c.getZ(i); k += 3; } return { clair: t / k, poses: n.poses.filter(p => pousse(p.k)) }; };
  const vu = Object.fromEntries(SAISONS.map(s => { setSaison(s); const m = moyenne(); vus.add(m.clair.toFixed(4)); return [s, m]; }));
  assert.strictEqual(vus.size, 4); assert.ok(vu.hiver.clair > vu.ete.clair * 1.5, 'hiver : sol enneigé');
  assert.ok(!vu.hiver.poses.some(p => p.k === 'iris' || p.k === 'fougere'));
  const fixe = (l: Pose[]) => l.filter(p => p.k !== 'iris' && p.k !== 'fougere'); assert.deepStrictEqual(fixe(vu.hiver.poses), fixe(vu.ete.poses));
  assert.ok(!TERRES.ete, 'été : couleurs du jeu');
}, 20000);

test('chaque objet du plateau et des arènes a son fichier, en toute saison', () => {
  S.setSize(5, 'allonge'); const terrain = S.makeTerrain(42, true);
  for (const s of SAISONS) { setSaison(s); const l = [...natureBoard({ cells: S.CELLS.slice(), terrain, zone: S.zoneOf, sx: 1.2, objets: true }).poses];
    for (const t of ['plaine', 'colline', 'bambou', 'riziere'] as const) l.push(...natureArena(6, 8, t, { style: 'dalles' }).userData.poses as Pose[]);
    for (const k of new Set(l.map(p => p.k))) { const m = modele(k); assert.ok(m ? existsSync(`src/assets/decor/${m}.json`) : OBJETS.includes(k) && existsSync(`src/assets/objets/${k}.json`), s + ' : ' + k); } }
}, 30000);
