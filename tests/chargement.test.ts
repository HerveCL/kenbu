// Figurines en route (Hervé, 24/12/2026 : les anciens pions en bois s'affichaient pendant le chargement).
import { test } from 'vitest';
import assert from 'node:assert';
import * as THREE from 'three';
import { insister } from '../src/ui/charger';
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
