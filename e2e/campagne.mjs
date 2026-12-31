/* Campagne jouée dans un vrai navigateur (Playwright), en plan 2D et combats réglés d'un coup pour aller vite :
   accueil → composition du clan de campagne → carte → vraie bataille (placement de ton clan, armée ennemie en place, tours joués en cliquant)
   → bilan → camp (achat) → carte avec son sceau → retour à l'accueil → « Reprendre la campagne ». Puis la carte et le camp en 1920, 1366 et dans la plus petite fenêtre acceptée :
   rien ne déborde de l'écran. Captures dans shots/campagne-*.png. */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { serveur, lancerChrome, LEGER, armee, avant05 } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur();
const Q = base + (LEGER ? '?leger&' : '?');
const browser = await lancerChrome(chromium);
const errors = [];
const note = (vp, m) => { errors.push(vp + ' : ' + m); console.log('ERREUR', vp, m); };
const t0 = Date.now();

/** Rien ne dépasse de l'écran (boutons, bandeau, feuille du registre) et aucun texte n'est coupé dans les boutons. */
async function noOverflow(page, name, what) {
  const r = await page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight, root = document.getElementById('campagne'), out = [];
    const scroller = root.querySelector('.sheet');
    root.querySelectorAll('button, .cband, .cart, .leg').forEach(e => {
      const b = e.getBoundingClientRect(); if (!b.width) return;
      const inSheet = scroller && scroller.contains(e) && scroller.scrollHeight > scroller.clientHeight; // dans une petite fenêtre, la feuille défile
      if (b.left < -1 || b.right > vw + 1 || (!inSheet && (b.top < -1 || b.bottom > vh + 1))) out.push((e.className || e.tagName) + ' ' + (e.getAttribute('aria-label') || '') + ' hors écran ' + [b.left, b.top, b.right, b.bottom].map(Math.round));
      if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2) out.push('texte coupé : ' + e.textContent.trim().slice(0, 30));
    });
    return out;
  });
  if (r.length) note(name, what + ' : ' + r.slice(0, 5).join(' ; '));
}

