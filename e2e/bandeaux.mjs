/* Bandeaux « lavis d'encre » sur PC (choix d'Hervé, 22/12/2026) : plateau, placement et arène. La forme dit la fonction :
   un seul sceau, visible seulement si l'action est possible ; « Annuler » seulement s'il y a quelque chose à annuler ; deux signes à la place des textes
   d'étapes ; combat automatique qui se déroule et se met en pause ; rien de coupé, rien sous 15 px, et l'encre ne couvre pas les cases du bas. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium), T = process.env.CI ? 120000 : 45000;
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); page.setDefaultTimeout(process.env.CI ? T : 30000);
page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
const click = async sel => { await page.waitForSelector(sel); await page.evaluate(s => document.querySelector(s).click(), sel); }, survol = sel => page.hover(sel, { force: true }), photo = n => page.screenshot({ path: `shots/bandeaux-${n}.png` });
/** Chiffres : centrés au-dessus de leur mot, avec ou sans bonus ; le bonus ne touche ni le chiffre ni le filet (Hervé, 22/12/2026). */
const aligne = async nom => { const l = await page.evaluate(() => [...document.querySelectorAll('#actionbar .sst')].map(e => { const q = x => x.getBoundingClientRect(), g = document.createRange(), b = e.querySelector('b'); g.selectNodeContents(b.firstChild); const c = g.getBoundingClientRect(); g.selectNodeContents(e.querySelector('small')); const m = g.getBoundingClientRect(), s = b.querySelector('sup,em');
    return { t: e.textContent, ecart: Math.abs((c.left + c.right) / 2 - (m.left + m.right) / 2), bonus: !!s, serre: s ? Math.min(q(s).left - c.right, q(e).right - q(s).right) : 9 }; }));
  const faux = l.filter(x => x.ecart > 1 || x.serre < 1.5); if (faux.length) note(nom, 'chiffres mal alignés ' + JSON.stringify(faux)); return l.filter(x => x.bonus).length; };
