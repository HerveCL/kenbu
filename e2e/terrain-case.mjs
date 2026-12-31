/* Nom du terrain d'une case du plateau (choix A d'Hervé, 24/12/2026) : la souris s'arrête, le nom apparaît et reste tant qu'elle bouge dans la case ; elle en sort ou clique, il s'efface.
   Le clic garde son seul rôle : choisir ou déplacer un pion. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const NOMS = { plaine: 'Plaine', bambou: 'Forêt', colline: 'Colline', riziere: 'Marais' }, visible = () => page.isVisible('#casetip');
const arrete = async p => { await page.mouse.move(700, 5); await page.mouse.move(p.x + 3, p.y); await page.mouse.move(p.x, p.y); await page.waitForSelector('#casetip:not([hidden])'); };
const lit = () => page.evaluate(() => { const e = document.querySelector('#casetip'), r = e.getBoundingClientRect(), s = getComputedStyle(e); return { t: e.textContent, x: r.x + r.width / 2, bas: r.bottom, gauche: r.x, haut: r.y, droite: r.right, px: parseFloat(s.fontSize), police: s.fontFamily }; });
try {
  await page.goto(base + '?notuto&seed=8' + (process.env.COMPLET ? '' : '&leger')); await page.evaluate(() => { window.kenbuFast = true; });
  if (await page.isVisible('#aNew')) await click('#aNew');
  await click('#composer'); await click('#randClan'); await click('#toPlace');
  await page.waitForFunction(() => window.kenbu3d?.objets === 'ok' && window.kenbu3d.figurines === 'ok');
  const cases = () => page.evaluate(() => { const b = window.kenbu3d, vus = {}; for (const c of b.last.cells) { const t = b.last.terrain[c.q + ',' + c.r]; if (vus[t] || b.last.pawns.some(p => p.q === c.q && p.r === c.r)) continue; const p = b.tapCell(c.q, c.r); if (p) vus[t] = { ...p, ...c, t, x: p.x, y: p.y }; } return Object.values(vus); });
  { const c = (await cases())[0]; await arrete(c); ok((await lit()).t === NOMS[c.t], 'pendant le placement : ' + NOMS[c.t]); }
  await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d.walkLeft() === 0);
  const l = await cases(); ok(l.length >= 3, `${l.length} terrains différents sur ce plateau`);
  for (const c of l) { await arrete(c); const e = await lit(), m = await page.evaluate(c => window.kenbu3d.screenOf(c.q, c.r), c);
    ok(e.t === NOMS[c.t] && Math.abs(e.x - m.x) < 12 && e.bas < m.y && e.haut > 0 && e.gauche > 0 && e.droite < 1366, `${NOMS[c.t]} : écrit au-dessus de sa case`); ok(e.px >= 15 && /Faustina/.test(e.police), 'taille et police du jeu');
    // la souris bouge dans la case, presque jusqu'aux bords : le nom ne s'efface jamais, même un instant (Hervé, 24/12/2026 : il clignotait, surtout sur la colline)
    const pts = await page.evaluate(c => { const b = window.kenbu3d, p = [], o = b.screenOf(c.q, c.r), v = b.cells.filter(k => Math.max(Math.abs(k.q - c.q), Math.abs(k.r - c.r), Math.abs(k.q + k.r - c.q - c.r)) === 1).map(k => b.screenOf(k.q, k.r)), rx = Math.max(...v.map(k => Math.abs(k.x - o.x))) / 2;
      for (let i = 0; i <= 24; i++) { const a = i * Math.PI / 12, k = 0.2 + 0.6 * (i / 24); p.push({ x: o.x + Math.cos(a) * rx * k, y: o.y + Math.sin(a) * rx * k * 0.55 }); }
      window.eff = 0; window.obs?.disconnect(); (window.obs = new MutationObserver(() => window.eff++)).observe(document.querySelector('#casetip'), { attributes: true, attributeFilter: ['hidden'] }); return p; }, c);
    for (const p of pts) { await page.mouse.move(p.x, p.y); await page.mouse.move(p.x + 1, p.y + 1); }
    ok(await visible() && await page.evaluate(() => window.eff) === 0, `${NOMS[c.t]} : le nom reste quand la souris bouge dans la case`); }
  await page.screenshot({ path: 'shots/terrain-case.png' });
  await page.mouse.move(l[0].x, l[0].y); ok(!(await visible()), 'la souris repart : le nom s’efface');
  // la souris qui traverse le plateau sans s'arrêter n'affiche rien
  await page.evaluate(() => { window.vus = 0; new MutationObserver(() => { if (!document.querySelector('#casetip').hidden) window.vus++; }).observe(document.querySelector('#casetip'), { attributes: true }); });
  await page.evaluate(async () => { const c = document.querySelector('#board3d'), r = c.getBoundingClientRect(); for (let i = 0; i < 30; i++) { c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.x + 200 + i * 25, clientY: r.y + 300, pointerType: 'mouse', bubbles: true })); await new Promise(f => setTimeout(f, 30)); } c.dispatchEvent(new PointerEvent('pointerleave')); });
  await page.waitForTimeout(700); ok(await page.evaluate(() => window.vus) === 0, 'aucune étiquette tant que la souris bouge');
  // le clic garde son rôle : le pion choisi va sur la case dont on vient de lire le nom
  const m = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; for (const u of g.units.filter(u => u.owner === 0)) for (const v of d.S.reachable(g, u).values()) if (!v.attack && !g.units.some(o => o.q === v.q && o.r === v.r) && window.kenbu3d.tapUnit(u.id) && window.kenbu3d.tapCell(v.q, v.r)) return { id: u.id, q: v.q, r: v.r, t: g.terrain[v.q + ',' + v.r] }; });
  const u = await page.evaluate(id => window.kenbu3d.tapUnit(id), m.id); await page.mouse.click(u.x, u.y); ok(await page.evaluate(() => window.kenbuDebug.selected) === m.id, 'pion choisi');
  const c = await page.evaluate(m => window.kenbu3d.tapCell(m.q, m.r), m); await arrete(c); ok((await lit()).t === NOMS[m.t], 'pion choisi : le nom de la case où il peut aller');
  await page.screenshot({ path: 'shots/terrain-case-pion.png' });
  await page.mouse.click(c.x, c.y); const f = await page.evaluate(id => { const u = window.kenbuDebug.game.units.find(u => u.id === id); return { q: u.q, r: u.r }; }, m.id);
  ok(f.q === m.q && f.r === m.r && !(await visible()), 'un clic déplace le pion et efface le nom');
} catch (e) { ok(false, String(e)); }
await browser.close(); stop();
console.log(errors.length ? 'ERREURS : ' + errors.length : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
