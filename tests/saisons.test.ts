// Saisons et décors détaillés (Hervé, 22/12/2026) : décor seulement, le jeu publié reste tel quel tant que l'essai n'est pas validé.
import { afterEach, test } from 'vitest';
import assert from 'node:assert';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { decorFin, herbesDeSaison, NEIGE, pousse, saisonOn, SAISONS, setSaison, solDeSaison } from '../src/ui/saisons';
import { feuillage, forme, modele } from '../src/ui/decorfin';
import { natureArena } from '../src/ui/nature3d';
import type { Pose } from '../src/ui/objets3d';

afterEach(() => setSaison('ete', false));
const lire = (n: string) => JSON.parse(readFileSync('src/assets/decor/' + n + '.json', 'utf8'));

test('par défaut, rien ne change : été, décors actuels, pas de neige', () => {
  assert.strictEqual(saisonOn(), 'ete'); assert.strictEqual(decorFin(), false); assert.strictEqual(NEIGE.value, 0);
  assert.strictEqual(solDeSaison('peint-prairie'), 'peint-prairie'); assert.deepStrictEqual(herbesDeSaison([1, 2]), [1, 2]); assert.ok(pousse('fougere'));
});

test('hiver : neige, sols enneigés, ni fougères ni iris ; chaque sol de saison existe', () => {
  setSaison('hiver', true); assert.strictEqual(NEIGE.value, 1); assert.ok(!pousse('fougere') && !pousse('iris') && pousse('rochers'));
  assert.notDeepStrictEqual(herbesDeSaison([1]), [1]);
  for (const s of SAISONS) { setSaison(s, true); for (const n of ['peint-prairie', 'peint-roche', 'peint-feuilles', 'peint-vase']) assert.ok(existsSync(`src/assets/sols/${solDeSaison(n)}.webp`), solDeSaison(n)); }
  setSaison('ete', true); assert.strictEqual(NEIGE.value, 0);
});

test('modèles détaillés : 1 de haut, posés à y = 0, centrés, avec leur peinture, et le dossier reste sous 14 Mo', () => {
  const f = readdirSync('src/assets/decor'); assert.ok(!f.some(x => x.endsWith('.glb')));
  assert.ok(f.reduce((t, x) => t + statSync('src/assets/decor/' + x).size, 0) < 14e6);
  for (const x of f.filter(x => x.endsWith('.json'))) {
    const n = x.slice(0, -5), g = forme(lire(n)); g.computeBoundingBox(); const b = g.boundingBox!;
    assert.ok(Math.abs(b.min.y) < 0.02 && Math.abs(b.max.y - 1) < 0.02, n); assert.ok(Math.abs(b.min.x + b.max.x) < 0.05 && Math.abs(b.min.z + b.max.z) < 0.05, n);
    assert.ok(f.includes(n.replace('-petit', '') + '.webp'), n + ' : peinture');
    assert.ok(g.index!.count / 3 < (n.endsWith('-petit') ? 3000 : 60000), n + ' : trop de facettes');
  }
});

test('feuillage : bouquets autour des branches, jamais au ras du sol', () => {
  const g = feuillage(forme(lire('arbre'))), p = g.attributes.position; assert.ok(p.count > 2000 && p.count < 120000, String(p.count));
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) > 0.2);
});

test('arènes, en toute saison : arbres et pierres détaillés posés hors des cases, tous avec un modèle', () => {
  for (const s of SAISONS) for (const t of ['plaine', 'colline', 'bambou', 'riziere'] as const) {
    setSaison(s, true);
    const out = natureArena(6, 8, t, { style: 'dalles' }), poses = out.userData.poses as Pose[];
    for (const p of poses.filter(p => ['arbre', 'saule', 'pin', 'pin2', 'pin3'].includes(p.k) || p.k.endsWith('-petit'))) {
      assert.ok(modele(p.k), p.k); assert.ok(Math.abs(p.x) > 3 || Math.abs(p.z) > 4, `${s} ${t} ${p.k} sur les cases`);
    }
    if (t === 'colline') assert.ok(poses.some(p => p.k.endsWith('-petit')));
  }
});
