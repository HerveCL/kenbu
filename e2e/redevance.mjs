/* La redevance du shogun (Hervé, 27/12/2026) : à la fin d'une saison, le camp et la carte annoncent sa part ; ce qui est dépensé avant ne lui est pas dû.
   Rien de coupé, sous 15 px ni l'un sur l'autre. Photos : shots/redevance-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
async function tour(width, height) {
  const ctx = await nav.newContext({ viewport: { width, height } }), page = await ctx.newPage(), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 90000 : 20000);
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await page.click('#aCamp'); for (const t of ['roi', 'cavalier', 'soldat']) await page.click(`[data-add=${t}]`); await page.click('#toCamp');
  await page.waitForSelector('.campagne .go');
  const poser = (step, koku, gains) => page.evaluate(([step, koku, gains]) => { const { c, goto } = window.kenbuDebug.campDebug; c.path = [c.nodes[0].id]; c.results[c.nodes[0].id] = 'victoire'; for (let s = 1; s < step; s++) { const n = c.nodes.find(x => x.step === s); c.path.push(n.id); c.results[n.id] = 'victoire'; } c.step = step; c.koku = koku; c.gains = gains ? { koku: gains, apres: koku } : undefined; goto('camp'); }, [step, koku, gains]);
  const mot = s => page.evaluate(s => (document.querySelector(s)?.textContent || '').replace(/\s+/g, ' ').trim(), s), voir = async (nom, zone) => {
    await page.mouse.move(5, 5); await page.waitForTimeout(500); await page.screenshot({ path: `shots/redevance-${nom}-${width}.png` });
    const r = await page.evaluate(z => { const q = e => e.getBoundingClientRect(), L = [...document.querySelectorAll(z)].filter(e => q(e).width), croise = (x, y) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1;
      return { hors: L.filter(e => q(e).right > innerWidth || q(e).bottom > innerHeight || q(e).left < 0).length, petits: L.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9).length, croises: L.flatMap((x, i) => L.slice(i + 1).filter(y => !x.contains(y) && !y.contains(x) && croise(q(x), q(y)))).length }; }, zone);
    for (const k of Object.keys(r)) if (r[k]) dit(`${nom} : ${k} ${r[k]}`);
  };
  await poser(2, 41, 16); const dite = 'Fin du printemps : le shogun en prend 13';
  if (await mot('.tresor .du') !== dite) dit('annonce du camp : ' + await mot('.tresor .du')); await voir('camp', '#campagne .campement .head h1,#campagne .tresor>*');
  await page.click('[data-act=kit]'); if (!/prend 10$/.test(await mot('.tresor .du'))) dit('la dépense ne compte pas : ' + await mot('.tresor .du'));
  await page.click('[data-act=map]'); await page.waitForSelector('.cband .du'); if (!/prend 10$/.test(await mot('.cband .du'))) dit('annonce de la carte : ' + await mot('.cband .du')); await voir('carte', '#campagne .cband>*');
  await poser(2, 15); if (await mot('.campagne .du')) dit('annonce sans rien à prendre'); await poser(3, 60); if (await mot('.campagne .du')) dit('annonce en milieu de saison');
  await poser(4, 40); if (!/^Fin de l'été/.test(await mot('.tresor .du'))) dit('saison fausse'); await poser(6, 104, 20); if (!/^Fin de l'automne : le shogun en prend 44$/.test(await mot('.tresor .du'))) dit('automne faux'); await voir('camp-automne', '#campagne .campement .head h1,#campagne .tresor>*');
  await ctx.close();
}
const TAILLES = (process.env.TAILLES || '1920x1080,1366x768,1100x620').split(',').map(t => t.split('x').map(Number));
for (const t of TAILLES) await tour(...t).catch(e => { erreurs.push(e.message); console.log('✗', t.join('×'), e.message.slice(0, 400)); });
await nav.close(); stop(); console.log(erreurs.length ? `${erreurs.length} problème(s)` : 'redevance du shogun : tout va bien'); process.exit(erreurs.length ? 1 : 0);
