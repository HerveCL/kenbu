/* Gains sur le champ de bataille (maquette A choisie par Hervé, 23/12/2026) : expérience au-dessus de chaque guerrier, riz là où les ennemis
   sont tombés, koku sur l'étendard ; les mêmes que dans le bilan. En campagne (combat final, défaite, objectif rempli) et en partie simple. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); }, complet = process.argv.includes('--complet');
/** `GAINS=victoire,simple` : seulement ces scènes, pour en lancer plusieurs en même temps. */
const joue = n => !process.env.GAINS || process.env.GAINS.split(',').includes(n);
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => note('page', 'erreur JS ' + e.stack));
const click = async s => { await page.waitForSelector(s + ':not([disabled])'); await page.click(s); };
const ouvrir = async q => { await page.goto(base + '?' + (complet ? '' : 'leger&') + 'seed=5' + q); await page.evaluate(() => { window.kenbuFast = true; localStorage.clear(); localStorage.setItem('kenbu.tuto.v1', '1'); }); };
const bataille = async but => { await ouvrir(''); await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add="${t}"]`); await click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  if (but) await page.evaluate(k => { window.kenbuDebug.campDebug.c.nodes[0].goal = k; }, but);
  await click('.campagne .go'); await click('[data-act=arrive]'); await click('#autoPlace'); await click('#start'); await pret(); };
const pret = () => page.waitForFunction(() => window.kenbu3d && window.kenbuArena3d && window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar .dots, #endTurn'));
/** Combat fini : tous les ennemis tombés (ou tout le clan), sans le jouer. `reste` : un ennemi encore sur le plateau. */
/* copie du combat : un tour de l'adversaire déjà prévu ne se joue pas par-dessus */
const finir = async (gagne, reste = false, chef = false) => { await page.evaluate(([reste, chef]) => { const d = window.kenbuDebug, g = d.game, en = g.units.filter(u => u.owner === 1), garde = en.slice(0, reste ? 4 : 3); if (reste && en.length < 4) garde.push({ ...en[0], id: 999, q: 3, r: -3 }); g.units = [...g.units.filter(u => u.owner === 0), ...garde]; if (d.campBattle) { const n = d.campDebug.chef(); garde.forEach(u => { if (u.name === n) u.name = 'Autre'; }); if (chef) { garde[0].name = n; const p = d.campDebug.porteLame(); if (p) garde[1].name = p; } } d.arenaTest('plaine'); }, [reste, chef]);
  await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok');
  await page.evaluate(gagne => { const d = window.kenbuDebug, a = d.arena, A = a.A = structuredClone(a.A), me = A.fighters.filter(f => f.owner === 0), en = A.fighters.filter(f => f.owner === 1), [G, P] = gagne ? [me, en] : [en, me];
    en.forEach((f, i) => { f.x = 1 + i * 2; f.y = 4; }); P.forEach(f => { f.hp = 0; }); G[0].kills = P.length; if (!gagne) en[0].hp = 0; A.winner = G[0].side; a.done = true; d.render(); }, gagne);
  await poses(); };
const poses = () => page.waitForFunction(() => ['gains', 'prise', 'etendard'].every(i => document.getElementById(i).getAnimations({ subtree: true }).every(a => a.playState === 'finished')));
const lire = () => page.evaluate(() => { const R = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }, bas = document.getElementById('actionbar').getBoundingClientRect().top;
  const E = document.getElementById('etendard'), et = E.querySelector('.etoffe'), L = [...document.querySelectorAll('#gains>div')].filter(e => !e.hidden).map(e => ({ dit: e.innerText.replace(/\s+/g, ' ').trim(), koku: !!e.querySelector('.kokp'), ...R(e) }));
  return { L, et: E.hidden ? '' : E.innerText.replace(/\s+/g, ' '), coupe: !!et && et.scrollHeight > et.clientHeight + 1, hors: L.filter(e => e.l < 0 || e.r > innerWidth || e.t < 0 || e.b > bas + 4).map(e => e.dit) }; });
let v; const koku = t => +(t.match(/\+(\d+) koku/) || [])[1];

// 1. dernier combat d'une bataille gagnée
if (joue('victoire')) {
await bataille(); await page.evaluate(() => { window.kenbuDebug.game.units.filter(u => u.owner === 0).forEach(u => { u.xp = 2; u.xpMax = 5; }); }); await finir(true); v = await lire(); await page.screenshot({ path: 'shots/gains-victoire.png' });
if (v.L.filter(e => !e.koku).length !== 3 || !v.L.some(e => /^\+3 XP ★ Brave, PV \+2$/.test(e.dit))) note('victoire', 'expérience absente ou fausse ' + JSON.stringify(v.L));
if (v.L.filter(e => e.koku && e.dit === '+2').length !== (await page.evaluate(() => window.kenbuDebug.arena.A.fighters.filter(f => f.owner === 1).length))) note('victoire', 'riz absent là où un ennemi est tombé ' + JSON.stringify(v.L));
if (v.hors.length || v.coupe) note('victoire', 'étiquette hors de l\'écran ou étendard coupé ' + JSON.stringify(v));
// un ennemi tombé tout au bord : son riz reste lisible, au-dessus du bandeau et dans l'écran, où que soit la caméra
for (const [x, z] of [[-3, -3], [3, 3], [-3, 3], [3, -3]]) { await page.evaluate(([x, z]) => { const a = window.kenbuArena3d; a.pan.set(x, 0, z); a.applyView(); a.renderNow(); }, [x, z]); v = await lire(); await page.evaluate(() => { const a = window.kenbuArena3d; a.pan.set(0, 0, 0); a.applyView(); a.renderNow(); }); if (v.hors.length) note('gains au bord', 'étiquette hors de l\'écran ' + JSON.stringify([x, z, v])); }
v = await lire(); const p0 = v.L[0].l; await page.evaluate(() => { const a = window.kenbuArena3d; a.orbit(0.3, 0); a.renderNow(); }); if (Math.abs((await lire()).L[0].l - p0) < 2) note('caméra', 'les gains ne suivent pas la caméra');
for (const [width, height] of [[1100, 600], [1366, 768]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(150); v = await lire(); if (v.coupe) note('étendard ' + height, 'texte coupé'); const sorti = v.L.filter(e => e.t < -17); if (sorti.length) note('fenêtre ' + height, 'étiquette coupée en haut : ' + sorti.map(e => e.dit)); await page.screenshot({ path: `shots/gains-${width}.png` }); }
await page.setViewportSize({ width: 1600, height: 900 });
const dit = koku(v.et); await click('#aNext'); await page.waitForSelector('[data-act=accept]');
const bilan = koku(await page.textContent('.ledger .sum')); if (!dit || dit !== bilan) note('victoire', `étendard +${dit}, bilan +${bilan}`);
if (await page.isVisible('#gains') || await page.isVisible('#etendard')) note('victoire', 'gains encore là après « Continuer »');
// camp : ni vert ni gain, pas même les koku de la bataille (Hervé, 28/12/2026) ; seulement les étoiles gagnées, dorées (27/12/2026), une lame de même largeur par PV (Hervé, 23/12/2026) ; rien ne se chevauche, même avec une blessure à la jambe
/** Lu sur la fiche affichée. */
const fiche = () => page.evaluate(() => { const C = document.querySelector('.campement .ct'), r = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, vus = [];
  C.querySelectorAll('.cl').forEach(l => { const m = l.querySelector('.cm'), u = l.querySelector('.cg u'); if (u && r(m).right > r(u).left - 4) vus.push(m.textContent + ' / ' + u.textContent); });
  C.querySelectorAll('.cr,.gx,.car').forEach(l => { if (r(l).right > l.parentElement.getBoundingClientRect().right + 1) vus.push(l.textContent); });
  return { vus, koku: /gagnés/.test(document.querySelector('.lvtete').textContent), vert: [...document.querySelectorAll('.livre *')].filter(e => ['color', 'backgroundColor'].some(k => getComputedStyle(e)[k] === 'rgb(75, 107, 47)')).length, plus: ([...document.querySelectorAll('.campement *')].filter(e => !e.closest('.btip')).flatMap(e => [...e.childNodes]).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').match(/\+\d/g) || []).join(), car: [...C.querySelectorAll('.car')].map(l => [...l.querySelectorAll('.ca')].map(e => e.querySelector('b').textContent + (getComputedStyle(e.querySelector('b')).color === 'rgb(160, 42, 32)' ? 'r' : '')).join(' ')).join(' / '), or: C.querySelectorAll('.et i').length === 1 && [...C.querySelectorAll('.et i:not(.v)')].map(e => getComputedStyle(e).color).join() === 'rgb(168, 122, 28)', segs: C.querySelectorAll('.seg i.v').length,
    pv: [...C.querySelectorAll('.vie')].map(l => [l.querySelectorAll('.lam i:not(.p)').length === +l.querySelector('b').textContent, l.querySelectorAll('.lam .p').length].join()).join(' '), lame: new Set([...C.querySelectorAll('.lam i')].map(e => Math.round(e.getBoundingClientRect().width))).size }; });
/** Chaque homme à son tour, la page n'en montrant qu'un à la fois (Hervé, 30/12/2026) ; on revient ensuite au premier. */
const camp = async () => { const n = await page.locator('.campement .ho:not(.libre)').count(), L = []; for (let i = 0; i < n; i++) { await page.click(`.campement .ho >> nth=${i}`); L.push(await fiche()); } await page.click('.campement .ho >> nth=0');
  const tot = k => L.reduce((s, x) => s + x[k], 0); return { vus: L.flatMap(x => x.vus), koku: L.some(x => x.koku), vert: tot('vert'), plus: L.map(x => x.plus).filter(Boolean).join(), car: L.map(x => x.car).join(' / '), or: L.filter(x => x.or).length === 1, segs: tot('segs'), pv: L.map(x => x.pv).join(' '), lame: Math.max(...L.map(x => x.lame)) }; };
await page.evaluate(() => { window.kenbuDebug.campDebug.c.clan[1].wounds = []; }); await click('[data-act=accept]'); await click('.tcarnet'); await page.waitForSelector('.campement');
v = await camp(); if (v.koku || v.vert || v.plus || !v.or || v.lame !== 1 || v.pv !== 'true,0 true,0 true,0' || v.segs !== 7) note('camp', JSON.stringify(v));
for (const [width, height] of [[1600, 900], [1920, 1080], [1366, 768]]) { await page.setViewportSize({ width, height }); await page.evaluate(() => { const d = window.kenbuDebug.campDebug, m = d.c.clan; m[0].wounds = ['jambe', 'cotes']; m[1].wounds = ['jambe']; d.goto('carnet'); }); await page.waitForTimeout(100); v = await camp(); if (v.vus.length) note('camp ' + width, 'textes qui se touchent : ' + v.vus.join(', ')); if (!/^true,2 /.test(v.pv) || v.lame !== 1) note('camp ' + width, 'PV perdus par la blessure aux côtes mal montrés ' + v.pv); await page.screenshot({ path: `shots/gains-camp-${width}.png` }); }
// caractéristiques (choix B d'Hervé, 23/12/2026) : chiffre final, rouge si une blessure le baisse ; détail au survol ; une autre arme sous la souris montre ce qu'elle changerait, sans rien changer
await page.setViewportSize({ width: 1600, height: 900 }); await page.evaluate(() => { const d = window.kenbuDebug.campDebug, m = d.c.clan[0]; Object.assign(m, { weapon: 'katana', xp: 1, wounds: ['jambe'] }); d.c.koku = 40; d.goto('carnet'); });
v = await camp(); if (!v.car.startsWith('3 2 4 3 2r / ')) note('caractéristiques', v.car);
await page.hover('.ct .ca:nth-child(5)'); const bulle = await page.evaluate(() => { const e = document.querySelector('.ct .ca:nth-child(5) .btip'), r = e.getBoundingClientRect(), h = document.elementsFromPoint(r.left + 5, r.top + 5).length; return getComputedStyle(e).visibility + ' ' + (r.left > 0 && r.top > 0 && h > 0) + ' ' + e.textContent; });
if (bulle !== "visible true Mouvement 22 de base, +1 avec l'arme (katana), −1 à cause d'une blessure") note('caractéristiques', 'détail au survol : ' + bulle); await page.screenshot({ path: 'shots/gains-camp-detail.png' });
await page.click('.ct [data-act=arms]'); await page.hover('.ct .wc[data-wpn=nodachi]'); v = await fiche(); if (v.car !== '3 2 4 2−1 1−1') note('caractéristiques', 'aperçu du nodachi : ' + v.car); await page.screenshot({ path: 'shots/gains-camp-arme.png' });
await page.mouse.move(5, 5); v = await fiche(); if (v.car !== '3 2 4 3 2r' || await page.evaluate(() => window.kenbuDebug.campDebug.c.clan[0].weapon !== 'katana')) note('caractéristiques', 'l\'aperçu reste ou change l\'arme : ' + v.car);
await page.click('.campement .ho >> nth=0'); if (!await page.$('.ct [data-act=arms]')) note('caractéristiques', 'un clic sur l\'homme ne referme pas le choix de l\'arme');
// clan complet et blessé : tout tient à l'écran, sans défiler
await page.evaluate(() => { const d = window.kenbuDebug.campDebug, m = d.c.clan; while (m.length < 6) m.push({ ...m[2], cid: 90 + m.length, wounds: ['oeil', 'cotes'] }); m[0].wounds = ['jambe', 'cotes']; d.goto('carnet'); });
for (const [width, height] of [[1366, 768], [1600, 900], [1920, 940], [1920, 1080]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(100); v = await camp(); const trop = await page.evaluate(() => { const s = document.querySelector('.campagne .sheet'); return s.scrollHeight - s.clientHeight; }); if (trop > 1 || v.vus.length) note('camp complet ' + width, `dépasse de ${trop} px ; ${v.vus.join(', ')}`); await page.screenshot({ path: `shots/gains-camp-complet-${width}x${height}.png` }); }
await page.setViewportSize({ width: 1600, height: 900 });
}
// 1 bis. l'arme gagnée (choix A d'Hervé, 27/12/2026) : en grand au milieu du champ, avec l'étendard, sans rien couvrir ni sortir de l'écran. Rare (Hervé, 28/12/2026) :
// le chef tué à la première bataille n'en laisse pas ; au château, celle du taishō quand il n'y a plus de lame de renom, sinon la lame de renom (ici avec une lame perdue reprise)
if (joue('arme')) for (const cas of ['aucune', 'chef', 'chateau']) {
  const chateau = cas === 'chateau', nom = chateau ? 'arme-chateau' : 'arme';
  await bataille(); if (cas !== 'aucune') await page.evaluate(chateau => { const c = window.kenbuDebug.campDebug.c, a = structuredClone(c.clan[0].arme); c.nodes[0].kind = 'chateau'; if (!chateau) { c.renoms = 2; return; }
    Object.assign(a, { id: 900, surnom: 'Matsukaze' }); a.porteurs[0].fin = { quoi: 'mort', province: 'Kai', annee: 1 }; c.current.lame = { arme: a, nom: 'Genzō', province: 'Kai', depuis: 100 }; }, chateau);
  await finir(true, false, true); v = await lire();
  if (cas === 'aucune') { if (await page.isVisible('#prise')) note('arme rare', 'le chef de la première bataille laisse son arme'); if (!v.L.some(e => e.koku)) note('arme rare', 'riz des ennemis tombés absent'); await click('#aNext'); await page.waitForSelector('[data-act=accept]'); if (/Arme du chef/.test(await page.textContent('.ledger'))) note('arme rare', 'annoncée au bilan'); await page.screenshot({ path: 'shots/gains-sans-arme.png' }); continue; }
  for (const [width, height] of [[1920, 1080], [1366, 768], [1100, 600]]) {
    await page.setViewportSize({ width, height }); await page.evaluate(() => window.kenbuArena3d.renderNow()); await page.waitForTimeout(200);
    const p = await page.evaluate(() => { const R = e => e.getBoundingClientRect(), E = document.getElementById('prise'), z = R(E), et = R(document.querySelector('#etendard .hampe')), bas = R(document.getElementById('actionbar')).top;
      const sur = [...document.querySelectorAll('#gains>div')].filter(e => { const r = R(e); return !e.hidden && e.style.visibility !== 'hidden' && r.left + 28 < z.right && r.right - 28 > z.left && r.top + 16 < z.bottom && r.bottom > z.top; }).map(e => e.innerText);
      return { n: E.querySelectorAll('figure').length, dit: E.innerText.replace(/\s+/g, ' '), dedans: z.left >= 0 && z.top >= 60 && z.bottom <= bas && z.right <= et.left, sur, petit: [...E.querySelectorAll('p,b,span')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 15).length, z: [z.left, z.top, z.right, z.bottom].map(Math.round), et: Math.round(et.left), bas: Math.round(bas) }; });
    if (p.n !== (chateau ? 2 : 1) || !p.dedans || p.sur.length || p.petit || !(chateau ? /Arme perdue, revenue au clan/ : /Arme prise au chef ennemi/).test(p.dit) || chateau !== /DÉG \+1/.test(p.dit)) note(nom + ' ' + width, JSON.stringify(p));
    await page.screenshot({ path: `shots/gains-${nom}-${width}.png` });
  }
  await page.setViewportSize({ width: 1600, height: 900 }); await click('#aNext'); await page.waitForSelector('[data-act=accept]'); if (await page.isVisible('#prise')) note(nom, 'encore là après « Continuer »');
}
// 2. la bataille continue : expérience, mais aucun koku promis
if (joue('suite')) {
await bataille(); await finir(true, true); v = await lire(); if (!v.L.length || v.L.some(e => e.koku) || /koku/.test(v.et)) note('bataille qui continue', JSON.stringify(v));
}
// 3. défaite : la retraite seule
if (joue('defaite')) {
await bataille(); await finir(false); v = await lire(); await page.screenshot({ path: 'shots/gains-defaite.png' }); if (v.L.length || koku(v.et) !== 8 || !/Défaite/.test(v.et)) note('défaite', JSON.stringify(v));
}
// 4. objectif rempli sur le plateau, sans combat : l'étendard s'y déroule, puis le bilan
if (joue('objectif')) {
await bataille('escorte'); await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, o = g.objective, l = g.units.find(u => u.cid === o.lord), k = o.cells.map(c => c.split(',').map(Number)).find(([q, r]) => !g.units.some(u => u.q === q && u.r === r)); [l.q, l.r] = k; g.movesLeft = 0; d.render(); });
await click('#endTurn'); await page.waitForSelector('#bFin'); await poses(); v = await lire(); await page.screenshot({ path: 'shots/gains-objectif.png' });
if (!/Victoire/.test(v.et) || !koku(v.et) || v.L.length || v.coupe) note('objectif', JSON.stringify(v));
await click('#bFin'); await page.waitForSelector('[data-act=accept]'); const bilan = koku(await page.textContent('.ledger .sum')); if (koku(v.et) !== bilan) note('objectif', `étendard +${koku(v.et)}, bilan +${bilan}`);
}
// 5. partie simple : expérience seulement
if (joue('simple')) {
await ouvrir('&notuto'); await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); if (await page.isVisible('#aNew')) await click('#aNew'); await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start'); await pret();
await finir(true); v = await lire(); if (!v.L.length || v.L.some(e => e.koku) || /koku/.test(v.et)) note('partie simple', JSON.stringify(v));
}
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
