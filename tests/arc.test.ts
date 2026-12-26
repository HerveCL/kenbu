// L'arc se tend et la flèche part (Hervé, 24/12/2026).
import { test } from 'vitest';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { pli, sansCorde, volMs, type Corde } from '../src/ui/arc3d';
import { fromBaked, type Baked } from '../src/ui/objets3d';
import { weaponMesh } from '../src/ui/figurines3d';
import { prepareAnim, buildAnimFigure, gesteTir, TIR, type AnimCtl, type BakedAnim } from '../src/ui/anim3d';

const arc = () => weaponMesh('yumi').userData.corde as Corde;

test("arc Meshy : la corde figée est retirée, le bois reste entier", () => {
  const g = fromBaked(JSON.parse(readFileSync('src/assets/armes3d/yumi.json', 'utf8')) as Baked), b = sansCorde(g), p = b.attributes.position;
  assert.ok(p.count < g.attributes.position.count && p.count > g.attributes.position.count * 0.7, 'trop ou trop peu retiré');
  let lo = 1, hi = 0, fil = 0; for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); if (p.getY(i) > 0.15 && p.getY(i) < 0.85 && p.getZ(i) < -0.045) fil++; }
  assert.ok(lo < 0.01 && hi > 0.99, 'bout du bois coupé'); assert.strictEqual(fil, 0, 'reste de corde');
});

test("la corde garde sa longueur : plus on tire, plus l'arc plie", () => {
  const { bouts: b, milieu } = arc(), z = b.haut.z; let avant = 0;
  assert.strictEqual(pli(b, milieu), 0);
  for (const d of [0.1, 0.2, 0.3, 0.42]) { const k = pli(b, new THREE.Vector3(0, 0.05, z - d)); assert.ok(k > avant && k < 1, `tirée de ${d} : pli ${k}`); avant = k; }
});

test("geste du tir : la corde se tend, reste tendue un instant, claque au départ de la flèche, puis l'arc revient au repos", () => {
  assert.ok(gesteTir(0, 900) === TIR.debut && gesteTir(900, 900) === 1 && gesteTir(1400, 900) === 1);
  for (let t = 10, a = 0; t <= 900; t += 10) { const b = gesteTir(t, 900); assert.ok(b >= a); a = b; }
  for (const f of ['roi-hishi', 'soldat-hishi', 'soldat-mitsuboshi', 'cavalier-mitsuboshi']) {
    const a = prepareAnim(f, JSON.parse(readFileSync(`src/assets/figurines-anim/${f}.json`, 'utf8')) as BakedAnim, null);
    const g = buildAnimFigure(a, { type: f.split('-')[0] as 'roi', owner: 0, weapon: 'yumi', radius: 0.4, lines: 3, lacquer: 0, top: 0 }), ctl = g.userData.anim as AnimCtl, co = g.getObjectByName('arme')!.userData.corde as Corde;
    let t = 1000; const va = (fin: number) => { for (; t < 1000 + fin; t += 20) ctl.update(t); };
    ctl.update(t); assert.ok(!co.fleche.visible && co.pli === 0, f + ' : corde tendue au repos'); ctl.play('shoot', 0, 900);
    va(100); assert.ok(!co.fleche.visible, f + ' : flèche avant que la main ne la prenne');
    va(560); const debut = co.pli; va(860); assert.ok(co.pli > debut && co.pli > 0.35, `${f} : arc pas tendu (${debut} puis ${co.pli})`); assert.ok(co.fleche.visible);
    va(960); assert.ok(!co.fleche.visible, f + ' : flèche restée sur la corde'); assert.ok(co.pli < 0.15, f + ' : corde pas lâchée ' + co.pli);
    va(2500); assert.strictEqual(ctl.now(), 'idle'); assert.strictEqual(co.pli, 0);
    ctl.play('shoot', 0, 900); const t1 = t; for (; t < t1 + 800; t += 20) ctl.update(t); ctl.play('death'); ctl.update(t += 20); assert.ok(!co.fleche.visible && co.pli === 0, f + ' : tué pendant le tir, il garde la corde tendue');
  }
});

test("l'éclaireur et le garde du corps tiennent l'arc debout, à l'arrêt, en marche et en garde", () => { // Hervé, 26/12/2026 : à plat contre la poitrine
  for (const f of ['monomi-hishi', 'monomi-mitsuboshi', 'hatamoto-hishi', 'hatamoto-mitsuboshi']) for (const r of ['idle', 'walk', 'prudent', 'garde'] as const) {
    const a = prepareAnim(f, JSON.parse(readFileSync(`src/assets/figurines-anim/${f}.json`, 'utf8')) as BakedAnim, null);
    const g = buildAnimFigure(a, { type: f.split('-')[0] as 'monomi', owner: 0, weapon: 'yumi', radius: 0.4, lines: 3, lacquer: 0, top: 0 }), ctl = g.userData.anim as AnimCtl, arme = g.getObjectByName('arme')!;
    ctl.loop(r);
    for (let t = 1000; t < 3500; t += 50) {
      if (t > 1000) ctl.update(t); g.updateMatrixWorld(true);
      const y = new THREE.Vector3(0, 1, 0).transformDirection(arme.matrixWorld), z = new THREE.Vector3(0, 0, 1).transformDirection(arme.matrixWorld);
      assert.ok(y.y > 0.85, `${f}, ${r} à ${t} : arc couché (${y.y.toFixed(2)})`); assert.ok(z.z > 0.7, `${f}, ${r} : corde du mauvais côté`);
    }
  }
});

test('vol de la flèche : un éclair, un peu plus long de loin', () => { assert.ok(volMs(2) < volMs(5) && volMs(1) > 80 && volMs(6) < 300); });
