/* Signe d'attaque du plateau (choix B d'Hervé, 23/12/2026 : sceau rouge aux lames croisées, à la place d'une croix blanche qui disait « interdit ») :
   un sceau par case attaquable, même taille à l'écran quel que soit le zoom, entier à l'écran, et un clic dessus lance l'attaque. */
import { chromium } from 'playwright';
import { serveur, lancerChrome } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
try {
  await page.goto(base + '?notuto&seed=5' + (process.env.COMPLET ? '' : '&leger')); await page.evaluate(() => { window.kenbuFast = true; });
  if (await page.isVisible('#aNew')) await click('#aNew');
  await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbu3d?.objets === 'ok' && window.kenbu3d.figurines === 'ok');
  await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d.walkLeft() === 0);
  // un de mes pions avance au contact de deux ennemis (posés là pour l'essai), puis on le choisit comme le ferait le joueur
  const moi = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, S = d.S, libre = (q, r) => !g.units.some(u => u.q === q && u.r === r);
    const cases = window.kenbu3d.last.cells, voisines = c => cases.filter(o => { const a = o.q - c.q, b = o.r - c.r; return Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)) === 1; });
    const u = g.units.find(u => u.owner === 0), ennemis = g.units.filter(u => u.owner === 1), c = cases.find(c => libre(c.q, c.r) && Math.abs(c.q + c.r / 2) < 1.2 && voisines(c).filter(v => libre(v.q, v.r)).length > 4);
    const v = voisines(c).filter(v => libre(v.q, v.r)); u.q = c.q; u.r = c.r; [v[0], v[v.length - 1]].forEach((x, i) => { ennemis[i].q = x.q; ennemis[i].r = x.r; }); d.render();
    return { id: u.id, attaques: [...S.reachable(g, u).values()].filter(x => x.attack).length }; });
  await page.waitForTimeout(400);
  const p = await page.evaluate(id => window.kenbu3d.tapUnit(id), moi.id); await page.mouse.click(p.x, p.y);
  ok(await page.evaluate(() => window.kenbuDebug.selected) === moi.id, 'pion choisi'); await page.waitForTimeout(600);
  const sceaux = () => page.evaluate(() => window.kenbu3d.sceaux()), avant = await sceaux();
  ok(moi.attaques >= 2 && avant.length === moi.attaques, `un sceau par case attaquable (${avant.length} sur ${moi.attaques})`);
  ok(avant.every(s => s.px > 34 && s.px < 42 && s.x > 20 && s.x < 1346 && s.y > 20 && s.y < 660), 'sceaux entiers à l’écran ' + JSON.stringify(avant.map(s => [s.px, s.x, s.y].map(Math.round))));
  await page.screenshot({ path: 'shots/signe-attaque.png' });
  await page.mouse.move(avant[0].x, avant[0].y); for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(80); } await page.waitForTimeout(400);
  const apres = await sceaux(), zoom = await page.evaluate(() => window.kenbu3d.zoom);
  ok(zoom > 1.5 && apres.every(s => Math.abs(s.px - 38) < 2), `même taille de près (zoom ${zoom.toFixed(1)})`);
  await page.screenshot({ path: 'shots/signe-attaque-zoom.png' });
  await page.keyboard.press('Space'); await page.waitForTimeout(400);
  const s = (await sceaux())[0]; await page.mouse.click(s.x, s.y);
  const u = await page.evaluate(id => { const u = window.kenbuDebug.game.units.find(u => u.id === id); return { q: u.q, r: u.r, attaque: !!u.attacking }; }, moi.id);
  ok(u.attaque && u.q === s.q && u.r === s.r, 'un clic sur le sceau lance l’attaque ' + JSON.stringify(u));
} catch (e) { ok(false, String(e)); }
await browser.close(); stop();
console.log(errors.length ? 'ERREURS : ' + errors.length : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
