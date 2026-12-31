/* Zone de mouvement d'un autre guerrier au survol, adversaire (Hervé, 24/12/2026) ou allié (Hervé, 26/12/2026) : souris sur sa figurine ou sur son portrait, sans clic, la caméra ne bouge pas ;
   exactement les cases des règles ; rien de plus sur le pion qui joue, ni hors des pions, ni une fois le combat fini. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 60000;
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const [terrains, heure] = [(process.env.TERRAINS || 'plaine').split(','), process.env.HEURE || 'jour'];
await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5&heure=' + heure + (process.env.Q || '')); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);
const zone = () => page.evaluate(() => { const a = window.kenbuArena3d; a.renderNow(); return a.zoneMontree(); });
const cam = () => page.evaluate(() => JSON.stringify(window.kenbuArena3d.camState().now));
// sur une machine lente (GitHub, version complète), la souris n'est prise en compte qu'au dessin suivant, parfois plusieurs secondes après :
// attendre ce qui doit arriver, au lieu d'un délai fixe ; si rien n'arrive, la vérification qui suit le signale
const attendre = (f, arg) => page.waitForFunction(f, arg, { polling: 100, timeout: process.env.CI ? 60000 : 10000 }).catch(() => {});
const vide = async () => { await page.mouse.move(800, 6); await attendre(() => !window.kenbuArena3d.zoneMontree() && !document.querySelector('.etiq .qui')); };

for (const terrain of terrains) {
  await page.evaluate(t => window.kenbuDebug.arenaTest(t), terrain);
  await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A, a = window.kenbuArena3d; return a.figurines === 'ok' && a.objets !== 'charge' && a.solsLoaded >= 2 && !A.winner && d.Arena.fighter(A, A.active).owner === 0; });
  // un ennemi avancé au milieu, gêné par un pion d'Hervé collé à lui
  const p = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, a = window.kenbuArena3d, foe = A.fighters.find(f => f.owner === 1), moi = A.fighters.find(f => f.owner === 0 && f.id !== A.active) || A.fighters.find(f => f.owner === 0);
    A.obs.delete('2,3'); A.obs.delete('2,4');
    // un ennemi a pu jouer avant et se trouver déjà là : il prend la place laissée, jamais deux pions sur une case
    const poser = (f, x, y) => { const la = A.fighters.find(o => o !== f && o.x === x && o.y === y); if (la) [la.x, la.y] = [f.x, f.y]; [f.x, f.y] = [x, y]; };
    poser(foe, 2, 3); poser(moi, 2, 4); d.render(); a.overview(); a.renderNow();
    const sur = f => { const h = a.headScreen(f.id), c = a.cellScreen(f.x, f.y); return { id: f.id, joue: f.id === A.active, x: h.x * 0.6 + c.x * 0.4, y: h.y * 0.6 + c.y * 0.4 }; };
    return { foe: sur(foe), moi: sur(moi), cases: [...d.Arena.reach(A, foe).keys()].sort(), casesMoi: [...d.Arena.reach(A, moi).keys()].sort() }; });
  await vide(); if (await zone()) note(terrain, 'zone montrée sans survol');
  const avant = await cam();
  await page.screenshot({ path: `shots/survol-ennemi-${terrain}-${heure}-avant.png` });
  await page.mouse.move(p.foe.x, p.foe.y); await attendre(id => window.kenbuArena3d.zoneMontree()?.id === id, p.foe.id);
  let z = await zone();
  if (!z || z.id !== p.foe.id || z.camp !== 'ennemi' || z.traits || z.cases.sort().join() !== p.cases.join()) note(terrain, 'zone absente ou fausse au survol de la figurine ' + JSON.stringify({ z, p }));
  if (await cam() !== avant) note(terrain, 'la caméra a bougé');
  await page.screenshot({ path: `shots/survol-ennemi-${terrain}-${heure}.png` });
  // les pions bougent pendant qu'on regarde : la zone suit
  const n = await page.evaluate(id => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, id), m = f.move; f.move = 1; d.render(); window.kenbuArena3d.renderNow(); const n = window.kenbuArena3d.zoneMontree()?.cases.length, w = d.Arena.reach(A, f).size; f.move = m; d.render(); return { n, w }; }, p.foe.id);
  if (n.n !== n.w) note(terrain, 'zone pas remise à jour ' + JSON.stringify(n));
  // sa barre de vie se dessine par-dessus les cases posées (elles la couvraient sur les maquettes, 26/12/2026)
  if (!await page.evaluate(id => { const a = window.kenbuArena3d, hp = a.figs.get(id).obj.getObjectByName('hp'); return [...a.zoneGroup.children, ...a.markGroup.children].every(o => o.renderOrder < hp.renderOrder); }, p.foe.id)) note(terrain, 'barre de vie sous les cases posées');
  // un allié : sa zone aussi, à la couleur du clan (Hervé, 26/12/2026) ; la zone du pion qui joue reste là, plus pâle
  await vide(); await page.mouse.move(p.moi.x, p.moi.y); if (!p.moi.joue) await attendre(id => window.kenbuArena3d.zoneMontree()?.id === id, p.moi.id); z = await zone();
  if (p.moi.joue ? z : z?.id !== p.moi.id || z.camp !== 'allie' || z.cases.sort().join() !== p.casesMoi.join()) note(terrain, 'zone d\'un allié absente ou fausse ' + JSON.stringify({ z, p }));
  if (!p.moi.joue && !(await page.evaluate(() => window.kenbuArena3d.zone().cases.length))) note(terrain, 'la zone du pion qui joue a disparu au survol d\'un allié');
  if (await cam() !== avant) note(terrain, 'la caméra a bougé au survol d\'un allié');
  await page.screenshot({ path: `shots/survol-allie-${terrain}-${heure}.png` });
  // le pion qui joue : sa zone est déjà montrée, rien de plus
  await vide(); const j = await page.evaluate(() => { const A = window.kenbuDebug.arena.A, a = window.kenbuArena3d, f = window.kenbuDebug.Arena.fighter(A, A.active), h = a.headScreen(f.id), c = a.cellScreen(f.x, f.y); return { x: h.x * 0.6 + c.x * 0.4, y: h.y * 0.6 + c.y * 0.4 }; });
  await page.mouse.move(j.x, j.y); await attendre(() => document.querySelector('.etiq .qui')); if (await zone()) note(terrain, 'seconde zone sur le pion qui joue');
  await vide(); if (await zone()) note(terrain, 'zone encore là hors du pion');
  // portrait de la file
  const tuile = `#afrise .ftile.p1[data-fig="${p.foe.id}"]`; await page.hover(tuile); z = await zone();
  if (z?.id !== p.foe.id || await cam() !== avant) note(terrain, 'portrait survolé : zone absente ou caméra déplacée');
  if (await page.evaluate(() => window.kenbuDebug.arenaFocus) !== null) note(terrain, 'le survol choisit le pion');
  await vide(); if (await zone()) note(terrain, 'zone encore là hors du portrait');
  // cible à portée (Hervé, 24 et 25/12/2026) : viser pour frapper ne montre pas la zone tout de suite, mais elle vient si la souris s'arrête ; le portrait la montre toujours
  const c = await page.evaluate(id => { const d = window.kenbuDebug, A = d.arena.A, a = window.kenbuArena3d, f = d.Arena.fighter(A, A.active), foe = d.Arena.fighter(A, id), autre = A.fighters.find(o => o.x === 2 && o.y === 4);
    if (autre !== f) [f.x, f.y, autre.x, autre.y] = [autre.x, autre.y, f.x, f.y]; d.render(); a.renderNow(); const h = a.headScreen(id), q = a.cellScreen(foe.x, foe.y);
    return { cible: d.Arena.targets(A, f).some(t => t.id === id), x: h.x * 0.6 + q.x * 0.4, y: h.y * 0.6 + q.y * 0.4 }; }, p.foe.id);
  // rien n'est dessiné pendant la mesure : sans carte graphique, une seule image dure plus que le délai mesuré
  await page.evaluate(() => { window.kenbuArena3d.dessiner = () => {}; });
  await page.evaluate(() => { const t = window.temps = {}; clearInterval(window.rel); window.rel = setInterval(() => { if (t.vu === undefined && document.querySelector('.etiq .qui')) t.vu = performance.now(); if (t.zone === undefined && window.kenbuArena3d.zoneMontree()) t.zone = performance.now(); }, 5); });
  await page.mouse.move(c.x, c.y); await attendre(() => window.temps.zone !== undefined); const t = await page.evaluate(() => { clearInterval(window.rel); delete window.kenbuArena3d.dessiner; return window.temps; });
  if (!c.cible || (await zone())?.id !== p.foe.id) note(terrain, 'cible à portée : zone absente quand la souris s\'arrête ' + JSON.stringify(c)); else if (t.zone - t.vu < 500) note(terrain, 'cible à portée : zone montrée tout de suite ' + JSON.stringify(t));
  if (!(await page.isVisible('.etiq .qui'))) note(terrain, 'souris hors de la cible');
  await page.hover(tuile); if (!(await zone())) note(terrain, 'portrait d\'une cible : zone absente'); await vide();
}
// combat fini, souris toujours sur le pion : plus rien
await page.hover('#afrise .ftile.p1'); if (!(await zone())) note('fin', 'zone absente avant la fin');
await page.evaluate(() => { const d = window.kenbuDebug; d.arena.A = { ...d.arena.A, winner: 'att' }; d.render(); }); if (await zone()) note('fin', 'zone encore là après le combat');
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
