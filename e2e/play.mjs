/* Parties complètes jouées dans un vrai navigateur (Playwright) : deux parties en relief 3D (Normal, Difficile), une en plan 2D.
   Clique réellement sur l'interface (en 3D : clics à l'écran sur le dessin WebGL), vérifie tutoriel, sauvegarde, arène,
   fin de partie, dessin du relief (non vide, pions aux bonnes cases), repli en 2D si la 3D tombe ; captures dans shots/. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, LEGER } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base: BASE, stop: stopServer } = await serveur();
// Version allégée du jeu en local (?leger : sans ombres ni contours d'objets, figurines d'avant ; mêmes règles et même interface),
// version complète sur GitHub ou avec « npm run e2e:complet » (Hervé, 21/12/2026 : les vérifications devenaient trop longues).
const Q = BASE + (LEGER ? '?leger&' : '?');
console.log(LEGER ? 'Version allégée (?leger) ; « npm run e2e:complet » pour la version complète' : 'Version complète du jeu');
const browser = await lancerChrome(chromium);
const errors = [];
// E2E_VUES=desktop,divers : seulement ces morceaux (GitHub les joue en même temps, tools/ci/portee.mjs) ; « divers » = accueil et petits essais à part
const VUES = ['desktop', 'plan2d', 'difficile', 'divers'], choix = process.env.E2E_VUES ? process.env.E2E_VUES.split(',') : VUES;
if (choix.some(v => !VUES.includes(v))) { console.error('E2E_VUES inconnu : ' + choix.join() + ' (au choix : ' + VUES.join() + ')'); process.exit(2); }
const joue = v => choix.includes(v);
const note = (vp, m) => errors.push(vp + ' : ' + m);
const panelH = {}, arena3dChecks = {}; // hauteurs du panneau de l'arène vues pendant la partie, par écran : une seule attendue

/** Écran d'accueil : fond chargé et qui couvre l'écran, titre 剣舞 chargé, boutons visibles, rien qui dépasse. */
async function checkAccueil(page, name, withSave) {
  if (await page.isHidden('#accueil')) { note(name, 'écran d\'accueil absent au lancement'); return; }
  await page.waitForFunction(() => [...document.querySelectorAll('#accueil img')].every(i => i.complete), null, { timeout: 8000 }).catch(() => {});
  const a = await page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight, bg = document.querySelector('#accueil .accbg'), k = document.querySelector('#accueil .acckanji');
    const r = e => e.getBoundingClientRect(), btns = [...document.querySelectorAll('#accueil button')];
    return { bg: bg.naturalWidth > 0 && r(bg).width >= vw - 1 && r(bg).height >= vh - 1, src: bg.currentSrc, kanji: k.naturalWidth > 0 && r(k).width > 120,
      btns: btns.map(b => b.id).join(), out: btns.filter(b => { const x = r(b); return x.bottom > vh || x.top < 0 || b.scrollWidth > b.clientWidth + 1; }).length,
      overlap: btns.some(b => r(b).top < r(k).bottom), name: document.querySelector('#accueil .accname').textContent, sub: document.querySelector('#accueil .accsub').textContent };
  });
  if (!a.bg) note(name, 'accueil : image de fond absente ou qui ne couvre pas l\'écran');
  if (!/accueil-pc/.test(a.src)) note(name, 'accueil : mauvaise image de fond ' + a.src);
  if (!a.kanji) note(name, 'accueil : titre 剣舞 absent ou trop petit');
  if (a.name !== 'Kenbu' || a.sub !== 'La Guerre des clans') note(name, 'accueil : titre ou sous-titre faux ' + a.name + ' / ' + a.sub);
  if (a.btns !== (withSave ? 'aCont,' : '') + 'aCamp,aProv,aNew,aDecouvrir,aOpt,aQuit') note(name, 'accueil : boutons ' + a.btns);
  if (a.out || a.overlap) note(name, 'accueil : bouton hors de l\'écran, coupé ou sur le titre');
  await page.screenshot({ path: `shots/${name}-00-accueil.png` });
}
// Écran d'accueil aux formats courants (1920, 1366, plus petite fenêtre acceptée), « Comment jouer » puis retour à l'accueil
if (joue('divers')) for (const v of [{ name: 'acc-1920', width: 1920, height: 1080 }, { name: 'acc-1366', width: 1366, height: 768 }, { name: 'acc-mini', width: 1100, height: 600 }]) {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height } });
  const page = await ctx.newPage();
  page.on('pageerror', e => note(v.name, 'erreur JS ' + e.message));
  await page.goto(Q + 'seed=3');
  await checkAccueil(page, v.name, false);
  await page.click('#aDecouvrir'); await page.click('#aHelp');
  if (await page.isHidden('#modal')) note(v.name, 'accueil : « Comment jouer » n\'ouvre pas l\'aide');
  await page.click('#tSkip');
  if (await page.isHidden('#accueil')) note(v.name, 'accueil : « Fermer » dans l\'aide ferme aussi l\'accueil');
  await ctx.close();
}

// PC seulement (Hervé, 22/12/2026) : une fenêtre trop petite, ou un téléphone, montre un message ; la partie revient intacte quand on agrandit
if (joue('divers')) {
  const name = 'petite fenêtre', ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  page.on('pageerror', e => note(name, 'erreur JS ' + e.message));
  await page.goto(Q + 'notuto&seed=5'); await page.click('#composer'); await page.click('#randClan'); await page.click('#toPlace');
  const vu = () => page.evaluate(() => { const m = document.querySelector('.petit-ecran'), b = m.getBoundingClientRect(), e = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return { visible: m.checkVisibility(), couvre: b.width >= innerWidth && b.height >= innerHeight && m.contains(e), deborde: document.documentElement.scrollWidth > innerWidth }; });
  if ((await vu()).visible) note(name, 'message affiché alors que la fenêtre est assez grande');
  for (const [width, height] of [[390, 844], [844, 390], [1099, 800], [1280, 599]]) {
    await page.setViewportSize({ width, height }); const v = await vu();
    if (!v.visible || !v.couvre || v.deborde) note(name, `message absent ou qui ne couvre pas l'écran en ${width}×${height} ` + JSON.stringify(v));
    await page.screenshot({ path: `shots/petite-fenetre-${width}x${height}.png` });
  }
  await page.setViewportSize({ width: 1100, height: 600 });
  if ((await vu()).visible || !(await page.isVisible('#autoPlace'))) note(name, 'la partie ne revient pas quand la fenêtre est assez grande');
  await page.click('#autoPlace'); if (!(await page.isVisible('#start'))) note(name, 'placement perdu après avoir réduit la fenêtre');
  // l'ancienne version installable sur téléphone laissait une copie du jeu dans le navigateur : plus rien n'est installé
  if (await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length || !!document.querySelector('link[rel=manifest]'))) note(name, 'le jeu s\'installe encore comme une application de téléphone');
  await ctx.close();
}

