/* Des lieux et un seul carnet (Hervé, 29/12/2026) : la carte, le camp, le village et Mikawa portent le même bandeau ; un sceau qui fait partir, un carnet qui prépare.
   Le relief est vraiment là (un homme montré du doigt dit son nom, un clic ouvre sa page), les trois onglets s'ouvrent de partout, la chronique se relit en entier.
   Photos : shots/lieux-*.png. TAILLES=1366x768 pour une seule taille, RELIEF=non pour ne regarder que les pages. */
const RELIEF = process.env.RELIEF !== 'non';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium, { recit: true }), erreurs = [];
async function tour(width, height, relief) {
  const page = await nav.newPage({ viewport: { width, height } }), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  const click = async s => { await page.waitForSelector(s, { state: 'attached' }); await page.evaluate(s => document.querySelector(s).click(), s); };
  const verifie = async (nom, sceaux) => {
    await page.waitForFunction(() => [...document.querySelectorAll('#campagne img')].every(i => i.complete)); await page.mouse.move(3, height / 3); await page.waitForTimeout(120); await page.screenshot({ path: `shots/lieux-${nom}-${width}.png` });
    const r = await page.evaluate(() => {
      const f = document.querySelector('#campagne'), mot = e => `${e.className?.baseVal ?? e.className} « ${e.textContent.trim().slice(0, 40)} »`, vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const bas = e => { const p = e.closest('.lvcorps, .hcartes, .hcadre'); return p && p.scrollHeight > p.clientHeight + 2; };
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && !e.closest('svg') && !e.closest('.nomsel') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), blocs = [...f.querySelectorAll('.lititre,.limenu,.cbg>*,.cbc>*,.cbd>*,.lvhaut>*,.lvtete>*,.lvonglets,.cac>*,.deux .drec,.cart,.leg')].filter(vu);
      const croise = (a, b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2; };
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9 || !/^"?(Faustina|Shippori)/.test(getComputedStyle(e).fontFamily)).map(mot),
        dehors: txt.filter(e => { const q = e.getBoundingClientRect(); return !bas(e) && (q.left < -1 || q.right > innerWidth + 1 || q.top < -1 || q.bottom > innerHeight + 1); }).map(mot), coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot),
        croises: blocs.flatMap((x, i) => blocs.slice(i + 1).filter(y => !x.contains(y) && !y.contains(x) && croise(x, y)).map(y => mot(x) + ' / ' + mot(y))), defile: [...f.querySelectorAll('.lvcorps')].filter(e => getComputedStyle(e).overflowY !== 'auto' && e.scrollHeight > e.clientHeight + 2).map(e => mot(e) + ' de ' + (e.scrollHeight - e.clientHeight)),
        sceaux: [...f.querySelectorAll('button:not(:disabled)')].filter(e => vu(e) && /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length };
    });
    for (const k of ['petits', 'dehors', 'coupes', 'croises', 'defile']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 4).join(' | ')}`); if (r.sceaux !== sceaux) dit(`${nom} : ${r.sceaux} sceau(x) au lieu de ${sceaux}`);
  };
  await page.addInitScript(v => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', v); }, relief ? '' : 'plan');
  await page.goto(base + (process.env.KENBU_COMPLET === '1' ? '?seed=4' : '?leger&seed=4')); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`); await click('#toCamp');
  await page.waitForSelector('#campagne > *'); return { page, dit, click, verifie };
}
export { tour };
for (const [w, h] of (process.env.TAILLES || '1920x1080,1366x768,1100x620').split(',').map(t => t.split('x').map(Number))) {
  const { page, dit, click, verifie } = await tour(w, h, RELIEF), debug = (f, x) => page.evaluate(f, x);
  const enRelief = async () => { await page.waitForSelector('.hvue', { state: 'attached' }); if (RELIEF) await page.waitForSelector('.hvue.vif', { state: 'attached' }).catch(() => dit('le relief n\'arrive pas')); };
  for (let k = 0; k < 6 && await page.$('.recit [data-act]'); k++) { await click('.recit .foot button, .recit [data-act]'); await page.waitForTimeout(150); }
  await page.waitForSelector('.cmapcv'); await verifie('carte-debut', 1);
  // au milieu de l'année : quatre étapes livrées, un mort, un otage, un convalescent, deux armes, l'histoire commencée
  await debug(() => { const d = window.kenbuDebug.campDebug, c = d.c, p = [c.nodes.find(n => n.step === 0)]; while (true) { const n = p.at(-1), x = c.nodes.filter(x => n.next.includes(x.id)); if (!x.length) break; p.push(x.find(y => y.kind === 'bataille') || x[0]); }
    ['Homura', 'Mizuchi', 'Shiranami', 'Tsukikage'].forEach((k, i) => { p[i].kind = 'bataille'; p[i].clan = k; delete p[i].goal; }); c.path = p.slice(0, 4).map(n => n.id); c.step = 4; c.results = Object.fromEntries(p.slice(0, 4).map((n, i) => [n.id, i === 1 ? 'defaite' : 'victoire'])); c.rest = undefined; c.koku = 34;
    const R = (id, type, facture, x) => ({ id, type, facture, qualite: 'commande', ...x }), H = (name, portrait, batailles, fin, x = {}) => ({ name, type: 'soldat', portrait, annee: 1, batailles, fin, ...x }), M = (cid, name, portrait, weapon, xp, wounds, type = 'soldat') => ({ cid, type, weapon, name, portrait, xp, wounds, batailles: 3 });
    c.clan[1].wounds = ['bras']; c.clan[1].xp = 11; c.clan.push(M(92, 'Heizo', 7, 'nodachi', 4, ['cotes'])); c.village = [{ ...M(90, 'Zenbei', 5, 'yumi', 11, ['bras']), repos: true }, { ...M(91, 'Sasuke', 8, 'katana', 1, []), otage: true, chez: 'Shiranami' }];
    c.memorial = [{ name: 'Goro', type: 'soldat', portrait: 11, province: p[2].province, batailles: 6, xp: 12, arme: 801, annee: 1 }]; c.nextArme = 900; c.surnoms = ['Sasa no yuki'];
    c.ratelier = [R(801, 'katana', 'shimada', { surnom: 'Sasa no yuki', poignee: 3, garde: 1, porteurs: [H('Goro', 11, 6, { quoi: 'mort', province: p[2].province, step: 2, annee: 1 })] }), R(802, 'nodachi', 'odawara', { poignee: 5, garde: 5, porteurs: [H('Genba', 1, 0, { quoi: 'pris', province: p[3].province, annee: 1 }, { clan: 'Tsukikage', type: 'roi' })] })];
    const F = (n, x = {}) => ({ step: n.step, province: n.province, kind: n.kind, clan: n.clan, won: true, morts: [], blesses: 0, phrase: 'coup1', heros: 'Makoto', ...x });
    c.chronique = [F(p[0]), F(p[1], { won: false, phrase: 'perdue2' }), F(p[2], { morts: [{ name: 'Goro', type: 'soldat', portrait: 11 }], phrase: 'un1', armes: [801] }), F(p[3], { chef: 'Genba', phrase: 'chef2', armes: [802] })];
    c.moments = undefined; c.recit = { vus: ['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues', 'comptes', 'insigne'], retirees: ['Shiranami'], tues: 9, comptes: 'deux' }; d.goto('carte'); });
  await page.waitForTimeout(400); await verifie('carte', 1);
  await click('[data-act=carnet]'); await page.waitForSelector('.lvcorps'); await verifie('hommes', 0);
  { const av = await debug(() => { const c = window.kenbuDebug.campDebug.c, s = JSON.stringify(c.clan); c.clan.push({ ...c.clan[2], cid: 93, name: 'Rokuro', portrait: 4, wounds: ['jambe', 'bras'], xp: 11 }, { ...c.clan[2], cid: 94, name: 'Kisuke', portrait: 12, wounds: ['bras'], xp: 5 }); c.clan[2].wounds = ['oeil', 'cotes']; window.kenbuDebug.campDebug.goto('carnet'); return s; }); await verifie('hommes-pleins', 0); await debug(s => { const d = window.kenbuDebug.campDebug; d.c.clan = JSON.parse(s); d.goto('carnet'); }, av); }
  await click('[data-act=onglet][data-o=armes]'); await verifie('armes', 0); await click('.lvtete [data-act=toutes]'); await verifie('toutes', 0); await click('[data-act=armesRetour]'); await click('[data-act=onglet][data-o=chronique]'); await verifie('enjeu', 0);
  await click('[data-act=acte]'); await verifie('acte', 0); await page.keyboard.press('Escape'); await page.waitForSelector('.lvenj').catch(() => dit('Échap ne quitte pas l\'acte'));
  await click('[data-act=sous][data-s=batailles]'); await verifie('batailles', 0);
  await page.keyboard.press('Escape'); await page.waitForSelector('.cmapcv').catch(() => dit('Échap ne ramène pas à la carte'));
  const t0 = Date.now(); await debug(() => window.kenbuDebug.campDebug.goto('camp')); await enRelief(); console.log(w, 'camp en relief :', Date.now() - t0, 'ms'); await page.waitForTimeout(900); await verifie('camp', 1);
  // un homme montré du doigt dit son nom ; un clic ouvre sa page, et « Fermer » ramène au camp
  let vu = false; for (let y = .45; y < .85 && !vu && RELIEF; y += .05) for (let x = .2; x < .8 && !vu; x += .02) { await page.mouse.move(w * x, h * y); await page.waitForTimeout(40); vu = !!await page.$('.linom'); }
  if (!RELIEF) { /* aucun homme à montrer sur l'image d'attente */ } else if (!vu) dit('aucun homme du camp ne répond à la souris'); else { const nom = await page.textContent('.linom'); await page.screenshot({ path: `shots/lieux-camp-nom-${w}.png` }); await page.mouse.down(); await page.mouse.up(); await page.waitForSelector('#campagne .cdeux>.ct').catch(() => dit('le clic sur un homme n\'ouvre pas sa page')); if (!(await page.textContent('#campagne .cdeux>.ct .cn')).includes(nom.trim())) dit('ce n\'est pas l\'homme montré'); await verifie('homme', 0); await click('[data-act=carnetFermer]'); await page.waitForSelector('.cbfaire'); }
  // taishō mort : une phrase à la place du sceau, un nom à choisir
  const sauve = await debug(() => JSON.stringify(window.kenbuDebug.campDebug.c)); await debug(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.clan = c.clan.filter(m => m.cid !== c.lord); d.goto('camp'); }); await verifie('camp-releve', 0); await click('.cbfaire button'); await verifie('hommes-releve', 0);
  await debug(s => { const d = window.kenbuDebug.campDebug, c = d.c; for (const k of Object.keys(c)) delete c[k]; Object.assign(c, JSON.parse(s)); }, sauve);
  // la dernière bataille gagnée : la chronique, l'adieu, puis Mikawa
  await debug(() => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.kind === 'chateau'); c.step = n.step; c.path = [...c.path, c.nodes.find(x => x.next.includes(n.id)).id]; c.clan[1].batailles = 7; d.goto('carte'); });
  await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await debug(() => window.kenbuDebug.campFinish(true, 0, 0)); await page.waitForSelector('[data-act=accept]'); await click('[data-act=accept]');
  await click('.r-lame .hrep[data-r=oui]'); // la lame de renom : la garder ou la rendre (30/12/2026)
  // Ōmi pris : l'acte remis, puis l'envoyé du shogun, avant la chronique
  for (const titre of ['L\'acte remis', 'L\'envoyé du shogun']) { await page.waitForFunction(t => document.querySelector('.recit')?.textContent.replace(/’/g, '\'').includes(t), titre).catch(() => dit(`la page « ${titre} » ne vient pas`)); await click('.recit [data-act]'); }
  await page.waitForSelector('.chro'); await debug(() => { document.querySelector('.chfeuille').click(); document.querySelector('.ouvre')?.classList.remove('ouvre'); }); await click('.chfermer'); await page.waitForSelector('.p-adieux').catch(() => dit('personne ne demande à partir')); await verifie('adieux', 0); await click('[data-act=adieu][data-r=non]');
  await enRelief(); await page.waitForTimeout(900); await verifie('mikawa', 0); await click('.tcarnet'); await page.waitForSelector('.p-depart'); await verifie('depart', 0);
  await click('[data-act=onglet][data-o=armes]'); await verifie('armes-hiver', 0); await click('[data-act=onglet][data-o=chronique]'); await click('[data-act=sous][data-s=enjeu]'); await verifie('enjeu-hiver', 0); await page.keyboard.press('Escape');
  await enRelief(); await page.waitForTimeout(300); await verifie('mikawa-vu', await debug(() => +!!document.querySelector('[data-act=printemps]')));
  await page.close();
}
// après un vrai combat dans l'arène, le camp prend tout l'écran (Hervé, 30/12/2026 : page coupée en deux, l'arène restant affichée dessous)
if (RELIEF) {
  const { page, dit, click } = await tour(1366, 768, true);
  // les pages d'histoire viennent avant la carte ou avant l'arrivée : les tourner toutes
  for (let k = 0; k < 40 && !await page.$('[data-act=arrive]'); k++) { await page.evaluate(() => (document.querySelector('.recit [data-act]') || document.querySelector('.campagne .go'))?.click()); await page.waitForTimeout(250); }
  await click('[data-act=arrive]'); await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbu3d && window.kenbuArena3d && window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar .dots, #endTurn'));
  await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; g.units = [...g.units.filter(u => u.owner === 0), ...g.units.filter(u => u.owner === 1).slice(0, 3)]; d.arenaTest('plaine'); });
  await page.waitForFunction(() => window.kenbuArena3d.figurines === 'ok');
  await page.evaluate(() => { const a = window.kenbuDebug.arena, A = a.A = structuredClone(a.A); A.fighters.filter(f => f.owner === 1).forEach(f => { f.hp = 0; }); A.winner = A.fighters.find(f => f.owner === 0).side; a.done = true; window.kenbuDebug.render(); });
  await click('#aNext'); await click('[data-act=accept]');
  for (let k = 0; k < 8 && !await page.$('.hvue.vif'); k++) { await page.waitForTimeout(600); await page.evaluate(() => document.querySelector('.recit [data-act]')?.click()); }
  await page.waitForSelector('.hvue.vif', { state: 'attached' }); const h = await page.evaluate(() => ['board3d', 'arena3d'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().height)));
  await page.screenshot({ path: 'shots/lieux-camp-apres-combat.png' }); if (h[0] !== 768 || h[1]) dit(`camp après un combat : écran partagé, camp ${h[0]} px et arène ${h[1]} px de haut`); await page.close();
}
stop(); await nav.close(); if (erreurs.length) { console.log(erreurs.length, 'défaut(s)'); process.exit(1); } console.log('✓ lieux et carnet');
