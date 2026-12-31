/* Carte de campagne vivante (Hervé, 22/12/2026) : étendard planté, clic sur Mikawa = bataille, marche avec les jours et les saisons qui défilent. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { lancerChrome, serveur } from './serveur.mjs';
mkdirSync('shots', { recursive: true });
/** Fin d'une marche : la fenêtre d'arrivée, ou la question du sanctuaire. */
const ARRIVE = /^(arrivee|sanctuaire|rencontre)$/;
const { base } = await serveur(), nav = await lancerChrome(chromium), bugs = [];
const note = (ou, quoi) => { bugs.push(`${ou} : ${quoi}`); console.log('✗', ou, ':', quoi); };
const campagne = async (taille, opts = {}) => {
  const page = await nav.newPage({ viewport: taille, ...opts }); page.setDefaultTimeout(process.env.CI ? 120000 : 30000); page.on('pageerror', e => note('erreur', e.message));
  await page.addInitScript(() => localStorage.setItem('kenbu.tuto.v1', '1'));
  await page.clock.install(); await page.goto(base + '?leger&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  await page.click('#aCamp'); await page.click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await page.click(`[data-add="${t}"]`);
  await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]'); return page;
};
/** Carte à la k-ième étape, clan posé sur la dernière province traversée. */
const etape = async (page, k) => { await page.evaluate(k => { const d = window.kenbuDebug.campDebug, c = d.c; c.rest = undefined; c.current = undefined; c.step = k; c.path = Array.from({ length: k }, (_, i) => c.nodes.find(n => n.step === i).id);
  c.path.forEach(id => { c.results[id] = 'victoire'; }); d.goto('carte'); }, k); await page.waitForSelector('.cmapcv[data-painted]'); };
const lire = page => page.evaluate(() => { const f = document.querySelector('.drapeau')?.getBoundingClientRect(), j = document.querySelector('.jours'), r = j?.getBoundingClientRect();
  return { x: f?.x, y: f?.y, jour: j ? +j.querySelector('b').textContent.replace(/\D/g, '') : 0, sais: j?.querySelector('em').textContent, dehors: !!r && (r.left < 0 || r.right > innerWidth || r.top < 0) }; });
