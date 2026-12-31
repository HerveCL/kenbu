/* Usages du temps (Hervé, 26/12/2026) : une petite ligne au bas du papier, rien ne s'ouvre tout seul ; un clic montre la note, le clic suivant la fait partir et compte
   normalement ; une seule par étape ; la page du menu ne montre que celles qu'on a croisées ; aucun réglage ne les masque. Mise en page à trois tailles. Photos : shots/usages-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, atelier, armee } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
async function tour(width, height) {
  const ctx = await nav.newContext({ viewport: { width, height }, reducedMotion: 'reduce' }), page = await ctx.newPage(); page.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  const dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.on('pageerror', e => dit('erreur JS ' + e.message));
  const click = async s => { await page.waitForSelector(s, { state: 'attached' }); await page.evaluate(s => document.querySelector(s).click(), s); }, texte = s => page.textContent(s).catch(() => '');
  const photo = async nom => { await page.waitForFunction(() => [...document.querySelectorAll('.campagne img,#usages img')].every(i => i.complete)); await page.screenshot({ path: `shots/usages-${nom}-${width}.png` }); };
  /** La ligne tient dans le papier sans rien couvrir ; la note s'ouvre au-dessus d'elle, entière à l'écran. */
  const ligne = async (nom, titre) => {
    // attente habituelle : 5 s ne suffisaient pas toujours sur GitHub, la ligne arrivait ensuite (27/12/2026)
    if (!await page.waitForSelector('.usage').catch(() => null)) { dit(nom + ' : pas de petite ligne'); return; }
    if (await texte('.usage') !== `Au temps des samouraïs\u00a0: ${titre}`) dit(`${nom} : « ${await texte('.usage')} » au lieu de « ${titre} »`);
    if (await page.$('.unote')) dit(nom + ' : la note s\'ouvre toute seule');
    await page.click('.usage'); await photo(nom);
    const r = await page.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), l = q('.usage'), p = q('.sheet'), n = q('.unote'), croise = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return { seules: document.querySelectorAll('.usage').length === 1, papier: l.left >= p.left && l.right <= p.right && l.bottom <= p.bottom + 1, ecran: n.left >= 0 && n.right <= innerWidth && n.top >= 0, dessus: n.bottom <= l.top,
        libre: ![...document.querySelectorAll('.sheet button:not(.usage),.foot .ped')].filter(b => { /* ce qu'une colonne qui défile cache ne gêne pas */ const v = b.closest('.cgauche'); return !v || b.getBoundingClientRect().top < v.getBoundingClientRect().bottom - 1; }).some(b => !b.contains(document.querySelector('.usage')) && b.getClientRects().length && croise(b.getBoundingClientRect(), l)), lisible: [...document.querySelectorAll('.usage,.unote *')].every(e => parseFloat(getComputedStyle(e).fontSize) >= 15 && /^"?Faustina/.test(getComputedStyle(e).fontFamily)),
        defile: (() => { const s = document.querySelector('.sheet'), u = document.querySelector('.usage'), h = s.scrollHeight; u.style.display = 'none'; const sans = s.scrollHeight; u.style.display = ''; return s.scrollHeight > s.clientHeight + 1 && h > sans; })() }; });
    for (const k of ['seules', 'papier', 'ecran', 'dessus', 'libre', 'lisible']) if (!r[k]) dit(`${nom} : ligne ou note mal placée (${k})`); if (r.defile) dit(nom + ' : la ligne fait défiler le papier');
    await page.keyboard.press('Escape'); if (await page.$('.unote') || !await page.$('.usage')) dit(nom + ' : Échap doit fermer la note, et elle seule');
  };
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); }); await page.goto(base + '?leger&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  await click('#aDecouvrir'); if (await page.$('#aUsages')) dit('le menu propose une page encore vide'); await click('#aRetour');
  await click('#aCamp'); await click('#composer'); await armee(page); await click('#toCamp'); await page.waitForSelector('.cmapcv');
  // première bataille : les trois coupes ; un clic sur « Au combat » marche du premier coup, même note ouverte
  await click('.campagne .go'); await ligne('arrivee', 'trois coupes avant le départ'); await page.click('.usage'); await page.click('.usage'); if (await page.$('.unote')) dit('un second clic sur la ligne ne referme pas la note');
  await page.click('.usage'); await page.click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle).catch(() => dit('la note ouverte bloque « Au combat »'));
  await page.evaluate(() => window.kenbuDebug.campFinish(true, 0, 0)); await page.waitForSelector('.bil'); if (await page.$('.usage')) dit('deux notes à la même étape');
  // une bataille perdue à l'étape suivante, écran par écran
  const etape = (kind, ecran, plus = {}) => page.evaluate(([kind, ecran, plus]) => { const d = window.kenbuDebug.campDebug, c = d.c, n = { ...c.nodes[0], id: 900 + c.path.length, kind, goal: undefined, province: 'Shimotsuke' }; c.nodes.push(n); c.path.push(n.id); c.koku = 30;
    c.current = undefined; if (plus.r) c.results[n.id] = plus.r; if (kind === 'village') c.rest = { node: n.id, kind }; else c.rest = undefined; Object.assign(c, plus.c || {}); d.goto(ecran); }, [kind, ecran, plus]);
  await click('[data-act=accept]'); await page.waitForSelector('.lititre'); await etape('bataille', 'arrivee'); await ligne('marche', 'des sandales pour les chevaux');
  await etape('village', 'arrivee'); await ligne('village', 'la petite porte'); await click('[data-act=arrive]'); await click('.tcarnet'); await page.waitForSelector('.campement'); if (await page.$('.usage')) dit('la note du village revient au camp');
  await etape('bataille', 'carnet', { r: 'defaite' }); await ligne('defaite', 'la corde qui se mange');
  await etape('bataille', 'carnet', { r: 'victoire' }); if (await page.$('.usage')) dit('une note sans raison au camp');
  await click('.ct [data-act=arms]'); await click('.ct .wc[data-wpn=wakizashi]'); await ligne('sabre', 'la lame raccourcie');
  // aucun réglage pour les masquer (Hervé, 26/12/2026) ; un ancien réglage « masqués » est oublié
  await click('[data-act=carnetFermer]'); await page.evaluate(() => window.kenbuDebug.campDebug.goto('carte')); await page.waitForSelector('.cmapcv'); await click('[data-act=home]'); await page.click('#aOpt'); await page.click('[data-onglet=partie]'); await page.screenshot({ path: `shots/usages-options-${width}.png` });
  const b = await page.evaluate(() => { const o = document.querySelector('.opage'); return o.scrollHeight > o.clientHeight + 1; }); if (b && height > 700) dit('l\'onglet Partie des Options défile');
  if (await page.$('[data-regle^="usages:"]')) dit('un réglage masque encore les notes');
  await page.evaluate(() => { const k = 'kenbu.usages.v1', g = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...g, masques: true })); }); await page.reload();
  await page.click('#aDecouvrir'); if (await texte('#aUsages') !== 'Au temps des samouraïs') dit('entrée du menu : ' + await texte('#aUsages'));
  await page.screenshot({ path: `shots/usages-menu-${width}.png` }); await page.click('#aUsages'); const n = await page.locator('.usliste button').count(); if (n !== 5) dit(n + ' notes dans la page au lieu des 5 croisées');
  await photo('page'); const av = await texte('.usfiche h1'); await page.keyboard.press('ArrowDown'); if (await texte('.usfiche h1') === av) dit('flèches sans effet dans la page'); await page.keyboard.press('Escape');
  if (await page.$('#usages') || await page.evaluate(() => document.activeElement.id) !== 'aUsages') dit('Échap ne ramène pas au menu');
  // atelier (F9) : toutes les notes, chacune entière à l'écran
  await page.keyboard.press('F9'); await atelier(page, '[data-fait=usages]'); if (await page.locator('.usliste button').count() !== 8) dit('F9 ne montre pas les huit notes');
  for (let i = 0; i < 8; i++) { await page.click(`[data-u="${i}"]`); const r = await page.evaluate(() => { const q = s => document.querySelector('#usages ' + s).getBoundingClientRect(), f = q('.usfiche'), l = q('.usliste'); return [f.top < 8 || f.bottom > innerHeight - 8, l.top < 8 || l.bottom > innerHeight - 8, l.right > f.left, q('h1').right > innerWidth, [...document.querySelectorAll('#usages *')].some(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 15)]; }); if (r.some(Boolean)) dit(`page, note ${i + 1} : mise en page ${r}`); }
  await photo('huit'); await page.click('.usfermer'); if (await page.$('#usages')) dit('« Fermer » sans effet');
  await ctx.close();
}
for (const t of [[1920, 1080], [1366, 768], [1100, 600]]) await tour(...t);
await nav.close(); stop();
if (erreurs.length) { console.log(erreurs.length + ' problème(s)'); process.exit(1); }
console.log('Les usages : tout est bon.');
