/* Atelier des décors (F9, module d'administrateur, 23/12/2026) : chaque réglage change vraiment l'image, l'interface se cache et revient,
   et la partie sauvegardée comme les réglages du joueur ressortent intacts. */
import { chromium } from 'playwright';
import { serveur, lancerChrome, atelier } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
const click = async s => { await page.waitForSelector(s + ':not([disabled])'); await page.click(s); };
const A = s => atelier(page, s), pret = () => page.waitForFunction(() => { const v = window.kenbuDebug.arena ? window.kenbuArena3d : window.kenbu3d; return v?.objets === 'ok' && document.querySelector('#atelier [data-dit]').textContent === ''; });
const garde = () => page.evaluate(() => JSON.stringify([localStorage.getItem('kenbu.settings.v1'), Object.keys(localStorage).filter(k => /save/.test(k)).map(k => localStorage.getItem(k))]));
const etat = () => page.evaluate(() => { const d = window.kenbuDebug; return { arene: d.arena?.c.terrain || null, saison: d.saison, pays: d.game.pays, bois: Object.values(d.game.terrain).filter(t => t === 'bambou').length, reste: Math.max(...['colline', 'riziere'].map(k => Object.values(d.game.terrain).filter(t => t === k).length)), lieu: window.kenbu3d?.decor?.getObjectByName('abords')?.userData.lieu }; });

