import { defineConfig } from 'vitest/config';

// base relative : le jeu fonctionne servi depuis n'importe quel dossier (artifact, GitHub Pages, Electron, Capacitor)
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 700 }, // Three.js (relief 3D) est chargé à part
  // 30 s par test : les machines de GitHub sont 2 à 3 fois plus lentes (le torii prenait plus de 5 s là-bas)
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
