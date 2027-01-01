/* Fenêtres sur PC, style commun du design system (choix d'Hervé, 22/12/2026) : papier sans cadre, une seule police, rien sous 15 px,
   rien de coupé ni à faire défiler, un seul sceau au plus, grisé quand l'action est impossible. Photos : shots/fenetres-<nom>[-1366].png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, armee, avant05 } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const errors = [], note = (w, m) => { errors.push(w + ' : ' + m); console.log('✗', w, ':', m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);

async function tour(width, height) {
  const suf = width === 1920 ? '' : '-' + width, ctx = await browser.newContext({ viewport: { width, height } }); ctx.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  const page = await ctx.newPage(); page.on('pageerror', e => note('page' + suf, 'erreur JS ' + e.message));
  const click = async sel => { await page.waitForSelector(sel); await page.evaluate(s => document.querySelector(s).click(), sel); };
  // taille d'un texte : dans un dessin SVG, c'est celle qu'on voit à l'écran, une fois le dessin agrandi
  /** Contrôles communs à toutes les fenêtres ; boite = la fenêtre, sceaux = nombre attendu. */
  const verifie = async (nom, boite, sceaux) => {
    await page.mouse.move(5, 5); await page.waitForTimeout(60); await page.screenshot({ path: `shots/fenetres-${nom}${suf}.png` });
    const r = await page.evaluate(boite => {
      const f = document.querySelector(boite); if (!f) return null;
      const b = f.getBoundingClientRect(), cs = getComputedStyle(f), vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())), kanji = e => /^[\u3000-\u9fff\s]+$/.test(e.textContent), dit = e => (e.className?.baseVal ?? e.className) + ' « ' + e.textContent.trim().slice(0, 24) + ' »';
      // dans un dessin SVG agrandi, scrollWidth ne veut rien dire : le texte est coupé s'il sort du dessin
      const coupe = e => { const d = e.ownerSVGElement; if (!d) return getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2;
        const q = e.getBoundingClientRect(), r = d.getBoundingClientRect(); return q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1; };
      const rouge = e => /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor);
      return { cadre: getComputedStyle(f, '::after').boxShadow !== 'none' && getComputedStyle(f, '::after').display !== 'none' || cs.borderTopWidth !== '0px',
        papier: /papier/.test(cs.backgroundImage), hors: b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1, defile: [f, ...f.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map(dit),
        petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) * (e.getScreenCTM?.()?.a ?? 1) < 14.9).map(dit), police: txt.filter(e => !kanji(e) && !/^"?Faustina/.test(getComputedStyle(e).fontFamily)).map(dit), italique: txt.filter(e => getComputedStyle(e).fontStyle === 'italic').map(dit),
        coupes: txt.filter(coupe).map(dit), dehors: txt.filter(e => { const q = e.getBoundingClientRect(); return q.left < b.left || q.right > b.right + 1; }).map(dit),
        sceaux: [...f.querySelectorAll('button')].filter(e => vu(e) && rouge(e)).length, bleme: [...f.querySelectorAll('button:disabled')].filter(e => vu(e) && rouge(e)).length };
    }, boite);
    if (!r) return note(nom + suf, 'fenêtre absente');
    if (r.cadre) note(nom + suf, 'un cadre entoure la fenêtre'); if (!r.papier) note(nom + suf, 'pas sur le papier'); if (r.hors) note(nom + suf, 'dépasse de l\'écran');
    for (const [k, t] of [['defile', 'il faut faire défiler'], ['petits', 'textes sous 15 px'], ['police', 'autre police que Faustina'], ['italique', 'texte en italique'], ['coupes', 'textes coupés'], ['dehors', 'hors de la fenêtre']]) if (r[k].length) note(nom + suf, t + ' : ' + [...new Set(r[k])].slice(0, 6).join(', '));
    if (r.sceaux !== sceaux) note(nom + suf, `${r.sceaux} sceau(x) au lieu de ${sceaux}`); if (r.bleme) note(nom + suf, 'bouton impossible encore rouge');
  };

  await page.addInitScript(() => { localStorage.setItem('kenbu.essai', 'plan'); });
  // schémas des règles : pendant qu'on y cherche un mot, chaque scène est posée à 2,5 s, là où il se lit ; sur une machine de GitHub, une image dure parfois plus qu'une scène entière et le mot n'était jamais vu (28/12/2026)
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), debut = new WeakMap(); window.requestAnimationFrame = f => raf(t => { if (!window.essaiPose) return f(t); if (debut.has(f)) return f(debut.get(f) + 2500); debut.set(f, t); f(t); }); });
  await page.goto(base + '?leger&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  // partie simple : aide, composition du clan, réglages, abandon, fin de partie
  await click('#aDecouvrir'); await click('#aHelp');
  // règles du jeu (Hervé, 23/12/2026) : 9 chapitres sans sceau, une flèche de chaque côté, le clavier, les noms des chapitres ; les films tournent
  const chapitre = () => page.evaluate(() => [...document.querySelectorAll('.rchap button')].findIndex(b => b.classList.contains('on')) + 1), regles = m => note('regles' + suf, m);
  for (let i = 1; i <= 9; i++) {
    if (await chapitre() !== i) regles(`chapitre ${await chapitre()} au lieu de ${i}`);
    // premier film lancé pendant que le jeu démarre encore : plus de 15 s sur la plus lente des machines de GitHub (23/12/2026) ; un film vraiment arrêté échoue toujours
    if (await page.$('#modalBody video') && !await page.waitForFunction(() => { const v = document.querySelector('#modalBody video'); return v && !v.paused && v.currentTime > .2; }, null, { timeout: process.env.CI ? 60000 : 15000 }).catch(() => null)) regles('film arrêté au chapitre ' + i + ' ' + JSON.stringify(await page.evaluate(() => { const v = document.querySelector('#modalBody video'); return v && { pause: v.paused, temps: v.currentTime, pret: v.readyState, reseau: v.networkState, cache: document.hidden }; })));
    await page.waitForFunction(() => [...document.querySelectorAll('#modalBody img')].every(m => m.complete && m.naturalWidth)).catch(() => regles('image absente au chapitre ' + i));
    await page.waitForTimeout(350); await verifie('regles-' + i, '#modalBody', 0);
    // les mots des schémas, chacun pendant sa scène : le premier passage ne montrait que celui où tombait la photo (26/12/2026)
    if (i === 8) { await page.evaluate(() => { window.essaiPose = true; }); for (const b of ['cote', 'rempart', 'monomi']) { await click(`button[data-bonus="${b}"]`); await page.waitForSelector('.sch text.def'); await verifie('regles-8-' + b, '#modalBody', 0); } await page.evaluate(() => { window.essaiPose = false; }); }
    const m = await page.evaluate(() => { const f = document.getElementById('modalBody').getBoundingClientRect(), z = document.querySelector('.rpage').getBoundingClientRect(), c = document.querySelector('.rchap').getBoundingClientRect();
      const bas = Math.max(...[...document.querySelectorAll('.rpage *')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().bottom));
      const fl = [...document.querySelectorAll('.rfl')].map(b => { const q = b.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; return b.contains(document.elementFromPoint(x, y)) && (x < f.left || x > f.right); });
      return { trop: Math.round(bas - c.top), fl: fl.join(), fermer: document.querySelector('.rfermer').getBoundingClientRect().bottom > z.top + 6 }; });
    if (m.trop > 0) regles(`chapitre ${i} : le contenu passe ${m.trop} px sous les noms des chapitres`); if (m.fl !== (i === 1 || i === 9 ? 'true' : 'true,true')) regles(`chapitre ${i} : flèches ${m.fl}`);
    if (m.fermer) regles('« Fermer » touche la page');
    if (i === 2 && !/Ta levée est de 6\s*\.\s+Dépense-la pour composer ton armée : un taishō en vaut 3, un kiba-musha ou un hatamoto 2, un ashigaru ou un monomi 1\.$/.test(await page.textContent('.rintro'))) regles('phrase de la levée (mots d\'Hervé, 24/12/2026) changée');
    if (await page.$('.rschema')) { // les bonus (Hervé, 25/12/2026) : le schéma bouge, un clic joue la règle choisie et l'allume
      const allumee = () => page.evaluate(() => [...document.querySelectorAll('.bonus .on')].map(l => l.dataset.regle).join());
      // le premier dessin d'une scène, pris au clic, puis la même scène 2,5 s plus tard : sans cela, avec une image toutes les quelques secondes (GitHub), on retombait sur la fin immobile de « L'éclaireur » et le schéma passait pour arrêté (01/01/2027)
      const d0 = await page.evaluate(() => { window.essaiPose = true; document.querySelector('[data-bonus=charge]').click(); return document.querySelector('.rschema').innerHTML; });
      if (!await page.waitForFunction(d => document.querySelector('.rschema').innerHTML !== d, d0).catch(() => null)) regles('schéma immobile'); await page.evaluate(() => { window.essaiPose = false; });
      for (const b of ['quitter', 'cote', 'deux', 'charge']) { await page.click(`[data-bonus=${b}]`); if (await allumee() !== b) regles(`clic de souris sur « ${b} » : ligne allumée ${await allumee()}`); }
      for (const b of ['quitter', 'cote', 'deux', 'charge']) { // allumée dès le clic, même sur une machine lente
        const vue = await page.evaluate(n => { document.querySelector(`[data-bonus=${n}]`).click(); return [...document.querySelectorAll('.bonus .on')].map(l => l.dataset.regle).join(); }, b); if (vue !== b) regles(`clic sur « ${b} » : ligne allumée ${vue}`); }
      if (!await page.isVisible('#modal')) regles('un clic sur une règle ferme la page');
    }
    if (i < 9) await (i % 2 ? page.click('#tNext') : page.keyboard.press('ArrowRight'));
  }
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowLeft'); if (await chapitre() !== 8) regles('flèches du clavier : chapitre ' + await chapitre());
  await page.click('.rchap button:nth-child(3)'); if (await chapitre() !== 3) regles('clic sur un nom de chapitre'); await page.click('#tPrev'); if (await chapitre() !== 2) regles('flèche de gauche');
  await page.keyboard.press('Escape'); if (await page.isVisible('#modal') || await page.$('#modalBody video')) regles('Échap ne ferme pas les règles');
  await click('#aRetour'); await click('#aNew'); await verifie('premiere-bataille', '#modalBody', 1); await click('#guideNon'); if (await page.isVisible('#modal')) regles('elles s\'ouvrent toutes seules (retiré le 26/12/2026)');
  // d'abord l'adversaire, seul sur sa page, puis le clan (demande d'Hervé, 31/12/2026)
  await verifie('partie-reglages', '.dpage', 1); await click('[data-lvl=difficile]');
  if (await page.$('[data-add],.ho')) note('partie' + suf, 'le clan se compose déjà sur la page de la difficulté');
  if (await page.$('[data-regle^="cmode:"]')) note('partie' + suf, 'combats automatiques encore proposés (retirés par Hervé, 27/12/2026)');
  if (await page.$('[data-regle^="terr:"]') || /Plaine seulement/.test(await page.textContent('.dpage'))) note('partie' + suf, 'le choix des terrains est encore proposé (retiré par Hervé, 23/12/2026)');
  const etat = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kenbu.settings.v1')); return { s: s.aiLevel, on: [...document.querySelectorAll('.dopt .on')].map(b => b.textContent.replace(/[●○]/g, '')).join(), t: new Set(Object.values(window.kenbuDebug.game.terrain)).size }; });
  if (etat.s !== 'difficile' || etat.on !== 'Difficile' || etat.t < 2) note('partie' + suf, 'choix mal pris en compte ' + JSON.stringify(etat));
  await click('#composer'); if (await page.$('[data-lvl]')) note('partie' + suf, 'la difficulté est encore sur la page du clan');
  await verifie('partie-vide', '.dpage', 0);
  { // clan vide : les cinq troupes se présentent, chacune juste au-dessus de sa tuile, sans rien toucher (choix A d'Hervé, 26/12/2026)
    const t = page.viewportSize(), colonnes = async l => { for (const m of await page.evaluate(() => { const e = [], q = x => x.getBoundingClientRect(), pied = q(document.querySelector('.dpied')).top; for (const d of document.querySelectorAll('.dpres [data-pres]')) { const n = d.dataset.pres, a = q(document.querySelector(`[data-add=${n}]`)), b = q(d);
      if (Math.abs(a.left - b.left) > 2 || Math.abs(a.right - b.right) > 2) e.push(n + ' : pas au-dessus de sa tuile'); if (b.top - q(document.querySelector('.pvide')).bottom > 40) e.push(n + ' : grand vide sous la consigne'); if (b.bottom > a.top || a.bottom > pied) e.push(n + ' : passe sur les tuiles ou les boutons du bas'); if (d.scrollWidth > d.clientWidth + 1) e.push(n + ' : texte trop large'); if (!d.querySelector('b + small') || !document.querySelector(`[data-add=${n}]`).textContent.startsWith(d.querySelector('b').textContent)) e.push(n + ' : le nom japonais de la tuile manque'); if (d.querySelector('img,.portrait,.dpor')) e.push(n + ' : un portrait, qui ne serait pas celui de l\'homme recruté'); } return document.querySelectorAll('.dpres [data-pres]').length === 5 ? e : ['pas cinq troupes']; })) note('troupes' + suf + ' ' + l, m); };
    await colonnes(t.width); await page.setViewportSize({ width: 1100, height: 640 }); await colonnes(1100); await page.screenshot({ path: 'shots/fenetres-troupes-1100.png' }); await page.setViewportSize(t);
  }
  await click('[data-add=roi]'); await click('[data-add=cavalier]'); await verifie('partie-5', '.dpage', 0);
  { // tuiles « Recruter » (Hervé, 26/12/2026) : rien ne se touche ni ne dépasse, même en fenêtre étroite ; possible = posée sur la page, trop chère = enfoncée, sans « + »
    const tuiles = async l => { for (const m of await page.evaluate(() => [...document.querySelectorAll('.drec button')].flatMap(b => { const q = b.getBoundingClientRect(), [p, n, r] = ['.trp', 'span', '.rank'].map(c => b.querySelector(c).getBoundingClientRect()), t = document.createRange(); t.selectNodeContents(b.querySelector('span')); const w = t.getBoundingClientRect(), nom = b.dataset.add, e = [];
      if (p.right > w.left || w.right > q.right - 3 || p.left < q.left || r.top < w.top + 8) e.push(nom + ' : contenu serré ou coupé'); if (w.height > 34) e.push(nom + ' : nom sur deux lignes');
      if (b.disabled !== (getComputedStyle(b).boxShadow === 'none') || b.disabled !== (getComputedStyle(b, '::after').content === 'none')) e.push(nom + ' : l\'aspect ne dit pas si on peut recruter'); return e; }))) note('recruter' + suf + ' ' + l, m); };
    const t = page.viewportSize(); await tuiles(t.width); for (const w of [1100, 1280]) { await page.setViewportSize({ width: w, height: 640 }); await tuiles(w); await page.screenshot({ path: `shots/fenetres-recruter-${w}.png` }); } await page.setViewportSize(t);
  }
  { // petit papier au survol : jamais sur l'homme qu'on vient de recruter, puis pour toute tuile, avec la raison si on ne peut pas ; entier dans la page
    if (await page.$('.dpres')) note('troupes' + suf, 'la présentation reste une fois le clan commencé');
    const vus = () => page.evaluate(() => [...document.querySelectorAll('.dbulle')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.id).join());
    await page.click('[data-pion="1"]'); await page.click('.cret'); await page.hover('[data-add=soldat]'); if (await vus() !== 'bulle-soldat') note('troupes' + suf, 'pas de petit papier au survol : ' + await vus());
    await page.click('[data-add=cavalier]'); if (await vus()) note('troupes' + suf, 'le petit papier cache l\'homme qu\'on vient de recruter');
    for (const k of ['roi', 'cavalier', 'soldat', 'monomi', 'hatamoto']) { await page.hover(`[data-add=${k}]`, { force: true }); await page.waitForTimeout(500); const v = await vus(); if (v !== 'bulle-' + k) note('troupes' + suf, `survol de ${k} : « ${v} »`);
      const r = await page.evaluate(k => { const b = document.getElementById('bulle-' + k), q = b.getBoundingClientRect(), p = document.querySelector('.dpage').getBoundingClientRect(); return { visage: !!b.querySelector('.dpor'), dedans: q.left >= p.left && q.right <= p.right, raison: /levée ne suffit/.test(b.textContent), non: document.querySelector(`[data-add=${k}]`).disabled }; }, k);
      if (r.visage) note('troupes' + suf, k + ' : un visage dans le petit papier'); if (!r.dedans) note('troupes' + suf, k + ' : petit papier hors de la page'); if (r.raison !== r.non) note('troupes' + suf, k + ' : raison mal dite');
      if (k === 'roi' || k === 'hatamoto') await page.screenshot({ path: `shots/fenetres-troupe-${k}${suf}.png` }); }
    await page.mouse.move(5, 5); if (await vus()) note('troupes' + suf, 'le petit papier reste sans la souris');
  }
  if (!/il t'en reste 1/.test(await page.textContent('.manque'))) note('partie' + suf, 'la raison du sceau grisé manque');
  await click('[data-add=soldat]'); await verifie('partie', '.dpage', 1);
  for (let i = 0; i < 3; i++) await click('.cret'); await click('[data-add=roi]'); for (let i = 0; i < 3; i++) await click('[data-add=soldat]'); await verifie('partie-4pions', '.dpage', 1);
  await click('#toPlace'); await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0);
  await click('#menu'); await click('#aOpt'); for (const o of ['son', 'affichage', 'raccourcis', 'langue', 'partie']) { await click(`[data-onglet=${o}]`); await verifie('options-' + o, '#modalBody', 1); }
  await click('[data-onglet=apropos]'); await verifie('options-apropos', '#modalBody', 1); await click('#voirLicences');
  if (!/SIL OPEN FONT LICENSE[^]*three\.js authors/i.test(await page.textContent('.opage'))) note('licences' + suf, 'textes de licence absents'); await page.screenshot({ path: `shots/fenetres-licences${suf}.png` });
  await click('#finLicences'); if (!/œuvre de fiction/.test(await page.textContent('.opage'))) note('licences' + suf, '« Retour » ne ramène pas à « À propos »');
  await click('[data-onglet=affichage]'); if (await page.$('#modal [data-regle^="vmode:"]')) note('options' + suf, '« Plan simple » encore proposé (retiré, 27/12/2026)'); await click('[data-onglet=partie]'); await click('#modal [data-lvl=facile]');
  const regl = await page.evaluate(() => ({ ouvert: !document.getElementById('modal').hidden, on: [...document.querySelectorAll('#modal .dopt .on')].map(b => b.textContent.replace(/[●○]/g, '')).join(), s: JSON.parse(localStorage.getItem('kenbu.settings.v1')) }));
  if (!regl.ouvert || regl.on !== 'Facile,Oui' || regl.s.aiLevel !== 'facile') note('réglages' + suf, 'choix mal pris en compte ' + JSON.stringify(regl));
  await click('#setDone'); await click('#aBack'); if (await page.isVisible('#accueil')) note('menu' + suf, '« Reprendre » ne ramène pas à la partie');

  // campagne : départ, carte, arrivée, bilan, camp, sanctuaire, fin
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; localStorage.setItem('kenbu.tuto.v1', '1'); }); await click('#aCamp');
  // Kamon, le daimyō, se présente avant et après le recrutement, bien plus grand que ses hommes ; jamais « ne combat pas » (Hervé, 27/12/2026)
  const kamon = async quand => { const k = await page.evaluate(() => { const e = document.querySelector('.dkamon,.dtete'), l = x => document.querySelector(x)?.getBoundingClientRect().width || 0; return { dit: e?.textContent || '', lui: l('.dkamon .dpor,.dtete .dpor'), eux: l('.dclan .ho .cpor') }; });
    if (!/Fujikawa Kamon.*daimyō/i.test(k.dit) || /combat(tre)? pas/.test(k.dit) || k.lui < k.eux) note('kamon' + suf, `mal présenté (${quand}) ${JSON.stringify(k)}`); };
  await verifie('campagne-reglages', '.dpage', 1); await kamon('réglages');
  // le clan des trois provinces se recrute encore homme par homme ; celui de la campagne est donné, dix-huit hommes (0.5, voir dix-huit.mjs)
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aProv'); await click('#composer'); await verifie('provinces-vide', '.dpage', 0); await kamon('clan vide'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`); await verifie('provinces', '.dpage', 1); await kamon('clan prêt');
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCamp'); await click('#composer'); await armee(page); await verifie('campagne', '.dpage', 1); await click('#toCamp');
  const S = '.campagne .sheet'; await page.waitForSelector('.cmapcv[data-painted]'); await avant05(page); // les pages d'une campagne commencée avant la 0.5, qu'on peut toujours finir
  const enc = await page.evaluate(() => { const b = document.querySelector('.campagne .cband'), r = b.getBoundingClientRect(); return { bas: Math.abs(r.bottom - innerHeight) < 1 && r.left === 0, encre: /encre/.test(getComputedStyle(b, '::before').backgroundImage), petits: [...b.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14.9).map(e => e.textContent) }; });
  if (!enc.bas || !enc.encre || enc.petits.length) note('carte' + suf, 'bandeau pas en lavis d\'encre ' + JSON.stringify(enc)); await page.screenshot({ path: `shots/fenetres-carte${suf}.png` });
  await page.evaluate(() => { window.kenbuDebug.campDebug.c.nodes[0].goal = 'col'; });
  await click('.campagne .go'); await verifie('arrivee', S, 1); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle);
  if (await page.evaluate(() => /Ōmi/.test(document.querySelector('.campagne svg')?.textContent || ''))) note('carte', 'le château d\'Ōmi est montré au départ (Hervé, 22/12/2026 : caché jusqu\'à la dernière marche)');
  // une défaite dont on se relève est une retraite : le bouton le dit (Hervé, 23/12/2026)
  // graine fixe : le sort du seigneur tombé est tiré d'elle, on essaie jusqu'à ce qu'il en réchappe
  await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c, s = c.seed; for (let k = 1; k < 40; k++) { c.seed = k; window.kenbuDebug.campFinish(false, 0); if (!document.querySelector('.campagne .grave')) break; } c.seed = s; }); await page.waitForSelector('[data-act=accept]'); await verifie('bilan-defaite', S, 1);
  if ((await page.textContent('[data-act=accept]')).trim() !== 'Battre en retraite') note('bilan-defaite', 'le bouton ne dit pas que la campagne continue');
  await click('[data-act=retry]'); await page.waitForFunction(() => window.kenbuDebug.campBattle && !document.querySelector('[data-act=retry]')?.offsetParent);
  await page.evaluate(() => { window.kenbuDebug.campFinish(true, 1, 2); }); await page.waitForSelector('[data-act=accept]'); await verifie('bilan', S, 1);
  // la levée passe de 6 à 7 après la 2e bataille : annoncé dans le bilan, et seulement là (Hervé, 23/12/2026)
  if (await page.$('.ledger .ren')) note('bilan' + suf, 'levée annoncée trop tôt');
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug, n = d.c.nodes.find(n => n.id === d.c.current.node); n.step = 1; d.goto('bilan'); }); await verifie('bilan-levee', S, 1);
  if (!/Ta levée grandit\s*6 → 7/.test(await page.textContent('.ledger .ren').catch(() => ''))) note('bilan' + suf, 'levée qui grandit pas annoncée');
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug; d.c.nodes.find(n => n.id === d.c.current.node).step = 0; d.goto('bilan'); }); await click('[data-act=accept]'); await page.waitForTimeout(1700);
  // le camp est un lieu, son titre en haut à gauche ; les hommes se règlent dans le carnet, sans sceau (Hervé, 29/12/2026)
  if (!/^Le camp de/.test(await page.textContent('.lititre h1'))) note('camp' + suf, 'titre du camp après une victoire'); await click('.tcarnet'); await verifie('camp', S, 0); await click('[data-act=carnetFermer]');
  if (await page.$('.neuf')) note('camp', 'surlignage jaune encore là (retiré par Hervé, 22/12/2026)');
  await click('[data-act=map]'); await page.waitForTimeout(500); await page.screenshot({ path: `shots/fenetres-carte-choix${suf}.png` }); if (await page.$('.campagne [data-act=camp]')) note('carte' + suf, 'un bouton ramène encore au camp');
  const va = async (nom, prep, sceaux) => { await page.evaluate(prep); await verifie(nom, S, sceaux); };
  await va('camp-plein', () => { const d = window.kenbuDebug.campDebug, c = d.c, m = c.clan; while (m.length < 6) m.push({ ...m[1], cid: 90 + m.length, name: 'Kagemitsu'.slice(0, 6), type: m.length % 2 ? 'cavalier' : 'soldat', xp: [5, 12, 25, 40][m.length % 4], wounds: m.length === 3 ? ['bras', 'cotes'] : ['oeil'] }); c.koku = 40; d.goto('carnet'); }, 0);
  // convalescence (Hervé, 28/12/2026) : le soin laisse PV −1 jusqu'à l'hiver, sur une seule ligne avec le total ; un blessé peut rentrer à Mikawa, à la place de la corbeille, jamais le taishō
  const sauve = await page.evaluate(() => JSON.stringify(window.kenbuDebug.campDebug.c));
  await va('camp-convalescents', () => { const d = window.kenbuDebug.campDebug, c = d.c, l = c.clan.filter(m => m.cid !== c.lord); c.koku = 60; c.clan.forEach(m => { m.wounds = []; }); c.clan.find(m => m.cid === c.lord).wounds = ['convalescence']; l[0].wounds = ['convalescence', 'convalescence', 'jambe']; l[1].wounds = ['bras', 'cotes']; l[2].wounds = ['cicatrice', 'convalescence']; d.goto('carnet'); }, 0);
  // le picto des kits, petit à côté du nombre, comme celui des koku (Hervé, 30/12/2026) ; l'explication du pansement vient au survol
  const kp = await page.evaluate(() => { const r = document.querySelector('.kitpicto')?.getBoundingClientRect(); return r ? Math.round(r.height) : 0; }); if (kp < 18 || kp > 34) note('camp-convalescents' + suf, `picto des kits de ${kp} px de haut`);
  await page.hover('.campement .conv'); if (!await page.evaluate(() => { const b = document.querySelector('.campement .conv .btip'); return getComputedStyle(b).visibility === 'visible' && /jusqu'à l'hiver/.test(b.textContent); })) note('camp-convalescents' + suf, 'pansement sans explication'); await page.mouse.move(5, 5);
  const conv = () => page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; return c.clan.map((m, i) => { document.querySelectorAll('.campement .ho')[i].click(); const t = document.querySelector('.campement .ct'); return { chef: c.clan[i].cid === c.lord, conv: t.querySelector('.conv .soin')?.firstChild.textContent || '', rentrer: !!t.querySelector('[data-act=repos]'), corbeille: !!t.querySelector('[data-act=dismiss]'), plaies: t.querySelectorAll('[data-act=heal]').length, pv: t.querySelector('.vie b')?.textContent }; }); });
  let cv = await conv(); const blesses = cv.filter(x => !x.chef), chefCv = cv.find(x => x.chef);
  if (blesses.map(x => x.conv).join('|') !== '−2||−1' + '|'.repeat(blesses.length - 3) || blesses.map(x => x.rentrer).join() !== blesses.map((_, i) => i < 3).join() || blesses.some(x => x.rentrer === x.corbeille) || chefCv.rentrer || chefCv.conv !== '−1') note('camp-convalescents' + suf, JSON.stringify(cv));
  const place = cv.findIndex(x => x.plaies === 2), pv = cv[place].pv, cible = `.campement .ho >> nth=${place}`; await page.click(cible); await page.hover('.campement .ct [data-act=heal]'); await page.screenshot({ path: `shots/fenetres-camp-soigner${suf}.png` }); await page.click('.campement .ct [data-act=heal]'); cv = await conv();
  if (cv[place].conv !== '−1' || cv[place].plaies !== 1 || +cv[place].pv !== +pv - 1) note('camp-convalescents' + suf, `soin sans convalescence ${pv} ${JSON.stringify(cv[place])}`);
  const R = '.campement .ct [data-act=repos]', reste = () => page.locator('.campement .gh:first-child .ho:not(.libre)').count(); await page.click(cible); await page.click(R); if (await reste() !== cv.length) note('camp-convalescents' + suf, 'renvoyé à Mikawa sans second clic'); await page.screenshot({ path: `shots/fenetres-camp-rentrer${suf}.png` }); await page.click(R);
  if (await reste() !== cv.length - 1 || !await page.evaluate(() => window.kenbuDebug.campDebug.c.village?.some(m => m.repos))) note('camp-convalescents' + suf, 'le blessé n\'est pas rentré à Mikawa');
  await page.evaluate(av => { const d = window.kenbuDebug.campDebug, c = d.c; for (const k of Object.keys(c)) delete c[k]; Object.assign(c, JSON.parse(av)); d.goto('camp'); }, sauve);
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.results[c.path[c.path.length - 1]] = 'defaite'; d.goto('camp'); });
  if (!/^Retraite de/.test(await page.textContent('.lititre h1'))) note('camp-retraite', 'le titre ne parle pas de retraite');
  // le taishō est mort (Hervé, 26/12/2026) : un survivant prend sa place, gratuitement ; aucun autre geste ni marche avant ; le bilan l'annonce
  const avant = await page.evaluate(() => JSON.stringify(window.kenbuDebug.campDebug.c));
  await va('camp-releve', () => { const d = window.kenbuDebug.campDebug, c = d.c, l = c.clan.find(m => m.cid === c.lord); c.clan = c.clan.filter(m => m !== l).slice(0, 2); /* un kiba-musha et un ashigaru : 6 de levée avec lui */ c.memorial.push({ name: l.name, type: 'roi', portrait: l.portrait, province: 'Mikawa' }); d.goto('camp'); if (document.querySelector('.campagne [data-act=map]')) document.title = 'marche'; d.goto('carnet'); }, 0);
  if (await page.title() === 'marche') note('camp-releve' + suf, 'on peut repartir sans taishō');
  const rel = await page.evaluate(() => { const f = document.querySelector('.campagne .sheet'), c = window.kenbuDebug.campDebug.c; return { n: c.clan.filter((m, i) => { document.querySelectorAll('.campement .ho')[i].click(); return document.querySelector(`[data-act=nommer][data-cid="${m.cid}"]`); }).length, autres: [...f.querySelectorAll('[data-act]')].map(b => b.dataset.act).filter(a => !['nommer', 'voir', 'onglet', 'carnetFermer'].includes(a)).join(), hommes: c.clan.length, koku: c.koku, nom: c.clan[1].name, h: f.querySelector('.vacant h2')?.textContent }; });
  if (rel.n !== rel.hommes || rel.autres || !/ton taishō, est mort en Mikawa/.test(rel.h || '')) note('camp-releve' + suf, 'relève mal présentée ' + JSON.stringify(rel));
  await page.click('.campement .ho >> nth=1'); await page.click('[data-act=nommer]');
  const nv = await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c, l = c.clan.find(m => m.cid === c.lord); return { nom: l?.name, type: l?.type, koku: c.koku, ecran: d.screen, vacant: !!document.querySelector('.vacant') }; });
  if (nv.nom !== rel.nom || nv.type !== 'roi' || nv.koku !== rel.koku || nv.ecran !== 'carnet' || nv.vacant) note('camp-releve' + suf, 'la relève n\'a pas pris le commandement ' + JSON.stringify(nv)); await verifie('camp-releve-faite', S, 0); await click('[data-act=carnetFermer]'); if (!await page.$('.campagne [data-act=map]')) note('camp-releve' + suf, 'le clan ne peut pas reprendre la route');
  await page.evaluate(av => { const d = window.kenbuDebug.campDebug, c = d.c; for (const k of Object.keys(c)) delete c[k]; Object.assign(c, JSON.parse(av)); }, avant);
  await va('sanctuaire', () => { const d = window.kenbuDebug.campDebug, c = d.c; c.clan.length = Math.min(3, c.clan.length); c.koku = 2; c.rest = { node: c.path[c.path.length - 1], kind: 'sanctuaire', event: 'ronin' }; d.goto('sanctuaire'); }, 0);
  /** Le petit papier : entier à l'écran, sans rien cacher d'écrit ni de cliquable. */
  const verifieMot = async nom => { await page.waitForTimeout(700); await page.screenshot({ path: `shots/fenetres-mot-${nom}${suf}.png` });
    const sous = await page.evaluate(() => { const p = document.querySelector('.cmot').getBoundingClientRect(); return [...(p.left < 0 || p.right > innerWidth || p.bottom > innerHeight / 2 ? ['hors de l\'écran'] : []), ...[...document.querySelectorAll('.campagne :is(button,h1,h2,b,small,p,span,text)')].filter(e => { const q = e.getBoundingClientRect(); return !e.closest('.cmot') && q.width && e.textContent.trim() && q.left < p.right && q.right > p.left && q.top < p.bottom && q.bottom > p.top; }).map(e => e.textContent.trim().slice(0, 30))]; });
    if (sous.length) note(nom + suf, 'le petit papier couvre : ' + sous.join(' | ')); };
  // refuser ce que propose un sanctuaire ramène droit à la carte ; accepter aussi, le résultat sur un petit papier qui part au premier clic (Hervé, 28/12/2026 : une question, un seul clic)
  for (const event of ['ronin', 'offrande', 'rumeur']) for (const oui of [false, true]) {
    await page.evaluate(event => { const d = window.kenbuDebug.campDebug, c = d.c; c.clan = c.clan.filter(m => m.cid === c.lord); c.koku = 20; c.rest = { node: c.path[c.path.length - 1], kind: 'sanctuaire', event }; d.goto('sanctuaire'); }, event);
    await page.click(`.campagne [data-act=${oui ? 'sanctYes' : 'sanctNo'}]`);
    const r = await page.evaluate(() => { const d = window.kenbuDebug.campDebug; return { ecran: d.screen, fait: d.c.rest.used, koku: d.c.koku, dit: document.querySelector('.campagne .cmot')?.textContent || '' }; });
    if (!r.fait || r.ecran !== 'carte' || (oui || event === 'offrande' ? !r.dit : r.dit) || (!oui && r.koku !== 20)) note('sanctuaire' + suf, `${event}, ${oui ? 'accepté' : 'refusé'} : ${JSON.stringify(r)}`);
    if (oui) { await verifieMot('sanctuaire-' + event); await page.mouse.click(5, 300); if (await page.$('.cmot')) note('sanctuaire' + suf, `${event} : le petit papier reste après un clic`); }
    if (event === 'ronin' && !oui) { await page.waitForTimeout(500); await page.screenshot({ path: `shots/fenetres-sanctuaire-refus${suf}.png` }); }
  }
  await va('arrivee-objectif', () => { const d = window.kenbuDebug.campDebug, c = d.c, at = k => c.nodes.find(n => n.step === k); c.rest = undefined; c.path = [0, 1, 2].map(k => at(k).id); Object.assign(at(2), { kind: 'bataille', goal: 'col', clan: 'Hayate' }); d.goto('arrivee'); }, 1);
  // l'homme qui mène l'armée d'en face (Hervé, 24/12/2026) : son grand portrait et le combat en quatre lignes, sa vie seulement à la dernière bataille de l'année (Hervé, 29/12/2026) ; avec ou sans seigneur, au camp retranché, au château
  for (const [nom, clan, kind] of [['arrivee-kurogane', 'Kurogane', 'elite'], ['arrivee-yukishiro', 'Yukishiro', 'bataille'], ['arrivee-sans-seigneur', 'Shiranami', 'bataille'], ['arrivee-shiranami', 'Shiranami', 'bataille'], ['arrivee-akagiri', 'Akagiri', 'bataille'], ['arrivee-homura', 'Homura', 'bataille'], ['arrivee-chateau', 'Kurogane', 'chateau']]) {
    await va(nom, `(() => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.step === 2); Object.assign(n, { kind: '${kind}', clan: '${clan}' }); delete n.goal; for (c.seed = 1; c.seed < 99; c.seed++) { d.goto('arrivee'); if (/à la tête du clan/.test(document.querySelector('.arr .titre').textContent) === ('${nom}' === 'arrivee-sans-seigneur')) break; } })()`, 1);
    const a = await page.evaluate(async () => { const i = document.querySelector('.arr .apor img'); await i?.decode().catch(() => {});
      // grand buste rangé dans une planche (Shiranami, Akagiri, Homura) : largeur d'une case de l'image reçue
      const u = i && /url\("?([^")]+)/.exec(i.style.backgroundImage)?.[1], p = u && Object.assign(new Image(), { src: u }); await p?.decode().catch(() => {});
      return { grand: p ? Math.round(p.naturalWidth * 100 / parseFloat(getComputedStyle(i).backgroundSize)) : i?.naturalWidth, vie: document.querySelector('.arr .recit')?.textContent.length || 0, autre: Math.max(...[...document.querySelectorAll('.arr p:not(.recit),.arr .txt>div:not(.facts)')].map(e => e.textContent.length)), titre: document.querySelector('.arr .titre').textContent, lignes: document.querySelectorAll('.arr .facts>div').length }; });
    if (!(a.grand >= 600) || (kind === 'chateau' ? a.vie < 150 : a.vie > 0) || a.autre > 120 || a.lignes !== 4 || !a.titre.includes(clan) || /tête/.test(a.titre) !== (nom === 'arrivee-sans-seigneur')) note(nom + suf, 'présentation du chef ' + JSON.stringify(a));
    await page.screenshot({ path: `shots/fenetres-${nom}${suf}.png` });
    // la vie la plus longue permise (330 signes, tests/noms.test.ts) tient aussi, quel que soit le seigneur
    if (kind === 'chateau') { const d = await page.evaluate(() => { const p = document.querySelector('.arr .recit'), av = p.textContent, f = document.querySelector('.campagne .sheet'); p.textContent = (av + ' ' + av).slice(0, 330); const d = Math.max(f.scrollHeight - f.clientHeight, f.getBoundingClientRect().bottom - innerHeight); p.textContent = av; return d; }); if (d > 1) note(nom + suf, `une vie de 330 signes dépasse de ${Math.round(d)} px`); }
  }
  await va('fin', () => { const d = window.kenbuDebug.campDebug, c = d.c; c.status = 'gagnee'; c.memorial = [{ name: 'Goro', type: 'soldat', portrait: c.clan[0].portrait, province: 'Kai' }]; d.goto('fin'); }, 1);
  // toute la partie (Hervé, 26/12/2026) : jusqu'à sept années rejouées ou gagnées, une ligne chacune, et trente morts, sans rien à faire défiler
  if (!/Quatre années gagnées/.test(await page.textContent(S + ' h1'))) note('fin' + suf, 'titre de la victoire');
  await va('fin-longue', () => { const d = window.kenbuDebug.campDebug, c = d.c; c.status = 'perdue'; c.lostWhy = 'Deux années perdues de suite : le shogun reprend les terres du clan.'; c.annees = [[1, 0], [1, 1], [2, 0], [2, 1], [3, 1], [4, 0], [4, 0]].map(([annee, g]) => ({ annee, gagnee: !!g, rival: 'Mitsuboshi' }));
    c.memorial = Array.from({ length: 30 }, (_, i) => ({ name: 'Kagemitsu'.slice(0, 5 + i % 3), type: 'soldat', portrait: i % 19, province: 'Shimotsuke' })); d.goto('fin'); }, 1);
  if (await page.$$eval('.chronfin li', l => l.length) !== 7 || !/shogun reprend/.test(await page.textContent(S + ' h1'))) note('fin-longue' + suf, 'années ou titre');
  await ctx.close();
}
await Promise.all([tour(1920, 1080), tour(1366, 768)]);
await browser.close(); stop();
console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
