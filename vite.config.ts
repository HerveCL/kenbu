import { readdirSync, readFileSync, statSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// poids des figurines, pour que l'écran de chargement suive ce qui est vraiment reçu (src/ui/charger.ts)
const poids = Object.fromEntries(['figurines', 'figurines-anim'].flatMap(d => readdirSync('src/assets/' + d).filter(f => /\.(json|webp)$/.test(f)).map(f => [d + '/' + f, statSync(`src/assets/${d}/${f}`).size])));

// licences des polices et de l'affichage 3D : elles doivent accompagner le jeu publié (26/12/2026) ; tests/licences.test.ts
const LICENCES = [['Faustina', 'src/assets/polices/LICENSE'], ['Shippori Mincho', 'src/assets/polices/LICENSE-shippori'], ['three.js', 'node_modules/three/LICENSE']];
export const licences = () => LICENCES.map(([nom, f]) => `===== ${nom} =====\n\n${readFileSync(f, 'utf8').trim()}\n`).join('\n\n');

// base relative : le jeu fonctionne servi depuis n'importe quel dossier (artifact, GitHub Pages, Electron, Capacitor)
export default defineConfig({
  base: './',
  define: { __POIDS__: JSON.stringify(poids) },
  plugins: [{ name: 'licences', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'licences.txt', source: licences() }); } }],
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 700 }, // Three.js (relief 3D) est chargé à part
  // 30 s par test : les machines de GitHub sont 2 à 3 fois plus lentes (le torii prenait plus de 5 s là-bas)
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
