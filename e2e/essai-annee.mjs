/* Jouer l'année de son choix depuis l'atelier (F9, demande d'Hervé, 29/12/2026) : chaque année s'ouvre, se reprend, et les parties gardées restent intactes. */
import { chromium } from 'playwright';
import { serveur, lancerChrome, atelier } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium, { recit: true });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 45000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
const click = async s => { await page.waitForSelector(s + ':not([disabled])'); await page.click(s); }, A = s => atelier(page, s);
const garde = () => page.evaluate(() => JSON.stringify([localStorage.getItem('kenbu.settings.v1'), localStorage.getItem('kenbu.save.v1')]));
await page.goto(base + '?leger&notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
// une année de la campagne au choix (demande d'Hervé, 29/12/2026) : clan prêt, au printemps, rangée à part ; les trois places pleines n'y changent rien
await page.evaluate(() => { const f = JSON.stringify({ version: 1, illisible: true }); ['', '.2', '.3'].forEach(p => localStorage.setItem('kenbu.campagne.v1' + p, f)); });
const camp = () => page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; return { an: c.annee || 1, pas: c.step, clan: c.clan.length, ecran: window.kenbuDebug.campDebug.screen, ordre: !!c.ordre }; }), places = () => page.evaluate(() => JSON.stringify(['', '.2', '.3'].map(p => localStorage.getItem('kenbu.campagne.v1' + p)))), P = await places(), partie = await garde();
for (const an of [1, 2, 3, 4]) {
  await page.keyboard.press('F9'); await A(`[data-annee="${an}"]`); await page.waitForFunction(() => !document.querySelector('#campagne').hidden && !document.querySelector('#atelier')); await page.waitForTimeout(500);
  const c = await camp(); ok(c.an === an && c.pas === 0 && c.clan >= 2 && c.ordre === (an === 2) && c.ecran === (an <= 2 ? 'recit' : 'carte') && !await page.isVisible('#accueil'), `année ${an} : ${JSON.stringify(c)}`); await page.screenshot({ path: `shots/atelier-annee${an}.png` });
}
await page.keyboard.press('F9'); await A('[data-annee="2"]'); await click('[data-act=recitSuite]'); await page.waitForFunction(() => window.kenbuDebug.campDebug.screen === 'carte');
await page.goto(base + '?leger'); await page.evaluate(() => { window.kenbuFast = true; }); await page.waitForSelector('#aCamp'); ok(!await page.$('#aCont') && !/tape/.test(await page.textContent('#aCamp')), 'l’essai ne prend pas la place de « Continuer »');
await page.keyboard.press('F9'); await A('[data-page=jouer]'); await page.waitForSelector('#atelier [data-fait=reprendre]'); await page.waitForTimeout(300);
const tient = await page.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return { bas: b('#atelier').bottom - b('#actionbar').top, ligne: b('#atelier [data-annee="1"]').top === b('#atelier [data-fait=reprendre]').top }; }); ok(tient.bas <= 0 && tient.ligne, 'cinq gestes sur une ligne, panneau au-dessus du bandeau ' + JSON.stringify(tient)); await page.screenshot({ path: 'shots/atelier-annees.png' });
await A('[data-fait=reprendre]'); const r = await camp(); ok(r.an === 2 && r.ecran === 'carte', 'essai repris là où il en était'); ok(await places() === P && await garde() === partie, 'parties gardées intactes');
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('essai d’une année : tout est bon'); process.exit(0);
