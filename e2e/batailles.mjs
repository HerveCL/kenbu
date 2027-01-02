/* Trois batailles de la campagne (Hervé, 02/01/2027) : le messager à l'étendard blanc, le riz du village, les hommes cachés et l'envol d'oies joué une seule fois.
   `BATAILLES=messager,riz,caches` pour n'en jouer que certaines, `TAILLES=1366x768`. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); }, complet = process.argv.includes('--complet');
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const tailles = (process.env.TAILLES || '1920x1080,1366x768').split(',').map(t => t.split('x').map(Number));

async function jouer(quoi, [width, height]) {
  const nom = `bataille-${quoi}-${width}`, ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: quoi === 'caches' ? 'no-preference' : 'reduce' }); ctx.setDefaultTimeout(process.env.CI ? 120000 : 60000);
  const page = await ctx.newPage(), photo = n => page.screenshot({ path: `shots/${nom}-${n}.png` }); page.on('pageerror', e => note(nom, 'erreur JS ' + e.message));
  await page.addInitScript(() => localStorage.setItem('kenbu.tuto.v1', '1'));
  await page.goto(base + '?' + (complet ? '' : 'leger&') + 'seed=4'); await page.click('#aCamp'); await page.click('#composer');
  for (const t of ['roi', 'cavalier', 'monomi']) await page.click(`[data-add="${t}"]`);
  await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  await page.evaluate(k => { const n = window.kenbuDebug.campDebug.c.nodes[0]; if (k === 'caches') n.caches = true; else n.goal = k; }, quoi);
  await page.click('.campagne .go'); await page.waitForSelector('[data-act=arrive]'); await photo('arrivee');
  const arr = await page.evaluate(() => { const f = document.querySelector('.campagne .sheet'); return { t: f.innerText.replace(/\s+/g, ' '), cache: f.scrollHeight - f.clientHeight }; });
  if (arr.cache > 1) note(nom, `arrivée : ${arr.cache} px cachés`);
  if ((quoi === 'caches') !== /À savoir Nos guetteurs ont compté \d hommes\. \d seulement se montrent\./.test(arr.t)) note(nom, 'arrivée, ligne « À savoir » : ' + arr.t);
  await page.click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbu3d?.figurines === 'ok');
  const journal = () => page.evaluate(() => window.kenbuDebug.journal.join(' | '));
  const bande = () => page.evaluate(() => { const e = document.querySelector('.motchamp'), b = e?.getBoundingClientRect(); return e && { t: e.textContent, px: parseFloat(getComputedStyle(e).fontSize), dehors: b.left < 0 || b.right > innerWidth, sur: [...document.querySelectorAll('#objectif,.topbar button,#logTop')].some(x => { const r = x.getBoundingClientRect(); return r.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; }), lignes: Math.round((b.height - 22) / 23) }; });
  const annonce = async re => { await page.waitForSelector('.motchamp'); await photo('annonce'); const b = await bande(); if (!re.test(b.t) || b.px < 15 || b.dehors || b.sur) note(nom, 'annonce ' + JSON.stringify(b)); if (!re.test(await journal())) note(nom, 'annonce absente du journal ' + await journal()); };
  const finir = () => page.evaluate(() => { const g = window.kenbuDebug.game; g.movesLeft = 0; window.kenbuDebug.render(); }).then(() => page.click('#endTurn'));
  if (quoi === 'caches') { // l'envol : au placement, une seule fois
    await page.waitForFunction(() => window.kenbu3d.envol3d().enVol); await page.waitForFunction(() => window.kenbu3d.envol3d().ms > 1900); await photo('oies');
    if (!/Des oies quittent le bois en désordre\./.test(await journal())) note(nom, 'les oies ne sont pas au journal');
    await page.evaluate(() => { if (window.kenbu3d.volee) window.kenbu3d.volee.ms = 5100; }); await page.waitForFunction(() => !window.kenbu3d.envol3d().enVol); // image par image, une machine sans carte graphique mettrait une minute
  }
  await page.emulateMedia({ reducedMotion: 'reduce' }); // la suite sans vent ni souffle : bien plus rapide sans carte graphique
  await page.click('#autoPlace'); await page.waitForTimeout(700); await photo('placement');
  await page.click('#start'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#endTurn, #actionbar .dots')); await page.waitForTimeout(700); await photo('plateau');
  if (quoi !== 'caches') {
    const r = await page.evaluate(() => { const p = document.querySelector('#objectif .opap').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(document.querySelector('#objectif .otx')); return { t: document.querySelector('#objectif').innerText.replace(/\s+/g, ' '), marge: Math.min(...[...g.getClientRects()].filter(x => x.width).map(x => Math.min(x.left - p.left - 7, p.right - x.right - 7, x.top - p.top, p.bottom - x.bottom))) }; });
    if (r.marge < 1 || !(quoi === 'riz' ? /Le riz du village/ : /Le messager.*de ton bord/).test(r.t)) note(nom, 'rouleau ' + JSON.stringify(r));
  }
  if (quoi === 'messager') { // il sort par le bord du joueur : la bataille continue, et la suite est annoncée
    await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, o = g.objective, m = g.units.find(u => u.id === o.cible), nous = g.units.filter(u => u.owner === 0), libre = o.cells.find(k => !g.units.some(u => u.q + ',' + u.r === k)); [m.q, m.r] = libre.split(',').map(Number); nous.forEach((u, i) => { [u.q, u.r] = d.S.CELLS.filter(c => d.S.zoneOf(c.q, c.r) === 1)[i * 2] ? [d.S.CELLS.filter(c => d.S.zoneOf(c.q, c.r) === 1)[i * 2].q, d.S.CELLS.filter(c => d.S.zoneOf(c.q, c.r) === 1)[i * 2].r] : [u.q, u.r]; }); g.units = g.units.filter(u => u.owner === 0 || u === m || !nous.some(x => x.q === u.q && x.r === u.r)); });
    await finir(); await annonce(/Le messager est passé : la prochaine armée ennemie aura une levée de plus\./);
  }
  if (quoi === 'riz') { // l'ennemi finit son tour sur les réserves
    await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, o = g.objective, e = g.units.filter(u => u.owner === 1); e.slice(0, 1).forEach((u, i) => { [u.q, u.r] = o.cells[i].split(',').map(Number); }); d.game.turn = 0; g.units = g.units.filter(u => u.owner === 0 || u === e[0]); });
    if (await page.evaluate(() => window.kenbuDebug.game.objective.brule.length || window.kenbuDebug.game.turnCount)) note(nom, 'le joueur ne commence pas');
    await finir(); await annonce(/L'ennemi a mis le feu à une réserve de riz\.|Une deuxième réserve brûle/);
  }
  if (quoi === 'caches') {
    // plus aucune oie : ni au tour suivant, ni quand le plateau se redessine
    await page.evaluate(() => window.kenbuDebug.render()); await page.waitForTimeout(400);
    const e = await page.evaluate(() => window.kenbu3d.envol3d()); if (e.envolees !== 1 || e.enVol || e.attend) note(nom, 'l\'envol ne se joue pas une seule fois ' + JSON.stringify(e));
    const n = await page.evaluate(() => { const g = window.kenbuDebug.game; g.turnCount = g.caches.tour - 1; return g.caches.units.length; });
    await finir(); await annonce(n > 1 ? /hommes sortent de leur cachette/ : /Un homme sort de sa cachette/);
    if (await page.evaluate(() => !!window.kenbuDebug.game.caches)) note(nom, 'les hommes cachés ne sont pas sortis');
  }
  // un clic la fait partir ; rien ne la ramène
  await page.waitForTimeout(500); await page.mouse.click(width / 2, 20); if (await page.$('.motchamp')) note(nom, 'l\'annonce reste après un clic');
  await ctx.close();
}
const voulues = (process.env.BATAILLES || 'messager,riz,caches').split(',');
for (const q of voulues) for (const t of tailles) await jouer(q, t).catch(e => note(q + ' ' + t.join('x'), e.message.split('\n')[0]));
await browser.close(); stop();
console.log(`batailles : ${errors.length ? errors.length + ' erreur(s)' : 'aucune erreur'}`); if (errors.length) process.exit(1);