/** Tout ce qui est dans le bandeau tient dedans, sans se chevaucher ni se couper ; au plus un sceau ; textes d'au moins 15 px (avant réduction d'ensemble). */
const verifie = async (nom, un = null) => {
  const r = await page.evaluate(() => {
    const bin = document.querySelector('#actionbar .bin'), b = bin.getBoundingClientRect(), z = parseFloat(getComputedStyle(bin).zoom) || 1, vus = e => { const q = e.getBoundingClientRect(); return q.width && q.height; };
    const kids = [...bin.children].filter(vus).map(e => ({ n: e.className, r: e.getBoundingClientRect() })), chev = kids.filter((k, i) => i && k.r.left < kids[i - 1].r.right - 1).map(k => k.n);
    const feuilles = [...bin.querySelectorAll('*')].filter(e => vus(e) && !e.closest('.btip') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    return { h: document.getElementById('actionbar').getBoundingClientRect(), H: innerHeight, W: innerWidth, z, chev, sceaux: bin.querySelectorAll('.bsc').length, inactifs: bin.querySelectorAll('button:disabled').length,
      dehors: feuilles.filter(e => { const q = e.getBoundingClientRect(); return q.left < b.left || q.right > b.right + 1 || q.top < innerHeight - 130 || q.bottom > innerHeight + 1; }).map(e => e.textContent.slice(0, 20)),
      coupes: feuilles.filter(e => e.scrollWidth > e.clientWidth + (e.classList.contains('bsc') ? 4 : 1) && getComputedStyle(e).display !== 'inline').map(e => e.textContent.slice(0, 30)),
      petits: feuilles.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9).map(e => e.textContent.slice(0, 20)), police: feuilles.every(e => /^"?Faustina/.test(getComputedStyle(e).fontFamily)) }; });
  if (r.chev.length || r.dehors.length || r.coupes.length) note(nom, 'bandeau : éléments superposés, hors du bandeau ou coupés ' + JSON.stringify({ chev: r.chev, dehors: r.dehors, coupes: r.coupes }));
  if (r.petits.length) note(nom, 'textes sous 15 px : ' + r.petits.join(', ')); if (!r.police) note(nom, 'une autre police que Faustina dans le bandeau');
  if (r.inactifs) note(nom, 'bouton inactif affiché : il doit disparaître'); if (un !== null && r.sceaux !== un) note(nom, `${r.sceaux} sceau(x) au lieu de ${un}`);
};
/** « Annuler » (Hervé, 30/12/2026 : illisible et presque impossible à cliquer sur un portable) : assez grand, cliquable partout, à toutes les tailles. */
const franc = async (sel, nom) => { for (const [width, height] of [[1100, 620], [1280, 650], [1366, 650], [1459, 760], [1536, 730], [1649, 900], [1750, 950], [1920, 1080]]) { await page.setViewportSize({ width, height });
  const r = await page.evaluate(sel => { const e = document.querySelector(sel), q = e.getBoundingClientRect(); let n = 0; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) if (e.contains(document.elementFromPoint(q.x + q.width * i / 10, q.y + q.height * j / 10))) n++;
    return { l: Math.round(q.width), h: Math.round(q.height), n, mot: e.querySelector('small').textContent, coupe: (m => m.left < q.left - 1 || m.right > q.right + 1)(e.querySelector('small').getBoundingClientRect()) }; }, sel);
  if (r.l < 44 || r.h < 44 || r.n < 81 || r.coupe || r.mot !== 'Annuler') note(`${nom} ${width}`, '« Annuler » trop petit ou couvert ' + JSON.stringify(r)); } await page.setViewportSize({ width: 1920, height: 1080 }); };
const place = sel => page.evaluate(s => { const q = document.querySelector(s)?.getBoundingClientRect(); return q && { x: q.left, y: q.top, r: q.right }; }, sel);

await page.goto(base + '?leger&notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
await click('#composer'); await click('#randClan'); await click('#toPlace'); await verifie('placement', 0); await photo('placement');
await click('#autoPlace'); await verifie('placement fini', 0); await photo('placement-fini');
// tous placés : un seul sceau, au milieu du champ, dégagé ; « Replacer mes hommes » le fait partir (Hervé, 26/12/2026)
{ const vu = () => page.evaluate(() => { const e = document.querySelector('#start'), q = e?.getBoundingClientRect(); return e && { mx: Math.abs((q.left + q.right) / 2 - innerWidth / 2), my: (q.top + q.bottom) / 2 / innerHeight, dessus: document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2) === e, n: document.querySelectorAll('.bsc,.psceau').length }; });
  const s = await vu(); if (!s || s.mx > 2 || s.my < .3 || s.my > .6 || !s.dessus || s.n !== 1) note('placement fini', 'sceau « Commencer la bataille » pas au milieu du champ ' + JSON.stringify(s));
  await page.click('#resetPlace'); if (await vu() || !(await page.$('#autoPlace')) || await page.isVisible('#pret')) note('placement fini', '« Replacer mes hommes » ne recommence pas le placement');
  await click('#autoPlace'); await page.click('#start'); if (await page.isVisible('#pret')) note('plateau', 'le sceau de départ reste affiché'); }
await page.waitForFunction(() => window.kenbu3d?.objets === 'ok' && window.kenbuDebug.game.turn === 0);

// plateau : rien de choisi, puis un pion, puis les points dépensés un à un
await verifie('plateau, rien de choisi', 0); if (await page.$('#undo')) note('plateau', '« Annuler » affiché alors qu\'il n\'y a rien à annuler');
const bouge = () => page.evaluate(() => { const d = window.kenbuDebug, g = d.game; for (const u of g.units.filter(u => u.owner === 0)) { const c = [...d.S.reachable(g, u).entries()].find(([, v]) => (typeof v === 'number' ? v : v.cost) === 1); if (c) return { id: u.id, k: c[0], q: u.q, r: u.r }; } return null; });
const versPixel = k => page.evaluate(k => { const [q, r] = k.split(',').map(Number); return window.kenbu3d.screenOf(q, r); }, k);
const reste = () => page.evaluate(() => window.kenbuDebug.game.movesLeft);
const joue = async () => { // un déplacement d'un point, aux clics ; un pion ou une case cachés par une figurine : on essaie le suivant
  const n = await reste(), l = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; return g.units.filter(u => u.owner === 0).flatMap(u => [...d.S.reachable(g, u).entries()].filter(([, v]) => (typeof v === 'number' ? v : v.cost) === 1).map(([k]) => ({ de: u.q + ',' + u.r, k }))); });
  for (const m of l) { for (const k of [m.de, m.k]) { const p = await versPixel(k); await page.mouse.click(p.x, p.y); } if ((await reste()) < n) return true; }
  return false; };
{ const m = await bouge(), p = await versPixel(m.q + ',' + m.r); await page.mouse.click(p.x, p.y); await verifie('plateau, pion choisi', 0); await photo('plateau-pion');
  for (const [width, height] of [[1100, 700], [1366, 768], [1700, 950], [1920, 1080]]) { await page.setViewportSize({ width, height }); if (!await aligne('plateau ' + width)) note('plateau ' + width, 'pas de bonus de défense à vérifier'); await verifie('plateau ' + width, 0); await photo('plateau-' + width); }
  // la fiche la plus longue tient aussi (coupée selon le clan tiré au hasard : « Ashigaru, nodachi »)
  await page.evaluate(() => { const g = window.kenbuDebug.game; g.units.filter(u => u.owner === 0).forEach(u => { u.nom0 = u.name; u.arme0 = u.weapon; u.name = 'Shigemoto'; u.weapon = 'wakizashi'; }); window.kenbuDebug.render(); }); await verifie('plateau, fiche la plus longue', 0); await photo('plateau-fiche-longue');
  await page.evaluate(() => { const g = window.kenbuDebug.game; g.units.filter(u => u.owner === 0).forEach(u => { u.name = u.nom0; u.weapon = u.arme0; }); window.kenbuDebug.render(); }); await page.mouse.click(p.x, p.y); }
{ const chip = await place('#terrChip'); if (!chip) note('plateau', 'chip du terrain absente'); await click('#terrChip'); if (!(await page.isVisible('#legend .tinfo'))) note('plateau', 'la chip du terrain n\'ouvre pas les effets'); await photo('terrains'); await click('#terrChip'); if (await page.isVisible('#legend')) note('plateau', 'effets des terrains : ne se referment pas'); }
// les ronds des cases où aller gardent leur taille à l'écran quand on s'approche (Hervé, 22/12/2026 : énormes)
{ const m = await bouge(), p = await versPixel(m.q + ',' + m.r); await page.keyboard.press('Space'); await page.mouse.click(p.x, p.y); if (!(await page.evaluate(() => window.kenbu3d.tailleRonds().length))) await page.mouse.click(p.x, p.y);
  const taille = () => page.evaluate(() => Math.max(...window.kenbu3d.tailleRonds())), avant = await taille();
  await page.mouse.move(p.x, p.y); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(80); } await page.waitForTimeout(400);
  const zoom = await page.evaluate(() => window.kenbu3d.zoom), apres = await taille(); await photo('plateau-ronds-zoom');
  console.log('ronds :', avant.toFixed(0), 'px, puis', apres.toFixed(0), 'px au zoom', zoom);
  if (!(zoom > 1.5) || !(avant > 20 && avant < 40) || Math.abs(apres - avant) > 4) note('plateau', `ronds de déplacement : ${avant} px, puis ${apres} px au zoom ${zoom}`);
  await page.keyboard.press('Space'); await page.waitForTimeout(300); }
