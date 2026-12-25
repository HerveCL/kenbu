/* Règles de combat de l'étape 1 (Hervé, 24/12/2026) montrées à l'écran dans l'arène : raison d'un bonus au-dessus du chiffre (charge, deux contre un, côte à côte),
   prix à payer pour quitter un ennemi annoncé sur la case, coup reçu avant de s'éloigner, « Annuler » qui rend les PV, kit de soin qui ne prend plus le tour. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 60000;
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5&heure=' + (process.env.HEURE || 'jour') + '&cam=non'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);
/** Pose trois pions contre deux ; c'est au premier des tiens de jouer. Chaque pion : [type, arme, x, y, options]. */
const scene = async (moi, lui) => {
  await page.evaluate(() => { window.kenbuFast = true; window.kenbuDebug.arenaTest('plaine'); });
  await page.waitForFunction(() => { const d = window.kenbuDebug, a = window.kenbuArena3d; return a.figurines === 'ok' && a.objets !== 'charge' && a.solsLoaded >= 2 && !!d.arena; });
  await page.waitForSelector('#aPass:not([disabled])');
  await page.evaluate(([moi, lui]) => { const d = window.kenbuDebug, u = (p, id, owner) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true, revealed: true, name: owner ? 'Ennemi' : 'Zenbei', portrait: id % 4, ...(p[4] || {}) });
    const A = d.Arena.create({ q: 0, r: 0, terrain: 'plaine', att: moi.map((p, i) => u(p, 901 + i, 0)), def: lui.map((p, i) => u(p, 951 + i, 1)) }, { seed: 3, kanabo: 'B' });
    A.obs.clear(); [...moi.map((p, i) => [901 + i, p]), ...lui.map((p, i) => [951 + i, p])].forEach(([id, p]) => { const f = d.Arena.fighter(A, id); f.x = p[2]; f.y = p[3]; if (p[4]?.hp) f.hp = p[4].hp; });
    A.active = 901; A.idx = A.order.indexOf(901); A.moved = false; d.arena.A = A; d.arena.prev = null; d.arena.auto = false; d.render(); window.kenbuArena3d.dessiner = () => {}; window.kenbuArena3d.overview(); window.kenbuArena3d.renderNow(); }, [moi, lui]);
  await page.waitForSelector('#aPass:not([disabled])'); await page.evaluate(() => { window.kenbuFast = false; });
};
const raisons = () => page.evaluate(() => window.kenbuArena3d.raisons());
const etat = () => page.evaluate(() => { const A = window.kenbuDebug.arena.A, f = window.kenbuDebug.Arena.fighter(A, 901); return { x: f.x, y: f.y, hp: f.hp, active: A.active, moved: A.moved, kit: f.kit }; });
const souris = async (x, y) => { const p = await page.evaluate(([x, y]) => window.kenbuArena3d.cellScreen(x, y), [x, y]); await page.mouse.move(p.x + 3, p.y); await page.mouse.move(p.x, p.y); return p; };
// rien n'est dessiné pendant les gestes (une machine sans carte graphique y passerait des minutes) : seulement au moment de la photo
const photo = async nom => { await page.evaluate(() => { const a = window.kenbuArena3d; delete a.dessiner; a.renderNow(); a.dessiner = () => {}; }); await page.screenshot({ path: `shots/regles-combat-${nom}.png` }); };

// 1. deux contre un, et ashigaru côte à côte
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 2, 5]], [['roi', 'wakizashi', 2, 4], ['soldat', 'katana', 5, 0]]);
let r = await raisons(); if (r[951] !== 'deux contre un : DÉG +1') note('deux contre un', JSON.stringify(r)); await photo('deux');
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 5, 7]], [['soldat', 'katana', 2, 4], ['soldat', 'katana', 1, 4]]);
r = await raisons(); if (r[951] !== 'côte à côte : DÉF +1') note('côte à côte', JSON.stringify(r)); await photo('cote');

// 2. charge : annoncée sur la case, puis comptée sur la cible
await scene([['cavalier', 'katana', 2, 6], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 2], ['soldat', 'katana', 5, 0]]);
let p = await souris(2, 3); await page.waitForFunction(() => !document.getElementById('casetip').hidden).catch(() => note('charge', 'pas annoncée sur la case'));
if (!(await page.textContent('#casetip')).includes('charge possible')) note('charge', await page.textContent('#casetip')); await photo('charge-case');
await page.mouse.click(p.x, p.y); await page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0); r = await raisons(); if (r[951] !== 'charge : DÉG +1') note('charge', JSON.stringify(r)); await photo('charge');

