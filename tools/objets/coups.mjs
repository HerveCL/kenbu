/* Kenbu – gestes des coups décisifs (src/ui/coupDecisif.ts), tirés de paires Mixamo choisies avec Hervé le 26/12/2026.
   node tools/objets/coups.mjs <dossier gestes-mixamo> : écrit src/assets/coups/coups.json.
   Les .fbx ne vont jamais dans le dépôt (redistribution interdite) : ils restent dans les fichiers du projet,
   kenbu/sources/figurines-animees/gestes-mixamo/. Ici, seulement les images utiles, sans figurine : pour chaque os, la rotation
   par rapport à la pose de repos. Le jeu les applique à n'importe quelle figurine à pied, d'après sa propre pose de repos. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import * as T from 'three';
globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({}) };
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');

const DIR = process.argv[2]; if (!DIR) { console.error('dossier des gestes Mixamo ?'); process.exit(1); }
const FPS = 30, cote = c => [c + 'Shoulder', c + 'Arm', c + 'ForeArm', c + 'Hand', c + 'UpLeg', c + 'Leg', c + 'Foot', c + 'ToeBase'];
const OS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...cote('Left'), ...cote('Right')];
/** Os suivant : il donne la direction de l'os au repos. */
const SUITE = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head' };
for (const c of ['Left', 'Right']) Object.assign(SUITE, { [c + 'Shoulder']: c + 'Arm', [c + 'Arm']: c + 'ForeArm', [c + 'ForeArm']: c + 'Hand', [c + 'Hand']: c + 'HandMiddle1', [c + 'UpLeg']: c + 'Leg', [c + 'Leg']: c + 'Foot', [c + 'Foot']: c + 'ToeBase' });
/** Fichier, nom dans le jeu, secondes gardées, en miroir (la victime du kanabō tournait le dos : inversée, les deux hommes se font face). */
const GESTES = [
  ['coup-final-katana/duel-gagnant', 'duelA', 3.4, 7.5], ['coup-final-katana/duel-perdant', 'duelV', 3.4, 7.5],
  ['coup-final-kanabo/attaquant', 'kanaboA', 1.1, 4.8], ['coup-final-kanabo/victime', 'kanaboV', 1.1, 4.8, true],
  ['coup-final-katana/chute-arriere', 'chute', 0, 2.4],
  // variations (Hervé, 26/12/2026 : ne pas toujours voir les mêmes) : un coup seul, accordé à une chute par le jeu
  ['coups-varies/sabre-puissant', 'puissant', 0.3, 1.8], ['coups-varies/sabre-descendant', 'descendant', 0, 1.2], ['coups-varies/sabre-bas', 'bas', 0.1, 1.5],
  ['coups-varies/sabre-genou', 'genou', 0, 1], ['coups-varies/sabre-estoc', 'estoc', 0.1, 1.9, true],
  ['coups-varies/lourd-tour', 'tour', 0.2, 1.9], ['coups-varies/lourd-balayage', 'balayage', 0.1, 1.6],
  ['coups-varies/chute-gauche', 'chuteG', 0, 2.6], ['coups-varies/chute-droite', 'chuteD', 0, 2.7], ['coups-varies/chute-face', 'chuteF', 0, 2.8], ['coups-varies/chute-projete', 'chuteP', 0, 1.35],
];
const wp = x => x.getWorldPosition(new T.Vector3()), wq = x => x.getWorldQuaternion(new T.Quaternion());
const autre = k => k.replace(/^(Left|Right)/, c => (c === 'Left' ? 'Right' : 'Left'));
const b64 = a => Buffer.from(Int16Array.from(a).buffer).toString('base64');
const sortie = { fps: FPS, os: OS, gestes: {} };
for (const [f, nom, de, a, miroir] of GESTES) {
  const b = readFileSync(`${DIR}/${f}.fbx`), o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); o.updateMatrixWorld(true);
  const S = {}; o.traverse(x => { if (x.isBone) S[x.name.replace(/^mixamorig:?/, '')] ??= x; });
  const repos = Object.fromEntries(OS.map(k => [k, wq(S[k]).invert()])), hs = wp(S.Hips).y;
  const dirs = Object.fromEntries(OS.filter(k => S[SUITE[k]]).map(k => [k, wp(S[SUITE[k]]).sub(wp(S[k])).normalize().toArray().map(v => +v.toFixed(4))]));
  const mix = new T.AnimationMixer(o), clip = o.animations[0]; mix.clipAction(clip).play();
  const i0 = Math.round(de * FPS), i1 = Math.min(Math.round(a * FPS), Math.floor(clip.duration * FPS)), q = [], h = [];
  for (let i = i0; i <= i1; i++) {
    mix.setTime(Math.min(clip.duration - 1e-4, i / FPS)); o.updateMatrixWorld(true);
    for (const k of OS) { const s = miroir ? autre(k) : k, d = wq(S[s]).multiply(repos[s]); if (miroir) d.set(d.x, -d.y, -d.z, d.w); q.push(...d.toArray().map(v => Math.round(v * 32767))); }
    const p = wp(S.Hips).divideScalar(hs); h.push(...[miroir ? -p.x : p.x, p.y, p.z].map(v => Math.round(Math.max(-3.99, Math.min(3.99, v)) * 8192)));
  }
  sortie.gestes[nom] = { t0: i0 / FPS, n: i1 - i0 + 1, dirs, q: b64(q), h: b64(h) };
  console.log(nom, i1 - i0 + 1, 'images');
}
// Galop du cheval (Meshy, « Running » ; Hervé, 26/12/2026 : les deux scènes du cavalier se ressemblaient) : les deux chevaux ont le même squelette, tourné comme
// les axes du corps au repos ; on garde la rotation des pattes, du bassin et du corps. Os nommés sans leur numéro, qui change d'un cheval à l'autre.
{
  const b = readFileSync(`${DIR}/../cheval-hishi/Meshy_AI_Saddled_Horse_Rigged_20261221_animate (2).glb`), nj = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + nj)), o = 28 + nj, N = 12;
  const lire = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], d = o + (v.byteOffset || 0) + (a.byteOffset || 0); return Float32Array.from({ length: a.count * n }, (_, k) => b.readFloatLE(d + k * 4)); };
  const a = j.animations.find(x => x.name === 'Running'), os = {}; let duree = 0;
  for (const c of a.channels) {
    const nom = j.nodes[c.target.node].name.replace(/_\d+$/, '').replace(/[^A-Za-z]/g, ''); if (c.target.path !== 'rotation' || !/^(front|rear|clavicle|hips$|root$)/.test(nom)) continue;
    const s = a.samplers[c.sampler], t = lire(s.input), v = lire(s.output), f = new T.QuaternionKeyframeTrack('x', t, v).createInterpolant(); duree = Math.max(duree, t.at(-1));
    os[nom] = b64(Array.from({ length: N }, (_, k) => [...f.evaluate(t.at(-1) * k / N)].map(x => Math.round(x * 32767))).flat());
  }
  sortie.galop = { n: N, os }; console.log('galop', duree.toFixed(2), 's', Object.keys(os).length, 'os');
}
mkdirSync('src/assets/coups', { recursive: true }); writeFileSync('src/assets/coups/coups.json', JSON.stringify(sortie));