for (const vp of [{ name: 'desktop', width: 1280, height: 800, v3d: true }, { name: 'plan2d', width: 1100, height: 740 }, { name: 'difficile', width: 1366, height: 768, v3d: true, seed: 7 }].filter(v => joue(v.name))) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await ctx.newPage();
  // hébergeur capricieux : le premier envoi de chaque portrait échoue (portraits adverses vides chez Hervé le 19/12/2026) ; le jeu doit les redemander
  const failedOnce = new Set();
  await page.route(/\/assets\/(hishi|mitsuboshi)-(roi|cavalier|soldat)-\d.*\.webp/, r => { const u = r.request().url(); if (failedOnce.has(u)) return r.continue(); failedOnce.add(u); return r.abort('failed'); });
  page.on('pageerror', e => note(vp.name, 'erreur JS ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) note(vp.name, 'console ' + m.text()); });
  // clics : en 3D on vise l'écran (projection du dessin), en 2D les éléments SVG
  // en 3D, on attend deux images avant de viser : la caméra se recale parfois juste après un changement d'écran (retour de l'arène, redimensionnement)
  const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  let lastTap = null;
  const at = async pt => { lastTap = pt; if (!pt) return false; await page.mouse.click(pt.x, pt.y); return true; };
  const clickUnit = id => vp.v3d ? settle().then(() => page.evaluate(id => window.kenbu3d.tapUnit(id), id)).then(at) : page.click(`.unit[data-id="${id}"] .hit`, { force: true }).then(() => true);
  const clickCell = (q, r) => vp.v3d ? settle().then(() => page.evaluate(([q, r]) => window.kenbu3d.tapCell(q, r), [q, r])).then(at)
    : page.evaluate(([q, r]) => { document.querySelector(`polygon[data-q="${q}"][data-r="${r}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; }, [q, r]);
  // arène : en relief, clics à l'écran sur le dessin ; en 2D, les éléments SVG
  // la caméra de l'arène peut glisser vers un pion : viser pendant qu'elle bouge, c'est cliquer à côté (23/12/2026) ; on attend qu'elle soit posée
  // (jusqu'à 3 minutes : sans carte graphique, une seule image peut en prendre une)
  const posee = () => page.waitForFunction(() => !window.kenbuArena3d.camState().gliding, null, { timeout: 180000 }).catch(() => note(vp.name, 'arène : la caméra ne se pose pas'));
  const clickFig = id => vp.v3d ? posee().then(() => page.evaluate(id => window.kenbuArena3d.tapFighter(id), id)).then(at) : page.click(`.afig[data-id="${id}"]`, { force: true }).then(() => true);
  const clickACell = (x, y) => vp.v3d ? posee().then(() => page.evaluate(([x, y]) => window.kenbuArena3d.tapCell(x, y), [x, y])).then(at) : page.click(`.acell[data-x="${x}"][data-y="${y}"]`, { force: true }).then(() => true);
  // retour au mode rapide après un geste joué à vitesse réelle : la main doit d'abord passer au pion suivant (case d'or, bandeau), une fois le geste fini.
  // Une machine sans carte graphique met jusqu'à une minute par image (24/12/2026) : on attend l'image qui la fait passer,
  // puis que la caméra ait fini de glisser vers ce pion (revenir au mode rapide avant la laissait en chemin) ; si elle ne passe jamais, l'essai échoue
  const reprendreVite = async () => {
    const passe = await page.waitForFunction(() => { const a = window.kenbuArena3d; return !window.kenbuDebug.arena || !a || (!a.tenu && !a.camState().gliding) ? (window.kenbuFast = true) : false; }, null, { timeout: 180000, polling: 100 }).then(() => true).catch(() => false);
    if (!passe) { note(vp.name, 'arène : la main ne passe pas au pion suivant après la fin du geste'); await page.evaluate(() => { window.kenbuFast = true; }); }
    await page.waitForTimeout(100); }; // l'écran se redessine juste après
  const checkArena3d = async when => {
    if (await page.evaluate(() => !!window.kenbuArena3d && !!window.kenbuDebug.arena)) await posee(); // on juge la vue une fois la caméra arrivée, comme le joueur
    const st = await page.evaluate(() => { const a = window.kenbuArena3d, ar = window.kenbuDebug.arena, d = window.kenbuDebug; if (!a || !ar) return null;
      const A = ar.A, s = a.sample(), sh = a.shown(), alive = A.fighters.filter(f => f.hp > 0 && !f.replie), f = A.winner || ar.done ? null : d.Arena.fighter(A, A.active);
      const mine = f && f.owner === 0 && !!document.querySelector('#aPass:not([disabled])'), tg = mine ? d.Arena.targets(A, f) : [];
      const wrong = alive.filter(o => { const m = sh.figs.find(z => z.id === o.id); return !m || m.x !== o.x || m.y !== o.y || m.weapon !== o.weapon || (!m.topIn && (m.active || !a.zoomed())); }).length;
      const vz = a.viseeMontree(), dmgBad = alive.filter(o => { const t = vz?.touches.find(z => z.id === o.id), m = sh.figs.find(z => z.id === o.id); return (m && m.dmg) !== (t ? '−' + t.dmg + (t.kill ? '†' : '') : null); }).length;
      const vis = getComputedStyle(document.getElementById('arena3d')).display !== 'none' && getComputedStyle(document.getElementById('board')).display === 'none';
      const hpTopBad = sh.figs.filter(m => m.hpTop !== (m.active || m.id === window.kenbuDebug.arenaFocus)).length, hpHidden = sh.figs.filter(m => !m.hpVisible).length, hpWho = sh.figs.filter(m => !m.hpVisible).map(m => { const o = window.kenbuDebug.arena.A.fighters.find(z => z.id === m.id); return (o ? o.type + '/' + o.weapon : m.id) + (m.hpBy ? ' (caché par ' + m.hpBy + ')' : ''); }), actBad = sh.figs.filter(m => m.active !== (!!f && m.id === f.id)).length;
      return { ...s, wrong, dmgBad, extra: sh.figs.length - alive.length, inside: sh.inside, zoomed: a.zoomed(), vu: !f || (() => { const p = a.cellScreen(f.x, f.y), r = document.getElementById('arena3d').getBoundingClientRect(); return p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom; })(), vis, hpHidden, hpWho, hpTopBad, actBad }; });
    if (!st) { note(vp.name, when + ' : arène en relief non chargée'); return; }
    if (!(await page.evaluate(() => window.kenbuArena3d.bigView()))) note(vp.name, when + ' : PC, arène sans sol naturel');
    { const ob = await page.waitForFunction(() => window.kenbuArena3d.objets !== 'charge', null, { timeout: 30000 }).then(() => page.evaluate(() => window.kenbuArena3d.objets)).catch(() => 'charge');
      if (ob === 'charge' || ob === 'erreur') note(vp.name, when + ' : PC, objets 3D de l\'arène non posés (' + ob + ')');
      // arène du terrain (Hervé, 20/12/2026) : sol continu fait d'un seul sol peint (couleur + relief), sans mélange ; fond peint mis de côté
      const ad = await page.waitForFunction(() => window.kenbuArena3d.solsLoaded >= 2, null, { timeout: 30000 }).catch(() => null)
        .then(() => page.evaluate(() => ({ p: window.kenbuArena3d.solPhoto(), i: window.kenbuArena3d.solInfo, n: window.kenbuArena3d.solsLoaded, f: window.kenbuArena3d.fond3d() })));
      if (!ad.p || !ad.i || new Set(ad.i.noms).size !== 1 || !ad.i.noms[0].startsWith('peint-') || ad.n < 2 || ad.f) note(vp.name, when + ' : PC, sol de l\'arène faux (un seul sol peint attendu, sans fond peint) ' + JSON.stringify(ad));
      // eau du marais A (Hervé, 21/12/2026) : vagues lentes, sans reflet miroir (plus léger, plus lisible)
      const eau = await page.evaluate(() => ({ t: window.kenbuArena3d.solInfo?.terrain, e: window.kenbuArena3d.eau3d() }));
      if (eau.t === 'riziere' && eau.e !== 'A') note(vp.name, when + ' : PC, eau du marais pas en version A (vagues lentes) ' + JSON.stringify(eau));
      // figurines Meshy (18/12/2026) : chaque ashigaru est une figurine qui tient son arme (l'arène montre toujours les armes)
      const fg = await page.waitForFunction(() => window.kenbuArena3d.figurines !== 'charge' && window.kenbuArena3d.figurines, null, { timeout: 30000 }).then(h => h.jsonValue()).catch(() => 'charge');
      if (fg !== 'ok') note(vp.name, when + ' : PC, figurines 3D de l\'arène non chargées (' + fg + ')');
      else { const fb = await page.evaluate(() => { const a = window.kenbuDebug.arena.A, F = window.kenbuArena3d.figures3d(); return a.fighters.filter(o => o.hp > 0 && !o.replie && o.type === 'soldat').filter(o => { const m = F.find(x => x.id === o.id); return !m || m.weapon !== o.weapon; }).map(o => o.id); });
        if (fb.length) note(vp.name, when + ' : PC, ashigaru de l\'arène sans figurine ou sans son arme ' + JSON.stringify(fb)); } }
    { const lw = await page.evaluate(() => { const a = window.kenbuArena3d, p = a.cellScreen(0, 7), e = a.cellScreen(0, 0), c0 = a.cellScreen(0, 0), c1 = a.cellScreen(5, 7); return { long: a.lengthwise(), px: p.x, ex: e.x, py: p.y, ey: e.y, w: Math.abs(c1.x - c0.x), h: Math.abs(c1.y - c0.y) }; });
      if ((!lw.long || lw.px >= lw.ex || lw.w <= lw.h)) note(vp.name, when + ' : PC, arène pas en longueur avec ton clan à gauche ' + JSON.stringify(lw)); }
    { const rr = await page.evaluate(() => { let n = 0; window.kenbuArena3d.figGroup.traverse(o => { if (o.isMesh && o.material?.color?.getHex?.() === 0xd2392b) n++; }); return n; }); if (rr) note(vp.name, when + ' : anneau rouge encore sous une cible (Hervé n\'en veut pas)'); }
    // zone de déplacement (Hervé, 22/12/2026) : exactement les cases atteignables, posées une à une (choix d'Hervé, 26/12/2026), rien d'autre par-dessus ; aucun pion transparent, même caméra tournée
    { const z = await page.evaluate(() => { const a = window.kenbuArena3d, ar = window.kenbuDebug.arena, D = window.kenbuDebug.Arena, A = ar.A, f = A.winner || ar.done ? null : D.fighter(A, A.active), v = a.last, z = a.zone();
        const mine = f && f.owner === 0 && !A.moved && !!document.querySelector('#aPass:not([disabled])'), voulu = mine ? [...D.reach(A, f).keys()].sort() : null;
        let pales = 0; for (const [yaw, t] of [[0, 0], [0.6, 0], [-0.6, -0.3]]) { a.orbit(yaw, t); a.figs.forEach(e => e.obj.children[0].traverse(o => { if (o.isMesh && o.visible && o.material.transparent && o.material.opacity < 0.5 && !['hp', 'act', 'anneau', 'ombre'].includes(o.name)) pales++; })); a.overview(); }
        return { vu: z.cases.slice().sort(), voulu, autres: z.autres, montre: v.reach.length, pales }; });
      if (z.autres || z.vu.length !== z.montre || (z.voulu && z.voulu.join() !== z.vu.join())) note(vp.name, when + ' : zone de déplacement fausse ' + JSON.stringify(z));
      if (z.pales) note(vp.name, when + ' : ' + z.pales + ' morceau(x) de pion transparent(s) (Hervé, 22/12/2026 : plus de pions transparents)'); }
    { const tl = await page.evaluate(() => ({ a: window.kenbuArena3d.camTilt(), b: window.kenbu3d?.camTilt?.() }));
      if (tl.b == null || Math.abs(tl.b - (vp.name === 'desktop' ? 40 : tl.b)) > 1 || Math.abs(tl.a - 50) > 1) note(vp.name, when + ' : caméra de l\'arène pas à 50° ou du plateau pas à 40° (choix d\'Hervé) ' + JSON.stringify(tl)); }
    { // arène sur PC, maquette A (Hervé, 21/12/2026) : un seul bandeau en bas (frise, fiche, boutons, étapes et « ? »), rien en haut au centre, journal en haut à droite
      const ab = await page.evaluate(() => { const p = document.getElementById('aPass') || document.getElementById('aNext'), r = e => e && !e.hidden && e.getBoundingClientRect(), bar = document.getElementById('actionbar'), b = r(bar), lt = r(document.querySelector('#logTop summary'));
        const parts = (p?.id === 'aNext' ? ['.asheet', '.afrise', '#aNext'] : ['.asheet', '.afrise', '.steps', '#aPass', '#aAuto']).map(c => r(bar.querySelector(c))), kids = [...bar.querySelectorAll('.ftile, .bact button, .steps > .sg, .bst .sst, .who, .bpv')].map(r);
        return p ? { w: p.getBoundingClientRect().width, bar: b.width, iw: innerWidth, lt: lt && { left: lt.left, top: lt.top }, panel: document.getElementById('panel').innerHTML.trim() === '', strip: bar.querySelectorAll('.afrise .ftile .portrait').length,
          ordre: parts.every((x, i) => x && x.width && (!i || x.left >= parts[i - 1].right - 1)), dedans: kids.every(k => k.left >= b.left && k.right <= b.right && k.top >= b.top && k.bottom <= b.bottom) } : null; });
      if (ab && ab.w > 260) note(vp.name, when + ' : PC, bouton de l\'arène trop large ' + JSON.stringify(ab));
      if (ab && ab.bar < ab.iw * 0.9) note(vp.name, when + ' : PC, le bandeau du bas de l\'arène ne prend pas toute la largeur ' + JSON.stringify(ab));
      if (ab && (!ab.ordre || !ab.dedans || !ab.strip)) note(vp.name, when + ' : PC, bandeau de l\'arène : fiche, file, signes, boutons pas dans l\'ordre, superposés ou coupés ' + JSON.stringify(ab));
      if (ab && (!ab.lt || ab.lt.top > 30)) note(vp.name, when + ' : PC, journal absent en haut à droite de l\'arène ' + JSON.stringify(ab));
      if (ab && !ab.panel) note(vp.name, when + ' : PC, panneau de droite encore là ' + JSON.stringify(ab)); }
    if (!st.vis) note(vp.name, when + ' : arène en relief masquée (ou arène 2D encore visible)');
    if (st.colors < 30) note(vp.name, when + ' : arène en relief presque vide (' + st.colors + ' couleurs)');
    if (st.wrong || st.extra) note(vp.name, when + ` : pions de l'arène 3D mal placés, sans arme ou coupés en haut (${st.wrong} faux, ${st.extra} en trop)`);
    { const gs = await page.evaluate(() => window.kenbuArena3d.goldSizes()); // la case d'or du pion qui joue remplit toute la case (Hervé, 15/12/2026) ; les cases où il peut aller sont posées une à une, un peu rentrées (Hervé, 26/12/2026)
      if (gs.or.some(v => v < 0.98 || v > 1.02) || gs.cases.some(v => v < 0.88 || v > 0.92)) note(vp.name, when + ' : case d\'or ou cases posées à la mauvaise taille ' + JSON.stringify(gs)); }
    if (st.hpTopBad) note(vp.name, when + ` : barre de PV par-dessus les pions pour un pion qui ne joue pas et n'est pas touché (${st.hpTopBad})`);
    if (st.hpHidden) note(vp.name, when + ` : barre de PV cachée par le pion sur ${st.hpHidden} pion(s) de l'arène 3D ` + JSON.stringify(st.hpWho));
    if (st.actBad) note(vp.name, when + ` : repère doré du pion qui joue absent ou en trop (${st.actBad})`);
    if (st.dmgBad) note(vp.name, when + ` : dégâts prévus (−N) faux sur ${st.dmgBad} pion(s) de l'arène 3D`);
    if (!st.inside && !st.zoomed) note(vp.name, when + ' : coins de l\'arène 3D hors de l\'écran'); // PC : la caméra accompagne le pion qui joue (Hervé, 21/12/2026), les coins sont vérifiés en vue d'ensemble
    if (!st.vu) note(vp.name, when + ' : pion qui joue hors de l\'écran');
    if (st.calls > 120) note(vp.name, when + ' : arène 3D, trop d\'appels de dessin (' + st.calls + ')');
  };
  // délai : 15 s en version allégée ; 60 s en version complète, comme la respiration plus bas : une seule image peut prendre 30 s sur la machine que prête GitHub
  // (30/12/2026) ; un relief qui ne démarre pas échoue toujours
  const ready3d = () => vp.v3d && page.waitForFunction(() => window.kenbu3d && document.getElementById('boardwrap').classList.contains('v3d'), null, { timeout: LEGER ? 15000 : 60000 }).catch(() => note(vp.name, 'relief 3D jamais affiché'));
  const check3d = async when => {
    if (!vp.v3d) return;
    const st = await page.evaluate(() => { const b = window.kenbu3d, g = window.kenbuDebug.game; if (!b) return null;
      const s = b.sample(), cells = b.pawnCells(), SQ = Math.sqrt(3);
      const sx = b.stretch(), wrong = g.units.filter(u => { const p = cells.find(c => c.id === u.id); return !p || Math.hypot(p.x - SQ * (u.q + u.r / 2) * sx, p.z - 1.5 * u.r) > (u.attacking ? 1.6 : 0.7); }).length; // l'attaquant se tient au bord de la case, face au défenseur
      const xp = b.xpShown(), cv = document.getElementById('board3d').getBoundingClientRect();
      const xpBad = g.units.filter(u => { const lv = window.kenbuDebug.S.level(u.xp), m = xp.find(c => c.id === u.id);
        return !m || m.level !== lv || (lv > 1 && (!m.pt || m.pt.x < cv.left || m.pt.x > cv.right || m.pt.y < cv.top || m.pt.y > cv.bottom)); }).length;
      const xpUnits = g.units.filter(u => window.kenbuDebug.S.level(u.xp) > 1).length;
      // étoiles de niveau petites, cousues sur la toile du fanion (Hervé, 24/12/2026)
      const xpBig = xp.filter(m => m.fig && m.level > 1 && m.size > 0.1).map(m => ({ id: m.id, size: +m.size.toFixed(2) }));
      return { ...s, wrong, xpBad, xpBig, xpUnits, extra: cells.length - g.units.length, shown: document.getElementById('boardwrap').classList.contains('v3d') }; });
    if (!st) { note(vp.name, when + ' : relief 3D non chargé'); return; }
    if (!st.shown) note(vp.name, when + ' : relief 3D masqué');
    if (st.colors < 30) note(vp.name, when + ' : relief 3D presque vide (' + st.colors + ' couleurs)');
    if (st.wrong || st.extra) note(vp.name, when + ` : pions 3D mal placés (${st.wrong} faux, ${st.extra} en trop)`);
    if (st.xpBad) note(vp.name, when + ` : losanges d'expérience absents ou faux sur ${st.xpBad} pion(s) 3D`);
    if (st.xpBig && st.xpBig.length) note(vp.name, when + ' : étoiles d\'expérience trop grosses ' + JSON.stringify(st.xpBig));
    if (st.calls > 120) note(vp.name, when + ' : trop d\'appels de dessin (' + st.calls + ')');
    return st;
  };
  await page.goto(Q + 'seed=' + (vp.seed || 42) + (vp.hex ? '&plateau=hex' : ''));

  // 0) écran d'accueil (images d'Hervé) : fond, titre 剣舞, « Bataille rapide » ; pas de « Reprendre » sans sauvegarde
  await checkAccueil(page, vp.name, false);
  await page.evaluate(() => { window.kenbuFast = true; }); // sans vent dans les herbes derrière les pages : le dessin continu, sans carte graphique, bloquait le rechargement plus bas sur GitHub (26/12/2026)
  // 1) première visite : la page du clan présente les cinq troupes, les règles ne s'ouvrent plus d'elles-mêmes (Hervé, 26/12/2026) ; elles restent dans le menu
  await page.click('#aDecouvrir'); await page.click('#aHelp');
  if (await page.isHidden('#modal')) note(vp.name, '« Règles du jeu » ne s\'ouvre pas depuis le menu');
  await page.screenshot({ path: `shots/${vp.name}-0-tuto.png` });
  let steps = 1;
  const heights = new Set();
  const h = () => page.evaluate(() => Math.round(document.getElementById('modalBody').getBoundingClientRect().height));
  heights.add(await h());
  while (await page.$('#tNext')) {
    if (/^\d/.test(await page.textContent('#modalBody h2'))) note(vp.name, 'titre d\'aide encore numéroté');
    if (await page.textContent('#modalBody h2') === 'Les armes') {
      await page.screenshot({ path: `shots/${vp.name}-0a-tuto-armes.png` });
      const txt = await page.textContent('#modalBody');
      for (const w of ['Wakizashi', 'Katana', 'Nodachi', 'Kanabō', 'Yumi']) if (!txt.includes(w)) note(vp.name, 'planche des armes : ' + w + ' absent');
      if (/undefined|NaN/.test(txt)) note(vp.name, 'planche des armes : valeur manquante');
      const effs = await page.evaluate(() => [...document.querySelectorAll('#modalBody .wrow .eff')].map(e => e.dataset.eff).join());
      if (effs !== 'double,push,range') note(vp.name, 'planche des armes : pictos des effets ' + effs + ' au lieu de double (nodachi), push (kanabō), range (arc)');
      const over = await page.evaluate(() => { const m = document.getElementById('modalBody'); return m.scrollWidth - m.clientWidth; });
      if (over > 0) note(vp.name, 'planche des armes : débordement horizontal');
      const scroll = await page.evaluate(() => { const b = document.querySelector('#modalBody .rarmes'); return b.scrollHeight - b.clientHeight; });
      if (scroll > 1) note(vp.name, 'planche des armes : barre de défilement (' + scroll + ' px de trop)');
      // illustrations des armes : 5 images chargées, sabres de longueurs différentes (wakizashi < katana < nodachi)
      await page.waitForFunction(() => [...document.querySelectorAll('#modalBody img.wimg')].every(i => i.complete), null, { timeout: 5000 }).catch(() => {});
      const imgs = await page.evaluate(() => [...document.querySelectorAll('#modalBody img.wimg')].map(i => ({ ok: i.naturalWidth > 0, w: i.getBoundingClientRect().width })));
      if (imgs.length !== 5 || imgs.some(i => !i.ok)) note(vp.name, 'planche des armes : illustrations manquantes (' + imgs.filter(i => i.ok).length + '/5)');
      else if (!(imgs[0].w < imgs[1].w && imgs[1].w < imgs[2].w)) note(vp.name, 'planche des armes : les trois sabres ont la même longueur ' + imgs.slice(0, 3).map(i => Math.round(i.w)).join('/'));
    }
    await page.click('#tNext'); steps++; heights.add(await h());
  }
  if (heights.size !== 1) note(vp.name, 'fenêtres d\'aide de tailles différentes : ' + [...heights].join(', '));
  if (steps !== 9) note(vp.name, 'tutoriel : ' + steps + ' chapitres au lieu de 9');
  if (vp.name === 'desktop') await page.screenshot({ path: `shots/${vp.name}-0b-tuto-last.png` });
  await page.click('#tSkip');
  if (!(await page.isHidden('#modal'))) note(vp.name, 'tutoriel ne se ferme pas');
  if (await page.isHidden('#accueil')) note(vp.name, 'fermer les règles ouvertes depuis le menu ne ramène pas au menu');
  await page.click('#aRetour'); await page.click('#aNew'); await page.click('#guideNon'); // toute première visite : « Apprendre en jouant » ou « Composer mon clan » (e2e/guide.mjs)
  if (!(await page.isHidden('#accueil'))) note(vp.name, 'écran d\'accueil ne se ferme pas');
  if (!(await page.isHidden('#modal'))) note(vp.name, 'les règles s\'ouvrent toutes seules à la première visite');
  await page.click('#composer'); // d'abord l'adversaire, puis le clan (31/12/2026)
  if (await page.locator('.dpres [data-pres]').count() !== 5) note(vp.name, 'les cinq troupes ne se présentent pas à la première visite');
  if (!vp.v3d) await page.evaluate(() => localStorage.setItem('kenbu.essai', 'plan')); // plan à plat, le secours quand le relief ne démarre pas
  await page.reload();
  if (await page.isHidden('#accueil')) note(vp.name, 'écran d\'accueil absent au lancement');
  await page.click('#aNew');
  if (!(await page.isHidden('#modal'))) note(vp.name, 'les règles s\'ouvrent toutes seules à la visite suivante');
  await page.evaluate(() => { window.kenbuFast = true; });
  { // « Bataille rapide » en deux pages de papier (Hervé, 31/12/2026) : l'adversaire seul, puis les hommes
    const lire = () => page.evaluate(() => { const d = document.querySelector('#panel .dpage'); if (!d) return null; const q = d.getBoundingClientRect(), lv = [...d.querySelectorAll('[data-lvl]')], ad = [...d.querySelectorAll('[data-add]')];
      return { titre: d.querySelector('h2').textContent, dedans: q.top >= 0 && q.bottom <= innerHeight && q.right <= innerWidth, lv: lv.map(b => b.dataset.lvl).join() + '/' + lv.find(b => b.classList.contains('on'))?.dataset.lvl, ligne: new Set(lv.map(b => Math.round(b.getBoundingClientRect().top))).size, phrase: /équilibrée|voit mal les menaces|sans tricher/.test(d.textContent),
        clan: /Ton clan/.test(d.textContent) && !!d.querySelector('#randClan') && !!d.querySelector('#toPlace'), rangs: ad.map(b => b.querySelectorAll('svg.rank path').length).join(), couts: ad.map(b => b.getAttribute('aria-label').split(', ')[1]).join(), chiffres: ad.filter(b => /\d/.test(b.textContent)).length, coupe: [...d.querySelectorAll('button')].some(b => b.scrollWidth > b.clientWidth + 1) || ad.some(b => { const r = document.createRange(); r.selectNodeContents(b.querySelector('span')); const q = r.getBoundingClientRect(); return q.height > 30 || (k => k.left < q.right + 2 && k.right > q.left - 2 && k.top < q.bottom - 6 && k.bottom > q.top)(b.querySelector('svg.rank').getBoundingClientRect()); }), pts: d.querySelector('.dban')?.textContent.trim() }; });
    const r = await lire(); if (!r || r.titre !== 'Bataille rapide' || !r.dedans || r.ligne !== 1 || r.phrase || r.coupe || r.lv !== 'facile,normal,difficile/normal' || r.clan || r.rangs) note(vp.name, 'première page « Bataille rapide » mal construite : ' + JSON.stringify(r));
    const p = await (async () => { await page.click('#composer'); const x = await lire(); await page.click('#campBack'); return x; })();
    if (!p || p.titre !== 'Bataille rapide' || !p.dedans || !p.clan || p.coupe || p.lv !== '/undefined' || p.rangs !== '3,2,1,1,2' || p.couts !== '3 de levée,2 de levée,1 de levée,1 de levée,2 de levée' || p.chiffres !== 0 || !/^Levée : 0 sur 6/.test(p.pts)) note(vp.name, 'page des hommes « Bataille rapide » mal construite : ' + JSON.stringify(p));
    if (vp.v3d) { await ready3d(); if (await page.isVisible('#board')) note(vp.name, 'plan 2D encore visible en mode relief'); }
    // niveau de l'adversaire (Hervé 15/12/2026) : enregistré, sans phrase dessous (Hervé, 31/12/2026)
    if (vp.name === 'difficile') {
      await page.click('#panel [data-lvl="difficile"]');
      const kept = await page.evaluate(() => [JSON.parse(localStorage.getItem('kenbu.settings.v1') || '{}').aiLevel, document.querySelector('#panel [data-lvl].on')?.dataset.lvl]);
      if (kept.join() !== 'difficile,difficile') note(vp.name, 'niveau « Difficile » non enregistré ou pas affiché : ' + kept);
      if (/fin des combats/.test(await page.textContent('#panel .dpage'))) note(vp.name, 'phrase du niveau encore écrite sous « Difficile »');
    }
  }
  if (await page.$('#bsize') || await page.$('#kmode')) note(vp.name, 'réglages plateau 4 / kanabō A encore proposés');

  if (await page.isVisible('#legend')) note(vp.name, 'terrains affichés sans avoir été demandés');
  // PC : effets des terrains ouverts par la chip du bandeau, dès le placement (Hervé, 22/12/2026)
  const legende = async () => {
  // légende : toucher un terrain affiche ses effets, retoucher les masque
  await page.click('#legend button[data-terr="colline"]');
  const info = await page.textContent('#legend .tinfo');
  if (!/Colline/.test(info) || !/DÉF \+1/.test(info) || /undefined|NaN/.test(info)) note(vp.name, 'effets de la colline absents : ' + info);
  // légende : un picto par terrain (planche d'Hervé), dessiné dans la couleur du terrain
  const tp = await page.evaluate(() => [...document.querySelectorAll('#legend button[data-terr] .tpic svg')].map(e => getComputedStyle(e).color));
  if (tp.length !== 4 || new Set(tp).size !== 4) note(vp.name, 'légende : pictos de terrains absents ou de même couleur (' + tp.join(' / ') + ')');
  await page.click('#legend button[data-terr="colline"]');
  if (/Colline/.test(await page.textContent('#legend .tinfo'))) note(vp.name, 'effets de la colline toujours affichés après un 2e toucher');
  };
  // fonds peints et icône : laque sous l'écran, washi sur les cartes, fichiers bien servis
  const deco = await page.evaluate(async () => {
    const bg = getComputedStyle(document.body, '::before').backgroundImage, card = getComputedStyle(document.querySelector('.dpage, .card')).backgroundImage;
    const url = s => (s.match(/url\("?([^")]+)/) || [])[1];
    const ok = async u => !!u && (await fetch(u)).ok;
    return { laque: /fond-laque/.test(bg) && await ok(url(bg)), washi: /fond-washi|papier/.test(card) && await ok(url(card)), icone: await ok('icon-192.png') };
  });
  if (!deco.laque || !deco.washi || !deco.icone) note(vp.name, 'fonds peints ou icône absents : ' + JSON.stringify(deco));
  await page.screenshot({ path: `shots/${vp.name}-1-setup.png`, fullPage: true });
  const clipped = vp.v3d
    ? await page.evaluate(() => { const b = document.getElementById('board3d').getBoundingClientRect(), d = window.kenbuDebug; return d.S.CELLS.filter(c => { const p = window.kenbu3d.screenOf(c.q, c.r); return p.x < b.left + 20 || p.x > b.right - 20 || p.y < b.top + 20 || p.y > b.bottom - 20; }).length; })
    : await page.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); return [...document.querySelectorAll('polygon.hex')].filter(p => { const r = p.getBoundingClientRect(); return r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1; }).length; });
  if (clipped) note(vp.name, 'cases coupées hors du plateau : ' + clipped);

  // 2) clan : roi + cavalier + soldat
  if (await page.$('#shape') || await page.$('#renfort')) note(vp.name, 'réglages plateau / renforts encore proposés (règles tranchées)');
