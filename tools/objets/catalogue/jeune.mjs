/* Jeune arbre à partir d'un pin refait (src/assets/decor/<nom>.json) : même forme, moins de bouquets d'aiguilles mais plus grands, bois et cœur simplifiés.
   Pour les petits arbres du plateau, posés en nombre : trois fois moins de facettes que le grand.
   usage (npm i --no-save meshoptimizer d'abord) : node tools/objets/catalogue/jeune.mjs <nom> <nom du jeune> [un bouquet sur, 3.4] [agrandi de, 1.65] [facettes du bois et du cœur, 700]
   Arbres du dehors, loin ou tout petits (Hervé, 23/12/2026, « Un pays partout ») : node tools/objets/catalogue/jeune.mjs cedre cedre-loin 8 2.4 260 */
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const [nom, jeune, un = '3.4', grand = '1.65', bois = '700'] = process.argv.slice(2), d = JSON.parse(readFileSync(`src/assets/decor/${nom}.json`, 'utf8'));
const lire = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const ecrire = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const q = lire(d.pos, Int16Array), uv = lire(d.uv, Uint16Array), nor = lire(d.nor, Int8Array), col = lire(d.col, Uint8Array), idx = lire(d.idx, d.big ? Uint32Array : Uint16Array), n = q.length / 3;
const pos = Float32Array.from(q, (v, i) => (v / 32767 + (i % 3 === 1 ? 1 : 0)) * d.size[i % 3] / 2), sorte = i => Math.round(col[i * 4 + 3] / 127.5);
const tri = [[], [], []]; for (let t = 0; t < idx.length; t += 3) tri[sorte(idx[t])].push(idx[t], idx[t + 1], idx[t + 2]);
const alleger = (l, but) => [...S.simplify(Uint32Array.from(l), pos, 3, but * 3, 0.2, ['Permissive'])[0]];
const ix = [...alleger(tri[0], +bois), ...alleger(tri[1], +bois)];
for (let b = 0, reste = 0; b < tri[2].length; b += 12) { // un bouquet = 4 facettes autour de son milieu (5e point)
  reste += 1 / +un; if (reste < 1) continue; reste--;
  const m = tri[2][b + 2], pts = [...new Set(tri[2].slice(b, b + 12))]; for (const p of pts) if (p !== m) for (let k = 0; k < 3; k++) pos[p * 3 + k] = pos[m * 3 + k] + (pos[p * 3 + k] - pos[m * 3 + k]) * +grand;
  ix.push(...tri[2].slice(b, b + 12));
}
const place = new Int32Array(n).fill(-1), garde = [], id = Uint16Array.from(ix, v => place[v] < 0 ? (place[v] = garde.push(v) - 1) : place[v]);
const prendre = (a, k, T) => { const o = new T(garde.length * k); garde.forEach((v, i) => { for (let j = 0; j < k; j++) o[i * k + j] = a[v * k + j]; }); return o; };
const P = prendre(pos, 3, Float32Array); for (const k of [0, 2]) { let a = 1e9, b = -1e9; for (let i = k; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]); } for (let i = k; i < P.length; i += 3) P[i] -= (a + b) / 2; } // recentré
let h = 0, x = 0, z = 0; for (let i = 0; i < P.length; i += 3) { P[i + 1] = Math.max(0, P[i + 1]); h = Math.max(h, P[i + 1]); x = Math.max(x, Math.abs(P[i])); z = Math.max(z, Math.abs(P[i + 2])); }
const size = [2 * x / h, 1, 2 * z / h].map(v => +v.toFixed(4)), Q = Int16Array.from(P, (v, i) => Math.max(-32767, Math.min(32767, Math.round(((v / h) / (size[i % 3] / 2) - (i % 3 === 1 ? 1 : 0)) * 32767))));
writeFileSync(`src/assets/decor/${jeune}.json`, JSON.stringify({ v: 3, size, big: false, pos: ecrire(Q), uv: ecrire(prendre(uv, 2, Uint16Array)), nor: ecrire(prendre(nor, 3, Int8Array)), col: ecrire(prendre(col, 4, Uint8Array)), idx: ecrire(id) }));
console.log(jeune, idx.length / 3, '->', id.length / 3, 'facettes, taille', size);