const essai = async taille => {
  const nom = taille.width + ' px', page = await campagne(taille), ecran = () => page.evaluate(() => window.kenbuDebug.campDebug.screen);
  if (await page.locator('.drapeau').count() !== 1) note(nom, 'pas d\'étendard au départ');
  if (await page.locator('.hit').count() !== 1) note(nom, 'une autre province que Mikawa se voit au départ');
  if (!/Jour 1 · Printemps/.test(await page.textContent('.cart'))) note(nom, 'date du départ absente du rouleau');
  // clic sur Mikawa : la bataille, sans marche même hors du mode rapide
  await page.evaluate(() => { window.kenbuFast = false; }); await page.click('.hit');
  if (await ecran() !== 'arrivee' || !/Mikawa/.test(await page.textContent('.arr .lieu'))) note(nom, 'un clic sur Mikawa ne lance pas la bataille');
  for (const k of [2, 4, 7]) { // été, automne, dernière marche sur le château
    await etape(page, k); const a = await lire(page), but = await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; return c.nodes.find(n => n.step === c.step).id; });
    if (await page.locator('.cart .sais .dots i.d').count() !== k) note(nom, `étape ${k + 1} : les points du rouleau ne suivent pas`);
    // l'horloge de la page avance au pas de l'essai : sur une machine très lente (GitHub, 24/12/2026), la marche passait en deux ou trois images
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000)); await page.evaluate(() => document.querySelector('.campagne .go').click()); const vus = [];
    for (let i = 0; i < 40; i++) { const r = await lire(page); if (!r.jour) { if (ARRIVE.test(await ecran())) break; } else { vus.push(r); if (i === 9) await page.screenshot({ path: `shots/marche-${taille.width}-${k}.png` }); } await page.clock.runFor(170); }
    await page.clock.resume();
    const jours = vus.map(v => v.jour), fin = vus.at(-1);
    if (vus.length < 6 || new Set(jours).size < 5) note(nom, `étape ${k + 1} : les jours ne défilent pas ${jours}`);
    if (jours.some((j, i) => i && j < jours[i - 1])) note(nom, `étape ${k + 1} : les jours reculent ${jours}`);
    if (vus.some(v => v.dehors)) note(nom, `étape ${k + 1} : le compteur sort de l'écran`);
    if (fin && Math.hypot(fin.x - a.x, fin.y - a.y) < 40) note(nom, `étape ${k + 1} : l'étendard n'avance pas`);
    if (new Set(vus.map(v => v.sais)).size !== (k % 2 ? 1 : 2)) note(nom, `étape ${k + 1} : mauvais passage de saison ${[...new Set(vus.map(v => v.sais))]}`);
    if (!ARRIVE.test(await ecran())) note(nom, `étape ${k + 1} : la marche ne finit pas à l'arrivée`);
    if (await page.evaluate(() => window.kenbuDebug.campDebug.c.path.at(-1)) !== but && k === 7) note(nom, 'dernière marche : pas au château');
    await page.evaluate(() => window.kenbuDebug.campDebug.goto('carte')); // date au repos = dernier jour de la marche
    const repos = +(await page.textContent('.cart .t2 b')).replace(/\D/g, ''); if (fin && Math.abs(repos - fin.jour) > 6) note(nom, `étape ${k + 1} : jour ${fin.jour} à l'arrivée, ${repos} dans le rouleau`);
  }
  await etape(page, 3); await page.click('.campagne .go'); await page.waitForTimeout(250); await page.mouse.click(300, 420); // un clic passe la marche
  if (!ARRIVE.test(await ecran())) note(nom, 'un clic ne passe pas la marche');
  await etape(page, 3); await page.click('.campagne .go'); await page.waitForTimeout(250); await page.keyboard.press('Escape'); if (!ARRIVE.test(await ecran())) note(nom, 'Échap ne passe pas la marche');
  await page.close();
};
const calme = async () => { const page = await campagne({ width: 1366, height: 768 }, { reducedMotion: 'reduce' }); await etape(page, 2); await page.evaluate(() => { window.kenbuFast = false; }); await page.click('.campagne .go');
  if (await page.locator('.jours').count() || !ARRIVE.test(await page.evaluate(() => window.kenbuDebug.campDebug.screen))) note('moins de mouvements', 'la marche se joue quand même'); await page.close(); };
/** La carte cache le plateau : il était redessiné sans arrêt dessous, et l'essai s'est bloqué sur GitHub (27/12/2026). */
const cache = async () => { const nom = 'plateau caché', page = await campagne({ width: 1100, height: 640 }), images = () => page.evaluate(() => window.kenbu3d.frames);
  const enPlus = async () => { const avant = await images(); await page.waitForTimeout(4000); return await images() - avant; };
  await page.waitForFunction(() => window.kenbu3d && window.kenbu3d.figurines !== 'charge' && window.kenbu3d.objets !== 'charge'); await page.waitForTimeout(2000);
  await page.evaluate(() => { window.kenbuFast = false; window.kenbu3d.poke(); }); await page.waitForTimeout(500); // l'animation tourne, comme chez un joueur
  const dessous = await enPlus(); if (dessous) note(nom, `redessiné ${dessous} fois sous la carte`);
  await page.click('.hit'); await page.click('.campagne .btn.main'); await page.waitForFunction(() => document.getElementById('campagne').hidden); await page.waitForTimeout(3000);
  if (!await enPlus()) note(nom, 'reste figé une fois la bataille ouverte'); await page.close(); };
// l'un après l'autre : trois pages à la fois, c'était trop pour GitHub (22/12/2026), et parfois en local (24/12/2026)
const essais = [() => essai({ width: 1920, height: 1080 }), () => essai({ width: 1366, height: 768 }), calme, cache];
for (const f of essais) await f();
console.log(bugs.length ? `${bugs.length} problème(s)` : '✓ carte vivante : étendard, bataille d\'un clic, marche, jours et saisons');
process.exit(bugs.length ? 1 : 0);
