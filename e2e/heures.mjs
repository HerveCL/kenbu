/* Heures de la journée (essai du 22/12/2026) : rien ne change sans ?heure= ni ?essai=heures ; avec le panneau d'essai, chaque heure
   se pose sur le plateau et dans l'arène, « plein jour » rend la lumière habituelle, et la mesure de fluidité donne quatre résultats. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) ok(false, 'console ' + m.text()); });
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const partie = async q => { await page.goto(base + '?leger&notuto&seed=5' + q); await page.evaluate(() => { window.kenbuFast = true; }); if (await page.isVisible('#aNew')) await click('#aNew');
  await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbu3d?.figurines === 'ok'); };
// lumière réellement en place, lue dans la scène
const lum = a => page.evaluate(a => { const o = window[a], s = o.sun, h = o.amb.s.hemi; return JSON.stringify({ c: s.color.getHex(), i: s.intensity, p: s.position.toArray().map(v => +v.toFixed(2)), h: h.color.getHex(), hi: h.intensity, f: o.scene.background.getHex(), o: s.shadow.intensity }); }, a);
const etat = a => page.evaluate(a => window[a].amb.etat(), a);

await partie('');
ok(!(await page.$('#essaiH')), 'jeu normal : pas de panneau d’essai');
const e0 = await etat('kenbu3d'); ok(e0.heure === null && !e0.air && !e0.lanternes && !e0.voile, 'jeu normal : lumière habituelle, rien d’ajouté');
const jourPlateau = await lum('kenbu3d');

await partie('&essai=heures');
for (const [api, nom] of [['kenbu3d', 'plateau'], ['kenbuArena3d', 'arène']]) {
  if (api === 'kenbuArena3d') { await click('#essaiH [data-a=plaine]'); await page.waitForFunction(() => window.kenbuDebug.arena && window.kenbuArena3d.objets === 'ok'); }
  const ref = api === 'kenbu3d' ? jourPlateau : await lum(api), vus = new Set();
  for (const h of ['aube', 'crepuscule', 'nuit']) {
    await click(`#essaiH [data-h=${h}]`); const e = await etat(api); vus.add(await lum(api));
    ok(e.heure === h && e.air === 1 && e.voile, `${nom} : ${h} posée`);
    if (h !== 'aube') ok(e.lanternes >= 1, `${nom} : ${e.lanternes} lanterne(s) allumée(s), ${h}`);
  }
  ok(vus.size === 3, nom + ' : trois lumières différentes');
  await click('#essaiH [data-h=jour]'); const j = await lum(api), e = await etat(api);
  ok(j === ref && !e.air && !e.lanternes && !e.voile, `${nom} : « plein jour » rend la lumière habituelle` + (j === ref ? '' : `\n  ${j}\n  ${ref}`));
}
await click('#essaiH [data-h=nuit]'); await click('#essaiH [data-m]');
await page.waitForFunction(() => document.querySelectorAll('#essaiH dd').length === 4, null, { timeout: 240000 });
ok((await etat('kenbuArena3d')).heure === 'nuit', 'après la mesure, l’heure choisie revient');
const depasse = await page.evaluate(() => document.querySelector('#essaiH').getBoundingClientRect().bottom - document.querySelector('#actionbar').getBoundingClientRect().top);
ok(depasse <= 0, 'panneau et résultats au-dessus du bandeau (' + Math.round(depasse) + ')');
await page.screenshot({ path: 'shots/heures-panneau.png' });
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('heures : tout est bon'); process.exit(0);
