/* Essai des figurines (F9, onglet « Figurines », demande d'Hervé, 27/12/2026) : deux hommes, chacun avec son aspect, dans l'arène et sur le plateau ;
   leur combat se joue pour de vrai, puis ils sont reposés ; en quittant, le jeu retrouve ses figurines. */
import { chromium } from 'playwright';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message)); page.on('console', m => { if (/THREE.*(shader|program)/i.test(m.text())) ok(false, m.text().slice(0, 300)); });
const A = s => page.click('#atelier ' + s), pret = () => page.waitForFunction(() => /Molette/.test(document.querySelector('#atelier [data-dit]').textContent));
const choisi = n => page.evaluate(n => document.querySelector(`#atelier [data-${n}][aria-pressed=true]`)?.dataset[n], n);
await page.goto(base + (LEGER ? '?leger&' : '?') + 'notuto&essai=decors&heure=jour&saison=ete'); await page.evaluate(() => { window.kenbuFast = true; });
await A('[data-page=figs]'); await pret();
const duo = () => page.evaluate(() => window.kenbuDebug.arena?.A.fighters.slice().sort((a, b) => a.owner - b.owner).map(f => f.type + f.owner + f.hp) || null);
ok(JSON.stringify(await duo()) === '["roi018","roi118"]' && await choisi('aspect0') === 'meshy' && await choisi('aspect1') === 'actuel', 'arène : deux taishō, Meshy à gauche, jeu actuel à droite');
const place = await page.evaluate(() => { const r = document.querySelector('#atelier').getBoundingClientRect(), a = window.kenbuDebug.arena.A.fighters.map(f => window.kenbuArena3d.dessusPion(f.id)); return { droite: r.right, bas: r.bottom, bandeau: document.querySelector('#actionbar').getBoundingClientRect().top, x: a.map(p => p.x), coupe: [...document.querySelectorAll('#atelier button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).length }; });
ok(place.x.every(x => x > place.droite && x < 1366) && place.bas <= place.bandeau && !place.coupe, 'les deux hommes sont visibles à côté du panneau ' + JSON.stringify(place));
await page.screenshot({ path: 'shots/figurines-essai-arene.png' });
await A('[data-fait=echanger]'); ok(await choisi('aspect0') === 'actuel' && await choisi('aspect1') === 'meshy' && await page.evaluate(() => !!window.kenbuDebug.arena), 'aspects échangés sans refaire la scène');
await A('[data-aspect0=fin]'); ok(await choisi('aspect0') === 'fin', 'trait fin');
await A('[data-type1=cavalier]'); await A('[data-type0=soldat]'); await pret(); ok(JSON.stringify((await duo()).map(x => x.slice(0, 6))) === '["soldat","cavali"]', 'troupes changées');
// combat mené à son terme par le combat automatique, puis « Continuer » : les hommes sont reposés, tous leurs PV revenus
await page.evaluate(() => { window.kenbuDebug.arena.A.fighters.find(f => f.owner === 1).hp = 1; }); await page.click('#aAuto'); await page.waitForFunction(() => window.kenbuDebug.arena?.done);
await page.click('#aNext'); await page.waitForFunction(() => window.kenbuDebug.arena && !window.kenbuDebug.arena.A.winner); await pret(); ok((await duo()).join() === 'soldat07,cavalier112', 'combat fini : les deux hommes sont reposés ' + await duo());
await A('[data-lieu=p-plaine]'); await pret(); ok(await page.evaluate(() => !window.kenbuDebug.arena && window.kenbuDebug.game.units.map(u => u.type + u.q + ',' + u.r).join(' ')) === 'soldat-1,0 cavalier1,0', 'plateau : face à face au milieu'); await page.screenshot({ path: 'shots/figurines-essai-plateau.png' });
await A('[data-page=decors]'); await page.waitForFunction(() => window.kenbuDebug.game.units.length === 10); ok(!await page.isVisible('#atelier [data-aspect0=fin]'), 'retour aux décors, plateau entier');
await A('[data-fait=quitter]'); ok(!await page.$('#atelier'), 'atelier quitté');
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('essai des figurines : tout est bon'); process.exit(0);
