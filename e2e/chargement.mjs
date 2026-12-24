/* Chargement des figurines (Hervé, 24/12/2026 : les anciens pions en bois s'affichaient parfois pendant le chargement).
   Réseau lent et coupures : ni pion en bois ni jeton du plan 2D, sur le plateau comme dans l'arène ; les figurines arrivent ensuite. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
// chaque barrière retient des fichiers jusqu'à ce que l'essai l'ouvre
const barriere = () => { let ouvrir; const p = new Promise(r => { ouvrir = r; }); return { p, ouvrir }; };
const relief = barriere(), figurines = barriere(); let refus = 0;
await page.route(/assets\/board3d-[^/]*\.js/, async r => { await relief.p; await r.continue().catch(() => {}); });
await page.route(/assets\/(soldat|roi|cavalier|cheval)-[^/]*\.json/, async r => { await figurines.p; if (refus < 3) { refus++; await r.abort(); } else await r.continue().catch(() => {}); });
// à chaque image dessinée, on compte les pions en bois
await page.addInitScript(() => {
  window.bois = { plateau: 0, arene: 0, images: 0 };
  for (const [nom, k] of [['kenbu3d', 'plateau'], ['kenbuArena3d', 'arene']]) { let v = null;
    Object.defineProperty(window, nom, { get: () => v, set: o => { v = o; if (!o) return; const d = o.renderNow.bind(o); o.renderNow = () => { window.bois[k] = Math.max(window.bois[k], o.bois3d()); window.bois.images++; d(); }; } }); }
});
const bois = () => page.evaluate(() => window.bois);
try {
  await page.goto(base + '?notuto&leger&seed=5', { waitUntil: 'commit' }); await page.waitForFunction(() => window.kenbuDebug); await page.evaluate(() => { window.kenbuFast = true; });
  if (await page.isVisible('#aNew')) await click('#aNew');
  await click('#randClan'); await click('#toPlace'); await click('#autoPlace');
  ok(await page.evaluate(() => !window.kenbu3d && getComputedStyle(document.querySelector('#board')).visibility === 'hidden'), 'relief pas encore arrivé : le plan 2D et ses jetons restent cachés');
  relief.ouvrir(); await page.waitForFunction(() => window.kenbu3d?.objets === 'ok'); await click('#start');
  await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d.walkLeft() === 0);
  const p = await page.evaluate(() => ({ f: window.kenbu3d.figurines, pions: window.kenbuDebug.game.units.length, fanions: window.kenbu3d.fanions3d().filter(x => x.visible).length }));
  ok(p.f === 'charge' && p.fanions === p.pions, `plateau, figurines en route : chaque pion garde son fanion (${p.fanions} sur ${p.pions})`);
  const t = await page.evaluate(() => { const u = window.kenbuDebug.game.units.find(u => u.owner === 0 && window.kenbu3d.tapUnit(u.id)); return u && { id: u.id, ...window.kenbu3d.tapUnit(u.id) }; });
  ok(!!t, 'plateau, figurines en route : un pion peut se choisir'); if (t) { await page.mouse.click(t.x, t.y); ok(await page.evaluate(() => window.kenbuDebug.selected) === t.id, 'un clic sur son fanion le choisit'); }
  await page.screenshot({ path: 'shots/chargement-plateau.png' });
  await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => window.kenbuArena3d.objets !== 'charge' && Object.keys(window.kenbuArena3d.barsHp()).length); await page.waitForTimeout(500);
  const a = await page.evaluate(() => ({ f: window.kenbuArena3d.figurines, n: Object.keys(window.kenbuArena3d.barsHp()).length, e: window.kenbuArena3d.emblemes().filter(x => x.sous).length }));
  ok(a.f === 'charge' && a.e === a.n, `arène, figurines en route : barre de vie et emblème de chaque pion (${a.e} sur ${a.n})`);
  await page.screenshot({ path: 'shots/chargement-arene.png' });
  figurines.ouvrir(); await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok' && window.kenbu3d.figurines === 'ok');
  ok(refus === 3, `${refus} fichiers coupés puis redemandés : les figurines arrivent quand même`);
  await page.waitForTimeout(500); ok(await page.evaluate(() => window.kenbuArena3d.figures3d().length) === a.n, 'arène : toutes les figurines sont là');
  ok(await page.evaluate(() => window.kenbu3d.figures3d().length) === p.pions, 'plateau : toutes les figurines sont là');
  await page.screenshot({ path: 'shots/chargement-fini.png' });
  const b = await bois(); ok(b.images > 0 && !b.plateau && !b.arene, `aucun pion en bois sur ${b.images} images (plateau ${b.plateau}, arène ${b.arene})`);
} catch (e) { ok(false, String(e)); }
await browser.close(); stop();
console.log(errors.length ? 'ERREURS : ' + errors.length : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
