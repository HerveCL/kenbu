// Figurines animées (ashigaru Meshy des deux clans, déposés par Hervé le 18/12/2026 ; daimyō retirés le 19/12/2026, Hervé les refait : nouveaux daimyō déposés le 19/12/2026) : fichiers légers, squelette, gestes, arme dans la main.
import { test } from 'vitest';
import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { prepareAnim, buildAnimFigure, animFiles, type BakedAnim, type AnimCtl } from '../src/ui/anim3d';
import { FIG_H } from '../src/ui/figurines3d';

const DIR = 'src/assets/figurines-anim/';
const all = readdirSync(DIR).filter(f => f.endsWith('.json'));
const files = all.filter(f => !f.endsWith('-hd.json'));
const fines = all.filter(f => f.endsWith('-hd.json'));
const load = (f: string) => prepareAnim(f.replace('.json', ''), JSON.parse(readFileSync(DIR + f, 'utf8')) as BakedAnim, null);
const opts = { type: 'roi' as const, owner: 0 as const, weapon: 'katana' as const, radius: 0.4, lines: 3, lacquer: 0xb3352a, top: 0x8F4536 };

test('figurines animées : nouveaux daimyō et ashigaru des deux clans, fichiers légers (moins de 700 Ko + texture), pas de .glb, gestes attendus', () => {
  assert.deepStrictEqual(files.sort(), ['roi-hishi.json', 'roi-mitsuboshi.json', 'soldat-hishi.json', 'soldat-mitsuboshi.json']);
  assert.ok(!readdirSync(DIR).some(f => f.endsWith('.glb')), 'aucun .glb : refusé à la mise en ligne');
  for (const f of files) {
    assert.ok(statSync(DIR + f).size < 700_000, f + ' trop lourd');
    assert.ok(statSync(DIR + f.replace('.json', '.webp')).size < 400_000, f + ' : texture trop lourde');
    const a = load(f);
    for (const r of ['idle', 'walk', 'attack', 'hit', 'death'] as const) assert.ok(a.clips[r] && a.clips[r]!.tracks.length > 10, f + ' : geste ' + r + ' manquant');
    assert.ok(a.data.bones.some(b => b.n === 'RightHand') && a.data.bones.some(b => b.n === 'LeftHand'), f + ' : mains');
  }
});

test("figurine animée : sur l'anneau du clan, même taille que les figurines fixes, arme dans la main droite (arc à gauche)", () => {
  for (const f of files) {
    const a = load(f), o = { ...opts, type: f.split('-')[0] as 'roi' }, g = buildAnimFigure(a, o);
    assert.ok(g.getObjectByName('anneau') && !g.getObjectByName('socle'));
    g.updateMatrixWorld(true);
    const box = new THREE.Box3(); const sk = g.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh; assert.ok(sk, 'pas de maillage animé');
    box.setFromObject(sk, true);
    assert.ok(Math.abs(box.max.y - FIG_H) < 0.25 && box.min.y > -0.1, f + ' : hauteur ' + box.min.y + '..' + box.max.y);
    assert.strictEqual(g.getObjectByName('arme')?.parent?.name, 'RightHand');
    assert.strictEqual(buildAnimFigure(a, { ...o, weapon: 'yumi' }).getObjectByName('arme')?.parent?.name, 'LeftHand');
    assert.ok(!buildAnimFigure(a, { ...o, weapon: undefined }).getObjectByName('arme'), 'arme cachée montrée');
  }
});

test('figurine animée : le coup se joue puis revient à l\'attente ; la mort reste à terre', () => {
  const a = load(files[0]), ctl = buildAnimFigure(a, opts).userData.anim as AnimCtl;
  let t = 1000; ctl.update(t);
  ctl.play('attack'); assert.strictEqual(ctl.now(), 'attack');
  for (let i = 0; i < 40; i++) { t += 50; ctl.update(t); }
  assert.strictEqual(ctl.now(), 'idle', 'pas revenu à l\'attente');
  ctl.loop('walk'); assert.strictEqual(ctl.now(), 'walk');
  ctl.play('death'); for (let i = 0; i < 80; i++) { t += 50; ctl.update(t); }
  assert.strictEqual(ctl.now(), 'death'); ctl.loop('idle'); assert.strictEqual(ctl.now(), 'death', 'un mort se relève');
  const hips = buildAnimFigure(a, opts).getObjectByName('Hips')!, dead = (ctl.mixer.getRoot() as THREE.Object3D).getObjectByName('Hips')!;
  assert.ok(dead.position.y < hips.position.y * 0.6, 'pas tombé à terre');
});

