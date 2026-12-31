/* Filme les petites scènes du menu « Règles du jeu » dans le vrai jeu (Hervé, 23/12/2026 : piste A « La grande page »).
   L'horloge du jeu est figée puis avancée image par image : le film reste fluide même sans carte graphique.
   node tools/regles/film.mjs <but|placement|deplacement|combat|terrains> [--leger] [--sortie=dossier]   (après npm run build ; 2 à 8 min par scène)
   Images et positions du curseur dans <sortie>/<scène>/ ; puis python3 tools/regles/monter.py <sortie>. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serveur, lancerChrome } from '../../e2e/serveur.mjs';

const args = process.argv.slice(2), scene = args.find(a => !a.startsWith('--')), leger = args.includes('--leger');
const sortie = (args.find(a => a.startsWith('--sortie=')) || '--sortie=shots/regles').slice(9) + '/' + scene, PAS = 1000 / 15;
mkdirSync(sortie, { recursive: true });
const { base } = await serveur(), browser = await lancerChrome(chromium), p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
p.setDefaultTimeout(180000); p.on('pageerror', e => { console.error('erreur JS', e.message); process.exitCode = 1; });
await p.addInitScript(() => { // horloge figée par __fige, avancée par __pas
  const pn = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), st = setTimeout.bind(window), ct = clearTimeout.bind(window);
  let T = null, id = 1e6; const q = new Map(), t = new Map();
  performance.now = () => T ?? pn();
  window.requestAnimationFrame = f => { if (T === null) return raf(x => { if (T === null) f(x); else q.set(++id, f); }); q.set(++id, f); return id; };
  window.setTimeout = (f, ms = 0, ...a) => { if (T === null) return st(f, ms, ...a); t.set(++id, { at: T + ms, f: () => f(...a) }); return id; };
  window.clearTimeout = i => { if (!t.delete(i)) ct(i); };
  window.__fige = () => { T = pn(); };
  window.__pas = async ms => { T += ms; for (const [k, v] of [...t]) if (v.at <= T && t.delete(k)) v.f(); const l = [...q]; q.clear(); for (const [, f] of l) f(T); await Promise.resolve(); };
});
await p.goto(base + '?notuto&seed=5&saison=ete&heure=jour' + (leger ? '&leger' : ''));
await p.evaluate(() => { window.kenbuFast = true; });
const clic = async s => { await p.waitForSelector(s + ':not([disabled])'); await p.click(s); };
if (await p.isVisible('#aNew')) await clic('#aNew');
await clic('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await clic(`[data-add="${t}"]`);
await clic('#toPlace');
const pret = a => p.waitForFunction(a => { const o = window[a]; return o && o.objets !== 'charge' && o.figurines !== 'charge' && (a !== 'kenbuArena3d' || !o.bigView() || o.solsLoaded >= 2); }, a);
let vue = 'kenbu3d', n = 0, x = 900, y = 600, visible = true, appui = 0;
const curseur = [], reperes = [];
const fige = () => p.evaluate(v => { const o = window[v]; o.__dessine = Object.getPrototypeOf(o).renderNow; o.renderNow = () => {}; window.__fige(); window.kenbuFast = false; }, vue);
const film = async k => { for (let i = 0; i < k; i++) {
  await p.evaluate(ms => window.__pas(ms), PAS);
  const s = await p.evaluate(v => { const o = window[v]; o.__dessine(); return document.getElementById(v === 'kenbu3d' ? 'board3d' : 'arena3d').toDataURL('image/jpeg', .93); }, vue);
  writeFileSync(`${sortie}/${String(n++).padStart(3, '0')}.jpg`, Buffer.from(s.split(',')[1], 'base64')); curseur.push(visible ? [x, y, appui] : null);
} };
const va = async (o, k = 12) => { const x0 = x, y0 = y; for (let i = 1; i <= k; i++) { const t = i / k, e = t * t * (3 - 2 * t); x = x0 + (o.x - x0) * e; y = y0 + (o.y - y0) * e; await film(1); } };
const clique = async () => { appui = 1; await p.mouse.click(x, y); await film(3); appui = 0; };
/** Le jeu passe à la phrase suivante de la page à cet instant. */
const phrase = () => reperes.push(+(n * PAS / 1000).toFixed(2));
const ev = (f, a) => p.evaluate(f, a);
/** Partie commencée, pions posés aux cases voulues (numéro du pion → case). */
const partie = async m => { await pret('kenbu3d'); await p.click('#autoPlace'); await p.click('#start');
  await p.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbuDebug.game.phase === 'play' && document.querySelector('#actionbar .dots, #endTurn'));
  if (m) await ev(m => { kenbuDebug.game.units.forEach(u => { [u.q, u.r] = m[u.id]; }); kenbuDebug.render(); }, m); await p.waitForTimeout(1500); };

