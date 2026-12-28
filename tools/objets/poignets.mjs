// Rend ses poignets au hatamoto (Hervé, 28/12/2026 : sabres mal orientés). Son squelette Meshy, sans doigts, a perdu la rotation des mains :
// elles restaient dans le prolongement de l'avant-bras, et pendant le coup la lame partait derrière lui. Les mêmes gestes Mixamo, chez le
// taishō, ont cette rotation : on la recopie. À relancer après bake-anim.py ou hd.py. Usage : node tools/objets/poignets.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const DIR = 'src/assets/figurines-anim', GESTES = ['attack', 'death'], MAINS = ['LeftHand', 'RightHand'];
const lire = f => JSON.parse(readFileSync(`${DIR}/${f}.json`, 'utf8')), os = (d, n) => d.bones.findIndex(b => b.n === n);
const source = lire('roi-hishi');
for (const f of ['hatamoto-hishi', 'hatamoto-hishi-hd', 'hatamoto-mitsuboshi', 'hatamoto-mitsuboshi-hd']) {
  const d = lire(f), faits = [];
  for (const r of GESTES) {
    const de = source.clips[r], a = d.clips[r];
    if (de.name !== a.name || de.n !== a.n) throw new Error(`${f} ${r} : geste différent de celui du taishō (${de.name} ${de.n}, ${a.name} ${a.n})`);
    for (const m of MAINS) {
      const piste = de.tr.find(t => t.b === os(source, m) && t.k === 'r'); if (!piste) throw new Error(`taishō ${r} : pas de rotation pour ${m}`);
      const b = os(d, m); a.tr = [...a.tr.filter(t => t.b !== b || t.k !== 'r'), { ...piste, b }]; faits.push(r + ' ' + m);
    }
  }
  writeFileSync(`${DIR}/${f}.json`, JSON.stringify(d)); console.log(f, faits.join(', '));
}
