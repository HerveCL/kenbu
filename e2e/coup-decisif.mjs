/* Coups décisifs (choix d'Hervé, 26/12/2026) : une courte scène quand un chef ou le dernier ennemi tombe. Vrais clics, vraie horloge : la scène s'ouvre,
   l'écran s'efface puis revient, l'étendard attend, un clic ou Échap passe sans rien faire d'autre ; rien si le joueur l'a coupée, en combat
   automatique, ou s'il demande moins de mouvements. Photos : shots/coup-*.png */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';
mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 45000;
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message)); page.on('console', m => { if (/THREE|WebGL.*(error|INVALID)|shader/i.test(m.text()) && !/GPU stall|deprecated/i.test(m.text())) note('dessin', m.text().slice(0, 300)); });
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5&heure=jour&cam=non'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);

/** Pose le combat : [type, arme, x, y, options] ; `actif` = 901 (toi) ou 951 (l'adversaire). */
const debut = Date.now();
const scene = async (moi, lui, { actif = 901, auto = false } = {}) => {
  console.log(((Date.now() - debut) / 1000).toFixed(0) + ' s', moi[0][0], moi[0][1], 'contre', lui[0][0]);
  await page.evaluate(() => { window.kenbuFast = true; window.kenbuArena3d.sceneVoulue = null; window.kenbuDebug.arenaTest('plaine'); });
  await page.waitForFunction(() => { const d = window.kenbuDebug, a = window.kenbuArena3d; return a.figurines === 'ok' && a.objets !== 'charge' && !!d.arena; }); await page.waitForSelector('#aPass:not([disabled])');
  await page.evaluate(([moi, lui, actif, auto]) => { const d = window.kenbuDebug, u = (p, id, owner) => ({ id, owner, type: p[0], weapon: p[1], q: 0, r: 0, xp: 0, leftZone: true, revealed: true, name: owner ? 'Ennemi' : 'Zenbei', portrait: id % 4, ...(p[4] || {}) });
    const A = d.Arena.create({ q: 0, r: 0, terrain: 'plaine', att: moi.map((p, i) => u(p, 901 + i, 0)), def: lui.map((p, i) => u(p, 951 + i, 1)) }, { seed: 3, kanabo: 'B' });
    A.obs.clear(); [...moi.map((p, i) => [901 + i, p]), ...lui.map((p, i) => [951 + i, p])].forEach(([id, p]) => { const f = d.Arena.fighter(A, id); f.x = p[2]; f.y = p[3]; if (p[4]?.hp) f.hp = p[4].hp; });
    A.active = actif; A.idx = A.order.indexOf(actif); A.moved = false; d.arena.A = A; d.arena.prev = null; d.arena.auto = auto; d.arena.done = false; window.kenbuArena3d.scenesJouees.length = 0; d.render(); window.kenbuArena3d.overview(); window.kenbuArena3d.renderNow(); window.kenbuFast = false; window.kenbuArena3d.dessiner = () => {}; }, [moi, lui, actif, auto]);
};
const vouloir = s => page.evaluate(s => { window.kenbuArena3d.sceneVoulue = s; }, s);
const frapper = async id => { const q = await page.evaluate(id => window.kenbuArena3d.tapFighter(id), id); await page.mouse.move(q.x + 2, q.y); await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y); };
await page.evaluate(() => { window.vueCoup = () => { const a = window.kenbuArena3d, A = window.kenbuDebug.arena?.A, o = s => { const e = document.querySelector(s); return e && !e.hidden ? +getComputedStyle(e).opacity : null; };
  return { ...a.sceneVue(), jouees: a.sceneVue().jouees.join(), efface: document.body.classList.contains('en-scene'), bandeau: o('#actionbar'), fov: a.camera.fov, actif: A?.active, gagnant: A?.winner ?? null, figs: [...a.figs.keys()].length, dessin: a.scene.getObjectByName('sillage') || a.scene.getObjectByName('vol') ? 1 : 0, etendard: !!document.querySelector('#etendard')?.children.length }; }; });
