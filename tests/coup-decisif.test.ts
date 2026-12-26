import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import DONNEES from '../src/assets/coups/coups.json';
import { BRAS, bruitsDe, decisif, dureeDe, etatA, genreDe, Monture, Pantin, plansDe, SCENES, scenesDe, tirer, type Genre, type Scene } from '../src/ui/coupDecisif';
import type { UnitType } from '../src/engine/board';
import { PRISE_CAVALIER } from '../src/ui/anim3d';

const h = (id: number, owner: 0 | 1, type: UnitType) => ({ id, owner, type });
const GENRES: Genre[] = ['duel', 'kanabo', 'fleche', 'bref', 'cheval'], TOUTES = Object.keys(SCENES) as Scene[];

/** Un petit homme en croix, os renommés comme Mixamo, bras tournés autrement que l'original. */
const homme = () => {
  const P: [string, string, number[]][] = [['Hips', '', [0, 1, 0]], ['Spine', 'Hips', [0, 0.1, 0]], ['Spine1', 'Spine', [0, 0.1, 0]], ['Spine2', 'Spine1', [0, 0.1, 0]], ['Neck', 'Spine2', [0, 0.15, 0]], ['Head', 'Neck', [0, 0.1, 0]]];
  for (const [c, s] of [['Left', 1], ['Right', -1]] as const) P.push([c + 'Shoulder', 'Spine2', [0.05 * s, 0.1, 0]], [c + 'Arm', c + 'Shoulder', [0.12 * s, 0, 0]], [c + 'ForeArm', c + 'Arm', [0.2 * s, -0.15, 0]], [c + 'Hand', c + 'ForeArm', [0.2 * s, -0.1, 0]], [c + 'UpLeg', 'Hips', [0.1 * s, -0.05, 0]], [c + 'Leg', c + 'UpLeg', [0, -0.42, 0]], [c + 'Foot', c + 'Leg', [0, -0.43, 0]], [c + 'ToeBase', c + 'Foot', [0, -0.08, 0.12]]);
  const os = new Map<string, THREE.Bone>(), racine = new THREE.Group(), corps = new THREE.Group(); corps.name = 'corps'; racine.add(corps);
  const bones = P.map(([n, p, t]) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(t); (os.get(p) || corps).add(b); os.set(n, b); return { n, p: P.findIndex(x => x[0] === p), t, r: [0, 0, 0, 1], s: [1, 1, 1] }; });
  return { racine, os, pantin: new Pantin(racine, { data: { bones } } as never) };
};

describe('coup décisif : quand', () => {
  const moi = h(1, 0, 'soldat');
  it('dernier ennemi du combat', () => {
    expect(decisif({ frappeur: moi, blesses: 0, morts: [h(9, 1, 'soldat')], restants: [moi] })?.id).toBe(9);
    expect(decisif({ frappeur: moi, blesses: 0, morts: [h(9, 1, 'soldat')], restants: [moi, h(8, 1, 'soldat')] })).toBeNull();
  });
  it('un chef, dans un camp comme dans l\'autre', () => {
    expect(decisif({ frappeur: moi, blesses: 0, morts: [h(9, 1, 'roi')], restants: [moi, h(8, 1, 'soldat')] })?.id).toBe(9);
    expect(decisif({ frappeur: h(8, 1, 'monomi'), blesses: 0, morts: [h(2, 0, 'roi')], restants: [h(8, 1, 'monomi')] })?.id).toBe(2);
  });
  it('jamais pour mon dernier fantassin, un coup double, ou une mort sans coup', () => {
    expect(decisif({ frappeur: h(8, 1, 'roi'), blesses: 0, morts: [h(2, 0, 'soldat')], restants: [h(8, 1, 'roi')] })).toBeNull();
    expect(decisif({ frappeur: moi, blesses: 1, morts: [h(9, 1, 'roi')], restants: [moi] })).toBeNull();
    expect(decisif({ frappeur: moi, blesses: 0, morts: [h(9, 1, 'roi'), h(8, 1, 'soldat')], restants: [moi] })).toBeNull();
    expect(decisif({ frappeur: null, blesses: 0, morts: [h(9, 1, 'roi')], restants: [] })).toBeNull();
  });
});

