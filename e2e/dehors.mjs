/* Un clic en dehors d'une fenêtre qu'on consulte la ferme (Hervé, 30/12/2026) : terrain de l'arène, journal, terrains du plateau, menu, carnet, armes ;
   sur le champ de bataille, ce clic ne fait rien d'autre ; dans la feuille, ou un geste commencé dedans, il ne ferme rien. Vrais clics de souris. */
import { chromium } from 'playwright';
import { serveur, lancerChrome } from './serveur.mjs';

const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [], dit = m => { erreurs.push(m); console.log('✗', m); };
const page = await nav.newPage({ viewport: { width: 1366, height: 768 } }); page.setDefaultTimeout(process.env.CI ? 90000 : 20000); page.on('pageerror', e => dit('erreur JS ' + e.message));
const click = async s => { await page.waitForSelector(s, { state: 'attached' }); await page.evaluate(s => document.querySelector(s).click(), s); }, a = s => page.$(s).then(Boolean);
const ouvre = async s => { await page.waitForSelector(s); await page.click(s); await page.waitForTimeout(80); };
await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); });
await page.goto(base + '?leger&seed=5&heure=jour'); await page.evaluate(() => { window.kenbuFast = true; });

// menu : Options ; le curseur du volume lâché dehors ne ferme rien
await click('#aOpt'); await page.waitForSelector('#modal:not([hidden])');
{ const q = await page.locator('#modalBody').boundingBox(); await page.mouse.click(q.x + 30, q.y + q.height - 20); if (await page.isHidden('#modal')) dit('Options : un clic dans la feuille la ferme');
  await page.mouse.move(q.x + q.width - 30, q.y + 200); await page.mouse.down(); await page.mouse.move(q.x + q.width + 60, q.y + 200); await page.mouse.up(); if (await page.isHidden('#modal')) dit('Options : un geste commencé dedans la ferme');
  await page.mouse.click(q.x / 2, 400); if (await page.isVisible('#modal')) dit('Options : le clic en dehors ne ferme pas'); }

// carnet et armes : le clic à côté de la feuille referme ce qui est ouvert, puis ramène à la carte
await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`);
await page.mouse.click(4, 400); if (!await a('.dpage')) dit('composition du clan : un clic à côté la fait perdre');
await click('#toCamp'); await page.waitForSelector('.cmapcv');
await click('[data-act=carnet]'); await page.waitForSelector('.sheet.livre'); await click('[data-act=onglet][data-o=armes]'); await click('.lvtete [data-act=toutes]'); await page.waitForSelector('.lvtete [data-act=armesRetour]');
await page.mouse.click(5, 380); if (await a('.lvtete [data-act=armesRetour]') || !await a('.sheet.livre')) dit('toutes les armes : le clic en dehors ne ramène pas au trésor');
{ const q = await page.locator('.sheet.livre').boundingBox(); await page.mouse.click(q.x + q.width / 2, q.y + 8); if (!await a('.sheet.livre')) dit('carnet : un clic dans la feuille le ferme'); }
await page.mouse.click(5, 380); await page.waitForSelector('.cmapcv').catch(() => dit('carnet : le clic en dehors ne ramène pas à la carte'));

// champ de bataille
await page.goto(base + '?leger&notuto&seed=5&heure=jour'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d && window.kenbuDebug.game?.phase === 'play');
await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#terrChip'));
const jeu = () => page.evaluate(() => JSON.stringify(window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r])));
{ const av = await jeu(); await ouvre('#terrChip'); if (!await page.isVisible('#legend .tinfo')) dit('terrains du plateau : ne s\'ouvrent pas'); await page.mouse.click(683, 330); if (await page.isVisible('#legend .tinfo')) dit('terrains du plateau : le clic en dehors ne ferme pas');
  await ouvre('#logTop summary'); if (!await a('#logBox[open]')) dit('journal : ne s\'ouvre pas'); await page.mouse.click(500, 330); await page.waitForTimeout(60); if (await a('#logBox[open]')) dit('journal : le clic en dehors ne ferme pas');
  await page.evaluate(() => window.kenbuDebug.render()); if (await a('#logBox[open]')) dit('journal : rouvert au dessin suivant'); if (await jeu() !== av) dit('plateau : le clic qui ferme a fait bouger un pion'); }
await page.evaluate(() => window.kenbuDebug.arenaTest('bambou'));
await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena?.A; return A && window.kenbuArena3d.figurines === 'ok' && !A.winner && d.Arena.fighter(A, A.active).owner === 0; });
const cible = () => page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, a = window.kenbuArena3d; a.renderNow(); for (const k of d.Arena.reach(A, d.Arena.fighter(A, A.active)).keys()) { const [x, y] = k.split(',').map(Number), p = a.cellScreen(x, y); if (document.elementFromPoint(p.x, p.y)?.id === 'arena3d') return p; } return null; });
const actif = () => page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); return [f.id, f.x, f.y, A.moved].join(); });
await ouvre('#aTerr'); if (!await a('.atip')) dit('terrain de l\'arène : ne s\'ouvre pas'); await page.mouse.click(...Object.values(await page.locator('.atip').boundingBox()).slice(0, 2).map(v => v + 12)); if (!await a('.atip')) dit('terrain de l\'arène : un clic dedans le ferme');
{ const av = await actif(), p = await cible(); if (!p) dit('aucune case où aller'); else {
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(120); if (await a('.atip')) dit('terrain de l\'arène : le clic en dehors ne ferme pas'); if (await actif() !== av) dit('arène : le clic qui ferme a fait marcher le guerrier');
  const q = await cible(); await page.mouse.click(q.x, q.y); await page.waitForTimeout(200); if (await actif() === av) dit('arène : le clic suivant ne fait plus marcher'); } }
await ouvre('#aTerr'); await page.keyboard.press('Escape'); if (await a('.atip') || await page.isVisible('#accueil')) dit('Échap ne ferme pas d\'abord le terrain');
await nav.close(); await stop(); console.log(erreurs.length ? erreurs.length + ' erreur(s)' : 'AUCUNE ERREUR'); process.exit(erreurs.length ? 1 : 0);