const SCENES = {
  async but() { // le daimyō marche sur un ennemi, ses voisins viendront en renfort
    await partie({ 1: [-2, 2], 2: [-1, 1], 3: [-3, 3], 4: [-1, 2], 5: [3, -1], 6: [0, 3] });
    await ev(() => { const s = kenbu3d.screenOf(-1, 2); kenbu3d.zoomAt(s.x, s.y + 100, 2.1); }); await fige();
    x = 980; y = 200; await film(20); await va(await ev(() => kenbu3d.tapUnit(3)), 14); phrase(); await clique(); await film(10);
    await va(await ev(() => kenbu3d.tapUnit(4) || kenbu3d.tapCell(-1, 2)), 12); await film(3); await clique(); visible = false; await film(20); phrase(); await film(32);
  },
  async placement() {
    await pret('kenbu3d'); await p.waitForTimeout(500); await ev(() => kenbu3d.zoomAt(300, 330, 2.1)); await fige();
    x = 760; y = 560; await film(8);
    for (const c of [[-3, 0], [-2, -1], [-3, 1]]) { await va(await ev(([q, r]) => kenbu3d.screenOf(q, r), c), 10); await clique(); if (c[1] === 1) phrase(); await film(6); }
    await film(26); phrase(); await film(26);
  },
  async deplacement() {
    await partie({ 1: [-3, 0], 2: [-3, 1], 3: [-2, -1], 4: [2, 1], 5: [3, -1], 6: [2, 0] }); await ev(() => kenbu3d.zoomAt(420, 440, 2.1)); await fige();
    await film(6); await va(await ev(() => kenbu3d.tapUnit(2))); await clique(); await film(22);
    phrase(); await va(await ev(() => kenbu3d.tapCell(-1, 1))); await clique(); visible = false; await film(20); phrase(); await film(34);
  },
  async terrains() { // quatre photos, une par terrain, sans pion
    await pret('kenbu3d'); await p.waitForTimeout(500); await fige(); visible = false;
    for (const c of [[-1, 1], [-1, 3], [-1, -1], [-1, 0]]) { await ev(([q, r]) => { kenbu3d.overview(); const s = kenbu3d.screenOf(q, r); kenbu3d.zoomAt(s.x, s.y, 3.2); }, c); await film(1); const s = await ev(([q, r]) => kenbu3d.screenOf(q, r), c); curseur[n - 1] = [s.x, s.y, 0]; }
  },
  async combat() {
    await partie(null);
    await ev(() => { kenbuDebug.game.units.forEach(u => { u.weapon = u.owner ? 'kanabo' : 'katana'; }); kenbuDebug.arenaTest('plaine'); // tes pions, plus rapides, jouent d'abord
      const A = kenbuDebug.arena.A, m = { 1: [4, 6], 2: [0, 7], 3: [2, 6], 4: [2, 3], 5: [0, 0], 6: [4, 2] }; A.obs.clear();
      A.fighters.forEach(f => { [f.x, f.y] = m[f.id]; f.hp = f.max; }); A.active = 3; A.idx = A.order.indexOf(3); A.moved = false; kenbuDebug.render(); });
    vue = 'kenbuArena3d'; await pret(vue); await p.waitForTimeout(1000); await ev(() => { kenbuArena3d.overview(); kenbuArena3d.zoomAt(600, 360, 1.7); }); await fige();
    await film(14); await va(await ev(() => kenbuArena3d.cellScreen(2, 4))); await clique(); await film(20);
    phrase(); await film(14); await va(await ev(() => kenbuArena3d.tapFighter(4)), 9); await film(5); phrase(); await clique(); visible = false; await film(36);
  },
};
await SCENES[scene]();
writeFileSync(sortie + '/film.json', JSON.stringify({ curseur, reperes }));
console.log(scene, n + ' images', JSON.stringify(reperes)); await browser.close(); process.exit();
