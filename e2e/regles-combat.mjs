/* Règles de combat de l'étape 1 (Hervé, 24/12/2026) montrées à l'écran dans l'arène : viser un ennemi (Hervé, 25/12/2026 : sabre à la place de la flèche, dégâts, direction de la charge au sol), attaquer en un seul geste,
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
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);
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
/** Milieu de la figurine d'un pion ; `vise` y amène la souris, sans cliquer. */
const corps = id => page.evaluate(id => { const a = window.kenbuArena3d, f = window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, id), p = a.cellScreen(f.x, f.y), h = a.headScreen(id); return { x: (p.x + h.x) / 2, y: (p.y + h.y) / 2 }; }, id);
const vise = async (id, dx = 0, dy = 0) => { const q = await corps(id); await page.mouse.move(800, 6); await page.mouse.move(q.x + dx, q.y + dy); return q; };
const vu = () => page.evaluate(() => { const a = window.kenbuArena3d; return { v: a.viseeMontree(), dmg: a.shown().figs.filter(f => f.dmg).map(f => f.id), pictos: a.shown().figs.filter(f => f.bonus.length).map(f => f.id + ':' + f.bonus.join('+')).sort().join(' '), sabre: getComputedStyle(document.getElementById('arena3d')).cursor.startsWith('url') }; });
const etat = () => page.evaluate(() => { const A = window.kenbuDebug.arena.A, f = window.kenbuDebug.Arena.fighter(A, 901); return { x: f.x, y: f.y, hp: f.hp, active: A.active, moved: A.moved, kit: f.kit }; });
const souris = async (x, y) => { const p = await page.evaluate(([x, y]) => window.kenbuArena3d.cellScreen(x, y), [x, y]); await page.mouse.move(p.x + 3, p.y); await page.mouse.move(p.x, p.y); return p; };
// rien n'est dessiné pendant les gestes (une machine sans carte graphique y passerait des minutes) : seulement au moment de la photo
const photo = async nom => { await page.evaluate(() => { const a = window.kenbuArena3d; delete a.dessiner; a.renderNow(); a.dessiner = () => {}; }); await page.screenshot({ path: `shots/regles-combat-${nom}.png` }); };

// 1. viser un ennemi : rien au repos ; la souris devient un sabre et montre les dégâts
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 2, 5]], [['roi', 'wakizashi', 2, 4], ['soldat', 'katana', 5, 7]]);
let v = await vu(); if (v.dmg.length || v.v || v.sabre || v.pictos) note('viser', 'quelque chose est montré au repos ' + JSON.stringify(v)); await photo('repos');
await vise(951); v = await vu(); if (!v.sabre || v.dmg.join() !== '951' || v.v?.why.join() !== 'deux' || v.v.de || v.pictos !== '951:deux') note('deux contre un', JSON.stringify(v)); await photo('deux');
await vise(902); v = await vu(); if (v.sabre || v.v || v.dmg.length) note('viser', 'un allié est visé, ou l\'ennemi l\'est encore ' + JSON.stringify(v));
await vise(952); v = await vu(); if (v.sabre || v.v) note('viser', 'ennemi trop loin, mais visé ' + JSON.stringify(v));
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 5, 7]], [['soldat', 'katana', 2, 4], ['soldat', 'katana', 1, 4]]);
// (images d'Hervé, 25/12/2026) côte à côte : son picto reste au-dessus des deux ashigaru, visés ou non
v = await vu(); if (v.pictos !== '951:cote 952:cote') note('côte à côte', 'pictos au repos : ' + v.pictos);
await vise(951); v = await vu(); if (v.v?.why.join() !== 'cote' || v.pictos !== '951:cote 952:cote') note('côte à côte', JSON.stringify(v)); await photo('cote');

// remarques d'Hervé, 25/12/2026 : pas de « deux contre un » tant que le pion n'est pas lui-même au contact, ni de point isolé pour un seul pas
await scene([['roi', 'katana', 2, 6], ['soldat', 'katana', 2, 3]], [['roi', 'wakizashi', 2, 4], ['soldat', 'katana', 5, 0]]);
await vise(951); v = await vu(); if (!v.v?.de || !v.v.why.includes('deux') || v.pictos || v.v.points) note('avancer puis frapper', JSON.stringify(v)); await photo('un-pas');

