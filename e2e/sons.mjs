/* Bruitages (PC, Hervé, 21/12/2026) : un tour de plateau et un combat à vitesse réelle. On vérifie que le navigateur joue vraiment la bande,
   que chaque geste a son bruit, et que le volume se règle et se garde. (Un robot n'entend pas : la qualité reste à juger par Hervé.) */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const t0 = Date.now(), pas = q => process.env.CI || console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', q);
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 45000;
const page = await (await browser.newContext({ viewport: { width: 1120, height: 640 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const sons = () => page.evaluate(() => window.kenbuDebug.sonsVus.map(v => v.k)), vider = () => page.evaluate(() => { window.kenbuDebug.sonsVus.length = 0; });
const attend = (l, quoi) => { pas(quoi); return page.waitForFunction(l => l.every(k => window.kenbuDebug.sonsVus.some(v => k.split('|').includes(v.k))), l).catch(async () => note(quoi, `manque un de ${l.join(', ')} ; joués : ${[...new Set(await sons())].join(' ')}`)); };

await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5');
await page.hover('#composer'); await page.waitForTimeout(300); if ((await sons()).length) note('survol', 'un bouton survolé ne doit faire aucun bruit');
await click('#composer'); await click('#randClan'); await attend(['B1|B2|B6'], 'boutons');
const p = await page.evaluate(() => window.kenbuDebug.sonPret());
if (p.etat !== 'running' || !(p.duree > 20)) note('bande', 'non chargée ou navigateur muet ' + JSON.stringify(p));

await click('#toPlace'); // la grande page « Bataille rapide » couvre le menu (Hervé, 22/12/2026) : réglages depuis le placement
// réglage du volume, gardé après rechargement (la partie simple est sauvegardée)
await vider(); await click('#menu'); await attend(['B1|B5'], 'bouton ordinaire'); await vider(); await click('#aOpt'); await attend(['B1|B5'], 'réglages'); await page.fill('#modal #volsons', '40');
if (await page.textContent('#modal #volsonsTxt') !== '40 %') note('volume', 'affichage faux');
// « Essayer le son » : mesure ce qui sort vraiment du jeu, et dit quand c'est coupé dans les réglages (Hervé, 22/12/2026 : plus de son)
const essai = async () => { await page.click('#sonEssai'); await page.waitForFunction(() => !/^(Écoute…)?$/.test(document.getElementById('sonDit').textContent)); return page.textContent('#sonDit'); };
{ const r = await essai(); if (!/vient de jouer/.test(r)) note('essai du son', r); }
await page.screenshot({ path: 'shots/desktop-son-reglages.png' });
await page.click('[data-regle="muet:oui"]'); { const r = await essai(); if (!/coupé dans les réglages/.test(r)) note('essai du son coupé', r); } await page.click('[data-regle="muet:non"]');
if (await page.evaluate(() => { const c = document.querySelector('#modal .card'); return c.scrollWidth > c.clientWidth + 1; })) note('volume', 'la fenêtre déborde');
await vider(); await click('#setDone'); await attend(['B5'], 'fermer une fenêtre'); await click('#aBack'); if (await page.evaluate(() => localStorage.getItem('kenbu.son.v1')) !== '40') note('volume', 'non gardé');

// mise en place en mode rapide (sans gestes ni sons), puis vitesse réelle seulement pour ce qu'on écoute
const rapide = v => page.evaluate(v => { window.kenbuFast = v; }, v);
await rapide(true); await click('#autoPlace'); await page.waitForSelector('#start:not([disabled])');
await vider(); await page.evaluate(() => { window.kenbuFast = false; document.getElementById('start').click(); window.kenbuFast = true; });
await attend(['B2'], 'bouton principal'); await attend(['P5|P6'], 'début du tour');

// arène : début, puis des tours joués par l'adversaire et par toi, jusqu'à un coup porté
await page.waitForFunction(() => window.kenbuArena3d); await vider();
await page.evaluate(() => { window.kenbuFast = false; window.kenbuDebug.arenaTest('colline'); window.kenbuFast = true; }); await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok');
await attend(['A20'], 'début du combat');
// il a des PV de reste : dans 2 à 3 % des tirages, un cavalier l'a déjà chargé, et il mourait en s'éloignant, sans faire un pas (26/12/2026)
// un pion marche, puis frappe un ennemi amené à côté de lui (positions posées par le test : pas besoin d'attendre toute l'approche)
await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A; return d.Arena.fighter(A, A.active).owner === 0 && window.kenbuArena3d.fxLeft() === 0; });
await rapide(false); await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), c = [...d.Arena.reach(A, f).values()][0]; f.hp = 30; d.Arena.doMove(A, c.x, c.y); d.render(); });
await attend(['D2|D5'], 'pas');
await page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0);
await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), e = A.fighters.find(o => o.owner === 1 && o.hp > 0);
  for (const { x, y } of d.Arena.neighbors(f)) { if (x >= 0 && y >= 0 && x < d.Arena.W && y < d.Arena.H && !A.obs.has(x + ',' + y) && !A.fighters.some(o => o.x === x && o.y === y)) { e.x = x; e.y = y; break; } }
  d.render(); });