const vue = () => page.evaluate(() => window.vueCoup()), finie = () => page.waitForFunction(() => !window.kenbuArena3d.enScene());
// rien n'est dessiné pendant la scène, sauf au moment des photos : sans carte graphique, chaque image prendrait plus de temps qu'un plan
/** Attend un plan de la scène ; l'état et l'image sont pris au même instant (une photo d'écran dure plus longtemps que la scène sans carte graphique). */
/** `tenir` : la scène reste sur ce plan jusqu'à ce qu'on la passe ; sur une machine lente, elle finirait avant le clic. */
const plan = async (nom, photo, tenir) => { const r = await (await page.waitForFunction(([n, photo, tenir]) => { const a = window.kenbuArena3d; if (a.sceneVue().plan !== n) return null; if (tenir) a.film.c.avancer = () => true; if (photo) { delete a.dessiner; a.dessiner(); a.dessiner = () => {}; } return { v: window.vueCoup(), img: photo ? a.renderer.domElement.toDataURL('image/jpeg', 0.9) : '' }; }, [nom, !!photo, !!tenir])).jsonValue(); if (photo) writeFileSync(`shots/coup-${photo}.jpg`, Buffer.from(r.img.split(',')[1], 'base64')); return r.v; };
const photo = async n => { await page.evaluate(() => { const a = window.kenbuArena3d; delete a.dessiner; a.renderNow(); a.dessiner = () => {}; }); await page.screenshot({ path: `shots/coup-${n}.png` }); };

// 1. le dernier ennemi tombe : la scène entière, puis l'étendard
await scene([['roi', 'katana', 2, 4], ['soldat', 'katana', 0, 7]], [['soldat', 'katana', 2, 3, { hp: 1 }]]);
await vouloir('duel'); const avant = await vue(); await frapper(951); let v = await plan('estampe', 'duel'); const t0 = Date.now();
if (!v.efface || v.bandeau > 0.05 || v.jouees !== 'duel' || v.etendard) note('duel', 'pendant la scène ' + JSON.stringify(v));
await finie(); v = await vue(); if (v.efface || Math.abs(v.fov - avant.fov) > 1e-3 || v.dessin || v.plan) note('duel', 'après la scène ' + JSON.stringify({ v, avant })); if (Date.now() - t0 > 20000) note('duel', 'scène trop longue');
await page.waitForFunction(() => document.querySelector('#etendard')?.children.length); await page.waitForTimeout(500); await photo('duel-fin'); if ((await vue()).bandeau < 0.9) note('duel', 'le bandeau ne revient pas');

// 2. un chef tombe, le combat continue : un clic passe la scène, sans rien faire d'autre ; une seule scène par combat
await scene([['monomi', 'wakizashi', 2, 4], ['roi', 'katana', 4, 5]], [['roi', 'katana', 2, 3, { hp: 1 }], ['soldat', 'katana', 5, 0]]);
await vouloir('bref'); await frapper(951); await plan('coup', 'eclaireur', true); await page.mouse.click(500, 300); await finie(); v = await vue(); if (v.jouees !== 'bref' || v.efface || v.figs !== 3) note('éclaireur', 'passer la scène ' + JSON.stringify(v));
if (await page.evaluate(() => { const f = window.kenbuDebug.arena.A.fighters.find(f => f.id === 902); return f.x + ',' + f.y; }) !== '4,5') note('éclaireur', 'le clic qui passe a joué un coup');
await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A; return A.winner == null && A.active !== 901; }); // le combat reprend

// 3. kanabō et flèche ; Échap passe la scène sans ouvrir le menu
for (const [nom, arme, y] of [['kanabo', 'kanabo', 3], ['fleche', 'yumi', 1]]) {
  await scene([['soldat', arme, 2, 4]], [['roi', 'katana', 2, y, { hp: 1 }]]); await vouloir(nom); await frapper(951); v = await plan('estampe', nom, true); if (v.jouees !== nom) note(nom, JSON.stringify(v));
  await page.keyboard.press('Escape'); await finie(); if (await page.isVisible('#accueil')) note(nom, 'Échap ouvre le menu');
}
// 4. ton chef tombe sous le coup de l'adversaire : lui aussi attend la fin de la scène
await scene([['roi', 'katana', 2, 4, { hp: 1 }], ['soldat', 'katana', 5, 7]], [['cavalier', 'katana', 2, 3]], { actif: 951 });
await page.evaluate(() => window.kenbuDebug.reprendreArene()); v = await plan('chute', 'chef', true); if (!/^(galop|cabre)$/.test(v.jouees)) note('ton chef', JSON.stringify(v)); await page.keyboard.press('Enter'); await finie();

