import { readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// poids des figurines, pour que l'écran de chargement suive ce qui est vraiment reçu (src/ui/charger.ts)
const poids = Object.fromEntries(['figurines', 'figurines-anim'].flatMap(d => readdirSync('src/assets/' + d).filter(f => /\.(json|webp)$/.test(f)).map(f => [d + '/' + f, statSync(`src/assets/${d}/${f}`).size])));

// base relative : le jeu fonctionne servi depuis n'importe quel dossier (artifact, GitHub Pages, Electron, Capacitor)
export default defineConfig({
  base: './',
  define: { __POIDS__: JSON.stringify(poids) },
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 700 }, // Three.js (relief 3D) est chargé à part
  // 30 s par test : les machines de GitHub sont 2 à 3 fois plus lentes (le torii prenait plus de 5 s là-bas)
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
