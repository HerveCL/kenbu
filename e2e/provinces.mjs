/* « Les trois provinces » (Hervé, 24/12/2026) : du menu à la conquête, sans jouer les batailles : carte, choix d'une terre, arrivée, bilan, camp, reprise, recommencer, défaite, victoire.
   Rien de coupé, superposé ni sous 15 px, un seul sceau. Photos : shots/provinces-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);

async function conquete(width, height) {
  const page = await browser.newPage({ viewport: { width, height } }), dit = (n, m) => note(n + '-' + width, m); page.setDefaultTimeout(process.env.CI ? 90000 : 12000); page.on('pageerror', e => dit('page', 'erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  const photo = n => page.screenshot({ path: `shots/provinces-${n}-${width}.png` }), txt = s => page.textContent(s);
  /** Lisibilité de la carte : textes, places, sceau. */
  const carte = async nom => {
    await page.waitForSelector('.pcarte'); await page.waitForFunction(() => [...document.querySelectorAll('.pcarte img')].every(i => i.complete && i.naturalWidth)); await photo(nom);
    const r = await page.evaluate(() => {
      const q = e => e.getBoundingClientRect(), el = document.getElementById('campagne'), dit = e => e.textContent.trim().slice(0, 24);
      const t = [...el.querySelectorAll('*')].filter(e => !e.closest('defs') && q(e).width && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
      const blocs = [...el.querySelectorAll('.pnom,.ptitre,.pmenu,.cbg>*,.cbd>*,.tcarnet,.go')], croise = (a, b) => q(a).left < q(b).right - 1 && q(b).left < q(a).right - 1 && q(a).top < q(b).bottom - 1 && q(b).top < q(a).bottom - 1;
      const bas = q(el.querySelector('.cband')).top;
      return { petits: t.filter(e => parseFloat(getComputedStyle(e).fontSize) < 15 || !/^"?Faustina/.test(getComputedStyle(e).fontFamily)).map(dit), coupes: t.filter(e => q(e).right > innerWidth + 1 || q(e).bottom > innerHeight + 1 || q(e).left < 0).map(dit),
        croises: blocs.flatMap((a, i) => blocs.slice(i + 1).filter(b => croise(a, b)).map(b => dit(a) + ' / ' + dit(b))), terres: [...el.querySelectorAll('.terre .trait')].filter(e => q(e).bottom > bas || q(e).left < 0 || q(e).right > innerWidth).length,
        sceaux: el.querySelectorAll('.go').length, prises: el.querySelectorAll('.terre:not([data-node])').length - 1, on: el.querySelectorAll('.pnom.on').length };
    });
    for (const k of ['petits', 'coupes', 'croises']) if (r[k].length) dit(nom, k + ' : ' + [...new Set(r[k])].join(', ')); if (r.terres) dit(nom, r.terres + ' terre(s) hors de l\'écran ou sous le bandeau'); if (r.sceaux !== 1 || r.on !== 1) dit(nom, `${r.sceaux} sceau(x), ${r.on} province(s) choisie(s)`);
    return r;
  };
  const partir = async () => { await page.click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await page.click(`[data-add="${t}"]`); await page.click('#toCamp'); };
  /** Attaque la province choisie et finit la bataille sans la jouer. */
  const livrer = async (gagne, morts = 0, nom = '') => { await page.click('[data-act=go]'); await page.waitForSelector('.arr.chef'); if (nom) await photo('arrivee-' + nom); await page.click('[data-act=arrive]'); await page.waitForSelector('#autoPlace');
    if (nom) { const d = await page.evaluate(() => { const g = window.kenbuDebug.game; return g.clan + ' ' + g.pays; }); if (d !== nom) dit('bataille', d + ' au lieu de ' + nom); }
    await page.evaluate(([w, n]) => window.kenbuDebug.campFinish(w, n, 0, !w), [gagne, morts]); await page.waitForSelector('.bil'); };

  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await photo('menu');
  await page.click('#aProv'); if (await page.$('[data-cmode]')) dit('départ', 'un mode proposé, il n\'y en a pas ici'); await photo('depart'); await page.click('#composer'); if (await page.isEnabled('#toCamp')) dit('départ', 'on peut partir sans clan'); await photo('depart-clan'); await page.click('#campBack'); await partir();
  await carte('debut'); if (!/Attaquer Suruga/.test(await txt('.go'))) dit('debut', 'Suruga n\'est pas choisie au départ');
  // choisir une autre terre, par son nom puis par son dessin
  await page.click('.pnom:has-text("Shinano")'); if (!/Attaquer Shinano/.test(await txt('.go'))) dit('choix', 'clic sur le nom sans effet');
  const pt = await page.evaluate(() => { const n = document.querySelector('.pnom.on').getBoundingClientRect(); const ise = [...document.querySelectorAll('.pnom')].find(e => /Ise/.test(e.textContent)).getBoundingClientRect(); return { x: ise.left + ise.width / 2 - 20, y: ise.bottom + 14, n: n.top }; });
  await page.mouse.click(pt.x, pt.y); if (!/Attaquer Ise/.test(await txt('.go'))) dit('choix', 'clic sur la terre sans effet');
  await livrer(true, 0, 'Kurogane riziere'); await photo('bilan'); const b = await txt('.ledger'); if (!/Récolte d'Ise/.test(b) || !/\+12 koku/.test(b) || !/6 → 7/.test(b)) dit('bilan', 'récolte ou levée absente : ' + b);
  await page.click('[data-act=accept]'); await page.waitForSelector('.lititre'); await photo('camp'); if (!/Le camp d'Ise/.test(await txt('#campagne h1'))) dit('camp', await txt('#campagne h1')); await page.click('.tcarnet'); await page.waitForSelector('.campement'); await photo('carnet'); if (await page.$('.lvnav')) dit('carnet', 'des onglets sans rien à montrer'); await page.click('[data-act=carnetFermer]'); await page.click('[data-act=map]');
  if ((await carte('une-prise')).prises !== 1) dit('une-prise', 'la province prise ne change pas de main');
  // reprise depuis le menu, sans toucher à la grande campagne
  await page.click('[data-act=home]'); if (!/Une province prise sur trois/.test(await txt('#aProv')) || !/^Les trois provinces, une province prise/.test(await txt('#aCont + .accou')) || !/Quatre années/.test(await txt('#aCamp'))) dit('menu', 'reprise mal annoncée : ' + await txt('.accbtns')); await photo('menu-en-cours');
  await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); await page.click('#aProv'); await page.click('[data-partie="0"]'); await page.waitForSelector('.pcarte');
  // une défaite : second essai proposé, puis retraite ; la province reste à prendre
  await page.click('.pnom:has-text("Shinano")'); await livrer(false); await photo('defaite'); await page.click('[data-act=retry]'); await page.waitForSelector('#autoPlace'); await page.evaluate(() => window.kenbuDebug.campFinish(false, 0, 0, true)); await page.waitForSelector('.bil'); await page.click('[data-act=accept]'); await page.click('[data-act=map]');
  if ((await carte('retraite')).prises !== 1) dit('retraite', 'province perdue comptée comme prise');
  await page.click('.pnom:has-text("Shinano")'); await livrer(true, 0, 'Yukishiro colline'); if (!/Récolte de tes provinces/.test(await txt('.ledger')) || !/\+20 koku/.test(await txt('.ledger'))) dit('bilan 2', await txt('.ledger')); await page.click('[data-act=accept]'); await page.click('[data-act=map]'); await carte('deux-prises');
  await livrer(true, 0, 'Mitsuboshi plaine'); if (!/Voir la fin de la conquête/.test(await txt('.foot'))) dit('fin', await txt('.foot')); await page.click('[data-act=accept]'); await photo('fin'); if (!/Batailles livrées 4/.test(await txt('.loot'))) dit('fin', await txt('.loot')); if (!/Les trois provinces sont à toi/.test(await txt('#campagne h1'))) dit('fin', await txt('#campagne h1'));
  await page.click('[data-act=end]'); if (await page.$('#aCont') || !/Une conquête/.test(await txt('#aProv'))) dit('fin', 'la conquête finie est encore proposée');
  // recommencer : un second clic, puis la composition du clan
  await page.click('#aProv'); await partir(); await page.click('[data-act=recommencer]'); if (!await page.isVisible('.pcarte')) dit('recommencer', 'efface dès le premier clic'); await page.click('[data-act=recommencer]'); if (!await page.isVisible('#composer') || !/trois provinces/.test(await txt('.dreg h2'))) dit('recommencer', 'pas de retour à la composition');
  await page.click('#campBack'); await page.click('#aNew'); if (await page.isVisible('#guideNon')) await page.click('#guideNon'); await photo('rapide'); if (!/Bataille rapide/.test(await txt('.dreg h2'))) dit('rapide', await txt('.dreg h2'));
  await page.close();
}
for (const [w, h] of [[1920, 1080], [1366, 768], [1100, 620]]) await conquete(w, h);
{ // bataille rapide : les trois clans se rencontrent
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } }), vus = new Set(); await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  for (let s = 1; s <= 12 && vus.size < 3; s++) { await page.goto(base + '?leger&notuto&seed=' + s); const clan = await page.evaluate(() => window.kenbuDebug.game.clan); if (vus.has(clan)) continue; vus.add(clan);
    // les portraits du clan tiré au hasard sont tous chargés, et comptés
    await page.waitForFunction(() => window.kenbuDebug.portraitsLoaded() === window.kenbuDebug.portraitCount(), null, { timeout: 20000 }).catch(async () => note('rapide', clan + ' : portraits ' + await page.evaluate(() => window.kenbuDebug.portraitsLoaded() + ' sur ' + window.kenbuDebug.portraitCount()))); } if (vus.size !== 3) note('rapide', 'clans tirés : ' + [...vus]); await page.close();
}
await browser.close(); stop();
if (errors.length) { console.log(errors.length + ' problème(s)'); process.exit(1); }
console.log('Les trois provinces : tout est bon');
