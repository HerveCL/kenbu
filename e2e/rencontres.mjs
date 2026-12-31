/* Les quatre rencontres de la route (Hervé, 31/12/2026), ouvertes depuis l'atelier (F9) : la page tient, aucun texte coupé, un seul clic par réponse, et chaque réponse compte. TAILLES=1366x768 pour une seule taille. */
import { chromium } from 'playwright';
import { serveur, lancerChrome, atelier } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const TAILLES = (process.env.TAILLES || '1920x1080,1366x768,1100x620').split(',').map(t => t.split('x').map(Number));
/** Réponse, puis ce qui doit avoir changé : koku, kits, hommes en marche, renommée. */
const PAGES = { barriere: [['payer', -6, 0, 0, 0], ['montagne', 0, 0, 0, 0]], garde: [['laisser', 6, 0, -1, 0], ['refuser', 0, 0, 0, -1]], marchand: [['cheval', -10, 0, 0, 0], ['onguent', -10, 0, 0, 0], ['nouvelles', -4, 0, 0, 0], ['rien', 0, 0, 0, 0]], blesse: [['soigner', 0, -1, 1, 0], ['pere', 6, 0, 0, 0]] };
async function taille([width, height]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage(), t = `${width}x${height}`; page.setDefaultTimeout(process.env.CI ? 120000 : 45000);
  page.on('pageerror', e => ok(false, `${t} : erreur JS ${e.message}`));
  await page.addInitScript(() => localStorage.setItem('kenbu.essai', 'plan')); await page.goto(base + '?leger&notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  const etat = () => page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; return { n: [c.koku, c.kits, c.clan.length, c.renommee ?? 5], ecran: d.screen, dit: document.querySelector('.cmot')?.textContent || '' }; });
  for (const [r, reps] of Object.entries(PAGES).filter(([r]) => !process.env.PAGE || process.env.PAGE === r)) for (const [i, [rep, ...ecart]] of reps.entries()) {
    if (i && width !== 1366 && !process.env.TOUT) continue; // chaque réponse une fois, à la taille du milieu
    await page.keyboard.press('F9'); await atelier(page, `[data-rencontre=${r}]`); await page.waitForSelector(`.r-${r}`); const av = await etat();
    if (!i) {
      await page.mouse.move(3, height / 3); await page.waitForTimeout(150); await page.screenshot({ path: `shots/rencontre-${r}-${t}.png` });
      const x = await page.evaluate(() => {
        const f = document.querySelector('.campagne .sheet'), b = f.getBoundingClientRect(), mot = e => `« ${e.textContent.trim().slice(0, 40)} »`, vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; };
        const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), blocs = [...f.querySelectorAll('.hhaut,figure,.rtxt>*')].filter(vu).map(e => [e, e.getBoundingClientRect()]);
        return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9).map(mot), dehors: txt.filter(e => { const q = e.getBoundingClientRect(); return q.left < b.left || q.right > b.right || q.top < b.top || q.bottom > Math.min(b.bottom, innerHeight); }).map(mot),
          coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot), defile: f.scrollHeight > f.clientHeight + 2,
          croises: blocs.flatMap(([e, p], i) => blocs.slice(i + 1).filter(([, q]) => p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2).map(([g]) => mot(e) + ' / ' + mot(g))), sceaux: f.querySelectorAll('.go').length };
      });
      ok(!x.petits.length && !x.dehors.length && !x.coupes.length && !x.croises.length && !x.defile && !x.sceaux, `${t} ${r} : la page tient ${JSON.stringify(x)}`);
    }
    await page.click(`[data-act=rencontre][data-r=${rep}]:not([disabled])`); await page.waitForSelector(`.r-${r}`, { state: 'detached' }); await page.waitForSelector('.cmot');
    const ap = await etat(); ok(ap.ecran === 'carte' && ap.dit.length > 10 && ap.n.every((v, k) => v - av.n[k] === ecart[k]), `${t} ${r}, ${rep} : ${JSON.stringify([av.n, ap])}`);
    if (rep === 'laisser') { await page.mouse.click(5, height / 2); await page.click('.tcarnet'); await page.waitForSelector('.campement'); await page.waitForTimeout(200); await page.screenshot({ path: `shots/rencontre-carnet-${t}.png` }); ok(/En garde au village.*Il revient l'hiver/s.test(await page.textContent('.campagne')), `${t} : l'homme en garde se lit dans le carnet`); }
  }
  await page.close();
}
await Promise.all(TAILLES.map(taille)); await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('rencontres : tout est bon'); process.exit(0);
