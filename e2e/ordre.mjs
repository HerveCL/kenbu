/* L'année 2, « L'ordre » (Hervé, 29/12/2026) : elle commence par le vrai bouton de l'hiver ; chaque page de Kamon vient à son étape, une seule fois ; les trois choix coûtent ce
   qu'ils annoncent ; Doan tient la barrière ; ses deux dernières pages passent avant la chronique. Rien de coupé, rien sous 15 px, à trois tailles d'écran. Photos : shots/ordre-*.png */
import { serveur, lancerChrome } from './serveur.mjs';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium, { recit: true }), erreurs = [];
async function tour(width, height) {
  const page = await nav.newPage({ viewport: { width, height } }), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); };
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  const click = async s => { await page.waitForSelector(s, { state: 'attached', timeout: 60000 }); await page.evaluate(s => document.querySelector(s).click(), s); };
  const camp = (f, x) => page.evaluate(f, x), texte = s => page.textContent(s, { timeout: 2000 }).catch(() => '');
  const verifie = async nom => {
    await page.waitForFunction(() => [...document.querySelectorAll('.recit img')].every(i => i.complete)); await page.mouse.move(3, height / 3); await page.waitForTimeout(80); await page.screenshot({ path: `shots/ordre-${nom}-${width}.png` });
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
    if (await page.evaluate(() => getComputedStyle(document.querySelector('.carnet.recit')).opacity) !== '1') dit(`${nom} : la page est pâle`); // 29/12/2026 : « sel » prenait le style de la route choisie sur la carte (.r-sel)
    if (/undefined|\[object|NaN/.test(await texte('.carnet.recit'))) dit(`${nom} : un mot manque sur la page (« undefined »)`); // 29/12/2026 : titres lus avant d'exister
    for (const k of ['petits', 'dehors', 'coupes', 'croises', 'defile', 'portraits', 'images']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 5).join(' | ')}`); if (r.sceaux > 1) dit(`${nom} : ${r.sceaux} sceaux`);
  };
  /** La page attendue est là : on la photographie, puis on la tourne. */
  const lire = async (s, touche) => { await page.waitForSelector('.r-' + s, { timeout: 60000 }).catch(() => dit('page absente : ' + s)); await verifie(s); if (touche) await page.keyboard.press(touche); else await click('[data-act=recitSuite]'); await page.waitForSelector('.r-' + s, { state: 'detached', timeout: 10000 }).catch(() => dit('la page ne se tourne pas : ' + s)); };
  /** Un seul clic répond et tourne la page (Hervé, 28/12/2026) ; ce qu'a donné la réponse se lit sur l'écran suivant. */
  const repond = async (sel, s, mot) => { await click(sel); await page.waitForSelector('.r-' + s, { state: 'detached', timeout: 10000 }).catch(() => dit('il faut plus d\'un clic pour répondre : ' + s)); if (!mot.test(await texte('.cmot'))) dit(`${s} : la suite de la réponse ne se lit pas`); await page.waitForTimeout(300); await page.screenshot({ path: `shots/ordre-mot-${s}-${width}.png` }); };
  /** L'acte se relit dans le carnet : La chronique du clan, L'enjeu. */
  const lireActe = async () => { await click('.tcarnet'); await click('[data-act=onglet][data-o=chronique]'); await click('[data-act=sous][data-s=enjeu]'); await click('[data-act=acte]'); await page.waitForSelector('.lvacte'); };
  const livrer = async (morts = 0) => { await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await camp(m => window.kenbuDebug.campFinish(true, m, 0), morts); await click('[data-act=accept]'); };
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  await page.goto(base + '?leger&seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`); await click('#toCamp'); await lire('ordre'); await page.waitForSelector('.cmapcv'); // la page qui dit pourquoi vient avant la carte (Hervé, 30/12/2026)
  // la première année est gagnée : l'hiver, puis la deuxième année par le vrai bouton
  const auSite = () => camp(() => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.kind === 'chateau'); if (c.recit) c.recit = undefined; c.step = n.step; c.path = [c.nodes.find(x => x.next.includes(n.id)).id]; c.rest = undefined; c.koku = 30; d.goto('carte'); });
  await auSite(); await click('.campagne .go'); await livrer(); const lame = async () => { await click('.r-lame .hrep[data-r=oui]'); await page.waitForSelector('.r-lame', { state: 'detached' }); }; await lame(); const fermer = async () => { await page.waitForSelector('.chro'); await camp(() => { document.querySelector('.chfeuille').click(); document.querySelector('.ouvre')?.classList.remove('ouvre'); }); await click('.chfermer'); };
  await fermer(); await click('.tcarnet'); await page.waitForSelector('.p-depart'); await page.keyboard.press('Escape'); await click('.cband [data-act=printemps]'); await lire('mandat', 'Enter'); await page.waitForSelector('.cmapcv');
  const j = () => camp(() => { const c = window.kenbuDebug.campDebug.c; return { an: c.annee, koku: c.koku, o: c.ordre, step: c.step, ecran: window.kenbuDebug.campDebug.screen, prov: c.nodes.filter(n => n.step === 0 || n.step === 7).map(n => n.province).join() }; });
  { const x = await j(); if (x.an !== 2 || !x.o || x.prov !== 'Tōtōmi,Suruga') dit('deuxième année mal commencée ' + JSON.stringify(x)); } await page.screenshot({ path: `shots/ordre-carte1-${width}.png` });
  await click('.campagne .go'); await page.waitForSelector('[data-act=arrive]'); if (!/Gyobu/.test(await texte('.sheet'))) dit('Gyobu ne mène pas la première bataille'); await page.screenshot({ path: `shots/ordre-arrivee1-${width}.png` });
  await livrer(); await lire('treve');
  // chaque page suivante, à son étape ; les trois choix répondent d'un seul clic
  const etape = (k, koku = 20) => camp(([k, koku]) => { const d = window.kenbuDebug.campDebug, c = d.c; c.demandes = { vues: ['pont', 'recolte'] }; c.affaires = { vues: ['refugies'] }; c.path = [c.nodes[0].id]; for (let s = 1; s < k; s++) c.path.push(c.nodes.find(n => n.step === s && c.nodes.find(x => x.id === c.path[c.path.length - 1]).next.includes(n.id)).id); c.step = k; c.koku = koku; c.rest = undefined; d.goto('recit'); }, [k, koku]);
  await etape(2); await lire('lettre'); await etape(3, 5); await page.waitForSelector('.r-vivres'); if (!await page.$('.hrep[data-r=oui]:disabled') || !/Il te manque 3 koku/.test(await texte('.hreps'))) dit('riz trop cher sans sa raison'); if (await page.$('[data-act=recitSuite]')) dit('on tourne la page sans avoir répondu'); await verifie('vivres-cher');
  await etape(3); await verifie('vivres'); await repond('.hrep[data-r=non]', 'vivres', /réduit les rations/); if (!(await j()).o.rations) dit('rations sans effet'); await camp(() => window.kenbuDebug.campDebug.goto('carnet')); if (!/ration/i.test(await texte('.sheet'))) dit('les rations ne se lisent pas au camp');
  await etape(4); await lire('offre', 'ArrowRight'); await etape(5); await page.waitForSelector('.r-moisson'); await verifie('moisson'); await repond('.hrep[data-r=non]', 'moisson', /fermé leurs portes/);
  await etape(6); await lire('exigence'); await etape(7); await page.waitForSelector('.r-sel'); await verifie('sel'); await repond('.hrep[data-r=oui]', 'sel', /sentier était bien là/); { const x = await j(); if (x.koku !== 8 || x.o.sel !== 'oui') dit('le sentier n\'est pas payé 12 koku'); }
  await camp(() => window.kenbuDebug.campDebug.goto('carnet')); if (!/fermé leurs portes/.test(await texte('.sheet'))) dit('les villages fermés ne se lisent pas au camp'); await page.screenshot({ path: `shots/ordre-camp-ferme-${width}.png` });
  await click('[data-act=onglet][data-o=chronique]'); await click('[data-act=sous][data-s=enjeu]'); if (!/marchand de sel/i.test(await texte('.lvcorps'))) dit('l\'année manque dans « L\'enjeu »'); await page.screenshot({ path: `shots/ordre-enjeu-${width}.png` }); await page.keyboard.press('Escape');
  // la barrière : Doan, son arrivée, puis les deux dernières pages, avant la chronique
  await camp(() => window.kenbuDebug.campDebug.goto('carte')); await page.waitForSelector('.cmapcv'); await page.screenshot({ path: `shots/ordre-carte8-${width}.png` }); await click('.campagne .go'); await page.waitForSelector('[data-act=arrive]');
  { const t = await texte('.sheet'); if (!/Doan/.test(t) || !/barrière de Kiyomi/i.test(t) || /château/i.test(t)) dit('arrivée à la barrière : ' + t.slice(0, 160)); } await page.screenshot({ path: `shots/ordre-arrivee8-${width}.png` });
  await livrer(); await lame(); await lire('doan'); await lire('impot'); await page.waitForSelector('.chro'); await camp(() => { document.querySelector('.chfeuille').click(); document.querySelector('.ouvre')?.classList.remove('ouvre'); }); await page.screenshot({ path: `shots/ordre-chronique-${width}.png` });
  if (/château|fort d.Ōmi/i.test(await texte('.chro'))) dit('la chronique parle encore du fort d\'Ōmi');
  await page.close();
}
await Promise.all([[1920, 1080], [1366, 768], [1100, 600]].map(([w, h]) => tour(w, h).catch(e => { erreurs.push(e.message); console.log('✗', w, e.message.slice(0, 400)); })));
await nav.close(); stop();
console.log(erreurs.length ? `✗ ${erreurs.length} problème(s)` : '✓ année 2 : pages, choix, barrière et chronique'); process.exit(erreurs.length ? 1 : 0);