// ---------- une bataille de campagne jouée pour de vrai (plan 2D) ----------
{
  const name = 'campagne-jouee';
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  ctx.setDefaultTimeout(30000);
  const page = await ctx.newPage();
  page.on('pageerror', e => note(name, 'erreur JS ' + e.message));
  await page.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.clear(); localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.ouverture.v1', '1'); localStorage.setItem('kenbu.recit', 'non');
    localStorage.setItem('kenbu.essai', 'plan combats'); localStorage.setItem('kenbu.settings.v1', JSON.stringify({ aiLevel: 'facile' })); } });
  await page.goto(Q + 'seed=11');
  await page.evaluate(() => { window.kenbuFast = true; });
  const btns = await page.evaluate(() => [...document.querySelectorAll('#accueil button')].map(b => b.id).join());
  if (btns !== 'aCamp,aProv,aNew,aDecouvrir,aOpt,aQuit') note(name, 'accueil : boutons ' + btns);
  await page.click('#aCamp'); if (await page.$('[data-add]') || await page.$$eval('.dregles .dopt', l => l.length) !== 2) note(name, 'la première page ne montre pas seulement l\'adversaire et le mode');
  await page.click('[data-cmode="honneur"]'); if (!/chaque défaite compte/.test(await page.textContent('.dregles'))) note(name, 'mode Honneur pas pris'); await page.click('[data-cmode="normal"]'); await page.click('#composer');
  if (!(await page.isVisible('#toCamp'))) note(name, 'pas de fenêtre « Nouvelle campagne »');
  await armee(page, ['cavalier', 'soldat']);
  if (await page.isEnabled('#toCamp')) note(name, '« Partir en campagne » actif sans taishō');
  await armee(page);
  if (!(await page.isEnabled('#toCamp'))) note(name, '« Partir en campagne » inactif avec un taishō et 6 points');
  // « Retour » ramène au mode sans perdre les hommes choisis
  await page.click('#campBack'); if (!await page.isVisible('[data-cmode]')) note(name, '« Retour » ne ramène pas à la première page'); await page.click('#composer'); if (await page.locator('.mdepart [data-part][aria-pressed="true"]').count() !== 3) note(name, 'le clan est perdu en revenant en arrière');
  await page.click('#toCamp');
  await page.waitForSelector('.cmapcv[data-painted]');
  await page.screenshot({ path: 'shots/campagne-jouee-1-carte.png' });
  await noOverflow(page, name, 'carte');
  const c0 = await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; return { n: c.clan.length, lord: c.clan.find(m => m.cid === c.lord)?.type, step: c.step, kits: c.kits, names: c.clan.map(m => m.name) }; });
  if (c0.n !== 3 || c0.lord !== 'roi' || c0.step !== 0 || c0.kits !== 2) note(name, 'campagne mal créée ' + JSON.stringify(c0));
  // marche sur la première province : fenêtre d'arrivée, puis placement de ton clan, armée ennemie déjà en place
  await page.click('.campagne .go');
  await page.waitForSelector('[data-act=arrive]');
  if (!/Bataille en Mikawa/.test(await page.textContent('.campagne .arr .lieu'))) note(name, 'pas de fenêtre d\'arrivée');
  await page.screenshot({ path: 'shots/campagne-jouee-1b-arrivee.png' });
  await noOverflow(page, name, 'arrivée');
  await page.click('[data-act=arrive]');
  await page.waitForSelector('#autoPlace');
  const pl = await page.evaluate(() => { const g = window.kenbuDebug.game; return { phase: g.phase, mine: g.units.filter(u => u.owner === 0).length, foes: g.units.filter(u => u.owner === 1).length, hidden: document.getElementById('campagne').hidden, camp: window.kenbuDebug.campBattle }; });
  if (pl.phase !== 'placement' || pl.mine !== 0 || pl.foes < 2 || !pl.hidden || !pl.camp) note(name, 'bataille de campagne mal lancée ' + JSON.stringify(pl));
  await page.click('#autoPlace'); await page.click('#start');
  const st = await page.evaluate(() => { const g = window.kenbuDebug.game; return { mine: g.units.filter(u => u.owner === 0).map(u => u.name + ':' + u.cid + ':' + (u.kit || 0)), phase: g.phase }; });
  if (st.mine.length !== 3 || st.mine.some(s => /undefined/.test(s)) || st.phase !== 'play') note(name, 'pions de campagne sans leur identité ' + JSON.stringify(st));
  if (!st.mine.some(s => !s.endsWith(':0'))) note(name, 'kits de soin pas portés par le clan ' + JSON.stringify(st));
  // tours joués en cliquant (plan de l'IA pour ton camp), combats réglés d'un coup (`kenbu.essai`)
  let guard = 0, etendard = '';
  while (guard++ < 400) {
    const s = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; return { over: !document.getElementById('campagne').hidden, modal: !document.getElementById('modal').hidden, turn: g.turn, winner: g.winner, end: !!document.getElementById('endTurn') && !document.getElementById('endTurn').disabled }; });
    if (s.over) break;
    if (s.modal) { note(name, 'fenêtre inattendue pendant la bataille'); break; }
    if (s.winner !== null && await page.isVisible('#bFin')) { etendard = await page.textContent('#etendard'); await page.click('#bFin'); continue; } // l'étendard dit le butin avant le bilan (Hervé, 23/12/2026)
    if (s.winner !== null) { await page.waitForTimeout(100); continue; }
    if (s.turn !== 0) { await page.waitForTimeout(80); continue; }
    if (s.end) { await page.click('#endTurn'); continue; }
    const plan = await page.evaluate(() => window.kenbuDebug.S.aiPlan(window.kenbuDebug.game));
    if (!plan.length) { await page.waitForTimeout(80); continue; }
    const p = plan[0];
    await page.click(`#board .unit[data-id="${p.id}"]`, { force: true });
    const foe = await page.evaluate(([q, r]) => { const u = window.kenbuDebug.game.units.find(x => x.q === q && x.r === r && x.owner === 1); return u ? u.id : null; }, [p.q, p.r]);
    await page.click(foe !== null ? `#board .unit[data-id="${foe}"]` : `#board .hex[data-q="${p.q}"][data-r="${p.r}"]`, { force: true });
  }
  if (!(await page.isVisible('[data-act=accept]'))) note(name, 'pas de bilan après la bataille de campagne');
  const led = await page.evaluate(() => [...document.querySelectorAll('.campagne .ledger .ln')].map(l => l.textContent));
  if (!led.some(t => /Butin de la bataille/.test(t)) || !led.some(t => /Trésor du clan/.test(t))) note(name, 'bilan : butin sans liste ni total ' + JSON.stringify(led));
  const dit = t => (String(t).match(/\+(\d+)\s*koku/) || [])[1]; if (!dit(etendard) || dit(etendard) !== dit(led.find(t => /Butin de la bataille/.test(t)))) note(name, `étendard du plateau absent ou faux : « ${etendard} »`);
  if (await page.$('.campagne .card .dice')) note(name, 'bilan : la phrase sur les chances de survie est revenue');
  await page.screenshot({ path: 'shots/campagne-jouee-2-bilan.png', fullPage: true });
  const saved = await page.evaluate(() => localStorage.getItem('kenbu.save.v1'));
  if (saved) note(name, 'une bataille de campagne a écrasé la sauvegarde de partie simple');
  const bil = await page.evaluate(() => ({ cards: document.querySelectorAll('.campagne .card').length, won: /Victoire/.test(document.querySelector('.campagne h1').textContent) }));
  if (bil.cards !== 3) note(name, 'bilan : ' + bil.cards + ' fiches au lieu de 3');
  console.log(name, 'bataille', bil.won ? 'gagnée' : 'perdue', 'en', guard, 'actions');
  if (await page.isVisible('[data-act=retry]')) {
    // mode Normal : on recommence une fois (clan d'avant la bataille), et cette fois on gagne sans la jouer
    await page.click('[data-act=retry]'); await page.waitForSelector('#autoPlace');
    const back = await page.evaluate(() => window.kenbuDebug.campDebug.c.clan.length);
    if (back !== 3) note(name, 'bataille recommencée sans le clan d\'avant : ' + back + ' pions');
    await page.evaluate(() => window.kenbuDebug.campFinish(true, 1));
    await page.waitForSelector('[data-act=accept]');
    if (await page.isVisible('[data-act=retry]')) note(name, 'bouton « Recommencer » après une victoire');
  }
  await page.click('[data-act=accept]');
  const after = await page.evaluate(() => { const c = window.kenbuDebug.campDebug; return { screen: c.screen, step: c.c.step, status: c.c.status, koku: c.c.koku }; });
  if (after.status === 'en_cours') {
    if (after.screen !== 'camp' || after.step !== 1 || after.koku < 8) note(name, 'après le bilan : ' + JSON.stringify(after));
    await page.screenshot({ path: 'shots/campagne-jouee-3-camp.png', fullPage: true });
    await noOverflow(page, name, 'camp');
    // le taishō peut mourir même dans une bataille gagnée : la carte ne s'ouvre qu'une fois son successeur nommé, dans le carnet
    if (await page.evaluate(() => { const { c } = window.kenbuDebug.campDebug; return !c.clan.some(m => m.type === 'roi'); })) {
      if (await page.$('[data-act=map]')) note(name, 'camp sans taishō : on peut partir sans en nommer un');
      console.log(name, 'taishō mort : un survivant est nommé');
      await page.click('.cbfaire [data-act=carnet]'); await page.click('[data-act=nommer]'); await page.click('[data-act=carnetFermer]');
    }
    await page.click('[data-act=map]'); await page.waitForSelector('.cmapcv[data-painted]');
    if (!(await page.$('.campagne img.seal'))) note(name, 'carte : pas de sceau sur la province combattue');
    // le type de la province reste caché sur la carte (suspense), il se découvre dans la fenêtre d'arrivée
    const band = await page.evaluate(() => document.querySelector('.cband .prov').textContent);
    if (!/Terrain/.test(band) || /Bataille|Camp retranché|Sanctuaire|Village|Ennemi|Butin/.test(band)) note(name, 'carte : le type de la province choisie se voit avant d\'y arriver ' + band);
    // retour à l'accueil, puis reprise de la campagne
    await page.click('[data-act=home]');
    const acc = await page.evaluate(() => [...document.querySelectorAll('#accueil button')].map(b => b.id).join());
    if (!/^aCont,/.test(acc)) note(name, 'accueil : pas de « Continuer » ' + acc);
    await page.click('#aCont'); await page.waitForSelector('.cmapcv[data-painted]');
    const re = await page.evaluate(() => window.kenbuDebug.campDebug.c.step);
    if (re !== 1) note(name, 'campagne reprise à la mauvaise étape ' + re);
  } else console.log(name, 'campagne finie dès la 1re bataille :', after.status);
  await ctx.close();
}

