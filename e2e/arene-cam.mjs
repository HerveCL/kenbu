/* Arène sur PC, demandes d'Hervé du 21/12/2026 : chevrons dans la frise, étoiles d'expérience sur les pions, plus de traits à leurs pieds,
   et caméra qui accompagne le pion qui joue (essais A, B, C). Court : une arène par réglage, avec ses vrais mouvements pour la caméra. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 45000;
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const cam = () => page.evaluate(() => { const a = window.kenbuArena3d, A = window.kenbuDebug.arena.A, f = A.fighters.find(x => x.id === A.active), cv = document.getElementById('arena3d').getBoundingClientRect();
  const top = document.getElementById('afrise').getBoundingClientRect().bottom, bot = document.getElementById('actionbar').getBoundingClientRect().top, p = f && a.cellScreen(f.x, f.y), h = f && a.headScreen(f.id);
  return { ...a.camState(), zoomed: a.zoomed(), ov: !document.getElementById('overview').hidden, vis: !f || (p.x > cv.left && p.x < cv.right && h.y > top - 6 && p.y < bot), corner: a.cellScreen(0, 0), p, h, top }; });
const posee = () => page.waitForFunction(() => !window.kenbuArena3d.camState().gliding);

await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
await page.evaluate(() => [0, 1].forEach(o => window.kenbuDebug.game.units.filter(u => u.owner === o).forEach((u, i) => { u.xp = [2, 9, 0, 5][(i + o) % 4]; })));
await page.waitForFunction(() => window.kenbuArena3d);
const arene = async () => { await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok');
  await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A; return A.winner || d.Arena.fighter(A, A.active).owner === 0; }); };
await arene();

// 1. chevrons de rang à côté de chaque portrait de la frise ; 2. étoiles ; 3. anneau sans traits
const r = await page.evaluate(() => { const A = window.kenbuDebug.arena.A, want = { roi: 3, cavalier: 2, soldat: 1 }, lv = window.kenbuDebug.S.level, st = window.kenbuArena3d.starsShown(), af = document.getElementById('afrise');
  return { rangs: A.fighters.filter(f => { const s = af.querySelector(`.ftile[data-fig="${f.id}"] .frk .rank`), b = s?.getBoundingClientRect(), p = s?.parentElement.querySelector('.portrait').getBoundingClientRect(); return !s || s.querySelectorAll('path').length !== want[f.type] || b.right > p.left + 1 || b.width < 10; }).map(f => f.name),
    etoiles: A.fighters.filter(f => f.hp > 0 && st[f.id] !== lv(window.kenbuDebug.game.units.find(u => u.id === f.id).xp) - 1).map(f => f.name + ' ' + st[f.id]), total: Object.values(st).reduce((a, b) => a + b, 0),
    deborde: af.querySelector('.fstrip').scrollWidth > af.querySelector('.fstrip').clientWidth + 1 }; });
if (r.rangs.length) note('frise', 'chevrons absents, faux ou pas à gauche du portrait : ' + r.rangs.join(', '));
if (r.deborde) note('frise', 'la frise déborde avec les chevrons');
const mq = await page.evaluate(() => { const o = {}; window.kenbuArena3d.figs.forEach((e, id) => { const m = e.obj.getObjectByName('marques'); o[id] = m ? m.userData.weapon + m.userData.rank : null; }); const R = { roi: 3, cavalier: 2, soldat: 1 };
  return { faux: window.kenbuDebug.arena.A.fighters.filter(f => f.hp > 0 && o[f.id] !== f.weapon + R[f.type]).map(f => f.name + ' ' + o[f.id]), rond: [...window.kenbuArena3d.figs.values()].some(e => e.obj.getObjectByName('wpn')) }; });
if (mq.faux.length || mq.rond) note('repères', 'chevrons ou arme absents, ou rond blanc encore là ' + JSON.stringify(mq));
if (r.etoiles.length || !r.total) note('étoiles', 'nombre faux au-dessus des pions : ' + r.etoiles.join(', ') + ', total ' + r.total);
let c = await cam();
if (c.mode !== 'fixe' || c.zoomed || c.ov) note('caméra', 'pas fixe au départ ' + JSON.stringify(c));

// 4. caméra : choisie dans les Réglages, elle montre le pion qui joue ; la molette la rend au joueur ; Espace revient à toute l'arène
const coin = c.corner;
for (const m of ['A', 'B', 'C']) {
  await page.evaluate(() => { window.kenbuFast = false; });
  await page.click('#menu'); await page.click('#settingsAsk'); await page.selectOption('#acam', m); await page.click('#setDone');
  await page.waitForFunction(() => { const s = window.kenbuArena3d.camState(); return !s.gliding && s.now.zoom > 1; }).catch(() => note('caméra ' + m, 'ne s\'approche pas du pion qui joue'));
  c = await cam(); if (c.mode !== m || !c.vis || c.ov) note('caméra ' + m, 'pion qui joue hors de la vue, ou bouton « Vue d\'ensemble » sans raison ' + JSON.stringify(c));
  await page.screenshot({ path: `shots/desktop-camera-${m}.png` });
  await page.evaluate(() => { window.kenbuFast = true; }); // tours suivants sans attente : à chaque fois le pion qui joue est à l'écran
  for (let k = 0; k < 3; k++) { if (!(await page.$('#aPass:not([disabled])'))) break; await page.click('#aPass'); await page.waitForTimeout(250); await posee();
    c = await cam(); if (!c.vis) note('caméra ' + m, 'pion suivant hors de la vue ' + JSON.stringify(c)); }
  if (await page.evaluate(() => window.kenbuDebug.arena.A.winner)) { await arene(); await posee(); }
  await page.mouse.move(640, 400); await page.mouse.wheel(0, -300); await page.waitForTimeout(150); c = await cam();
  if (!c.manual || !c.ov) note('caméra ' + m, 'la molette ne rend pas la caméra au joueur ' + JSON.stringify(c));
  await page.keyboard.press(' '); await page.evaluate(() => window.kenbuDebug.render()); await page.waitForTimeout(150); c = await cam();
  if (c.zoomed || c.ov || Math.hypot(c.corner.x - coin.x, c.corner.y - coin.y) > 2) note('caméra ' + m, 'Espace ne remet pas la vue d\'ensemble ' + JSON.stringify(c));
  await arene();
}
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
