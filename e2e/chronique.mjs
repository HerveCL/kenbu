/* La chronique de l'année (Hervé, 26/12/2026) : le coup décisif d'une bataille de campagne laisse son estampe ; à la fin de l'année le rouleau s'ouvre seul, un clic le
   montre entier, « Fermer » mène à l'hiver ; on le relit depuis le village, une année après l'autre. Rien de coupé, rien sous 15 px, aucun sceau à cliquer,
   à trois tailles d'écran. CHRO_IMAGES=dossier : remplit les huit étapes avec c0.jpg à c7.jpg. Photos : shots/chronique-*.png */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';
mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [], IM = process.env.CHRO_IMAGES;
const images = IM ? Array.from({ length: 8 }, (_, i) => `${IM}/c${i}.jpg`).map(f => existsSync(f) ? readFileSync(f).toString('base64') : '') : [];
async function tour(width, height, relief) {
  const ctx = await nav.newContext({ viewport: { width, height } }), page = await ctx.newPage(), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 120000 : 45000);
  page.on('pageerror', e => dit('erreur JS ' + e.message)); page.on('console', m => { if (/chronique non gardée/.test(m.text())) dit(m.text()); });
  const click = async s => { await page.waitForSelector(s, { state: 'attached' }); await page.evaluate(s => document.querySelector(s).click(), s); }, texte = s => page.textContent(s).catch(() => '');
  const verifie = async nom => {
    await page.waitForFunction(() => [...document.querySelectorAll('.chro img')].every(i => i.complete) && [...document.querySelectorAll('.chro canvas')].every(c => c.classList.contains('la'))); await page.waitForTimeout(500); await page.screenshot({ path: `shots/chronique-${nom}-${width}.png` });
    const r = await page.evaluate(() => {
      const f = document.querySelector('.chfeuille'), b = f.getBoundingClientRect(), vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }, mot = e => `${e.className?.baseVal ?? e.className} « ${e.textContent.trim().slice(0, 50)} »`;
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), blocs = [...f.querySelectorAll('.chhaut,.chcarte,.chim,.chtx,.chbas,.chg,.chg>b,.chg em,figure,h3,.chtx p,.chlieu,.chlieu b')].filter(vu), croise = (x, y) => x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2;
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9 || !/^"?Faustina/.test(getComputedStyle(e).fontFamily)).map(mot),
        dehors: [...txt, ...f.querySelectorAll('.chc,.chbas')].filter(e => { const q = e.getBoundingClientRect(); return q.left < b.left - 1 || q.right > b.right + 1 || q.top < b.top - 1 || q.bottom > b.bottom + 1; }).map(mot), coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot),
        croises: blocs.flatMap((x, i) => blocs.slice(i + 1).filter(y => !x.contains(y) && !y.contains(x) && !(x.matches('.chim') && y.matches('.chim')) && croise(x.getBoundingClientRect(), y.getBoundingClientRect())).map(y => mot(x) + ' / ' + mot(y))),
        images: [...f.querySelectorAll('.chim')].filter(e => e.getBoundingClientRect().height < 60).map(e => e.getBoundingClientRect().height + ' px'), boutons: [...f.querySelectorAll('button')].map(b => b.textContent).join() };
    });
    for (const k of ['petits', 'dehors', 'coupes', 'croises', 'images']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 6).join(' | ')}`); if (r.boutons !== 'Fermer') dit(`${nom} : boutons ${r.boutons}`);
  };
  // machine lente : l'image du coup n'est prête qu'une fois le rouleau ouvert ; il doit l'attendre (27/12/2026 : la gravure la remplaçait)
  if (relief) await page.addInitScript(() => { const toBlob = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (...a) { const i = setInterval(() => { if (document.querySelector('.chro')) { clearInterval(i); toBlob.apply(this, a); } }, 50); }; });
  await page.addInitScript(v => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', v); }, relief ? '' : 'plan');
  await page.goto(base + '?leger&seed=4&heure=jour&cam=non'); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`); await click('#toCamp');
  await page.waitForSelector('.cmapcv'); if (!/^1538/.test(await texte('.t2'))) dit('la carte ne dit pas 1538 : ' + await texte('.t2'));
  await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle);
  if (relief) { // un vrai coup décisif dans la bataille de campagne : son image est gardée, avec le nom de celui qui a frappé
    await click('#autoPlace'); await click('#start'); await page.waitForFunction(() => window.kenbuArena3d);
    await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => { const a = window.kenbuArena3d; return a.figurines === 'ok' && a.objets !== 'charge' && !!window.kenbuDebug.arena; });
    await page.evaluate(() => { const d = window.kenbuDebug, a = window.kenbuArena3d, u = (id, owner, name) => ({ id, owner, type: 'roi', weapon: 'katana', q: 0, r: 0, xp: 0, leftZone: true, revealed: true, name, portrait: id % 3 }), nom = d.campDebug.c.clan[0].name;
      const A = d.Arena.create({ q: 0, r: 0, terrain: 'plaine', att: [u(901, 0, nom)], def: [u(951, 1, 'Genba')] }, { seed: 3, kanabo: 'B' }); A.obs.clear(); Object.assign(d.Arena.fighter(A, 901), { x: 2, y: 4 }); Object.assign(d.Arena.fighter(A, 951), { x: 2, y: 3, hp: 1 });
      A.active = 901; A.idx = A.order.indexOf(901); A.moved = false; d.arena.A = A; d.arena.prev = null; d.arena.auto = false; d.arena.done = false; d.render(); a.overview(); a.renderNow(); a.sceneVoulue = 'duel'; window.kenbuFast = false;
      const dessiner = a.dessiner; a.dessiner = function () { if (this.film?.on && !this.film.c.entiere) return; dessiner.call(this); }; // sans carte graphique : on ne dessine que l'estampe
      d.Arena.doAttack(A, 951); d.reprendreArene(); });
    await page.waitForFunction(() => window.kenbuDebug.campDebug.c.current?.coup, null, { timeout: 120000 }).catch(() => dit('le coup décisif ne laisse rien')); await page.waitForFunction(() => !window.kenbuArena3d.enScene()); await page.evaluate(() => { window.kenbuFast = true; });
    const h = await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; return [c.current.coup, c.clan[0].name]; }); if (!h[0].nous || h[0].heros !== h[1]) dit('héros du coup ' + JSON.stringify(h));
  }
  await page.evaluate(() => window.kenbuDebug.campFinish(true, 0, 0)); await click('[data-act=accept]'); await page.waitForSelector('.lititre');
  const f0 = await page.evaluate(() => window.kenbuDebug.campDebug.c.chronique[0]); if (!!f0.image !== !!relief || f0.province !== 'Mikawa' || !f0.phrase) dit('premier fait ' + JSON.stringify(f0));
  // le milieu de l'année est écrit d'avance, avec les phrases les plus longues ; la dernière bataille est vraiment jouée
  const an = async (chargee) => { await page.evaluate(chargee => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.kind === 'chateau'); c.step = n.step; c.path = [c.nodes.find(x => x.next.includes(n.id)).id]; c.rest = undefined;
    const H = (name, portrait) => ({ name, type: 'soldat', portrait }), F = (step, province, clan, phrase, x = {}) => ({ step, province, kind: 'bataille', clan, won: true, morts: [], blesses: 0, phrase, ...x });
    if (chargee) c.chronique = [c.chronique[0], F(1, 'Suruga', 'Mitsuboshi', 'coup1', { heros: 'Zenbei' }), { step: 2, province: 'Izu', kind: 'village', morts: [], blesses: 0, phrase: 'village' }, F(3, 'Shimotsuke', 'Shiranami', 'un1', { morts: [H('Goro', 11)] }), F(4, 'Hida', 'Tsukikage', 'chef2', { chef: 'Genba', kind: 'elite' }),
      F(5, 'Echizen', 'Yukishiro', 'perdue2', { won: false, morts: [H('Yahei', 13), H('Kagemitsu', 12)] }), F(6, 'Harima', 'Karasuba', 'des2', { morts: [H('Yoichi', 9), H('Matagoro', 8), H('Genta', 7)] })];
    if (chargee) { const A = (id, type, facture, x) => ({ id, type, facture, qualite: 'commande', ...x }); c.ratelier = [A(801, 'katana', 'shimada', { poignee: 3, garde: 1, porteurs: [{ name: 'Goro', type: 'soldat', annee: 1, batailles: 3, fin: { quoi: 'mort', province: 'Shimotsuke', annee: 1 } }] }), A(802, 'nodachi', 'odawara', { poignee: 5, garde: 5, porteurs: [{ name: 'Genba', type: 'roi', clan: 'Tsukikage', annee: 1, batailles: 0, fin: { quoi: 'pris', province: 'Shimotsuke', annee: 1 } }] })]; c.nextArme = 900; c.renoms = 2; c.chronique[3].armes = [801, 802]; c.village = [{ ...c.clan.at(-1), cid: 990, name: 'Sakon', otage: true }]; }
    d.goto('carte'); }, chargee); await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await page.evaluate(() => window.kenbuDebug.campFinish(true, 0, 0)); };
  await an(true);
  if (images.length) await page.evaluate(async im => { const c = window.kenbuDebug.campDebug.c, t = await new Promise(r => { const o = indexedDB.open('kenbu.chronique', 1); o.onupgradeneeded = () => o.result.createObjectStore('images'); o.onsuccess = () => r(o.result); }), s = t.transaction('images', 'readwrite').objectStore('images');
    im.forEach((b, i) => { if (b) s.put(new Blob([Uint8Array.from(atob(b), x => x.charCodeAt(0))], { type: 'image/jpeg' }), `${c.cle}/1538/${i}`); }); c.chronique.forEach((f, i) => { if (f.won !== undefined && im[i]) f.image = true; }); if (im[7]) c.current.coup = { nous: true }; }, images);
  await click('[data-act=accept]'); await page.waitForSelector('.chro.ouvre'); await page.waitForTimeout(500); await page.screenshot({ path: `shots/chronique-ouvre-${width}.png` });
  await page.evaluate(() => document.getAnimations().forEach(a => { a.currentTime = 700; a.pause(); })); await page.evaluate(() => { document.getAnimations().forEach(a => a.play()); document.querySelector('.chfeuille').click(); }); if (await page.$('.ouvre')) dit('un clic ne montre pas le rouleau entier');
  if (!/^Chronique de l'année 1538$/.test(await texte('.chro h1'))) dit('titre ' + await texte('.chro h1')); if (!/pour y passer l'hiver\.$/.test(await texte('.chhaut p'))) dit('dernière phrase ' + await texte('.chhaut p'));
  // chaque lieu et chaque clan dit ce qu'il est ; l'otage a son propre groupe, les morts le leur (Hervé, 28/12/2026)
  const lus = await page.$$eval('.chc', l => l.map(e => e.querySelector('h3').textContent + ' | ' + e.querySelector('.chtx p').textContent)), gens = await page.$$eval('.chg', l => l.map(e => e.querySelector('b').textContent + ' : ' + [...e.querySelectorAll('em')].map(x => x.textContent).join(', ')));
  for (const t of ['2. Bataille en Suruga | contre le clan Mitsuboshi', '3. Halte dans un village | en Izu', '5. Camp pris en Hida | contre le clan Tsukikage', '6. Bataille perdue en Echizen | contre le clan Yukishiro']) if (!lus.includes(t)) dit(`étape « ${t} » absente : ${lus.join(' / ')}`);
  if (!/^8\. Prise du fort d'Ōmi \| tenu par le clan /.test(lus[7])) dit('dernière étape ' + lus[7]);
  if (!gens.includes('Otage, libéré cet hiver : Sakon') || !/^Morts : † Goro, † Yahei, † Kagemitsu, † Yoichi, † Matagoro, † Genta$/.test(gens.at(-1)) || !/^Rentrés avec l'armée/.test(gens[0])) dit('les hommes ' + gens.join(' / '));
  if (await page.$$eval('.chlieu', l => l.map(e => e.querySelector('i').textContent).join('')) !== '12345678') dit('les numéros de la carte'); if (await page.$$eval('.chc', l => l.length) !== 8) dit('il manque des étapes'); if (relief && !await page.$('.chim canvas')) dit('l\'estampe n\'est pas montrée');
  await verifie('1538');
  await page.keyboard.press('Escape'); await page.waitForSelector('.lititre,.p-adieux'); if (await page.$('.p-adieux')) await click('.p-adieux [data-act=adieu][data-r=non]'); await page.waitForSelector('.lititre').catch(() => dit('« Fermer » ne mène pas à l\'hiver')); if (!/1538/.test(await texte('.lititre'))) dit('l\'hiver ne dit pas l\'année'); await page.screenshot({ path: `shots/chronique-village-${width}.png` });
  // relire depuis le village : dans le carnet, La chronique du clan, Les batailles
  const relire = async () => { await click('.tcarnet'); await click('[data-act=onglet][data-o=chronique]'); await click('[data-act=sous][data-s=batailles]'); await page.waitForSelector('.livre .chc'); };
  await relire(); if (await page.$$eval('.livre .chc', l => l.length) !== 8 || !/† Goro/.test(await texte('.livre'))) dit('la chronique relue dans le carnet n\'est pas entière'); await page.screenshot({ path: `shots/chronique-carnet-${width}.png` });
  await click('[data-act=carnetFermer]'); await page.waitForSelector('.lititre').catch(() => dit('relire ne ramène pas au village'));
  // l'année suivante : une autre feuille, et les flèches de l'une à l'autre
  await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; if (c.hiver.adieu) c.hiver.adieu.reponse = 'non'; }); await click('.tcarnet'); await click('[data-act=onglet][data-o=hommes]'); await click('[data-act=carnetFermer]'); await click('[data-act=printemps]'); await page.waitForSelector('.cmapcv'); if (!/^1539/.test(await texte('.t2'))) dit('la carte ne dit pas 1539');
  await an(false); await click('[data-act=accept]'); await page.waitForSelector('.chro'); await page.evaluate(() => { document.querySelector('.chfeuille').click(); }); if (!/1539/.test(await texte('.chro h1'))) dit('deuxième chronique ' + await texte('.chro h1')); await verifie('1539');
  await page.keyboard.press('ArrowLeft'); if (!/1538/.test(await texte('.chro h1')) || await page.$('.ouvre')) dit('la flèche gauche ne montre pas 1538'); await verifie('relue');
  await ctx.close(); console.log(width, 'fini');
}
await Promise.all([tour(1920, 1080, true), tour(1366, 768, false), tour(1100, 600, false)]);
await nav.close(); stop();
if (erreurs.length) { console.log(erreurs.length + ' problème(s)'); process.exit(1); }
console.log('La chronique du clan : tout est bon.');
