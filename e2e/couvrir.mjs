/* Couvrir la retraite et la lame perdue (Hervé, 27/12/2026) : après une défaite, la page « Qui couvre la retraite ? » passe avant le bilan ; l'homme désigné reste, les autres rentrent.
   Une arme restée à l'ennemi est annoncée à l'arrivée, puis revient au clan si son porteur tombe. Rien de coupé, sous 15 px ni à faire défiler, un seul sceau, à trois tailles d'écran.
   Photos : shots/couvrir-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
async function tour(width, height) {
  const ctx = await nav.newContext({ viewport: { width, height } }), page = await ctx.newPage(), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 90000 : 20000);
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); if (!localStorage.getItem('kenbu.settings.v1')) localStorage.setItem('kenbu.settings.v1', JSON.stringify({ viewMode: '2d' })); });
  const texte = s => page.textContent(s).catch(() => ''), clic = s => page.click(s);
  // sous 700 px de haut, l'arrivée et le bilan se font défiler depuis toujours : seule la nouvelle page doit y tenir
  const verifie = async nom => { const tient = height > 700 || /personne|choisi|sept/.test(nom);
    await page.mouse.move(5, 5); await page.waitForFunction(() => [...document.querySelectorAll('.campagne .sheet img')].every(i => i.complete)); await page.waitForTimeout(400); await page.screenshot({ path: `shots/couvrir-${nom}-${width}.png` });
    const r = await page.evaluate(() => {
      const f = document.querySelector('.campagne .sheet'), b = f.getBoundingClientRect(), q = e => e.getBoundingClientRect(), vu = e => q(e).width > 0 && q(e).height > 0 && getComputedStyle(e).visibility !== 'hidden', mot = e => `${e.className?.baseVal ?? e.className} « ${e.textContent.trim().slice(0, 40)} »`;
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), croise = (x, y) => x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2, blocs = [...f.querySelectorAll('.couvrir .res,.couvrir h2,.couvrir .hparmi :is(b,.hrang>*,.hplaie,small),.csort p,.foot button')];
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9 && !/[\u3000-\u9fff]/.test(e.textContent)).map(mot), coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot), dehors: txt.filter(e => q(e).left < b.left || q(e).right > b.right + 1 || q(e).bottom > b.bottom + 1).map(mot),
        croises: blocs.flatMap((x, i) => blocs.slice(i + 1).filter(y => croise(q(x), q(y))).map(y => mot(x) + ' / ' + mot(y))), defile: [f, ...f.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map(mot),
        hors: b.top < -1 || b.bottom > innerHeight + 1 ? ['la fenêtre'] : [], sceaux: [...f.querySelectorAll('button')].filter(e => vu(e) && /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length };
    });
    for (const k of ['petits', 'coupes', 'dehors', 'croises', 'defile', 'hors']) if (r[k].length && (tient || !/dehors|defile/.test(k))) dit(`${nom} : ${k} ${r[k].slice(0, 5).join(' | ')}`); if (r.sceaux !== 1) dit(`${nom} : ${r.sceaux} sceau(x)`);
  };
  const camp = f => page.evaluate(f), finir = (...a) => page.evaluate(a => window.kenbuDebug.campFinish(...a), a);
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await clic('#aCamp'); for (const t of ['roi', 'cavalier', 'soldat']) await clic(`[data-add=${t}]`); await clic('#toCamp');
  const bataille = async () => { await page.waitForSelector('[data-act=arrive]'); await clic('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); };
  await page.waitForSelector('.campagne .go'); await clic('.campagne .go'); await bataille();

  // personne n'a d'étoile : le bilan vient tout de suite, comme avant
  await finir(false); await page.waitForSelector('.bil'); if (await page.$('.couvrir')) dit('la question est posée sans homme étoilé'); await clic('[data-act=retry]'); await page.waitForFunction(() => window.kenbuDebug.campBattle);
  // un vétéran et un taishō étoilé : la question vient avant le bilan, sans dire qui est mort
  await camp(() => { const c = window.kenbuDebug.campDebug.c; c.clan[0].xp = 5; c.clan[1].xp = 12; c.clan[1].wounds = ['bras', 'cotes']; }); await finir(false); await page.waitForSelector('.couvrir'); if (await page.$('.bil')) dit('le bilan se montre avant le choix');
  const noms = await camp(() => window.kenbuDebug.campDebug.c.clan.map(m => m.name)); await verifie('personne'); if (!/Personne ne reste/.test(await texte('.csort'))) dit('un homme est désigné d\'office');
  if (await page.$$eval('.couvrir .hparmi button:disabled', l => l.length) !== 1) dit('l\'homme sans étoile peut rester');
  const homme = n => `.couvrir .hparmi button:has-text("${n}")`;
  await clic(homme(noms[1])); await verifie('choisi'); if (!(await texte('.csort')).includes(noms[1] + ' reste.')) dit('le choix ne se lit pas : ' + await texte('.csort'));
  await clic(homme(noms[0])); if (!/taishō/.test(await texte('.csort'))) dit('rien ne dit que c\'est le taishō'); await clic(homme(noms[0])); if (!/Personne ne reste/.test(await texte('.csort'))) dit('un second clic ne renonce pas'); await clic(homme(noms[1]));
  // la graine où il ne revient pas : les autres rentrent tous
  await camp(() => { const c = window.kenbuDebug.campDebug.c; c.retried = true; c.clan[1].arme.surnom = 'Longue nuit'; }); await clic('[data-act=rentrer]'); await page.waitForSelector('.bil'); await verifie('bilan');
  const b = await texte('.bil'); if (!/A couvert la retraite/.test(b) || !/Laissée à l'ennemi/.test(b)) dit('le bilan ne dit pas qui a couvert'); const morts = await page.$$eval('.bil .tag.dead', l => l.length); if (morts > 1) dit(morts + ' morts malgré celui qui couvrait'); console.log(width, 'morts au bilan :', morts);

  // plus tard, l'arme perdue est aux mains d'un ennemi
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c, m = c.clan[0], a = JSON.parse(JSON.stringify(m.arme)); a.id = 900; a.surnom = 'Longue nuit'; a.type = 'katana'; a.porteurs = [{ name: 'Genzō', type: 'cavalier', portrait: 2, annee: 1, batailles: 4, fin: { quoi: 'mort', lieu: 'Mikawa', annee: 1 } }]; c.current.lame = { arme: a, nom: 'Genzō', province: 'Mikawa', depuis: 100 }; d.goto('arrivee'); });
  await verifie('arrivee'); const l = await texte('.arr'); if (!/À reprendre/.test(l) || !/Longue nuit/.test(l)) dit('l\'arme à reprendre n\'est pas annoncée'); await clic('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle).catch(() => {});
  await finir(true, 0, 1, false, true); await page.waitForSelector('.bil'); await verifie('reprise'); if (!/reprise à l'ennemi/i.test(await texte('.campagne .sheet'))) dit('le bilan ne dit pas que l\'arme revient'); await clic('[data-act=accept]');
  if (!await page.waitForFunction(() => (window.kenbuDebug.campDebug.c.ratelier || []).some(a => a.surnom === 'Longue nuit')).catch(() => null)) dit('l\'arme n\'est pas revenue au clan');

  // sept hommes décorés et blessés, la levée la plus haute : la page tient toujours
  await clic('[data-act=map]'); await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c, m = c.clan.at(-1); while (c.clan.length < 7) c.clan.push({ ...JSON.parse(JSON.stringify(m)), cid: 50 + c.clan.length, name: 'Kansuke' + c.clan.length }); c.clan.forEach(x => { x.xp = 40; x.wounds = ['bras', 'jambe']; }); c.nodes.filter(n => n.step === 1).forEach(n => { n.kind = 'bataille'; n.clan ||= 'Hayate'; }); });
  await clic('.campagne .go'); await page.waitForFunction(() => window.kenbuDebug.campDebug.screen === 'arrivee', null, { timeout: 30000 }); await bataille(); await finir(false); await page.waitForSelector('.couvrir'); await clic(homme('Kansuke5')); await verifie('sept');
  await ctx.close();
}
for (const [w, h] of process.env.TAILLES ? process.env.TAILLES.split(',').map(t => t.split('x').map(Number)) : [[1920, 1080], [1366, 768], [1100, 620]]) await tour(w, h);
await nav.close(); await stop?.(); if (erreurs.length) { console.log(erreurs.length + ' erreur(s)'); process.exit(1); } console.log('couvrir la retraite : tout va bien'); process.exit(0);
