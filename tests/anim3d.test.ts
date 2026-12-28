// Figurines animées (ashigaru Meshy des deux clans, déposés par Hervé le 18/12/2026 ; daimyō retirés le 19/12/2026, Hervé les refait : nouveaux daimyō déposés le 19/12/2026) : fichiers légers, squelette, gestes, arme dans la main.
import { test } from 'vitest';
import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { prepareAnim, buildAnimFigure, animFiles, pairHorses, SADDLE, MOUNTED_H, outlineMat, RECUL, type BakedAnim, type AnimCtl } from '../src/ui/anim3d';
import { FIG_H, TRAIT, TRAIT_PLATEAU } from '../src/ui/figurines3d';

const DIR = 'src/assets/figurines-anim/';
const all = readdirSync(DIR).filter(f => f.endsWith('.json'));
const files = all.filter(f => !f.endsWith('-hd.json'));
const fines = all.filter(f => f.endsWith('-hd.json'));
// figurines à pied (daimyō, ashigaru) ; les cavaliers (cavalier + cheval, Hervé le 21/12/2026) ont leurs propres tests plus bas
const pieds = files.filter(f => /^(roi|soldat)-/.test(f)), finesPied = fines.filter(f => /^(roi|soldat)-/.test(f));
const load = (f: string) => prepareAnim(f.replace('.json', ''), JSON.parse(readFileSync(DIR + f, 'utf8')) as BakedAnim, null);
const opts = { type: 'roi' as const, owner: 0 as const, weapon: 'katana' as const, radius: 0.4, lines: 3, lacquer: 0xb3352a, top: 0x8F4536 };

test('figurines animées : nouveaux daimyō et ashigaru des deux clans, fichiers légers (moins de 700 Ko + texture), pas de .glb, gestes attendus', () => {
  assert.deepStrictEqual(pieds.sort(), ['roi-hishi.json', 'roi-mitsuboshi.json', 'soldat-hishi.json', 'soldat-mitsuboshi.json']);
  assert.ok(!readdirSync(DIR).some(f => f.endsWith('.glb')), 'aucun .glb : refusé à la mise en ligne');
  for (const f of pieds) {
    assert.ok(statSync(DIR + f).size < 700_000, f + ' trop lourd');
    assert.ok(statSync(DIR + f.replace('.json', '.webp')).size < 400_000, f + ' : texture trop lourde');
    const a = load(f);
    for (const r of ['idle', 'walk', 'attack', 'hit', 'death'] as const) assert.ok(a.clips[r] && a.clips[r]!.tracks.length > 10, f + ' : geste ' + r + ' manquant');
    assert.ok(a.data.bones.some(b => b.n === 'RightHand') && a.data.bones.some(b => b.n === 'LeftHand'), f + ' : mains');
  }
});