await joue(); const n1 = await page.evaluate(() => window.kenbuDebug.game.movesLeft);
if (n1 !== 2) note('plateau', 'premier déplacement pas joué (' + n1 + ')');
if ((await page.locator('#actionbar .step.on').count()) !== n1 || !(await page.$('#undo'))) note('plateau', 'sandales ou « Annuler » faux après un déplacement');
await franc('#undo', 'plateau'); await survol('#undo'); if (!(await page.isVisible('#undo .btip'))) note('plateau', '« Annuler » sans infobulle'); await photo('plateau-annuler');
await page.keyboard.press('Backspace'); if ((await page.evaluate(() => window.kenbuDebug.game.movesLeft)) !== 3 || (await page.$('#undo'))) note('plateau', 'Retour arrière n\'annule pas, ou « Annuler » reste affiché');
{ const ou = []; for (let i = 0; i < 3; i++) { await joue(); const u = await place('#undo'); ou.push(u ? Math.round(u.x) : null); } // « Annuler » ne bouge pas d'un clic à l'autre (Hervé, 23/12/2026)
  if (ou.includes(null) || new Set(ou).size !== 1) note('plateau', '« Annuler » change de place : ' + ou.join(', ')); }
await page.mouse.move(900, 300); await verifie('plateau, points dépensés', 1); if (await page.$('#actionbar .step')) note('plateau', 'sandales encore là quand le tour peut finir'); await photo('plateau-fin');
const fin = await place('#endTurn');

