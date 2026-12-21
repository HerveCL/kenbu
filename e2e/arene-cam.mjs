/* Arène sur PC, demandes d'Hervé du 21/12/2026 : chevrons dans la frise, étoiles d'expérience sur les pions, plus de traits à leurs pieds,
   caméra qui accompagne le pion qui joue (cadrage de l'action), mini-repères et étiquette au survol. Court, avec les vrais mouvements de la caméra. */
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

// 4. caméra : sans réglage, elle montre le pion qui joue ; la molette la rend au joueur ; Espace revient à toute l'arène
await page.keyboard.press(' '); await page.waitForTimeout(150); let c = await cam(); const coin = c.corner;
if (c.zoomed || c.ov) note('caméra', 'Espace ne montre pas toute l\'arène ' + JSON.stringify(c));
await page.evaluate(() => { window.kenbuFast = false; }); await arene();
await page.waitForFunction(() => { const s = window.kenbuArena3d.camState(); return !s.gliding && s.now.zoom > 1; }).catch(() => note('caméra', 'ne s\'approche pas du pion qui joue'));
c = await cam(); if (!c.follows || !c.vis || c.ov) note('caméra', 'pion qui joue hors de la vue, ou bouton « Vue d\'ensemble » sans raison ' + JSON.stringify(c));
await page.screenshot({ path: 'shots/desktop-camera.png' });
await page.evaluate(() => { window.kenbuFast = true; }); // tours suivants sans attente : à chaque fois le pion qui joue est à l'écran
for (let k = 0; k < 6; k++) { if (!(await page.$('#aPass:not([disabled])'))) break; await page.click('#aPass'); await page.waitForTimeout(250); await posee();
  c = await cam(); if (!c.vis) note('caméra', 'pion suivant hors de la vue ' + JSON.stringify(c)); }
// un combat remplacé pendant le tour de l'adversaire : son ancien tour ne continue pas dans le nouveau
for (let k = 0; k < 8; k++) { await page.evaluate(() => { window.kenbuDebug.arenaTest('plaine'); document.querySelector('#aPass:not([disabled])')?.click(); }); await page.waitForTimeout(15 * (k % 4)); }
await page.waitForTimeout(600);
await arene(); await posee();

// 5. repères : trois maquettes dans les Réglages, petits, même taille à l'écran quel que soit le zoom ; étiquette au survol ; Alt montre tout
const vus = () => page.evaluate(() => window.kenbuArena3d.marksShown()), info = () => page.evaluate(() => { const A = window.kenbuDebug.arena.A; return { ids: A.fighters.filter(f => f.hp > 0).map(f => f.id), active: A.active }; });
const horsPion = () => page.mouse.move(640, 790); await horsPion(); await page.waitForTimeout(100);
for (const [m, veut] of [['survol', i => []], ['moment', i => [i.active]], ['mini', i => i.ids]]) {
  await page.click('#menu'); await page.click('#settingsAsk'); await page.selectOption('#amarks', m); await page.click('#setDone'); await horsPion(); await page.waitForTimeout(150);
  const v = await vus(), i = await info(), dmg = await page.evaluate(() => window.kenbuArena3d.shown().figs.filter(f => f.dmg).map(f => f.id));
  const w = [...new Set([...veut(i), ...(m === 'moment' ? dmg : [])])].sort().join(); if (Object.keys(v).map(Number).sort().join() !== w) note('repères ' + m, 'montrés ' + Object.keys(v) + ' au lieu de ' + w);
  await page.keyboard.down('Alt'); if (Object.keys(await vus()).length !== i.ids.length) note('repères ' + m, 'Alt ne montre pas tous les repères');
  await page.keyboard.up('Alt'); if (Object.keys(await vus()).sort().join() !== w) note('repères ' + m, 'Alt relâchée : repères encore là');
}
const tailles = Object.values(await vus()); if (tailles.some(t => t < 7 || t > 22)) note('repères', 'taille à l\'écran hors limites ' + tailles);
const aimed = await page.evaluate(() => { const a = window.kenbuArena3d, A = window.kenbuDebug.arena.A, f = A.fighters.find(x => x.id === A.active), h = a.headScreen(f.id), p = a.cellScreen(f.x, f.y); return { x: (h.x + p.x) / 2, y: (h.y + p.y) / 2, id: f.id, name: f.name }; });
await page.mouse.move(aimed.x, aimed.y); await page.waitForTimeout(150);
const tip = await page.evaluate(() => { const t = document.getElementById('figtip'), r = t.getBoundingClientRect(), a = document.getElementById('afrise').getBoundingClientRect(); return { on: !t.hidden, txt: t.textContent, rank: !!t.querySelector('svg.rank'), n: t.querySelectorAll('svg').length, sous: r.top >= a.bottom, dans: r.left >= 0 && r.right <= innerWidth }; });
if (!tip.on || !tip.txt.includes(aimed.name) || !/PV/.test(tip.txt) || !tip.rank || tip.n < 2 || !tip.sous || !tip.dans) note('survol', 'étiquette absente, incomplète ou mal placée ' + JSON.stringify(tip));
if ((await vus())[aimed.id]) note('survol', 'mini-repères en double sous l\'étiquette');
await page.screenshot({ path: 'shots/desktop-survol.png' });
await horsPion(); await page.waitForTimeout(100); if (await page.isVisible('#figtip')) note('survol', 'étiquette encore là hors du pion');

await page.mouse.move(640, 400); await page.mouse.wheel(0, -300); await page.waitForTimeout(150); c = await cam();
if (!c.manual || !c.ov) note('caméra', 'la molette ne rend pas la caméra au joueur ' + JSON.stringify(c));
const t2 = Object.values(await vus()); if (t2.some(t => t > 22)) note('repères', 'grossissent avec le zoom ' + t2);
await page.keyboard.press(' '); await page.evaluate(() => window.kenbuDebug.render()); await page.waitForTimeout(150); c = await cam();
if (c.zoomed || c.ov || Math.hypot(c.corner.x - coin.x, c.corner.y - coin.y) > 2) note('caméra', 'Espace ne remet pas la vue d\'ensemble ' + JSON.stringify(c));
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
