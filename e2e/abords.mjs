/* Abords du plateau (Hervé, 23/12/2026) : un lieu autour du champ, vue habituelle à 40°, caméra jusqu'à 25° sans jamais voir l'horizon ;
   même lieu quand on reprend la partie ; ouverture de bataille une seule fois,
   écourtée par un clic qui ne pose rien, absente si le joueur demande moins de mouvements. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const ouvrir = async (o = {}) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: o.calme ? 'reduce' : 'no-preference' })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
  page.on('pageerror', e => ok(false, 'erreur JS ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) ok(false, 'console ' + m.text()); });
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window); let n = -1; window.requestAnimationFrame = f => { if (!window.gel) return raf(f); window.gel.set(n, f); return n--; }; window.cancelAnimationFrame = i => { window.gel?.delete(i); caf(i); }; });
  await page.goto(base + '?leger&notuto&saison=ete&heure=jour&seed=5' + (o.q || '')); if (await page.isVisible('#aNew')) await page.click('#aNew'); await page.click('#composer'); await page.click('#randClan'); if (o.gel) { await page.waitForFunction(() => window.kenbu3d && window.kenbu3d.frames > 0 && window.kenbu3d.figurines !== 'charge' && window.kenbu3d.objets !== 'charge', null, { polling: 200 }); /* tout est reçu : sinon l'écran de chargement se fige avec les images */ await page.evaluate(() => { window.gel = new Map(); }); } await page.click('#toPlace'); await page.waitForFunction(() => window.kenbu3d?.decor, null, { polling: 200 }); return page;
};
const angle = p => p.evaluate(() => Math.round(window.kenbu3d.camAngles().tilt * 180 / Math.PI)), poses = p => p.evaluate(() => window.kenbuDebug.game.units.filter(u => u.owner === 0).length);

const p = await ouvrir({ gel: true }); // images arrêtées : l’ouverture reste à son début, même sur une machine lente
ok(await angle(p) < -10, 'la bataille s’ouvre près du lieu, caméra basse (' + await angle(p) + '°)');
await p.evaluate(() => { document.querySelector('#autoPlace').click(); document.querySelector('#resetPlace').click(); }); // écran redessiné pendant l’ouverture : le bouton apparaissait (GitHub, 23/12/2026)
ok(await angle(p) < -10 && !(await p.isVisible('#overview')), 'pas de bouton « Vue d’ensemble » pendant l’ouverture');
const c = await p.evaluate(() => { const r = document.querySelector('#board3d').getBoundingClientRect(); return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.6 }; });
await p.mouse.click(c.x, c.y); ok(await angle(p) === 0, 'un clic mène à la vue habituelle'); ok(await poses(p) === 0, 'ce clic ne pose aucun pion');
await p.evaluate(() => { window.kenbuFast = true; const g = window.gel; window.gel = null; g.forEach(f => window.requestAnimationFrame(f)); }); await p.click('#autoPlace'); await p.click('#start'); await p.waitForFunction(() => window.kenbu3d.objets === 'ok' && window.kenbu3d.figurines === 'ok');
ok(await angle(p) === 0, 'pas de seconde ouverture dans la même bataille');
await p.evaluate(() => { const b = window.kenbu3d; b.orbit(0, -2); b.renderNow(); });
const e = await p.evaluate(() => { const b = window.kenbu3d, v = b.camera.getWorldDirection(b.camera.position.clone()); return { bas: Math.round(40 + b.camAngles().tilt * 180 / Math.PI), haut: -Math.asin(v.y) * 180 / Math.PI - 15 }; });
ok(e.bas === 25 && e.haut > 5, 'caméra au plus bas (' + e.bas + '°) : l’horizon n’est jamais dans l’image'); await p.screenshot({ path: 'shots/abords-bas.png' });
const u = await p.evaluate(() => { const b = window.kenbu3d, g = window.kenbuDebug.game; return g.units.filter(u => u.owner === 0).every(u => b.pawns.has(u.id)); }); ok(u, 'pions toujours là');
await p.keyboard.press('Space'); ok(await angle(p) === 0, 'Espace revient à la vue habituelle'); await p.evaluate(() => window.kenbu3d.renderNow()); await p.screenshot({ path: 'shots/abords.png' });

const calme = await ouvrir({ calme: true }); ok(await angle(calme) === 0, 'moins de mouvements : pas d’ouverture'); await calme.close(); // chaque page 3D ouverte ralentit les autres
const seul = await ouvrir(); await seul.waitForFunction(() => window.kenbu3d.camAngles().tilt === 0, null, { timeout: 60000 }); ok(true, 'sans clic, la caméra revient d’elle-même'); await seul.close();
const lieu = q => q.evaluate(() => { return window.kenbu3d.decor.getObjectByName('abords')?.userData.lieu; });
for (const l of ['temple', 'hameau', 'torrent', 'fort', 'barriere']) { const q = await ouvrir({ calme: true, q: '&lieu=' + l }); ok(await lieu(q) === l, 'lieu ' + l); await q.waitForFunction(() => window.kenbu3d.objets === 'ok'); await q.evaluate(() => { window.kenbu3d.orbit(0, -2); window.kenbu3d.renderNow(); }); await q.screenshot({ path: `shots/abords-${l}.png` }); await q.close(); }
{ const avant = await lieu(p); await p.evaluate(() => localStorage.setItem('kenbu.tuto.v1', '1')); await p.goto(base + '?leger'); await p.waitForSelector('#aCont'); await p.click('#aCont'); await p.waitForFunction(() => window.kenbu3d?.decor); ok(avant && await lieu(p) === avant, 'partie reprise : même lieu (' + avant + ')'); }
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('abords : tout est bon'); process.exit(0);