// arène
const arene = async (t = 'plaine') => { await page.evaluate(t => window.kenbuDebug.arenaTest(t), t); await page.waitForSelector('#aPass'); };
await arene(); await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok'); await verifie('arène', 1); await photo('arene');
{ const t = await place('#aPass'); if (!t || Math.abs(t.x - fin.x) > 45) note('arène', '« Terminer » pas au même endroit que « Finir le tour » ' + JSON.stringify({ t, fin })); }
// un nom de huit lettres (Tatewaki, seigneur de Shiranami) tient dans la fiche, à toutes les tailles
{ await page.evaluate(() => { window.kenbuDebug.arena.A.fighters.forEach(f => { f.nom0 = f.name; f.name = 'Tatewaki'; }); window.kenbuDebug.render(); });
  for (const [width, height] of [[1100, 700], [1366, 768], [1920, 1080]]) { await page.setViewportSize({ width, height }); if ((await page.locator('#asheet', { hasText: 'Tatewaki' }).count()) !== 1) note('arène ' + width, 'nom long absent de la fiche'); await verifie('arène, nom long ' + width, 1); await photo('arene-nom-long-' + width); }
  await page.evaluate(() => { window.kenbuDebug.arena.A.fighters.forEach(f => { f.name = f.nom0; }); window.kenbuDebug.render(); }); }
// la vue d'ensemble laisse la dernière rangée au-dessus de la partie sombre
await page.keyboard.press('Space'); await page.waitForTimeout(150);
{ const y = await page.evaluate(() => { const c = [0, window.kenbuDebug.Arena.H - 1].flatMap(x => [0, 5].map(y => window.kenbuArena3d.cellScreen(y, x)?.y ?? 0)); return { bas: Math.max(...c), H: innerHeight, bar: document.getElementById('actionbar').getBoundingClientRect().top }; }); if (y.bas > y.bar - 0.05 * y.H) note('arène', 'dernière rangée sous l\'encre ' + JSON.stringify(y)); }
await photo('arene-ensemble');
const signes = () => page.evaluate(() => [...document.querySelectorAll('#actionbar .steps .sg')].map(e => e.className.replace('sg ', '')).join());
const s0 = await signes(), but0 = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); return d.Arena.assauts(A, f).size > 0; });
if (s0 !== (but0 ? 'on,on' : 'on,wait') || (await page.$('#aUndo'))) note('arène', 'signes au départ : ' + s0);
// l'adversaire a pu jouer d'abord et venir au contact : on ne part pas en recevant un coup, le pion pourrait en mourir et passer la main
await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), l = [...d.Arena.reach(A, f).values()], c = l.find(c => !d.Arena.auPassage(A, f, c).length) || l[0]; f.hp = 99; d.arena.prev = { x: f.x, y: f.y }; d.Arena.doMove(A, c.x, c.y); f.kit = 1; f.hp = f.max - 1; d.render(); });
/** Pictos des signes : ils ne mordent jamais sur leur mot (Hervé, 23/12/2026). */
const mord = () => page.evaluate(() => [...document.querySelectorAll('#actionbar .sg')].filter(e => { const g = document.createRange(); g.selectNodeContents(e.querySelector('small')); return Math.max(...[...e.querySelectorAll('.g > svg *')].map(x => x.getBoundingClientRect().bottom)) > g.getBoundingClientRect().top + 1; }).map(e => e.textContent));
{ const m = await mord(); if (m.length) note('arène', 'picto qui mord sur son mot : ' + m.join(', ')); }
if (!/^soin annuler on,(on|non)$/.test(await signes())) note('arène', 'signes après la marche : ' + await signes());
{ const avec = await place('#aUndo'), n = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); A.soigne = true; d.render(); const x = document.querySelector('#aUndo').getBoundingClientRect().left; A.soigne = false; d.render(); return x; });
// … ni quand le repli devient possible en cours de tour (coup reçu en quittant un ennemi)
{ const [sans, avec] = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), x = () => document.querySelector('#aUndo').getBoundingClientRect().left, etait = f.engage; f.engage = false; d.render(); const a = x(), r0 = !!document.querySelector('#aRepli'); f.engage = true; d.render(); const b = x(), r1 = !!document.querySelector('#aRepli'); f.engage = etait; d.render(); return [[a, r0], [b, r1]]; });
  if (sans[1] || !avec[1] || Math.abs(sans[0] - avec[0]) > 1) note('arène', '« Annuler » bouge quand le repli apparaît : ' + JSON.stringify([sans, avec])); }
  if (Math.abs(avec.x - n) > 0.5) note('arène', `« Annuler » bouge quand le soin apparaît : ${n} puis ${avec.x}`); }