await page.click('#composer');
  await page.click('button[data-add="roi"]'); await page.click('button[data-add="cavalier"]'); await page.click('button[data-add="soldat"]');
  if (await page.isEnabled('button[data-add="soldat"]')) note(vp.name, 'le + reste actif à 6 points');
  if (await page.locator('[data-del]').count() !== 1 || !await page.$('button[data-del="2"]')) note(vp.name, 'la fiche de droite n\'est pas celle du dernier recruté');
  await page.click('button[data-del="2"]');
  if (await page.evaluate(() => document.querySelectorAll('.ho:not(.libre)').length) !== 2) note(vp.name, 'retrait de pion raté');
  await page.click('button[data-add="soldat"]');
  await page.click('[data-pion="0"]'); await page.click('button[data-wc="0:nodachi"]');
  if (!(await page.evaluate(() => document.querySelector('button[data-wc="0:nodachi"]').classList.contains('on')))) note(vp.name, 'choix d\'arme raté');
  // une seule fiche, cinq armes en pictos, le nom de l'arme choisie sur la fiche et sur la case, la corbeille ronde sans fond (Hervé, 15 et 31/12/2026)
  { const a = await page.evaluate(() => { const f = document.querySelector('.deux .ct'), d = f.querySelector('.cret'), q = getComputedStyle(d); return { pictos: f.querySelectorAll('[data-wc] svg').length, arme: /Nodachi/.test(f.textContent) && /Nodachi/.test(document.querySelector('[data-pion="0"]').textContent), large: Math.max(...[f, ...document.querySelectorAll('.ho')].map(r => r.scrollWidth - r.clientWidth)), nu: q.backgroundImage === 'none' && /rgba\(0, 0, 0, 0\)/.test(q.backgroundColor), trash: !!d.querySelector('svg.trash'), rk: document.querySelectorAll('.ho svg.rank').length, on: document.querySelectorAll('.ho.on').length }; });
    if (a.pictos !== 5 || !a.arme || a.large > 0 || !a.nu || !a.trash || a.rk !== 3 || a.on !== 1) note(vp.name, 'fiche de l\'homme mal construite : ' + JSON.stringify(a)); }
  // noms et portraits (demande d'Hervé) : un nom par pion, tous différents, renommable ; un cadre de portrait par pion
  const nm = { names: [], frames: await page.locator('.ho .portrait').count() }; for (const i of [2, 1, 0]) { await page.click(`[data-pion="${i}"]`); nm.names.unshift(await page.inputValue(`input[data-nm="${i}"]`)); }
  if (nm.names.length !== 3 || nm.names.some(n => !/^[A-Z][a-z]{2,5}$/.test(n)) || new Set(nm.names).size !== 3) note(vp.name, 'noms du clan absents ou en double : ' + JSON.stringify(nm.names));
  if (nm.frames !== 3) note(vp.name, 'cadres de portrait : ' + nm.frames + ' au lieu de 3');
  await page.fill('input[data-nm="0"]', 'Al'); await page.press('input[data-nm="0"]', 'Tab');
  if (!(await page.isVisible('p.warn, .manque')) || (await page.inputValue('input[data-nm="0"]')) !== nm.names[0]) note(vp.name, 'nom trop court accepté ou sans message');
  await page.fill('input[data-nm="0"]', 'hervé'); await page.press('input[data-nm="0"]', 'Tab');
  if ((await page.inputValue('input[data-nm="0"]')) !== 'Hervé' || await page.isVisible('p.warn, .manque')) note(vp.name, 'renommage « Hervé » raté');
  await page.screenshot({ path: `shots/${vp.name}-2-clan.png`, fullPage: true });
  if (/(Touche|Clique sur) un nom/.test(await page.textContent('#panel'))) note(vp.name, 'phrase « Touche un nom… » encore là (supprimée par Hervé le 15/12/2026)');
  await page.click('#toPlace');
  // plateau attendu : allongé de 44 cases par défaut (prototype), hexagone de 61 cases sur demande
  const nCells = await page.evaluate(() => window.kenbuDebug.S.CELLS.length);
  if (nCells !== (vp.hex ? 61 : 44)) note(vp.name, 'plateau de ' + nCells + ' cases');
  if (!vp.hex && vp.v3d) { // les deux armées face à face
    // PC (écran large) : armées face à face, rouge à gauche, bleu à droite 
    const z = await page.evaluate(() => { const S = window.kenbuDebug.S, b = window.kenbu3d, m = (p, k) => { const c = S.CELLS.filter(c => S.zoneOf(c.q, c.r) === p); return c.reduce((a, c) => a + b.screenOf(c.q, c.r)[k], 0) / c.length; };
      return { angle: b.viewAngle(), x: [m(0, 'x'), m(1, 'x')], y: [m(0, 'y'), m(1, 'y')] }; });
    if (z.angle !== 0 || !(z.x[1] > z.x[0] + 200)) note(vp.name, 'armées pas face à face gauche/droite : ' + JSON.stringify(z));
  }
  const rules = await page.evaluate(() => window.kenbuDebug.game.rules);
  if (!rules || !rules.renfort) note(vp.name, 'règle des renforts pas active par défaut : ' + JSON.stringify(rules));
  if (!(await page.$('#renfort'))) { /* réglage affiché sur l'écran du clan seulement */ }
  if (await page.$('#resetPlace')) note(vp.name, '« Retirer mes pions » affiché alors qu\'aucun pion n\'est posé'); // un bouton qui ne sert à rien n'est pas affiché (Hervé, 22/12/2026)
  const first = await page.evaluate(() => { const S = window.kenbuDebug.S; return S.CELLS.find(c => S.zoneOf(c.q, c.r) === 0); });
  await clickCell(first.q, first.r);
  if (!(await page.$('#resetPlace')) || await page.isDisabled('#resetPlace')) note(vp.name, '« Retirer mes pions » inactif après un pion posé');
  if (await page.evaluate(() => window.kenbuDebug.game.units.length) !== 1) note(vp.name, 'placement manuel raté');
  // placement (maquette B, Hervé 15/12/2026) : file du clan (1 placé, le prochain encadré), type avec chevrons, consigne courte ;
  // sur PC dans le bandeau du bas, plus de panneau, rien ne chevauche (terrains, bandeau, plateau)
  const pl = await page.evaluate(() => { const box = document.querySelector('#actionbar.place') || document.querySelector('#panel .card.place'); if (!box) return null;
    const r = e => e && e.getBoundingClientRect(), bar = r(document.getElementById('actionbar')), lg = r(document.querySelector('.legend'));
    return { inBar: box.id === 'actionbar', panel: document.getElementById('panel').textContent.trim().length, q: box.querySelectorAll('.pq').length, done: box.querySelectorAll('.pq.done').length, next: box.querySelectorAll('.pq.next').length,
      rk: !!box.querySelector('.pnext .utype .rk svg.rank'), hint: /case dorée/.test(box.textContent) && /DÉF \+1/.test(box.textContent), btns: !!box.querySelector('#autoPlace') && !!box.querySelector('#start') === (box.id !== 'actionbar'), // PC : le sceau « Commencer » n'apparaît que quand tous les pions sont placés
      over: box.scrollWidth - box.clientWidth, legendHit: !!lg && lg.width > 0 && bar.width > 0 && box.id === 'actionbar' && lg.bottom > bar.top && lg.top < bar.bottom && lg.right > bar.left && lg.left < bar.right }; });
  if (!pl || pl.q !== 3 || pl.done !== 1 || pl.next !== 1 || !pl.rk || !pl.hint || !pl.btns || pl.over > 1) note(vp.name, 'fenêtre de placement incomplète : ' + JSON.stringify(pl));
  else if ((!pl.inBar || pl.panel || pl.legendHit)) note(vp.name, 'PC : placement pas dans le bandeau du bas, panneau encore là, ou terrains qui chevauchent : ' + JSON.stringify(pl));
  await page.screenshot({ path: `shots/${vp.name}-2p-placement.png` });
  { await page.click('#terrChip'); await page.click('#legend button[data-terr="plaine"]'); await legende(); await page.click('#terrChip'); }
  await page.click('#autoPlace'); await page.click('#start');
  await page.waitForTimeout(200);
  const ids = await page.evaluate(() => window.kenbuDebug.game.units.map(u => ({ o: u.owner, t: u.type, n: u.name, p: u.portrait })));
  if (!ids.some(u => u.o === 0 && u.t === 'roi' && u.n === 'Hervé')) note(vp.name, 'le nom choisi n\'a pas suivi le pion sur le plateau : ' + JSON.stringify(ids));
  if (new Set(ids.map(u => u.n)).size !== ids.length || ids.some(u => !u.n || u.p === undefined)) note(vp.name, 'noms en double ou manquants entre les deux clans : ' + JSON.stringify(ids));
  // plan simple : le bandeau du bas cachait la dernière rangée de cases, sur le plateau et dans l'arène (22/12/2026)
  const sousBandeau = cases => page.evaluate(c => { const y = document.getElementById('actionbar').getBoundingClientRect().top; return [...document.querySelectorAll(c)].filter(e => { const b = e.getBoundingClientRect(); return b.bottom > y + 1 || b.top < 0; }).length; }, cases);
  if (!vp.v3d) { const n = await sousBandeau('#board polygon.hex'); if (n) note(vp.name, n + ' case(s) du plan sous le bandeau du bas'); }
  const perf = await check3d('début de partie');
  if (perf) console.log(vp.name, 'relief 3D :', perf.calls, 'appels de dessin,', perf.triangles, 'triangles,', perf.colors, 'couleurs');
  if (vp.v3d) { // PC : paysage naturel en plein écran, bandeau du bas sur une ligne, zoom et vue d'ensemble (demande d'Hervé)
    const pc = await page.evaluate(() => { const b = window.kenbu3d, bar = document.getElementById('actionbar').getBoundingClientRect(), leg = document.getElementById('terrChip').getBoundingClientRect(), cv = document.getElementById('board3d').getBoundingClientRect();
      return { big: b.bigView(), bar: { top: bar.top, bottom: bar.bottom, h: bar.height }, leg: { top: leg.top, bottom: leg.bottom, left: leg.left }, barRight: bar.right, cv: { w: cv.width, h: cv.height }, win: { w: innerWidth, h: innerHeight },
        chip: !!document.querySelector('#actionbar .selchip') && getComputedStyle(document.querySelector('#actionbar .selchip')).display !== 'none', ov: document.getElementById('overview').hidden }; });
    if (!pc.big) note(vp.name, 'PC : paysage naturel pas affiché');
    const jr = await page.evaluate(() => ({ sx: window.kenbu3d.stretch(), box: !!document.getElementById('logBox'), open: document.getElementById('logBox')?.open, end: document.querySelector('#actionbar .bact').getBoundingClientRect().width, sceau: !!document.querySelector('#actionbar .bsc'), chip: document.querySelector('#actionbar .selchip').getBoundingClientRect().width }));
    if (!(jr.sx > 1)) note(vp.name, 'PC : cases pas étirées en largeur');
    if (!jr.box || jr.open) note(vp.name, 'PC : journal pas replié par défaut');
    const hd = await page.evaluate(() => { const r = e => document.getElementById(e).getBoundingClientRect(), d = document.querySelector('#actionbar .dots').getBoundingClientRect(), h1 = document.querySelector('header h1').getBoundingClientRect();
      const lt = document.querySelector('#logTop summary')?.getBoundingClientRect(), hb = document.getElementById('help').getBoundingClientRect(), ov = document.getElementById('overview'), wasHidden = ov.hidden; ov.hidden = false; const ovr = ov.getBoundingClientRect(); ov.hidden = wasHidden;
      return { logo: (() => { const m = document.getElementById('menu').getBoundingClientRect(), im = document.querySelector('#menu .mlogo').getBoundingClientRect(); return h1.width === 0 && im.width > 28 && Math.abs(m.width - hb.width) <= 1 && Math.abs(m.height - hb.height) <= 1 && Math.abs(m.top - hb.top) <= 1 && m.right <= hb.left && hb.right < innerWidth / 4; })(), menuL: document.getElementById('menu').getBoundingClientRect().left,
        logTop: !!lt && lt.left >= ovr.right && lt.right >= innerWidth - 40 && lt.right <= innerWidth && lt.top < 70, last: document.querySelector('#logTop .last')?.textContent === window.kenbuDebug.game && true, lastTxt: document.querySelector('#logTop .last')?.textContent || '', ov: { l: ovr.left, r: ovr.right }, lt: lt && { l: lt.left, r: lt.right, t: lt.top }, aligned: !!lt && Math.abs(lt.top - hb.top) <= 1 && Math.abs(lt.bottom - hb.bottom) <= 1, hb: { t: hb.top, b: hb.bottom },
        steps: document.querySelectorAll('#actionbar .dots i.step svg path').length, stepsOn: document.querySelectorAll('#actionbar .dots i.step.on').length, left: window.kenbuDebug.game.movesLeft, dotsH: d.width > d.height, h1w: h1.width, encre: /radial-gradient/.test(getComputedStyle(document.getElementById('boardwrap'), '::after').backgroundImage) }; });
    if (hd.steps !== 3 || hd.stepsOn !== hd.left) note(vp.name, 'PC : points de déplacement pas en sandales ' + JSON.stringify(hd));
    if (!hd.dotsH || jr.sceau) note(vp.name, 'PC : sandales pas en ligne, ou sceau « Finir le tour » montré alors qu\'il reste des points ' + JSON.stringify(hd));
    if (!hd.logo) note(vp.name, 'PC : en haut à gauche, il faut le kabuto (bouton menu) et « ? » côte à côte, même taille ' + JSON.stringify(hd));
    { const hv = async id => { const b = await page.evaluate(i => getComputedStyle(document.getElementById(i)).boxShadow, id); await page.hover('#' + id); await page.waitForTimeout(250); const a = await page.evaluate(i => getComputedStyle(document.getElementById(i)).boxShadow, id); await page.mouse.move(640, 400); return a !== b; };
      if (!(await hv('menu')) || !(await hv('help'))) note(vp.name, 'PC : boutons kabuto/aide sans effet au survol'); }
    if (/Journal/.test(await page.evaluate(() => document.querySelector('#logTop summary')?.textContent || ''))) note(vp.name, 'PC : le mot « Journal » est encore écrit devant la dernière action');
    if (!hd.aligned) note(vp.name, 'PC : dernière action du journal pas alignée sur les boutons aide/menu ' + JSON.stringify({ lt: hd.lt, hb: hd.hb }));
    if (!hd.logTop || !hd.lastTxt) note(vp.name, 'PC : dernière action du journal pas à droite, après « Vue d\'ensemble » ' + JSON.stringify(hd));
    if (!hd.encre) note(vp.name, 'PC : boutons menu/aide sans encre derrière eux ' + JSON.stringify(hd));
    if (jr.end > 520) note(vp.name, 'PC : zone des actions trop large ' + JSON.stringify(jr));
    if (pc.cv.w < pc.win.w - 2 || pc.cv.h < pc.win.h - 2) note(vp.name, 'PC : le paysage ne remplit pas la fenêtre ' + JSON.stringify(pc.cv));
    if (pc.bar.h > 126 || pc.leg.top < pc.bar.top - 1 || pc.leg.bottom > pc.bar.bottom + 1 || pc.leg.left > pc.barRight) note(vp.name, 'PC : bandeau du bas pas sur une seule ligne ' + JSON.stringify(pc));
    if (!pc.chip) note(vp.name, 'PC : pion sélectionné absent du bandeau');
    if (!pc.ov) note(vp.name, 'PC : bouton « Vue d\'ensemble » visible sans zoom');
    { // objets modélisés (Meshy, 18/12/2026) : chargés et posés sur le paysage PC
      const ob = await page.waitForFunction(() => !['charge'].includes(window.kenbu3d.objets) && window.kenbu3d.objets, null, { timeout: 30000 }).then(h => h.jsonValue()).catch(() => 'charge');
      if (ob !== 'ok') note(vp.name, 'PC : objets 3D du plateau non posés (' + ob + ')'); }
    { // figurines Meshy (18/12/2026) : chaque ashigaru est une figurine ; elle tient son arme, sauf l'ennemi jamais combattu (arme cachée)
      const fg = await page.waitForFunction(() => window.kenbu3d.figurines !== 'charge' && window.kenbu3d.figurines, null, { timeout: 30000 }).then(h => h.jsonValue()).catch(() => 'charge');
      if (fg !== 'ok') note(vp.name, 'PC : figurines 3D du plateau non chargées (' + fg + ')');
      else { const fb = await page.evaluate(() => { const F = window.kenbu3d.figures3d(); return window.kenbuDebug.game.units.filter(u => u.type === 'soldat').filter(u => { const m = F.find(x => x.id === u.id), want = u.owner === 0 || u.revealed ? u.weapon : null; return !m || m.weapon !== want; }).map(u => ({ id: u.id, owner: u.owner, w: u.weapon, got: F.find(x => x.id === u.id) || null })); });
        if (fb.length) note(vp.name, 'PC : ashigaru du plateau sans figurine, ou arme montrée à tort ' + JSON.stringify(fb));
        // sans socle (choix d'Hervé le 18/12/2026) : chaque figurine sur l'anneau de son clan, plus de socle
        const sc = await page.evaluate(() => window.kenbu3d.figures3d().filter(f => f.socle || !f.anneau));
        if (sc.length) note(vp.name, 'PC : figurine encore sur un socle, ou sans anneau au sol ' + JSON.stringify(sc));
        // respiration au repos : le plateau se redessine tout seul (au moins 2 images sans rien toucher), sans dépasser ~30 images par seconde
        // (le rendu logiciel des machines de test en ligne peut mettre plus d'une seconde par image : on attend jusqu'à 15 s)
        await page.evaluate(() => { window.kenbuFast = false; window.kenbu3d.poke(); }); await page.waitForTimeout(200);
        // le chronomètre tourne dans la page : vu d'ici, la réponse d'un navigateur occupé à dessiner arrive plusieurs images en retard
        // (23/12/2026 : 14,9 s pour deux images dessinées en 5,6 s ; l'essai échouait sur GitHub alors que le plateau respirait)
        // délai : 15 s, ou cinq fois le temps que cette machine met à dessiner une image (60 s au plus). Le même plateau prend 4 s ou plus de 15 s
        // selon la machine que prête GitHub (23/12/2026) ; un plateau figé, lui, ne dessine jamais la 2e image et échoue toujours
        const vie = await page.evaluate(() => new Promise(fin => { const k = window.kenbu3d, d0 = performance.now(); k.sample(); // sample dessine une image et la relit : elle est vraiment finie
          const image = Math.round(performance.now() - d0), max = Math.min(60000, Math.max(15000, 5 * image)), f0 = k.frames, t0 = performance.now();
          const t = setInterval(() => { const n = k.frames - f0, ms = Math.round(performance.now() - t0); if (n >= 2 || ms > max) { clearInterval(t); fin({ n, ms, image, max }); } }, 50); })), alive = vie.n >= 2;
        console.log(vp.name, 'respiration au repos :', vie.n, 'images en', vie.ms, 'ms (une image :', vie.image, 'ms, délai :', vie.max, 'ms)');
        const g0 = await page.evaluate(() => window.kenbu3d.frames); await page.waitForTimeout(1000);
        const df = await page.evaluate(() => window.kenbu3d.frames) - g0; await page.evaluate(() => { window.kenbuFast = true; });
        if (!alive) note(vp.name, 'PC : respiration des figurines au repos : le plateau ne se redessine pas tout seul (' + vie.n + ' image(s) en ' + Math.round(vie.ms / 1000) + ' s, au moins 2 attendues)');
        if (df > 30) note(vp.name, 'PC : respiration des figurines au repos : ' + df + ' images en 1 s (plus de 30)');
        // taishō et ashigaru animés (Meshy ; ashigaru du 18/12/2026, nouveaux taishō du 19/12/2026) : chacun est une figurine animée, à l'attente
        const an = await page.evaluate(() => { const F = window.kenbu3d.figures3d(); return window.kenbuDebug.game.units.filter(u => u.type === 'roi' || u.type === 'soldat').map(u => u.type + ':' + (F.find(x => x.id === u.id)?.anim || null)); });
        if (!an.some(a => a.startsWith('roi')) || !an.some(a => a.startsWith('soldat')) || an.some(a => !a.endsWith(':idle'))) note(vp.name, 'PC : taishō ou ashigaru pas animés (attente attendue) ' + JSON.stringify(an));
        // cavalier Hishi monté (Hervé, 21/12/2026) : cavalier et cheval animés ensemble ; celui de Mitsuboshi garde sa figurine fixe en attendant ses fichiers
        const cav = await page.evaluate(() => { const F = window.kenbu3d.figures3d(); return window.kenbuDebug.game.units.filter(u => u.type === 'cavalier' && u.owner === 0).map(u => F.find(x => x.id === u.id)?.anim || null); });
        if (cav.length && cav.some(a => a !== 'idle')) note(vp.name, 'PC : cavalier Hishi pas animé ' + JSON.stringify(cav)); } }
    const mid = await page.evaluate(() => { const r = document.getElementById('board3d').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.45 }; });
    await page.mouse.move(mid.x, mid.y); for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120); await page.waitForTimeout(200);
    if (!(await page.evaluate(() => window.kenbu3d.zoomed() && !document.getElementById('overview').hidden))) note(vp.name, 'PC : le zoom à la molette ne marche pas');
    await page.screenshot({ path: `shots/${vp.name}-3z-zoom.png` });
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('Space'); await page.waitForTimeout(100);
    if (await page.evaluate(() => window.kenbu3d.zoomed() || !document.getElementById('overview').hidden)) note(vp.name, 'PC : Espace ne remet pas la vue d\'ensemble');
    // roseaux devant un pion : écartés (transparents) seulement dans les cases occupées
    const fr = await page.evaluate(() => { const d = window.kenbuDebug, b = window.kenbu3d, f = b.fronts3d(), occ = new Set(d.game.units.map(u => u.q + ',' + u.r));
      return { bad: f.all.filter(k => occ.has(k) !== f.faded.includes(k)), n: f.all.length, marais: Object.values(d.game.terrain).filter(t => t === 'riziere').length }; });
    // un pays de forêt peut n'avoir aucun marais (« Un pays partout », 23/12/2026) : roseaux s'il y a un marais, aucun sinon ; la partie « desktop » en a toujours un
    if (!fr.n !== !fr.marais || (vp.name === 'desktop' && !fr.marais) || fr.bad.length) note(vp.name, 'PC : roseaux du marais devant les pions pas écartés comme il faut ' + JSON.stringify(fr));
    // herbes hautes au vent sur les plaines (Hervé, 20/12/2026 ; fond peint mis de côté) : le vent avance tout seul, sans action du joueur
    const w0 = await page.evaluate(() => { window.kenbuFast = false; window.kenbu3d.poke(); return { ...window.kenbu3d.wind3d(), fond: window.kenbu3d.fond3d() }; });
    // on attend l'image suivante, chronométrée dans la page, et non 0,7 s : une machine de GitHub peut mettre 54 s à dessiner une image
    // (24/12/2026, échec alors que le vent soufflait) ; un vent arrêté n'avance jamais et échoue toujours
    const w1 = await page.evaluate(t => new Promise(fin => { const d0 = performance.now(), i = setInterval(() => { const w = window.kenbu3d.wind3d(); if (w.t > t || performance.now() - d0 > 60000) { clearInterval(i); fin(w); } }, 50); }), w0.t);
    await page.evaluate(() => { window.kenbuFast = true; });
    if (w0.tufts < 3000) note(vp.name, 'PC : herbes hautes absentes ou trop rares (' + w0.tufts + ' touffes)');
    if (!(w1.t > w0.t)) note(vp.name, 'PC : les herbes hautes ne bougent pas avec le vent');
    if (w0.fond) note(vp.name, 'PC : fond peint du plateau affiché alors qu\'Hervé l\'a mis de côté');
    // version allégée (?leger, tests en local) : sans ombres ni contours d'objets ; la version complète (jeu publié, GitHub) les garde
    const lg = await page.evaluate(() => { const b = window.kenbu3d; let ink = 0; b.scene.traverse(o => { if (o.name === 'ink' && o.isInstancedMesh) ink++; }); return { ombres: b.renderer.shadowMap.enabled, ink }; });
    if (lg.ombres === LEGER || (lg.ink > 0) === LEGER) note(vp.name, (LEGER ? 'version allégée : ombres ou contours encore dessinés ' : 'version complète : ombres ou contours des objets absents ') + JSON.stringify(lg));
  }
  // plus de carte « À toi de jouer » (choix d'Hervé) : le n° du tour est dans le coin du plateau
  const tag = await page.evaluate(() => ({ txt: document.getElementById('turntag').textContent, vis: !document.getElementById('turntag').hidden, card: /À toi de jouer|L'IA réfléchit/.test(document.getElementById('panel').textContent) }));
  if (!tag.vis || !/^Tour \d+$/.test(tag.txt)) note(vp.name, 'coin du plateau : n° du tour absent ou faux (' + tag.txt + ')');
  if (tag.card) note(vp.name, 'la carte « À toi de jouer » est encore affichée');
  await page.screenshot({ path: `shots/${vp.name}-3-start.png`, fullPage: true });
  if (vp.v3d) { // expérience : on donne des XP à trois pions (niveaux 2, 3, 4), les losanges doivent apparaître, puis on remet à zéro
    await page.evaluate(() => { const d = window.kenbuDebug; d.game.units.slice(0, 3).forEach((u, i) => { u.xp = [4, 10, 20][i]; }); d.render(); });
    await page.waitForTimeout(150);
    const st = await check3d('pions avec expérience');
    if (st && st.xpUnits !== 3) note(vp.name, 'test des losanges d\'expérience : ' + st.xpUnits + ' pions au lieu de 3');
    await page.screenshot({ path: `shots/${vp.name}-3b-xp.png` });
    await page.evaluate(() => { const d = window.kenbuDebug; d.game.units.forEach(u => { u.xp = 0; }); d.render(); });
  }

  // 3) partie complète : les coups du joueur sont choisis par l'IA mais joués par de vrais clics
  let guard = 0, modals = 0, arenas = 0, moves = 0, attacks = 0, gardes = 0, ordres = 0, replis = 0, savedChecked = false, uiChecked = false, keyChecked = false, pauseChecked = false, allege = LEGER;
  let figes = 0, arSig = '';
  const shot = {};
  const journalText = () => page.textContent('#log'); // journal complet : dans le bandeau du haut, replié mais présent
  const once = async (k, path, full = true) => { if (!shot[k]) { shot[k] = 1; await page.screenshot({ path, fullPage: full }); } };
  while (guard++ < 3000) {
    const st = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, ar = d.arena; return { w: g.winner, t: g.turn, modal: !document.getElementById('modal').hidden,
      arena: !!ar, done: ar && ar.done, mine: ar && !ar.done && !ar.A.winner && d.Arena.fighter(ar.A, ar.A.active).owner === 0 && !!document.getElementById('aPass') && !document.getElementById('aPass').disabled, turnCount: g.turnCount, endable: !!document.getElementById('endTurn') && !document.getElementById('endTurn').disabled }; });
    if (st.arena) {
      if (!shot.pics) { shot.pics = true; // tous les portraits de l'arène affichés, ceux de l'adversaire compris, sans avoir à cliquer (attente longue : sur GitHub, une seule image du jeu complet peut prendre 45 s, et les portraits du clan rival arrivent au début de la bataille)
        const pics = await page.waitForFunction(() => { const im = [...document.querySelectorAll('#fstrip .portrait img, #afrise .portrait img')]; return im.length > 0 && im.every(i => i.complete && i.naturalWidth > 0) && window.kenbuDebug.portraitsLoaded?.() === window.kenbuDebug.portraitCount?.(); }, null, { timeout: 180000, polling: 250 }).then(() => true).catch(() => false);
        // un portrait dont le premier envoi échoue, sans que rien ne redessine l'écran (fiche d'un pion adverse touché sur le plateau) : il doit finir par s'afficher
        const retried = await page.evaluate(async () => { const src = document.querySelector('.portrait img[data-planche]').style.backgroundImage.slice(5, -2) + '?essai=1', s = document.createElement('span'); s.className = 'portrait'; s.innerHTML = `<img src="${src}" alt="">`; document.body.appendChild(s);
          const img = s.firstChild; for (let i = 0; i < 40 && !(img.complete && img.naturalWidth > 0); i++) await new Promise(r => setTimeout(r, 100)); const ok = img.complete && img.naturalWidth > 0; s.remove(); return ok; });
        if (!retried) note(vp.name, 'portrait resté vide après un chargement raté (rien ne le redemande)');
        if (!pics) note(vp.name, 'arène : portrait(s) vide(s) dans la frise ' + JSON.stringify(await page.evaluate(() => ({ broken: [...document.querySelectorAll('.portrait img')].filter(i => !(i.complete && i.naturalWidth > 0)).length, loaded: window.kenbuDebug.portraitsLoaded?.(), of: window.kenbuDebug.portraitCount?.() })))); }
      await once('arena', `shots/${vp.name}-7-arena.png`);
      if (await page.evaluate(() => !document.getElementById('turntag').hidden)) note(vp.name, 'coin « Tour N » encore visible dans l\'arène');
      if (!st.done) { // panneau à hauteur fixe : frise de portraits = chaque combattant une fois, dans l'ordre où il jouera ; une fiche, celle du pion qui joue
        // lu d'un bloc, et seulement pendant le tour d'un pion (l'IA joue en parallèle : le combat peut finir entre deux lectures)
        const ui = await page.evaluate(() => { const ar = window.kenbuDebug.arena; if (!ar || ar.done || ar.A.winner || ar.A.active === null) return null; const A = ar.A, o = window.kenbuDebug.Arena.turnOrder(A), pc = !!document.getElementById('afrise'); // PC : le pion qui joue est le grand portrait à gauche, la file montre les suivants
          const seen = new Set(o.now), want = o.now.concat(o.next.filter(id => !seen.has(id)), A.fighters.filter(f => f.replie && f.id !== A.active).map(f => f.id), A.fighters.filter(f => f.hp <= 0).map(f => f.id));
          const tiles = [...document.querySelectorAll('#fstrip .ftile')], sh = document.getElementById('asheet'), hint = document.getElementById('ahint');
          return { active: A.active, n: A.fighters.length, order: (pc ? [A.active] : []).concat(tiles.map(e => +e.dataset.fig)).join(), want: want.join(), now: pc ? A.active : document.querySelector('.ftile.now') && +document.querySelector('.ftile.now').dataset.fig, pc,
            sheet: sh && +sh.dataset.fig, focus: window.kenbuDebug.arenaFocus, h: document.getElementById('aturn').offsetHeight, hintOver: !!hint && hint.scrollHeight > hint.clientHeight + 1, hintTxt: hint?.textContent,
            named: A.fighters.every(f => (pc && f.id === A.active) || tiles.some(t => t.getAttribute('aria-label').startsWith(f.name))) && document.querySelectorAll('#fstrip .portrait').length === A.fighters.length - (pc ? 1 : 0),
            pics: pc ? 5 : document.querySelectorAll('#asheet .schips svg.sico').length, nus: !pc || (document.querySelectorAll('#asheet .sst').length === 5 && [...document.querySelectorAll('#asheet .sst')].every(e => +e.querySelector('b').textContent.replace(/\D/g, '') >= 0 && e.querySelector('small').textContent)),
            wpn: (window.kenbuArena3d && document.getElementById('boardwrap').classList.contains('a3d') ? true : [...document.querySelectorAll('.afig')].length > 0 && [...document.querySelectorAll('.afig')].every(g => g.querySelector('.awpn svg path'))) && !/[短刀太棒弓]/.test(document.getElementById('board').textContent + document.getElementById('asheet').textContent),
            joue: (() => { const j = document.querySelector('#asheet .joue'); if (!j) return null; const r = j.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(j); const q = t.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - (q.top + q.bottom) / 2) <= 1.5 && Math.abs((r.left + r.right) / 2 - (q.left + q.right) / 2) <= 1.5; })(),
            redAtk: [...document.querySelectorAll('#aturn .steps :is(.step, .sg).on')].some(e => /Attaque/.test(e.textContent)), canAtk: window.kenbuDebug.Arena.assauts(A, window.kenbuDebug.Arena.fighter(A, A.active)).size > 0, terr: !!document.getElementById('aTerr'), terrInPanel: /contre \d|portée \d|terrain dégagé/.test(document.getElementById('aturn').textContent) }; });
        if (ui) {
          if (!ui.wpn) note(vp.name, 'arène : arme d\'un pion sans picto, ou kanji d\'arme encore affiché');
          if (ui.joue === false) note(vp.name, 'étiquette « Joue » : texte pas centré');
          if (!ui.nus) note(vp.name, 'PC : fiche d\'arène, il faut quatre chiffres avec leur mot');
          if (ui.pics !== 5) note(vp.name, 'fiche d\'arène : ' + ui.pics + ' pictos de caractéristiques au lieu de 5');
          if (ui.order !== ui.want) note(vp.name, 'frise de portraits pas dans l\'ordre de jeu : ' + ui.order + ' au lieu de ' + ui.want);
          if (ui.now !== ui.active || +ui.order.split(',')[0] !== ui.active) note(vp.name, 'frise : le pion qui joue n\'est pas en tête : ' + JSON.stringify(ui));
          if (ui.focus == null && ui.sheet !== ui.active) note(vp.name, 'la fiche ne montre pas le pion qui joue : ' + JSON.stringify(ui));
          if (!ui.named) note(vp.name, 'frise de l\'arène sans nom ou sans portrait');
          if (ui.redAtk && !ui.canAtk) note(vp.name, 'étape « Attaque » en rouge alors qu\'aucune attaque n\'est possible');
          if (ui.hintOver) note(vp.name, 'aide de l\'arène coupée (plus de 2 lignes) : ' + ui.hintTxt);
          if (!ui.terr || ui.terrInPanel) note(vp.name, 'terrain encore dans le panneau, ou étiquette absente de l\'arène');
          (panelH[vp.name] ||= new Set()).add(ui.h);
        }
        if (!shot.terr) { // l'étiquette du terrain s'ouvre et se referme
          await page.click('#aTerr'); const tip = await page.textContent('.atip').catch(() => '');
          if (!tip || !tip.includes(':')) note(vp.name, 'effets du terrain absents en touchant l\'étiquette');
          await once('terr', `shots/${vp.name}-7t-terrain.png`, false); await page.click('#aTerr');
          if (await page.$('.atip')) note(vp.name, 'effets du terrain : ne se referment pas');
          // flèche de bonus sur la fiche (bonus prêté le temps d'une capture, puis rendu)
          const arrow = await page.evaluate(() => { const d = window.kenbuDebug, A = d.arena.A, f = d.Arena.fighter(A, A.active), old = f.mods;
            f.mods = { dmg: { v: 1, why: 'Forêt' }, def: { v: -1, why: 'essai' } }; d.render(); const em = [...document.querySelectorAll('#asheet :is(.schips, .sst) em')].map(e => e.className + ':' + e.title);
            const h = document.getElementById('aturn').offsetHeight; f.mods = old; d.render(); return { em, h }; });
          if (arrow.em.length !== 2 || !arrow.em[0].startsWith('dn') || !arrow.em[1].includes('Forêt')) note(vp.name, 'flèches de bonus/malus absentes de la fiche : ' + JSON.stringify(arrow));
          (panelH[vp.name] ||= new Set()).add(arrow.h);
        }
      }
      if (await page.evaluate(() => window.kenbuDebug.arena.A.fighters.length >= 3)) await once('melee', `shots/${vp.name}-7m-melee.png`);
      if (vp.v3d && await page.isVisible('#board3d')) note(vp.name, 'relief 3D visible pendant l\'arène');
      if (!vp.v3d && await page.isVisible('#arena3d')) note(vp.name, 'arène en relief visible en mode plan 2D');
      if (vp.v3d && !st.done && (arena3dChecks[vp.name] || 0) < 6) { arena3dChecks[vp.name] = (arena3dChecks[vp.name] || 0) + 1; await checkArena3d('arène'); }
      if (vp.v3d && st.mine && !shot.azoom) { shot.azoom = 1; // zoom dans l'arène sur PC, comme sur le plateau (demande d'Hervé le 18/12/2026)
        await page.evaluate(() => document.activeElement && document.activeElement.blur());
        if (await page.evaluate(() => !document.getElementById('overview').hidden)) note(vp.name, 'arène : bouton « Vue d\'ensemble » visible sans zoom');
        const mid = await page.evaluate(() => { const r = document.getElementById('arena3d').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 }; });
        await page.keyboard.press('Space'); await page.waitForTimeout(150); // la caméra accompagne le pion qui joue : on part de toute l'arène
        if (!(await page.evaluate(() => window.kenbuArena3d.shown().inside))) note(vp.name, 'arène : vue d\'ensemble, coins hors de l\'écran');
        const c0 = await page.evaluate(() => window.kenbuArena3d.cellScreen(0, 0));
        await page.mouse.move(mid.x, mid.y); for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120); await page.waitForTimeout(250);
        const z = await page.evaluate(() => { const ov = document.getElementById('overview'), r = ov.getBoundingClientRect(), af = document.getElementById('afrise').getBoundingClientRect();
          return { z: window.kenbuArena3d.zoomed(), ov: !ov.hidden, overFrise: !ov.hidden && r.top < af.bottom && r.bottom > af.top && r.left < af.right && r.right > af.left, c1: window.kenbuArena3d.cellScreen(0, 0) }; });
        if (!z.z || !z.ov) note(vp.name, 'arène : le zoom à la molette ne marche pas, ou pas de bouton « Vue d\'ensemble » ' + JSON.stringify(z));
        if (z.overFrise) note(vp.name, 'arène : bouton « Vue d\'ensemble » posé sur la frise');
        if (Math.hypot(z.c1.x - c0.x, z.c1.y - c0.y) < 20) note(vp.name, 'arène : le zoom ne rapproche pas la vue');
        await page.screenshot({ path: `shots/${vp.name}-7z-arena-zoom.png` });
        // glisser déplace la vue sans jouer de coup
        const before = await page.evaluate(() => JSON.stringify(window.kenbuDebug.arena.A.fighters.map(o => [o.x, o.y, o.hp])) + window.kenbuDebug.arena.A.active);
        const c2 = await page.evaluate(() => window.kenbuArena3d.cellScreen(0, 0));
        await page.mouse.move(mid.x, mid.y); await page.mouse.down(); await page.mouse.move(mid.x + 60, mid.y + 10, { steps: 6 }); await page.mouse.move(mid.x + 120, mid.y + 20, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(200);
        const after = await page.evaluate(() => JSON.stringify(window.kenbuDebug.arena.A.fighters.map(o => [o.x, o.y, o.hp])) + window.kenbuDebug.arena.A.active), c3 = await page.evaluate(() => window.kenbuArena3d.cellScreen(0, 0));
        if (after !== before) note(vp.name, 'arène : glisser pour déplacer la vue a joué un coup');
        if (Math.hypot(c3.x - c2.x, c3.y - c2.y) < 30) note(vp.name, 'arène : glisser ne déplace pas la vue zoomée');
        await page.keyboard.press('Space'); await page.waitForTimeout(150);
        if (await page.evaluate(() => window.kenbuArena3d.zoomed() || !document.getElementById('overview').hidden)) note(vp.name, 'arène : Espace ne remet pas la vue d\'ensemble');
        for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -120); await page.waitForTimeout(150);
        await page.click('#overview'); await page.waitForTimeout(150);
        if (await page.evaluate(() => window.kenbuArena3d.zoomed() || !document.getElementById('overview').hidden)) note(vp.name, 'arène : le bouton « Vue d\'ensemble » ne remet pas la vue');
        const c4 = await page.evaluate(() => window.kenbuArena3d.cellScreen(0, 0));
        if (Math.hypot(c4.x - c0.x, c4.y - c0.y) > 2) note(vp.name, 'arène : la vue d\'ensemble ne revient pas au cadrage de départ ' + JSON.stringify({ c0, c4 }));
      }
      if (!vp.v3d && !shot.sousBandeau) { shot.sousBandeau = 1; const n = await sousBandeau('#board .acell'); if (n) note(vp.name, n + ' case(s) de l\'arène sous le bandeau du bas'); }
      if (st.done) { // journal commun (Hervé, 15/12/2026) : plus de carte « Déroulé » ; la dernière action du combat dans le bandeau, le combat regroupé dans le journal
        const lg = await page.evaluate(() => { const A = window.kenbuDebug.arena.A, el = document.querySelector('#logTop .last');
          return { shown: el && el.textContent, last: A.log[A.log.length - 1] || 'Le combat commence.', n: A.log.length, deroule: /Déroulé/.test(document.getElementById('panel').textContent) }; });
        if (lg.shown !== lg.last) note(vp.name, 'dernière action du combat absente du bandeau du journal : ' + JSON.stringify(lg));
        if (lg.deroule) note(vp.name, 'carte « Déroulé » encore affichée');
        if (!shot.journal) { shot.journal = 1; // ouvrir le journal, y trouver le combat en cours avec toutes ses actions, puis le refermer
          await page.click('#logTop summary'); await page.waitForTimeout(60); // l'événement « toggle » du journal PC arrive juste après le clic
          const jr = await page.evaluate(() => { const A = window.kenbuDebug.arena.A, g = [...document.querySelectorAll('#log .jgrp')].pop(), ol = document.getElementById('log'), r = ol && ol.getBoundingClientRect(), last = ol && ol.querySelector('li.last');
            return { grp: !!g && /Combat en cours/.test(g.querySelector('b').textContent), lines: g ? g.querySelectorAll('ol>li').length : 0, n: Math.max(1, A.log.length), last: last && last.textContent, real: A.log[A.log.length - 1] || 'Le combat commence.',
              vis: !!r && r.height > 40 && r.top >= 0 && r.bottom <= innerHeight + 1, atEnd: !!ol && ol.scrollTop + ol.clientHeight >= ol.scrollHeight - 2 }; });
          await once('jshot', `shots/${vp.name}-7j-journal.png`, false);
          if (!jr.grp || jr.lines !== jr.n || jr.last !== jr.real) note(vp.name, 'journal : combat pas regroupé, ou actions manquantes ' + JSON.stringify(jr));
          if (!jr.vis || !jr.atEnd) note(vp.name, 'journal ouvert hors de l\'écran, ou pas descendu jusqu\'à la dernière action ' + JSON.stringify(jr));
          await page.click('#logTop summary');
          if (await page.evaluate(() => document.getElementById('logBox').open)) note(vp.name, 'journal : ne se referme pas');
          // refermé, puis écran redessiné aussitôt (machine lente) : il se rouvrait et cachait des cases (GitHub, 23/12/2026)
          if (await page.evaluate(async () => { const clic = () => document.querySelector('#logTop summary').click(); clic(); await new Promise(r => setTimeout(r, 100)); clic(); window.kenbuDebug.render(); await new Promise(r => setTimeout(r, 100)); return document.getElementById('logBox').open; })) note(vp.name, 'journal : refermé, il se rouvre quand l\'écran est redessiné aussitôt');
        }
      }
      if (st.done && vp.v3d && !shot.ghost) { shot.ghost = true; // bug vu par Hervé le 19/12/2026 : au combat suivant, un pion du combat d'avant apparaissait une seconde et tombait
        const gh = await page.evaluate(() => { const a = window.kenbuArena3d, v = a.last; if (!v || !v.figs.length) return null; const was = window.kenbuFast; window.kenbuFast = false; a.fxSeen = [];
          a.update({ ...v, key: 'combat-suivant', figs: [{ ...v.figs[0], active: false, focus: false, target: undefined }], reach: [] });
          const r = { dying: a.dying.length, shown: a.figGroup.children.length, fx: a.fxSeen.slice() }; window.kenbuFast = was; a.update(v); return r; });
        if (gh && (gh.dying || gh.shown !== 1 || gh.fx.length)) note(vp.name, 'arène : au combat suivant, des pions du combat précédent restent ou tombent ' + JSON.stringify(gh)); }
      if (st.done) { arenas++; (panelH[vp.name] ||= new Set()).add(await page.evaluate(() => document.getElementById('aturn').offsetHeight)); await once('arenaEnd', `shots/${vp.name}-8-arena-end.png`); await page.click('#aNext'); continue; }
      if (!st.mine) { await page.waitForTimeout(15); continue; }
      if (arenas % 3 === 2) { await page.click('#aAuto'); continue; }
      // clics sans effet dans l'arène : la partie ne finirait jamais ; on dit tout de suite ce qui reçoit le clic (GitHub, 23/12/2026)
      const sig = await page.evaluate(() => { const A = window.kenbuDebug.arena.A; return JSON.stringify([A.active, A.moved, A.log.length, A.fighters.map(f => [f.x, f.y, f.hp])]); });
      figes = sig === arSig ? figes + 1 : 0; arSig = sig;
      if (figes > 20) {
        note(vp.name, 'arène : les clics restent sans effet ' + JSON.stringify(await page.evaluate(() => { const A = window.kenbuDebug.arena.A, f = window.kenbuDebug.Arena.fighter(A, A.active), c = document.querySelector(`.afig[data-id="${f.id}"]`), r = c && c.getBoundingClientRect(), e = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { active: f, moved: A.moved, acts: window.kenbuDebug.Arena.aiChoose(A), dessous: e && e.outerHTML.slice(0, 200), ecran: [innerWidth, innerHeight, scrollX, scrollY], menu: !document.getElementById('accueil').hidden, journal: document.getElementById('logBox')?.open }; })));
        await page.screenshot({ path: `shots/${vp.name}-fige.png` }); break; }
      // le vrai geste d'attaque doit être essayé au moins une fois : tant que le joueur n'a pas frappé, il frappe dès qu'il le peut, même si la garde serait plus prudente
      // (GitHub, 25/12/2026 : contre « Difficile », qui se met souvent en garde, une partie courte finissait sans une seule attaque du joueur)
      const acts = await page.evaluate(frapper => { const { Arena, arena: { A } } = window.kenbuDebug, l = Arena.aiChoose(A);
        if (!frapper || l.some(a => a.type === 'attack')) return l;
        const v = [...Arena.assauts(A, Arena.fighter(A, A.active)).values()].map(x => x[0]).sort((a, b) => (a.t.riposte || 0) - (b.t.riposte || 0))[0];
        return v ? [...(v.va ? [{ type: 'move', x: v.x, y: v.y }] : []), { type: 'attack', id: v.t.id }] : l; }, !attacks);
      for (const a of acts) {
        if (a.type === 'move') { if (!await clickACell(a.x, a.y)) note(vp.name, `arène : case ${a.x},${a.y} impossible à toucher`); moves++; }
        else if (a.type === 'attack') { await once('atk', `shots/${vp.name}-9-arena-attack.png`); if (vp.v3d) await checkArena3d('avant une attaque');
          // un peu de vie (Hervé, 18/12/2026) : une fois par partie PC en 3D, attaque jouée sans le mode rapide : élan de l'attaquant puis coup reçu ou chute
          // kanabō (Hervé, 20/12/2026) : le pion repoussé ne recule qu'au moment du coup, pas avant le geste de l'attaquant
          if (vp.v3d && !shot.push) { shot.push = true;
            const pu = await page.evaluate(() => { const a = window.kenbuArena3d, v = a.last; const me = v && v.figs.find(f => f.active), foe = me && v.figs.find(f => f.owner !== me.owner && f.hp > 1); if (!foe) return null;
              const was = window.kenbuFast; window.kenbuFast = false; a.pushSeen = [];
              const o = a.figGroup.children.find(c => c.userData.id === foe.id), p0 = o.position.clone();
              a.update({ ...v, figs: v.figs.map(f => f.id === foe.id ? { ...f, hp: f.hp - 1, x: f.x === 0 ? 1 : f.x - 1 } : f) });
              const o2 = a.figGroup.children.find(c => c.userData.id === foe.id), r = { seen: a.pushSeen.slice(), still: o2.position.distanceTo(p0) };
              window.kenbuFast = true; a.update(v); a.fxUntil = 0; a.figs.forEach(e => { e.aim = e.fx = e.tween = undefined; }); window.kenbuFast = was; return r; });
            if (pu && (!pu.seen.length || pu.seen[0].delay < 200 || pu.still > 0.01)) note(vp.name, 'arène : le pion repoussé recule avant le coup ' + JSON.stringify(pu)); }
          // machine lente (GitHub, 21/12/2026) : la première image après le coup arrive plus de 2 s après lui ; l'attaquant doit quand même se tourner
          if (vp.v3d && !shot.aimLent) { shot.aimLent = true;
            const al = await page.evaluate(() => { const a = window.kenbuArena3d, v = a.last; const me = v && v.figs.find(f => f.active), foe = me && v.figs.find(f => f.owner !== me.owner && f.hp > 1); if (!foe) return null;
              const was = window.kenbuFast; window.kenbuFast = false; a.aimSeen = []; a.aimFaced = []; a.visible = false;
              a.update({ ...v, figs: v.figs.map(f => f.id === foe.id ? { ...f, hp: f.hp - 1 } : f) });
              const e = a.figs.get(me.id), fo = e.obj.getObjectByName('figurine'); if (fo && e.aim) { fo.rotation.y = e.aim.yaw + Math.PI * 0.9; e.aim.until -= 4000; a.lastFrame = performance.now() - 4000; } // coup donné il y a 4 s, sans image depuis
              a.frame(); a.frame(); // la première image le tourne, la suivante constate qu'il fait face
              const r = { seen: a.aimSeen.slice(), faced: a.aimFaced.slice(), id: me.id, fo: !!fo };
              window.kenbuFast = true; a.update(v); a.fxUntil = 0; a.figs.forEach(x => { x.aim = x.fx = x.tween = undefined; }); window.kenbuFast = was; a.visible = true; a.request(); return r; });
            if (al && al.fo && (!al.seen.length || !al.faced.includes(al.id))) note(vp.name, 'arène : sur une machine lente, l\'attaquant ne se tourne pas vers sa cible ' + JSON.stringify(al)); }
          if (vp.v3d && !shot.walkA) { shot.walkA = true; // même chose dans l'arène
            const wk = await page.evaluate(() => { const a = window.kenbuArena3d, v = a.last, me = v && v.figs.find(f => f.active); if (!me) return null;
              const free = (x, y) => x >= 0 && y >= 0 && x < v.w && y < v.h && !v.obs.includes(x + ',' + y) && !v.figs.some(f => f.x === x && f.y === y);
              const D = window.kenbuDebug.Arena, pas = D.neighbors(me).map(n => ({ n, loin: D.behind(me, n) })).find(({ n, loin }) => free(n.x, n.y) && free(loin.x, loin.y)); if (!pas) return null; // deux pas tout droit
              const was = window.kenbuFast; window.kenbuFast = false; a.visible = false; a.walkSeen = []; a.walkFaced = [];
              a.update({ ...v, figs: v.figs.map(f => f.id === me.id ? { ...f, course: undefined, ...pas.loin } : f) }); // marche inventée : sans la charge qu'il vient peut-être de faire
              const e = a.figs.get(me.id), wa = window.kenbuArena3d.cellWorld(pas.n.x, pas.n.y), fig = !!e.obj.getObjectByName('figurine'), t0 = performance.now(); let mid = 9;
              while (performance.now() - t0 < 1500) { a.frame(); mid = Math.min(mid, Math.hypot(e.obj.position.x - wa.x, e.obj.position.z - wa.z)); }
              const r = { seen: a.walkSeen.slice(), faced: a.walkFaced.slice(), mid, fig, id: me.id };
              window.kenbuFast = true; a.update(v); window.kenbuFast = was; a.visible = true; a.request(); return r; });
            if (wk && (!wk.seen.length || wk.seen[0].cells !== 2 || wk.seen[0].ms < 900 || wk.mid > 0.1 || (wk.fig && !wk.faced.includes(wk.id)))) note(vp.name, 'arène : le pion ne marche pas de case en case, tourné dans le sens de la marche ' + JSON.stringify(wk));
            // les images demandées pendant la marche d'essai (appels directs) ne doivent pas s'accumuler : elles partaient toutes ensemble et figeaient le navigateur (21/12/2026)
            const tq = Date.now(); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
            if (Date.now() - tq > 20000) note(vp.name, 'arène : navigateur figé après la marche (' + Math.round((Date.now() - tq) / 1000) + ' s pour deux images)'); }
          // riposte mortelle avant la première image (GitHub, 23/12/2026) : l'attaquant abattu fait quand même face à sa cible
          // (après l'essai de marche : juste avant lui, ses milliers d'images demandées d'un coup figeaient le navigateur 3 minutes)
          if (vp.v3d && !shot.aimMort) { shot.aimMort = true;
            const am = await page.evaluate(() => { const a = window.kenbuArena3d, v = a.last; const me = v && v.figs.find(f => f.active), foe = me && v.figs.find(f => f.owner !== me.owner && f.hp > 1); if (!foe) return null;
              const was = window.kenbuFast; window.kenbuFast = false; a.aimSeen = []; a.aimFaced = []; a.visible = false;
              const fo = a.figs.get(me.id).obj.getObjectByName('figurine');
              const figs = v.figs.map(f => ({ ...f, active: f.id === foe.id, hp: f.id === foe.id ? f.hp - 1 : f.hp }));
              a.update({ ...v, figs }); // il frappe, la main passe à l'ennemi
              const e = a.figs.get(me.id), f2 = e.obj.getObjectByName('figurine'); if (f2 && e.aim) f2.rotation.y = e.aim.yaw + Math.PI * 0.9;
              a.update({ ...v, figs: figs.filter(f => f.id !== me.id) }); // riposte mortelle, sans image entre les deux
              a.lastFrame = performance.now() - 2000; a.frame(); a.frame();
              const r = { seen: a.aimSeen.slice(), faced: a.aimFaced.slice(), id: me.id, fo: !!fo };
              window.kenbuFast = true; a.update(v); a.fxUntil = 0; a.figs.forEach(x => { x.aim = x.fx = x.tween = undefined; }); window.kenbuFast = was; a.visible = true; a.request(); return r; });
            if (am && am.fo && !am.faced.includes(am.id)) note(vp.name, 'arène : l\'attaquant abattu par la riposte ne fait pas face à sa cible ' + JSON.stringify(am)); }
          const anim = vp.v3d && !shot.anim;
          if (anim) await page.evaluate(() => { window.kenbuFast = false; window.kenbuArena3d.fxSeen = []; window.kenbuArena3d.fxGap = []; window.kenbuArena3d.fxGapNeed = []; window.kenbuArena3d.fxNeed = []; window.kenbuArena3d.aimSeen = []; window.kenbuArena3d.aimFaced = []; });
          const hp0 = anim ? await page.evaluate(id => window.kenbuDebug.arena.A.fighters.find(f => f.id === id).hp, a.id) : 0;
          if (!await clickFig(a.id)) note(vp.name, `arène : pion ${a.id} impossible à toucher`); attacks++;
          if (anim) { // les PV ne baissent qu'à l'impact : barre sous le pion et frise (Hervé, 21/12/2026)
            const early = await page.evaluate(id => { const A = window.kenbuDebug.arena.A, f = A.fighters.find(x => x.id === id), b = window.kenbuArena3d.barsHp()[id];
              const tile = document.querySelector(`#afrise .ftile[data-fig="${id}"]`); return { hp: f.hp, bar: b, on: tile ? tile.querySelectorAll('.hpbar i.on, .hpbar i.lose').length : -1 }; }, a.id);
            if (early.hp < hp0 && ((early.bar !== undefined && early.bar !== hp0) || (early.on >= 0 && early.on !== hp0))) note(vp.name, 'arène : PV retirés avant l\'impact ' + JSON.stringify({ hp0, ...early }));
            shot.hpEarly = early; }
          if (anim) { await page.waitForTimeout(260); await once('anim', `shots/${vp.name}-9b-arena-elan.png`, false);
            const fx = await page.evaluate(() => window.kenbuArena3d.fxSeen);
            if (!/frappe|tir/.test(fx[0] || '') || !fx.some(k => k === 'touche' || k === 'mort')) note(vp.name, 'arène : pas d\'élan de l\'attaquant ni de coup reçu ' + JSON.stringify(fx));
            // l'attaquant s'est tourné vers sa cible pour frapper (Hervé, 19/12/2026 : il frappait parfois de profil)
            // sur une machine lente (GitHub, version complète), les images sont espacées : on laisse au demi-tour jusqu'à 4 s (21/12/2026)
            await page.waitForFunction(() => { const a = window.kenbuArena3d; return a.aimSeen.length && a.aimFaced.includes(a.aimSeen[0].id); }, null, { timeout: 4000 }).catch(() => {});
            const aim = await page.evaluate(() => { const a = window.kenbuArena3d; return { seen: a.aimSeen.slice(), faced: a.aimFaced.slice(), images: a.frames, depuis: Math.round(performance.now() - (a.lastFrame || 0)) }; });
            if (!aim.seen.length || !aim.faced.includes(aim.seen[0].id)) note(vp.name, 'arène : l\'attaquant ne se tourne pas vers sa cible ' + JSON.stringify(aim));
            // le défenseur ne réagit pas avant que le coup porte (Hervé, 19/12/2026 : la flèche touchait avant la fin du tir)
            // … et au moment où le coup porte, vers la fin de ce geste (60 à 70 % : Hervé, 20/12/2026, l'impact venait trop tard à 100 %)
            const gap = await page.evaluate(() => ({ gap: window.kenbuArena3d.fxGap.slice(), at: window.kenbuArena3d.fxGapNeed.slice(), need: window.kenbuArena3d.fxNeed.slice() })); // chaque coup reçu comparé au moment où porte le coup qui le donne
            const n0 = gap.need[0], late = n0 && (n0.delay - n0.turn) / n0.dur;
            if (!gap.gap.length || !n0 || late < 0.55 || late > 0.8 || gap.gap.some((d, i) => d < (gap.at[i] ?? n0.delay) - 1)) note(vp.name, 'arène : le défenseur ne réagit pas quand le coup porte ' + JSON.stringify(gap));
            await page.waitForTimeout(1100);
            const late2 = await page.evaluate(id => { const A = window.kenbuDebug.arena.A, f = A.fighters.find(x => x.id === id), b = window.kenbuArena3d.barsHp()[id];
              const tile = document.querySelector(`#afrise .ftile[data-fig="${id}"]`); return { hp: f.hp, bar: b, on: tile ? tile.querySelectorAll('.hpbar i.on, .hpbar i.lose').length : -1 }; }, a.id);
            if ((late2.bar !== undefined && late2.bar !== late2.hp) || (late2.on >= 0 && late2.hp > 0 && late2.on !== late2.hp)) note(vp.name, 'arène : PV pas retirés après l\'impact ' + JSON.stringify(late2));
            await reprendreVite(); } }
        else if (a.type === 'garde') { await page.click('#aGarde'); gardes++; } // la garde se joue avec son bouton : « Terminer » à la place laissait le pion sans défense (GitHub, 25/12/2026)
        else if (a.type === 'ordre') { await page.click('#aOrdre'); await page.click(`#afrise .ftile[data-fig="${a.id}"]`); ordres++; }
        else if (a.type === 'repli') { await page.click('#aRepli'); replis++; }
        else if (a.type === 'soin') await page.click('#aHeal'); // le soin ne coûte pas le tour : « Terminer » à la place passait la main, et le geste suivant attendait pour rien (GitHub, 25/12/2026)
        else await page.click('#aPass');
      }
      continue;
    }
    if (st.modal) { modals++; if (st.w === null) note(vp.name, 'fenêtre inattendue pendant la partie'); break; }
    if (st.w !== null) break;
    if (st.t === 1) { await page.waitForTimeout(20); continue; }

    // 4) sauvegarde : au 3e tour, recharger la page et reprendre la partie
    if (!savedChecked && st.turnCount >= 2) {
      savedChecked = true;
      const before = await page.evaluate(() => JSON.stringify(window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r, u.xp])));
      await page.reload();
      await page.evaluate(() => { window.kenbuFast = true; });
      if (!(await page.isVisible('#aCont'))) { note(vp.name, 'pas de bouton « Continuer » sur l\'écran d\'accueil après rechargement'); break; }
      await once('resume', `shots/${vp.name}-4-resume.png`);
      await page.click('#aCont');
      if (!(await page.isHidden('#accueil'))) note(vp.name, '« Continuer » ne ferme pas l\'écran d\'accueil');
      await ready3d();
      const after = await page.evaluate(() => JSON.stringify(window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r, u.xp])));
      if (before !== after) note(vp.name, 'la partie reprise ne correspond pas à la sauvegarde');
      continue;
    }
    // version complète, sans carte graphique : 30 à 60 s par image, plus de 50 min pour une longue partie (24/12/2026). Une fois le plateau, l'interface, la reprise
    // et un combat entier vérifiés en version complète, la même partie se poursuit en version allégée, depuis sa sauvegarde, jusqu'à la victoire
    if (!allege && vp.v3d && arenas && uiChecked && savedChecked && await page.evaluate(() => window.kenbuDebug.game.movesLeft === 3)) {
      allege = true;
      const etat = () => page.evaluate(() => JSON.stringify([window.kenbuDebug.game.turnCount, window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r, u.xp])])), avant = await etat();
      await page.goto(BASE + '?leger&seed=' + (vp.seed || 42) + (vp.hex ? '&plateau=hex' : '')); await page.evaluate(() => { window.kenbuFast = true; });
      await page.click('#aCont'); await ready3d();
      if (await etat() !== avant) note(vp.name, 'la partie poursuivie en version allégée ne correspond pas à la sauvegarde');
      console.log(vp.name, 'suite de la partie en version allégée, au tour', st.turnCount);
      continue;
    }
    if (!uiChecked) { // barre d'action, annuler pas à pas, menu « Bataille rapide » avec confirmation, raccourcis clavier
      uiChecked = true;
      const bar = await page.evaluate(() => { const r = document.getElementById('actionbar').getBoundingClientRect(), b = document.getElementById('endTurn');
        return { top: r.top, bottom: r.bottom, h: innerHeight, label: b ? b.textContent : document.querySelector('#actionbar .bact').textContent, dis: !b || b.disabled }; });
      if (bar.bottom > bar.h + 1 || bar.top < 0) note(vp.name, 'barre d\'action hors de l\'écran : ' + JSON.stringify(bar));
      if (!bar.dis || !/(Encore 3 points|3 points à dépenser)/.test(bar.label)) note(vp.name, 'bouton de fin du tour avant de jouer : ' + JSON.stringify(bar));
      if (await page.$('#panel #restart')) note(vp.name, '« Bataille rapide » encore à côté de la fin du tour');
      const p1 = (await page.evaluate(() => window.kenbuDebug.S.aiPlan(window.kenbuDebug.game)))[0];
      const snap = () => page.evaluate(() => JSON.stringify([window.kenbuDebug.game.movesLeft, window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r])]));
      const s0 = await snap();
      if (p1 && await clickUnit(p1.id) && await clickCell(p1.q, p1.r)) {
        if (await snap() === s0) note(vp.name, 'déplacement de test raté');
        await once('bar', `shots/${vp.name}-3d-barre.png`, false);
        const named = await journalText();
        if (!/Ton (taishō|kiba-musha|ashigaru) [A-Z][a-z]+ avance/.test(named)) note(vp.name, 'journal sans le nom du chef : ' + named.slice(0, 120));
        // fiche du pion dans le bandeau : nom, puis chevrons + type et arme
        if (await page.evaluate(() => window.kenbuDebug.selected !== null)) { const card = await page.evaluate(() => { const t = document.querySelector('#actionbar .selchip .bty'); return !!t && !!t.querySelector('svg.rank') && /Taishō|Kiba-musha|Ashigaru/.test(t.textContent); });
        if (!card) note(vp.name, 'fiche du pion : ligne « chevrons + type » absente'); }
        await page.click('#undo');
        if (await snap() !== s0) note(vp.name, '« Annuler » ne défait pas le dernier déplacement');
        const logAfter = await journalText();
        if (/annulé|recommencé/.test(logAfter) || logAfter.includes(named.match(/Ton [^.]*avance[^.]*\./)?.[0] || '@@')) note(vp.name, 'journal : le déplacement annulé reste ou « annulé » est écrit');
        // deux déplacements : « Annuler » défait le dernier, puis l'autre, et tout revient comme au début du tour
        const plan2 = await page.evaluate(() => window.kenbuDebug.S.aiPlan(window.kenbuDebug.game));
        if (plan2.length >= 2) {
          for (const p of plan2.slice(0, 2)) { await clickUnit(p.id); await clickCell(p.q, p.r); }
          const s2 = await snap();
          await page.click('#undo');
          const s1 = await snap();
          if (s1 === s2 || s1 === s0) note(vp.name, '« Annuler » après deux déplacements : mauvais état');
          await clickUnit(plan2[1].id); await clickCell(plan2[1].q, plan2[1].r);
          await page.click('#undo'); await page.click('#undo'); if (await page.$('#undo')) note(vp.name, '« Annuler » encore là quand tout est annulé');
          if (await snap() !== s0) note(vp.name, '« Annuler » deux fois ne remet pas les pions comme au début du tour');
        } else note(vp.name, 'test de « Annuler » deux fois non fait (plan trop court)');
      }
      // réglages : plus dans le panneau en partie, mais dans « Options » du menu principal, ouvert par le casque (Hervé, 22/12/2026)
      if (await page.$('#panel #vmode')) note(vp.name, 'réglages encore affichés dans le panneau en pleine partie');
      await page.click('#menu'); await page.click('#aOpt'); await page.click('[data-onglet=affichage]');
      const regl = r => `#modal [data-regle^="${r}:"]`;
      if (!await page.locator(regl('qualite')).first().isVisible() || await page.$(regl('vmode'))) note(vp.name, 'affichage : « Qualité » absente, ou « Plan simple » encore proposé (retiré, 27/12/2026)');
      await page.click('[data-onglet=partie]');
      if (await page.$(regl('cmode'))) note(vp.name, 'réglages : combats automatiques encore proposés (retirés par Hervé, 27/12/2026)');
      await once('settings', `shots/${vp.name}-3f-reglages.png`, false);
      await page.click('#setDone'); await page.click('#aBack');
      if (await snap() !== s0) note(vp.name, 'la partie a changé après « Continuer la partie »');
      continue;
    }
    if (arenas && !shot.bjournal) { shot.bjournal = 1; // de retour au plateau : le combat est rangé dans le même journal, sous sa ligne de résultat
      if (await page.evaluate(() => !!document.querySelector('#panel #log'))) note(vp.name, 'journal encore dans une carte du panneau');
      await page.click('#logTop summary');
      const bj = await page.evaluate(() => { const g = [...document.querySelectorAll('#log .jgrp')]; return { n: g.length, ok: g.every(x => /^⚔ Combat \(.+\) : (victoire|défaite) pour toi\.$/.test(x.querySelector('b').textContent) && x.querySelectorAll('ol>li').length > 0) }; });
      await once('bjshot', `shots/${vp.name}-3j-journal-plateau.png`, false);
      if (!bj.n || !bj.ok) note(vp.name, 'journal du plateau : combat pas regroupé avec son détail ' + JSON.stringify(bj));
      await page.click('#logTop summary');
    }
    const plan = await page.evaluate(() => window.kenbuDebug.S.aiPlan(window.kenbuDebug.game));
    for (const p of plan) {
      if (!(await clickUnit(p.id))) {
        note(vp.name, `pion ${p.id} impossible à toucher (caché)`);
        if (vp.v3d) console.log(await page.evaluate(id => { const b = window.kenbu3d, s = b.screenOfUnit(id); return JSON.stringify({ s, pick: b.pick(s.x, s.y), cells: b.pawnCells(), units: window.kenbuDebug.game.units.map(u => [u.id, u.q, u.r]), sel: window.kenbuDebug.selected }); }, p.id));
        break;
      }
      if ((await page.evaluate(() => window.kenbuDebug.selected)) !== p.id) { note(vp.name, `sélection du pion ${p.id} ratée`); if (vp.v3d) console.log('diagnostic sélection', JSON.stringify(lastTap), await page.evaluate(id => { const b = window.kenbu3d, s = b.tapUnit(id), el = s && document.elementFromPoint(s.x, s.y); return JSON.stringify({ s, pick: s && b.pick(s.x, s.y), el: el && (el.id || el.className), sel: window.kenbuDebug.selected, phase: window.kenbuDebug.game.phase, turn: window.kenbuDebug.game.turn, left: window.kenbuDebug.game.movesLeft }); }, p.id)); break; }
      await once('sel', `shots/${vp.name}-3b-select.png`);
      // sélectionner un pion le soulève un peu, sans faire marcher ses jambes ni celles des voisins (Hervé, 20/12/2026)
      if (vp.v3d && !shot.legs) { shot.legs = true;
        const lg = await page.evaluate(() => { const b = window.kenbu3d, v = b.last; if (v.sel === null) return null; const was = window.kenbuFast;
          window.kenbuFast = true; b.update({ ...v, sel: null }); const e = b.pawns.get(v.sel), y0 = e.obj.position.y;
          window.kenbuFast = false; b.visible = false; b.legs.clear(); b.update(v); const t0 = performance.now();
          while (performance.now() - t0 < 700) b.frame();
          const r = { legs: [...b.legs], lift: e.obj.position.y - y0, fig: !!e.obj.getObjectByName('figurine') }; window.kenbuFast = true; b.update(v); window.kenbuFast = was; b.visible = true; b.poke(); return r; });
        if (lg && (lg.legs.length || (lg.fig ? Math.abs(lg.lift) > 0.01 : lg.lift < 0.05))) note(vp.name, 'plateau : sélection d\'un pion : jambes qui marchent, figurine soulevée (sursaut au clic) ou pion en bois pas soulevé ' + JSON.stringify(lg)); }
      if (!shot.chips) { shot.chips = 1; const ch = await page.evaluate(() => { const lum = c => { const m = c.match(/[\d.]+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 * (m.length > 3 ? m[3] : 1); }, cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : { backgroundColor: 'rgb(0,0,0)', color: 'absent:' + s }; };
          return { sst: lum(cs('#actionbar .selchip .sst b').color), fond: lum(cs('#actionbar .selchip .sst').backgroundColor), chip: cs('#terrChip').boxShadow, name: cs('#actionbar .selchip .who').color, undo: document.getElementById('undo') && cs('#undo').color, sceau: !!document.getElementById('endTurn'), left: window.kenbuDebug.game.movesLeft, sand: document.querySelector('#actionbar i.step.on') && lum(cs('#actionbar i.step.on svg').color) }; });
        // la forme dit la fonction (Hervé, 22/12/2026) : chiffres clairs à même l'encre, terrain (à consulter) en chip à contour, sceau seulement quand le tour peut finir
        if (ch.sst < 0.7 || ch.fond > 0.05 || !/inset/.test(ch.chip)) note(vp.name, 'PC : chiffres pas clairs et nus sur l\'encre, ou terrain sans contour de chip ' + JSON.stringify(ch));
        if (ch.left && ch.sceau) note(vp.name, 'PC : sceau « Finir le tour » montré alors qu\'il reste des points ' + JSON.stringify(ch));
        if (ch.left && !(ch.sand > 0.7)) note(vp.name, 'PC : sandales peu visibles sur l\'encre ' + JSON.stringify(ch));
        if (ch.undo && ch.undo !== ch.name) note(vp.name, 'PC : flèche « Annuler » pas de la même couleur que le prénom ' + JSON.stringify(ch)); }
      // marche de case en case, tournée dans le sens de la marche (Hervé, 20/12/2026 : les pions sautaient d'une case à l'autre)
      if (vp.v3d && !shot.walkB) { shot.walkB = true;
        const wk = await page.evaluate(() => { const b = window.kenbu3d, v = b.last, cells = new Set(v.cells.map(c => c.q + ',' + c.r)), occ = new Set(v.pawns.map(p => p.q + ',' + p.r));
          const D = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]; let pk = null;
          for (const p of v.pawns) { for (const [dq, dr] of D) { const a = { q: p.q + dq, r: p.r + dr }, c = { q: p.q + 2 * dq, r: p.r + 2 * dr }; if ([a, c].every(x => cells.has(x.q + ',' + x.r) && !occ.has(x.q + ',' + x.r) && (v.terrain[x.q + ',' + x.r] || 'plaine') === 'plaine')) { pk = { p, a, c }; break; } } if (pk) break; }
          if (!pk) return null;
          const was = window.kenbuFast; window.kenbuFast = false; b.visible = false; b.walkSeen = []; b.walkFaced = [];
          b.update({ ...v, pawns: v.pawns.map(x => x.id === pk.p.id ? { ...x, q: pk.c.q, r: pk.c.r, slot: 0, of: 1 } : x) });
          const e = b.pawns.get(pk.p.id), wa = b.w(pk.a.q, pk.a.r), fig = !!e.obj.getObjectByName('figurine'), t0 = performance.now(); let mid = 9;
          while (performance.now() - t0 < 2300) { b.frame(); mid = Math.min(mid, Math.hypot(e.obj.position.x - wa.x, e.obj.position.z - wa.z)); }
          const r = { seen: b.walkSeen.slice(), faced: b.walkFaced.slice(), mid, fig, id: pk.p.id, wa }; // mid : échantillonné à chaque image (images espacées sur machine lente) ; le chemin, lui, doit passer pile par le centre de la case du milieu
          window.kenbuFast = true; b.update(v); window.kenbuFast = was; b.visible = true; b.poke(); return r; });
        if (!wk || !wk.seen.length || wk.seen[0].cells !== 2 || wk.seen[0].ms < 900 || Math.hypot(wk.seen[0].pts[1].x - wk.wa.x, wk.seen[0].pts[1].z - wk.wa.z) > 0.05 || wk.mid > 0.35 || (wk.fig && !wk.faced.includes(wk.id))) note(vp.name, 'plateau : le pion ne marche pas de case en case, tourné dans le sens de la marche ' + JSON.stringify(wk)); }
      const before = await page.evaluate(() => window.kenbuDebug.game.movesLeft);
      const foe = await page.evaluate(([q, r]) => { const u = window.kenbuDebug.game.units.find(x => x.q === q && x.r === r); return u ? u.id : null; }, [p.q, p.r]);
      if (!(await (foe !== null && !vp.v3d ? clickUnit(foe) : clickCell(p.q, p.r)))) { note(vp.name, `case ${p.q},${p.r} impossible à toucher (cachée)`); break; }
      if ((await page.evaluate(() => window.kenbuDebug.game.movesLeft)) === before) { note(vp.name, `déplacement vers ${p.q},${p.r} raté`); break; }
      if (foe !== null) await once('stack', `shots/${vp.name}-3c-attaque.png`, false);
    }
    if (!(await page.isEnabled('#endTurn'))) { note(vp.name, 'fin du tour inactive après le plan'); break; }
    if (!(await page.evaluate(() => document.getElementById('endTurn').classList.contains('ready')))) note(vp.name, 'bouton de fin du tour pas mis en valeur après 3 points');
    if (vp.name === 'desktop' && !keyChecked) { keyChecked = true; const t0 = await page.evaluate(() => window.kenbuDebug.game.turnCount); await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('Enter');
      if (await page.evaluate(t => window.kenbuDebug.game.turnCount === t && !window.kenbuDebug.arena, t0)) note(vp.name, 'Entrée ne finit pas le tour'); continue; }
    // temps d'arrêt avant que l'adversaire joue (Hervé, 19/12/2026 : l'IA enchaînait aussitôt) : mesuré une fois par partie, hors mode rapide
    if (!pauseChecked) {
      await page.evaluate(() => { window.kenbuFast = false; window.kenbuDebug.aiWaits.length = 0; });
      await page.click('#endTurn');
      await page.waitForFunction(() => { const d = window.kenbuDebug; return d.aiWaits.length > 0 || d.game.winner !== null || (d.arena && !d.arena.done && d.Arena.fighter(d.arena.A, d.arena.A.active).owner === 0); }, null, { timeout: 10000 }).catch(() => {});
      const w = await page.evaluate(() => window.kenbuDebug.aiWaits.slice());
      if (w.length) { pauseChecked = true; if (w[0] < 800) note(vp.name, 'adversaire : pas de temps d\'arrêt avant de jouer (' + Math.round(w[0]) + ' ms)'); }
      await reprendreVite();
      continue;
    }
    await page.click('#endTurn');
  }
  if (!pauseChecked) note(vp.name, 'temps d\'arrêt de l\'adversaire jamais mesuré');
  const fin = await page.evaluate(() => ({ w: window.kenbuDebug.game.winner, draw: !!window.kenbuDebug.game.draw, turns: window.kenbuDebug.game.turnCount }));
  console.log(vp.name, 'fin', fin, '| fenêtres', modals, '| arènes', arenas, '| déplacements', moves, '| attaques', attacks, '| gardes', gardes, '| ordres', ordres, '| replis', replis, '| sauvegarde testée', savedChecked);
  if (!arenas || !moves || !attacks) note(vp.name, 'arène pas assez testée');
  if (fin.w === null) note(vp.name, 'partie non terminée');
  if (!savedChecked) note(vp.name, 'sauvegarde non testée');
  await page.screenshot({ path: `shots/${vp.name}-5-end.png` });
  const endUi = await page.evaluate(() => ({ dup: !!document.querySelector('#panel #restart'), sel: /Sélection/.test(document.getElementById('panel').textContent), bilan: document.querySelectorAll('#modal .bilan li').length }));
  if (endUi.dup || endUi.sel) note(vp.name, 'fin de partie : carte en double ou « Sélection » derrière la fenêtre ' + JSON.stringify(endUi));
  if (endUi.bilan !== 3) note(vp.name, 'fin de partie : bilan absent (tours, ennemis vaincus, pions perdus)');
  // illustration de fin (victoire : bannière dressée, défaite : bannière brisée), chargée et entière dans la fenêtre
  if (!fin.draw) {
    await page.waitForFunction(() => document.querySelector('#modal img.endart')?.complete, null, { timeout: 5000 }).catch(() => {});
    const art = await page.evaluate(() => { const i = document.querySelector('#modal img.endart'); if (!i) return null; const r = i.getBoundingClientRect(), m = document.getElementById('modalBody').getBoundingClientRect(); return { ok: i.naturalWidth > 0, src: i.getAttribute('src'), w: r.width, inside: r.left >= m.left && r.right <= m.right }; });
    if (!art || !art.ok) note(vp.name, 'fin de partie : illustration absente');
    else { if (!new RegExp(fin.w === 0 ? 'victoire' : 'defaite').test(art.src)) note(vp.name, 'fin de partie : mauvaise illustration ' + art.src); if (art.w < 120 || !art.inside) note(vp.name, 'fin de partie : illustration trop petite ou qui déborde ' + JSON.stringify(art)); }
  }
  if (await page.$('#endTurn')) note(vp.name, 'bouton Fin du tour encore affiché après la fin de partie');
  if (fin.w === null) { console.log(errors.join('\n')); }
  // délai normal de l'essai (90 s sur GitHub) : sans carte graphique, une image complète prend plus de 30 s et le clic attend une image
  await page.click('#look').catch(() => note(vp.name, 'bouton « Voir le plateau » absent')); await page.screenshot({ path: `shots/${vp.name}-6-board-end.png`, fullPage: true });
  const txt = await page.textContent('.who').catch(() => ''); if (!/Victoire|Défaite|nulle/.test(txt)) note(vp.name, 'statut faux en fin de partie (après « Voir le plateau ») : ' + txt);
  if (await page.evaluate(() => localStorage.getItem('kenbu.save.v1'))) note(vp.name, 'sauvegarde non effacée en fin de partie');
  await check3d('fin de partie');
  // la 3D tombe (carte graphique qui manque de mémoire) : le jeu doit repasser en plan 2D sans erreur
  if (vp.name === 'desktop') {
    await page.evaluate(() => window.kenbu3d.renderer.getContext().getExtension('WEBGL_lose_context').loseContext());
    await page.waitForTimeout(300);
    const ok = await page.evaluate(() => document.querySelectorAll('polygon.hex').length === window.kenbuDebug.S.CELLS.length && !document.getElementById('boardwrap').classList.contains('v3d'));
    if (!ok) note(vp.name, 'pas de repli en 2D quand la 3D tombe');
    await page.screenshot({ path: `shots/${vp.name}-6b-repli-2d.png` });
  }
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 0) note(vp.name, 'débordement horizontal ' + over);
  await ctx.close();
}

