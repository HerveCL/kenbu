/* L'hiver à Mikawa (années du clan, Hervé, 26/12/2026) : le château pris, on rentre au village (le vrai relief, sans rien de la bataille), on feuillette les trois
   pages du carnet, on choisit qui repart, et l'année suivante commence sur une carte neuve ; la bataille d'après retrouve
   sa vue. Rien de coupé, rien sous 15 px, un seul sceau, à trois tailles d'écran et avec beaucoup de monde. Photos : shots/hiver-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, armee, avant05 } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
async function tour(width, height, relief) {
  const page = await nav.newPage({ viewport: { width, height } }), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  const click = async s => { await page.waitForSelector(s, { state: 'attached' }); await page.evaluate(s => document.querySelector(s).click(), s); };
  /** Mise en page d'un écran : tout tient dans l'image, rien ne se superpose ni ne se coupe, une seule police, rien sous 15 px, un sceau au plus. */
  const verifie = async (nom, boite) => {
    await page.waitForFunction(b => [...document.querySelectorAll(b + ' img')].every(i => i.complete), boite); await page.mouse.move(3, height / 3); await page.waitForTimeout(80); await page.screenshot({ path: `shots/hiver-${nom}-${width}.png` });
    const r = await page.evaluate(boite => {
      const f = document.querySelector(boite), b = f.getBoundingClientRect(), /* petite fenêtre : le milieu du carnet défile, ce qui est plus bas n'est pas à l'écran */ L = innerWidth < 1280 && f.querySelector('.lvcorps')?.getBoundingClientRect(), vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && !(L && e.closest('.lvcorps') && q.bottom > L.bottom + 1) && /* clan très nombreux : la colonne des hommes défile, ce qui dépasse n'est pas à l'écran */ !(e.closest('.cgauche') && q.bottom > e.closest('.cgauche').getBoundingClientRect().bottom + 1); }, mot = e => `${e.className?.baseVal ?? e.className} « ${e.textContent.trim().slice(0, 40)} »`;
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), blocs = [...f.querySelectorAll('.hhaut,.hintro,.hbloc,.htete,.ho,.gh h2,.ct .cinf,.cvie,.car,.cac,.hrien,.hmbande,.hmtroupe,.hmtete,.hmbande h2,.hmcomptes,.hmliste button,.hmliste h2,.hmfiche,.hmvisage,.hmvie,.hmchiffres,.harmeb,.foot,.hnoms,.hnoms button,.hgens,.hfin,.hgrand,.hcote,.htitre,.hrep,.arcarnet,.artete,.arqui,.argrand,.artrois,.arquoi,.arhaut,.arsens,.arbande,.artresor,.arv,.lititre,.limenu,.lvtete>*,.lvnav,.lvcorps,.lvloin,.cbg>*,.cbc>*,.cbd>*')].filter(vu);
      const croise = (x, y) => x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2;
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9 || !/^"?(Faustina|Shippori)/.test(getComputedStyle(e).fontFamily)).map(mot),
        dehors: [...txt, ...f.querySelectorAll('button')].filter(e => { const q = e.getBoundingClientRect(); const p = e.closest('.lvcorps,.hcartes,.hcadre'); return vu(e) && !e.closest('.hfl') && !(p && p.scrollHeight > p.clientHeight + 2) && (q.left < b.left - 1 || q.right > b.right + 1 || q.top < b.top - 1 || q.bottom > b.bottom + 1 || q.bottom > innerHeight || q.right > innerWidth); }).map(mot),
        coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot),
        croises: blocs.flatMap((x, i) => blocs.slice(i + 1).filter(y => !x.contains(y) && !y.contains(x) && croise(x.getBoundingClientRect(), y.getBoundingClientRect())).map(y => mot(x) + ' / ' + mot(y))),
        sceaux: [...f.querySelectorAll('button:not(:disabled)')].filter(e => vu(e) && /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length };
    }, boite);
    if (await page.evaluate(() => { const d = document.querySelector('.argrand .armec'), q = d?.parentElement.getBoundingClientRect(), r = d?.getBoundingClientRect(); return !!d && (q.height < 60 || r.top < q.top - 2 || r.bottom > q.bottom + 2); })) dit(`${nom} : l'arme en grand déborde sur les textes ${await page.evaluate(() => { const d = document.querySelector('.argrand .armec'), f = r => [r.top, r.height].map(Math.round).join('+'); return f(d.parentElement.getBoundingClientRect()) + ' / ' + f(d.getBoundingClientRect()); })}`);
    const depasse = await page.$$eval('.ho .cr, .ho .het', l => l.filter(e => { const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(), h = e.closest('.ho').getBoundingClientRect(); return t.width && (t.right > h.right + 1 || t.left < h.left - 1); }).map(e => e.textContent)); if (depasse.length) dit(`${nom} : textes plus larges que leur homme, ils se chevauchent : ${depasse.slice(0, 3).join(' ; ')}`);
    for (const k of ['petits', 'dehors', 'coupes', 'croises']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 5).join(' | ')}`); if (r.sceaux > 1) dit(`${nom} : ${r.sceaux} sceaux`);
  };
  /** La chronique s'ouvre d'elle-même à la fin de l'année (e2e/chronique.mjs) : un clic la montre entière, puis « Fermer ». */
  const fermerChronique = async () => { await page.waitForSelector('.chro'); await page.evaluate(() => { document.querySelector('.chfeuille').click(); document.querySelector('.ouvre')?.classList.remove('ouvre'); }); await click('.chfermer'); };
  const camp = (f, x) => page.evaluate(f, x), texte = s => page.textContent(s).catch(() => '');
  await page.addInitScript(v => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', v); }, relief ? '' : 'plan');
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCamp'); await click('#composer'); await armee(page); await click('#toCamp');
  await avant05(page); // l'hiver d'une campagne commencée avant la 0.5 (prétendants) ; celui des dix-huit hommes : dix-huit.mjs
  // dernière étape : un vétéran et un mort dans le clan, puis le château
  const chateau = async plus => { await page.evaluate(plus => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.kind === 'chateau'); c.step = n.step; c.path = [c.nodes.find(x => x.next.includes(n.id)).id]; c.rest = undefined; c.koku = 50;
    c.clan[1].xp = 11; c.clan[1].batailles = 7; c.clan.slice(2).forEach(m => { m.xp = 0; }); c.memorial.push({ name: 'Goro', type: 'soldat', portrait: 11, province: 'Kai', batailles: 3 }); c.chronique = [{ step: 3, province: 'Kai', kind: 'bataille', clan: 'Hayate', won: true, morts: [{ name: 'Goro', type: 'soldat', portrait: 11 }], blesses: 0, phrase: 'un1' }];
    if (plus) { const T = ['roi', 'cavalier', 'soldat', 'hatamoto', 'monomi', 'soldat', 'soldat'], P = [2, 5, 3, 7, 4, 8, 9]; c.village = T.map((type, i) => ({ cid: 50 + i, type, weapon: 'nodachi', name: 'Kagemi' + 'abcdefg'[i], portrait: P[i], xp: 4, wounds: i % 3 ? [] : ['bras', 'cotes'], batailles: 4 }));
      const H = (name, portrait, fin, x = {}) => ({ name, type: 'soldat', portrait, annee: 1, batailles: 11, fin, ...x }), R = (id, type, facture, x) => ({ id, type, facture, qualite: 'commande', ...x }); // râtelier : l'arme du premier mort, celle d'un chef, un yumi et un kanabō
      c.nextArme = 900; c.surnoms = ['Sasa no yuki']; c.memorial.forEach(d => { d.vieux = true; }); c.memorial.push({ name: 'Goro', type: 'soldat', portrait: 11, province: 'Shimotsuke', batailles: 11, arme: 801, xp: 6 });
      c.ratelier = [R(801, 'katana', 'shimada', { surnom: 'Sasa no yuki', poignee: 3, garde: 1, porteurs: [H('Zenbei', 12, { quoi: 'adieu', annee: 1 }), H('Yahei', 13, { quoi: 'change', annee: 1 }), H('Kisuke', 14, { quoi: 'change', annee: 1 }), H('Goro', 11, { quoi: 'mort', province: 'Shimotsuke', step: 4, annee: 1 })] }),
        R(802, 'nodachi', 'odawara', { poignee: 5, garde: 5, porteurs: [H('Genba', 1, { quoi: 'pris', province: 'Shimotsuke', annee: 1 }, { clan: 'Kurogane', type: 'roi' })] }), R(803, 'yumi', 'nurigome', { porteurs: [H('Yahei', 13, { quoi: 'change', annee: 1 })] }), R(804, 'kanabo', 'ruban', { porteurs: [H('Zenbei', 14, { quoi: 'change', annee: 1 })] }),
        ...['Tatewaki', 'Kageyu', 'Daizen', 'Ienaga', 'Oribe', 'Yukio', 'Shuzen', 'Jibu'].map((nom, i) => R(810 + i, ['yumi', 'kanabo', 'nodachi', 'katana'][i % 4], ['rouge', 'clous', 'seki', 'osafune'][i % 4], { ...(i % 4 > 1 ? { poignee: i % 4 === 2 ? 5 : 4, garde: i + 1 } : {}), porteurs: [H(nom, 0, { quoi: 'pris', province: 'Harima', annee: 1 }, { clan: 'Homura', type: 'roi', batailles: 0 })] }))];
      for (let i = 0; i < 9; i++) c.memorial.push({ name: 'Yoichi', type: 'soldat', portrait: 12 + i % 6, province: 'Shimotsuke', batailles: i }); }
    d.goto('carte'); }, plus); await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await page.evaluate(() => window.kenbuDebug.campFinish(true, 0, 0)); await page.waitForSelector('[data-act=accept]'); };
  // la chronique, puis celui qui demande à partir (avant le village, une question, un seul clic), puis Mikawa
  const entrer = async () => { await click('[data-act=accept]'); await fermerChronique(); }, carnet = async () => { await click('.tcarnet'); await page.waitForSelector('.livre'); }, onglet = o => click(`[data-act=onglet][data-o=${o}]`), fermer = () => click('[data-act=carnetFermer]');
  await chateau(false);
  if ((await texte('[data-act=accept]')).trim() !== 'Rentrer à Mikawa') dit('le bilan ne dit pas qu\'on rentre à Mikawa'); await entrer(); await page.waitForSelector('.p-adieux').catch(() => dit('personne ne demande à partir'));
  const c1 = await camp(() => { const c = window.kenbuDebug.campDebug.c; return { hiver: !!c.hiver, koku: c.koku, donne: c.hiver?.donne, n: c.clan.length, vet: c.hiver?.adieu?.homme.name }; });
  if (!c1.hiver || c1.koku !== 20 || !(c1.donne > 0) || c1.n !== 3) dit('hiver mal commencé ' + JSON.stringify(c1)); await verifie('adieux', '.campagne .sheet');
  // le clan reste sous les yeux : compté par troupe, et l'on sait que c'est le dernier de la sienne
  if (!/seul kiba-musha/.test(await texte('.hrep')) || (await texte('.ct .cn')) !== c1.vet || (await texte('.ct .cvie')).length < 80) dit('la fiche de celui qui part, ou « ton seul kiba-musha », manque');
  // les deux réponses se remplissent pareil, en entier (Hervé, 30/12/2026) ; un seul jeune : toute la zone est le bouton
  for (const r of ['oui', 'non']) { const sel = `[data-act=adieu][data-r=${r}]`; await page.hover(sel); await page.waitForTimeout(250); const f = await page.$eval(sel, e => getComputedStyle(e.closest('.hrep')).backgroundColor); if (!/74, 44, 24/.test(f)) dit(`adieux, « ${r} » : la zone ne se remplit pas en entier (${f})`); await page.screenshot({ path: `shots/hiver-adieux-${r}-${width}.png` }); }
  await click('[data-act=adieu][data-r=oui]'); await page.waitForSelector('.lititre').catch(() => dit('la réponse ne mène pas au village'));
  if (relief) { // le vrai village : le relief prend la place de l'image, sans rien de la bataille par-dessus
    await page.waitForSelector('.hvue.vif', { state: 'attached', timeout: 240000 }).catch(() => dit('le village en relief n\'arrive pas')); await page.waitForTimeout(900);
    const reste = await page.evaluate(() => [...document.querySelectorAll('header,#actionbar,#overview,#panel,#legend')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.id || e.tagName)); if (reste.length) dit('restes de la bataille au village : ' + reste);
  }
  if (await page.$('[data-act=printemps]') || !/Choisis qui part/.test(await texte('.cbdit'))) dit('on peut partir sans avoir choisi qui part'); await verifie('village', '#campagne'); await carnet();
  // le départ : le vétéran n'est plus là, le domaine envoie un homme, on lui choisit une arme et un visage
  await page.waitForSelector('.p-depart'); if ((await texte('.p-depart')).includes(c1.vet)) dit('celui qui part à la retraite est encore proposé'); if (!/une lettre du camp/.test(await texte('.usage'))) dit('pas de ligne « Usage » dans le carnet'); if (await page.$('.livre [data-act=printemps]')) dit('un sceau dans le carnet');
  const pret = t => texte(`.neufs [data-type=${t}] .hn`), p0 = await pret('cavalier'); if (await page.$$eval('.neufs .ho', l => l.length) !== 5) dit('il n\'y a pas cinq prétendants');
  await click('[data-act=appeler][data-type=cavalier]'); await page.waitForSelector('.clair [data-act=rendre]'); if ((await texte('.clair [data-act=rendre] .hn')) !== p0 || (await texte('.ct .cn')) !== p0 || await pret('cavalier') === p0) dit('ce n\'est pas le prétendant choisi qui part'); await click('.clair [data-act=rendre]'); if (await pret('cavalier') !== p0 || await page.$('.clair [data-act=rendre]')) dit('l\'homme rendu ne redevient pas prétendant'); await click('[data-act=appeler][data-type=cavalier]'); await page.waitForSelector('.ct .carmes'); await click('.ct [data-wpn=kanabo]'); if (!/6 sur 6/.test(await texte('.hlev'))) dit('levée pas remplie'); await verifie('depart', '.campagne .sheet');
  await click('.ct .bvisage'); await page.waitForSelector('#galerie'); await page.keyboard.press('Escape'); await page.waitForSelector('#galerie', { state: 'detached' }); if (!await page.$('.p-depart')) dit('Échap dans la galerie quitte aussi le carnet');
  // le mort de l'année se lit dans la chronique, avec sa province
  await onglet('chronique'); await click('[data-act=sous][data-s=batailles]'); if (!/Goro/.test(await texte('.lvcorps'))) dit('le mort de l\'année manque à la chronique');
  await page.keyboard.press('Escape'); await page.waitForSelector('.lititre').catch(() => dit('Échap ne ramène pas au village')); if (!await page.$('.cband [data-act=printemps]')) dit('tout est décidé, le sceau n\'est pas là'); await verifie('village-pret', '#campagne');
  // fermer le jeu en plein hiver : on revient au village, avec ses choix
  await page.reload(); await page.evaluate(() => { window.kenbuFast = true; document.querySelector('#aCont').click(); }); await page.waitForSelector('.cband [data-act=printemps]').catch(() => dit('la reprise ne ramène pas au village'));
  await click('.cband [data-act=printemps]'); await page.waitForSelector('.cmapcv');
  const c2 = await camp(() => { const c = window.kenbuDebug.campDebug.c; return { an: c.annee, step: c.step, hiver: !!c.hiver, armes: c.clan.map(m => m.weapon).join(), lieu: document.querySelector('#campagne').classList.contains('lieu'), rouleau: document.querySelector('.t2')?.textContent, eleve: c.clan.some(m => m.xp === 3) }; });
  if (c2.an !== 2 || c2.step || c2.hiver || !c2.armes.includes('kanabo') || c2.lieu || !/^1539/.test(c2.rouleau) || !c2.eleve) dit('deuxième année mal commencée ' + JSON.stringify(c2)); await page.screenshot({ path: `shots/hiver-carte-${width}.png` });
  // depuis la carte : un portrait du bandeau mène à la page de cet homme, les flèches au suivant, Échap à la carte
  const n3 = await texte('.cbhommes button:last-child b'); await click('.cbhommes button:last-child'); await page.waitForSelector('.campement'); if ((await texte('.ct .cn')) !== n3) dit('le portrait du bandeau n\'ouvre pas le bon homme'); await verifie('hommes', '.campagne .sheet');
  const h0 = await texte('.ct .cn'); await page.keyboard.press('ArrowRight'); if (await texte('.ct .cn') === h0) dit('la flèche ne change pas d\'homme'); await page.keyboard.press('Escape'); await page.waitForSelector('.cmapcv').catch(() => dit('Échap ne ramène pas à la carte'));
  if (relief) { // la bataille d'après a retrouvé ses cases et sa caméra
    await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle && document.querySelector('#boardwrap').classList.contains('v3d')); await page.waitForTimeout(1500); await page.screenshot({ path: `shots/hiver-bataille-${width}.png` });
    const v = await page.evaluate(() => window.kenbuDebug.vueFixe); if (v !== false) dit('la bataille garde la vue du village'); await page.evaluate(() => window.kenbuDebug.campFinish(true, 0, 0)); await click('[data-act=accept]'); await page.waitForTimeout(300);
  }
  // beaucoup de monde : dix hommes, dix morts
  await chateau(true); await entrer(); await page.waitForSelector('.p-adieux,.lititre'); if (await page.$('.p-adieux')) { await verifie('monde-adieux', '.campagne .sheet'); await click('[data-act=adieu][data-r=oui]'); } await page.waitForSelector('.lititre'); await verifie('monde-village', '#campagne');
  // l'arme du mort attend un porteur : le bandeau la compte et mène aux armes ; on la confie, on la reprend, on la confie encore
  const n1 = +await texte('.cbfaire [data-o=armes] b'); if (!(n1 > 0)) dit('le village ne compte pas les armes sans porteur'); await click('.cbfaire [data-o=armes]'); await page.waitForSelector('.arbande'); await click('.arv[data-arme="801"]');
  const confiee = () => camp(() => (window.kenbuDebug.campDebug.c.hiver.armes || []).map(x => x.arme + ':' + x.cid).join()), porte = await page.$$eval('.arqui [data-act=confier][data-cid]', l => l[2].dataset.cid);
  const nom = () => texte('.armes h2'); if (!/Sasa no yuki/.test(await nom()) || !await page.$('.argarde.on')) dit('l\'arme du mort n\'est pas montrée au râtelier'); await click(`[data-act=confier][data-cid="${porte}"]`); if (await confiee() !== '801:' + porte || !await page.$('.arqui .on[data-act=confier]')) dit('arme pas confiée : ' + await confiee()); await verifie('armes-confier', '.campagne .sheet');
  await click('.argarde'); if (await confiee()) dit('arme pas reprise'); await click(`[data-act=confier][data-cid="${porte}"]`); await fermer(); await page.waitForSelector('.lititre'); if ((+await texte('.cbfaire [data-o=armes] b') || 0) !== n1 - 1) dit('l\'arme confiée compte encore');
  await carnet(); await verifie('monde-depart', '.campagne .sheet');
  const part = await page.$$eval('.clair .ho', l => l.length), chef = await page.$eval('.clair [data-act=choisir]', b => b.dataset.cid); await click('.clair [data-act=choisir]'); if (await page.$$eval('.clair .ho', l => l.length) !== part - 1) dit('un clic ne laisse pas un homme au village'); await verifie('monde-place', '.campagne .sheet');
  // le pire des cas, vu une fois sur deux selon les blessures : une douzaine d'hommes à Mikawa, tous blessés deux fois, et l'armée sans taishō
  const avant = await camp(() => { const c = window.kenbuDebug.campDebug.c, garde = JSON.stringify(c.village), modele = [...c.village, ...c.clan].find(m => m.type === 'cavalier') || c.clan[0]; while (c.village.length + c.clan.length < 14) c.village.push({ ...modele, arme: undefined, cid: 80 + c.village.length, name: 'Kagemo' + c.village.length }); [...c.village, ...c.clan].forEach(m => { m.plaiesAvant = m.wounds; m.wounds = ['cotes', 'jambe']; m.xp0 = m.xp; m.xp = Math.max(m.xp, 9); }); return garde; });
  await onglet('hommes'); await verifie('monde-blesses', '.campagne .sheet');
  const coupees = await page.$$eval('.ho .cr, .ho .het, .ct .cl', l => l.filter(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right > e.closest('.ho,.cl').getBoundingClientRect().right + 1; }).length); if (coupees) dit(coupees + ' textes débordent de leur homme au départ');
  await camp(garde => { const c = window.kenbuDebug.campDebug.c; [...c.village, ...c.clan].forEach(m => { m.wounds = m.plaiesAvant; m.xp = m.xp0; delete m.plaiesAvant; delete m.xp0; }); c.village = c.village.filter(m => JSON.parse(garde).some(g => g.cid === m.cid)); }, avant); await onglet('hommes');
  // le trésor : une arme en grand, dix au plus en bande, qu'on feuillette ; toutes les armes ; Échap ramène pas à pas au trésor
  await page.locator(`.p-depart [data-cid="${porte}"][data-vu]`).hover(); await page.waitForTimeout(250); if (!/Sasa no yuki/.test(await texte('.ct .cac'))) dit('le départ ne montre pas l\'arme confiée'); await onglet('armes'); await page.waitForSelector('.arbande'); await verifie('armes', '.campagne .sheet'); const n0 = await nom();
  if ((await page.$$('.arbande .arv')).length !== 10) dit('le trésor ne montre pas dix armes'); await page.keyboard.press('ArrowRight'); if (await nom() === n0) dit('la page ne se feuillette pas');
  await click('.arv[data-arme="801"]'); if (!/Sasa no yuki/.test(await nom()) || !/Goro/.test(await texte('.arpor')) || !await page.$('.arqui .on')) dit('fiche incomplète');
  await click('[data-act=toutes]'); await page.waitForSelector('.artoutes'); await verifie('armes-toutes', '.campagne .sheet'); const total = await camp(() => { const c = window.kenbuDebug.campDebug.c; return c.clan.length + (c.village || []).length + c.ratelier.length; });
  if (!/Confié à/.test(await texte('.artas .arv[data-arme="801"]'))) dit('la liste oublie l\'arme confiée');
  if ((await page.$$('.artas .arv')).length !== total) dit('la liste ne montre pas toutes les armes'); await page.keyboard.press('Escape'); await page.waitForSelector('.arbande').catch(() => dit('Échap ne ramène pas au trésor')); if (!/Sasa no yuki/.test(await nom())) dit('le retour perd l\'arme regardée');
  for (const id of [803, 804]) { await click('[data-act=toutes]'); await click(`.artas .arv[data-arme="${id}"]`); await page.waitForSelector('.arbande'); await verifie('arme-' + id, '.campagne .sheet'); }
  await onglet('hommes'); await fermer(); await page.waitForSelector('.lititre'); if (await page.$('[data-act=printemps]')) dit('l\'armée part sans son taishō'); await carnet(); await click(`.ho[data-act=choisir][data-cid="${chef}"]`); await fermer(); await page.waitForSelector('.lititre'); await verifie('monde-village-pret', '#campagne');
  // au printemps, il la porte ; en marche, les mêmes armes sans rien à confier
  await click('.cband [data-act=printemps]'); await page.waitForSelector('.cmapcv');
  if (!await camp(cid => { const c = window.kenbuDebug.campDebug.c, m = [...c.clan, ...c.village].find(m => m.cid === +cid); return m?.arme?.id === 801 && m.weapon === 'katana' && m.arme.porteurs.at(-1).name === m.name; }, porte)) dit('l\'arme confiée n\'est pas portée au printemps');
  await carnet(); if (!await page.$$eval('.gh h2', l => l.some(h => h.textContent === 'À Mikawa'))) dit('les hommes du village manquent à la page'); await verifie('monde-hommes', '.campagne .sheet');
  // des otages : à part des hommes de Mikawa, avec leur retour expliqué (Hervé, 28/12/2026)
  const og = await camp(() => { const c = window.kenbuDebug.campDebug.c, l = c.village.slice(0, 2); l.forEach(m => { m.otage = true; m.chez = 'Homura'; }); return l.map(m => m.cid); });
  await onglet('hommes'); await click(`.ho[data-cid="${og[0]}"]`); const gr = await page.$$eval('.gh h2', l => l.map(h => [h.firstChild.textContent, [...h.nextElementSibling.querySelectorAll('[data-cid]')].map(b => +b.dataset.cid)]));
  if (gr.map(g => g[0]).join() !== 'En marche,Retenus en otage,À Mikawa' || gr[1][1].slice().sort().join() !== og.slice().sort().join()) dit('otages mal rangés ' + JSON.stringify(gr));
  if (!/En otage chez le clan Homura jusqu'à\sl'hiver/.test(await texte('.ct .csit')) || !/Ils reviennent l'hiver/.test(await texte('.cgauche'))) dit('la fiche ne dit pas chez qui il est otage'); await verifie('hommes-otages', '.campagne .sheet');
  await onglet('armes'); await page.waitForSelector('.arbande'); if (await page.$('.arqui')) dit('on confie une arme en pleine marche'); await verifie('armes-camp', '.campagne .sheet'); await fermer(); await page.waitForSelector('.cmapcv').catch(() => dit('« Fermer » ne ramène pas à la carte'));
  await page.close(); console.log(width, 'fini');
}
const TAILLES = (process.env.TAILLES || '1920,1366,1100').split(','); // TAILLES=1366,1100 : sans la vue en relief, bien plus rapide
await Promise.all([[1920, 1080, true], [1366, 768, false], [1100, 600, false]].filter(t => TAILLES.includes(String(t[0]))).map(t => tour(...t)));
await nav.close(); stop();
if (erreurs.length) { console.log(erreurs.length + ' problème(s)'); process.exit(1); }
console.log('L\'hiver à Mikawa : tout est bon.');
