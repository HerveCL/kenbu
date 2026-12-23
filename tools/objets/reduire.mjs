/* Allège un objet peint « une couleur par facette » (src/assets/objets/<nom>.json) sans repasser par l'original Meshy.
   La forme est simplifiée, puis chaque facette restante reprend la couleur de la facette d'origine la plus proche.
   usage (npm i --no-save meshoptimizer d'abord) : node tools/objets/reduire.mjs <nom> <facettes voulues> <nom du résultat> [erreur admise, 0.05] */
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const [nom, but, sortie, erreur = '0.05'] = process.argv.slice(2), d = JSON.parse(readFileSync(`src/assets/objets/${nom}.json`, 'utf8'));
const lire = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const ecrire = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const q = lire(d.pos, Int16Array), col = lire(d.col, Uint8Array), idx = Uint32Array.from(lire(d.idx, d.big ? Uint32Array : Uint16Array));
const pos = Float32Array.from(q, (v, i) => v / 32767 * d.size[i % 3] / 2);
// sommets confondus réunis : sinon chaque couture serait un bord à garder
const vu = new Map(), uni = new Uint32Array(q.length / 3);
for (let i = 0; i < uni.length; i++) { const k = q[3 * i] + ',' + q[3 * i + 1] + ',' + q[3 * i + 2]; if (!vu.has(k)) vu.set(k, i); uni[i] = vu.get(k); }
const [r, e] = S.simplify(idx.map(v => uni[v]), pos, 3, but * 3, +erreur, ['Permissive']);
const milieu = (ix, t) => [0, 1, 2].map(j => (pos[3 * ix[3 * t] + j] + pos[3 * ix[3 * t + 1] + j] + pos[3 * ix[3 * t + 2] + j]) / 3);
// couleurs : facette d'origine la plus proche, cherchée dans une grille
const PAS = Math.max(...d.size) / 60, cle = p => p.map(v => Math.floor(v / PAS)).join(), grille = new Map();
for (let t = 0; t < idx.length / 3; t++) { const m = milieu(idx, t), k = cle(m); (grille.get(k) || grille.set(k, []).get(k)).push([m, t]); }
const couleurs = new Uint8Array(r.length);
for (let t = 0; t < r.length / 3; t++) {
  const m = milieu(r, t), c = m.map(v => Math.floor(v / PAS)); let bd = Infinity, bt = 0;
  for (let R = 1; R < 12 && bd === Infinity; R++) for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++)
    for (const [p, i] of grille.get([c[0] + x, c[1] + y, c[2] + z].join()) || []) { const h = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2; if (h < bd) { bd = h; bt = i; } }
  couleurs.set(col.subarray(3 * bt, 3 * bt + 3), 3 * t);
}
const place = new Int32Array(uni.length).fill(-1), garde = [], ix = r.map(v => place[v] < 0 ? (place[v] = garde.push(v) - 1) : place[v]);
const p2 = new Int16Array(garde.length * 3); garde.forEach((v, i) => p2.set(q.subarray(3 * v, 3 * v + 3), 3 * i));
// des pointes ont pu disparaître : même encombrement qu'avant (1 de haut, posé au sol, centré)
for (let a = 0; a < 3; a++) { const bornes = t => { let m = Infinity, M = -Infinity; for (let i = a; i < t.length; i += 3) { m = Math.min(m, t[i]); M = Math.max(M, t[i]); } return [m, M]; };
  const [m, M] = bornes(q), [n, N] = bornes(p2); for (let i = a; i < p2.length; i += 3) p2[i] = Math.round(m + (p2[i] - n) * (M - m) / (N - n)); }
const big = garde.length > 65535;
writeFileSync(`src/assets/objets/${sortie}.json`, JSON.stringify({ v: 1, size: d.size, pos: ecrire(p2), idx: ecrire(big ? ix : Uint16Array.from(ix)), big, col: ecrire(couleurs) }));
console.log(sortie, idx.length / 3, '->', r.length / 3, 'facettes, écart', e.toFixed(4));