// ---------- « Continuer » une campagne sur PC : ancienne carte, bataille interrompue, sauvegarde illisible (Hervé, 22/12/2026 : le bouton ne marchait pas) ----------
{
  const name = 'reprise', ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  ctx.setDefaultTimeout(30000);
  const page = await ctx.newPage(); page.on('pageerror', e => note(name, 'erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  await page.goto(Q + 'seed=4');
  const charger = async c => { await page.evaluate(t => localStorage.setItem('kenbu.campagne.v1', t), JSON.stringify(c)); await page.reload(); };
  const vieille = JSON.parse(readFileSync('tests/fixtures/campagne-ancienne-carte.json', 'utf8'));
  await charger(vieille);
  if (!/sur 6/.test(await page.textContent('#accueil .accbtns'))) note(name, 'accueil : mauvais nombre d\'étapes pour une campagne en 6');
  await page.click('#aCont'); await page.waitForSelector('.cmapcv[data-painted]');
  await page.screenshot({ path: 'shots/campagne-reprise-ancienne.png' }); await noOverflow(page, name, 'carte');
  // bataille interrompue en fermant la page : on la retrouve à son début
  await page.click('.campagne .go'); await page.waitForSelector('[data-act=arrive]'); await page.click('[data-act=arrive]');
  if (await page.evaluate(() => window.kenbuDebug.campBattle)) {
    await page.waitForSelector('#autoPlace'); await page.reload();
    await page.click('#aCont'); await page.waitForSelector('#autoPlace');
    if (!(await page.evaluate(() => window.kenbuDebug.campBattle))) note(name, 'bataille interrompue pas reprise');
  } else note(name, 'la suite de la campagne d\'essai n\'est pas une bataille');
  // sauvegarde illisible : un message à l'accueil, pas un écran vide, et la sauvegarde reste
  await charger({ ...vieille, nodes: vieille.nodes.map(n => ({ ...n, province: 'Nulle part' })), current: undefined });
  await page.click('#aCont');
  if (!(await page.isVisible('.accnote'))) note(name, 'sauvegarde illisible : pas de message à l\'accueil');
  if (!(await page.evaluate(() => localStorage.getItem('kenbu.campagne.v1')))) note(name, 'sauvegarde illisible effacée');
  await page.screenshot({ path: 'shots/campagne-reprise-illisible.png' });
  await ctx.close();
}

// ---------- écrans de la campagne (1920, 1366, plus petite fenêtre acceptée) : rien ne déborde ----------
for (const vp of [{ name: 'campagne-1920', width: 1920, height: 1080 }, { name: 'campagne-1366', width: 1366, height: 768 }, { name: 'campagne-mini', width: 1100, height: 600, mini: true }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  ctx.setDefaultTimeout(30000);
  const page = await ctx.newPage();
  page.on('pageerror', e => note(vp.name, 'erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  await page.goto(Q + 'seed=4');
  await page.click(vp.mini ? '#aCamp' : '#aProv'); // le clan des trois provinces se recrute encore homme par homme
  // la page du départ sur PC : une grande page (Hervé, 22/12/2026), sans champ de bataille visible, sans défilement, quel que soit le nombre de pions
  const page0 = async quoi => { const r = await page.evaluate(() => { const d = document.querySelector('.depart'); if (!d) return 'pas de grande page'; const b = d.getBoundingClientRect();
    if (b.width < innerWidth || b.height < innerHeight || b.left || b.top) return 'la page ne couvre pas l\'écran ' + JSON.stringify(b);
    for (const s of ['.dpage', ...(d.querySelector('.dregles') ? ['.dreg'] : d.querySelector('.dpres') ? ['.dpres'] : ['.cgauche', '.ct'])]) { const e = d.querySelector(s); if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) return s + ' déborde ' + e.scrollHeight + '/' + e.clientHeight + ' ' + e.scrollWidth + '/' + e.clientWidth; }
    const f = d.querySelector('#toCamp,#composer').getBoundingClientRect(); return f.bottom > innerHeight || f.right > innerWidth ? 'bouton hors écran' : ''; }); if (r) note(vp.name, 'départ (' + quoi + ') : ' + r); };
  await page0('réglages'); await page.screenshot({ path: `shots/${vp.name}-depart-reglages.png` }); await page.click('#composer');
  if (!vp.mini) {
    await page0('vide');
    // six places fixes (Hervé, 22/12/2026) : ni les portraits ni la ligne « Recruter » ne changent de taille ou de place selon le nombre de troupes
    // (clan vide, les troupes se présentent à la place des six places : les tuiles se comparent dès la page vide, les places dès le premier pion)
    const places = (sel = '.drec button, .cgrille .cpor') => page.evaluate(sel => [...document.querySelectorAll(sel)].map(e => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(' '); }).join(' | '), sel), tuiles = await places('.drec button'); let repere = '';
    const fixe = async quoi => { if (await places('.drec button') !== tuiles) note(vp.name, 'départ (' + quoi + ') : « Recruter » a bougé depuis la page vide'); const p = await places(); repere ||= p; if (p !== repere) note(vp.name, 'départ (' + quoi + ') : les troupes ou « Recruter » ont bougé : ' + p.split(' | ').map((x, i) => [repere.split(' | ')[i], x]).filter(([a, b]) => a !== b).map(l => l.join(' -> ')).join(', ')); };
    for (let i = 0; i < 6; i++) { await page.click('[data-add="soldat"]'); await page0(`${i + 1} pions`); await fixe(`${i + 1} pions`); }
    if (await page.locator('[data-add]:enabled').count()) note(vp.name, 'départ : on peut encore recruter, clan complet');
    if (!/taishō/.test(await page.textContent('.manque')) || await page.isEnabled('#toCamp')) note(vp.name, 'départ : la raison du bouton grisé manque');
    await page.screenshot({ path: `shots/${vp.name}-depart.png` });
    for (let i = 0; i < 6; i++) await page.click('.cret');
    await page.goto(Q + 'seed=4'); await page.click('#aCamp'); await page.click('#composer');
  }
  await armee(page, ['roi', 'soldat', 'soldat', 'soldat']);
  if (!vp.mini) await page0('clan prêt');
  await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]'); // le départ mène droit à la carte
  await avant05(page); // le camp d'une campagne commencée avant la 0.5 ; celui des dix-huit hommes : dix-huit.mjs
  await page.screenshot({ path: `shots/${vp.name}-depart-carte.png` });
  if (/enquête|trahi|traître/i.test(await page.textContent('.campagne'))) note(vp.name, 'carte : reste de l\'enquête (retirée par Hervé, 22/12/2026)');
  // deux étapes passées (batailles gagnées sans les jouer), pour une carte avec routes et sceaux
  for (let i = 0; i < 2; i++) {
    await page.click('.campagne .go'); await page.waitForSelector('[data-act=arrive],[data-act=sanctNo],[data-act=rencontre]'); // au sanctuaire, la question vient tout de suite (Hervé, 28/12/2026)
    if (i === 0) { await noOverflow(page, vp.name, 'arrivée'); await page.screenshot({ path: `shots/${vp.name}-arrivee.png` }); }
    if (await page.$('[data-act=arrive]')) await page.click('[data-act=arrive]');
    if (await page.evaluate(() => window.kenbuDebug.campBattle)) {
      await page.evaluate(() => window.kenbuDebug.campFinish(true, 1)); await page.waitForSelector('[data-act=accept]');
      if (i === 0) { await noOverflow(page, vp.name, 'bilan'); await page.screenshot({ path: `shots/${vp.name}-bilan.png` }); }
      await page.click('[data-act=accept]');
    }
    else if (await page.$('[data-act=rencontre]')) { await page.click('[data-act=rencontre][data-r]:not([disabled])'); await page.waitForSelector('.cmapcv[data-painted]'); continue; } // sur la route, la question aussi vient tout de suite (31/12/2026)
    else if (await page.$eval('[data-act=sanctYes]', b => !b.disabled).catch(() => false)) { await page.click('[data-act=sanctYes]'); await page.waitForSelector('.cmapcv[data-painted]'); continue; }
    else if (await page.isVisible('[data-act=sanctNo]')) { // passer son chemin ramène droit à la carte, sans seconde fenêtre (Hervé, 24/12/2026)
      await page.click('[data-act=sanctNo]'); await page.waitForSelector('.cmapcv[data-painted]');
      if (await page.$('[data-act=map]')) note(vp.name, 'sanctuaire : une seconde fenêtre après avoir passé son chemin');
      continue;
    }
    if (i === 0) {
      await noOverflow(page, vp.name, 'camp'); await page.screenshot({ path: `shots/${vp.name}-camp.png` }); await page.click('.tcarnet'); await page.waitForSelector('.campement'); await noOverflow(page, vp.name, 'carnet'); await page.screenshot({ path: `shots/${vp.name}-carnet.png` });
      // camp : tout tient sans faire défiler sur PC ; quatre troupes et le kit en tuiles, la raison sur le papier de celles qu'on ne peut pas prendre
      const cp = await page.evaluate(() => { const sh = document.querySelector('.campagne .sheet');
        return { scroll: sh.scrollHeight - sh.clientHeight, bad: [...document.querySelectorAll('.campement .dtuile')].filter(t => { const b = t.querySelector('button'), i = b.querySelector('.px'), n = b.querySelector('span:not(.rank)'); return b.disabled !== !!t.querySelector('.dbulle em') || b.scrollWidth > b.clientWidth + 1 || i.getBoundingClientRect().right > b.getBoundingClientRect().right - 24 || n.scrollWidth > n.clientWidth + 1; }).map(t => t.dataset.tuile), n: document.querySelectorAll('.campement .dtuile').length }; });
      if (!vp.mini && cp.scroll > 2) note(vp.name, `camp : il faut faire défiler (${cp.scroll} px)`);
      // gestes et prix alignés d'une ligne et d'une troupe à l'autre, rien qui se chevauche (Hervé, 23/12/2026)
      await page.evaluate(() => { const d = window.kenbuDebug.campDebug, m = d.c.clan; m[0].wounds = ['bras', 'cicatrice']; m[1].wounds = ['jambe', 'cotes']; d.goto('carnet'); });
      const als = []; for (const i of [0, 1]) { await page.click(`.campement .ho >> nth=${i}`); als.push(await page.evaluate(() => { const g = e => e.getBoundingClientRect(), r = v => Math.round(v), T = [...document.querySelectorAll('.campement .ct')], col = (sel, bord) => [...new Set(T.flatMap(t => [...t.querySelectorAll('.cl ' + sel)].map(e => r(g(t).right - g(e)[bord]))))];
        return { verbes: col('.cg u', 'left'), prix: col('.px', 'right'), mots: T.flatMap(t => [...t.querySelectorAll('.cl')]).filter(l => { const m = l.querySelector('.cm'), b = l.querySelector('.cg'); return m.scrollWidth > m.clientWidth + 1 || b && g(m).right > g(b).left + 1; }).map(l => l.textContent.slice(0, 20)),
          prixCoupe: [...document.querySelectorAll('.campement .px')].filter(p => p.scrollWidth > p.clientWidth + 1).length, plaies: document.querySelectorAll('.campement .plaie').length, koku: /koku/.test(document.querySelector('.lvtete').textContent) && [...document.querySelectorAll('.campement .px')].every(p => !/koku/.test(p.textContent)) }; })); }
      const al = { verbes: new Set(als.flatMap(a => a.verbes)).size, prix: new Set(als.flatMap(a => a.prix)).size, mots: als.flatMap(a => a.mots), prixCoupe: als[0].prixCoupe + als[1].prixCoupe, koku: als.every(a => a.koku) }; if (als.map(a => a.plaies).join() !== '1,2') note(vp.name, 'camp : la fiche ne suit pas l\'homme choisi ' + als.map(a => a.plaies));
      if (al.verbes !== 1 || al.prix !== 1) note(vp.name, 'camp : gestes ou prix mal alignés ' + JSON.stringify(al));
      if (al.mots.length || al.prixCoupe) note(vp.name, 'camp : texte coupé ou sous un bouton ' + JSON.stringify(al));
      if (!al.koku) note(vp.name, 'camp : le mot koku manque en haut, ou reste dans les prix');
      // confier un kit : on voit son porteur, on le donne à une autre troupe
      const porte = () => page.evaluate(() => [...document.querySelectorAll('.campement .ho:not(.libre)')].map(t => !!t.querySelector('.hkit')));
      await page.evaluate(() => { const d = window.kenbuDebug.campDebug; d.c.kits = 1; d.c.porteurs = []; d.goto('carnet'); });
      if (await page.evaluate(() => [...document.querySelectorAll('.campement .kitp')].some(k => k.getBoundingClientRect().right > k.closest('.ct').querySelector('.cinf').getBoundingClientRect().left))) note(vp.name, 'camp : le kit du portrait touche les textes');
      await page.click('.campement .ho >> nth=0'); await page.click('.campement .kitp'); await page.click('.campement .kitp'); if (await page.$('.campement [data-act=giveKit]')) note(vp.name, 'camp : un second clic sur le kit devrait le laisser à son porteur');
      const kp = await porte(); await page.click('.campement [data-act=kitFrom]'); await noOverflow(page, vp.name, 'camp, kit à confier'); await page.screenshot({ path: `shots/${vp.name}-camp-confier.png` });
      await page.click('.campement [data-act=giveKit] >> nth=0'); const kq = await porte();
      if (!kp[0] || kp[1] || kq[0] || !kq[1]) note(vp.name, 'camp : le kit confié ne change pas de porteur ' + JSON.stringify([kp, kq]));
      if (cp.bad.length || cp.n !== 5) note(vp.name, 'camp : tuiles coupées ou sans raison ' + JSON.stringify(cp));
    }
    if (await page.$('[data-act=carnetFermer]')) await page.click('[data-act=carnetFermer]'); await page.click('[data-act=map]'); await page.waitForSelector('.cmapcv[data-painted]');
  }
  await noOverflow(page, vp.name, 'carte');
  // la légende reste au-dessus du bandeau ; la marche du clan est en pointillés, sans cercle autour du choix (Hervé, 21/12/2026)
  if (!vp.mini) {
    const lg = await page.evaluate(() => { const l = document.querySelector('.campagne .leg').getBoundingClientRect(), b = document.querySelector('.cband').getBoundingClientRect();
      const m = document.querySelector('.campagne .r-marche'); return { under: l.bottom > b.top + 1, dash: m ? m.getAttribute('stroke-dasharray') : 'aucune', ring: document.querySelectorAll('.campagne path.r-sel[filter]').length }; });
    if (lg.under) note(vp.name, 'carte : la légende passe sous le bandeau');
    if (!lg.dash) note(vp.name, 'carte : la marche du clan est un trait plein, pas des pointillés');
    if (lg.ring) note(vp.name, 'carte : cercle rouge autour du choix');
  }
  // les provinces dessinées restent au-dessus du bandeau du bas
  const hid = await page.evaluate(() => { const band = document.querySelector('.cband').getBoundingClientRect();
    return [...document.querySelectorAll('.campagne .hit, .campagne img.seal')].filter(e => { const b = e.getBoundingClientRect(); return (b.top + b.bottom) / 2 > band.top; }).length; });
  if (hid) note(vp.name, `carte : ${hid} province(s) cachée(s) sous le bandeau du bas`);
  await page.screenshot({ path: `shots/${vp.name}-carte.png` });
  // chaque province proposée, même au bord de la feuille, garde sa zone à cliquer dans l'écran, aux quatre cinquièmes au moins (Kazusa sortait à droite)
  for (const [de, vers] of [['Suruga', ['Sagami', 'Kazusa', 'Izu']], ['Kazusa', ['Shimotsuke', 'Kōzuke', 'Musashi']], ['Tamba', ['Harima', 'Settsu', 'Kii']], ['Musashi', ['Echigo', 'Etchū', 'Hida']]]) {
    await page.evaluate(([de, vers]) => { const d = window.kenbuDebug.campDebug, c = d.c, n = (id, province, step, kind, next) => ({ id, province, step, kind, next, relief: 'plaine', clan: 'Hayate' });
      c.nodes = [n(0, 'Mikawa', 0, 'bataille', [1]), n(1, de, 1, 'bataille', vers.map((_, i) => i + 2)), ...vers.map((v, i) => n(i + 2, v, 2, 'bataille', [9])), n(9, 'Ōmi', 3, 'chateau', [])];
      c.path = [0, 1]; c.step = 2; c.results = { 0: 'victoire', 1: 'victoire' }; c.current = undefined; c.rest = undefined; c.scout = false; d.goto('carte'); }, [de, vers]);
    const coupe = await page.evaluate(() => [...document.querySelectorAll('.campagne .hit')].filter(e => { const b = e.getBoundingClientRect(), l = Math.min(b.right, innerWidth) - Math.max(b.left, 0), h = Math.min(b.bottom, innerHeight) - Math.max(b.top, 0); return l * h < 0.8 * b.width * b.height; }).map(e => e.getAttribute('aria-label')));
    if (coupe.length) note(vp.name, `carte depuis ${de} : zone à cliquer coupée par le bord (${coupe.join()})`);
  }
  // PC : les 21 provinces (Tōtōmi, année 2, depuis le 29/12/2026) de la carte à la fois ; aucun nom ni lieu caché par le rouleau, la légende ou le bandeau
  if (!vp.mini) {
    await page.evaluate(() => {
      const d = window.kenbuDebug.campDebug, c = d.c, P = [...d.provinces.filter(p => p !== 'Ōmi'), 'Ōmi'], K = ['bataille', 'village', 'elite', 'sanctuaire'];
      c.nodes = P.map((province, i) => ({ id: i, step: Math.min(7, i), kind: i === P.length - 1 ? 'chateau' : K[i % 4], province, relief: 'plaine', next: i < P.length - 1 ? [i + 1] : [], clan: 'Hayate' }));
      c.path = P.slice(0, -1).map((_, i) => i); c.results = Object.fromEntries(c.path.map(i => [i, i % 4 ? 'halte' : 'victoire'])); c.step = 7; c.current = undefined;
      c.log.push('Etchū : victoire, +18 koku', 'Tamba : victoire, +16 koku', 'Settsu : sanctuaire', 'Une rumeur te révèle l\'armée ennemie de la prochaine bataille et la route au-delà.');
      d.goto('carte');
    });
    await page.waitForSelector('.cmapcv[data-painted]');
    const cov = await page.evaluate(() => { const box = e => e.getBoundingClientRect(), over = ['.cart', '.leg', '.cband'].map(s => [s, box(document.querySelector('.campagne ' + s))]);
      const pts = [...document.querySelectorAll('.campagne .lb,.campagne .nomsel b')].map(t => { const b = box(t); return [t.textContent, b.left, b.right, b.top, b.bottom]; });
      return { n: pts.length, bad: pts.flatMap(([n, l, r, t, b]) => over.filter(([, o]) => r > o.left && l < o.right && b > o.top && t < o.bottom).map(([s]) => n + ' sous ' + s)) }; });
    if (cov.n !== 21) note(vp.name, `carte : ${cov.n} provinces dessinées au lieu de 21`);
    if (cov.bad.length) note(vp.name, 'carte : ' + cov.bad.join(', '));
    await page.screenshot({ path: `shots/${vp.name}-carte-complete.png` });
  }
  if (!vp.mini) { // arrivée la plus chargée (objectif, grande armée) : le bouton du bas se voit sans défiler
    const cache = await page.evaluate(() => {
      const d = window.kenbuDebug.campDebug, c = d.c, at = k => c.nodes.find(n => n.step === k);
      c.path = [0, 1, 2].map(k => at(k).id); Object.assign(at(2), { kind: 'bataille', goal: 'col', clan: 'Hayate' });
      d.goto('arrivee'); const f = document.querySelector('.campagne .sheet'); return f.scrollHeight - f.clientHeight;
    });
    await page.screenshot({ path: `shots/${vp.name}-arrivee-pleine.png` });
    if (cache > 1) note(vp.name, `arrivée : ${cache} px cachés, il faut défiler`);
    // l'indication la plus longue (Echizen) : sous le nom sur la carte, sur la ligne du lieu à l'arrivée, sans rien couper (Hervé, 26/12/2026)
    const ind = await page.evaluate(() => {
      const d = window.kenbuDebug.campDebug, c = d.c, at = k => c.nodes.find(n => n.step === k), lire = s => { const e = document.querySelector(s); return e && { t: e.textContent, lignes: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), px: parseFloat(getComputedStyle(e).fontSize) }; };
      Object.assign(at(2), { province: 'Echizen' }); d.goto('arrivee'); return lire('.campagne .chef .lieu .repere');
    });
    await page.screenshot({ path: `shots/${vp.name}-arrivee-indication.png` });
    if (!ind || !/^près de la vallée fortifiée/.test(ind.t) || ind.lignes !== 1 || ind.px < 15) note(vp.name, 'arrivée : indication de la province absente ou coupée ' + JSON.stringify(ind));
    // au château, la phrase du lieu est la plus longue : elle ne serre pas les kanji (bug trouvé par fenetres.mjs, 26/12/2026)
    const serre = await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(x => x.step === 2), k = n.kind, p = n.province; Object.assign(n, { kind: 'chateau', province: 'Ōmi' }); d.goto('arrivee');
      const l = document.querySelector('.campagne .chef .lieu'), r = [...l.querySelectorAll('.kj')].some(e => e.scrollWidth > e.clientWidth + 1) || l.getBoundingClientRect().height > 30; Object.assign(n, { kind: k, province: p }); return r; });
    if (serre) note(vp.name, 'arrivée au château : la ligne du lieu est serrée ou passe à la ligne');
    await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.path = c.path.slice(0, 2); c.step = 2; c.current = undefined; c.rest = undefined; const n = c.nodes.find(x => x.step === 2); c.nodes.find(x => x.id === c.path[1]).next = [n.id]; d.goto('carte'); });
    const sur = await page.evaluate(() => { const e = document.querySelector('.cband .prov .repere'), b = document.querySelector('.cband').getBoundingClientRect(), p = document.querySelector('.cband .prov').getBoundingClientRect(); return { t: e?.textContent, dehors: p.bottom > innerHeight + 1 || p.top < b.top - 1 }; });
    await page.screenshot({ path: `shots/${vp.name}-carte-indication.png` });
    if (!/^Près de la vallée fortifiée/.test(sur.t || '') || sur.dehors) note(vp.name, 'carte : indication de la province absente ou hors du bandeau ' + JSON.stringify(sur));
  }
  await ctx.close();
}

