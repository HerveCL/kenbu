// Allures du cheval (Hervé, 26/12/2026 : marche et galop « très bizarres ») : sabots posés qui ne glissent pas, genoux qui plient, ordre des posers, arrêt pieds au sol.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildAnimFigure, foulee, prepareAnim, type AnimRole, type BakedAnim } from '../src/ui/anim3d';
import { Monture } from '../src/ui/coupDecisif';

const lire = (f: string) => prepareAnim(f, JSON.parse(readFileSync(`src/assets/figurines-anim/${f}.json`, 'utf8')) as BakedAnim, null);
const PATTES = ['rearToeL', 'rearToeR', 'frontToeL', 'frontToeR'], net = (n: string) => n.replace(/_\d+$/, '').replace(/[^A-Za-z]/g, '');
/** Bouts de sabot (avant, haut) et pli des genoux pendant une foulée. */
function filmer(f: string, role: AnimRole, N = 64) {
  const af = lire(f), root = new THREE.Group(), bones = af.data.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); return o; });
  af.data.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i])); const mx = new THREE.AnimationMixer(root); mx.clipAction(af.clips[role]!).play();
  const bouts = PATTES.map(p => bones.find(b => net(b.name) === p)!), P = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const images = Array.from({ length: N }, (_, i) => { mx.setTime(af.clips[role]!.duration * i / N); root.updateMatrixWorld(true); return bouts.map(b => { const boulet = b.parent!.parent!, genou = boulet.parent!, coude = genou.parent!; return { p: P(b), pli: P(coude).sub(P(genou)).angleTo(P(boulet).sub(P(genou))) }; }); });
  return { images, L: foulee(af, role) / N };
}
const CHEVAUX = ['cheval-hishi', 'cheval-hishi-hd', 'cheval-mitsuboshi', 'cheval-mitsuboshi-hd'];

describe('allures du cheval', () => {
  for (const f of CHEVAUX) for (const [role, min] of [['walk', 0.3], ['galop', 0.2]] as const) it(`${f}, ${role} : chaque sabot se pose à plat et recule d'autant que le cheval avance ; il plie genoux et jarrets`, () => {
    const { images, L } = filmer(f, role), N = images.length;
    PATTES.forEach((_, j) => {
      const y = images.map(x => x[j].p.y), bas = Math.min(...y); expect(bas).toBeGreaterThan(-0.02); // pas sous le sol
      const pose = images.map((x, i) => Math.abs(images[(i + 1) % N][j].p.z - x[j].p.z + L) < L * 0.2 && x[j].p.y < 0.05); // il tient le sol
      expect(pose.filter(Boolean).length / N).toBeGreaterThan(min);
      expect(Math.max(...y) - bas).toBeGreaterThan(0.12); // avant : 6 à 10 cm, le cheval traînait les pieds
      const plis = images.map(x => x[j].pli); expect(Math.max(...plis) - Math.min(...plis)).toBeGreaterThan(0.75);
    });
  });
  it('le trot pose les pattes en diagonale, le galop les pose l\'une après l\'autre', () => {
    const poser = (role: AnimRole) => { const { images, L } = filmer('cheval-hishi', role), N = images.length; return PATTES.map((_, j) => { const p = images.map((x, i) => Math.abs(images[(i + 1) % N][j].p.z - x[j].p.z + L) < L * 0.2 && x[j].p.y < 0.05); return p.findIndex((v, i) => v && !p[(i + N - 1) % N] && p[(i + 3) % N]) / N; }); };
    const ecart = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b)), [gl, gr, gal, gar] = poser('walk');
    expect(ecart(gl, gar)).toBeLessThan(0.06); expect(ecart(gr, gal)).toBeLessThan(0.06); expect(ecart(gl, gr)).toBeGreaterThan(0.4);
    const g = poser('galop'); for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) expect(ecart(g[a], g[b])).toBeGreaterThan(0.06);
  });
  for (const plateau of [false, true]) it(`${plateau ? 'plateau, au galop' : 'arène, au trot'} : parti et arrêté les pieds au sol, quelle que soit la distance`, () => {
    const af = { ...lire('cavalier-hishi'), horse: lire('cheval-hishi') }, o = buildAnimFigure(af, { type: 'cavalier', owner: 0, weapon: 'katana', radius: 0.4, lines: 2, lacquer: 0, top: 0, plateau }), ctl = o.userData.anim;
    const pieds: THREE.Object3D[] = []; o.traverse((b: THREE.Object3D) => { if (PATTES.includes(net(b.name))) pieds.push(b); });
    let t = 1000; for (const L of [1.15, 2.1, 3.5, 4.2, 6.3]) { ctl.loop(plateau ? 'walk' : 'prudent'); for (const k of [0, 0.5, 1]) { ctl.avancer(L * k, L); for (let i = 0; i < 8; i++) ctl.update(t += 50); } o.updateMatrixWorld(true);
      const poses = pieds.filter(p => p.getWorldPosition(new THREE.Vector3()).y < 0.06).length; expect(poses).toBeGreaterThanOrEqual(2); ctl.loop('idle'); for (let i = 0; i < 10; i++) ctl.update(t += 50); }
  });
  it('la scène du galop retrouve tous les os du cheval, dans les deux clans', () => {
    for (const c of ['hishi', 'mitsuboshi']) {
      const af = { ...lire('cavalier-' + c), horse: lire('cheval-' + c) }, o = buildAnimFigure(af, { type: 'cavalier', owner: 0, weapon: 'katana', radius: 0.4, lines: 2, lacquer: 0, top: 0 }), m = new Monture(o, af.horse.clips.galop);
      expect(m.complet).toBe(true); const pied = (): THREE.Vector3 => { let p: THREE.Object3D | null = null; o.traverse(b => { if (net(b.name) === 'frontToeR') p = b; }); o.updateMatrixWorld(true); return p!.getWorldPosition(new THREE.Vector3()); };
      m.galoper(0.2); const a = pied(); m.rendre(); m.galoper(0.55); expect(a.distanceTo(pied())).toBeGreaterThan(0.3); m.rendre();
    }
  });
});
