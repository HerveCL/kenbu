/* L'éclaireur (monomi) et le garde du corps (hatamoto) à l'écran (Hervé, 25/12/2026) : signe « Protéger », coup reçu à la place de l'allié ; ennemi quitté sans coup ; arme découverte sur le plateau, sans retour en arrière. */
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
await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);
// 0. plateau : l'éclaireur passe à côté d'un ennemi ; son arme est découverte, le journal le dit et « Annuler » disparaît
await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d?.objets === 'ok' && window.kenbu3d.figurines === 'ok' && window.kenbu3d.walkLeft() === 0);
await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, u = (id, owner, type, weapon, q, r, name) => ({ id, owner, type, weapon, q, r, xp: 0, moved: 0, leftZone: true, name, portrait: 2 });
  g.units = [u(1, 0, 'monomi', 'katana', -2, 0, 'Jin'), u(2, 0, 'hatamoto', 'katana', -2, 1, 'Kanbei'), u(3, 0, 'roi', 'katana', -3, 1, 'Harunobu'), u(4, 1, 'cavalier', 'nodachi', 1, 0, 'Takeo'), u(5, 1, 'monomi', 'yumi', 3, -1, 'Sakon'), u(6, 1, 'hatamoto', 'kanabo', 3, 0, 'Genta')]; g.movesLeft = 3; Object.keys(g.terrain).forEach(k => { g.terrain[k] = 'plaine'; }); d.render(); });
await page.waitForTimeout(400); await page.screenshot({ path: 'shots/troupes-plateau.png' });
const avance = async (q, r) => { let c = await page.evaluate(() => window.kenbu3d.tapUnit(1)); await page.mouse.click(c.x, c.y); c = await page.evaluate(([q, r]) => window.kenbu3d.tapCell(q, r), [q, r]); await page.mouse.click(c.x, c.y); await page.waitForFunction(() => window.kenbu3d.walkLeft() === 0); };
const plateau = () => page.evaluate(() => { const g = window.kenbuDebug.game, b = document.getElementById('undo'); return { ou: g.units[0].q, arme: !!g.units.find(u => u.id === 4).revealed, annuler: !!b && !b.disabled && b.getClientRects().length > 0, journal: document.getElementById('logBox')?.textContent || '' }; });
await avance(-1, 0); let pl = await plateau(); if (pl.ou !== -1 || pl.arme || !pl.annuler) note('plateau', 'premier pas ' + JSON.stringify(pl));
await avance(0, 0); pl = await plateau(); if (pl.ou !== 0 || !pl.arme || pl.annuler || !/monomi Jin découvre l'arme du kiba-musha ennemi Takeo : nodachi/.test(pl.journal)) note('plateau', JSON.stringify(pl)); await page.screenshot({ path: 'shots/troupes-decouverte.png' });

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
const photo = async nom => { await page.evaluate(() => { const a = window.kenbuArena3d; delete a.dessiner; a.renderNow(); a.dessiner = () => {}; }); await page.screenshot({ path: `shots/troupes-${nom}.png` }); };

const montre = () => page.evaluate(() => window.kenbuArena3d.ordreRepli());
const fini = () => page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0 && window.kenbuArena3d.fxLeft() === 0);
/** Rien ne déborde du bandeau, ni ne se chevauche. */
const range = async nom => { const r = await page.evaluate(() => { const l = [...document.querySelectorAll('#aturn .asheet, #aturn .afrise, #aturn .steps .sg, #aturn .bact>button')].map(e => ({ n: e.id || e.className, r: e.getBoundingClientRect() })), out = [];
  const mots = [...document.querySelectorAll('#aturn .bact *')].filter(e => !e.closest('.tip, [role=tooltip]')).flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => { const g = document.createRange(); g.selectNodeContents(n); return { n: n.textContent.trim(), r: g.getBoundingClientRect() }; })).filter(m => m.r.width > 1).sort((a, b) => a.r.left - b.r.left);
  mots.forEach((a, i) => { const b = mots[i + 1]; if (b && Math.abs(a.r.top - b.r.top) < 8 && b.r.left - a.r.right < 4) out.push('« ' + a.n + ' » colle à « ' + b.n + ' »'); });
  l.forEach((a, i) => { if (a.r.left < 0 || a.r.right > innerWidth) out.push(a.n + ' sort de l\'écran'); const b = l[i + 1]; if (b && b.r.left < a.r.right - 1) out.push(a.n + ' touche ' + b.n); }); return out; }); if (r.length) note(nom, r.join(' ; ')); };

const pvDe = id => page.evaluate(id => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, id).hp, id);
/** Passe la main au n° `id`, sans jouer. */
const main = id => page.evaluate(id => { const A = window.kenbuDebug.arena.A; A.active = id; A.idx = A.order.indexOf(id); A.moved = false; window.kenbuDebug.render(); }, id);

