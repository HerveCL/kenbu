/* Images des trois tuiles de l'accueil (choix A d'Hervé, 27/12/2026), réunies en une seule planche : src/assets/accueil/tuiles.webp.
   Campagne : l'étendard des Hishi et la route de l'année sur la carte ancienne ; Les trois provinces : les quatre terres à la couleur de leur clan ;
   Bataille rapide : l'estampe d'un coup décisif du jeu (kenbu/sources/accueil/duel.jpg dans le dossier du projet). Bords fondus, à poser sur le papier.
   Usage, depuis la racine du dépôt : node tools/accueil/tuiles.mjs <chemin de duel.jpg> */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { lancerChrome } from '../../e2e/serveur.mjs';

const L = 760, H = 424, duel = process.argv[2] || '/mnt/project-files/kenbu/sources/accueil/duel.jpg';
const donnee = (f, type) => `data:image/${type};base64,${readFileSync(f).toString('base64')}`, A = 'src/assets/campagne/';
// contours des terres : ceux de la carte des trois provinces
const terres = eval('(' + readFileSync('src/ui/provinces.ts', 'utf8').match(/TERRES[^=]*= (\{[^]*?\n\});/)[1] + ')');
const lisse = p => { const m = (a, b) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`, at = i => p[i % p.length]; return `M${m(at(0), at(1))}${p.map((_, i) => `Q${at(i + 1).join(' ')} ${m(at(i + 1), at(i + 2))}`).join('')}Z`; };
const COUL = { Suruga: '#3E4D62', Shinano: '#fbf8ef', Ise: '#2a2623', Mikawa: '#8F4536' }, carte = donnee(A + 'carte.webp', 'webp');
const dessin = (vb, dedans) => `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice"><image href="${carte}" width="2000" height="1125"/>${dedans}</svg>`;
const images = [
  dessin('560 330 900 502', `<path d="M1000 690 Q1080 640 1130 560 T1230 440 Q1290 420 1320 470" fill="none" stroke="#b8332a" stroke-width="9" stroke-dasharray="3 17" stroke-linecap="round"/><image href="${donnee(A + 'etendard.webp', 'webp')}" x="925" y="395" width="116" height="313"/>`),
  dessin('475 180 1070 700', Object.entries(terres).map(([k, t]) => `<path d="${lisse(t.bord)}" fill="${COUL[k]}" fill-opacity=".62" stroke="${k === 'Shinano' ? '#4a2c18' : COUL[k]}" stroke-width="4"/>`).join('')),
  `<img src="${donnee(duel, 'jpeg')}">`];
const nav = await lancerChrome(chromium), page = await nav.newPage({ viewport: { width: L * 3, height: H } });
await page.setContent(`<style>body{margin:0;display:flex;background:none}div{width:${L}px;height:${H}px;-webkit-mask:linear-gradient(90deg,#0000,#000 7%,#000 93%,#0000),linear-gradient(#0000,#000 9%,#000 90%,#0000);-webkit-mask-composite:source-in;mask-composite:intersect}
svg,img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 55%}</style>${images.map(i => `<div>${i}</div>`).join('')}`);
await page.waitForTimeout(800);
const png = await page.screenshot({ omitBackground: true });
const webp = await page.evaluate(async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png.toString('base64'));
writeFileSync('src/assets/accueil/tuiles.webp', Buffer.from(webp, 'base64')); await nav.close();