// les autres scènes (Hervé, 26/12/2026 : plusieurs variations) : chacune se joue en entier, les deux hommes bien dans l'image quand elle se fige (à l'arc, le vaincu seul : gros plan)
for (const [nom, type, arme, y, contre = 'soldat'] of [['puissant', 'roi', 'nodachi', 3], ['descendant', 'soldat', 'katana', 3], ['passe', 'soldat', 'wakizashi', 3], ['genou', 'hatamoto', 'katana', 3], ['estoc', 'roi', 'wakizashi', 3], ['tour', 'soldat', 'kanabo', 3], ['balayage', 'roi', 'kanabo', 3], ['masse', 'hatamoto', 'kanabo', 3], ['flecheFace', 'soldat', 'yumi', 1], ['flecheGenoux', 'monomi', 'yumi', 1], ['brefCote', 'monomi', 'wakizashi', 3], ['galop', 'cavalier', 'katana', 3, 'cavalier'], ['cabre', 'cavalier', 'nodachi', 3, 'roi'], ['brefCote', 'soldat', 'katana', 3, 'cavalier']]) {
  await scene([[type, arme, 2, 4]], [[contre, 'katana', 2, y, { hp: 1 }]]); await vouloir(nom); await frapper(951); await plan('entree', null, true);
  const r = await page.evaluate(() => { const a = window.kenbuArena3d, c = a.film.c; delete c.avancer; let t = c.t0, bon = 0, vus = null; const plans = new Set(), ecran = x => { const p = x.obj.position.clone(); p.y += 0.8; p.project(a.camera); return [p.x, p.y].map(v => +v.toFixed(2)); };
    for (; t < c.t0 + c.duree; t += 40) { if (!c.avancer(t)) break; plans.add(c.plan); if (c.plan === 'estampe' && !vus) vus = [ecran(c.a), ecran(c.v)]; bon += [c.a.obj, c.v.obj].every(o => Number.isFinite(o.position.x + o.position.y + o.position.z)) ? 0 : 1; } c.avancer = () => true; return { s: c.scene, plans: [...plans].join(), bon, vus }; });
  if (r.s !== nom || r.bon || !/^entree,.*coup,estampe,(plante,)?chute,retour$/.test(r.plans) || !r.vus || (arme === 'yumi' ? r.vus[1] : r.vus.flat()).some(v => Math.abs(v) > 0.95)) note(nom, JSON.stringify(r));
  await page.mouse.click(500, 300); await finie();
}
// sans rien imposer : jamais deux fois de suite la même
let derniere = ''; for (let i = 0; i < 3; i++) { await scene([['roi', 'katana', 2, 4]], [['soldat', 'katana', 2, 3, { hp: 1 }]]); await frapper(951); v = await plan('entree', null, true); if (!v.jouees || v.jouees === derniere) note('tirage', derniere + ' puis ' + v.jouees); derniere = v.jouees; await page.mouse.click(500, 300); await finie(); }

// 5. pas de scène : un simple homme, combat automatique, réglage coupé, moins de mouvements
const sans = async (nom, moi, lui) => { await scene(moi, lui); await frapper(951); await page.waitForFunction(() => window.kenbuDebug.arena.A.fighters.find(f => f.id === 951).hp <= 0); await page.waitForTimeout(150); v = await vue(); if (v.jouees || v.efface) note(nom, 'une scène s\'ouvre ' + JSON.stringify(v)); };
const duel = [[['roi', 'katana', 2, 4]], [['soldat', 'katana', 2, 3, { hp: 1 }]]];
await sans('simple homme', [['roi', 'katana', 2, 4]], [['soldat', 'katana', 2, 3, { hp: 1 }], ['soldat', 'katana', 5, 0]]);
await page.emulateMedia({ reducedMotion: 'reduce' }); await sans('moins de mouvements', ...duel); await page.emulateMedia({ reducedMotion: 'no-preference' });
await scene(...duel, { auto: true }); await page.evaluate(() => window.kenbuDebug.reprendreArene()); await page.waitForFunction(() => window.kenbuDebug.arena?.A.winner != null); await page.waitForTimeout(150); if ((await vue()).jouees) note('automatique', 'une scène s\'ouvre');
await page.keyboard.press('Escape'); await page.click('#aOpt'); await page.click('[data-onglet=partie]'); await photo('option'); await page.click('[data-regle="scenes:non"]'); await page.click('#setDone'); await page.click('#aBack');
if (!/"scenes":false/.test(await page.evaluate(() => localStorage.getItem('kenbu.commandes.v1')))) note('option', 'réglage non enregistré'); await sans('option coupée', ...duel);

await browser.close(); stop?.();
if (errors.length) { console.error('ÉCHEC :\n' + errors.join('\n')); process.exit(1); } console.log('✓ coups décisifs : scène, étendard, clic qui passe, réglage'); process.exit(0);
