/* Menu principal sur PC (version A, Hervé, 22/12/2026) : le casque ou Échap posent le menu par-dessus la partie, qui s'arrête et reprend exactement
   au même point, même pendant le tour de l'adversaire ou en plein combat ; caméra inversée et vitesse gardées ; mise en page. Photos : shots/menu-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';
mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), bugs = [], T = process.env.CI ? 120000 : 45000;
const note = (ou, quoi) => { bugs.push(`${ou} : ${quoi}`); console.log('✗', ou, ':', quoi); };

const ouvrir = async (taille, essai, reglages = {}) => {
  const page = await nav.newPage({ viewport: taille }); page.setDefaultTimeout(T); page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
  await page.addInitScript(([e, r]) => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', e); if (!localStorage.getItem('kenbu.settings.v1')) localStorage.setItem('kenbu.settings.v1', JSON.stringify(r)); }, [essai, reglages]);
  await page.goto(base + '?leger&seed=5'); return page;
};
const etat = page => page.evaluate(() => { const d = window.kenbuDebug, A = d.arena?.A; return JSON.stringify([d.game.turn, d.game.turnCount, d.game.units.map(u => [u.id, u.q, u.r, u.hp]), A && [A.active, A.fighters?.map(f => [f.id, f.x, f.y, f.hp])]]); });
const ids = page => page.evaluate(() => [...document.querySelectorAll('#accueil button')].map(b => b.id).join());
const commencer = async page => { await page.click('#aNew'); await page.click('#composer'); await page.click('#randClan'); await page.click('#toPlace'); await page.click('#autoPlace'); };

/** Mise en page de l'accueil, de « Découvrir » ou d'une liste de parties : tout à l'écran, rien de coupé ni de superposé, bonne police, et le bon nombre de sceaux. */
const range = async (page, nom, sceaux) => {
  await page.mouse.move(5, 5); await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const b = [...document.querySelectorAll('#accueil button')], q = e => e.getBoundingClientRect(), qui = e => e.id || e.title || e.textContent, t = [...document.querySelectorAll('#accueil :is(button,small,.accou,.accname,.accsub,.acctit,.lparties h2,.ltx b,.ltx span,.lgo em)')].filter(e => e.offsetHeight);
    const croise = (x, y) => q(x).left < q(y).right - 1 && q(y).left < q(x).right - 1 && q(x).top < q(y).bottom - 1 && q(y).top < q(x).bottom - 1, haut = q(document.querySelector('.accname')).bottom;
    return { dehors: b.filter(e => q(e).bottom > innerHeight - 4 || q(e).top < haut).map(qui), coupes: t.filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(qui), chevauche: b.filter((e, i) => b.some((f, j) => j > i && croise(e, f))).map(qui),
      petits: t.filter(e => parseFloat(getComputedStyle(e).fontSize) < 15 || !/^"?Faustina/.test(getComputedStyle(e).fontFamily)).map(qui), sceaux: b.filter(e => /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length }; });
  for (const k of ['dehors', 'coupes', 'chevauche', 'petits']) if (r[k].length) note(nom, k + ' : ' + r[k].join(', ')); if (r.sceaux !== sceaux) note(nom, `${r.sceaux} sceau(x) au lieu de ${sceaux}`);
};
const texte = (page, s) => page.evaluate(s => document.querySelector(s)?.textContent || '', s), actif = page => page.evaluate(() => document.activeElement.id || document.activeElement.className);
for (const [width, height] of [[1920, 1080], [1366, 768], [1120, 640], [1100, 600]]) { // mise en page de l'accueil, dans tous ses états
  const nom = 'menu-' + width, page = await ouvrir({ width, height }, 'plan');
  await page.evaluate(() => { window.kenbuFast = true; }); if (await ids(page) !== 'aCamp,aProv,aNew,aDecouvrir,aOpt,aQuit') note(nom, 'entrées au premier lancement : ' + await ids(page));
  await page.waitForFunction(() => [...document.querySelectorAll('#accueil img')].every(i => i.complete)); await range(page, nom + ' premier lancement', 0); await page.screenshot({ path: `shots/${nom}-premier.png` });
  // une campagne commencée, puis une partie en cours
  await page.click('#aCamp'); await page.click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await page.click(`[data-add="${t}"]`); await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  await page.keyboard.press('Escape'); if (!await page.isVisible('#accueil') || !/^aCont,aCamp,/.test(await ids(page))) note(nom, 'Échap sur la carte ne ramène pas à l\'accueil ' + await ids(page));
  await commencer(page); await page.click('#start'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar'));
  const avant = await etat(page); await page.evaluate(() => { window.kenbuPC = { quitter() { window.quitte = 1; }, plein(v) { window.pl = v; }, estPlein: () => !!window.pl }; });
  await page.click('#menu'); if (await ids(page) !== 'aBack,aCamp,aProv,aNew,aDecouvrir,aOpt,aQuit') note(nom, 'entrées en pleine partie : ' + await ids(page));
  await page.waitForFunction(() => [...document.querySelectorAll('#accueil img')].every(i => i.complete)); await range(page, nom, 1); await page.screenshot({ path: `shots/${nom}.png` });
  // « Découvrir » se déplie à la place du menu, sans fenêtre (choix D d'Hervé, 26/12/2026) ; « Retour » et Échap y ramènent, Échap ne quitte pas le menu
  const y = () => page.evaluate(() => document.querySelector('#accueil .accbtns').getBoundingClientRect().top), haut = await y();
  await page.click('#aDecouvrir'); if (await ids(page) !== 'aHelp,aClans,aIntro,aRetour' || await page.isVisible('#modal') || Math.abs(await y() - haut) > 1) note(nom, '« Découvrir » ne se déplie pas sur place : ' + await ids(page));
  await range(page, nom + ' découvrir', 0); await page.screenshot({ path: `shots/${nom}-decouvrir.png` });
  await page.click('#aRetour'); if (!/^aBack,.*aDecouvrir/.test(await ids(page))) note(nom, '« Retour » ne ramène pas au menu');
  await page.focus('#aDecouvrir'); await page.keyboard.press('Enter'); if (await actif(page) !== 'aHelp') note(nom, 'au clavier, « Découvrir » ne donne pas la main à sa première ligne');
  await page.click('#aHelp'); await page.keyboard.press('Escape'); if (!/^aHelp/.test(await ids(page)) || await page.isVisible('#modal')) note(nom, 'fermer les règles ne ramène pas à « Découvrir »');
  await page.keyboard.press('Escape'); if (!await page.isVisible('#accueil') || await actif(page) !== 'aDecouvrir') note(nom, 'Échap dans « Découvrir » ne ramène pas au menu');
  await page.click('#aQuit'); if (!await page.evaluate(() => window.quitte)) note(nom, '« Quitter » ne ferme pas le jeu');
  // sur le web, une page ne peut pas se fermer : une fenêtre le dit et ramène au menu, sans toucher à la partie
  await page.evaluate(() => { window.pont = window.kenbuPC; delete window.kenbuPC; window.close = () => {}; }); await page.click('#aQuit'); if (!/enregistrée[^]*fermer cette page/.test(await page.textContent('#modal'))) note(nom, '« Quitter » sur le web ne dit rien'); await page.screenshot({ path: `shots/${nom}-quitter.png` });
  await page.click('#setDone'); if (!await page.isVisible('#accueil')) note(nom, 'retour au menu après « Quitter »'); await page.evaluate(() => { window.kenbuPC = window.pont; });
  // le menu couvre tout : ses touches ne jouent pas la partie cachée dessous
  await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Enter'); await page.keyboard.press('Backspace');
  await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); await page.click('[data-regle="plein:oui"]'); if (!await page.evaluate(() => window.pl)) note(nom, 'plein écran sans effet');
  await page.keyboard.press('Escape'); if (await page.isVisible('#modal') || !await page.isVisible('#accueil')) note(nom, 'Échap dans Options doit revenir au menu');
  await page.keyboard.press('Escape'); if (await page.isVisible('#accueil') || await etat(page) !== avant) note(nom, 'Échap dans le menu ne ramène pas exactement à la partie');
  // la tuile du jeu en pause : sa partie est « en ce moment », et un clic y ramène exactement
  await page.keyboard.press('Escape'); await page.click('#aNew'); if (!/en ce moment/.test(await texte(page, '.lparties'))) note(nom, 'la partie en pause n\'est pas signalée ' + await texte(page, '.lparties'));
  await range(page, nom + ' liste rapide', 0); await page.screenshot({ path: `shots/${nom}-rapide.png` }); await page.click('.lgo'); if (await page.isVisible('#accueil') || await etat(page) !== avant) note(nom, 'cliquer sur la partie en pause ne ramène pas exactement à elle');
  // une autre partie : l'ancienne se reprend toujours, tant que la nouvelle n'a pas commencé
  await page.keyboard.press('Escape'); await page.click('#aNew'); await page.click('#aNeuf'); if (!await page.isVisible('#composer')) note(nom, '« Nouvelle bataille » ne mène pas à la composition du clan');
  await page.keyboard.press('Escape'); if (!/^aCont,/.test(await ids(page)) || !/^Bataille rapide, tour/.test(await texte(page, '#aCont + .accou'))) note(nom, 'la partie laissée n\'est plus proposée ' + await texte(page, '.accbtns'));
  // trois campagnes, la dernière jouée en haut : plus de place pour une quatrième
  await page.evaluate(() => { const k = 'kenbu.campagne.v1', c = JSON.parse(localStorage.getItem(k)), J = 864e5; [[2, 3], [3, 7]].forEach(([n, etape]) => { const b = { ...c, step: etape, path: [c.nodes.find(x => x.step === etape).id], cle: n, date: Date.now() - n * J, mode: 'honneur', annee: 2, annees: [{ annee: 1, gagnee: true, rival: 'Kurogane' }] }; localStorage.setItem(k + '.' + n, JSON.stringify(b)); }); });
  await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); await page.waitForFunction(() => [...document.querySelectorAll('#accueil img')].every(i => i.complete)); await range(page, nom + ' tout plein', 1); await page.screenshot({ path: `shots/${nom}-plein.png` });
  { const t = await page.$$eval('.tuile b', l => l.map(b => b.getBoundingClientRect().top)); if (Math.max(...t) - Math.min(...t) > 1) note(nom, 'titres des tuiles décalés : ' + t.join(', ')); }
  if (!/Trois parties en cours/.test(await texte(page, '#aCamp'))) note(nom, 'tuile Campagne : ' + await texte(page, '#aCamp'));
  await page.focus('#aCamp'); await page.keyboard.press('Enter'); if (!/lgo/.test(await actif(page))) note(nom, 'au clavier, la liste ne donne pas la main à sa première partie');
  await range(page, nom + ' liste pleine', 0); const rangs = () => page.evaluate(() => [...document.querySelectorAll('[data-partie]')].map(e => e.dataset.partie).join()); if (await rangs() !== '0,1,2' || await page.isEnabled('#aNeuf') || !/efface-en une/.test(await texte(page, '.lparties'))) note(nom, 'liste pleine : ' + await rangs() + ' ' + await texte(page, '.lparties'));
  // effacer demande toujours confirmation ; « Garder » et Échap ne touchent à rien
  const cles = () => page.evaluate(() => Object.keys(localStorage).filter(k => /^kenbu\.campagne/.test(k)).sort().join()), trois = await cles();
  await page.click('[data-efface="1"]'); await range(page, nom + ' effacer', 0); await page.screenshot({ path: `shots/${nom}-effacer.png` }); await page.click('[data-non]'); await page.click('[data-efface="1"]'); await page.keyboard.press('Escape'); if (await cles() !== trois || await rangs() !== '0,1,2') note(nom, 'une partie disparaît sans confirmation');
  await page.click('[data-efface="1"]'); await page.click('[data-oui]'); if (await rangs() !== '0,2' || await cles() !== 'kenbu.campagne.v1,kenbu.campagne.v1.3' || !await page.isEnabled('#aNeuf')) note(nom, 'effacer : ' + await rangs() + ' ' + await cles());
  await page.keyboard.press('Escape'); if (await actif(page) !== 'aCamp') note(nom, 'Échap ne ramène pas à la tuile'); await page.keyboard.press('Escape'); if (!await page.isVisible('#accueil')) note(nom, 'Échap quitte l\'accueil sans partie en pause');
  await page.click('#aCont'); if (await etat(page) !== avant) note(nom, 'la partie laissée ne se reprend pas'); await page.close();
}
{ // trois vraies campagnes, menées l'une après l'autre : chacune garde sa place, « Continuer » suit la dernière jouée, et effacer celle qui est en pause l'arrête
  const page = await ouvrir({ width: 1366, height: 768 }, 'plan'), nom = 'trois campagnes'; await page.evaluate(() => { window.kenbuFast = true; });
  const graines = () => page.evaluate(() => ['', '.2', '.3'].map(k => { const c = JSON.parse(localStorage.getItem('kenbu.campagne.v1' + k) || 'null'); return c && [c.cle, c.clan.length, !!c.current].join(':'); }));
  for (const n of [1, 2, 3]) { await page.click('#aCamp'); if (n > 1) await page.click('#aNeuf'); await page.click('#composer'); await page.click('[data-add="roi"]'); for (let i = 1; i < n; i++) await page.click('[data-add="soldat"]'); await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]'); await page.keyboard.press('Escape'); }
  const g = await graines(); if (g.map(x => x?.split(':')[1]).join() !== '1,2,3') note(nom, 'mal rangées : ' + g);
  await page.click('#aCamp'); await page.click('[data-partie="0"]'); await page.waitForSelector('.cmapcv[data-painted]'); await page.click('.campagne .go'); await page.waitForSelector('[data-act=arrive]'); await page.click('[data-act=arrive]'); await page.waitForSelector('#autoPlace');
  if ((await graines()).slice(1).join() !== g.slice(1).join()) note(nom, 'jouer l\'une change les autres'); await page.keyboard.press('Escape'); if (!/^Campagne, placement/.test(await texte(page, '#aBack + .accou'))) note(nom, 'pause mal annoncée : ' + await texte(page, '.accbtns'));
  await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); await page.click('#aCont'); await page.waitForSelector('#autoPlace'); await page.keyboard.press('Escape'); await page.click('#aCamp'); if (!/en ce moment/.test(await texte(page, '.lpartie'))) note(nom, 'la campagne en pause n\'est pas en tête');
  await page.click('[data-efface="0"]'); await page.click('[data-oui]'); if ((await graines()).join() !== ',' + g.slice(1).join() || await page.evaluate(() => window.kenbuDebug.campBattle)) note(nom, 'effacer celle en pause : ' + await graines());
  await page.keyboard.press('Escape'); if (!/^aCont,/.test(await ids(page))) note(nom, 'reste « Reprendre » après avoir effacé la partie en pause : ' + await ids(page));
  await page.click('#aCont'); await page.waitForSelector('.cmapcv[data-painted]'); if (await page.evaluate(() => window.kenbuDebug.campDebug.c.clan.length) !== 3) note(nom, '« Continuer » ne prend pas la dernière jouée'); await page.close();
}