test("figurine animée : sur l'anneau du clan, même taille que les figurines fixes, arme dans la main droite (arc à gauche)", () => {
  for (const f of pieds) {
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
  const a = load(pieds[0]), ctl = buildAnimFigure(a, opts).userData.anim as AnimCtl;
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
  for (const f of [...pieds, ...files.filter(f => f.startsWith('cavalier-'))]) {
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

test("archer animé : tourné de l'angle mesuré, la flèche de la corde tendue vise la cible (Hervé, 20 et 24/12/2026)", async () => {
  const { shootYaw } = await import('../src/ui/anim3d');
  for (const f of [...pieds, ...files.filter(f => f.startsWith('cavalier-'))]) {
    const a = load(f), y = shootYaw(a), g = buildAnimFigure(a, { ...opts, type: f.split('-')[0] as 'roi', weapon: 'yumi' }), ctl = g.userData.anim as AnimCtl;
    assert.strictEqual(g.userData.shootYaw, y);
    g.rotation.y = -y; // la cible est droit devant, vers +z
    let t = 1000; ctl.update(t); ctl.play('shoot', 0, 900); for (; t < 1880; t += 20) ctl.update(t);
    g.updateMatrixWorld(true); const fl = g.getObjectByName('fleche')!, d = new THREE.Vector3(0, 0, 1).transformDirection(fl.matrixWorld);
    assert.ok(fl.visible, f + ' : pas de flèche sur la corde'); assert.ok(d.z > 0.97, f + ' : la flèche ne vise pas la cible ' + d.toArray().map(v => v.toFixed(2)));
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
  for (const f of finesPied) {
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

// Cavaliers (Hervé, 21/12/2026) : le cavalier (assis, gestes du haut du corps) et son cheval (attente, marche, pas en tournant)
// sont deux figurines animées réunies : le cavalier est assis sur la selle et suit le dos du cheval.
const cavaliers = files.filter(f => f.startsWith('cavalier-'));
const monte = (f: string, hd = false) => { const s = hd ? '-hd' : '', c = load(f.replace('.json', s + '.json')); c.horse = load(f.replace('cavalier-', 'cheval-').replace('.json', s + '.json')); return c; };
const cavOpts = { ...opts, type: 'cavalier' as const };

test('cavaliers : chaque cavalier a son cheval, fichiers légers, gestes attendus ; un cavalier sans cheval garde sa figurine fixe', () => {
  assert.ok(cavaliers.includes('cavalier-hishi.json'), 'pas de cavalier Hishi');
  assert.ok(cavaliers.includes('cavalier-mitsuboshi.json'), 'pas de cavalier Mitsuboshi');
  for (const f of cavaliers) {
    const h = f.replace('cavalier-', 'cheval-');
    assert.ok(files.includes(h), f + ' : pas de cheval');
    for (const x of [f, h]) { assert.ok(statSync(DIR + x).size < 700_000, x + ' trop lourd'); assert.ok(statSync(DIR + x.replace('.json', '.webp')).size < 400_000, x + ' : texture trop lourde'); }
    const c = load(f), ch = load(h);
    for (const r of ['idle', 'attack', 'shoot', 'hit'] as const) assert.ok(c.clips[r], f + ' : geste ' + r + ' manquant');
    for (const r of ['idle', 'walk', 'turnL', 'turnR', 'death'] as const) assert.ok(ch.clips[r], h + ' : ' + r + ' manquant');
    // assis : ni les jambes ni les hanches ne bougent (sinon il se lève de sa selle)
    for (const clip of Object.values(c.clips)) assert.ok(!clip!.tracks.some(t => /^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))\./.test(t.name)), f + ' : jambes animées dans ' + clip!.name);
    // demi-tour du cheval : seulement les pas, le jeu tourne la figurine lui-même
    for (const r of ['turnL', 'turnR'] as const) {
      const root = new THREE.Group(), af = ch, bones = af.data.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); return o; });
      af.data.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i]));
      const mx = new THREE.AnimationMixer(root); mx.clipAction(af.clips[r]!).play(); mx.setTime(af.clips[r]!.duration * 0.99);
      const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(bones.find(b => b.n === undefined || af.data.bones[bones.indexOf(b)].p < 0)!.quaternion);
      assert.ok(Math.abs(Math.atan2(fw.x, fw.z)) < 0.05, h + ' : ' + r + ' tourne encore le cheval');
    }
  }
  const lib = { 'cavalier-hishi': load('cavalier-hishi.json'), 'cheval-hishi': load('cheval-hishi.json'), 'cavalier-mitsuboshi': load('cavalier-hishi.json'), 'roi-hishi': load('roi-hishi.json') };
  const p = pairHorses(lib);
  assert.deepStrictEqual(Object.keys(p).sort(), ['cavalier-hishi', 'roi-hishi'], 'cavalier sans cheval animé, ou cheval seul');
  assert.ok(p['cavalier-hishi'].horse);
});

