/* L'ordre du taishō et le repli (Hervé, 25/12/2026) à l'écran : signe « Ordre », allié désigné qui joue tout de suite ; signe « Repli », bord du camp montré au survol, le pion sort à pied et reste vivant. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 60000;
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5&saison=' + (process.env.SAISON || 'ete') + '&heure=' + (process.env.HEURE || 'jour') + '&cam=non'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);
/** Pose trois pions contre deux ; c'est au premier des tiens de jouer. Chaque pion : [type, arme, x, y, options]. */
const scene = async (moi, lui) => {
  await page.evaluate(() => { window.kenbuFast = true; window.kenbuDebug.arenaTest('plaine'); });
  await page.waitForFunction(() => { const d = window.kenbuDebug, a = window.kenbuArena3d; return a.figurines === 'ok' && a.objets !== 'charge' && a.solsLoaded >= 2 && !!d.arena; });
  await page.waitForSelector('#aPass:not([disabled])');
  await page.evaluate(([moi, lui]) => { const d = window.kenbuDebug, u = (p, id, owner) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true, revealed: true, name: owner ? 'Ennemi' : 'Zenbei', portrait: id % 4, ...(p[4] || {}) });
    const A = d.Arena.create({ q: 0, r: 0, terrain: 'plaine', att: moi.map((p, i) => u(p, 901 + i, 0)), def: lui.map((p, i) => u(p, 951 + i, 1)) }, { seed: 3, kanabo: 'B', repli: [901, 902, 903, 951, 952, 953] });
    A.obs.clear(); [...moi.map((p, i) => [901 + i, p]), ...lui.map((p, i) => [951 + i, p])].forEach(([id, p]) => { const f = d.Arena.fighter(A, id); f.x = p[2]; f.y = p[3]; if (p[4]?.hp) f.hp = p[4].hp; if (p[4]?.engage) f.engage = true; });
    A.active = 901; A.idx = A.order.indexOf(901); A.moved = false; d.arena.A = A; d.arena.prev = null; d.arena.auto = false; d.render(); window.kenbuArena3d.dessiner = () => {}; window.kenbuArena3d.overview(); window.kenbuArena3d.renderNow(); }, [moi, lui]);
  await page.waitForSelector('#aPass:not([disabled])'); await page.evaluate(() => { window.kenbuFast = false; });
};
/** Milieu de la figurine d'un pion ; `vise` y amène la souris, sans cliquer. */
const corps = id => page.evaluate(id => { const a = window.kenbuArena3d, f = window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, id), p = a.cellScreen(f.x, f.y), h = a.headScreen(id); return { x: (p.x + h.x) / 2, y: (p.y + h.y) / 2 }; }, id);
const vise = async (id, dx = 0, dy = 0) => { const q = await corps(id); await page.mouse.move(800, 6); await page.mouse.move(q.x + dx, q.y + dy); return q; };
const vu = () => page.evaluate(() => { const a = window.kenbuArena3d; return { v: a.viseeMontree(), dmg: a.shown().figs.filter(f => f.dmg).map(f => f.id), pictos: a.shown().figs.filter(f => f.bonus.length).map(f => f.id + ':' + f.bonus.join('+')).sort().join(' '), sabre: getComputedStyle(document.getElementById('arena3d')).cursor.startsWith('url') }; });
const etat = () => page.evaluate(() => { const A = window.kenbuDebug.arena.A, f = window.kenbuDebug.Arena.fighter(A, 901); return { x: f.x, y: f.y, hp: f.hp, active: A.active, moved: A.moved, kit: f.kit }; });
const souris = async (x, y) => { const p = await page.evaluate(([x, y]) => window.kenbuArena3d.cellScreen(x, y), [x, y]); await page.mouse.move(p.x + 3, p.y); await page.mouse.move(p.x, p.y); return p; };
// rien n'est dessiné pendant les gestes (une machine sans carte graphique y passerait des minutes) : seulement au moment de la photo
const photo = async nom => { await page.evaluate(() => { const a = window.kenbuArena3d; delete a.dessiner; a.renderNow(); a.dessiner = () => {}; }); await page.screenshot({ path: `shots/ordre-repli-${nom}.png` }); };

const montre = () => page.evaluate(() => window.kenbuArena3d.ordreRepli());
const fini = () => page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0 && window.kenbuArena3d.fxLeft() === 0);
/** Rien ne déborde du bandeau, ni ne se chevauche. */
const range = async nom => { const r = await page.evaluate(() => { const l = [...document.querySelectorAll('#aturn .asheet, #aturn .afrise, #aturn .steps .sg, #aturn .bact>button')].map(e => ({ n: e.id || e.className, r: e.getBoundingClientRect() })), out = [];
  l.forEach((a, i) => { if (a.r.left < 0 || a.r.right > innerWidth) out.push(a.n + ' sort de l\'écran'); const b = l[i + 1]; if (b && b.r.left < a.r.right - 1) out.push(a.n + ' touche ' + b.n); }); return out; }); if (r.length) note(nom, r.join(' ; ')); };

