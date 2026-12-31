/* Arène sur PC, demandes d'Hervé du 21/12/2026 : chevrons dans la frise, étoiles d'expérience sur les pions, plus de traits à leurs pieds,
   caméra qui accompagne le pion qui joue (cadrage de l'action), mini-repères et étiquette au survol. Court, avec les vrais mouvements de la caméra. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 45000;
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); page.setDefaultTimeout(T);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const cam = () => page.evaluate(() => { const a = window.kenbuArena3d, A = window.kenbuDebug.arena.A, f = A.fighters.find(x => x.id === A.active), cv = document.getElementById('arena3d').getBoundingClientRect();
  const top = 0, bot = document.getElementById('actionbar').getBoundingClientRect().top, p = f && a.cellScreen(f.x, f.y), h = f && a.headScreen(f.id);
  const cases = (a.last?.reach || []).map(k => ({ ...a.cellScreen(k.x, k.y), k })).filter(q => q.y > bot || q.y < 0 || q.x < cv.left || q.x > cv.right).map(q => `${q.k.x},${q.k.y} à ${Math.round(q.x)},${Math.round(q.y)}`); // cases dorées cachées sous le bandeau ou hors de l'écran
  return { ...a.camState(), cases, zoomed: a.zoomed(), ov: !document.getElementById('overview').hidden, vis: !f || (p.x > cv.left && p.x < cv.right && h.y > top - 6 && p.y < bot), corner: a.cellScreen(0, 0), p, h, top }; });
// caméra posée depuis 300 ms : elle peut repartir juste après un premier arrêt (fin d'un geste, figurines qui arrivent)
const posee = () => page.waitForFunction(() => { const s = window.kenbuArena3d.camState(), t = performance.now(); if (s.gliding || !window.camT) window.camT = t; if (t - window.camT < 300) return false; window.camT = 0; return true; });
// caméra posée, puis lue : si elle repart entre les deux, on attend encore
const camPosee = async () => { let c; do { await posee(); c = await cam(); } while (c.gliding); if (!c.manual && Math.abs(c.now.zoom - c.to.zoom) + Math.abs(c.now.x - c.to.x) + Math.abs(c.now.z - c.to.z) > 0.001) note('caméra', 'posée ailleurs que sur la vue voulue ' + JSON.stringify(c)); return c; };

await page.goto(base + '?' + (LEGER ? 'leger&' : '') + 'notuto&seed=5&adversaire=Mitsuboshi'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
await page.evaluate(() => [0, 1].forEach(o => window.kenbuDebug.game.units.filter(u => u.owner === o).forEach((u, i) => { u.xp = [4, 20, 0, 10][(i + o) % 4]; })));
await page.waitForFunction(() => window.kenbuArena3d);
const arene = async () => { await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok');
  await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A; return A.winner || d.Arena.fighter(A, A.active).owner === 0; }); };
await arene();

// 1. chevrons de rang à côté de chaque portrait de la frise ; 2. étoiles ; 3. anneau sans traits
const r = await page.evaluate(() => { const A = window.kenbuDebug.arena.A, want = { roi: 3, cavalier: 2, soldat: 1, monomi: 1, hatamoto: 2 }, lv = window.kenbuDebug.S.level, st = window.kenbuArena3d.starsShown(), af = document.getElementById('afrise');
  return { rangs: A.fighters.filter(f => { const s = af.querySelector(`.ftile[data-fig="${f.id}"] .mon`); if (f.id === A.active) { const k = document.querySelectorAll('#asheet .bty .rank path').length; return k !== want[f.type]; } return !s || s.querySelectorAll('g').length !== f.owner || s.getBoundingClientRect().width < 12; }).map(f => f.name),
    etoiles: A.fighters.filter(f => f.hp > 0 && st[f.id] !== lv(window.kenbuDebug.game.units.find(u => u.id === f.id).xp) - 1).map(f => f.name + ' ' + st[f.id]), total: Object.values(st).reduce((a, b) => a + b, 0),
    deborde: af.querySelector('.fstrip').scrollWidth > af.querySelector('.fstrip').clientWidth + 1 }; });
if (r.rangs.length) note('frise', 'emblème du clan absent ou faux sur un portrait, ou chevrons faux sur le pion qui joue : ' + r.rangs.join(', '));
if (r.deborde) note('frise', 'la file déborde');
const mq = await page.evaluate(() => { const o = {}, R = { roi: 3, cavalier: 2, soldat: 1, monomi: 1, hatamoto: 2 }; window.kenbuArena3d.figs.forEach((e, id) => { o[id] = e.f && e.f.weapon + R[e.f.type]; });
  return { faux: window.kenbuDebug.arena.A.fighters.filter(f => f.hp > 0 && o[f.id] !== f.weapon + R[f.type]).map(f => f.name + ' ' + o[f.id]), rond: [...window.kenbuArena3d.figs.values()].some(e => e.obj.getObjectByName('wpn')) }; });
if (mq.faux.length || mq.rond) note('repères', 'chevrons ou arme absents, ou rond blanc encore là ' + JSON.stringify(mq));
if (r.etoiles.length || !r.total) note('étoiles', 'nombre faux au-dessus des pions : ' + r.etoiles.join(', ') + ', total ' + r.total);

// 3 bis. petit emblème du clan sous chaque barre de PV, à la couleur de son camp ; plus de rond de couleur au sol (Hervé, 24/12/2026)
await page.waitForFunction(() => window.kenbuArena3d.emblemes().every(e => e.peint !== '#000000')).catch(() => {});
const em = await page.evaluate(() => { const T = window.kenbuDebug.TEAM.map(c => c.toLowerCase()), l = window.kenbuArena3d.emblemes(); return { n: l.length, faux: l.filter(e => e.rond || !e.sous || e.peint !== T[e.owner]) }; });
if (!em.n || em.faux.length) note('emblème', 'rond de clan encore là, ou emblème absent, mal placé ou d\'une autre couleur ' + JSON.stringify(em));

// 4. caméra : sans réglage, elle montre le pion qui joue ; la molette la rend au joueur ; Espace revient à toute l'arène
await page.keyboard.press(' '); await page.waitForTimeout(150); let c = await cam(); const coin = c.corner;
if (c.zoomed || c.ov) note('caméra', 'Espace ne montre pas toute l\'arène ' + JSON.stringify(c));
await page.evaluate(() => { window.kenbuFast = false; }); await arene();
c = await camPosee(); let pres = c.now.zoom; const zooms = [pres.toFixed(3)]; if (c.cases.length) note('caméra', 'case(s) dorée(s) sous le bandeau ou hors de l\'écran ' + JSON.stringify(c)); if (!c.follows || !c.vis || c.ov) note('caméra', 'pion qui joue hors de la vue, ou bouton « Vue d\'ensemble » sans raison ' + JSON.stringify(c));
await page.screenshot({ path: 'shots/desktop-camera.png' });
await page.evaluate(() => { window.kenbuFast = true; }); // tours suivants sans attente : à chaque fois le pion qui joue est à l'écran
for (let k = 0; k < 6; k++) { if (!(await page.$('#aPass:not([disabled])'))) break; await page.click('#aPass'); await page.waitForTimeout(250);
  if (await page.$('#aNext')) break; c = await camPosee(); zooms.push(c.now.zoom.toFixed(3)); pres = Math.max(pres, c.now.zoom); if (!c.vis || c.cases.length) note('caméra', 'pion suivant ou ses cases dorées hors de la vue ' + JSON.stringify(c)); }
if (new Set(zooms).size > 1) note('caméra', 'effet de zoom d\'un pion à l\'autre : ' + zooms.join(' ')); // Hervé, 27/12/2026 : elle suit sans avancer ni reculer
if (!(pres > 1.05)) note('caméra', 'ne s\'approche jamais du pion qui joue');
// pion posé partout dans l'arène : aucune case dorée hors de l'écran ou sous le bandeau (la perspective montre moins de cases devant) ;
// déplacement fait (`moved`), plus de case dorée : le pion lui-même reste en vue, même quand les autres sont à l'autre bout de l'arène
await arene(); const caches = await page.evaluate(() => { const d = window.kenbuDebug, a = window.kenbuArena3d, A = d.arena.A, f = d.Arena.fighter(A, A.active), bad = [], cv = document.getElementById('arena3d').getBoundingClientRect(), bot = document.getElementById('actionbar').getBoundingClientRect().top;
  const pos = A.fighters.map(g => [g.x, g.y]);
  for (const moved of [false, true]) for (let x = 0; x < 6; x++) for (let y = 0; y < 10; y++) { if (moved) A.fighters.filter(g => g !== f).sort((p, q) => q.owner - p.owner).forEach((g, i) => { g.x = i; g.y = y < 5 ? 9 : 0; }); if (A.fighters.some(g => g !== f && g.x === x && g.y === y)) continue; f.x = x; f.y = y; A.moved = moved; d.render(); a.showCam(a.camState().to); a.applyView();
    if ([{ x, y }, ...a.last.reach].map(k => a.cellScreen(k.x, k.y)).some(q => q.y > bot || q.y < 0 || q.x < cv.left || q.x > cv.right)) bad.push(x + ',' + y + (moved ? ' (déplacé)' : '')); }
  A.fighters.forEach((g, i) => { [g.x, g.y] = pos[i]; }); A.moved = false; d.render(); return bad; });
if (caches.length) note('caméra', 'pion ou cases dorées cachés quand le pion est en ' + caches.join(' '));
// un seul grossissement, de la première image à la dernière (Hervé, 28/12/2026 : « il y a toujours ce zoom, en plus du déplacement de la caméra ») : relevé à chaque image,
// avec un cavalier rapide au milieu de l'arène (la caméra s'élargissait pour lui) et jusqu'à la fin du combat (elle reculait)
{ await page.evaluate(() => { window.kenbuFast = false; const a = window.kenbuArena3d, app = a.applyView; window.grossis = []; window.places = 0; a.applyView = function () { window.grossis.push(+this.zoom.toFixed(3)); window.places++; return app.call(this); }; });
  await arene();
  await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); A.obs.clear(); A.fighters.filter(g => g !== f).forEach((g, i) => { g.x = i; g.y = g.owner ? 0 : 9; }); f.type = 'cavalier'; f.weapon = 'katana'; f.x = 3; f.y = 5; A.moved = false; d.render(); }); await posee(); c = await cam();
  if (c.cases.length || !c.vis) note('caméra', 'cavalier rapide : cases hors de l\'écran ' + JSON.stringify(c));
  await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A; A.fighters.filter(f => f.owner === 1).forEach(f => { f.hp = 0; }); A.winner = 'att'; d.render(); }); await posee(); await page.waitForTimeout(300);
  const z = await page.evaluate(() => { delete window.kenbuArena3d.applyView; return { tous: [...new Set(window.grossis)], n: window.places }; });
  if (z.tous.length !== 1 || !(z.tous[0] > 1.05) || z.n < 5) note('caméra', 'elle zoome pendant le combat : ' + JSON.stringify(z)); console.log('grossissement du combat', JSON.stringify(z)); }
// la case du pion qui joue respire (choix A d'Hervé, 23/12/2026) : lui seul, l'or bat ; fixe et plein si le joueur demande moins de mouvements ; rien une fois le combat fini
{ const tour = () => page.evaluate(() => ({ ...window.kenbuArena3d.tour(), actif: window.kenbuDebug.arena.A.active }));
  await page.evaluate(() => { window.kenbuFast = false; }); await arene(); await page.evaluate(() => window.kenbuDebug.render()); // le mode rapide coupe les mouvements : on redessine une fois sorti de ce mode
  // si l'adversaire joue en premier, la case d'or reste sur lui jusqu'à la fin de son geste, alors que la main est déjà passée (Hervé, 23/12/2026) : on attend cette fin, sans rien céder ensuite (GitHub, 26/12/2026)
  await page.waitForFunction(() => { const t = window.kenbuArena3d.tour(); return t.cases.length === 1 && t.cases[0] === window.kenbuDebug.arena.A.active; }).catch(() => {});
  // 1. elle bouge toute seule, sans rien toucher ; on compte les images dessinées, pas les secondes (machine lente de GitHub)
  const V = [], images = () => new Set(V.map(v => v.or)).size, t0 = Date.now();
  while (Date.now() - t0 < 2000 || (images() < 4 && Date.now() - t0 < 120000)) { V.push(await tour()); await page.waitForTimeout(60); }
  if (V.some(v => v.cases.length !== 1 || v.cases[0] !== v.actif)) note('tour', 'case qui respire absente, en double ou sous un autre pion ' + JSON.stringify(V[0]));
  if (images() < 4) note('tour', 'la case du pion qui joue ne bouge pas toute seule : ' + images() + ' image(s)');
  // 2. ampleur du battement : quatre images à un quart de battement l'une de l'autre, l'heure étant fixée. Attendre l'heure réelle ne prouve rien :
  // sur une machine qui dessine une image toutes les 1,8 s (la durée d'un battement), chaque image tombe au même moment du battement (GitHub, 23/12/2026)
  const or = await page.evaluate(() => { const vrai = performance.now, t = performance.now(), o = [];
    try { for (let i = 0; i < 4; i++) { performance.now = () => t + i * 450; window.kenbuArena3d.renderNow(); o.push(window.kenbuArena3d.tour().or); } } finally { performance.now = vrai; } return o; });
  if (Math.max(...or) - Math.min(...or) < 0.25) note('tour', 'la case du pion qui joue ne respire pas assez ' + JSON.stringify(or));
  await page.emulateMedia({ reducedMotion: 'reduce' }); const f = []; for (let i = 0; i < 4; i++) { await page.evaluate(() => window.kenbuArena3d.renderNow()); f.push((await tour()).or); await page.waitForTimeout(200); }
  if (f.some(o => Math.abs(o - 0.65) > 0.001)) note('tour', 'la case bouge alors que le joueur demande moins de mouvements ' + f.join(' ')); await page.emulateMedia({ reducedMotion: 'no-preference' });
  const fin = await page.evaluate(() => { const d = window.kenbuDebug; d.arena.A = { ...d.arena.A, winner: 'att' }; d.render(); return window.kenbuArena3d.tour().cases; }); if (fin.length) note('tour', 'case encore allumée après le combat');
  await page.evaluate(() => { window.kenbuFast = true; }); await arene(); }
// un combat remplacé pendant le tour de l'adversaire : son ancien tour ne continue pas dans le nouveau
for (let k = 0; k < 8; k++) { await page.evaluate(() => { window.kenbuDebug.arenaTest('plaine'); document.querySelector('#aPass:not([disabled])')?.click(); }); await page.waitForTimeout(15 * (k % 4)); }
await page.waitForTimeout(600);
await arene(); await posee();

// 5. repères : rien au repos ; Alt tenue les montre sur tous les pions, petits, même taille à l'écran quel que soit le zoom ; fine étiquette au survol
const vus = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.etiq')].filter(e => e.querySelector('.qui')).map(e => [e.dataset.fig, e.querySelector('.qui').getBoundingClientRect().height]))), nPions = () => page.evaluate(() => window.kenbuDebug.arena.A.fighters.filter(f => f.hp > 0).length);
// étiquettes posées au prochain dessin de l'arène : plusieurs secondes sur une machine lente (GitHub, 25/12/2026)
const montres = n => page.waitForFunction(n => document.querySelectorAll('.etiq .qui').length === n, n, { timeout: 60000 }).catch(() => {});
const horsPion = async () => { await page.mouse.move(640, 790); await montres(0); }; await horsPion(); await page.waitForTimeout(100);
const alt = async quand => { if (Object.keys(await vus()).length) note('repères', quand + ' : montrés sans raison');
  await page.keyboard.down('Alt'); await montres(await nPions()); const tous = await vus(), v = Object.values(tous);
  // taille jugée sur les pions à l'écran : hors de l'écran, tout près de la caméra, la perspective grossit des repères que personne ne voit
  const ecran = await page.evaluate(ids => ids.filter(id => { const h = window.kenbuArena3d.headScreen(+id); return h.x > 0 && h.x < innerWidth && h.y > 0 && h.y < innerHeight; }), Object.keys(tous)); await page.keyboard.up('Alt'); await montres(0);
  if (v.length !== await nPions()) note('repères', quand + ' : Alt ne montre pas tous les repères'); if (!ecran.length || ecran.some(id => tous[id] < 7 || tous[id] > 22)) note('repères', quand + ' : taille à l\'écran hors limites ' + v);
  if (Object.keys(await vus()).length) note('repères', quand + ' : encore là après Alt'); };
await alt('caméra automatique');
// un point où on voit vraiment ce guerrier : à mi-hauteur, un cavalier de la case de devant peut le cacher, et c'est lui que la souris montre (GitHub, 26/12/2026)
const aimed = await page.evaluate(() => { const a = window.kenbuArena3d, A = window.kenbuDebug.arena.A, f = A.fighters.find(x => x.id === A.active), h = a.headScreen(f.id), p = a.cellScreen(f.x, f.y), v = a.tapFighter(f.id); return { x: v ? v.x : (h.x + p.x) / 2, y: v ? v.y : (h.y + p.y) / 2, id: f.id, xp: f.level - 1, chev: { roi: 3, cavalier: 2, soldat: 1, monomi: 1, hatamoto: 2 }[f.type], abr: { wakizashi: 'wak.', katana: 'kat.', nodachi: 'nod.' }[f.weapon] || '' }; });
await page.mouse.move(aimed.x, aimed.y); await montres(1);
const tip = await page.evaluate(() => { const t = document.querySelector('.etiq .qui') || document.createElement('i'), r = t.getBoundingClientRect(), a = document.getElementById('actionbar').getBoundingClientRect(); return { on: t.isConnected, txt: t.textContent, h: r.height, w: r.width, rank: t.querySelectorAll('svg.rank path').length, n: t.querySelectorAll('svg').length, sous: r.top >= 0 && r.bottom <= a.top, dans: r.left >= 0 && r.right <= innerWidth }; });
// 110 px : chevrons, arme, étoiles ; plus de sigle de troupe, confondu avec les pictos d'état (Hervé, 27/12/2026)
if (!tip.on || tip.txt !== aimed.abr + '★'.repeat(aimed.xp) || tip.rank !== aimed.chev || tip.n < 2 || !tip.sous || !tip.dans || tip.h > 20 || tip.w > 110) note('survol', 'étiquette absente, trop grosse, fausse ou mal placée ' + JSON.stringify({ tip, aimed }));
await page.screenshot({ path: 'shots/desktop-survol.png' });
await horsPion(); await page.waitForTimeout(100); if (await page.isVisible('.etiq .qui')) note('survol', 'étiquette encore là hors du pion');

// zoom sur le pion qui joue : au milieu de l'écran, selon la place des pions, la vue zoomée pouvait n'en montrer aucun à mesurer
await page.mouse.move(aimed.x, aimed.y); await page.mouse.wheel(0, -300); await page.waitForTimeout(150); c = await cam();
if (!c.manual || !c.ov) note('caméra', 'la molette ne rend pas la caméra au joueur ' + JSON.stringify(c));
await horsPion(); await page.waitForTimeout(100); await alt('vue zoomée');
await page.keyboard.press(' '); await page.evaluate(() => window.kenbuDebug.render()); await page.waitForTimeout(150); c = await cam();
if (c.zoomed || c.ov || Math.hypot(c.corner.x - coin.x, c.corner.y - coin.y) > 2) note('caméra', 'Espace ne remet pas la vue d\'ensemble ' + JSON.stringify(c));

// 5 bis. clic sur un portrait ou une figurine (Hervé, 22/12/2026) : la caméra glisse vers ce pion et y reste ; angle et zoom du joueur gardés
await page.evaluate(() => { window.kenbuFast = false; }); await arene(); await camPosee();
const milieu = id => page.evaluate(id => { const a = window.kenbuArena3d, f = window.kenbuDebug.arena.A.fighters.find(x => x.id === id), p = a.cellScreen(f.x, f.y), h = a.headScreen(id), bot = document.getElementById('actionbar').getBoundingClientRect().top, m = a.midGround(); m.z += 0.35; const c = a.toScreen(m); // milieu de la partie libre de l'écran, pieds un peu plus bas pour la tête
  return { ecart: Math.hypot(p.x - c.x, p.y - c.y), entier: h.y > 0 && p.y < bot && p.x > 0 && p.x < innerWidth, focus: window.kenbuDebug.arenaFocus, zoom: a.zoom, sur: a.isOn(id), tourne: a.turned(), ov: !document.getElementById('overview').hidden }; }, id);
const centre = async (id, quand) => { await camPosee(); const m = await milieu(id); if (m.focus !== id || !m.sur || !m.ov || m.ecart > 6 || !m.entier) note('pion cliqué', quand + ' : pas au centre ' + JSON.stringify(m)); return m; };
// portrait d'un pion : dans la file, ou le grand portrait à gauche pour le pion qui joue (s'il montre un autre pion, un premier clic le ramène)
const portrait = async id => { const file = `#afrise [data-fig="${id}"]`, grand = `#asheet button[data-fig="${id}"]`; if (await page.$(file)) return page.click(file); if (!(await page.$(grand))) await page.click('#asheet button'); await page.click(grand); };
const pions = await page.evaluate(() => { const A = window.kenbuDebug.arena.A, v = A.fighters.filter(f => f.hp > 0); return { foes: v.filter(f => f.owner === 1).map(f => f.id), moi: v.filter(f => f.owner === 0 && f.id !== A.active).map(f => f.id), actif: A.active }; });
if (!(await page.evaluate(id => { document.querySelector(`#afrise [data-fig="${id}"]`).click(); return window.kenbuArena3d.camState().gliding; }, pions.foes[0]))) note('pion cliqué', 'la caméra saute au lieu de glisser');
await centre(pions.foes[0], 'portrait ennemi'); await page.screenshot({ path: 'shots/desktop-pion-clique.png' });
await page.evaluate(() => { window.kenbuFast = true; }); for (const id of [...pions.foes.slice(1), ...pions.moi]) { await portrait(id); await centre(id, 'portrait ' + id); } // les autres pions, sans attendre le glissement
await page.evaluate(() => { window.kenbuFast = false; }); await portrait(pions.actif); await centre(pions.actif, 'portrait du pion qui joue');
await portrait(pions.actif); c = await camPosee(); if ((await milieu(pions.actif)).focus !== null || !c.vis || c.cases.length) note('pion cliqué', 'second clic : la vue ne revient pas au pion qui joue ' + JSON.stringify(c));
// toute l'arène, puis clic sur la figurine elle-même
await page.keyboard.press(' '); await page.waitForTimeout(200);
// (une figurine sans case claire ni attaque possible, même en avançant d'abord : là, le clic sert à jouer ; GitHub, 25/12/2026)
const tete = await page.evaluate(() => { const a = window.kenbuArena3d, d = window.kenbuDebug, A = d.arena.A, act = A.fighters.find(x => x.id === A.active), cibles = [...d.Arena.assauts(A, act).keys()], or = a.last.reach.map(k => k.x + ',' + k.y);
  for (const f of A.fighters.filter(x => x.hp > 0 && !cibles.includes(x.id))) { const h = a.headScreen(f.id), p = a.cellScreen(f.x, f.y), x = (h.x + p.x) / 2, y = (h.y + p.y) / 2, q = a.pick(x, y); if (!(q.cell && or.includes(q.cell.x + ',' + q.cell.y)) && a.outlineAt(x, y) === f.id && (q.id === null || q.id === f.id)) return { id: f.id, x, y }; } return null; });
if (!tete) note('pion cliqué', 'aucune figurine à cliquer'); else { await page.mouse.click(tete.x, tete.y); await centre(tete.id, 'figurine'); }
// Espace pendant que la fiche est ouverte, puis nouveau clic : la caméra repart vers le pion
await page.keyboard.press(' '); await page.waitForTimeout(200); if ((await cam()).zoomed) note('pion cliqué', 'Espace ne montre pas toute l\'arène'); await portrait(pions.foes[0]); await centre(pions.foes[0], 'après Espace');
// vue réglée à la main : zoom et angle gardés, et pas de saut quand on reprend la vue pour la glisser
await page.mouse.move(640, 300); await page.mouse.wheel(0, -400); await page.keyboard.press('e'); await page.waitForTimeout(400); const avant = await milieu(pions.actif);
await portrait(pions.actif); const apres = await centre(pions.actif, 'vue réglée à la main'); if (Math.abs(apres.zoom - avant.zoom) > 0.001 || !avant.tourne || !apres.tourne) note('pion cliqué', 'zoom ou angle changé ' + JSON.stringify({ avant, apres }));
const saut = await page.evaluate(id => { const a = window.kenbuArena3d, f = window.kenbuDebug.arena.A.fighters.find(x => x.id === id), p = a.cellScreen(f.x, f.y); a.takeOver(); a.clampPan(); a.applyView(); const q = a.cellScreen(f.x, f.y); return Math.hypot(p.x - q.x, p.y - q.y); }, pions.actif);
if (saut > 1) note('pion cliqué', 'la vue saute de ' + Math.round(saut) + ' px quand on la reprend à la main');
await page.keyboard.press(' '); await page.waitForTimeout(200);
// pion suivant : la caméra repart avec lui
await arene(); await camPosee(); await portrait(pions.foes[0]); await camPosee(); await click('#aPass');
await page.waitForFunction(id => { const d = window.kenbuDebug, A = d.arena.A; return A.active !== id || A.winner; }, pions.actif);
if ((await milieu(pions.foes[0])).focus !== null) note('pion cliqué', 'reste choisi au pion suivant'); if (await page.evaluate(id => window.kenbuArena3d.isOn(id), pions.foes[0])) note('pion cliqué', 'la caméra reste bloquée au pion suivant');
await page.evaluate(() => { window.kenbuFast = true; });

// 6. bandeau du bas (maquette A choisie par Hervé le 21/12/2026) : tout tient côte à côte, même avec le kit de soin ; clic sur un portrait = sa fiche ; « ? » = phrase d'aide
for (const [width, height] of [[1100, 700], [1280, 720], [1620, 751], [1920, 1080]]) {
  await page.setViewportSize({ width, height }); await arene(); await page.waitForSelector('#aPass:not([disabled])'); // à toi de jouer, sinon pas de kit de soin
  const b = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); f.kit = 1; f.hp = Math.max(1, f.hp - 1); d.render(); // kit de soin utilisable : le bandeau le plus rempli
    const bar = document.getElementById('actionbar').getBoundingClientRect(), r = [...document.querySelectorAll('#asheet, #afrise .ftile, #actionbar .steps, .bact > button')].map(e => e.getBoundingClientRect()), p = document.getElementById('aPass');
    return { kit: !!document.getElementById('aHeal'), n: r.length, cote: r.every((x, i) => !i || x.left >= r[i - 1].right - 1), dans: r.every(x => x.left >= bar.left && x.right <= bar.right && x.top >= bar.top && x.bottom <= bar.bottom), texte: [p, ...document.querySelectorAll('.steps .sg small')].every(e => e.scrollWidth <= e.clientWidth + 4), h: bar.height }; });
  if (!b.kit || !b.cote || !b.dans || !b.texte || b.h > 125) note('bandeau ' + width, 'éléments superposés, coupés ou bandeau trop haut ' + JSON.stringify(b));
  const id = await page.evaluate(() => +document.querySelector('#afrise .ftile.p1').dataset.fig), x0 = await page.evaluate(() => document.getElementById('asheet').getBoundingClientRect().left);
  await page.click(`#afrise [data-fig="${id}"]`); const s = await page.evaluate(() => ({ id: +document.getElementById('asheet').dataset.fig, x: document.getElementById('asheet').getBoundingClientRect().left }));
  if (s.id !== id || Math.abs(s.x - x0) > 1) note('bandeau ' + width, 'clic sur un portrait : mauvaise fiche, ou fiche déplacée ' + JSON.stringify({ s, id, x0 }));
  if (await page.isVisible('#ahint')) note('bandeau ' + width, 'phrase d\'aide visible sans survol');
  await page.hover('.steps .sg'); if (!(await page.isVisible('#ahint')) || !(await page.evaluate(() => { const r = document.getElementById('ahint').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= document.querySelector('.steps').getBoundingClientRect().top; }))) note('bandeau ' + width, 'les signes ne montrent pas la phrase d\'aide au survol');
  await page.screenshot({ path: `shots/bandeau-${width}.png` }); await page.mouse.move(width / 2, 90);
  // combat fini : l'étendard (choix B d'Hervé, 22/12/2026) porte le bon résultat, entier, sans toucher bandeau, journal ni « Vue d'ensemble » ; plus de phrase dans le bandeau
  for (const who of ['att', 'def']) {
    await page.evaluate(who => { const d = window.kenbuDebug; d.arena.A = { ...d.arena.A, winner: who }; d.render(); }, who);
    await page.waitForFunction(() => document.getElementById('etendard').getAnimations({ subtree: true }).every(a => a.playState === 'finished'));
    const r = await page.evaluate(who => { const d = window.kenbuDebug, el = document.getElementById('etendard'), q = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width }; };
      const e = q(el), et = q(el.querySelector('.etoffe')), n = q(document.getElementById('aNext')), dans = [...el.querySelectorAll('.kj, b, p')].map(q);
      const croise = [...document.querySelectorAll('#actionbar .bin, #logTop summary, #overview')].filter(o => o.offsetWidth).map(q).some(o => o.l < e.r && o.r > e.l && o.t < e.b && o.b > e.t);
      return { txt: el.querySelector('b').textContent, moi: d.arena.A.fighters.some(f => f.side === who && f.owner === 0), dedans: dans.every(k => k.t >= et.t && k.b <= et.b - 20 && k.l >= et.l && k.r <= et.r), croise, ecran: e.r <= innerWidth, n: n.w, phrase: !!document.querySelector('#actionbar .res'), clic: getComputedStyle(el).pointerEvents }; }, who);
    if (r.txt !== (r.moi ? 'Victoire' : 'Défaite') || !r.dedans || r.croise || !r.ecran || r.n < 95 || r.phrase || r.clic !== 'none') note('étendard ' + width, JSON.stringify(r));
    await page.screenshot({ path: `shots/resultat-${who}-${width}.png` });
  }
}
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