test('cavalier monté : un peu plus haut que les figurines à pied (Hervé, 21/12/2026), assis sur la selle, anneau ovale, arme dans sa main à sa taille', () => {
  const rnd = Math.random;
  const versPointe = (g: THREE.Object3D) => { const w = g.getObjectByName('arme')!, p0 = w.getWorldPosition(new THREE.Vector3()); return w.localToWorld(new THREE.Vector3(0, 1, 0)).sub(p0).normalize(); };
  for (const f of cavaliers) {
    Math.random = () => 0.3; // toujours le même instant de l'attente : tiré au hasard, l'essai échouait une fois de temps en temps
    const g = buildAnimFigure(monte(f), cavOpts); Math.random = rnd; g.updateMatrixWorld(true);
    const sk = [] as THREE.SkinnedMesh[]; g.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.Mesh).castShadow) sk.push(o as THREE.SkinnedMesh); });
    assert.strictEqual(sk.length, 2, 'cheval + cavalier');
    const box = g.getObjectByName('cavalier')!; assert.ok(box, 'pas de cavalier en selle');
    sk.sort((a, b) => (a.parent === box ? 1 : 0) - (b.parent === box ? 1 : 0)); // [cheval, cavalier]
    assert.ok(sk[1].parent === box && sk[0].parent !== box);
    const all = new THREE.Box3(); sk.forEach(m => all.union(new THREE.Box3().setFromObject(m, true)));
    assert.ok(MOUNTED_H > 1 && Math.abs(all.max.y - FIG_H * MOUNTED_H) < 0.25 && all.min.y > -0.1, f + ' : hauteur ' + all.min.y + '..' + all.max.y);
    const horse = new THREE.Box3().setFromObject(sk[0], true), rider = new THREE.Box3().setFromObject(sk[1], true);
    assert.ok(rider.min.y > horse.min.y + 0.3 * (horse.max.y - horse.min.y), f + ' : cavalier pas en selle (pieds au sol)');
    assert.ok(rider.max.y > horse.max.y, f + ' : la tête du cavalier ne dépasse pas celle du cheval');
    const hips = g.getObjectByName('Hips')!.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(hips.x) < 0.1 && hips.z > horse.min.z && hips.z < horse.max.z, f + ' : cavalier pas au-dessus du dos');
    assert.ok((g.getObjectByName('anneau')!.scale.z) > 1.2, 'anneau pas ovale sous le cheval');
    const w = g.getObjectByName('arme')!; assert.strictEqual(w.parent?.name, 'RightHand');
    assert.strictEqual(buildAnimFigure(monte(f), { ...cavOpts, weapon: 'yumi' }).getObjectByName('arme')?.parent?.name, 'LeftHand');
    // arme à l'échelle du cavalier (os en centimètres chez Meshy) : ni minuscule ni géante
    const wb = new THREE.Box3().setFromObject(w), len = wb.getSize(new THREE.Vector3()).length();
    assert.ok(len > 0.4 && len < 1.4, f + ' : katana long de ' + len.toFixed(2));
    assert.ok(w.getWorldPosition(new THREE.Vector3()).distanceTo(g.getObjectByName('RightHand')!.getWorldPosition(new THREE.Vector3())) < 0.15, 'arme loin de la main');
    // sabre pointe devant et relevé au repos (Hervé, 21/12/2026 : le cavalier Hishi tenait la lame vers l'arrière)
    const dir = versPointe(g);
    assert.ok(dir.z > 0.5 && dir.y > 0, f + ' : lame pas vers l\'avant ' + dir.toArray().map(v => v.toFixed(2)));
    // et à tout instant de l'attente, cavalier et cheval décalés l'un de l'autre : toujours devant et relevée
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      let n = 0; Math.random = () => (n++ ? j : i) / 6;
      const h = buildAnimFigure(monte(f), cavOpts); Math.random = rnd; h.updateMatrixWorld(true);
      const d = versPointe(h);
      assert.ok(d.z > 0.4 && d.y > 0, f + ' : lame pas vers l\'avant pendant l\'attente ' + d.toArray().map(v => v.toFixed(2)));
    }
    // à pleine main (Hervé, 26/12/2026 : il ne tenait pas son sabre, la poignée passait à côté du poing) : poignée au creux des doigts, lame côté pouce, tranchant vers les doigts
    assert.ok(w.position.y / w.position.length() > 0.9, f + " : poignée hors du creux des doigts");
    const lame = new THREE.Vector3(0, 1, 0).applyQuaternion(w.quaternion), fil = new THREE.Vector3(1, 0, 0).applyQuaternion(w.quaternion);
    assert.ok(lame.x < -0.5 && lame.z > 0.5, f + ' : lame du côté du petit doigt'); assert.ok(fil.y > 0.9, f + ' : tranchant à l\'envers');
    assert.ok(SADDLE.riderScale > 0.5 && SADDLE.riderScale < 1);
  }
});