await franc('#aUndo', 'arène'); await verifie('arène, après la marche', 1); await survol('#aUndo'); await photo('arene-annuler');
if (!(await page.isVisible('#aUndo .btip')) || !(await page.$('#aHeal'))) note('arène', 'infobulle d\'« Annuler » ou kit de soin absents');
await page.keyboard.press('Backspace'); if ((await signes()).includes('annuler')) note('arène', 'Retour arrière n\'annule pas la marche');

await page.setViewportSize({ width: 1280, height: 800 }); // plus petit : les vrais mouvements se dessinent plus vite
// combat automatique : il se déroule (pas réglé d'un coup), puis la pause rend la main
await page.evaluate(() => { window.kenbuFast = false; }); await survol('#aAuto'); if (!(await page.isVisible('#aAuto .btip'))) note('auto', 'pas d\'infobulle'); await photo('arene-auto-bulle');
await click('#aAuto');
{ const e = await page.evaluate(() => ({ done: window.kenbuDebug.arena.done, w: window.kenbuDebug.arena.A.winner, auto: window.kenbuDebug.arena.auto, pass: !!document.getElementById('aPass') })); if (e.done || e.w || !e.auto || e.pass) note('auto', 'combat réglé d\'un coup, ou « Terminer » encore là ' + JSON.stringify(e)); }
// vitesse ×2 (Hervé, 23/12/2026) : à côté de la pause, gardée d'un combat à l'autre, jamais quand le joueur a la main
{ const p0 = await place('#aAuto'), lit = () => page.evaluate(() => ({ c: window.kenbuDebug.cadence, on: document.getElementById('aVite')?.getAttribute('aria-pressed'), garde: JSON.parse(localStorage.getItem('kenbu.settings.v1') || '{}').autoDouble }));
  const a = await lit(); await click('#aVite'); const b = await lit(), p1 = await place('#aAuto');
  if (a.c !== 1 || a.on !== 'false' || b.c !== 2 || b.on !== 'true' || b.garde !== true || p0.x !== p1.x) note('auto', 'vitesse ×2 ' + JSON.stringify({ a, b, p0, p1 })); }
await verifie('combat automatique', 0); await photo('arene-auto');
// la pause répond même si le bandeau se redessine entre l'appui et le relâché (Hervé, 23/12/2026) ; « Reprendre la main » fait pareil
for (const sel of ['#aAuto', '#aMain']) { const q = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.evaluate(() => window.kenbuDebug.render()); await page.mouse.up();
  if (await page.evaluate(() => window.kenbuDebug.arena.auto)) note('auto', `clic perdu sur ${sel}`); else await click('#aAuto'); }
// elle reste entière à l'écran dans toutes les fenêtres, même quand la file a trois groupes (déjà joué, à venir, tombés)
for (const width of [1100, 1269, 1270, 1290, 1366, 1459, 1460, 1650, 1700, 1839, 1840, 1920, 1280]) { await page.setViewportSize({ width, height: 800 });
  const r = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, autres = A.fighters.filter(f => f.id !== A.active), pv = autres.map(f => f.hp), act = A.fighters.find(f => f.id === A.active), kit = [act.kit, act.hp]; let pire = 1e9, quoi = '';
    act.kit = 1; act.hp = Math.max(1, act.hp - 1);
    const auto = d.arena.auto; // le combat automatique, puis ton tour avec tous ses gestes : se déplacer, attaquer, garde, soin (25/12/2026)
    // le guerrier qui a le plus de gestes : un taishō engagé (ordre et repli en plus), avec ses cinq chiffres (27/12/2026 : l'INI ajoutée poussait la pause)
    const type = act.type, engage = act.engage, repli = A.repli; for (const [t, eng] of [[type, engage], ['roi', true]]) { act.type = t; act.engage = eng; if (eng && t === 'roi') A.repli = [act.id]; for (const seul of [true, false]) for (let morts = 0; morts <= 3; morts++) { d.arena.auto = seul; autres.forEach((f, i) => { f.hp = i < morts ? 0 : pv[i]; }); d.render(); const b = document.getElementById('aAuto')?.getBoundingClientRect(), m = b ? Math.min(innerWidth - b.right, innerHeight - b.bottom) : -999; if (m < pire) { pire = Math.round(m); quoi = morts + ' tombés' + (seul ? '' : ', ' + [...document.querySelectorAll('.bact .sg')].length + ' gestes'); } } }
    act.type = type; act.engage = engage; A.repli = repli;
    autres.forEach((f, i) => { f.hp = pv[i]; }); [act.kit, act.hp] = kit; d.arena.auto = auto; d.render(); return { pire, quoi }; });
  console.log(width, JSON.stringify(r)); if (r.pire < 10) note('auto', `pause hors de l'écran ou collée au bord en ${width} px : ${JSON.stringify(r)}`); }
