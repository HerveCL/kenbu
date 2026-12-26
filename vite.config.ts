import { readdirSync, readFileSync, statSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// poids des figurines, pour que l'écran de chargement suive ce qui est vraiment reçu (src/ui/charger.ts)
const poids = Object.fromEntries(['figurines', 'figurines-anim'].flatMap(d => readdirSync('src/assets/' + d).filter(f => /\.(json|webp)$/.test(f)).map(f => [d + '/' + f, statSync(`src/assets/${d}/${f}`).size])));

/** Le jeu en ligne n'accepte que 512 fichiers (26/12/2026) : mieux vaut l'apprendre ici qu'au moment de publier. Au-delà, réunir de petites images en une planche (voir tools/armes/planches.py). */
const FICHIERS_MAX = 512;
let sortie = 'dist';
const compter = { name: 'compter-les-fichiers', apply: 'build' as const, configResolved(c: { build: { outDir: string } }) { sortie = c.build.outDir; }, closeBundle() { const n = readdirSync(sortie, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).length; if (n > FICHIERS_MAX) throw new Error(`${n} fichiers dans ${sortie}, ${FICHIERS_MAX} au plus en ligne`); } };
// licences des polices et de l'affichage 3D : elles doivent accompagner le jeu publié (26/12/2026) ; tests/licences.test.ts
const LICENCES = [['Faustina', 'src/assets/polices/LICENSE'], ['Shippori Mincho', 'src/assets/polices/LICENSE-shippori'], ['three.js', 'node_modules/three/LICENSE']];
// auteurs des bruitages et des décors, lus dans les listes tenues à jour à chaque ajout
const alpha = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
export const auteurs = {
  sons: alpha(readFileSync('tools/sons/licences.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split(';')[4].trim())),
  decors: alpha([...readFileSync('src/assets/decor/LISEZMOI.md', 'utf8').matchAll(/^\|[^|]+\|[^|]+\| ([^|]+) \| https:/gm)].map(m => m[1].trim())),
};
const textes = LICENCES.map(([nom, f]) => ({ nom, texte: readFileSync(f, 'utf8').trim() }));
export const licences = () => [
  `===== Bruitages =====\n\nFreesound, licence CC0 : ${auteurs.sons.join(', ')}.\n`,
  `===== Arbres, plantes et pierres =====\n\nCatalogue Meshy, licence CC0 : ${auteurs.decors.join(', ')}.\n`,
  ...textes.map(t => `===== ${t.nom} =====\n\n${t.texte}\n`)].join('\n\n');

// base relative : le jeu fonctionne servi depuis n'importe quel dossier (artifact, GitHub Pages, Electron, Capacitor)
export default defineConfig({
  base: './',
  define: { __POIDS__: JSON.stringify(poids), __LICENCES__: JSON.stringify({ ...auteurs, textes }) },
  plugins: [compter, { name: 'licences', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'licences.txt', source: licences() }); } }],
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 700 }, // Three.js (relief 3D) est chargé à part
  // 30 s par test : les machines de GitHub sont 2 à 3 fois plus lentes (le torii prenait plus de 5 s là-bas)
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
