/* Saisons (22/12/2026) : une saison fixe par bataille, la même sur le plateau, dans l'arène et à la reprise ; en campagne, celle de la marche
   (printemps à la 1re bataille, hiver au château) ; décors posés, aucun ancien fichier demandé. */
import { chromium } from 'playwright';
import { serveur, lancerChrome } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const ouvrir = async (vp = { width: 1280, height: 800 }) => {
  const page = await (await browser.newContext({ viewport: vp })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
  page.on('pageerror', e => ok(false, 'erreur JS ' + e.message)); page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) ok(false, 'fichier manquant ' + r.url()); });
  page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) ok(false, 'console ' + m.text()); });
  return { page, click: async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); }, saison: () => page.evaluate(() => window.kenbuDebug.saison) };
};
const SAISONS = ['printemps', 'ete', 'automne', 'hiver'];

const simple = async () => {
  const { page, click, saison } = await ouvrir(); await page.goto(base + '?leger&notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  if (await page.isVisible('#aNew')) await click('#aNew'); await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbu3d?.objets === 'ok'); const s = await saison(); ok(SAISONS.includes(s), 'partie simple : ' + s);
  for (const t of ['plaine', 'colline', 'bambou', 'riziere']) { await page.evaluate(t => window.kenbuDebug.arenaTest(t), t); await page.waitForTimeout(200);
    ok(await page.waitForFunction(() => window.kenbuArena3d?.objets === 'ok').then(() => true, () => false), 'arène ' + t + ' : décors posés'); }
  ok(await saison() === s, 'même saison dans l’arène');
  await page.goto(base + '?leger&seed=77'); await click('#aCont'); await page.waitForFunction(() => window.kenbu3d?.objets === 'ok'); ok(await saison() === s, 'même saison en reprenant la partie');
  await page.context().close(); // sinon elle continue de dessiner et la page suivante peut ne jamais finir de se charger sur GitHub (23/12/2026)
};
const campagne = async () => {
  const { page, click, saison } = await ouvrir(); await page.goto(base + '?leger&seed=5'); await page.evaluate(() => { window.kenbuFast = true; localStorage.setItem('kenbu.tuto.v1', '1'); });
  await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add="${t}"]`); await click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  const combat = async () => { await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); return saison(); };
  ok(await combat() === 'printemps', 'campagne : 1re bataille au printemps');
  await page.waitForFunction(() => window.kenbu3d?.objets === 'ok'); await page.evaluate(() => window.kenbuDebug.campFinish(true, 0)); await click('[data-act=accept]');
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.path = Array.from({ length: 7 }, (_, k) => c.nodes.find(n => n.step === k).id); c.path.forEach(id => { c.results[id] = 'victoire'; }); c.step = 7; c.rest = null; });
  await click('[data-act=map]'); await page.waitForSelector('.cmapcv[data-painted]'); ok(await combat() === 'hiver', 'campagne : hiver au château');
};
const essai = f => f().catch(e => ok(false, String(e).slice(0, 300))), essais = [simple, campagne]; // ensemble en local, l'un après l'autre sur GitHub (machine plus lente)
if (process.env.CI) for (const f of essais) await essai(f); else await Promise.all(essais.map(essai));
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('saisons : tout est bon'); process.exit(0);