// 2. charge : annoncée au sol dès qu'on vise ; un seul clic et le cavalier avance puis frappe. Le côté où est la souris choisit d'où part le coup
await scene([['cavalier', 'katana', 2, 6], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 2], ['soldat', 'katana', 5, 0]]);
await vise(951, -18, 12); const autre = (await vu()).v; let p = await vise(951); v = await vu(); await photo('charge');
if (!v.sabre || v.pictos !== '951:charge' || !v.v?.charge || v.v.elan.length !== 2 || !v.v.de) note('charge', JSON.stringify(v)); if (!autre?.de || autre.de.x + ',' + autre.de.y === v.v?.de.x + ',' + v.v?.de.y) note('viser', 'le côté de la souris ne change pas la case ' + JSON.stringify({ autre, v: v.v }));
await page.mouse.click(p.x, p.y); let e = await etat(), pv = await page.evaluate(() => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 951).hp);
if (e.x !== v.v.de.x || e.y !== v.v.de.y || pv !== 18 - v.v.touches[0].dmg) note('un seul geste', JSON.stringify({ e, pv, v }));
if ((await vu()).sabre) note('un seul geste', 'le sabre reste après le clic'); await page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0 && window.kenbuArena3d.fxLeft() === 0); await photo('charge-apres');
// 2 bis. charge au kanabō : la cible ne recule qu'au moment où le coup porte, même si l'écran est redessiné entre-temps (Hervé, 28/12/2026 : elle reculait avant la frappe)
await scene([['cavalier', 'kanabo', 2, 8], ['soldat', 'katana', 0, 9]], [['roi', 'katana', 2, 5], ['soldat', 'katana', 5, 0]]); await vise(951); await page.evaluate(() => { window.recul = []; window.avantRecul = { ...window.kenbuArena3d.figs.get(951).obj.position }; });
{ const q = await corps(951); await page.mouse.click(q.x, q.y); }
const kb = await page.evaluate(async () => { const d = window.kenbuDebug, a = window.kenbuArena3d, e = a.figs.get(951), x0 = window.avantRecul.x, z0 = window.avantRecul.z, bouge = () => Math.hypot(e.obj.position.x - x0, e.obj.position.z - z0); let avant = 0, n = 0; const t0 = performance.now();
  while (performance.now() - t0 < 60000) { d.render(); if (e.hpAt && e.hpAt.t0 > performance.now()) { avant = Math.max(avant, bouge()); n++; } else if (n && bouge() > 0.5) break; await new Promise(r => setTimeout(r, 40)); }
  const A = d.arena.A, f = d.Arena.fighter(A, 951); return { avant, n, apres: bouge(), y: f.y, hp: f.hp, hpAt: !!e.hpAt }; });
if (kb.avant > 0.02 || kb.n < 3 || kb.apres < 0.5) note('charge au kanabō', 'la cible recule avant le coup, ou jamais ' + JSON.stringify(kb)); console.log('kanabō', JSON.stringify(kb));
// un archer tire de loin : une flèche, sans marche
await scene([['roi', 'yumi', 2, 6], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 2], ['soldat', 'katana', 5, 0]]);
await vise(951); v = await vu(); if (!v.sabre || v.v?.de || v.v?.touches[0].melee) note('arc', JSON.stringify(v));
// quitter un ennemi pour en frapper un autre : le prix est annoncé sur la case, et le coup reçu passe avant le sien
await scene([['soldat', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 4], ['soldat', 'katana', 4, 2]]);
p = await vise(952); v = await vu(); if (!v.v?.de || !/−\d+ PV en partant/.test(await page.textContent('#casetip')) || await page.evaluate(() => document.getElementById('casetip').hidden)) note('viser en partant', JSON.stringify(v)); await photo('viser-quitte');
const a0 = await etat(); await page.mouse.click(p.x, p.y); if ((await etat()).hp >= a0.hp) note('viser en partant', 'rien reçu en partant');
await page.waitForFunction(m => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 952).hp === 7 - m, v.v?.touches[0].dmg, { timeout: 20000 }).catch(() => note('viser en partant', 'il ne frappe pas après sa marche'));
// au doigt : le premier toucher montre, le second frappe
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 2, 5], ['soldat', 'katana', 5, 0]]);
const doigt = async () => { const q = await corps(951); await page.evaluate(q => document.getElementById('arena3d').dispatchEvent(new PointerEvent('click', { clientX: q.x, clientY: q.y, pointerType: 'touch', bubbles: true })), q); return page.evaluate(() => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 951).hp); };
await page.mouse.move(800, 6); const p1 = await doigt(); v = await vu(); const p2 = await doigt(); if (p1 !== 18 || v.dmg.join() !== '951' || p2 >= 18) note('doigt', JSON.stringify({ p1, p2, v }));

// 3. quitter un ennemi : prix annoncé, coup reçu avant de s'éloigner, « Annuler » rend tout
await scene([['soldat', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]);
p = await souris(2, 1); await page.waitForFunction(() => !document.getElementById('casetip').hidden).catch(() => note('quitter', 'prix pas annoncé'));
const dit = await page.textContent('#casetip'), prix = +(/−(\d+) PV en partant/.exec(dit)?.[1] || 0); if (!prix) note('quitter', 'texte : ' + dit); await photo('quitter-case');
const avant = await etat(); await page.mouse.click(p.x, p.y); e = await etat();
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
await page.waitForSelector('#aHeal:not([disabled])');
if (!await page.evaluate(() => { document.getElementById('aHeal').click(); return window.kenbuArena3d.etiquettes().some(x => x.id === 901 && x.soin === 3); })) note('kit', 'pas de « +3 PV » au-dessus du guerrier soigné');
e = await etat(); if (e.hp !== 8 || e.active !== 901 || e.kit !== 0 || await page.$('#aHeal')) note('kit', JSON.stringify(e)); const r = await page.evaluate(() => window.kenbuDebug.Arena.targets(window.kenbuDebug.arena.A, window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901)).length); if (!r) note('kit', 'ne peut plus frapper'); await photo('kit');