// un guerrier tombé en quittant un ennemi, encore dans la fiche le temps de sa chute, n'est pas aussi dans la file (25/12/2026 : un portrait de trop poussait la pause hors de l'écran)
{ const d = await page.evaluate(() => { const v = window.kenbuDebug, a = window.kenbuArena3d; if (!a) return 'pas de vue en relief'; const f = v.arena.A.fighters.find(x => x.id !== v.arena.A.active && x.hp > 0), pv = f.hp, t = a.tenuId; f.hp = 0; a.tenuId = () => f.id; v.render();
    const n = document.querySelectorAll(`#afrise .ftile[data-fig="${f.id}"]`).length, fiche = document.querySelector('#asheet')?.dataset.fig === String(f.id); a.tenuId = t; f.hp = pv; v.render(); return n || !fiche ? JSON.stringify({ n, fiche }) : ''; }); if (d) note('auto', 'guerrier tombé montré deux fois dans le bandeau ' + d); }
const etatCombat = () => { const A = window.kenbuDebug.arena.A; return A.active + '|' + A.round + '|' + A.fighters.map(f => [f.x, f.y, f.hp]).join(); };
await page.evaluate(() => { window.kenbuFast = true; }); const etat0 = await page.evaluate(etatCombat);
await page.waitForFunction(`(${etatCombat})() !== ${JSON.stringify(etat0)}`); // il avance tout seul
await arene('riziere'); await page.evaluate(() => { window.kenbuFast = false; }); await click('#aAuto'); await page.waitForTimeout(120); await click('#aAuto'); // pause avant même le premier geste
await page.waitForSelector('#aPass'); if (await page.evaluate(() => window.kenbuDebug.cadence) !== 1) note('auto', 'encore en vitesse ×2 après la pause');
if (await page.evaluate(() => window.kenbuDebug.arena.auto || window.kenbuDebug.Arena.fighter(window.kenbuDebug.arena.A, window.kenbuDebug.arena.A.active).owner !== 0)) note('auto', 'la pause ne rend pas la main');
// jusqu'au bout : un seul ennemi debout, presque tombé, à côté du pion qui joue (le dessin logiciel des tests est trop lent pour un combat entier)
await page.evaluate(() => { window.kenbuFast = true; const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), e = A.fighters.filter(o => o.owner === 1); e.slice(1).forEach(o => { o.hp = 0; }); e[0].hp = 1; f.s.att = 9; const c = [...d.Arena.reach(A, f).values()][0]; e[0].x = c.x; e[0].y = c.y; d.render(); });
await click('#aAuto'); await page.waitForSelector('#aNext');
await page.waitForFunction(() => !document.getElementById('etendard').hidden && document.getElementById('etendard').getAnimations({ subtree: true }).every(a => a.playState === 'finished'));
{ const t = await page.evaluate(() => { const e = document.getElementById('etendard'), n = e.firstChild; window.kenbuDebug.render(); return { txt: e.innerText, garde: e.firstChild === n }; }); if (!/Victoire/.test(t.txt) || !/ennemi/.test(t.txt) || !t.garde) note('étendard', 'mauvais texte, ou rejoué quand l\'écran se redessine ' + JSON.stringify(t)); }
await verifie('combat fini', 1); await photo('arene-fini');

// autres tailles d'écran
await arene('colline'); await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active); f.kit = 1; f.max = 12; f.hp = 10; f.mods = { att: { v: 1, why: 'essai' }, def: { v: -1, why: 'essai' } }; d.render(); });
for (const [width, height] of [[1100, 700], [1280, 800], [1366, 768], [1600, 900], [2400, 900]]) { await page.setViewportSize({ width, height }); await verifie('arène ' + width, 1); if (await aligne('arène ' + width) < 2) note('arène ' + width, 'bonus et malus absents'); if (await page.textContent('#asheet .bpv') !== '10/12') note('arène ' + width, 'PV restants et total absents (Hervé, 22/12/2026)'); await photo('arene-' + width); }
// « Continuer » range l'étendard
await page.evaluate(() => { const d = window.kenbuDebug; d.arena.A.winner = 'att'; d.arena.done = true; d.render(); }); await page.waitForSelector('#etendard:not([hidden])');
await click('#aNext'); if (await page.isVisible('#etendard')) note('étendard', 'encore là après « Continuer »');
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