// Ancien nom (Shobu) : un joueur qui a déjà vu le tutoriel ne doit pas le revoir, et l'ancienne clé disparaît.
if (joue('divers')) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('shobu.tuto.v1', '1'); } });
  const page = await ctx.newPage();
  await page.goto(Q + 'seed=42');
  await page.click('#aNew');
  if (!(await page.isHidden('#modal'))) note('migration', 'tutoriel réaffiché malgré l\'ancienne sauvegarde Shobu');
  const keys = await page.evaluate(() => [localStorage.getItem('kenbu.tuto.v1'), localStorage.getItem('shobu.tuto.v1')]);
  if (keys[0] !== '1' || keys[1] !== null) note('migration', 'clés non migrées : ' + JSON.stringify(keys));
  const title = await page.title(), h1 = await page.textContent('h1');
  if (!title.startsWith('Kenbu 剣舞 – La Guerre des clans') || h1.trim() !== 'Kenbu 剣舞') note('migration', 'titre inattendu : ' + title + ' / ' + h1);
  await ctx.close();
}

// Partie sauvegardée avec la v0.2 (hexagone de 61 cases, sans renforts) : elle doit se reprendre telle quelle.
if (joue('divers')) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => note('ancienne sauvegarde', 'erreur JS ' + e.message));
  await page.goto(Q + 'seed=5&notuto');
  await page.evaluate(() => {
    const S = window.kenbuDebug.S, g = S.newGame({ seed: 5, terrain: true }), rand = S.rng(5);
    S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play'; g.turn = 0;
    delete g.shape; delete g.rules; g.units.forEach(u => { delete u.name; delete u.portrait; }); // sauvegarde d'avant les noms
    localStorage.setItem('kenbu.save.v1', JSON.stringify({ v: 1, g, log: [], seed: 5, clan: [], date: Date.now() }));
    localStorage.setItem('kenbu.essai', 'plan');
  });
  await page.reload();
  if (!(await page.isVisible('#resume'))) note('ancienne sauvegarde', 'pas de bouton « Reprendre »');
  else {
    await page.click('#resume');
    const n = await page.evaluate(() => document.querySelectorAll('polygon.hex').length);
    if (n !== 61) note('ancienne sauvegarde', 'plateau repris avec ' + n + ' cases au lieu de 61');
    const noName = await page.evaluate(() => window.kenbuDebug.game.units.filter(u => !u.name || u.portrait === undefined).length);
    if (noName) note('ancienne sauvegarde', noName + ' pions sans nom ou portrait après reprise');
    await page.screenshot({ path: 'shots/ancienne-sauvegarde.png' });
  }
  await ctx.close();
}
if (joue('divers')) { // PC à écran tactile : pincer à deux doigts zoome le plateau et l'arène, glisser un doigt déplace, « Vue d'ensemble » revient (Hervé, 19/12/2026)
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, hasTouch: true, deviceScaleFactor: 1 }), page = await ctx.newPage();
  page.on('pageerror', e => note('pincement', 'erreur JS ' + e.message));
  await page.goto(Q + 'notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  const click = async sel => { await page.waitForSelector(sel + ':not([disabled])', { timeout: process.env.CI ? 90000 : 15000 }); await page.click(sel); await page.waitForTimeout(150); };
  await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbu3d && window.kenbu3d.frames > 1, null, { timeout: 30000 }).catch(() => {});
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
  const pinch = async (sel, from, to) => { // deux doigts posés autour du centre, écartés de « from » à « to » pixels
    const r = await page.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
    await touch('touchStart', [[r.x - from / 2, r.y], [r.x + from / 2, r.y]]);
    for (let k = 1; k <= 8; k++) { const d = from + (to - from) * k / 8; await touch('touchMove', [[r.x - d / 2, r.y], [r.x + d / 2, r.y]]); }
    await touch('touchEnd', []); await page.waitForTimeout(200); return r;
  };
  const swipe = async (r, dx) => { await touch('touchStart', [[r.x, r.y]]); for (let k = 1; k <= 8; k++) await touch('touchMove', [[r.x + dx * k / 8, r.y]]); await touch('touchEnd', []); await page.waitForTimeout(150); };
  for (const [what, sel, api] of [['plateau', '#board3d', 'kenbu3d'], ['arène', '#arena3d', 'kenbuArena3d']]) {
    if (what === 'arène') { await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); // l'adversaire peut jouer d'abord : on attend ton tour
      await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena && d.arena.A; return A && !A.winner && d.Arena.fighter(A, A.active).owner === 0 && !!document.querySelector('#aPass:not([disabled])'); }, null, { timeout: process.env.CI ? 90000 : 20000 }).catch(() => note('pincement', 'arène : ton tour n\'arrive pas'));
      await page.waitForTimeout(300); }
    const ok = await page.evaluate(a => !!window[a], api); if (!ok) { note('pincement', what + ' en relief non chargé'); continue; }
    const before = await page.evaluate(() => JSON.stringify(window.kenbuDebug.arena ? window.kenbuDebug.arena.A.fighters.map(o => [o.x, o.y, o.hp]) : window.kenbuDebug.game.units.map(u => [u.q, u.r])));
    if (await page.evaluate(() => !document.getElementById('overview').hidden)) note('pincement', what + ' : bouton « Vue d\'ensemble » visible sans zoom');
    const r = await pinch(sel, 60, 200);
    const z = await page.evaluate(a => ({ z: window[a].zoomed(), ov: !document.getElementById('overview').hidden }), api);
    if (!z.z || !z.ov) note('pincement', what + ' : écarter deux doigts ne zoome pas, ou pas de bouton « Vue d\'ensemble » ' + JSON.stringify(z));
    const c0 = await page.evaluate(a => window[a] === window.kenbuArena3d ? window[a].cellScreen(0, 0) : null, api);
    await swipe(r, 80);
    if (c0) { const c1 = await page.evaluate(() => window.kenbuArena3d.cellScreen(0, 0)); if (Math.hypot(c1.x - c0.x, c1.y - c0.y) < 30) note('pincement', what + ' : glisser un doigt ne déplace pas la vue zoomée'); }
    const after = await page.evaluate(() => JSON.stringify(window.kenbuDebug.arena ? window.kenbuDebug.arena.A.fighters.map(o => [o.x, o.y, o.hp]) : window.kenbuDebug.game.units.map(u => [u.q, u.r])));
    if (after !== before) note('pincement', what + ' : pincer ou glisser a joué un coup');
    const ovr = await page.evaluate(s => { const o = document.getElementById('overview').getBoundingClientRect(), c = document.querySelector(s).getBoundingClientRect(); return { inside: o.top >= c.top && o.bottom <= c.bottom && o.left >= c.left && o.right <= c.right }; }, sel);
    if (!ovr.inside) note('pincement', what + ' : bouton « Vue d\'ensemble » hors du dessin (il cache le titre ou le panneau)');
    await page.screenshot({ path: `shots/tactile-pincement-${what === 'arène' ? 'arene' : 'plateau'}.png` });
    await page.waitForTimeout(800); // un toucher trop proche du glisser est avalé par Chrome (geste en cours), pas par le jeu
    await page.tap('#overview'); await page.waitForTimeout(200);
    if (await page.evaluate(a => window[a].zoomed() || !document.getElementById('overview').hidden, api)) note('pincement', what + ' : « Vue d\'ensemble » ne remet pas la vue');
    await pinch(sel, 60, 200); await pinch(sel, 200, 40);
    if (await page.evaluate(a => window[a].zoomed(), api)) note('pincement', what + ' : resserrer deux doigts ne revient pas à la vue d\'ensemble');
  }
  await ctx.close();
}
if (joue('divers')) { // « Bataille rapide » sur l'accueil alors qu'une partie est sauvegardée : on ne redemande pas « Reprendre / Abandonner » (Hervé, 21/12/2026)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  await page.goto(Q + 'seed=5');
  await page.evaluate(() => { localStorage.setItem('kenbu.tuto.v1', '1'); const S = window.kenbuDebug.S, g = S.newGame({ seed: 5, terrain: true }), rand = S.rng(5);
    S.autoPlace(g, 0, S.randomClan(rand), rand); S.autoPlace(g, 1, S.randomClan(rand), rand); g.phase = 'play'; g.turn = 0;
    localStorage.setItem('kenbu.save.v1', JSON.stringify({ v: 1, g, log: [], seed: 5, clan: [], date: Date.now() })); });
  await page.reload();
  if (!(await page.isVisible('#aCont'))) note('accueil', 'pas de « Continuer » avec une sauvegarde');
  await page.click('#aNew'); if (!/Tour 1,/.test(await page.textContent('.lparties'))) note('accueil', 'la partie sauvegardée n\'est pas dans la liste'); await page.click('#aNeuf'); await page.waitForTimeout(200);
  if (await page.isVisible('#resume') || await page.isVisible('#dropSave')) note('accueil', '« Bataille rapide » redemande de reprendre ou d\'abandonner la partie');
  if (!(await page.isVisible('#composer'))) note('accueil', '« Bataille rapide » ne mène pas à la composition du clan');
  await page.screenshot({ path: 'shots/accueil-nouvelle-partie.png' });
  await ctx.close();
}
if (joue('divers')) { // arène : pas de sol noir pendant que l'image du sol arrive (Hervé, 21/12/2026) ; on retarde les images des sols peints
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } }), page = await ctx.newPage();
  const asked = new Set(); // images des sols retenues jusqu'à la fin : on regarde le sol tant qu'elles ne sont pas arrivées
  await page.route(/peint-[a-z]+(-relief)?[-.][^/]*webp/, async r => { asked.add(r.request().url().split('/').pop().replace(/-[^-]+\.webp$/, '')); await new Promise(() => {}); });
  // version allégée partout : on ne regarde que le sol, et la version complète dépassait parfois l'attente sur GitHub (22/12/2026)
  await page.goto(BASE + '?leger&notuto&seed=5', { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.kenbuDebug); await page.evaluate(() => { window.kenbuFast = true; });
  const click = async sel => { await page.waitForSelector(sel + ':not([disabled])', { timeout: process.env.CI ? 90000 : 15000 }); await page.click(sel); await page.waitForTimeout(150); };
  await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbuArena3d, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500); // sols chargés d'avance pendant la partie sur le plateau
  if (asked.size < 8) note('sol de l\'arène', 'sols peints pas chargés d\'avance pendant la partie sur le plateau ' + JSON.stringify([...asked]));
  await page.evaluate(() => window.kenbuDebug.arenaTest('colline')); await page.waitForTimeout(300);
  const sol = await page.evaluate(() => { const a = window.kenbuArena3d, g = a.extra && a.extra.getObjectByName('natureGround'), im = g && g.material.map && g.material.map.image;
    if (!im || !im.getContext) return { ok: false, why: 'image du sol déjà là ou absente : retard du test inopérant ' + (im ? im.constructor.name : 'aucune') };
    const d = im.getContext('2d').getImageData(0, 0, 1, 1).data; return { ok: d[0] + d[1] + d[2] > 150, rgb: [...d].slice(0, 3), loaded: a.solsLoaded }; });
  if (!sol.ok) note('sol de l\'arène', 'sol noir ou absent avant l\'arrivée de son image ' + JSON.stringify(sol));
  await page.screenshot({ path: 'shots/arene-sol-en-attente.png' });
  await ctx.close();
}
if (joue('divers')) { // jeu publié : page sous politique de sécurité stricte (ni WebAssembly, ni fetch de blob:/data:) ; les objets 3D doivent se poser
  // (bug du 18/12/2026 : le décodeur meshopt et les textures blob: étaient bloqués)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  await page.route('**/*', async r => { const res = await r.fetch(); await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https:; font-src 'self' https: data:; img-src 'self' data: blob:; connect-src 'self'" } }); });
  await page.goto(Q + 'notuto&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  // version complète dessinée sans carte graphique : plus d'une seconde par image sur GitHub, et Playwright attend plusieurs images avant chaque clic
  const click = async sel => { await page.waitForSelector(sel + ':not([disabled])', { timeout: 60000 }); await page.click(sel, { timeout: 60000 }); await page.waitForTimeout(150); };
  await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
  const ob = await page.waitForFunction(() => window.kenbu3d?.objets && window.kenbu3d.objets !== 'charge' && window.kenbu3d.objets, null, { timeout: 60000 }).then(h => h.jsonValue()).catch(() => 'charge');
  if (ob !== 'ok') note('page sécurisée', 'objets 3D non posés sous la politique de sécurité du jeu publié (' + ob + ')');
  const fg = await page.waitForFunction(() => window.kenbu3d?.figurines && window.kenbu3d.figurines !== 'charge' && window.kenbu3d.figurines, null, { timeout: 60000 }).then(h => h.jsonValue()).catch(() => 'charge');
  if (fg !== 'ok') note('page sécurisée', 'figurines 3D non chargées sous la politique de sécurité du jeu publié (' + fg + ')');
  await page.unrouteAll({ behavior: 'ignoreErrors' }); // une image ou une police encore en route au moment de fermer ne doit pas faire échouer le test
  await ctx.close();
}
await browser.close();
stopServer();
for (const [k, hs] of Object.entries(panelH)) { console.log(k, 'hauteur du panneau de l\'arène :', [...hs].join(', ')); if (hs.size > 1) note(k, 'le panneau de l\'arène change de hauteur : ' + [...hs].join(', ')); }
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR');
process.exit(errors.length ? 1 : 0);
