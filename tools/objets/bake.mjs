// Prépare src/assets/objets/*.json à partir de tools/objets/src/*.glb (voir LISEZMOI.md). Usage : node tools/objets/bake.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
mkdirSync('src/assets/figurines', { recursive: true }); mkdirSync('src/assets/armes3d', { recursive: true });
// node tools/objets/bake.mjs : objets du décor ; node tools/objets/bake.mjs soldat-mitsuboshi … : figurines (src/assets/figurines/)
const FIGS = process.argv.slice(2), PORT = 5288, BASE = `http://localhost:${PORT}/tools/objets/bake.html` + (FIGS.length ? '?figs=' + FIGS.join(',') : '');
const server = spawn('node_modules/.bin/vite', ['--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 200; i++) { try { await fetch(BASE); break; } catch { await new Promise(r => setTimeout(r, 250)); } }
const chrome = existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const b = await chromium.launch({ ...chrome, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message));
await p.goto(BASE); await p.waitForFunction(() => window.baked, null, { timeout: 60000 });
const out = await p.evaluate(() => window.baked);
for (const [k, d] of Object.entries(out)) {
  if (d.tex) { const t = `src/assets/objets/${k}.webp`; writeFileSync(t, Buffer.from(d.tex.split(',')[1], 'base64')); console.log(t, Math.round(readFileSync(t).length / 1024), 'Ko'); d.tex = true; }
  const f = `src/assets/objets/${k}.json`; writeFileSync(f, JSON.stringify(d)); console.log(f, Math.round(JSON.stringify(d).length / 1024), 'Ko'); }
await b.close(); server.kill(); process.exit(0);