// 1. l'ordre : le signe, l'allié cerné et l'éventail au survol, puis il joue tout de suite
const trois = [[['roi', 'katana', 3, 7], ['cavalier', 'katana', 1, 5, { name: 'Kanbei' }], ['soldat', 'wakizashi', 5, 5, { name: 'Sakichi' }]], [['roi', 'katana', 1, 1], ['soldat', 'katana', 4, 1], ['soldat', 'yumi', 2, 0]]];
await scene(...trois); if ((await montre()).ordres) note('ordre', 'alliés cernés avant d\'avoir choisi le signe'); if (await page.$('#aRepli')) note('repli', 'signe montré à un pion qui n\'a pas combattu');
await page.hover('#aOrdre'); await page.waitForTimeout(250); await photo('ordre-signe'); await click('#aOrdre'); let m = await montre(); if (m.ordres?.ids.join() !== '902,903') note('ordre', JSON.stringify(m));
let p = await vise(902); m = await montre(); let v = await vu(); if (m.ordres?.vise !== 902 || v.pictos !== '902:ordre' || v.sabre) note('ordre', 'allié désigné ' + JSON.stringify({ m, v })); await photo('ordre-vise');
await vise(951); if ((await vu()).sabre) note('ordre', 'un ennemi est visé pendant le choix');
await page.keyboard.press('Escape'); if ((await montre()).ordres || !await page.$eval('#accueil', e => e.hidden)) note('ordre', 'Échap ne renonce pas'); if ((await etat()).active !== 901) note('ordre', 'renoncer finit le tour');
await click('#aOrdre'); p = await vise(902); await page.mouse.click(p.x, p.y); await page.waitForSelector('#aPass:not([disabled])'); let e = await etat(); v = await vu();
if (e.active !== 902 || !/902:ordre/.test(v.pictos)) note('ordre', 'l\'allié ne joue pas tout de suite ' + JSON.stringify({ e, v })); if (await page.$('#aOrdre')) note('ordre', 'signe montré à un autre que le taishō'); await photo('ordre-joue');
if (!await page.evaluate(() => window.kenbuDebug.arena.A.log.some(l => /donne un ordre : .*Kanbei joue tout de suite/.test(l)))) note('ordre', 'rien dans le journal');
await page.evaluate(() => { const A = window.kenbuDebug.arena.A; A.active = 901; window.kenbuDebug.render(); }); if (await page.$('#aOrdre')) note('ordre', 'deux ordres dans le même combat');
// par le portrait de la file
await scene(...trois); await click('#aOrdre'); await page.click('#afrise [data-fig="903"]'); await page.waitForSelector('#aPass:not([disabled])'); if ((await etat()).active !== 903) note('ordre', 'le portrait ne donne pas l\'ordre');

// 2. le repli : le bord du camp s'éclaire au survol, un clic et il s'en va, vivant
const blesse = [[['soldat', 'katana', 3, 7, { name: 'Sakichi', hp: 5, engage: true }], ['roi', 'katana', 1, 6], ['soldat', 'wakizashi', 4, 6, { name: 'Kisuke' }]], [['cavalier', 'nodachi', 3, 4], ['soldat', 'katana', 1, 3]]];
await scene(...blesse); if ((await montre()).repli.length) note('repli', 'bord montré sans survol'); await page.hover('#aRepli'); m = await montre(); if (m.repli.join() !== 'bord,chemin') note('repli', JSON.stringify(m)); await page.waitForTimeout(250); await photo('repli-survol');
await page.mouse.move(800, 300); if ((await montre()).repli.length) note('repli', 'bord encore montré après le survol');
await click('#aRepli'); await page.waitForFunction(() => window.kenbuArena3d.ordreRepli().partants.length, null, { timeout: 20000 }).catch(() => note('repli', 'il ne sort pas à pied')); await page.waitForTimeout(700); await photo('repli-sort');
e = await page.evaluate(() => { const f = window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901); return { hp: f.hp, replie: f.replie, active: window.kenbuDebug.arena.A.active }; }); if (!e.replie || e.hp !== 5 || e.active === 901) note('repli', JSON.stringify(e));
await page.waitForFunction(() => !window.kenbuArena3d.ordreRepli().partants.length); if (await page.evaluate(() => window.kenbuArena3d.shown().figs.some(f => f.id === 901))) note('repli', 'encore dans l\'arène');
if (!/Repliés/.test(await page.textContent('#afrise'))) note('repli', 'absent de la file « Repliés »'); await photo('repli-apres');
// trop loin : signe éteint, sa raison, et le bord montré quand même
await scene([['soldat', 'katana', 3, 2, { engage: true }], ['roi', 'katana', 1, 7]], [['roi', 'katana', 5, 0]]); await page.hover('#aRepli'); if (await page.getAttribute('#aRepli', 'aria-disabled') !== 'true' || !/trop loin/.test(await page.textContent('#aRepli')) || (await montre()).repli.join() !== 'bord') note('repli', 'trop loin, mais pas dit'); await photo('repli-loin');
await page.click('#aRepli', { force: true }); if ((await etat()).active !== 901) note('repli', 'le signe éteint agit');

// 3. bandeau le plus chargé (garde, ordre, repli, soin), aux largeurs de fenêtre courantes
for (const [w, h] of [[1920, 1080], [1600, 900], [1366, 768], [1280, 720], [1100, 620]]) { await page.setViewportSize({ width: w, height: h });
  await scene([['roi', 'katana', 3, 8, { name: 'Harunobu', hp: 5, kit: 1, engage: true }], ['cavalier', 'katana', 1, 5], ['soldat', 'wakizashi', 5, 5]], trois[1]); await page.waitForTimeout(300); await range(w + ' px'); await photo('bandeau-' + w); }

await browser.close(); stop();
if (errors.length) { console.log(errors.length + ' erreur(s)'); process.exit(1); }
console.log('✓ ordre et repli à l\'écran');
