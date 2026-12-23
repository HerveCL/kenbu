/* Le versant (Hervé, 23/12/2026) : vallée derrière le plateau, caméra qui descend jusqu'à l'horizon, ouverture de bataille une seule fois,
   écourtée par un clic qui ne pose rien, absente si le joueur demande moins de mouvements. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const ouvrir = async (o = {}) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, ...o })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
  page.on('pageerror', e => ok(false, 'erreur JS ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) ok(false, 'console ' + m.text()); });
  await page.goto(base + '?leger&notuto&saison=ete&heure=jour&seed=5'); if (await page.isVisible('#aNew')) await page.click('#aNew'); await page.click('#randClan'); await page.click('#toPlace'); await page.waitForFunction(() => window.kenbu3d?.decor); return page;
};
const angle = p => p.evaluate(() => Math.round(window.kenbu3d.camAngles().tilt * 180 / Math.PI)), poses = p => p.evaluate(() => window.kenbuDebug.game.units.filter(u => u.owner === 0).length);

const p = await ouvrir();
ok(await angle(p) < -30, 'la bataille s’ouvre sur l’horizon (' + await angle(p) + '°)');
ok(!(await p.isVisible('#overview')), 'pas de bouton « Vue d’ensemble » pendant l’ouverture');
const c = await p.evaluate(() => { const r = document.querySelector('#board3d').getBoundingClientRect(); return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.6 }; });
await p.mouse.click(c.x, c.y); ok(await angle(p) === 0, 'un clic mène à la vue habituelle'); ok(await poses(p) === 0, 'ce clic ne pose aucun pion');
await p.evaluate(() => { window.kenbuFast = true; }); await p.click('#autoPlace'); await p.click('#start'); await p.waitForFunction(() => window.kenbu3d.objets === 'ok' && window.kenbu3d.figurines === 'ok');
ok(await angle(p) === 0, 'pas de seconde ouverture dans la même bataille');
await p.evaluate(() => { const b = window.kenbu3d; b.orbit(0, -2); b.renderNow(); });
const e = await p.evaluate(() => { const b = window.kenbu3d, v = b.camera.getWorldDirection(b.camera.position.clone()); return { bas: Math.round(50 + b.camAngles().tilt * 180 / Math.PI), haut: -Math.asin(v.y) * 180 / Math.PI - 15 }; });
ok(e.bas === 15 && e.haut < 0, 'caméra au plus bas (' + e.bas + '°) : l’horizon est dans l’image'); await p.screenshot({ path: 'shots/versant-bas.png' });
const u = await p.evaluate(() => { const b = window.kenbu3d, g = window.kenbuDebug.game; return g.units.filter(u => u.owner === 0).every(u => b.pawns.has(u.id)); }); ok(u, 'pions toujours là');
await p.keyboard.press('Space'); ok(await angle(p) === 0, 'Espace revient à la vue habituelle'); await p.evaluate(() => window.kenbu3d.renderNow()); await p.screenshot({ path: 'shots/versant.png' });

const calme = await ouvrir({ reducedMotion: 'reduce' }); ok(await angle(calme) === 0, 'moins de mouvements : pas d’ouverture');
const seul = await ouvrir(); await seul.waitForFunction(() => window.kenbu3d.camAngles().tilt === 0, null, { timeout: 60000 }); ok(true, 'sans clic, la caméra remonte d’elle-même');
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('versant : tout est bon'); process.exit(0);