await page.waitForFunction(() => window.kenbuArena3d.walkLeft() === 0); await vider();
await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); window.arme = f.weapon; d.Arena.doAttack(A, d.Arena.targets(A, f).find(t => t.melee).id); d.render(); });
await attend(['A14|A15|A17'], 'coup reçu'); await attend(['A7|A8|A9'], 'impact');
{ const arme = await page.evaluate(() => window.arme), k = { wakizashi: 'A1', katana: 'A2', nodachi: 'A3', kanabo: 'A4', yumi: 'A7' }[arme]; if (!(await sons()).includes(k)) note('coup', 'pas de bruit pour ' + arme); }
// le bruit de l'impact tombe avec le geste du coup reçu, à une image près
const ecart = await page.evaluate(() => { const s = window.kenbuDebug.sonsVus, i = s.findIndex(v => v.k === 'A14' || v.k === 'A15' || v.k === 'A17'), g = window.kenbuArena3d.fxGapNeed; return Math.abs(s[i].dans - g[g.length - 1]); });
if (!(ecart < 60)) note('impact', 'bruit décalé de ' + ecart + ' ms');
// combat automatique : il se déroule sous les yeux du joueur (22/12/2026) ; un seul ennemi, presque tombé, pour que le test reste court
await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), e = A.fighters.filter(o => o.owner !== f.owner && o.hp > 0); e.slice(1).forEach(o => { o.hp = 0; }); e[0].hp = 1; });
await vider(); await click('#aAuto'); await attend(['A25'], 'combat automatique'); await attend(['A23|A24'], 'fin du combat');
// ordinateur qui annonce un écran tactile : même affichage PC, donc les mêmes sons (22/12/2026) ; la première page est fermée d'abord : son arène 3D occupait toute la machine de GitHub et la seconde ne s'ouvrait pas
await page.close();
{ const p2 = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, isMobile: true, hasTouch: true })).newPage(); p2.setDefaultTimeout(T);
  await p2.goto(base + '?leger&notuto&seed=5'); if (await p2.evaluate(() => matchMedia('(pointer:fine)').matches)) note('écran tactile', 'mise en place du test inopérante');
  await p2.click('#composer'); await p2.click('#randClan'); const q = await p2.evaluate(() => window.kenbuDebug.sonPret()); if (q.etat !== 'running' || !(q.duree > 20)) note('écran tactile', 'muet ' + JSON.stringify(q)); }
if (errors.length) { console.log(errors.length + ' erreur(s)'); } else console.log('✓ bruitages : boutons, tour, volume, pas, coups et fin de combat');
await browser.close(); await stop?.(); process.exit(errors.length ? 1 : 0);
