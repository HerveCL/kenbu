/* Parties complètes jouées dans un vrai navigateur (Playwright) : téléphone, PC, petit téléphone avec plateau de 4.
   Clique réellement sur l'interface, vérifie tutoriel, sauvegarde, arène, fin de partie ; captures dans shots/. */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const PORT = 4173, BASE = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { await fetch(BASE); break; } catch { await new Promise(r => setTimeout(r, 250)); } }

const chrome = existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
const browser = await chromium.launch(chrome);
const errors = [];
const note = (vp, m) => errors.push(vp + ' : ' + m);

for (const vp of [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1280, height: 800 }, { name: 'phone4', width: 360, height: 780, size: 4 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await ctx.newPage();
  page.on('pageerror', e => note(vp.name, 'erreur JS ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) note(vp.name, 'console ' + m.text()); });
  await page.goto(BASE + '?seed=42');

  // 1) tutoriel à la première visite
  if (await page.isHidden('#modal')) note(vp.name, 'tutoriel absent à la première visite');
  await page.screenshot({ path: `shots/${vp.name}-0-tuto.png` });
  for (let i = 0; i < 4; i++) await page.click('#tNext');
  if (vp.name === 'phone') await page.screenshot({ path: `shots/${vp.name}-0b-tuto-last.png` });
  await page.click('#tDone');
  if (!(await page.isHidden('#modal'))) note(vp.name, 'tutoriel ne se ferme pas');
  await page.reload();
  if (!(await page.isHidden('#modal'))) note(vp.name, 'tutoriel réapparaît après la première visite');
  await page.evaluate(() => { window.kenbuFast = true; });

  if (vp.size) { await page.selectOption('#bsize', String(vp.size)); const n = await page.evaluate(() => document.querySelectorAll('polygon.hex').length); if (n !== 37) note(vp.name, 'plateau 4 : ' + n + ' cases'); }
  await page.screenshot({ path: `shots/${vp.name}-1-setup.png`, fullPage: true });
  const clipped = await page.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); return [...document.querySelectorAll('polygon.hex')].filter(p => { const r = p.getBoundingClientRect(); return r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1; }).length; });
  if (clipped) note(vp.name, 'cases coupées hors du plateau : ' + clipped);

  // 2) clan : roi + cavalier + soldat
  await page.click('button[data-add="roi"]'); await page.click('button[data-add="cavalier"]'); await page.click('button[data-add="soldat"]');
  if (await page.isEnabled('button[data-add="soldat"]')) note(vp.name, 'le + reste actif à 6 points');
  await page.click('button[data-del="2"]');
  if (await page.evaluate(() => document.querySelectorAll('.urow').length) !== 2) note(vp.name, 'retrait de pion raté');
  await page.click('button[data-add="soldat"]');
  await page.click('button[data-wc="0:nodachi"]');
  if (!(await page.evaluate(() => document.querySelector('button[data-wc="0:nodachi"]').classList.contains('on')))) note(vp.name, 'choix d\'arme raté');
  await page.screenshot({ path: `shots/${vp.name}-2-clan.png`, fullPage: true });
  await page.click('#toPlace');
  await page.click(`polygon[data-q="0"][data-r="${vp.size === 4 ? 3 : 4}"]`, { force: true });
  if (await page.evaluate(() => window.kenbuDebug.game.units.length) !== 1) note(vp.name, 'placement manuel raté');
  await page.click('#autoPlace'); await page.click('#start');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `shots/${vp.name}-3-start.png`, fullPage: true });

  // 3) partie complète : les coups du joueur sont choisis par l'IA mais joués par de vrais clics
  let guard = 0, modals = 0, arenas = 0, moves = 0, attacks = 0, savedChecked = false;
  const shot = {};
  const once = async (k, path, full = true) => { if (!shot[k]) { shot[k] = 1; await page.screenshot({ path, fullPage: full }); } };
  while (guard++ < 3000) {
    const st = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, ar = d.arena; return { w: g.winner, t: g.turn, modal: !document.getElementById('modal').hidden,
      arena: !!ar, done: ar && ar.done, mine: ar && !ar.done && !ar.A.winner && d.Arena.fighter(ar.A, ar.A.active).owner === 0 && !document.getElementById('aPass').disabled, turnCount: g.turnCount, endable: !!document.getElementById('endTurn') && !document.getElementById('endTurn').disabled }; });
    if (st.arena) {
      await once('arena', `shots/${vp.name}-7-arena.png`);
      if (st.done) { arenas++; await once('arenaEnd', `shots/${vp.name}-8-arena-end.png`); await page.click('#aNext'); continue; }
      if (!st.mine) { await page.waitForTimeout(15); continue; }
      if (arenas % 3 === 2) { await page.click('#aAuto'); continue; }
      const acts = await page.evaluate(() => { const d = window.kenbuDebug; return d.Arena.aiChoose(d.arena.A); });
      for (const a of acts) {
        if (a.type === 'move') { await page.click(`rect.acell[data-x="${a.x}"][data-y="${a.y}"]`, { force: true }); moves++; }
        else if (a.type === 'attack') { await once('atk', `shots/${vp.name}-9-arena-attack.png`); await page.click(`.afig[data-id="${a.id}"]`, { force: true }); attacks++; }
        else await page.click('#aPass');
      }
      continue;
    }
    if (st.modal) { modals++; if (st.w !== null) break; await page.click('#cont'); continue; }
    if (st.w !== null) break;
    if (st.t === 1) { await page.waitForTimeout(20); continue; }

    // 4) sauvegarde : au 3e tour, recharger la page et reprendre la partie
    if (!savedChecked && st.turnCount >= 2) {
      savedChecked = true;
      const before = await page.evaluate(() => JSON.stringify(window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r, u.xp])));
      await page.reload();
      await page.evaluate(() => { window.kenbuFast = true; });
      if (!(await page.isVisible('#resume'))) { note(vp.name, 'pas de bouton « Reprendre » après rechargement'); break; }
      await once('resume', `shots/${vp.name}-4-resume.png`);
      await page.click('#resume');
      const after = await page.evaluate(() => JSON.stringify(window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r, u.xp])));
      if (before !== after) note(vp.name, 'la partie reprise ne correspond pas à la sauvegarde');
      continue;
    }
    const plan = await page.evaluate(() => window.kenbuDebug.S.aiPlan(window.kenbuDebug.game));
    for (const p of plan) {
      await page.click(`.unit[data-id="${p.id}"] .hit`, { force: true });
      await once('sel', `shots/${vp.name}-3b-select.png`);
      const clicked = await page.evaluate(([q, r]) => {
        const g = window.kenbuDebug.game;
        const u = [...document.querySelectorAll('.unit')].find(e => { const un = g.units.find(x => x.id === +e.dataset.id); return un && un.q === q && un.r === r; });
        const el = u ? u.querySelector('.hit') : document.querySelector(`polygon[data-q="${q}"][data-r="${r}"]`);
        el.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true;
      }, [p.q, p.r]);
      if (!clicked) note(vp.name, 'clic de déplacement impossible');
    }
    if (!(await page.isEnabled('#endTurn'))) { note(vp.name, 'fin du tour inactive après le plan'); break; }
    await page.click('#endTurn');
  }
  const fin = await page.evaluate(() => ({ w: window.kenbuDebug.game.winner, turns: window.kenbuDebug.game.turnCount }));
  console.log(vp.name, 'fin', fin, '| fenêtres', modals, '| arènes', arenas, '| déplacements', moves, '| attaques', attacks, '| sauvegarde testée', savedChecked);
  if (!arenas || !moves || !attacks) note(vp.name, 'arène pas assez testée');
  if (fin.w === null) note(vp.name, 'partie non terminée');
  if (!savedChecked) note(vp.name, 'sauvegarde non testée');
  await page.screenshot({ path: `shots/${vp.name}-5-end.png` });
  const txt = await page.textContent('.who'); if (/réfléchit/.test(txt)) note(vp.name, 'statut faux en fin de partie : ' + txt);
  if (await page.$('#endTurn')) note(vp.name, 'bouton Fin du tour encore affiché après la fin de partie');
  await page.click('#look'); await page.screenshot({ path: `shots/${vp.name}-6-board-end.png`, fullPage: true });
  if (await page.evaluate(() => localStorage.getItem('kenbu.save.v1'))) note(vp.name, 'sauvegarde non effacée en fin de partie');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 0) note(vp.name, 'débordement horizontal ' + over);
  await ctx.close();
}

// Ancien nom (Shobu) : un joueur qui a déjà vu le tutoriel ne doit pas le revoir, et l'ancienne clé disparaît.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('shobu.tuto.v1', '1'); } });
  const page = await ctx.newPage();
  await page.goto(BASE + '?seed=42');
  if (!(await page.isHidden('#modal'))) note('migration', 'tutoriel réaffiché malgré l\'ancienne sauvegarde Shobu');
  const keys = await page.evaluate(() => [localStorage.getItem('kenbu.tuto.v1'), localStorage.getItem('shobu.tuto.v1')]);
  if (keys[0] !== '1' || keys[1] !== null) note('migration', 'clés non migrées : ' + JSON.stringify(keys));
  const title = await page.title(), h1 = await page.textContent('h1');
  if (!title.startsWith('Kenbu 剣舞 – La Guerre des clans') || h1.trim() !== 'Kenbu 剣舞') note('migration', 'titre inattendu : ' + title + ' / ' + h1);
  await ctx.close();
}
await browser.close();
server.kill();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR');
process.exit(errors.length ? 1 : 0);
