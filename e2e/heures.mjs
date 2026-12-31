/* Heures de la journée (22/12/2026) : une heure fixe par bataille, la même sur le plateau, dans l'arène et à la reprise ; avec le panneau
   d'essai (absent du jeu publié), chaque heure se pose, « plein jour » rend la lumière validée, et la mesure donne quatre résultats. */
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
const partie = async q => { await page.goto(base + '?leger&notuto&saison=ete&seed=5' + q); await page.evaluate(() => { window.kenbuFast = true; }); if (await page.isVisible('#aNew')) await click('#aNew');
  await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbu3d?.figurines === 'ok'); };
// lumière réellement en place, lue dans la scène
const lum = a => page.evaluate(a => { const o = window[a], s = o.sun, h = o.amb.s.hemi; return JSON.stringify({ c: s.color.getHex(), i: s.intensity, p: s.position.toArray().map(v => +v.toFixed(2)), h: h.color.getHex(), hi: h.intensity, f: o.scene.background.getHex(), o: s.shadow.intensity }); }, a);
const etat = a => page.evaluate(a => window[a].amb.etat(), a);

await partie('');
ok(!(await page.$('#essaiH')), 'jeu normal : pas de panneau d’essai');
const e0 = await etat('kenbu3d'); ok(['aube', 'jour', 'crepuscule', 'nuit'].includes(e0.heure), 'jeu normal : heure de la bataille, ' + e0.heure);
await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => window.kenbuDebug.arena && window.kenbuArena3d.objets === 'ok');
ok((await etat('kenbuArena3d')).heure === e0.heure, 'même heure dans l’arène');
await page.goto(base + '?leger&seed=77'); await click('#aCont'); await page.waitForFunction(() => window.kenbu3d?.figurines === 'ok');
ok((await etat('kenbu3d')).heure === e0.heure, 'même heure en reprenant la partie');
await partie('&heure=jour'); const jourPlateau = await lum('kenbu3d');

await partie('&essai=heures');
for (const [api, nom] of [['kenbu3d', 'plateau'], ['kenbuArena3d', 'arène']]) {
  if (api === 'kenbuArena3d') { await click('#essaiH [data-a=plaine]'); await page.waitForFunction(() => window.kenbuDebug.arena && window.kenbuArena3d.objets === 'ok'); }
  const ref = api === 'kenbu3d' ? jourPlateau : await lum(api), vus = new Set();
  for (const h of ['aube', 'crepuscule', 'nuit']) {
    await click(`#essaiH [data-h=${h}]`); const e = await etat(api); vus.add(await lum(api));
    ok(e.heure === h && e.voile && e.lucioles === (h === 'nuit' ? 1 : 0) && e.brume > 0 === (h !== 'crepuscule'), `${nom} : ${h} posée (lucioles la nuit seulement, pas de brume au crépuscule)`);
    if (h !== 'aube') ok(e.lanternes >= 1, `${nom} : ${e.lanternes} lanterne(s) allumée(s), ${h}`);
  }
  ok(vus.size === 3, nom + ' : trois lumières différentes');
  await click('#essaiH [data-h=jour]'); const j = await lum(api), e = await etat(api);
  ok(j === ref && !e.lucioles && !e.brume && !e.lanternes && !e.voile, `${nom} : « plein jour » rend la lumière validée, sans brume` + (j === ref ? '' : `\n  ${j}\n  ${ref}`));
}
await click('#essaiH [data-h=nuit]'); await click('#essaiH [data-m]');
await page.waitForFunction(() => document.querySelectorAll('#essaiH dd').length === 4, null, { timeout: 240000 });
ok((await etat('kenbuArena3d')).heure === 'nuit', 'après la mesure, l’heure choisie revient');
const depasse = await page.evaluate(() => document.querySelector('#essaiH').getBoundingClientRect().bottom - document.querySelector('#actionbar').getBoundingClientRect().top);
ok(depasse <= 0, 'panneau et résultats au-dessus du bandeau (' + Math.round(depasse) + ')');
await page.screenshot({ path: 'shots/heures-panneau.png' });
// la nuit est l'heure la plus chargée : elle doit rester proche du plein jour (le 22/12/2026, elle dépassait la limite d'appels de dessin de play.mjs) ; clan fixe, comme dans play.mjs, pour que le total ne varie pas
await page.goto(base + '?notuto&saison=ete&seed=42&heure=nuit'); await page.evaluate(() => { window.kenbuFast = true; }); if (await page.isVisible('#aNew')) await click('#aNew');
await click('#composer'); for (const x of ['roi', 'cavalier', 'soldat']) await click(`[data-add="${x}"]`); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbu3d?.figurines === 'ok' && window.kenbu3d.objets === 'ok');
await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d.walkLeft() === 0); // si l'adversaire commence, son pion bouge entre les deux mesures sur une machine lente
const calls = h => page.evaluate(h => { window.kenbuHeure(h); window.kenbu3d.renderNow(); return window.kenbu3d.renderer.info.render.calls; }, h);
await calls('nuit'); // premier passage : tout est posé avant de comparer
const plus = -await calls('jour') + await calls('nuit'); ok(plus <= 5, 'plateau, version complète : la nuit ajoute ' + plus + ' appels de dessin (5 au plus)');
const total = await calls('nuit'); ok(total <= 120, 'plateau, version complète : ' + total + ' appels de dessin la nuit (120 au plus)'); // gardé ici aussi : un changement de décor seul ne joue plus les parties complètes
// même contrôle sur le plateau de la partie « difficile » de play.mjs (graine 7), plus chargé (23/12/2026 : le versant l'avait fait dépasser, 125, sans que cet essai le voie)
await page.goto(base + '?notuto&seed=7'); await page.evaluate(() => { window.kenbuFast = true; localStorage.clear(); }); await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); if (await page.isVisible('#aNew')) await click('#aNew');
await click('#composer'); for (const x of ['roi', 'cavalier', 'soldat']) await click(`[data-add="${x}"]`); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbu3d?.figurines === 'ok' && window.kenbu3d.objets === 'ok');
const charge = await page.evaluate(() => { const d = window.kenbuDebug; d.game.units.slice(0, 3).forEach((u, i) => { u.xp = [4, 10, 20][i]; }); d.render(); window.kenbu3d.renderNow(); return window.kenbu3d.renderer.info.render.calls; });
ok(charge <= 120, 'plateau chargé, version complète : ' + charge + ' appels de dessin (120 au plus)');
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('heures : tout est bon'); process.exit(0);
