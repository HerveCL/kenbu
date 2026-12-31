/* Modes d'affichage « Normal » et « Élevé » (Hervé, 27/12/2026) : la ligne d'Options change l'image tout de suite et se garde ; F9 la montre sans
   toucher au choix du joueur ; jeu lent (joué par `kenbuLent`) : « Normal » proposé une seule fois. Photos : shots/qualite-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, atelier } from './serveur.mjs';
mkdirSync('shots', { recursive: true });
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), nav = await lancerChrome(chromium);
const page = await (await nav.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message)); await page.addInitScript(() => localStorage.setItem('kenbu.tuto.v1', '1'));
const garde = () => page.evaluate(() => localStorage.getItem('kenbu.qualite.v1')), pret = () => page.waitForFunction(() => (window.kenbuDebug.arena ? window.kenbuArena3d : window.kenbu3d)?.objets === 'ok');
const herbe = () => page.evaluate(() => { const v = window.kenbuDebug.arena ? window.kenbuArena3d : window.kenbu3d; v.renderNow(); let n = 0; (v.extra || v.decor).traverse(o => { if (o.name === 'herbesHautes') n += o.count; }); return n; });
const options = async () => { await page.click('#menu'); await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); }, retour = async () => { await page.click('#setDone'); await page.click('#aBack'); };
const pose = async q => { await options(); await page.click(`[data-regle="qualite:${q}"]`); await page.screenshot({ path: `shots/qualite-options-${q}.png` }); await retour(); };

await page.goto(base + '?leger&seed=5&heure=jour&saison=ete'); await page.evaluate(() => { window.kenbuFast = true; });
await page.click('#aNew'); await page.click('#composer'); await page.click('#randClan'); await page.click('#toPlace'); await page.click('#autoPlace'); await page.click('#start'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0); await pret();
const plein = await herbe(); await options(); ok(await page.textContent('[data-regle^="qualite:"].on') === 'Élevé' && await garde() === null, '« Élevé » au départ'); await retour();
await pose('normale'); const moins = await herbe(); ok(Math.abs(moins / plein - .6) < .02, `plateau : ${moins} touffes sur ${plein}`); ok(await garde() === 'normale', 'choix gardé');
await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await pret(); const a = await herbe(); await pose('elevee'); const A = await herbe(); ok(Math.abs(a / A - .35) < .02, `arène : ${a} touffes sur ${A}`);
await pose('normale'); await page.reload(); await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); ok(await page.textContent('[data-regle^="qualite:"].on') === 'Normal', 'gardé après avoir fermé le jeu'); await page.click('#setDone');

await page.evaluate(() => { window.kenbuFast = true; }); await page.keyboard.press('F9'); await page.waitForSelector('#atelier'); await atelier(page, '[data-lieu=a-plaine]'); await page.waitForFunction(() => window.kenbuDebug.arena); await pret(); await page.waitForFunction(() => !document.querySelector('#atelier [data-dit]').textContent);
const b = await herbe(); await atelier(page, '[data-qualite=elevee]'); ok(await herbe() > b * 2 && await garde() === 'normale', 'F9 : autre mode montré, choix du joueur intact');
await atelier(page, '[data-fait=mesure]'); await page.waitForFunction(() => /Normal : \d+[^]*Élevé : \d+[^]*Poids en ms[^]*herbe[^]*Image \d+ × \d+, carte ./.test(document.querySelector('#atelier [data-dit]').textContent)); ok(await page.getAttribute('#atelier [data-qualite=elevee]', 'aria-pressed') === 'true', 'mesure des deux modes, puis retour au mode montré');
ok(await herbe() > b * 2 && await page.evaluate(() => { let n = 0; window.kenbuArena3d.scene.traverse(o => { if (o.isMesh && o.name === 'natureGround' && !o.visible) n++; }); return n === 0 && window.kenbuArena3d.renderer.shadowMap.autoUpdate; }), 'tout est remis après la mesure');
const deb = await page.evaluate(() => { return ['#atelier', '#atelier [data-dit]'].every(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; }); }); ok(deb, 'panneau entier'); await page.screenshot({ path: 'shots/qualite-atelier.png' });
await page.keyboard.press('F9'); await page.waitForSelector('#atelier', { state: 'detached' }); await page.waitForSelector('#accueil');

// jeu lent : le papier vient une fois, ne couvre ni le bandeau ni un autre papier, et change de mode d'un clic
await page.evaluate(() => localStorage.clear()); await page.goto(base + '?leger&seed=5&heure=jour&saison=ete'); await page.click('#aNew'); await page.click('#composer'); await page.click('#randClan'); await page.click('#toPlace'); await page.click('#autoPlace'); await page.click('#start').catch(() => {});
await page.waitForFunction(() => window.kenbuDebug.game.phase === 'play'); await pret(); ok(!await page.$('#lent'), 'rien au premier instant');
await page.evaluate(() => window.kenbuLent()); await page.waitForSelector('#lent');
const p = await page.evaluate(() => { const r = document.querySelector('#lent').getBoundingClientRect(), b = document.querySelector('#actionbar').getBoundingClientRect(), t = [...document.querySelectorAll('#lent :is(h3,p,button)')]; return { bas: r.bottom <= b.top, dedans: r.right <= innerWidth && r.top > 0, petits: t.filter(e => parseFloat(getComputedStyle(e).fontSize) < 15 || !/Faustina/.test(getComputedStyle(e).fontFamily)).length }; });
ok(p.bas && p.dedans && !p.petits, 'papier bien placé et lisible ' + JSON.stringify(p)); await page.screenshot({ path: 'shots/qualite-lent.png' });
await page.click('#lent [data-oui]'); ok(!await page.$('#lent') && await garde() === 'normale', '« Passer en Normal » : le papier part, le mode change');
await page.evaluate(() => { localStorage.removeItem('kenbu.qualite.v1'); }); await page.reload(); await page.waitForSelector('#accueil'); await page.evaluate(() => window.kenbuLent()); ok(!await page.$('#lent'), 'jamais proposé deux fois');
await nav.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('qualité : tout est bon'); process.exit(0);
