/* Menu principal sur PC (version A, Hervé, 22/12/2026) : le casque ou Échap posent le menu par-dessus la partie, qui s'arrête et reprend exactement
   au même point, même pendant le tour de l'adversaire ou en plein combat ; caméra inversée et vitesse gardées ; mise en page. Photos : shots/menu-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';
mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), bugs = [], T = process.env.CI ? 120000 : 45000;
const note = (ou, quoi) => { bugs.push(`${ou} : ${quoi}`); console.log('✗', ou, ':', quoi); };

const ouvrir = async (taille, reglages) => {
  const page = await nav.newPage({ viewport: taille }); page.setDefaultTimeout(T); page.on('pageerror', e => note('page', 'erreur JS ' + e.message));
  await page.addInitScript(r => { localStorage.setItem('kenbu.tuto.v1', '1'); if (!localStorage.getItem('kenbu.settings.v1')) localStorage.setItem('kenbu.settings.v1', JSON.stringify(r)); }, reglages);
  await page.goto(base + '?leger&seed=5'); return page;
};
const etat = page => page.evaluate(() => { const d = window.kenbuDebug, A = d.arena?.A; return JSON.stringify([d.game.turn, d.game.turnCount, d.game.units.map(u => [u.id, u.q, u.r, u.hp]), A && [A.active, A.fighters?.map(f => [f.id, f.x, f.y, f.hp])]]); });
const ids = page => page.evaluate(() => [...document.querySelectorAll('#accueil button')].map(b => b.id).join());
const commencer = async page => { await page.click('#aNew'); await page.click('#randClan'); await page.click('#toPlace'); await page.click('#autoPlace'); };

/** Mise en page du menu ou de « Découvrir » : tout à l'écran, rien de coupé ni de superposé, bonne police, et le bon nombre de sceaux. */
const range = async (page, nom, sceaux) => {
  const r = await page.evaluate(() => { const b = [...document.querySelectorAll('#accueil button')], q = e => e.getBoundingClientRect(), t = [...document.querySelectorAll('#accueil :is(button,small,.accou,.accname,.accsub,.acctit)')];
    return { dehors: b.filter(e => q(e).bottom > innerHeight - 4 || q(e).top < q(document.querySelector('.accsub')).bottom).map(e => e.id), coupes: b.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.id), chevauche: b.filter((e, i) => i && q(e).top < q(b[i - 1]).bottom).map(e => e.id),
      petits: t.filter(e => parseFloat(getComputedStyle(e).fontSize) < 15 || !/^"?Faustina/.test(getComputedStyle(e).fontFamily)).map(e => e.textContent), sceaux: b.filter(e => /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length }; });
  for (const k of ['dehors', 'coupes', 'chevauche', 'petits']) if (r[k].length) note(nom, k + ' : ' + r[k].join(', ')); if (r.sceaux !== sceaux) note(nom, `${r.sceaux} sceau(x) au lieu de ${sceaux}`);
};
for (const [width, height] of [[1920, 1080], [1366, 768], [1120, 640], [1100, 600]]) { // mise en page du menu, avec toutes ses entrées
  const nom = 'menu-' + width, page = await ouvrir({ width, height }, { viewMode: '2d' });
  await page.evaluate(() => { window.kenbuFast = true; }); if (await ids(page) !== 'aCamp,aProvNew,aNew,aDecouvrir,aOpt,aQuit') note(nom, 'entrées au premier lancement : ' + await ids(page));
  // une campagne commencée, puis une partie en cours
  if (await page.$('.lien')) note(nom, 'lien « en commencer une autre » sans campagne'); await page.click('#aCamp'); for (const t of ['roi', 'cavalier', 'soldat']) await page.click(`[data-add="${t}"]`); await page.click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  await page.keyboard.press('Escape'); if (!await page.isVisible('#accueil') || !/^aCampResume,/.test(await ids(page))) note(nom, 'Échap sur la carte ne ramène pas au menu ' + await ids(page));
  await commencer(page); await page.click('#start'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar'));
  const avant = await etat(page); await page.evaluate(() => { window.kenbuPC = { quitter() { window.quitte = 1; }, plein(v) { window.pl = v; }, estPlein: () => !!window.pl }; });
  await page.click('#menu'); if (await ids(page) !== 'aBack,aNew,aCampResume,aCamp,aProvNew,aDecouvrir,aOpt,aQuit') note(nom, 'entrées en pleine partie : ' + await ids(page));
  await page.waitForFunction(() => [...document.querySelectorAll('#accueil img')].every(i => i.complete)); await page.mouse.move(5, 5); await page.screenshot({ path: `shots/${nom}.png` });
  await range(page, nom, 1);
  // « Découvrir » se déplie à la place du menu, sans fenêtre (choix D d'Hervé, 26/12/2026) ; « Retour » et Échap y ramènent, Échap ne quitte pas le menu
  const y = () => page.evaluate(() => document.querySelector('#accueil .accbtns').getBoundingClientRect().top), haut = await y();
  await page.click('#aDecouvrir'); if (await ids(page) !== 'aHelp,aClans,aIntro,aRetour' || await page.isVisible('#modal') || Math.abs(await y() - haut) > 1) note(nom, '« Découvrir » ne se déplie pas sur place : ' + await ids(page));
  await page.waitForTimeout(300); await range(page, nom + ' découvrir', 0); await page.mouse.move(5, 5); await page.screenshot({ path: `shots/${nom}-decouvrir.png` });
  await page.click('#aRetour'); if (!/^aBack,.*aDecouvrir/.test(await ids(page))) note(nom, '« Retour » ne ramène pas au menu');
  await page.focus('#aDecouvrir'); await page.keyboard.press('Enter'); if (await page.evaluate(() => document.activeElement.id) !== 'aHelp') note(nom, 'au clavier, « Découvrir » ne donne pas la main à sa première ligne');
  await page.click('#aHelp'); await page.keyboard.press('Escape'); if (!/^aHelp/.test(await ids(page)) || await page.isVisible('#modal')) note(nom, 'fermer les règles ne ramène pas à « Découvrir »');
  await page.keyboard.press('Escape'); if (!await page.isVisible('#accueil') || await page.evaluate(() => document.activeElement.id) !== 'aDecouvrir') note(nom, 'Échap dans « Découvrir » ne ramène pas au menu');
  await page.click('#aQuit'); if (!await page.evaluate(() => window.quitte)) note(nom, '« Quitter » ne ferme pas le jeu');
  // sur le web, une page ne peut pas se fermer : une fenêtre le dit et ramène au menu, sans toucher à la partie
  await page.evaluate(() => { window.pont = window.kenbuPC; delete window.kenbuPC; window.close = () => {}; }); await page.click('#aQuit'); if (!/enregistrée[^]*fermer cette page/.test(await page.textContent('#modal'))) note(nom, '« Quitter » sur le web ne dit rien'); await page.screenshot({ path: `shots/${nom}-quitter.png` });
  await page.click('#setDone'); if (!await page.isVisible('#accueil')) note(nom, 'retour au menu après « Quitter »'); await page.evaluate(() => { window.kenbuPC = window.pont; });
  // le menu couvre tout : ses touches ne jouent pas la partie cachée dessous
  await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Enter'); await page.keyboard.press('Backspace');
  await page.click('#aOpt'); await page.click('[data-onglet=affichage]'); await page.click('[data-regle="plein:oui"]'); if (!await page.evaluate(() => window.pl)) note(nom, 'plein écran sans effet');
  await page.keyboard.press('Escape'); if (await page.isVisible('#modal') || !await page.isVisible('#accueil')) note(nom, 'Échap dans Options doit revenir au menu');
  await page.keyboard.press('Escape'); if (await page.isVisible('#accueil') || await etat(page) !== avant) note(nom, 'Échap dans le menu ne ramène pas exactement à la partie');
  // une autre partie depuis le menu : l'ancienne se reprend toujours
  await page.keyboard.press('Escape'); await page.click('#aNew'); if (!await page.isVisible('#randClan')) note(nom, '« Bataille rapide » ne mène pas à la composition du clan');
  // la partie quittée et la campagne commencée se présentent de la même façon : même texte, où on en est dessous, même lien (Hervé, 26/12/2026)
  const formes = () => page.evaluate(() => ['aCampResume', 'aResume'].map(id => { const b = document.getElementById(id), c = b && getComputedStyle(b), d = b?.nextElementSibling; return b && [c.font, c.color, c.backgroundColor, b.className, d.className, d.querySelector('.lien')?.textContent].join('|'); }));
  await page.keyboard.press('Escape'); if (!/aResume,/.test(await ids(page))) note(nom, 'la partie laissée n\'est plus proposée ' + await ids(page));
  const fo = await formes(); if (!fo[0] || fo[0] !== fo[1] || await page.$('#accueil .primary')) note(nom, 'parties en cours présentées différemment : ' + fo.join(' / ')); await range(page, nom + ' en cours', 0); await page.screenshot({ path: `shots/${nom}-en-cours.png` });
  await page.click('#aResume'); if (await etat(page) !== avant) note(nom, 'la partie laissée ne se reprend pas'); await page.close();
}

{ // à vitesse réelle : le menu arrête l'adversaire, sur le plateau puis dans l'arène
  const page = await ouvrir({ width: 1366, height: 768 }, { viewMode: '2d' }), pause = async ou => {
    await page.keyboard.press('Escape'); const a = await etat(page); await page.waitForTimeout(2600); if (await etat(page) !== a) note(ou, 'l\'adversaire joue pendant que le menu est ouvert');
    await page.keyboard.press('Escape'); await page.waitForFunction(a => { const d = window.kenbuDebug, A = d.arena?.A; return JSON.stringify([d.game.turn, d.game.turnCount, d.game.units.map(u => [u.id, u.q, u.r, u.hp]), A && [A.active, A.fighters?.map(f => [f.id, f.x, f.y, f.hp])]]) !== a; }, a, { timeout: 15000 }).catch(() => note(ou, 'l\'adversaire ne reprend pas au retour'));
  };
  await commencer(page); await page.evaluate(() => { window.kenbuFast = true; document.getElementById('start').click(); }); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0);
  await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; for (const u of g.units.filter(x => x.owner === 0)) for (let k = 0; k < 9 && g.movesLeft > 0; k++) { const c = [...d.S.reachable(g, u).values()].find(x => !x.attack && x.cost > 0); if (!c) break; d.S.move(g, u.id, c.q, c.r); } d.render(); window.kenbuFast = false; });
  if (await page.evaluate(() => window.kenbuDebug.game.movesLeft) === 0) { await page.click('#endTurn'); await pause('plateau'); } else note('plateau', 'mise en place impossible');
  // partie quittée pendant que l'adversaire joue : rien de l'ancienne ne continue dans la nouvelle
  await page.keyboard.press('Escape'); await page.click('#aNew'); await page.waitForTimeout(2500); if (await page.evaluate(() => window.kenbuDebug.game.phase !== 'setup' || !!window.kenbuDebug.arena)) note('nouvelle partie', 'l\'ancienne continue dessous');
  // menu ouvert en plein combat, joué en automatique
  await page.click('#randClan'); await page.click('#toPlace'); await page.click('#autoPlace'); await page.evaluate(() => { window.kenbuFast = true; document.getElementById('start').click(); }); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar').offsetHeight);
  await page.evaluate(() => { window.kenbuFast = false; window.kenbuDebug.arenaTest('plaine'); }); await page.waitForSelector('#aAuto'); await page.click('#aAuto'); await page.waitForTimeout(700);
  await page.keyboard.press('Escape'); if (!/combat en cours/.test(await page.textContent('#accueil'))) note('arène', 'le menu ne dit pas qu\'un combat est en cours'); await page.keyboard.press('Escape'); await pause('arène'); await page.close();
}
{ // caméra : sens inversé et vitesse, gardés après rechargement ; touches repérées par leur place (A sur un clavier français)
  const page = await ouvrir({ width: 1366, height: 768 }, { viewMode: '3d' }); await page.evaluate(() => { window.kenbuFast = true; }); await commencer(page); await page.waitForFunction(() => window.kenbu3d && document.querySelector('#board3d').getBoundingClientRect().width > 0);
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
stop(); await nav.close(); console.log(bugs.length ? bugs.length + ' ERREUR(S)' : 'AUCUNE ERREUR (menu principal)'); process.exit(bugs.length ? 1 : 0);