describe('coup décisif : scènes', () => {
  it('l\'éclaireur frappe vite et de face, le cavalier a ses scènes à cheval', () => {
    expect(genreDe({ type: 'monomi', weapon: 'wakizashi' }, { type: 'roi' })).toBe('bref');
    expect(genreDe({ type: 'soldat', weapon: 'katana' }, { type: 'cavalier' })).toBe('bref');
    expect(genreDe({ type: 'cavalier', weapon: 'kanabo' }, { type: 'roi' })).toBe('cheval');
    expect(genreDe({ type: 'roi', weapon: 'nodachi' }, { type: 'soldat' })).toBe('duel');
    expect(genreDe({ type: 'hatamoto', weapon: 'kanabo' }, { type: 'soldat' })).toBe('kanabo');
    expect(genreDe({ type: 'monomi', weapon: 'yumi' }, { type: 'soldat' })).toBe('fleche');
    expect(genreDe({ type: 'roi', weapon: 'yumi' }, { type: 'soldat' }, false)).toBe('bref');
  });
  it('durent environ 5 s, part et finit sur la vue du jeu, une seule estampe', () => {
    for (const g of TOUTES) for (const D of [1.15, 4]) {
      const p = plansDe(g, D), d = dureeDe(p); expect(d).toBeGreaterThan(4000); expect(d).toBeLessThan(6000);
      expect(etatA(p, 0).e.jeu).toBe(0); expect(etatA(p, d).e.jeu).toBeCloseTo(0); expect(p.filter(x => x.nom === 'estampe').length).toBe(1);
    }
  });
  it('le vent s\'arrête dans l\'estampe et ne dépasse jamais sa vitesse', () => {
    for (const g of TOUTES) { const p = plansDe(g, 2.5); for (let t = 0; t < dureeDe(p); t += 25) { const { nom, e } = etatA(p, t); expect(e.vent).toBeLessThanOrEqual(1); if (nom === 'estampe') expect(e.vent).toBe(0); } }
  });
  it('l\'action ne revient pas en arrière (un raccord d\'une image au plus), et reste dans les gestes préparés', () => {
    const G = DONNEES.gestes, fin = (n: keyof typeof G) => G[n].t0 + G[n].n / DONNEES.fps;
    for (const g of TOUTES) { let a = -1; const p = plansDe(g, 2.5); for (let t = 0; t < dureeDe(p); t += 25) { const x = etatA(p, t).e.a; if (x === undefined) continue; expect(x).toBeGreaterThanOrEqual(a - 0.05); a = x; } const l = SCENES[g] as { libre?: { geste: keyof typeof G; T: number }; chute?: keyof typeof G };
      if (g === 'duel') expect(a).toBeLessThanOrEqual(fin('duelA')); if (g === 'kanabo') expect(a).toBeLessThanOrEqual(fin('kanaboA')); if (l.libre) expect(a).toBeLessThanOrEqual(fin(l.libre.geste) + 0.001);
      if (l.chute) expect(Math.max(...p.map(x => x.f(1, x.ms / 1000).b ?? 0))).toBeLessThanOrEqual(fin(l.chute) + 0.001); }
  });
  it('le coup s\'entend au moment où l\'image se fige', () => {
    for (const g of TOUTES) { const p = plansDe(g, 4), b = bruitsDe(g, p, SCENES[g].genre === 'fleche' ? 'yumi' : SCENES[g].genre === 'kanabo' ? 'kanabo' : 'katana', 'soldat'); let t = 0; for (const x of p) { if (x.nom === 'estampe') break; t += x.ms; } expect(b.some(x => Math.abs(x.dans - t) <= 140)).toBe(true); expect(Math.max(...b.map(x => x.dans))).toBeLessThan(dureeDe(p)); }
  });
});

describe('coup décisif : jamais toujours la même scène (Hervé, 26/12/2026)', () => {
  it('plusieurs scènes pour chaque genre', () => { expect(GENRES.map(g => scenesDe(g).length)).toEqual([6, 4, 3, 2, 2]); });
  it('les deux scènes du cavalier ne se ressemblent pas (Hervé, 26/12/2026 : de face et de côté étaient les mêmes)', () => {
    const [g, c] = (['galop', 'cabre'] as const).map(s => plansDe(s, 1.15)), max = (p: typeof g, k: 'va' | 'cabre') => Math.max(...p.map(x => x.f(1, 0)[k] ?? 0));
    expect(max(g, 'va')).toBeGreaterThan(2); expect(max(g, 'cabre')).toBe(0); expect(max(c, 'cabre')).toBeGreaterThan(0.8); expect(max(c, 'va')).toBe(0);
  });
  it('estocade : frappée de la main qui tient le sabre, la lame reste plantée avant la chute (Hervé, 26/12/2026 : on ne la voyait pas)', () => {
    const p = plansDe('estoc', 1.15), noms = p.map(x => x.nom); expect(noms.indexOf('plante')).toBe(noms.indexOf('estampe') + 1); expect(p.find(x => x.nom === 'plante')!.ms).toBeGreaterThanOrEqual(800);
    const { racine, os, pantin } = homme(), avant = (t: number, n: string) => { pantin.appliquer(pantin.pose('estoc', t), pantin.hanches('estoc', t)[1]); racine.updateMatrixWorld(true); return os.get(n)!.getWorldPosition(new THREE.Vector3()).z - os.get('Hips')!.getWorldPosition(new THREE.Vector3()).z; };
    expect(avant(1.06, 'RightHand')).toBeGreaterThan(avant(1.06, 'LeftHand') + 0.2); expect(avant(1.06, 'RightHand')).toBeGreaterThan(avant(0.6, 'RightHand') + 0.3);
  });
  it('jamais deux fois de suite la même, et toutes finissent par passer', () => {
    let n = 1; const hasard = () => (n = n * 16807 % 2147483647) / 2147483647;
    for (const g of GENRES) { const vues: string[] = []; for (let i = 0; i < 60; i++) { const s = tirer(g, vues, undefined, hasard); expect(SCENES[s].genre).toBe(g); expect(s).not.toBe(vues.at(-1)); vues.push(s); } expect(new Set(vues).size).toBe(scenesDe(g).length); }
  });
  it('une scène qui ne tient pas sur ce terrain est écartée, sauf s\'il n\'en reste aucune', () => {
    for (let i = 0; i < 10; i++) expect(tirer('duel', [], s => s === 'genou', () => i / 10)).toBe('genou');
    expect(tirer('duel', ['genou'], s => s === 'genou')).toBeDefined(); expect(scenesDe('kanabo')).toContain(tirer('kanabo', [], () => false));
  });
  it('un enregistrement abîmé ne gêne pas', () => { expect(scenesDe('bref')).toContain(tirer('bref', ['nimporte', 'quoi'])); });
});