test('cavalier monté : le cheval marche, le cavalier reste assis et frappe ; quelques pas quand il se tourne sur place', () => {
  for (const f of cavaliers) {
    const g = buildAnimFigure(monte(f), cavOpts), ctl = g.userData.anim as AnimCtl;
    const seat = () => { g.updateMatrixWorld(true); return g.getObjectByName('Hips')!.getWorldPosition(new THREE.Vector3()); };
    const leg = g.getObjectByName('LeftUpLeg')!, legQ = leg.quaternion.clone(), s0 = seat();
    let t = 1000; ctl.update(t);
    ctl.loop('walk'); assert.strictEqual(ctl.horse(), 'walk'); assert.strictEqual(ctl.now(), 'idle', 'le cavalier marche à cheval');
    let far = 0; for (let i = 0; i < 30; i++) { t += 50; ctl.update(t); far = Math.max(far, seat().distanceTo(s0)); }
    assert.ok(far > 0.002 && far < 0.25, f + ' : le cavalier ne suit pas le dos du cheval (' + far.toFixed(3) + ')');
    ctl.play('attack'); assert.strictEqual(ctl.now(), 'attack');
    for (let i = 0; i < 40; i++) { t += 50; ctl.update(t); assert.ok(leg.quaternion.angleTo(legQ) < 1e-6, 'jambes du cavalier qui bougent'); }
    assert.strictEqual(ctl.now(), 'idle'); assert.strictEqual(ctl.horse(), 'walk');
    ctl.loop('idle'); assert.strictEqual(ctl.horse(), 'idle');
    ctl.turn('L'); assert.strictEqual(ctl.horse(), 'turn'); assert.ok(ctl.update(t += 50), 'le demi-tour ne fait pas avancer l\'image');
    for (let i = 0; i < 40; i++) { t += 50; ctl.update(t); }
    assert.strictEqual(ctl.horse(), 'idle', 'le cheval ne revient pas à l\'attente');
    // mort (Hervé, 21/12/2026 : le cavalier se renversait seul) : le cheval tombe et emporte son cavalier, qui reste à terre
    const hips0 = seat().y, horseHips = () => { g.updateMatrixWorld(true); return g.getObjectByName('hips')!.getWorldPosition(new THREE.Vector3()).y; }, hh0 = horseHips();
    ctl.play('death'); assert.strictEqual(ctl.now(), 'death'); assert.ok(ctl.update(t += 50), 'la chute ne fait pas avancer l\'image');
    for (let i = 0; i < 80; i++) { t += 50; ctl.update(t); }
    assert.strictEqual(ctl.now(), 'death'); ctl.loop('walk'); ctl.turn('R'); assert.strictEqual(ctl.now(), 'death', 'un mort se relève');
    assert.ok(horseHips() < hh0 * 0.7, f + ' : le cheval ne tombe pas (' + hh0.toFixed(2) + ' -> ' + horseHips().toFixed(2) + ')');
    assert.ok(seat().y < hips0 * 0.75, f + ' : le cavalier reste en l\'air');
    assert.ok(!ctl.update(t += 50), 'la chute ne finit jamais');
  }
  // figurine à pied : pas de cheval, se tourner ne change rien
  const p = buildAnimFigure(load(pieds[0]), opts).userData.anim as AnimCtl; p.turn('R'); assert.strictEqual(p.horse(), null);
});

test('cavalier fin : il suit le squelette comme la version animée (mêmes contours à chaque geste)', () => {
  const box = (g: THREE.Object3D) => { g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.Mesh).castShadow) b.union(new THREE.Box3().setFromObject(o, true)); }); return b; };
  for (const f of cavaliers.filter(f => fines.includes(f.replace('.json', '-hd.json')))) {
    const rnd = Math.random; Math.random = () => 0.3; // même instant d'attente pour les deux (le cheval bouge la tête)
    const fa = buildAnimFigure(monte(f, true), { ...cavOpts, weapon: undefined }), fb = buildAnimFigure(monte(f), { ...cavOpts, weapon: undefined });
    Math.random = rnd;
    const ca = fa.userData.anim as AnimCtl, cb = fb.userData.anim as AnimCtl;
    for (const role of ['attack', 'shoot', 'hit', 'death'] as const) {
      let t = 1000; ca.update(t); cb.update(t); ca.play(role); cb.play(role);
      for (let i = 0; i < 6; i++) {
        t += 120; ca.update(t); cb.update(t);
        const A = box(fa), B = box(fb), d = Math.max(A.min.distanceTo(B.min), A.max.distanceTo(B.max));
        assert.ok(d < 0.12, `${f} : ${role} ${i} : contour décalé de ${d.toFixed(3)}`);
      }
    }
  }
});

test('trait fin (choix d’Hervé, 27/12/2026) : contour moitié moins épais qu’avant, reculé dans les plis, branché sur le dessin de three.js', () => {
  assert.strictEqual(TRAIT, 0.003); assert.ok(RECUL > 0);
  const sh = { vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: '', uniforms: {} };
  outlineMat(TRAIT).onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  assert.match(sh.vertexShader, /normalize\(objectNormal\) \* 0\.00300;/); assert.match(sh.vertexShader, /gl_Position\.z = recul\.z/);
});

