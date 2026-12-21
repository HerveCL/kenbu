/* Serveur local du jeu construit (dist/) pour les tests dans le navigateur : port libre, arrêté à la sortie,
   même si un ancien serveur oublié tourne encore (Vite refusait alors de démarrer et tout tombait en attente). */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';

const freePort = () => new Promise(r => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });

export async function serveur() {
  if (!existsSync('dist/index.html')) { console.error('dist/ absent : lancer « npm run build » d\'abord'); process.exit(2); }
  const port = await freePort(), base = `http://localhost:${port}/`;
  const proc = spawn('node_modules/.bin/vite', ['preview', '--port', String(port), '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
  const stop = () => { try { proc.kill(); } catch { /* déjà arrêté */ } };
  process.on('exit', stop);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(130); });
  for (let i = 0; i < 80; i++) { try { await fetch(base); return { base, stop }; } catch { await new Promise(r => setTimeout(r, 250)); } }
  stop(); console.error('le serveur du jeu ne répond pas sur ' + base); process.exit(2);
}

/** Navigateur pour les tests : WebGL sans carte graphique (rendu logiciel SwiftShader). */
export function lancerChrome(chromium) {
  const chrome = existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  return chromium.launch({ ...chrome, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
}

/** Version allégée (?leger, src/ui/leger.ts) par défaut en local ; version complète sur GitHub (CI) ou avec KENBU_COMPLET=1. */
export const LEGER = !process.env.CI && process.env.KENBU_COMPLET !== '1';
