/* L'histoire de la première année (Hervé, 26/12/2026) : les pages du carnet de Kamon viennent au bon moment, une seule fois ; les réponses coûtent ce qu'elles annoncent ;
   l'acte en cercle suit les signatures et se relit depuis la carte ; une page ouverte puis le jeu fermé, elle revient. Rien de coupé, rien sous 15 px, un seul sceau,
   à trois tailles d'écran. Photos : shots/recit-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium, { recit: true }), erreurs = [];
async function tour(width, height) {
  const page = await nav.newPage({ viewport: { width, height } }), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); };
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  const click = async s => { await page.waitForSelector(s, { state: 'attached', timeout: 60000 }); await page.evaluate(s => document.querySelector(s).click(), s); };
  const camp = (f, x) => page.evaluate(f, x), texte = s => page.textContent(s, { timeout: 2000 }).catch(() => '');
  const verifie = async nom => {
    await page.waitForFunction(() => [...document.querySelectorAll('.recit img')].every(i => i.complete)); await page.mouse.move(3, height / 3); await page.waitForTimeout(80); await page.screenshot({ path: `shots/recit-${nom}-${width}.png` });
    const r = await page.evaluate(() => {
      const f = document.querySelector('.campagne .sheet'), b = f.getBoundingClientRect(), vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }, mot = e => `${e.className?.baseVal ?? e.className} « ${e.textContent.trim().slice(0, 40)} »`;
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), blocs = [...f.querySelectorAll('.hhaut,.robj,.rimg,.rgens,figcaption,.rtxt>*,.foot button')].filter(vu);
      const croise = (x, y) => x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2;
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9 || !/^"?(Faustina|Shippori)/.test(getComputedStyle(e).fontFamily)).map(mot),
        dehors: [...txt, ...blocs].filter(e => { const q = e.getBoundingClientRect(); return q.left < b.left - 1 || q.right > b.right + 1 || q.top < b.top - 1 || q.bottom > b.bottom + 1 || q.bottom > innerHeight || q.right > innerWidth; }).map(mot),
        coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot),
        croises: blocs.flatMap((x, i) => blocs.slice(i + 1).filter(y => croise(x.getBoundingClientRect(), y.getBoundingClientRect())).map(y => mot(x) + ' / ' + mot(y))),
        defile: f.scrollHeight > f.clientHeight + 2 ? ['la page défile'] : [],
        // le 26/12/2026, une règle de la chronique rapetissait les portraits (60 px dans un disque de 230)
        portraits: [...f.querySelectorAll('.rpor')].filter(e => !(e.querySelector('.portrait')?.getBoundingClientRect().width > e.getBoundingClientRect().width * .8)).map(e => 'portrait trop petit : ' + e.parentElement.textContent.trim()),
        images: [...f.querySelectorAll('.rimg')].filter(e => !e.naturalWidth || Math.abs(e.clientWidth / e.clientHeight - e.naturalWidth / e.naturalHeight) > .02 || e.clientHeight < innerHeight * .3).map(e => 'image absente, déformée ou trop petite : ' + e.alt),
        sceaux: [...f.querySelectorAll('button:not(:disabled)')].filter(e => vu(e) && /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length };
    });
    for (const k of ['petits', 'dehors', 'coupes', 'croises', 'defile', 'portraits', 'images']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 5).join(' | ')}`); if (r.sceaux > 1) dit(`${nom} : ${r.sceaux} sceaux`);
  };
  /** La page attendue est là : on la photographie, puis on la tourne. */
  const lire = async (s, touche) => { await page.waitForSelector('.r-' + s, { timeout: 60000 }).catch(() => dit('page absente : ' + s)); await verifie(s); if (touche) await page.keyboard.press(touche); else await click('[data-act=recitSuite]'); await page.waitForSelector('.r-' + s, { state: 'detached', timeout: 10000 }).catch(() => dit('la page ne se tourne pas : ' + s)); };
  /** Un seul clic répond et tourne la page (Hervé, 28/12/2026) ; ce qu'a donné la réponse se lit sur l'écran suivant. */
  const repond = async (sel, s, mot) => { await click(sel); await page.waitForSelector('.r-' + s, { state: 'detached', timeout: 10000 }).catch(() => dit('il faut plus d\'un clic pour répondre : ' + s)); if (!mot.test(await texte('.cmot'))) dit(`${s} : la suite de la réponse ne se lit pas`); await page.waitForTimeout(300); await page.screenshot({ path: `shots/recit-mot-${s}-${width}.png` }); };
  /** L'acte se relit dans le carnet : La chronique du clan, L'enjeu. */
  const lireActe = async () => { await click('.tcarnet'); await click('[data-act=onglet][data-o=chronique]'); await click('[data-act=sous][data-s=enjeu]'); await click('[data-act=acte]'); await page.waitForSelector('.lvacte'); };
  const livrer = async (morts = 0) => { await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await camp(m => window.kenbuDebug.campFinish(true, m, 0), morts); await click('[data-act=accept]'); };
  /** La réponse pointée remplit toute sa zone, qu'on désigne un homme ou non (Hervé, 30/12/2026). */
  const zone = async sel => { await page.hover(sel); await page.waitForTimeout(250); const r = await page.$eval(sel, e => getComputedStyle(e.closest('.hrep')).backgroundColor + ' / ' + getComputedStyle([...document.querySelectorAll('.hrep')].at(-1)).getPropertyValue('--sepia').trim()); if (!/74, 44, 24/.test(r)) dit('la réponse pointée ne se remplit pas en entier : ' + r); await page.screenshot({ path: `shots/recit-zone-${width}.png` }); };
  const jeu = () => camp(() => { const c = window.kenbuDebug.campDebug.c; return { koku: c.koku, kits: c.kits, clan: c.clan.length, village: (c.village || []).length, vus: c.recit.vus, retirees: c.recit.retirees, renommee: c.renommee ?? 5, ecran: window.kenbuDebug.campDebug.screen }; });

  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  await page.goto(base + '?leger&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`); await click('#toCamp');
  // le pourquoi d'abord (Hervé, 30/12/2026) ; le jeu fermé sur cette page : elle revient à la reprise
  await page.waitForSelector('.r-ordre').catch(() => dit('la carte vient avant la raison de se battre')); await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCont'); await lire('ordre', 'Enter'); await page.waitForSelector('.cmapcv');
  await click('.tcarnet'); await click('[data-act=onglet][data-o=chronique]'); await page.waitForSelector('.lvsous'); if (await page.$('[data-act=acte]')) dit('« L\'acte » se lit avant que Kamon l\'ait reçu'); await click('[data-act=carnetFermer]');
  await click('.campagne .go'); await page.waitForSelector('[data-act=arrive]').catch(() => dit('« Livrer bataille » ne mène pas droit à la bataille')); await livrer();
  if (await page.$('.r-rentrent .mort')) dit('un mort dans une bataille sans perte'); if (!await page.locator('.r-rentrent .rgens').isVisible()) dit('les hommes rentrés ne se voient pas');
  // l'armée la plus nombreuse, un mort compris, tient sous l'image de Kamon
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c; d.vrais = c.clan; c.clan = [...c.clan, ...[4, 5].map(i => ({ ...c.clan[2], cid: 70 + i, name: 'Kanbei', portrait: i, type: 'hatamoto' }))]; c.memorial.push({ type: 'soldat', portrait: 7, name: 'Magobei', province: 'Mikawa', step: 0 }); d.goto('recit'); }); await verifie('rentrent-six');
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.clan = d.vrais; c.memorial.pop(); d.goto('recit'); }); await lire('rentrent'); await lire('sceaux', 'ArrowRight');
  await page.waitForSelector('.camp, [data-act=map]'); if ((await jeu()).ecran !== 'camp') dit('pas de camp après les pages'); await click('[data-act=map]'); await lire('lettres');
  await lireActe(); await verifie('acte'); await page.keyboard.press('Escape'); await page.waitForSelector('.lvacte', { state: 'detached' }); await page.keyboard.press('Escape'); await page.waitForSelector('.cmapcv');
  // une bataille à l'étape 2, contre un clan dont l'héritier posera sa condition
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.nodes.filter(n => n.step === 1).forEach((n, i) => { if (!n.clan || !['bataille', 'elite'].includes(n.kind)) { n.kind = 'bataille'; n.clan = ['Usugumo', 'Homura', 'Aonami'][i]; } }); d.goto('carte'); });
  await click('.campagne .go'); await lire('rendues'); await livrer(1);
  // les trois conditions, l'une après l'autre
  const pose = (condition, double, plus = {}) => camp(([condition, double, plus]) => { const d = window.kenbuDebug.campDebug, c = d.c; c.recit.heritier = { clan: 'Usugumo', mort: false, condition, double, ...plus.h }; c.koku = plus.koku ?? 14; c.kits = 3; d.goto('recit'); }, [condition, double, plus]);
  await page.waitForSelector('.r-heritier'); await camp(() => { const c = window.kenbuDebug.campDebug.c; while (c.clan.length < 6) c.clan.push({ ...c.clan[1], cid: 60 + c.clan.length, name: 'Kagemi', portrait: 3 + c.clan.length, type: 'soldat' }); });
  await pose('riz', false, { koku: 3 }); if (!await page.$('.hrep[data-r=oui]:disabled') || !/Il te manque 3 koku/.test(await texte('.hreps'))) dit('condition trop chère sans sa raison'); if (await page.$('[data-act=recitSuite]')) dit('on tourne la page sans avoir répondu'); await verifie('heritier-cher');
  await pose('soins', true); await verifie('heritier-soins'); await repond('.hrep[data-r=non]', 'heritier', /J.ai refusé/); if ((await jeu()).retirees.length) dit('refus : une signature retirée');
  await pose('riz', true); if (!/douze koku/.test(await texte('.rtxt'))) dit('condition doublée pas écrite'); await repond('.hrep[data-r=oui]', 'heritier', /J.ai accepté/); { const j = await jeu(); if (j.koku !== 2 || j.retirees.join() !== 'Usugumo') dit('condition acceptée mal comptée ' + JSON.stringify(j)); } await camp(() => { window.kenbuDebug.campDebug.c.recit.retirees = []; });
  await pose('riz', false, { h: { mort: true } }); await verifie('heritier-mort');
  await pose('otage', false); await verifie('heritier-otage'); await zone('.hparmi button:last-child'); const av = await jeu(); await repond('.hparmi button:last-child', 'heritier', /J.ai accepté/); const ap = await jeu();
  if (ap.clan !== av.clan - 1 || ap.village !== av.village + 1 || ap.retirees.join() !== 'Usugumo') dit('otage ou signature mal comptés ' + JSON.stringify([av, ap]));
  // les comptes, puis l'insigne, en rentrant au camp
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.step = 4; c.recit.tues = 11; c.koku = 20; d.goto('camp'); }); await click('[data-act=map]'); await page.waitForSelector('.r-comptes'); await verifie('comptes-attente'); const rn = (await jeu()).renommee;
  await click('.hrep[data-r=nous]'); await page.waitForSelector('.r-comptes', { state: 'detached' }); if (await page.$('.cmot')) dit('le petit papier couvre une page de l\'histoire'); const cp = await jeu(); if (cp.koku !== 14 || cp.renommee !== rn - 1) dit('comptes mal réglés ' + JSON.stringify(cp));
  await lire('insigne'); if (!/Nos maisons ont reçu/.test(await texte('.cmot'))) dit('la suite des comptes ne se lit pas sur la carte'); await page.screenshot({ path: `shots/recit-mot-carte-${width}.png` }); if ((await jeu()).ecran !== 'carte') dit('après les pages, pas de carte'); await lireActe(); if (!/Usugumo/.test(await texte('.lvacte'))) dit('la signature retirée manque sur l\'acte relu');
  // le gardien de l'acte (Hervé, 30/12/2026) : le vieil allié, l'acte remis, puis brûlé ; gagné, puis perdu ou seigneur mort
  const gardien = (retirees, plus, nom) => camp(([retirees, plus, nom]) => { const d = window.kenbuDebug.campDebug, c = d.c; d.avantGardien ||= JSON.stringify(c.recit); Object.assign(c.recit, { heritier: undefined, retirees, ...plus }); c.recit.vus = nom === 'ami' ? c.recit.vus.filter(s => s !== 'ami') : c.recit.vus; d.page(nom); }, [retirees, plus, nom]);
  for (const [nom, plus, vue, mot] of [['ami', { ami: 'victoire' }, 'ami', /servi le thé.*Ōmi/s], ['ami', { ami: 'defaite' }, 'ami-perdu', /m.a écrit.*Ōmi/s], ['remis', {}, 'remis', /m.a ouvert la porte.*gardien/s], ['remis', { gardienMort: true }, 'remis-mort', /mort en défendant la porte.*gardien/s], ['envoye', {}, 'envoye', /brûlé devant moi/]]) {
    await gardien(['Usugumo', 'Homura'], plus, nom); await page.waitForSelector('.r-' + nom); if (!mot.test(await texte('.rtxt'))) dit(vue + ' : texte'); await verifie(vue);
  }
  await camp(() => { const d = window.kenbuDebug.campDebug; d.c.recit = JSON.parse(d.avantGardien); d.goto('carte'); }); await page.waitForSelector('.cmapcv');
  // les demandes de Mikawa (Hervé, 27/12/2026) : une page du même carnet, la première année et les suivantes, sans l'histoire
  const mikawa = (step, annee, koku) => camp(([step, annee, koku]) => { const d = window.kenbuDebug.campDebug, c = d.c; c.annee = annee; if (annee > 1) { c.recit = undefined; c.annees = [{ annee: 1, gagnee: true, rival: 'Kurogane' }]; } c.path = [c.nodes[0].id]; for (let s = 1; s < step; s++) c.path.push(c.nodes.find(n => n.step === s).id); c.step = step; c.koku = koku; c.demandes = undefined; c.affaires = { vues: ['refugies', 'appel', 'corps'] }; if (c.recit) c.recit.vus.push('insigne'); d.goto('camp'); }, [step, annee, koku]);
  const tresor = () => camp(() => { const c = window.kenbuDebug.campDebug.c; return { koku: c.koku, moins: !!c.demandes?.moins }; });
  await mikawa(6, 1, 31); await click('[data-act=map]'); await page.waitForSelector('.r-pont,.r-recolte'); const du = await page.$('.r-pont') ? ['pont', 31, true] : ['recolte', 19, false];
  if (!/automne 1538/.test(await texte('.hhaut'))) dit('date de la demande : ' + await texte('.hhaut')); if (await page.$('[data-act=recitSuite]')) dit('on tourne la demande sans avoir répondu'); await verifie(du[0]); await repond('.hrep[data-r=oui]', du[0], /./);
  const t = await tresor(); if (t.koku !== du[1] || t.moins !== du[2]) dit('demande payée mal comptée ' + JSON.stringify(t));
  await mikawa(4, 2, 5); await click('[data-act=map]'); await page.waitForSelector('.r-recolte'); if (!/été 1539/.test(await texte('.hhaut'))) dit('date de la deuxième année : ' + await texte('.hhaut'));
  if (!await page.$('.hrep[data-r=oui]:disabled') || !/Il te manque 7 koku/.test(await texte('.hreps'))) dit('demande trop chère sans sa raison'); await verifie('recolte-cher'); await repond('.hrep[data-r=non]', 'recolte', /./); await page.waitForSelector('.cmapcv'); if ((await tresor()).moins) dit('refuser le riz ne coûte plus de levée');
  await mikawa(6, 2, 31); await click('[data-act=map]'); await page.waitForSelector('.r-pont'); await verifie('pont'); await repond('.hrep[data-r=oui]', 'pont', /./);
  // les pages de la renommée (textes acceptés par Hervé, 30/12/2026) : chaque réponse dit son prix et ce que la renommée y gagne ou y perd ; un clic, et la jauge a bougé
  for (const [nom, rep, moins, d] of [['corps', 'oui', true, 1], ['appel', 'non', false, -2], ['refugies', 'oui', true, 1]]) {
    await mikawa(5, nom === 'refugies' ? 2 : 1, 20); await camp(([nom, avant]) => { const d = window.kenbuDebug.campDebug, c = d.c; if (nom !== 'refugies') { c.annee = 1; c.annees = undefined; c.recit = JSON.parse(avant.recit || d.avantGardien); c.recit.vus = ['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues', 'comptes', 'insigne']; c.recit.retirees = ['Usugumo']; c.recit.heritier = undefined; }
      c.renommee = 5; c.demandes = undefined; c.affaires = { vues: ['corps', 'appel', 'refugies'].filter(x => x !== nom), ...(nom === 'corps' ? { corps: 'Homura' } : {}) }; d.goto('camp'); }, [nom, {}]);
    await click('[data-act=map]'); await page.waitForSelector('.r-' + nom).catch(() => dit('page absente : ' + nom)); if (await page.$('[data-act=recitSuite]')) dit(nom + ' : on tourne la page sans avoir répondu');
    if (!/Levée −1.*Renommée \+\d.*Renommée −\d/s.test(await texte('.hreps'))) dit(nom + ' : prix ou effet pas écrit'); await verifie(nom); await repond(`.hrep[data-r=${rep}]`, nom, /./);
    const r = await camp(() => { const c = window.kenbuDebug.campDebug.c; return [c.renommee, !!c.demandes?.moins]; }); if (r[0] !== 5 + d || r[1] !== moins) dit(nom + ' : mal compté ' + r);
  }
  // l'offrande des moines, une page du même carnet
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.rest = { node: c.path.at(-1), kind: 'sanctuaire', event: 'offrande' }; c.koku = 10; c.renommee = 5; d.goto('sanctuaire'); }); await page.waitForSelector('.r-offrande'); await verifie('offrande');
  await repond('[data-act=sanctNo]', 'offrande', /page de prières/); { const r = await camp(() => { const c = window.kenbuDebug.campDebug.c; return [c.koku, c.renommee]; }); if (r.join() !== '10,6') dit('offrande laissée mal comptée ' + r); }
  // Ōmi pris pour de vrai : les deux pages viennent avant la chronique, et l'enjeu dit que l'acte est rendu
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.kind === 'chateau'); c.annee = 1; c.annees = undefined; c.demandes = { vues: ['pont', 'recolte'] }; c.recit = JSON.parse(d.avantGardien); c.recit.vus = ['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues', 'comptes', 'insigne', 'ami']; c.step = n.step; c.path = [c.nodes.find(x => x.next.includes(n.id)).id]; d.goto('carte'); });
  await click('.campagne .go'); await livrer(); await page.waitForSelector('.r-lame').catch(() => dit('Ōmi pris : la lame de renom ne se choisit pas')); await verifie('lame'); if (!/DÉG \+1.*Renommée −1.*Renommée \+2/s.test(await texte('.hreps'))) dit('lame : effets pas écrits'); await click('.hrep[data-r=non]'); await page.waitForSelector('.r-remis').catch(() => dit('Ōmi pris : pas de page de l\'acte')); await click('[data-act=recitSuite]'); await page.waitForSelector('.r-envoye'); await click('[data-act=recitSuite]'); await page.waitForSelector('.r-envoye', { state: 'detached' });
  if ((await jeu()).ecran !== 'chronique') dit('après l\'envoyé, pas de chronique : ' + (await jeu()).ecran);
  await camp(() => window.kenbuDebug.campDebug.goto('chronique')); await camp(() => { const d = window.kenbuDebug.campDebug; d.goto('acte'); }); await page.waitForSelector('.lvacte'); if (!/Son gardien l.a rendu/.test(await texte('.lvacte'))) dit('l\'acte rendu ne se lit pas dans le carnet'); await page.screenshot({ path: `shots/recit-acte-rendu-${width}.png` });
  await page.keyboard.press('Escape'); await page.screenshot({ path: `shots/recit-enjeu-fin-${width}.png` });
  // la jauge : dix losanges, ses effets au survol, rien de coupé
  await page.hover('.renom'); await page.waitForTimeout(300); await page.screenshot({ path: `shots/recit-jauge-${width}.png` });
  const jg = await page.evaluate(() => { const b = document.querySelector('.renbulle').getBoundingClientRect(), l = document.querySelector('.renom').getBoundingClientRect(), o = [...document.querySelectorAll('.lvsous>button')].at(-1).getBoundingClientRect(); return { n: document.querySelectorAll('.renom path').length, pleins: document.querySelectorAll('.renom .plein').length, r: window.kenbuDebug.campDebug.c.renommee, vue: getComputedStyle(document.querySelector('.renbulle')).visibility, dehors: b.right > innerWidth || b.bottom > innerHeight || l.right > document.querySelector('.campagne .sheet').getBoundingClientRect().right, croise: l.left < o.right, etroits: [...document.querySelectorAll('.lvev p')].filter(p => p.clientWidth < 180).length, }; });
  if (jg.n !== 10 || jg.pleins !== jg.r || jg.vue !== 'visible' || jg.dehors || jg.croise || jg.etroits) dit('jauge : ' + JSON.stringify(jg)); if (!/Renommée \+2/.test(await texte('.lvenj'))) dit('ce que la lame a changé ne se lit pas dans l\'enjeu');
  await page.close();
}
await Promise.all([[1920, 1080], [1366, 768], [1100, 600]].map(([w, h]) => tour(w, h).catch(e => { erreurs.push(e.message); console.log('✗', w, e.message.slice(0, 400)); })));
await nav.close(); stop();
console.log(erreurs.length ? `✗ ${erreurs.length} problème(s)` : '✓ histoire : pages, réponses et acte'); process.exit(erreurs.length ? 1 : 0);