test('deux traits (Hervé, 27/12/2026) : fin dans l’arène, deux fois plus épais et sans recul sur le plateau, cheval compris', () => {
  assert.strictEqual(TRAIT_PLATEAU, 0.006);
  const vu = (af: ReturnType<typeof load>, plateau: boolean) => {
    const out: string[] = [];
    buildAnimFigure(af, { ...opts, type: af.horse ? 'cavalier' : 'soldat', weapon: undefined, plateau }).traverse(o => {
      const m = (o as THREE.SkinnedMesh).material as THREE.Material | undefined; if (!(o as THREE.SkinnedMesh).isSkinnedMesh || m!.side !== THREE.BackSide) return;
      const sh = { vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: '', uniforms: {} };
      m!.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
      out.push([(Number(/objectNormal\) \* ([\d.]+);/.exec(sh.vertexShader)![1]) / (af.horse && out.length === 1 ? af.horse.H : af.H)).toFixed(3), /vec4\(0\., 0\., ([\d.]+), 0\.\)/.exec(sh.vertexShader)![1]].join(' '));
    });
    return out;
  };
  const pied = load(pieds[0]), cav = monte('cavalier-hishi.json');
  assert.deepStrictEqual(vu(pied, false), ['0.003 0.040']); assert.deepStrictEqual(vu(pied, true), ['0.006 0.000']);
  assert.deepStrictEqual(vu(cav, true), ['0.006 0.000', '0.006 0.000']); assert.deepStrictEqual(vu(cav, false), ['0.003 0.040', '0.003 0.040']);
});

/** Dans quel sens la lame fend-elle l'air ? Moyenne des passes rapides vers l'avant et vers le bas (ni l'armé, ni le retour), les plus fortes comptant plus :
 *  part de la vitesse du bout de la lame dirigée vers son tranchant (1 : tranchant devant, −1 : dos devant). */
function tranchantDevant(f: string, weapon: 'katana' | 'nodachi') {
  const fig = f.startsWith('cavalier-') ? pairHorses({ [f.replace('.json', '')]: load(f), [f.replace('.json', '').replace('cavalier', 'cheval')]: load(f.replace('cavalier', 'cheval')) })[f.replace('.json', '')]! : load(f); // le cavalier tient son sabre autrement une fois en selle
  const g = buildAnimFigure(fig, { ...opts, type: f.split('-')[0] as 'roi', weapon }), ctl = g.userData.anim as AnimCtl, arme = g.getObjectByName('arme')!;
  let t = 1000; ctl.update(t); ctl.play('attack'); const pas = 10, vues: { p: THREE.Vector3; fil: THREE.Vector3 }[] = [];
  while (ctl.now() === 'attack' && vues.length < 400) { t += pas; ctl.update(t); g.updateMatrixWorld(true); const q = arme.getWorldQuaternion(new THREE.Quaternion()); vues.push({ p: arme.localToWorld(new THREE.Vector3(0, 0.6, 0)), fil: new THREE.Vector3(1, 0, 0).applyQuaternion(q) }); }
  const v = vues.slice(1).map((b, i) => ({ d: b.p.clone().sub(vues[i].p), fil: b.fil })), force = (x: (typeof v)[0]) => x.d.z - x.d.y, max = Math.max(...v.map(force));
  const passes = v.filter(x => force(x) > max * 0.6);
  return passes.reduce((s, x) => s + force(x) * x.d.clone().normalize().dot(x.fil), 0) / passes.reduce((s, x) => s + force(x), 0);
}
test('katana et nodachi : le tranchant est tourné vers la cible quand le coup porte, pour toutes les figurines (Hervé, 28/12/2026 : tenus à l\'envers)', () => {
  const mal: string[] = [];
  for (const f of all.filter(f => !f.startsWith('cheval-'))) for (const w of ['katana', 'nodachi'] as const) { const k = tranchantDevant(f, w); if (k < 0.4) mal.push(`${f} ${w} ${k.toFixed(2)}`); }
  assert.deepStrictEqual(mal, []);
});
test('hatamoto : le poignet travaille pendant le coup (perdu dans son fichier Meshy, la lame partait derrière lui ; `tools/objets/poignets.mjs`)', () => {
  for (const f of all.filter(f => f.startsWith('hatamoto-'))) {
    const k = load(f).clips.attack!.tracks.find(t => t.name === 'RightHand.quaternion')!; assert.ok(k, f);
    const a = new THREE.Quaternion().fromArray(k.values as unknown as number[], 0); let max = 0;
    for (let i = 4; i < k.values.length; i += 4) max = Math.max(max, a.angleTo(new THREE.Quaternion().fromArray(k.values as unknown as number[], i)));
    assert.ok(max > 0.3, `${f} : poignet figé (${max.toFixed(2)})`);
  }
});
