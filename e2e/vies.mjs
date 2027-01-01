/* La vie des hommes du clan se lit depuis tous les écrans qui les montrent (demande d'Hervé, 30/12/2026) : la souris s'arrête sur un portrait, un petit papier la raconte ;
   le même partout, entier à l'écran, une seule bulle d'aide à la fois, et il ne gêne ni les clics ni les choix. Photos : shots/vies-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome, armee } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
async function tour(width, height) {
  const ctx = await nav.newContext({ viewport: { width, height }, deviceScaleFactor: +(process.env.DPR || 1) }), page = await ctx.newPage(), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 90000 : 20000);
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', 'plan'); });
  const clic = s => page.click(s), camp = (f, x) => page.evaluate(f, x), ouvert = () => page.locator('#viepapier').isVisible();
  const papier = () => page.waitForSelector('#viepapier:not([hidden])', { timeout: 4000 }).then(() => true, () => false);
  /** Le premier et le dernier homme de `sel` racontent leur vie ; `aide` : ce que le papier doit dire de plus. */
  const lit = async (nom, sel, aide) => {
    await page.waitForSelector(sel); const l = page.locator(sel), n = await l.count(), vus = new Set();
    for (const i of n > 1 ? [0, n - 1] : [0]) {
      await page.mouse.move(2, 2); await page.waitForTimeout(60); await l.nth(i).scrollIntoViewIfNeeded(); const q = await l.nth(i).boundingBox(); await page.mouse.move(q.x + q.width / 2, q.y + q.height * .4);
      if (!await papier()) { dit(`${nom} : pas de vie pour l'homme ${i + 1} sur ${n}`); continue; }
      const r = await page.evaluate(() => { const p = document.querySelector('#viepapier'), b = p.getBoundingClientRect(); return { nom: p.querySelector('b').textContent, vie: p.querySelector('p').textContent, aide: [...p.querySelectorAll('em')].map(e => e.textContent).join(' / '), entier: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && p.scrollHeight <= p.clientHeight + 1, bulle: [...document.querySelectorAll(':hover')].filter(e => e.title).map(e => e.title), petit: [...p.children].some(e => parseFloat(getComputedStyle(e).fontSize) < 15) }; });
      const attendu = await l.nth(i).evaluate(e => (e.matches('[data-nom]') ? e : e.querySelector('[data-nom]'))?.dataset.nom);
      if (r.nom !== attendu) dit(`${nom} : la vie de ${r.nom} pour ${attendu}`); if (r.vie.length < 80) dit(`${nom} : vie trop courte`); if (!r.entier) dit(`${nom} : papier hors de l'écran ou coupé`); if (r.petit) dit(`${nom} : texte sous 15 px`);
      if (r.bulle.length) dit(`${nom} : deux bulles l'une sur l'autre, « ${r.bulle} »`); if (aide && !aide.test(r.aide)) dit(`${nom} : l'aide de l'endroit est perdue (${r.aide})`); vus.add(r.vie);
      if (!i) { await page.waitForTimeout(200); await page.screenshot({ path: `shots/vies-${nom}-${width}.png` }); }
    }
    await page.mouse.move(2, 2); await page.waitForTimeout(80); if (await ouvert()) dit(`${nom} : le papier reste quand la souris s'en va`);
  };
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await clic('#aCamp'); await clic('#composer'); await armee(page);
  // page standard des hommes (31/12/2026) : la souris arrêtée sur un homme montre sa fiche, avec sa vie, à la place du petit papier
  const fiches = async (nom, sel = '.cgauche .ho[data-vu]') => { const l = page.locator(sel), n = await l.count(); for (const i of n > 1 ? [n - 1, 0] : [0]) { await page.mouse.move(2, 2); await l.nth(i).scrollIntoViewIfNeeded(); const q = await l.nth(i).boundingBox(); await page.mouse.move(q.x + q.width / 2, q.y + q.height * .4); await page.waitForTimeout(700);
      const r = await l.nth(i).evaluate(e => { const f = document.querySelector('.cdeux > .ct'); return { lui: e.querySelector('.hn').textContent, nom: (f.querySelector('.cn')?.textContent ?? f.querySelector('.nmin')?.value), vie: f.querySelector('.cvie').textContent.length }; }); if (r.nom !== r.lui || r.vie < 80) dit(`${nom} : la fiche ne raconte pas ${r.lui} ${JSON.stringify(r)}`); if (await ouvert()) dit(`${nom} : le petit papier double la fiche`); } await page.mouse.move(2, 2); };
  await fiches('composition'); await clic('#toCamp'); await page.waitForSelector('.campagne .go'); await lit('carte', '.cbhommes .portrait', /de près/);
  // placement, plateau : les mêmes hommes dans le bandeau
  await clic('.campagne .go'); await clic('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await lit('placement', '.pqueue .portrait');
  await clic('#autoPlace'); await clic('#start').catch(() => {}); await page.waitForFunction(() => window.kenbuDebug.game?.turn === 0);
  const u = await page.evaluate(() => { const u = window.kenbuDebug.game.units.find(u => u.owner === 0); return { q: u.q, r: u.r }; }); await page.locator(`polygon.hex[data-q="${u.q}"][data-r="${u.r}"]`).first().click({ force: true }); await page.waitForSelector('.selchip.p0 .portrait'); await lit('plateau', '.selchip.p0 .portrait');
  // défaite : qui couvre la retraite, puis le bilan (sort fixé : un mort, deux blessés ; au hasard, tous mouraient une fois sur dix et l'année finissait là)
  await camp(() => { const c = window.kenbuDebug.campDebug.c; window.modele = JSON.parse(JSON.stringify(c.clan.at(-1))); c.retried = true; c.seed = 19; c.clan[0].xp = 5; c.clan[1].xp = 12; window.kenbuDebug.campFinish(false); }); await page.waitForSelector('.couvrir'); await fiches('retraite', '.couvrir .ho'); if (!/étoile/i.test(await page.textContent('.couvrir .ho.non'))) dit('retraite : la raison des hommes sans étoile manque');
  // un clic choisit toujours ; le papier s'efface et ne revient pas tant que la souris ne repart pas
  const b = page.locator('.couvrir .ho:not(.non)').first(); await b.hover(); await b.click(); if (await page.locator('.couvrir .ho.on').count() !== 1) dit('retraite : le papier gêne le clic'); await page.waitForTimeout(700); if (await ouvert()) dit('retraite : le papier cache le choix qu\'on vient de faire'); await clic('.couvrir .ho.on');
  await clic('[data-act=rentrer]'); await page.waitForSelector('.bil'); await lit('bilan', '.bil .portrait'); await clic('[data-act=accept]');
  // le carnet : les hommes, ceux qui sont loin, les batailles ; la fiche dit la vie de chacun
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c, m = window.modele, h = (cid, name, type, portrait, x) => ({ ...JSON.parse(JSON.stringify(m)), cid, name, type, portrait, wounds: [], ...x }); c.koku = 40;
    if (!c.clan.some(x => x.type === 'roi')) c.clan.unshift(h(c.lord, 'Danjo', 'roi', 1)); c.clan.push(h(90, 'Rokuro', 'soldat', 4), h(91, 'Kisuke', 'soldat', 6)); c.village = [h(92, 'Heita', 'soldat', 8, { otage: true, chez: 'Homura' })]; c.memorial.push({ name: 'Goro', type: 'soldat', portrait: 11, province: 'Kai', batailles: 3 }); d.goto('carnet'); });
  await fiches('hommes');
  await page.locator('.ct .portrait').hover(); await page.waitForTimeout(800); if (await ouvert()) dit('fiche : la vie est écrite deux fois');
  await clic('[data-act=onglet][data-o=chronique]'); await clic('[data-act=sous][data-s=batailles]').catch(() => {}); await lit('batailles', '.chh .portrait');
  // l'hiver : adieux, départ, armes
  await camp(() => { const d = window.kenbuDebug.campDebug, c = d.c, n = c.nodes.find(n => n.kind === 'chateau'); c.step = n.step; c.path = [c.nodes.find(x => x.next.includes(n.id)).id]; c.rest = undefined; c.recit = undefined; c.clan.find(m => m.cid !== c.lord).xp = 12; d.goto('carte'); });
  await clic('.campagne .go'); await clic('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await camp(() => window.kenbuDebug.campFinish(true, 0, 0)); await clic('[data-act=accept]');
  await page.waitForSelector('.chro'); await page.evaluate(() => { document.querySelector('.chfeuille').click(); document.querySelector('.ouvre')?.classList.remove('ouvre'); }); await lit('chronique', '.chh .portrait'); await clic('.chfermer');
  await page.waitForSelector('.p-adieux'); await lit('adieux', '.hparmi .portrait'); await clic('[data-act=adieu][data-r=non]'); await clic('.tcarnet'); await page.waitForSelector('.p-depart'); await fiches('depart', '.gh:not(.neufs) .ho[data-vu]');
  // quatre hommes partent : tous sur la feuille claire
  for (let i = 0; i < 9 && await page.$('.clair button.ho'); i++) await clic('.clair button.ho'); for (const t of ['roi', 'soldat', 'soldat', 'soldat']) await camp(t => { const c = window.kenbuDebug.campDebug.c, m = [...c.clan, ...c.village].find(m => m.type === t && !c.hiver.partent.includes(m.cid)); document.querySelector(`[data-act=choisir][data-cid="${m.cid}"]`).click(); }, t);
  if (await page.evaluate(() => { const b = document.querySelector('.gh.clair').getBoundingClientRect().bottom, l = [...document.querySelectorAll('.clair button.ho')]; return l.length !== 4 || l.some(e => e.getBoundingClientRect().bottom > b); })) dit('quatre hommes : un homme dépasse de la feuille');
  await clic('[data-act=onglet][data-o=armes]'); if (await page.$('.arqui .portrait')) await lit('armes', '.arqui .portrait');
  await ctx.close();
}
/** L'arène : la fiche raconte ; la file garde son rôle, montrer où l'homme peut aller. */
async function arene() {
  const page = await (await nav.newContext({ viewport: { width: 1600, height: 900 } })).newPage(), dit = m => { erreurs.push(m); console.log('✗ arène :', m); }; page.setDefaultTimeout(process.env.CI ? 120000 : 40000); page.on('pageerror', e => dit('erreur JS ' + e.message));
  await page.goto(base + '?leger&notuto&seed=5&heure=jour'); await page.evaluate(() => { window.kenbuFast = true; }); for (const s of ['#composer', '#randClan', '#toPlace', '#autoPlace', '#start']) await page.click(s); await page.waitForFunction(() => window.kenbuArena3d);
  await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => { const d = window.kenbuDebug, A = d.arena.A; return !A.winner && d.Arena.fighter(A, A.active).owner === 0; });
  const ouvert = async sel => { await page.mouse.move(800, 300); await page.hover(sel); return page.waitForSelector('#viepapier:not([hidden])', { timeout: 2500 }).then(() => true, () => false); };
  if (!await ouvert('#asheet.p0 .portrait')) dit('la fiche ne raconte pas la vie du guerrier qui joue'); await page.screenshot({ path: 'shots/vies-arene.png' });
  if (await page.$('.ftile.p0')) { if (await ouvert('.ftile.p0')) dit('le papier couvre la zone montrée depuis la file'); await page.click('.ftile.p0'); if (!await ouvert('#asheet.p0 .portrait')) dit('un clic dans la file ne donne pas accès à la vie'); } else dit('aucun allié dans la file');
  if (await page.$('.ftile.p1')) { await page.click('.ftile.p1'); if (await ouvert('#asheet.p1 .portrait')) dit('la vie d\'un ennemi se lit'); }
}
if (process.env.TAILLES !== 'arene') for (const [w, h] of (process.env.TAILLES || '1920x1080,1100x620').split(',').map(t => t.split('x').map(Number))) await tour(w, h);
if (!process.env.TAILLES || process.env.TAILLES === 'arene') await arene();
await nav.close(); await stop?.(); if (erreurs.length) { console.log(erreurs.length + ' erreur(s)'); process.exit(1); } console.log('les vies : tout va bien'); process.exit(0);