test("tir à l'arc : l'arc se redresse pendant le geste (le poing tendu des ashigaru le tenait à plat), puis reprend sa prise", () => {
  for (const f of files) {
    const a = load(f), g = buildAnimFigure(a, { ...opts, type: f.split('-')[0] as 'roi', weapon: 'yumi' }), ctl = g.userData.anim as AnimCtl, bow = g.getObjectByName('arme')!;
    assert.ok(a.clips.shoot, f + ' : pas de tir');
    const grip = bow.quaternion.clone(), axis = () => { g.updateMatrixWorld(true); return new THREE.Vector3(0, 1, 0).applyQuaternion(bow.getWorldQuaternion(new THREE.Quaternion())); };
    let t = 1000; ctl.update(t); ctl.play('shoot');
    let worst = 1; for (let i = 0; i < 16; i++) { t += 50; ctl.update(t); if (i > 4 && i < 18) worst = Math.min(worst, Math.abs(axis().y)); }
    assert.ok(worst > 0.9, f + " : arc pas debout pendant le tir (" + worst.toFixed(2) + ')');
    for (let i = 0; i < 40; i++) { t += 50; ctl.update(t); }
    assert.strictEqual(ctl.now(), 'idle'); assert.ok(bow.quaternion.angleTo(grip) < 1e-3, f + " : l'arc ne reprend pas sa prise");
  }
});

test("archer animé : le bras de l'arc tire sur le côté du corps, mesuré pour viser la cible (Hervé, 20/12/2026)", async () => {
  const { shootYaw } = await import('../src/ui/anim3d');
  for (const f of files) {
    const a = load(f), y = shootYaw(a);
    assert.ok(y > 0.8 && y < 1.6, f + ' : angle du bras de l\'arc ' + y);
    assert.strictEqual(buildAnimFigure(a, { ...opts, type: f.split('-')[0] as 'roi', weapon: 'yumi' }).userData.shootYaw, y);
  }
});

// Figurines fines (Hervé, 21/12/2026 : personnages 3D un peu faibles) : forme de l'original détaillé, poids du squelette recopiés.
test('figurines fines : plus de facettes, même squelette et mêmes gestes que la version animée, peinture 2048 et carte de relief, poids raisonnable', () => {
  assert.ok(fines.length >= 1, 'aucune figurine fine');
  for (const f of fines) {
    const base = f.replace('-hd.json', '.json');
    assert.ok(files.includes(base), f + ' : pas de version animée de départ');
    const a = load(f), b = load(base);
    assert.ok(a.geo.index!.count / 3 > 4 * b.geo.index!.count / 3, f + ' : pas plus fine');
    assert.deepStrictEqual(a.data.bones.map(x => x.n), b.data.bones.map(x => x.n), f + ' : squelette différent');
    assert.deepStrictEqual(Object.keys(a.clips).sort(), Object.keys(b.clips).sort(), f + ' : gestes différents');
    assert.ok(statSync(DIR + f).size < 2_400_000, f + ' trop lourd');
    for (const t of ['.webp', '-relief.webp']) assert.ok(statSync(DIR + f.replace('.json', t)).size < 1_200_000, f + ' : ' + t + ' trop lourd');
  }
});

test('figurine fine : elle suit le squelette comme la version animée (mêmes contours à chaque geste, rien ne reste en arrière)', () => {
  const box = (g: THREE.Object3D) => { g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(g.getObjectByProperty('isSkinnedMesh', true)!, true); };
  for (const f of fines) {
    const fa = buildAnimFigure(load(f), { ...opts, weapon: undefined }), fb = buildAnimFigure(load(f.replace('-hd.json', '.json')), { ...opts, weapon: undefined });
    const ca = fa.userData.anim as AnimCtl, cb = fb.userData.anim as AnimCtl;
    for (const role of ['attack', 'shoot', 'hit', 'death'] as const) {
      let t = 1000; ca.update(t); cb.update(t); ca.play(role); cb.play(role);
      for (let i = 0; i < 6; i++) {
        t += 120; ca.update(t); cb.update(t);
        const A = box(fa), B = box(fb), d = Math.max(A.min.distanceTo(B.min), A.max.distanceTo(B.max));
        assert.ok(d < 0.08, `${f} : ${role} ${i} : contour décalé de ${d.toFixed(3)}`);
      }
    }
  }
});

test('figurines fines : chargées à la place des anciennes, sauf avec ?fines=non', () => {
  const urls = all.map(f => '../assets/figurines-anim/' + f);
  const on = animFiles(urls, true), off = animFiles(urls, false);
  assert.deepStrictEqual(Object.keys(on).sort(), files.map(f => f.replace('.json', '')).sort());
  for (const f of fines) { const k = f.replace('-hd.json', ''); assert.ok(on[k].endsWith(f)); assert.ok(off[k].endsWith(k + '.json')); }
});