// 3. quitter un ennemi : prix annoncé, coup reçu avant de s'éloigner, « Annuler » rend tout
await scene([['soldat', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]);
p = await souris(2, 1); await page.waitForFunction(() => !document.getElementById('casetip').hidden).catch(() => note('quitter', 'prix pas annoncé'));
const dit = await page.textContent('#casetip'), prix = +(/−(\d+) PV en partant/.exec(dit)?.[1] || 0); if (!prix) note('quitter', 'texte : ' + dit); await photo('quitter-case');
const avant = await etat(); await page.mouse.click(p.x, p.y); let e = await etat();
if (e.hp !== avant.hp - prix || !e.moved) note('quitter', 'PV ou case faux ' + JSON.stringify({ avant, e, prix }));
const g = await page.evaluate(() => window.kenbuArena3d.passageVu()); if (!g || !(g.marche > g.impact) || g.par.join() !== '951') note('quitter', 'il doit recevoir le coup avant de marcher ' + JSON.stringify(g));
await page.waitForTimeout(500); await photo('quitter-coup');
await page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0 && window.kenbuArena3d.fxLeft() === 0); await photo('quitter-apres');
await click('#aUndo'); e = await etat(); if (e.hp !== avant.hp || e.y !== 3) note('annuler', JSON.stringify(e));
// un pion plus vif s'en va sans rien, et rien n'est annoncé
await scene([['cavalier', 'wakizashi', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]);
await souris(2, 1); await page.waitForTimeout(300); if (/PV/.test(await page.evaluate(() => { const c = document.getElementById('casetip'); return c.hidden ? '' : c.textContent; }))) note('quitter', 'prix annoncé à un pion plus vif');
// tombé en partant : la main passe à un autre
await scene([['soldat', 'katana', 2, 3, { hp: 1 }], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]);
p = await souris(2, 1); if (!(await page.textContent('#casetip')).includes('†')) note('quitter', 'mort pas annoncée'); await page.mouse.click(p.x, p.y); e = await etat(); if (e.hp > 0 || e.active === 901) note('quitter', 'tombé, mais la main ne passe pas ' + JSON.stringify(e));
// la case d'or attend la fin de sa chute avant de passer au suivant : jamais deux cases allumées
if ((await page.evaluate(() => window.kenbuArena3d.tour().cases)).length) note('quitter', 'la case du suivant est déjà allumée');
await page.waitForTimeout(700); await photo('quitter-mort');
await page.waitForFunction(id => window.kenbuArena3d.tour().cases.join() === String(id), e.active).catch(() => note('quitter', 'la main ne passe pas au suivant'));

// 4. kit de soin : le tour continue
await scene([['roi', 'katana', 2, 3, { hp: 5, kit: 1 }], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 4], ['soldat', 'katana', 5, 0]]);
await click('#aHeal'); e = await etat(); if (e.hp !== 8 || e.active !== 901 || e.kit !== 0 || await page.$('#aHeal')) note('kit', JSON.stringify(e)); r = await page.evaluate(() => window.kenbuDebug.Arena.targets(window.kenbuDebug.arena.A, window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901)).length); if (!r) note('kit', 'ne peut plus frapper'); await photo('kit');

// 5. papier « au bon moment » (Hervé, 25/12/2026) : la règle s'explique la première fois qu'elle compte, une seule fois, sans gêner un clic
const papier = () => page.evaluate(() => { const p = document.getElementById('papier'); return p.hidden ? '' : p.querySelector('h3').textContent; });
const attend = async (nom, m) => { await page.waitForFunction(n => !document.getElementById('papier').hidden && document.querySelector('#papier h3').textContent === n, nom, { timeout: 15000 }).catch(async () => note('papier', `${m} : « ${await papier()} » au lieu de « ${nom} »`)); };
const oublier = () => page.evaluate(() => localStorage.removeItem('kenbu.bonus.v1')), vues = () => page.evaluate(() => localStorage.getItem('kenbu.bonus.v1') || '');
const montre = async (moi, lui) => { await scene(moi, lui); await page.evaluate(() => window.kenbuDebug.render()); }; // la scène est posée en mode rapide, où aucun papier ne sort
const cavalier = [[['cavalier', 'katana', 2, 6], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 2], ['soldat', 'katana', 5, 0]]];
await oublier(); await montre(...cavalier); await attend('La charge', 'charge possible');
const boite = await page.evaluate(() => { const p = document.getElementById('papier').getBoundingClientRect(), b = document.getElementById('actionbar').getBoundingClientRect(), l = document.querySelector('#papier button').getBoundingClientRect();
  return { bas: Math.round(b.top - p.bottom), haut: p.top, coupe: [...document.querySelectorAll('#papier *')].some(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth), dessous: document.elementFromPoint(p.left + 20, p.top + 20).closest('#papier') === null, lien: document.elementFromPoint(l.left + 5, l.top + l.height / 2)?.closest('#papier button') !== null }; });
if (boite.bas < 4 || boite.haut < 0 || boite.coupe || !boite.dessous || !boite.lien) note('papier', 'mal posé, ou il arrête les clics ' + JSON.stringify(boite)); await photo('papier');
p = await souris(2, 3); await page.mouse.click(p.x, p.y); if (await papier()) note('papier', 'reste après un clic'); if ((await etat()).y !== 3) note('papier', 'le clic qui l\'efface ne déplace pas le pion');
await page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0 && window.kenbuArena3d.fxLeft() === 0); await page.waitForTimeout(300); if (await papier()) note('papier', 'un second papier dans le même tour');
// effacé trop vite pour être lu : il revient ; lu : plus jamais, et une autre règle prend sa place
await oublier(); await montre(...cavalier); await attend('La charge', 'deuxième scène'); await page.mouse.click(800, 5); if (await vues()) note('papier', 'compté comme lu en un instant : ' + await vues());
await montre(...cavalier); await attend('La charge', 'effacé trop vite'); await page.waitForTimeout(1600); await page.mouse.click(800, 5); if (await vues() !== 'charge') note('papier', 'lu, mais noté « ' + await vues() + ' »');
await montre(...cavalier); await page.waitForTimeout(900); if (await papier()) note('papier', 'revient après avoir été lu');
await montre([['soldat', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]); await attend('Quitter un ennemi', 'ennemi collé');
await page.click('#papier button'); if (await page.textContent('.rchap .on') !== 'Les bonus' || await papier()) note('papier', 'le lien n\'ouvre pas « Les bonus »'); await page.click('#tSkip');
if (!/quitter/.test(await vues())) note('papier', 'lien suivi, mais pas noté lu');

await browser.close(); stop();
if (errors.length) { console.log(errors.length + ' erreur(s)'); process.exit(1); }
console.log('✓ règles de combat à l\'écran');
