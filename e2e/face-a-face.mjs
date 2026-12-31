/* Attaques dans l'arène, demandes d'Hervé du 23/12/2026 : la cible se tourne vers celui qui l'attaque et tous deux restent face à face après le coup ;
   la case (et le bandeau, la zone, les cibles) du pion suivant ne s'allume qu'une fois l'attaque du précédent finie. Vrais gestes, vrais clics. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 45000;
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5&heure=jour'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
await page.waitForFunction(() => window.kenbuArena3d);

/** Un duel posé à la main : le pion d'Hervé joue, l'ennemi est sur la case `en` ; les autres sont loin. `suivant` = camp de celui qui joue après. */
async function duel(nom, { arme, moi, en, suivant, types = [] }) {
  await page.evaluate(() => { window.kenbuFast = true; window.kenbuDebug.arenaTest('plaine'); });
  await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A; return window.kenbuArena3d.figurines === 'ok' && (A.winner || d.Arena.fighter(A, A.active).owner === 0); });
  const ids = await page.evaluate(({ arme, moi, en, suivant, types }) => { const d = window.kenbuDebug, A = d.arena.A, a = window.kenbuArena3d;
    const f = d.Arena.fighter(A, A.active), foes = A.fighters.filter(o => o.owner === 1), t = foes.find(o => o.type === types[0]) || foes[0];
    A.obs.clear(); A.moved = false; let c = 0; // les autres, serrés dans les coins du fond
    A.fighters.forEach(o => { o.hp = o.max = 12; if (o !== f && o !== t) { o.x = c; o.y = o.owner === 0 ? 7 : 0; c++; } });
    Object.assign(f, { x: moi[0], y: moi[1], weapon: arme, bow: arme === 'yumi', cleave: false, push: false }); Object.assign(t, { x: en[0], y: en[1] });
    // ordre de jeu : après lui, un pion du camp voulu
    A.order = [f.id, ...A.fighters.filter(o => o !== f).sort((x, y) => (y.owner === suivant) - (x.owner === suivant)).map(o => o.id)]; A.idx = 0;
    d.render(); a.overview(); window.kenbuFast = false; d.render();
    return { f: f.id, t: t.id, cible: d.Arena.targets(A, f).some(x => x.id === t.id) }; }, { arme, moi, en, suivant, types });
  if (!ids.cible) return note(nom, 'duel mal posé, cible hors de portée');
  // relevé image par image, dans la page
  await page.evaluate(({ f, t }) => { const a = window.kenbuArena3d, d = window.kenbuDebug, R = window.releve = []; a.fxNeed = []; window.fini = null; a.dessiner = () => {}; clearInterval(window.rel);
    window.rel = setInterval(() => { if (!d.arena || window.fini) return;
      // les gestes avancent ici, sans dessin : une machine sans carte graphique (GitHub, 23/12/2026) ne dessinait aucune image pendant tout le coup
      a.visible = false; a.frame(); const A = d.arena.A, F = id => A.fighters.find(x => x.id === id); R.push({ yf: a.yawOf(f), yt: a.yawOf(t), cases: a.tour().cases, reste: a.fxLeft(), zone: a.zone().cases.length, cibles: a.last.figs.filter(x => x.target).length, actif: d.arena.A.active, bandeau: +document.getElementById('asheet')?.dataset.fig, coup: a.fxNeed[0] || null });
      const z = R[R.length - 1]; if (z.coup && z.reste === 0 && z.cases[0] === z.actif) { a.scene.updateMatrixWorld(true); window.fini = { p: a.cellWorld(F(f).x, F(f).y), q: a.cellWorld(F(t).x, F(t).y), barres: a.shown().figs.filter(x => !x.hpVisible).map(x => x.id + ' ' + x.hpBy) }; } }, 15); }, ids); // une fois la main passée, l'adversaire peut jouer : on ne regarde plus
  const p = await page.evaluate(id => window.kenbuArena3d.tapFighter(id), ids.t); await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => window.releve.some(r => r.coup && r.reste > 0));
  await page.waitForFunction(() => window.fini); await page.evaluate(() => { window.kenbuFast = true; delete window.kenbuArena3d.dessiner; window.kenbuArena3d.renderNow(); });
  await page.screenshot({ path: `shots/desktop-face-${nom}-apres.png` });
  const r = await page.evaluate(({ f, t }) => { clearInterval(window.rel); const { p, q, barres } = window.fini;
    const ec = (x, y) => Math.abs(Math.atan2(Math.sin(x - y), Math.cos(x - y))), vf = Math.atan2(q.x - p.x, q.z - p.z), vt = Math.atan2(p.x - q.x, p.z - q.z), R = window.releve, gestes = R.filter(r => r.coup && r.reste > 0), fin = R.slice(-2);
    let tours = 0; for (let i = 1; i < R.length; i++) tours += ec(R[i].yt, R[i - 1].yt);
    return { ef: Math.max(...fin.map(r => ec(r.yf, vf))), et: Math.max(...fin.map(r => ec(r.yt, vt))), trop: tours - ec(R[0].yt, vt), avance: gestes.filter(r => r.cases.length !== 1 || r.cases[0] !== f || r.zone || r.cibles || r.bandeau !== f).length, n: gestes.length, exemple: gestes.find(r => r.cases[0] !== f || r.zone || r.bandeau !== f), fin: fin[1], barres }; }, ids);
  if (r.ef > 0.06) note(nom, 'l\'attaquant ne reste pas face à sa cible ' + JSON.stringify(r));
  if (r.et > 0.06) note(nom, 'la cible ne fait pas face à son adversaire ' + JSON.stringify(r));
  if (r.trop > 0.1) note(nom, 'la cible se tourne plus d\'une fois ' + JSON.stringify(r));
  if (!r.n || r.avance) note(nom, 'la case, la zone ou le bandeau du pion suivant arrive avant la fin de l\'attaque ' + JSON.stringify(r));
  if (arme === 'yumi') { // la flèche part de la corde et touche au moment où le coup porte (Hervé, 24/12/2026)
    const v = await page.evaluate(() => { const a = window.kenbuArena3d; return { vols: a.volSeen, coup: a.fxNeed[0], reste: !!a.scene.getObjectByName('vol') }; }), f = v.vols[v.vols.length - 1];
    if (!f || !f.images || f.t1 - f.t0 > 300 || v.reste) note(nom, 'flèche absente, trop lente ou restée en l\'air ' + JSON.stringify(v));
  } else if (await page.evaluate(() => window.kenbuArena3d.volSeen.length)) note(nom, 'une flèche sans arc');
  if (r.barres.length) note(nom, 'barre de PV cachée par son propre pion ' + r.barres.join(', '));
}
await duel('cote', { arme: 'katana', moi: [2, 4], en: [2, 3], suivant: 1, types: ['soldat'] });
await duel('fond', { arme: 'nodachi', moi: [3, 4], en: [2, 4], suivant: 0, types: ['cavalier'] });
await duel('devant', { arme: 'kanabo', moi: [2, 4], en: [3, 4], suivant: 0, types: ['roi'] });
await duel('arc', { arme: 'yumi', moi: [1, 5], en: [4, 4], suivant: 1, types: ['soldat'] });