await page.goto(base + '?leger&notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; localStorage.setItem('kenbu.settings.v1', JSON.stringify({ aiLevel: 'facile', autoDouble: false })); });
await page.reload(); await page.evaluate(() => { window.kenbuFast = true; });
ok(!await page.$('#atelier'), 'jeu normal : pas d’atelier');
if (await page.isVisible('#aNew')) await click('#aNew'); await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d?.objets === 'ok'); await page.waitForTimeout(500);
const avant = await garde(); ok(/"units"/.test(avant.replace(/\\/g, '')), 'une partie est sauvegardée avant d’ouvrir l’atelier');
await page.keyboard.press('F9'); await page.waitForSelector('#atelier'); await pret(); let e = await etat(); ok(!e.arene && e.lieu, 'F9 : plateau et son lieu');
for (const l of ['p-bambou', 'a-plaine', 'a-bambou', 'a-colline', 'a-riziere']) for (const s of l === 'p-bambou' ? ['hiver', 'automne'] : ['hiver']) {
  await A(`[data-lieu=${l}]`); await A(`[data-saison=${s}]`); await pret(); e = await etat();
  ok(e.saison === s && (l[0] === 'a' ? e.arene === l.slice(2) : !e.arene && e.pays === 'bambou' && e.bois >= 10 && e.bois > e.reste), `${l}, ${s}`);
}
ok(await page.isDisabled('#atelier [data-fond=temple]') && await page.isDisabled('#atelier [data-ouvre=fond]') && await page.textContent('#atelier [data-ouvre=fond]') === 'Plateau seulement', 'arène : lieu indisponible, raison écrite');
await A('[data-lieu=p-plaine]'); await A('[data-fond=aucun]'); await pret(); ok(!(await etat()).lieu, 'lieu : aucun');
for (const l of ['temple', 'hameau', 'torrent']) { await A(`[data-fond=${l}]`); await pret(); ok((await etat()).lieu === l, 'lieu : ' + l); }
for (const c of ['Kurogane', 'Yukishiro', 'Shiranami', 'Akagiri', 'Homura', 'Mitsuboshi']) { await A(`[data-clan=${c}]`); await pret(); ok(await page.evaluate(c => window.kenbuDebug.game.clan === c && window.kenbuDebug.TEAM[1] === { Kurogane: '#35312f', Yukishiro: '#e4e4dc', Shiranami: '#33524f', Akagiri: '#553947', Homura: '#b57b43', Mitsuboshi: '#3E4D62' }[c], c), 'adversaire : ' + c); }
// coups décisifs (demande d'Hervé, 26/12/2026) : un clic joue la scène, sans bandeau ni étendard ; à la suite, un clic passe au suivant et Échap arrête
await page.evaluate(() => { window.kenbuFast = false; }); await A('[data-page=coups]'); const film = () => page.evaluate(() => { const a = window.kenbuArena3d; return { on: a.sceneVue().plan, s: a.film?.c.scene ?? null, arene: window.kenbuDebug.arena?.c.terrain }; });
const lance = s => page.waitForFunction(s => { const a = window.kenbuArena3d; return a.sceneVue().plan && a.film.c.scene === s; }, s), fini = () => page.waitForFunction(() => !window.kenbuArena3d.enScene());
await page.waitForFunction(() => /Choisis/.test(document.querySelector('#atelier [data-dit]').textContent)); ok((await film()).arene === 'plaine' && !await page.isVisible('#atelier [data-cam=bas]') && !await page.isVisible('#actionbar'), 'coups décisifs : arène, deux hommes, sans bandeau'); await page.screenshot({ path: 'shots/atelier-coups.png' });
for (const [b, s] of [['genou', 'genou'], ['galop', 'galop'], ['genou', 'genou']]) { await A(`[data-coup=${b}]`); await lance(s); ok(!await page.isVisible('#atelier'), 'scène ' + b + ', panneau caché'); await page.mouse.click(683, 300); await fini(); await page.waitForTimeout(400); ok(await page.isVisible('#atelier') && !await page.evaluate(() => document.querySelector('#etendard')?.children.length), 'puis le panneau revient, sans étendard'); }
await A('[data-lieu=a-riziere]'); await A('[data-fait=suite]'); await lance('duel'); ok((await film()).arene === 'riziere', 'à la suite, dans l’arène choisie'); await page.mouse.click(683, 300); await lance('puissant'); await page.keyboard.press('Escape'); await fini(); await page.waitForTimeout(2500); ok(!(await film()).on && await page.isVisible('#atelier') && !await page.isVisible('#accueil'), 'Échap arrête la suite');
await page.evaluate(() => { window.kenbuFast = true; }); await A('[data-page=decors]'); await A('[data-lieu=p-plaine]'); await pret(); ok(await page.isVisible('#actionbar'), 'retour aux décors, le bandeau revient');
await A('[data-heure=nuit]'); await A('[data-cam=bas]'); ok(await page.evaluate(() => window.kenbu3d.camAngles().tilt < -0.25), 'caméra au plus bas');
// petit panneau (Hervé, 30/12/2026) : ‹ › passe au choix voisin, en boucle ; un seul réglage déplié à la fois ; tout tient, liste la plus longue ouverte, dans chaque onglet
const val = k => page.textContent(`#atelier [data-ouvre=${k}]`), fl = (k, p) => A(`[data-r=${k}][data-pas="${p}"]`);
await A('[data-saison=hiver]'); await pret(); await fl('saison', 1); await pret(); ok(await val('saison') === 'Printemps' && (await etat()).saison === 'printemps', 'flèche : après l’hiver, le printemps'); await fl('saison', -1); await pret(); ok((await etat()).saison === 'hiver', 'flèche : retour à l’hiver');
await A('[data-ouvre=clan]'); ok(await page.locator('#atelier .liste:visible').count() === 1, 'un seul réglage déplié'); await A('[data-ouvre=clan]'); ok(await page.locator('#atelier .liste:visible').count() === 0, 'puis replié');
const tient = async n => { const r = await page.evaluate(() => { const a = document.querySelector('#atelier'), b = a.getBoundingClientRect(), bas = document.querySelector('#actionbar').getBoundingClientRect(); return { bas: Math.round(b.bottom - (document.body.classList.contains('atelier-coup') ? innerHeight : bas.top)), coupe: [...a.querySelectorAll('button')].filter(x => x.getClientRects().length && (x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > b.right)).length }; }); ok(r.bas <= 0 && !r.coupe, n + ' : tient à l’écran ' + JSON.stringify(r)); await page.screenshot({ path: `shots/atelier-${n}.png` }); };
for (const [w, h] of [[1100, 620], [1366, 768]]) { // la plus petite fenêtre du jeu, puis un portable
  await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(600);
  await A('[data-page=decors]'); await tient('decors-' + w); await A('[data-ouvre=lieu]'); await tient('ou-' + w); await A('[data-fait=plus]'); ok(!await page.isVisible('#atelier .liste'), '« Plus… » replie le réglage ouvert'); await tient('plus-' + w); await A('[data-fait=plus]');
  await A('[data-page=jouer]'); ok(!await page.isVisible('#atelier .ligne'), 'onglet « Jouer » : aucun réglage'); await tient('jouer-' + w);
  await A('[data-page=coups]'); await page.waitForFunction(() => /Choisis/.test(document.querySelector('#atelier [data-dit]').textContent)); ok(await page.isVisible('#atelier [data-coup=duel]'), 'coups décisifs : la liste est déjà ouverte'); await tient('coups-' + w);
  await A('[data-page=decors]'); await A('[data-lieu=p-plaine]'); await pret();
}
await A('[data-cam=bas]');
const debord = await page.evaluate(() => { const r = document.querySelector('#atelier').getBoundingClientRect(); return { bas: r.bottom - document.querySelector('#actionbar').getBoundingClientRect().top, coupe: [...document.querySelectorAll('#atelier button')].filter(b => b.getClientRects().length && b.scrollWidth > b.clientWidth + 1).length }; });
ok(debord.bas <= 0 && !debord.coupe, 'panneau au-dessus du bandeau, textes entiers ' + JSON.stringify(debord)); await page.screenshot({ path: 'shots/atelier-panneau.png' });
await A('[data-fait=cacher]'); ok(!await page.isVisible('#atelier') && !await page.isVisible('#menu') && !await page.isVisible('#actionbar'), 'image seule'); await page.screenshot({ path: 'shots/atelier-image.png' });
const pion = await page.evaluate(() => window.kenbuDebug.selected); await page.mouse.click(683, 400); ok(await page.isVisible('#atelier') && await page.evaluate(() => window.kenbuDebug.selected) === pion, 'un clic ramène l’interface sans rien choisir');
await A('[data-fait=defile]'); const s0 = (await etat()).saison; await page.waitForFunction(s => window.kenbuDebug.saison !== s, s0); ok(true, 'le défilement change d’image'); await A('[data-fait=defile]'); await pret();
await A('[data-fait=quitter]'); ok(!await page.$('#atelier') && await page.isVisible('#aCont'), 'retour au menu, « Continuer » proposé');
ok(await garde() === avant, 'partie et réglages enregistrés intacts');
// première bataille guidée (demande d'Hervé, 26/12/2026) : autant de fois qu'on veut, même après avoir déjà joué, sans rien perdre
const papier = () => page.evaluate(() => { const p = document.querySelector('#papier'); return p.hidden ? null : p.dataset.etape; }), traces = () => page.evaluate(() => localStorage.getItem('kenbu.bonus.v1')), T = await traces();
for (const n of [1, 2]) { await page.keyboard.press('F9'); await A('[data-fait=guide]'); ok(!await page.$('#atelier') && await papier() === 'pose', 'bataille guidée lancée, fois ' + n); }
await page.keyboard.press('F9'); await page.waitForSelector('#atelier [data-fait=question]'); ok(await page.isVisible('#atelier [data-fait=question]'), 'rouvert sur « Jouer »'); ok(await papier() === null || !await page.isVisible('#papier'), 'F9 pendant la bataille guidée : son papier part');
await A('[data-fait=question]'); ok(await page.isVisible('#guideNon') && await page.isVisible('#accueil'), 'depuis la question, au menu'); await click('#guideGo'); ok(await papier() === 'pose', 'puis la bataille');
await page.keyboard.press('F9'); await A('[data-fait=quitter]'); ok(await garde() === avant && await traces() === T, 'après la bataille guidée : partie, réglages et papiers déjà lus intacts');
await click('#aCont'); await page.waitForFunction(() => window.kenbu3d?.objets === 'ok'); ok(await page.evaluate(() => window.kenbuDebug.game.units.length > 0 && window.kenbuDebug.game.phase === 'play'), 'la partie reprend');
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('atelier : tout est bon'); process.exit(0);
