/* Allège une partie de pin (pins.py) : <base>.pos/.nor/.idx -> <base>-f.idx et <base>-f.ref (sommets gardés). usage : allege-pins.mjs <base> <facettes> [1 = silhouette seulement] */
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const [base, but, gros] = process.argv.slice(2), lire = (x, T) => { const b = readFileSync(base + x); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const pos = lire('.pos', Float32Array), nor = lire('.nor', Float32Array), idx = lire('.idx', Uint32Array);
const [r, e] = gros ? S.simplifySloppy(idx, pos, 3, null, but * 3, 1) : S.simplifyWithAttributes(idx, pos, 3, nor, 3, [0.05, 0.05, 0.05], null, but * 3, 0.2, ['Prune', 'Permissive']);
const place = new Map(), ref = [], out = new Uint32Array(r.length);
r.forEach((v, i) => { if (!place.has(v)) { place.set(v, ref.length); ref.push(v); } out[i] = place.get(v); });
writeFileSync(base + '-f.idx', Buffer.from(out.buffer)); writeFileSync(base + '-f.ref', Buffer.from(Uint32Array.from(ref).buffer));
console.log(base.split('/').pop(), idx.length / 3, '->', out.length / 3, 'écart', e.toFixed(4));