// ---------- batailles à objectif sur PC, en relief : rouleau, étendard, cases marquées, progression, bilan ----------
const objectif = async ([kind, [width, height]]) => {
  const name = `objectif-${kind}-${width}`, ctx = await browser.newContext({ viewport: { width, height } });
  ctx.setDefaultTimeout(process.env.CI ? 120000 : 60000);
  const page = await ctx.newPage(); page.on('pageerror', e => note(name, 'erreur JS ' + e.message));
  await page.addInitScript(() => localStorage.setItem('kenbu.tuto.v1', '1'));
  await page.goto(Q + 'seed=4'); await page.evaluate(() => { window.kenbuFast = true; });
  await page.click('#aCamp'); await page.click('#composer'); await armee(page, ['roi', 'soldat', 'soldat', 'soldat']);
  await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  await page.evaluate(k => { window.kenbuDebug.campDebug.c.nodes[0].goal = k; }, kind);
  await page.click('.campagne .go'); await page.waitForSelector('[data-act=arrive]');
  const arr = await page.textContent('.campagne .arr');
  if (/objectif|Tenir le col|Escorte/i.test(arr)) note(name, 'arrivée : l\'objectif ne s\'y lit plus, il est sur le plateau (Hervé, 26/12/2026)');
  await noOverflow(page, name, 'arrivée');
  await page.click('[data-act=arrive]');
  // pendant le placement, le rouleau s'ouvre en grand : consigne sur le papier, aucune case où poser un homme dessous (choix A d'Hervé, 26/12/2026)
  await page.waitForFunction(() => window.kenbu3d && window.kenbu3d.goal3d().etendard); await page.waitForTimeout(700);
  const gr = await page.evaluate(() => { const d = window.kenbuDebug, q = s => document.querySelector(s), p = q('#objectif .opap').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(q('#objectif .otx'));
    // 28 px : le papier dessiné est plus étroit que le fond (Hervé, 26/12/2026)
    const marge = Math.min(...[...r.getClientRects()].filter(x => x.width).map(x => Math.min(x.left - p.left - 26, p.right - x.right - 26, x.top - p.top, p.bottom - x.bottom)));
    const o = q('#objectif').getBoundingClientRect(), sous = [...d.S.CELLS].filter(c => d.S.zoneOf(c.q, c.r) === 0).map(c => window.kenbu3d.screenOf(c.q, c.r)).filter(s => s.x < p.right + 12 && s.x > o.left && s.y < p.bottom + 12 && s.y > o.top).length;
    return { grand: q('#objectif').classList.contains('grand'), t: q('#objectif .oe').textContent, w: o.width, marge, sous, px: parseFloat(getComputedStyle(q('#objectif .oe')).fontSize), aide: q('#objectif .btip').textContent }; });
  if (!gr.grand || gr.w < 330 || gr.marge < 2 || gr.sous || gr.px < 15 || !(kind === 'col' ? /pendant 6 tours/ : /bord opposé/).test(gr.t) || !/Vaincre toute l'armée.*5 koku/.test(gr.aide)) note(name, 'rouleau ouvert en grand ' + JSON.stringify(gr));
  await page.screenshot({ path: `shots/${name}-placement.png` });
  await page.click('#autoPlace');
  // il rapetisse en 0,45 s, bien plus sur une machine lente : on attend sa petite taille au lieu de compter le temps (26/12/2026)
  await page.waitForFunction(() => document.querySelector('#objectif').getBoundingClientRect().width <= 230).catch(() => note(name, 'le rouleau ne reprend pas sa petite taille'));
  await page.waitForFunction(() => window.kenbu3d && window.kenbu3d.goal3d().etendard);
  const v = await page.evaluate(() => { const d = window.kenbuDebug, b = e => document.querySelector(e).getBoundingClientRect(), o = b('#objectif'), t = b('#objectif .otx');
    return { cells: window.kenbu3d.goal3d().cells, w: o.width, cut: [...document.querySelectorAll('#objectif .otx > div')].filter(e => { const r = e.getBoundingClientRect(); return r.left < t.left - 1 || r.right > t.right + 1 || r.top < t.top - 1 || r.bottom > t.bottom + 1; }).map(e => e.textContent), pions: d.game.units.filter(u => { const s = window.kenbu3d.screenOfUnit(u.id), i = b('#objectif .opap'); return s && s.x > i.left - 14 && s.x < i.right + 24 && s.y > i.top - 10 && s.y < i.bottom + 20; }).map(u => u.name), under: ['#menu', '#help'].filter(s => { const r = b(s); return r.bottom > o.top + 30 && r.right > o.left && r.top < o.bottom; }) }; });
  if (v.cells !== (kind === 'col' ? 2 : 7)) note(name, 'cases marquées : ' + v.cells);
  if (v.w < 200 || v.cut.length || v.under.length || v.pions.length) note(name, 'rouleau mal posé ' + JSON.stringify(v));
  // le texte reste sur le papier, quelle que soit la phrase (Hervé, 23/12/2026 : il dépassait parfois)
  const deborde = await page.evaluate(k => { const e = document.querySelector('#objectif .oe'), garde = e.textContent, out = [];
    for (const t of k === 'col' ? ['Le col est à toi', 'Une seule case suffit'] : ['Encore 8 cases', 'Masamune est arrivé au bord', 'Ton taishō est tombé : bats l\'ennemi']) {
      e.textContent = t; const p = document.querySelector('#objectif .opap').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(document.querySelector('#objectif .otx'));
      const b = [...r.getClientRects()].filter(x => x.width); // au moins 8 px de papier à gauche et à droite (Hervé, 26/12/2026 : la phrase touchait les bords), 1 px en haut et en bas
      const m = Math.min(...b.map(x => Math.min(x.left - p.left - 7, p.right - x.right - 7, x.top - p.top, p.bottom - x.bottom))); if (m < 1) out.push(t + ' : ' + m.toFixed(1)); }
    e.textContent = garde; return out; }, kind);
  if (deborde.length) note(name, 'le texte du rouleau dépasse du papier : ' + deborde.join(' ; '));
  // on remplit l'objectif puis on finit le tour comme le ferait le joueur
  await page.evaluate(k => { const d = window.kenbuDebug, o = d.game.objective, me = d.game.units.filter(u => u.owner === 0), at = (u, c) => { [u.q, u.r] = c.split(',').map(Number); };
    d.game.units = d.game.units.filter(u => u.owner === 0 || !o.cells.includes(u.q + ',' + u.r));
    if (k === 'col') { at(me[0], o.cells[0]); at(me[1], o.cells[1]); o.done = 3; } else at(me.find(u => u.cid === o.lord), o.cells[3]); d.render(); }, kind);
  if (kind === 'col' && (await page.$$('#objectif .odots i.d')).length !== 3) note(name, 'rouleau : tours tenus mal comptés');
  await page.evaluate(() => { const d = window.kenbuDebug; d.game.turn = 0; });
  await page.screenshot({ path: `shots/${name}.png` });
  if (kind === 'col') { // on finit le tour sans bouger : sandales et sceau ensemble ; puis seul survivant, une case suffit (Hervé, 25/12/2026)
    await page.evaluate(() => { const g = window.kenbuDebug.game; g.phase = 'play'; g.turn = 0; g.movesLeft = 3; window.kenbuDebug.render(); });
    const b = await page.evaluate(() => { const r = e => document.querySelector(e)?.getBoundingClientRect(), d = r('#actionbar .dots'), s = r('#endTurn'); return { on: document.querySelectorAll('#actionbar .dots i.step.on').length, ok: !!d && !!s && d.right < s.left && d.bottom <= innerHeight }; });
    if (b.on !== 3 || !b.ok) note(name, 'finir le tour sans bouger : bandeau ' + JSON.stringify(b));
    await page.screenshot({ path: `shots/${name}-libre.png` });
    await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, o = g.objective, u = g.units.find(x => x.owner === 0); g.units = g.units.filter(x => x.owner === 1 || x === u); [u.q, u.r] = [-3, 0]; d.render(); });
    if (!/Une seule case suffit/.test(await page.textContent('#objectif .oe'))) note(name, 'rouleau : seul survivant pas annoncé');
    await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, u = g.units.find(x => x.owner === 0); [u.q, u.r] = g.objective.cells[0].split(',').map(Number); d.render(); });
    if (!/Le col est à toi/.test(await page.textContent('#objectif .oe'))) note(name, 'rouleau : une case ne suffit pas au dernier guerrier');
    await page.screenshot({ path: `shots/${name}-seul.png` });
    await page.click('#endTurn'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 1 || window.kenbuDebug.game.turnCount > 0);
  }
  if (kind === 'escorte') { // fin du tour : le taishō est au bord, la bataille est gagnée
    await page.evaluate(() => { const g = window.kenbuDebug.game; g.phase = 'play'; g.turn = 0; g.movesLeft = 0; window.kenbuDebug.render(); });
    await page.click('#endTurn'); await page.click('#bFin'); await page.waitForSelector('[data-act=accept]');
    const led = await page.textContent('.campagne .ledger'); if (!/Objectif rempli : escorte/.test(led)) note(name, 'bilan : objectif rempli absent ' + led);
    await noOverflow(page, name, 'bilan');
  }
  await ctx.close();
};
// l'un après l'autre : quatre plateaux en relief à la fois étouffent la machine de GitHub (22/12/2026), et depuis le 24/12/2026 la version allégée aussi
const essais = ['col', 'escorte'].flatMap(k => [[1920, 1080], [1366, 768]].map(t => [k, t]));
for (const e of essais) await objectif(e);

await browser.close(); stop();
console.log(`campagne : ${((Date.now() - t0) / 1000).toFixed(0)} s, ${errors.length ? errors.length + ' erreur(s)' : 'aucune erreur'}`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
process.exit(0);