// 1. protéger : le signe, l'allié cerné, puis l'état au-dessus de lui ; le coup suivant tombe sur le garde du corps
const garde = [[['hatamoto', 'nodachi', 2, 5, { name: 'Kanbei' }], ['roi', 'katana', 2, 4, { name: 'Harunobu' }], ['monomi', 'wakizashi', 5, 6, { name: 'Jin' }]], [['roi', 'katana', 1, 1], ['hatamoto', 'katana', 4, 1], ['monomi', 'yumi', 3, 0]]];
await scene(...garde); await photo('scene'); if ((await montre()).ordres) note('protéger', 'alliés cernés avant d\'avoir choisi le signe');
await page.hover('#aProtege'); await page.waitForTimeout(250); await photo('proteger-signe'); await click('#aProtege'); let m = await montre(); if (m.ordres?.ids.join() !== '902') note('protéger', 'seul l\'allié voisin peut l\'être ' + JSON.stringify(m));
let p = await vise(902); let v = await vu(); if ((await montre()).ordres?.vise !== 902 || v.pictos !== '902:protege') note('protéger', 'allié désigné ' + JSON.stringify(v)); await photo('proteger-vise');
await page.keyboard.press('Escape'); if ((await montre()).ordres) note('protéger', 'Échap ne renonce pas'); await click('#aProtege'); p = await vise(902);
await page.evaluate(() => { window.kenbuDebug.arena.A.order = [901, 951, 902, 903, 952, 953]; window.kenbuDebug.arena.A.idx = 0; }); await page.mouse.click(p.x, p.y);
if (await page.evaluate(() => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901).protege) !== 902) note('protéger', 'le clic ne protège pas'); if (!/902:protege/.test((await vu()).pictos)) note('protéger', 'rien au-dessus de l\'allié protégé ' + JSON.stringify(await vu())); await photo('proteger-etat');
if (!await page.evaluate(() => window.kenbuDebug.arena.A.log.some(l => /Kanbei protège .*Harunobu/.test(l)))) note('protéger', 'rien dans le journal');
// le coup : l'ennemi frappe le daimyō, c'est le garde du corps qui perd des PV, après s'être avancé
const coup = [[['roi', 'katana', 3, 2], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 3, 3, { name: 'Tokiie' }], ['hatamoto', 'katana', 3, 4, { name: 'Genta' }]]];
await scene(...coup); await page.evaluate(() => { window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 952).protege = 951; window.kenbuDebug.render(); }); p = await vise(951); v = await vu(); await photo('coup-vise');
if (v.v?.touches.map(t => t.id).join() !== '952' || v.dmg.join() !== '952') note('coup', 'le garde du corps doit porter le chiffre rouge ' + JSON.stringify(v));
const avant = [await pvDe(951), await pvDe(952)]; await page.mouse.click(p.x, p.y); if (await pvDe(951) !== avant[0] || await pvDe(952) !== avant[1] - v.v.touches[0].dmg) note('coup', 'PV perdus différents de l\'annonce');
const b = await page.evaluate(() => window.kenbuArena3d.bouclierVu()); if (!b) note('coup', 'le garde du corps ne s\'avance pas');
await page.waitForTimeout(900); await photo('coup-pris'); await fini(); await photo('coup-apres'); if (/protege/.test((await vu()).pictos)) note('coup', 'le picto reste après le coup');
// personne à côté : signe éteint, avec sa raison
await scene([['hatamoto', 'katana', 0, 7], ['roi', 'katana', 5, 5]], [['roi', 'katana', 5, 0]]); await page.hover('#aProtege'); if (await page.getAttribute('#aProtege', 'aria-disabled') !== 'true' || !/à côté d'un/.test(await page.textContent('#aProtege'))) note('protéger', 'personne à côté, mais pas dit');
await page.click('#aProtege', { force: true }); if ((await montre()).ordres || (await etat()).active !== 901) note('protéger', 'le signe éteint agit');
await scene([['roi', 'katana', 2, 5], ['hatamoto', 'katana', 2, 4]], [['roi', 'katana', 5, 0]]); if (await page.$('#aProtege')) note('protéger', 'signe montré à un autre que le garde du corps');

// 2. l'éclaireur s'en va sans être frappé : aucun prix annoncé, aucun PV perdu
await scene([['monomi', 'katana', 2, 3], ['roi', 'katana', 0, 7]], [['cavalier', 'wakizashi', 2, 2], ['soldat', 'katana', 5, 0]]); await souris(2, 5); await page.waitForTimeout(300);
if (await page.evaluate(() => { const c = document.getElementById('casetip'); return !c.hidden && /PV/.test(c.textContent); })) note('éclaireur', 'prix annoncé'); await photo('eclaireur-part');
p = await souris(2, 5); await page.mouse.click(p.x, p.y); if ((await etat()).hp !== 7 || (await etat()).y !== 5) note('éclaireur', JSON.stringify(await etat())); await page.waitForTimeout(600); await photo('eclaireur-marche');

// 3. bandeau le plus chargé du garde du corps (garde, protéger, repli, soin), aux largeurs de fenêtre courantes
for (const [w, h] of [[1920, 1080], [1600, 900], [1366, 768], [1280, 720], [1100, 620]]) { await page.setViewportSize({ width: w, height: h });
  await scene([['hatamoto', 'katana', 3, 6, { name: 'Kanbei', hp: 5, kit: 1, engage: true }], ['roi', 'katana', 3, 5], ['monomi', 'wakizashi', 5, 5]], garde[1]); await page.waitForTimeout(300); await range(w + ' px'); await photo('bandeau-' + w); }
await page.setViewportSize({ width: 1600, height: 900 });

await browser.close(); stop();
if (errors.length) { console.log(errors.length + ' erreur(s)'); process.exit(1); }
console.log('✓ éclaireur et garde du corps à l\'écran');
