/* Ouverture du jeu (« L'hiver d'avant », Hervé, 26/12/2026) : au premier lancement seulement ; un clic ou une touche passe tout et ne touche pas le menu dessous ;
   si le navigateur refuse la voix, un premier clic la lance ; son coupé, moins de mouvements, film introuvable ; à revoir depuis les Options.
   Chaque phrase est photographiée : rien de coupé ni superposé, rien sous 15 px. Photos : shots/ouverture-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium, { ouverture: true }), erreurs = [], CLE = 'kenbu.ouverture.v1';
const dit = m => { erreurs.push(m); console.log('✗', m); };
// la voix permise d'office, ou refusée tant que le joueur n'a pas cliqué (comme un vrai navigateur)
const refuse = () => { const jouer = HTMLMediaElement.prototype.play; let ok = false; addEventListener('pointerdown', () => { ok = true; }, true);
  HTMLMediaElement.prototype.play = function () { return ok ? jouer.call(this) : Promise.reject(new DOMException('geste attendu', 'NotAllowedError')); }; };
// son coupé : le navigateur laisse partir le film sans geste
const silence = () => localStorage.setItem('kenbu.son.options.v1', JSON.stringify({ muet: true, fondMuet: true }));
async function ouvrir(nom, { taille = [1366, 768], calme = false, avant = null } = {}) {
  const ctx = await nav.newContext({ viewport: { width: taille[0], height: taille[1] }, reducedMotion: calme ? 'reduce' : 'no-preference' }), page = await ctx.newPage(); page.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  page.on('pageerror', e => dit(nom + ' : erreur JS ' + e.message)); if (avant) await page.addInitScript(avant);
  // le plan simple derrière : sans carte graphique, charger le relief que l'ouverture cache prenait plusieurs minutes
  await page.addInitScript(() => localStorage.setItem('kenbu.settings.v1', JSON.stringify({ viewMode: '2d' })));
  return { ctx, page, aller: () => page.goto(base + '?leger&seed=5') };
}
const etat = page => page.evaluate(k => { const v = document.querySelector('#ouverture video'); return { la: !!document.querySelector('#ouverture:not(.fini)'), t: v?.currentTime, pause: v?.paused, muet: v?.muted, vol: v?.volume, menu: !document.querySelector('#accueil').hidden && document.querySelector('#modal').hidden, cle: localStorage.getItem(k) }; }, CLE);
const partie = page => page.waitForFunction(() => !document.querySelector('#ouverture'));
const avance = page => page.waitForFunction(() => document.querySelector('#ouverture video')?.currentTime > .3);

// 1. premier lancement, voix refusée avant un geste : un clic la lance, un autre passe ; plus jamais ensuite
async function premier() {
  const { ctx, page, aller } = await ouvrir('premier lancement', { avant: refuse }); await aller();
  await page.waitForSelector('.ouvdebut:not([hidden])'); if (await page.isVisible('.ouvpasser')) dit('« Un clic pour passer » avant le début'); await page.screenshot({ path: 'shots/ouverture-attente.png' });
  await page.mouse.click(683, 420); await avance(page); let e = await etat(page);
  if (!e.la || e.pause || e.muet || !(e.vol > .3)) dit('le premier clic ne lance pas la voix ' + JSON.stringify(e)); if (e.cle) dit('retenue avant d\'avoir été vue');
  await page.mouse.click(683, 420); await partie(page); e = await etat(page); if (!e.menu || e.cle !== '1') dit('passer ne ramène pas au menu ' + JSON.stringify(e));
  await page.reload(); await page.waitForSelector('#aCamp'); if ((await etat(page)).la) dit('l\'ouverture revient au second lancement');
  // la revoir depuis les Options, la passer avec Échap : on retrouve la page d'options
  await page.click('#aOpt'); await page.click('[data-onglet=partie]'); await page.screenshot({ path: 'shots/ouverture-options.png' }); await page.click('#revoirOuv'); await avance(page);
  await page.keyboard.press('Escape'); await partie(page); if (!await page.isVisible('#revoirOuv')) dit('Échap ferme aussi les Options'); await ctx.close();
}
// 2. son coupé : le film part seul, muet
async function muet() {
  const { ctx, page, aller } = await ouvrir('son coupé', { avant: silence }); await aller(); await avance(page);
  const e = await etat(page); if (!e.muet || e.pause) dit('son coupé : ' + JSON.stringify(e)); await page.keyboard.press('Space'); await partie(page); await ctx.close();
}
// 3. film introuvable : droit au menu, et l'ouverture reste à voir
async function perdu() {
  const { ctx, page, aller } = await ouvrir('film perdu'); await page.route(/ouverture.*\.webm/, r => r.abort()); await aller(); await partie(page);
  const e = await etat(page); if (!e.menu || e.cle) dit('film perdu : ' + JSON.stringify(e)); await ctx.close();
}
// 4. chaque phrase, à sa place, sur plusieurs écrans ; puis la fin ramène seule au menu
async function phrases(taille, calme) {
  const debut = Date.now(), nom = taille[0] + (calme ? '-calme' : ''), { ctx, page, aller } = await ouvrir(nom, { taille, calme, avant: silence }); await aller(); await avance(page);
  for (const t of [3, 14, 21, 29, 36, 45, 58]) {
    await page.evaluate(async s => { const v = document.querySelector('#ouverture video'); v.pause(); v.currentTime = s; await new Promise(r => v.addEventListener('seeked', r, { once: true })); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, t);
    await page.screenshot({ path: `shots/ouverture-${nom}-${String(t).padStart(2, '0')}.png` });
    const r = await page.evaluate(() => {
      const l = [...document.querySelectorAll('#ouverture p')].filter(e => +e.style.opacity > .5).map(e => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return { x: e.textContent, h: b.top, b: b.bottom, g: b.left, d: b.right, px: parseFloat(getComputedStyle(e).fontSize), f: getComputedStyle(e).fontFamily }; });
      return { n: l.length, dehors: l.filter(a => a.g < 8 || a.d > innerWidth - 8 || a.h < 0 || a.b > innerHeight * .5).map(a => a.x), dessus: l.some((a, i) => l.some((c, k) => k > i && a.b > c.h + 4 && c.b > a.h + 4)), petits: l.filter(a => a.px < 15 || !/^"?Faustina/.test(a.f)).map(a => a.x) };
    });
    if (r.n !== ({ 14: 3, 58: 2 }[t] || 1) || r.dehors.length || r.dessus || r.petits.length) dit(`${nom}, ${t} s : ` + JSON.stringify(r));
  }
  await page.evaluate(() => { const v = document.querySelector('#ouverture video'); v.currentTime = 59.6; void v.play(); }); await partie(page);
  const e = await etat(page); if (!e.menu || e.cle !== '1') dit(nom + ' : la fin ne ramène pas au menu'); await ctx.close(); console.log(nom, Math.round((Date.now() - debut) / 1000) + ' s');
}
await Promise.all([premier(), muet(), perdu()]);
for (const [t, c] of [[[1920, 1080], false], [[1100, 600], false], [[1366, 768], true], [[2560, 1080], false]]) await phrases(t, c);
await nav.close(); stop();
if (erreurs.length) { console.log(erreurs.length + ' problème(s)'); process.exit(1); }
console.log('Ouverture : tout est bon.');
