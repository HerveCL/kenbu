/* « Les clans » (carte des clans, choix B d'Hervé, 26/12/2026) : ouverte depuis le menu ; chaque clan se choisit par son nom, sa terre ou les flèches ;
   bannière et histoire changent ensemble ; rien de coupé ni superposé, rien sous 15 px, aucun sceau ; Échap revient au menu. Photos : shots/clans-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
async function tour(width, height) {
  const ctx = await nav.newContext({ viewport: { width, height }, reducedMotion: 'reduce' }), page = await ctx.newPage(); page.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  const dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.on('pageerror', e => dit('erreur JS ' + e.message));
  await page.addInitScript(() => localStorage.setItem('kenbu.tuto.v1', '1')); await page.goto(base + '?leger&seed=5');
  await page.click('#aDecouvrir'); await page.click('#aClans');
  for (const nom of ['Hishi', 'Mitsuboshi', 'Kurogane', 'Yukishiro']) {
    if (nom === 'Mitsuboshi') await page.keyboard.press('ArrowRight'); else await page.click(`.clnom:has-text("${nom}")`);
    await page.waitForFunction(() => [...document.querySelectorAll('#clans img')].every(i => i.complete && i.naturalWidth)); await page.screenshot({ path: `shots/clans-${nom}-${width}.png` });
    const r = await page.evaluate(() => {
      const q = e => e.getBoundingClientRect(), $ = s => document.querySelector('#clans ' + s), f = q($('.clfiche')), croise = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, noms = [...document.querySelectorAll('.clnom')];
      const txt = [...document.querySelectorAll('#clans *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
      return { titre: $('h1').textContent, on: noms.filter(e => e.classList.contains('on')).map(e => e.textContent).join(), ban: $('.clban img').alt, terre: document.querySelectorAll('.terre.on').length, bas: f.bottom > innerHeight - 8, droite: q($('.clsei>div:last-child')).right > innerWidth - 8,
        ban2: croise(q($('.clban')), f) || q($('.clban')).bottom > innerHeight || noms.some(e => croise(q(e), q($('.clban')))), fermer: croise(q($('.clfermer')), q($('h1'))), noms: noms.some((e, i) => q(e).left < 0 || q(e).top < 0 || q(e).bottom > innerHeight || noms.some((o, k) => k > i && croise(q(e), q(o)))),
        petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 15 || !/^"?(Faustina|Shippori)/.test(getComputedStyle(e).fontFamily)).map(e => e.textContent) };
    });
    if (!r.titre.startsWith(nom + ',') || !r.on.startsWith(nom) || !r.ban.includes(nom) || r.terre !== 1) dit(nom + ' : carte, bannière et histoire ne vont pas ensemble ' + JSON.stringify(r));
    for (const k of ['bas', 'droite', 'ban2', 'fermer', 'noms']) if (r[k]) dit(`${nom} : mise en page (${k})`); if (r.petits.length) dit(nom + ' : textes trop petits ou autre police ' + r.petits);
  }
  await page.dispatchEvent('.terre[data-clan="2"]', 'click'); if (!/^Kurogane/.test(await page.textContent('#clans h1'))) dit('un clic sur la terre ne choisit pas le clan');
  await page.keyboard.press('Escape'); if (await page.$('#clans') || !await page.isVisible('#accueil') || await page.evaluate(() => document.activeElement.id) !== 'aClans') dit('Échap ne ramène pas au menu');
  await page.click('#aClans'); await page.click('.clfermer'); if (await page.$('#clans')) dit('« Fermer » sans effet'); await ctx.close();
}
for (const t of [[1920, 1080], [1366, 768], [1100, 600]]) await tour(...t);
await nav.close(); stop();
if (erreurs.length) { console.log(erreurs.length + ' problème(s)'); process.exit(1); }
console.log('Les clans : tout est bon.');