// un cavalier qui reste tourné vers le fond : la croupe de son cheval passe derrière sa barre de PV (GitHub, 25/12/2026 : barre cachée)
{ await page.evaluate(() => { window.kenbuFast = true; window.kenbuDebug.arenaTest('plaine'); }); await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok');
  const r = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, a = window.kenbuArena3d, vus = []; A.obs.clear();
    for (const [o, cx, cy] of [[0, 2, 4], [1, 2, 4], [0, 5, 1], [1, 5, 6]]) { const f = A.fighters.find(x => x.owner === o && x.id !== A.active); f.type = 'cavalier'; A.fighters.forEach((x, i) => { x.x = i % 6; x.y = cy < 4 ? d.Arena.H - 1 : 0; }); f.x = cx; f.y = cy; d.render(); a.renderNow(); // assez loin des autres
      for (let i = 0; i < 12; i++) { const e = a.figs.get(f.id); e.restYaw = e.face = i * Math.PI / 6; d.render(); a.overview(); a.renderNow(); a.scene.updateMatrixWorld(true); const v = a.shown().figs.find(x => x.id === f.id); if (Math.abs(Math.sin((a.yawOf(f.id) - e.face) / 2)) > 0.05) vus.push('pas tourné ' + i * 30); if (!v.hpVisible) vus.push(`camp ${o}, case ${cx},${cy}, ${i * 30}° : ${v.hpBy}`); } }
    return vus; });
  if (r.length) note('cavalier tourné', 'barre de PV cachée ' + r.join(' ; ')); }

await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' problème(s)'); process.exit(1); }
console.log('✓ face à face et passage de la main dans l\'arène');