describe('gestes repris par les figurines', () => {
  it('debout en garde, il est droit ; à la fin de sa chute, il est couché', () => {
    const { racine, os, pantin } = homme(), haut = (n: string) => { racine.updateMatrixWorld(true); return os.get(n)!.getWorldPosition(new THREE.Vector3()).y; };
    pantin.appliquer(pantin.pose('duelV', 3.45), pantin.hanches('duelV', 3.45)[1]); expect(haut('Head')).toBeGreaterThan(1.2); expect(haut('LeftFoot')).toBeLessThan(0.35);
    pantin.appliquer(pantin.pose('chute', 2.3), pantin.hanches('chute', 2.3)[1]); expect(haut('Head')).toBeLessThan(0.5); expect(haut('Hips')).toBeLessThan(0.4);
  });
  it('à la fin de chaque chute, il est à terre', () => {
    for (const s of TOUTES) { const n = (SCENES[s] as { chute?: 'chute' }).chute; if (!n) continue; const { racine, os, pantin } = homme(), p = plansDe(s, 2.5), b = p.at(-1)!.f(0, 0).b!; pantin.appliquer(pantin.pose(n, b), pantin.hanches(n, b)[1]); racine.updateMatrixWorld(true); expect(os.get('Hips')!.getWorldPosition(new THREE.Vector3()).y).toBeLessThan(0.45); }
  });
});

// Hervé, 26/12/2026 : dans ses deux scènes, le cavalier ne tenait pas son sabre (poignée à côté du poing, lame du côté du petit doigt, poignet tordu)
describe('le cavalier tient son sabre', () => {
  const X = new THREE.Vector3(0, 0, 1), Z = new THREE.Vector3(-1, 0, 0);
  ['levé', 'au contact', 'derrière lui'].forEach((nom, n) => it('bras ' + nom, () => { const [m, l] = BRAS[n];
    const { racine, os } = homme(), main = os.get('RightHand')!, coude = os.get('RightForeArm')!, w = new THREE.Group(); w.position.copy(PRISE_CAVALIER.at); w.quaternion.copy(PRISE_CAVALIER.tenue); main.add(w);
    const q0 = w.quaternion.clone(), p0 = w.position.clone(), h0 = main.quaternion.clone(), mt = new Monture(racine); mt.sabrer(w, m, l, X, Z); racine.updateMatrixWorld(true);
    const dans = (v: THREE.Vector3) => v.applyQuaternion(w.quaternion), lame = dans(new THREE.Vector3(0, 1, 0)), monde = lame.clone().applyQuaternion(main.getWorldQuaternion(new THREE.Quaternion())), voulu = new THREE.Vector3().addScaledVector(X, l[0]).addScaledVector(Z, l[1]).setY(l[2]).normalize();
    expect(monde.dot(voulu)).toBeGreaterThan(0.999); // la lame va où la scène le demande
    expect(lame.x).toBeLessThan(-0.5); expect(lame.z).toBeGreaterThan(0.5); // côté pouce de cette main
    expect(dans(new THREE.Vector3(1, 0, 0)).y).toBeGreaterThan(0.9); // le tranchant du côté des doigts
    expect(w.position.y).toBeGreaterThan(0.13); // au creux des doigts, pas contre le poignet
    const doigts = new THREE.Vector3(0, 1, 0).applyQuaternion(main.getWorldQuaternion(new THREE.Quaternion())), bras = main.getWorldPosition(new THREE.Vector3()).sub(coude.getWorldPosition(new THREE.Vector3())).normalize();
    expect(THREE.MathUtils.radToDeg(doigts.angleTo(bras))).toBeLessThan(60); // poignet jamais cassé
    mt.rendre(); expect(w.quaternion.angleTo(q0)).toBeLessThan(1e-6); expect(w.position.distanceTo(p0)).toBeLessThan(1e-9); expect(main.quaternion.angleTo(h0)).toBeLessThan(1e-6); // après la scène, la prise du jeu revient
  }));
});