// 4 bis. se mettre en garde (Hervé, 25/12/2026) : bouton du bandeau, picto au-dessus du pion, coup divisé par deux, riposte annoncée puis jouée après le coup
const pvDe = id => page.evaluate(id => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, id).hp, id);
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'wakizashi', 5, 0], ['soldat', 'katana', 5, 2]]);
await page.hover('#aGarde'); await photo('garde-bouton'); await page.evaluate(() => { window.kenbuDebug.arena.auto = false; }); await click('#aGarde');
v = await vu(); if (!/901:garde/.test(v.pictos)) note('garde', 'pas de picto au-dessus du pion en garde ' + JSON.stringify(v)); if ((await etat()).active === 901) note('garde', 'son tour continue');
if (!await page.evaluate(() => window.kenbuDebug.arena.A.log.some(l => /se met en garde/.test(l)))) note('garde', 'rien dans le journal');
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]);
await page.evaluate(() => { const A = window.kenbuDebug.arena.A, f = window.kenbuDebug.Arena.fighter(A, 901), e = window.kenbuDebug.Arena.fighter(A, 951); f.gardeA = A.round - 1; e.garde = true; window.kenbuDebug.render(); });
if (await page.getAttribute('#aGarde', 'aria-disabled') !== 'true') note('garde', 'deux tours de suite possible'); await page.click('#aGarde', { force: true }); if ((await etat()).active !== 901) note('garde', 'le bouton éteint finit le tour');
p = await vise(951); v = await vu(); const rip = v.v?.touches.find(t => t.id === 901)?.dmg; if (v.v?.why.join() !== 'garde' || !rip || v.dmg.sort().join() !== '901,951' || v.pictos !== '951:garde') note('garde', 'coup ou riposte mal annoncés ' + JSON.stringify(v)); await photo('garde-vise');
const pv0 = [await pvDe(901), await pvDe(951)]; await page.mouse.click(p.x, p.y); const rv = await page.evaluate(() => window.kenbuArena3d.riposteVue());
if (await pvDe(901) !== pv0[0] - rip || await pvDe(951) !== pv0[1] - v.v.touches[0].dmg) note('garde', 'PV perdus différents de l\'annonce'); if (!rv || rv.par !== 951 || rv.sur !== 901 || rv.rendu <= rv.coup + 300) note('garde', 'riposte pas montrée après le coup ' + JSON.stringify(rv));
if (await page.evaluate(() => window.kenbuArena3d.shownHp(window.kenbuArena3d.key, 901, window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901).hp)) !== pv0[0]) note('garde', 'PV perdus avant la riposte');
await page.waitForFunction(() => window.kenbuArena3d.fxLeft() === 0); await photo('garde-riposte'); if (/951:garde/.test((await vu()).pictos)) note('garde', 'le picto reste après le coup');
// abattu par la riposte : il finit son coup, puis tombe
await scene([['roi', 'katana', 2, 3, { hp: 1 }], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]);
await page.evaluate(() => { const A = window.kenbuDebug.arena.A; window.kenbuDebug.Arena.fighter(A, 951).garde = true; window.kenbuDebug.render(); });
p = await vise(951); v = await vu(); if (!v.v?.touches.find(t => t.id === 901)?.kill) note('garde', 'mort par riposte pas annoncée'); await page.mouse.click(p.x, p.y); if (await pvDe(901) > 0) note('garde', 'il survit à la riposte');
await page.waitForFunction(() => window.kenbuArena3d.fxLeft() === 0); await photo('garde-mort');

// lame de renom (Hervé, 26/12/2026) : DÉG +1 et sa garde de sabre à côté des dégâts, au premier coup seulement
await scene([['roi', 'katana', 2, 3], ['soldat', 'katana', 0, 7]], [['roi', 'katana', 2, 4], ['soldat', 'katana', 5, 0]]); const sansLame = (await vise(951), await vu()).v?.touches[0].dmg;
await page.evaluate(() => { window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901).renom = true; window.kenbuDebug.render(); }); p = await vise(951); v = await vu(); if (v.v?.touches[0].dmg !== sansLame + 1 || v.pictos !== '951:renom') note('lame de renom', JSON.stringify([sansLame, v])); await photo('renom');
await page.mouse.click(p.x, p.y); if (await page.evaluate(() => window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, 901).renom)) note('lame de renom', 'compte encore au deuxième coup');
await page.waitForFunction(() => window.kenbuArena3d.fxLeft() === 0);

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
