/* Allège un modèle déjà dans le jeu (src/assets/decor/<nom>.json) sans repasser par l'original : garde la peinture et la silhouette.
   usage (npm i --no-save meshoptimizer d'abord) : node tools/objets/catalogue/reduire.mjs <nom> <facettes voulues> [erreur admise, 0.05] */
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const [nom, but, erreur = '0.05'] = process.argv.slice(2), f = `src/assets/decor/${nom}.json`, d = JSON.parse(readFileSync(f, 'utf8'));
const lire = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const ecrire = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const q = lire(d.pos, Int16Array), uv = lire(d.uv, Uint16Array), nor = lire(d.nor, Int8Array), idx = Uint32Array.from(lire(d.idx, d.big ? Uint32Array : Uint16Array)), n = q.length / 3;
const pos = Float32Array.from(q, (v, i) => v / 32767 * d.size[i % 3] / 2), att = new Float32Array(n * 5);
for (let i = 0; i < n; i++) att.set([uv[2 * i] / 65535, uv[2 * i + 1] / 65535, nor[3 * i] / 127, nor[3 * i + 1] / 127, nor[3 * i + 2] / 127], 5 * i);
const [r, e] = S.simplifyWithAttributes(idx, pos, 3, att, 5, [1, 1, 0.1, 0.1, 0.1], null, but * 3, +erreur, ['Permissive']);
const place = new Int32Array(n).fill(-1), garde = [], ix = r.map(v => place[v] < 0 ? (place[v] = garde.push(v) - 1) : place[v]);
const prendre = (a, k, T) => { const o = new T(garde.length * k); garde.forEach((v, i) => { for (let j = 0; j < k; j++) o[i * k + j] = a[v * k + j]; }); return o; };
const big = garde.length > 65535;
writeFileSync(f, JSON.stringify({ v: 2, size: d.size, big, pos: ecrire(prendre(q, 3, Int16Array)), uv: ecrire(prendre(uv, 2, Uint16Array)), nor: ecrire(prendre(nor, 3, Int8Array)), idx: ecrire(big ? ix : Uint16Array.from(ix)) }));
console.log(nom, idx.length / 3, '->', r.length / 3, 'facettes,', garde.length, 'sommets, écart', e.toFixed(3));