{ // à vitesse réelle : le menu arrête l'adversaire, sur le plateau puis dans l'arène
  const page = await ouvrir({ width: 1366, height: 768 }, 'plan'), pause = async ou => {
    await page.keyboard.press('Escape'); const a = await etat(page); await page.waitForTimeout(2600); if (await etat(page) !== a) note(ou, 'l\'adversaire joue pendant que le menu est ouvert');
    await page.keyboard.press('Escape'); await page.waitForFunction(a => { const d = window.kenbuDebug, A = d.arena?.A; return JSON.stringify([d.game.turn, d.game.turnCount, d.game.units.map(u => [u.id, u.q, u.r, u.hp]), A && [A.active, A.fighters?.map(f => [f.id, f.x, f.y, f.hp])]]) !== a; }, a, { timeout: 15000 }).catch(() => note(ou, 'l\'adversaire ne reprend pas au retour'));
  };
  await commencer(page); await page.evaluate(() => { window.kenbuFast = true; document.getElementById('start').click(); }); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0);
  await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; for (const u of g.units.filter(x => x.owner === 0)) for (let k = 0; k < 9 && g.movesLeft > 0; k++) { const c = [...d.S.reachable(g, u).values()].find(x => !x.attack && x.cost > 0); if (!c) break; d.S.move(g, u.id, c.q, c.r); } d.render(); window.kenbuFast = false; });
  if (await page.evaluate(() => window.kenbuDebug.game.movesLeft) === 0) { await page.click('#endTurn'); await pause('plateau'); } else note('plateau', 'mise en place impossible');
  // partie quittée pendant que l'adversaire joue : rien de l'ancienne ne continue dans la nouvelle
  await page.keyboard.press('Escape'); await page.click('#aNew'); await page.click('#aNeuf'); await page.waitForTimeout(2500); if (await page.evaluate(() => window.kenbuDebug.game.phase !== 'setup' || !!window.kenbuDebug.arena)) note('nouvelle partie', 'l\'ancienne continue dessous');
  // menu ouvert en plein combat, joué en automatique
  await page.click('#composer'); await page.click('#randClan'); await page.click('#toPlace'); await page.click('#autoPlace'); await page.evaluate(() => { window.kenbuFast = true; document.getElementById('start').click(); }); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar').offsetHeight);
  await page.evaluate(() => { window.kenbuFast = false; window.kenbuDebug.arenaTest('plaine'); }); await page.waitForSelector('#aAuto'); await page.click('#aAuto'); await page.waitForTimeout(700);
  await page.keyboard.press('Escape'); if (!/combat en cours/.test(await page.textContent('#accueil'))) note('arène', 'le menu ne dit pas qu\'un combat est en cours'); await page.keyboard.press('Escape'); await pause('arène'); await page.close();
}
{ // caméra : sens inversé et vitesse, gardés après rechargement ; touches repérées par leur place (A sur un clavier français)
  // anciens réglages « Plan simple » et « Automatiques », retirés le 27/12/2026 : le relief s'affiche quand même
  const page = await ouvrir({ width: 1366, height: 768 }, '', { combatMode: 'auto', viewMode: '2d' }); await page.evaluate(() => { window.kenbuFast = true; }); await commencer(page); await page.waitForFunction(() => window.kenbu3d && document.querySelector('#board3d').getBoundingClientRect().width > 0);
  await page.evaluate(() => { window.vus = []; const v = window.kenbu3d, o = v.orbit.bind(v); v.orbit = (a, b) => { window.vus.push([Math.sign(a), Math.sign(b), Math.abs(a) + Math.abs(b)]); o(a, b); }; });
  const geste = async () => { await page.evaluate(() => { window.vus = []; document.activeElement?.blur(); }); await page.mouse.move(700, 300); await page.mouse.down({ button: 'right' }); await page.mouse.move(740, 300); await page.mouse.up({ button: 'right' });
    await page.keyboard.down('Control'); await page.mouse.wheel(0, -100); await page.keyboard.up('Control'); await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', code: 'KeyQ' }))); await page.waitForTimeout(100); return page.evaluate(() => window.vus); };
  const a = await geste(); await page.keyboard.press('Escape'); await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); for (const r of ['invx:oui', 'invy:oui', 'vitesse:rapide']) await page.click(`[data-regle="${r}"]`);
  await page.click('#setDone'); await page.click('#aBack'); const b = await geste();
  if (a.length !== 3 || b.length !== 3) note('caméra', 'geste perdu ' + JSON.stringify([a, b]));
  else { if (a[0][0] !== -b[0][0] || !a[0][0]) note('caméra', 'gauche et droite non inversées'); if (a[1][1] !== -b[1][1] || !a[1][1]) note('caméra', 'haut et bas non inversés'); if (a[2][0] !== -b[2][0] || !a[2][0]) note('caméra', 'touche non inversée'); if (!(b[0][2] > a[0][2] * 1.5)) note('caméra', 'vitesse sans effet'); }
  await page.reload(); await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); const on = await page.evaluate(() => [...document.querySelectorAll('.opts .on[data-regle]')].map(e => e.dataset.regle).join()); if (!/invx:oui,invy:oui,vitesse:rapide/.test(on)) note('caméra', 'réglages non gardés ' + on);
  await page.click('[data-onglet=son]'); await page.click('[data-regle="muet:oui"]'); await page.reload(); await page.click('#aOpt'); await page.click('[data-onglet=son]'); if (await page.getAttribute('[data-regle="muet:oui"]', 'aria-checked') !== 'true') note('son', '« Couper tout le son » non gardé');
}
{ // relief impossible sur cet ordinateur : le plateau à plat prend sa place tout seul, et les Options le disent (Hervé, 27/12/2026)
  const page = await nav.newPage({ viewport: { width: 1366, height: 768 } }); page.setDefaultTimeout(T); page.on('pageerror', e => note('secours', 'erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : o.call(this, t, ...r); }; });
  await page.goto(base + '?leger&seed=5'); await commencer(page);
  await page.waitForFunction(() => !document.querySelector('#boardwrap').classList.contains('en-route') && document.querySelectorAll('#board .hex').length === 44).catch(() => note('secours', 'pas de plateau à plat sans relief'));
  await page.screenshot({ path: 'shots/menu-secours.png' });
  await page.keyboard.press('Escape'); await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); if (!/s'affiche à plat/.test(await texte(page, '.opage'))) note('secours', 'les Options ne disent pas que le relief manque'); await page.screenshot({ path: 'shots/menu-secours-options.png' });
}
stop(); await nav.close(); console.log(bugs.length ? bugs.length + ' ERREUR(S)' : 'AUCUNE ERREUR (menu principal)'); process.exit(bugs.length ? 1 : 0);
