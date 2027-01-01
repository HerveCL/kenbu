/* « La galerie » (maquette A choisie par Hervé, 23/12/2026) : choisir le visage et le nom d'un guerrier, à la composition du clan et au camp.
   Rien de coupé, rien sous 15 px, aucun sceau ; le nom suit le visage sauf si le joueur l'a changé ; visages déjà pris grisés. Photos : shots/galerie-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, armee, avant05 } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const NB = { roi: 3 /* sans Kamon, qui raconte (Hervé, 26/12/2026) */, cavalier: 9, soldat: 19, hatamoto: 6, monomi: 6, 'monomi-secours': 25, 'hatamoto-secours': 15 };

async function tour(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } }); ctx.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  const page = await ctx.newPage(), dit = (n, m) => note(n + '-' + width, m); page.on('pageerror', e => dit('page', 'erreur JS ' + e.message));
  const verifie = async (nom, type) => {
    await page.waitForFunction(() => [...document.querySelectorAll('#galerie img')].every(i => i.complete && i.naturalWidth)); await page.screenshot({ path: `shots/galerie-${nom}-${width}.png` });
    const r = await page.evaluate(() => {
      const f = document.querySelector('#galerie .dpage'), b = f.getBoundingClientRect(), nom = e => (e.className.baseVal ?? e.className) + ' ' + e.textContent.trim().slice(0, 20), q = e => e.getBoundingClientRect();
      const txt = [...f.querySelectorAll('*')].filter(e => q(e).width && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), vis = [...f.querySelectorAll('.vis')];
      const gal = q(f.querySelector('.gal')), haut = q(f.querySelector('.dtete')).bottom, bas = q(f.querySelector('.dpied')).top + 14, gauche = q(f.querySelector('.recit'));
      return { vis: vis.length, on: vis.filter(v => v.classList.contains('on')).length, hors: [...f.querySelectorAll('.dpage *')].filter(e => q(e).width && (q(e).right > b.right + 1 || q(e).bottom > b.bottom + 1 || q(e).top < b.top - 1)).map(nom),
        petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 15).map(nom), police: txt.filter(e => !/^"?Faustina/.test(getComputedStyle(e).fontFamily)).map(nom), coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1).map(nom),
        deborde: vis.some(v => q(v).top < haut - 1 || q(v).bottom > bas + 1) || gal.right > b.right || gauche.bottom > bas, chevauche: vis.some((v, i) => vis.slice(i + 1).some(w => q(v).right > q(w).left + 1 && q(w).right > q(v).left + 1 && q(v).bottom > q(w).top + 1 && q(w).bottom > q(v).top + 1)),
        nom: (i => i.scrollWidth > i.clientWidth + 1 || q(i).width > 30 * i.value.length + 10 || q(f.querySelector('.gnom .crayon')).left - q(i).right > 14)(f.querySelector('.nmin')), ecran: b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight, sceaux: [...f.querySelectorAll('button')].filter(e => /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length,
        dessus: f.contains(document.elementFromPoint(b.left + 40, b.top + 40)) && f.contains(document.elementFromPoint(b.right - 60, b.bottom - 40)) };
    });
    // toutes les vies du rang tiennent dans la page, pas seulement celle du guerrier choisi
    const longues = await page.evaluate(() => { const p = document.querySelector('#galerie .recit'), av = p.textContent, bas = document.querySelector('#galerie .dpied').getBoundingClientRect().top + 14;
      const L = [...document.querySelectorAll('#galerie .vis:not(.pris)')].filter(v => { p.textContent = v.title; return p.getBoundingClientRect().bottom > bas; }).map(v => v.textContent); p.textContent = av; return L; });
    if (longues.length) dit(nom, 'vie trop longue pour la page : ' + longues.join(', '));
    if (r.vis !== NB[type]) dit(nom, `${r.vis} visages au lieu de ${NB[type]}`); if (r.on !== 1) dit(nom, r.on + ' visage(s) choisi(s)'); if (r.sceaux) dit(nom, 'un sceau sans décision à prendre');
    for (const k of ['hors', 'petits', 'police', 'coupes']) if (r[k].length) dit(nom, k + ' : ' + [...new Set(r[k])].slice(0, 5).join(', '));
    for (const k of ['deborde', 'chevauche', 'ecran', 'nom']) if (r[k]) dit(nom, k); if (!r.dessus) dit(nom, 'la page passe sous un autre écran');
  };
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await page.click('#aProv'); // le clan s'y recrute homme par homme
  await page.click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await page.click(`[data-add=${t}]`);
  await page.mouse.move(5, 5); await page.screenshot({ path: `shots/galerie-clan-${width}.png` });
  const homme = async i => { await page.click(`[data-pion="${i}"]`); await page.waitForSelector(`[data-visage="${i}"]`); }, nomDe = i => page.locator(`[data-pion="${i}"] .hn`).textContent(), on = () => page.textContent('#galerie .vis.on b'), grand = () => page.inputValue('#galerie .nmin');
  for (const [i, t] of ['roi', 'cavalier', 'soldat'].entries()) { await homme(i); await page.click(`[data-visage="${i}"]`); await verifie(t, t); if (await grand() !== await nomDe(i) || await on() !== await nomDe(i)) dit(t, 'le nom ne correspond pas au visage'); if (i < 2) await page.click('#galerie [data-fermer]'); }
  // fantassin : un autre visage, le nom et le grand portrait suivent ; puis un nom à soi, gardé d'un visage à l'autre ; vidé, il revient
  const autre = async k => { await page.click(`#galerie .vis:not(.on,.pris) >> nth=${k}`); return on(); };
  const src = () => page.getAttribute('#galerie .un img', 'src'), avant = await src(), n1 = await autre(3); if (await grand() !== n1 || await src() === avant) dit('choix', 'le nom ou le portrait ne suit pas le visage');
  await page.fill('#galerie .nmin', 'Al'); await page.keyboard.press('Enter'); if (!/3 à 6 lettres/.test(await page.textContent('#galerie .manque')) || await grand() !== n1) dit('nom', 'nom trop court accepté ou sans raison');
  // attentes du navigateur ralenties, comme sur un ordinateur chargé : l'ancien nom ne doit pas revenir pendant qu'on en tape un autre (GitHub, 23/12/2026)
  await page.evaluate(() => { const vrai = window.setTimeout; window.setTimeout = (f, ms) => vrai.call(window, f, (ms || 0) + 600); window.rendreTemps = () => { window.setTimeout = vrai; }; });
  await page.fill('#galerie .nmin', 'hervé'); const n2 = await autre(6); if (await grand() !== 'Hervé' || n2 === n1) dit('nom', 'le nom du joueur est perdu en changeant de visage : ' + await grand());
  await page.fill('#galerie .nmin', ''); await page.waitForTimeout(800); await page.evaluate(() => window.rendreTemps()); await page.keyboard.press('Enter'); await page.waitForTimeout(50); if (await grand() !== n2) dit('nom', 'un nom vidé ne revient pas à celui du personnage');
  // un clic à côté de la feuille la ferme, et elle seule (Hervé, 30/12/2026) ; Échap de même, sans rien de sélectionné
  await page.mouse.click(5, 5); if (await page.$('#galerie') || !await page.$('.dpage')) dit('dehors', 'le clic à côté ne ferme pas seulement la galerie'); else await page.click('[data-visage="2"]');
  await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Escape'); if (await page.$('#galerie') || await page.isVisible('#accueil')) dit('échap', 'ne ferme pas seulement la galerie');
  if (await nomDe(2) !== n2) dit('choix', 'le clan n\'a pas reçu le guerrier choisi');
  // un deuxième fantassin ne peut pas prendre le même visage
  await homme(1); await page.click('[data-del="1"]'); await page.click('[data-add=soldat]'); await page.click('[data-visage="2"]');
  if (await page.textContent('#galerie .vis.pris b') !== n2 || await page.isEnabled('#galerie .vis.pris')) dit('pris', 'visage déjà dans le clan encore proposé'); await verifie('pris', 'soldat'); await page.click('#galerie [data-fermer]');
  // premier départ de la campagne (0.5) : chacun des dix-huit hommes peut changer de visage, jamais pour celui d'un autre
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await page.click('#aCamp'); await page.click('#composer'); await armee(page);
  await page.click('.mdepart .bvisage'); await verifie('depart', 'soldat'); if (await page.locator('#galerie .vis.pris').count() !== 5) dit('départ', 'les cinq autres fantassins devraient être déjà pris'); await page.click('#galerie [data-fermer]');
  // au camp d'une campagne d'avant : la recrue choisit son visage, les autres gardent le leur ; un mort ne revient pas
  await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]'); await avant05(page);
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug; d.c.koku = 60; d.c.step = 7; const pris = d.c.clan.filter(m => m.type === 'cavalier').map(m => m.portrait), mort = [3, 4, 5, 6].find(p => !pris.includes(p)); d.c.memorial = [{ name: 'Mort', type: 'cavalier', province: 'Kai', portrait: mort }]; d.goto('carnet'); });
  if (await page.$('.campement .bvisage')) dit('camp', 'un guerrier de départ peut encore changer de visage');
  // un clic sur la tuile suffit (Hervé, 26/12/2026 : il ne trouvait pas « Recruter ») ; la recrue choisit ensuite son arme sans payer, les autres paient
  await page.click('.campement [data-act=recruit][data-type=cavalier]'); await page.waitForSelector('.campement .bvisage'); await page.screenshot({ path: `shots/galerie-camp-${width}.png` });
  if (await page.locator('.campement .bvisage').count() !== 1) dit('camp', 'une seule troupe devrait pouvoir choisir son visage');
  { const etat = () => page.evaluate(() => { const c = window.kenbuDebug.campDebug.c, m = c.clan[c.clan.length - 1]; return [c.koku, m.type, m.weapon].join(); }), avant = await etat();
    await page.click('.campement .cneuf .wc:not(.on) >> nth=0'); const apres = await etat();
    if (avant !== '50,cavalier,katana' || !apres.startsWith('50,cavalier,') || apres === avant) dit('camp', `recrue ou arme de la recrue : ${avant} puis ${apres}`); }
  await page.click('.campement .bvisage'); await verifie('recrue', 'cavalier'); if (await page.locator('#galerie .vis.pris[title*="tombé au combat (Kai)"]').count() !== 1) dit('camp', 'un mort du clan est encore proposé');
  const n3 = await autre(2); await page.click('#galerie [data-fermer]');
  if (!(await page.textContent('.campement .cgrille')).includes(n3) || !(await page.evaluate(() => localStorage.getItem('kenbu.campagne.v1'))).includes(n3)) dit('camp', 'le visage choisi n\'est pas gardé');
  // éclaireur et garde du corps : leurs six visages à eux (26/12/2026) ; quand les six sont morts, ceux des fantassins et des cavaliers prennent la relève
  for (const t of ['monomi', 'hatamoto']) for (const secours of [false, true]) {
    await page.evaluate(([t, secours]) => { const d = window.kenbuDebug.campDebug; d.c.koku = 60; d.c.clan = d.c.clan.slice(0, 2); d.c.memorial = secours ? Array.from({ length: 6 }, (_, i) => ({ name: 'Mort', type: t, province: 'Kai', portrait: 50 + i })) : []; d.goto('carnet'); }, [t, secours]);
    await page.click(`.campement [data-act=recruit][data-type=${t}]`); await page.click('.campement .bvisage'); await verifie(t + (secours ? '-secours' : ''), t + (secours ? '-secours' : ''));
    const s = await src(); if (!s.includes(secours ? { monomi: 'hishi-soldat', hatamoto: 'hishi-cavalier' }[t] : 'hishi-' + t)) dit(t, 'visage inattendu : ' + s); await page.click('#galerie [data-fermer]');
  }
  await ctx.close();
}
await Promise.all([tour(1920, 1080), tour(1366, 768), tour(1100, 600)]);
await browser.close(); stop();
if (errors.length) { console.log(errors.length + ' problème(s)'); process.exit(1); }
console.log('Galerie : tout est bon.');
