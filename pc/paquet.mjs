// Fabrique la version PC : node paquet.mjs win32|linux
// 1. construit le jeu web (dist/), 2. le copie dans pc/jeu/, 3. emballe avec Electron, 4. fait un .zip.
import { execSync } from 'node:child_process';
import { cpSync, rmSync, existsSync } from 'node:fs';
import { packager } from '@electron/packager';

const platform = process.argv[2] || 'win32';
const sh = (c, cwd) => execSync(c, { stdio: 'inherit', cwd });

sh('npm run build', '..');
rmSync('jeu', { recursive: true, force: true });
cpSync('../dist', 'jeu', { recursive: true });
rmSync('jeu/sw.js', { force: true }); // pas de service worker hors du web

const [out] = await packager({
  dir: '.', out: 'sortie', overwrite: true, platform, arch: 'x64',
  name: 'Kenbu', executableName: 'Kenbu', appVersion: '0.3.0',
  ignore: [/^\/sortie/, /^\/paquet\.mjs$/, /^\/LISEZMOI\.md$/],
  asar: true,
});
const zip = `${out}.zip`;
if (existsSync(zip)) rmSync(zip);
sh(`cd "${out}/.." && zip -qr "${out.split('/').pop()}.zip" "${out.split('/').pop()}"`, '.');
console.log('Prêt :', zip);
