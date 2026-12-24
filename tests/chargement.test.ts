// Figurines en route (Hervé, 24/12/2026 : les anciens pions en bois s'affichaient pendant le chargement).
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import * as S from '../src/engine/board';
import { WMOVE } from '../src/engine/arena';
import { attendu, avancement, insister, recu } from '../src/ui/charger';
import { avancer, PHRASES, tropLong } from '../src/ui/chargement';
import { pionEnAttente } from '../src/ui/figurines3d';
import { animPart } from '../src/ui/vie3d';

test('un fichier qui échoue est redemandé jusqu\'à ce qu\'il arrive, de moins en moins souvent', async () => {
  let n = 0; const pauses: number[] = [];
  assert.strictEqual(await insister(async () => { if (++n < 8) throw new Error('coupure'); return 'ok'; }, async ms => { pauses.push(ms); }), 'ok');
  assert.strictEqual(pauses.length, 7); pauses.forEach((p, i) => assert.ok(!i || p >= pauses[i - 1]));
});

test('pion en attente : seulement une marque au sol, et un corps vide qui reçoit les mouvements', () => {
  for (const arene of [false, true]) {
    const g = pionEnAttente(0.3, 0x8f4536, arene), dessins: string[] = [];
    g.traverse(o => { if (o instanceof THREE.Mesh) dessins.push(o.name); });
    assert.deepStrictEqual(dessins, ['anneau']); assert.strictEqual(animPart(g)!.name, 'corps');
  }
});

test('écran de chargement : la part peinte avance avec ce qui est reçu, sans reculer ni sauter', () => {
  assert.strictEqual(avancement(), 0); attendu('a.json'); attendu('b.json'); assert.strictEqual(avancement(), 0);
  recu('a.json', 0.5); assert.strictEqual(avancement(), 0.25); recu('a.json'); recu('b.json', 3); assert.strictEqual(avancement(), 1);
  let p = 0; for (let i = 0; i < 60; i++) { const q = avancer(p, 0.6, 33); assert.ok(q >= p && q - p < 0.1); p = q; }
  assert.ok(p > 0.58 && p <= 0.6); assert.ok(avancer(p, 0.2, 33) >= p, 'un fichier redemandé ne fait pas reculer l\'encre');
});

test('écran de chargement : une connexion lente mais vivante va au bout, une connexion coupée ne bloque pas', () => {
  assert.ok(!tropLong(30000, 800)); assert.ok(tropLong(12000, 11000)); assert.ok(tropLong(46000, 0));
});

test('écran de chargement : les règles citées dans les phrases sont vraies', () => {
  const dit = (m: RegExp) => assert.ok(PHRASES.some(p => m.test(p)), String(m));
  dit(/katana.*une case de plus/); assert.strictEqual(WMOVE.katana, 1);
  dit(/wakizashi.*1 de Défense/); assert.strictEqual(S.WEAPONS.wakizashi.defMod, 1);
  dit(/cavalier.*marais.*deux points/); assert.strictEqual(S.moveCost('riziere', 'cavalier'), 2);
  for (const p of PHRASES) assert.ok(p.length < 90, p);
});
