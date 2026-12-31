/* Le clan de dix-huit hommes (version 0.5, Hervé, 31/12/2026), joué dans le navigateur : premier départ, vue d'ensemble dans le carnet, faire venir et renvoyer un homme,
   Mikawa dans le bandeau de la carte, attaque du village (choix des défenseurs, combat, bilan, partie fermée entre-temps), hiver sans recrue, jeune qui se présente.
   Chaque page tient dans l'écran, rien de coupé ni sous 15 px, un seul sceau. TAILLES=1366x768 pour une seule taille ; SANS=combat pour ne pas livrer le combat. Photos : shots/dh-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const { base, stop } = await serveur(), nav = await lancerChrome(chromium), erreurs = [];
const TAILLES = (process.env.TAILLES || '1920x1080,1366x768,1100x620').split(',').map(t => t.split('x').map(Number));
async function tour([width, height], combat) {
  const page = await nav.newPage({ viewport: { width, height } }), dit = m => { erreurs.push(m); console.log('✗', width, ':', m); }; page.setDefaultTimeout(process.env.CI ? 90000 : 30000);
  page.on('pageerror', e => dit('erreur JS ' + e.stack.slice(0, 500)));
  const click = async s => { await page.waitForSelector(s, { state: 'attached' }); await page.evaluate(s => document.querySelector(s).click(), s); };
  const verifie = async (nom, boite, blocs) => {
    await page.waitForFunction(b => [...document.querySelectorAll(b + ' img')].every(i => i.complete), boite); await page.mouse.move(3, height / 3); await page.waitForTimeout(150); await page.screenshot({ path: `shots/dh-${nom}-${width}.png` });
    const r = await page.evaluate(([boite, blocs]) => {
      const f = document.querySelector(boite), b = f.getBoundingClientRect(), vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }, mot = e => `« ${e.textContent.trim().slice(0, 34)} »${e.className?.baseVal ?? e.className}`;
      const defile = e => { for (let p = e.parentElement; p && p !== f.parentElement; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return true; return false; };
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), bl = blocs ? [...f.querySelectorAll(blocs)].filter(vu) : [];
      /* ce que la colonne qui défile cache n'est pas à l'écran */ const vuDe = e => { const q = e.getBoundingClientRect(), r = { left: q.left, right: q.right, top: q.top, bottom: q.bottom }; for (let p = e.parentElement; p && p !== f; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) { const z = p.getBoundingClientRect(); r.top = Math.max(r.top, z.top); r.bottom = Math.min(r.bottom, z.bottom); } return r; };
      const croise = (x, y) => x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2;
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14.9 || !/^"?(Faustina|Shippori)/.test(getComputedStyle(e).fontFamily)).map(mot),
        dehors: [...txt, ...f.querySelectorAll('button')].filter(e => { const q = e.getBoundingClientRect(); return vu(e) && !defile(e) && (q.left < b.left - 1 || q.right > b.right + 1 || q.top < b.top - 1 || q.bottom > b.bottom + 1 || q.bottom > innerHeight || q.right > innerWidth); }).map(mot),
        coupes: txt.filter(e => getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2).map(mot),
        croises: bl.flatMap((x, i) => bl.slice(i + 1).filter(y => !x.contains(y) && !y.contains(x) && croise(vuDe(x), vuDe(y))).map(y => mot(x) + ' / ' + mot(y))),
        sceaux: [...f.querySelectorAll('button:not(:disabled)')].filter(e => vu(e) && /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length };
    }, [boite, blocs]);
    for (const k of ['petits', 'dehors', 'coupes', 'croises']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 5).join(' | ')}`); if (r.sceaux > 1) dit(`${nom} : ${r.sceaux} sceaux`);
  };
  const etat = () => page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; return { ecran: d.screen, koku: c.koku, marche: c.clan.map(m => m.cid), village: (c.village || []).map(m => m.cid), morts: c.memorial.length, attaque: c.maison.attaque ? { choisis: c.maison.attaque.nous.length, bilan: !!c.maison.attaque.bilan } : null, faites: c.maison.attaques?.length || 0 }; });
  const blocs = '.hhaut h1,.hhaut p,.lvtete>*,.gh>h2,.ho,.fvisage,.fnom,.csort,.fb button,.cbas';
  await page.addInitScript(() => { localStorage.setItem('kenbu.tuto.v1', '1'); localStorage.setItem('kenbu.essai', ''); });
  await page.goto(base + '?leger&seed=4'); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCamp'); await click('#composer');
  // ---------- le premier départ : dix-huit hommes, la levée dit combien partent
  await page.waitForSelector('.mdepart'); const compte = () => page.evaluate(() => [...document.querySelectorAll('.mdepart .gh')].map(g => g.querySelectorAll('[data-part],.ho').length ? g.querySelectorAll('.ho:not(.libre)').length : 0));
  let n = await compte(); if (n[0] + n[1] !== 18) dit('premier départ : ' + n); await verifie('depart0', '.depart .sheet, .depart', blocs);
  for (let i = 0; i < 12; i++) { const s = '.mdepart .gh:nth-of-type(1) [data-part]'; if (!await page.$(s)) break; await click(s); } n = await compte(); if (n[0] !== 0) dit('on ne peut pas rendre tout le monde : ' + n);
  if (await page.isEnabled('#toCamp')) dit('on peut partir sans taishō');
  for (const t of ['Taishō', 'Kiba', 'Ashigaru']) await page.evaluate(t => [...document.querySelectorAll('.mdepart .gh')][1].querySelectorAll('[data-part]').forEach((b, i, l) => { if (!l.fait && b.textContent.includes(t)) { l.fait = true; b.click(); } }), t);
  n = await compte(); await verifie('depart', '.depart .sheet, .depart', blocs); if (n[0] !== 3 || !await page.isEnabled('#toCamp')) dit('trois hommes devaient partir : ' + n);
  await click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]'); await verifie('carte', '.campagne .cband', '.cband>*,.cbmik,.tcarnet');
  // ---------- le camp : un homme mort, un autre vient de Mikawa, un troisième y rentre
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; const m = c.clan.find(x => x.type === 'soldat'); c.clan = c.clan.filter(x => x !== m); c.memorial.push({ name: m.name, type: m.type, portrait: m.portrait, province: 'Kai', batailles: 1 }); c.step = 2; c.path = [c.nodes.find(x => x.step === 0).id]; c.path.push(c.nodes.find(x => x.id === c.path[0]).next[0]); c.rest = 'camp'; c.koku = 20; c.village[3].wounds = ['bras']; c.clan[1].wounds = ['jambe']; d.goto('carnet'); });
  await page.waitForSelector('.campement'); await verifie('hommes', '.campagne .sheet', blocs); const a = await etat();
  const venir = await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; const m = c.village.find(x => x.type === 'soldat' && !x.wounds.length); return m.cid; });
  await page.evaluate(cid => document.querySelector(`.campement .ho[data-cid="${cid}"], .campement .ho [data-cid="${cid}"]`).click(), venir); await page.waitForSelector('[data-act=venir]'); await verifie('mikawa', '.campagne .sheet', blocs); await click('[data-act=venir]');
  const b = await etat(); if (!b.marche.includes(venir) || b.koku !== a.koku) dit('faire venir : ' + JSON.stringify([a, b]));
  await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c, m = c.clan[1]; document.querySelector(`.campement .ho[data-cid="${m.cid}"], .campement .ho [data-cid="${m.cid}"]`).click(); }); await verifie('marche', '.campagne .sheet', blocs); await click('[data-act=rentrerMikawa]'); const e = await etat(); if (e.marche.length !== b.marche.length - 1 || e.village.length !== b.village.length + 1) dit('renvoyer à Mikawa : ' + JSON.stringify([b, e]));
  // ---------- l'automne : des pillards marchent sur Mikawa
  await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; while (c.path.length < 5) c.path.push(c.nodes.find(x => x.id === c.path.at(-1)).next[0]); c.step = 5; c.rest = undefined; c.current = undefined; d.goto('attaque'); });
  await page.waitForSelector('.mattaque'); await verifie('attaque', '.campagne .sheet', blocs); if (await page.locator('[data-act=defenseur][aria-pressed=true]').count() < 1) dit('aucun défenseur proposé');
  if (combat) {
    const k = (await etat()).koku; await page.evaluate(() => { window.kenbuFast = false; }); await click('[data-act=defendre]'); await page.waitForSelector('#guet h2', { timeout: 60000 }); await page.waitForTimeout(700); await page.screenshot({ path: `shots/dh-guet-${width}.png` });
    await page.reload(); await page.evaluate(() => { window.kenbuFast = true; }); await click('#aCont'); await page.waitForFunction(() => window.kenbuDebug.arena?.A, null, { timeout: 60000 }); await page.mouse.click(width / 2, height / 3); await page.waitForTimeout(1200); await page.screenshot({ path: `shots/dh-combat-${width}.png` });
    await page.evaluate(() => window.kenbuDebug.arena.A.fighters.forEach(f => { if (f.owner === 1) f.hp = 1; }));
    for (let i = 0; i < 600 && !await page.$('#aNext'); i++) { await page.evaluate(() => { const b = document.querySelector('#aAuto:not(.run)'); if (b && !document.querySelector('#aMain')) b.click(); }); await page.waitForTimeout(100); }
    await click('#aNext'); await page.waitForSelector('[data-act=finPillage]'); await verifie('pillage', '.campagne .sheet', '.res h1,.res p,.ln,.card,.foot button'); const g = await etat(); console.log('  bilan :', (await page.textContent('.campagne .sheet h1')).trim(), JSON.stringify(g));
    await click('[data-act=finPillage]'); const h = await etat(); if (h.faites !== 1 || h.attaque || h.koku > k) dit('après l\'attaque : ' + JSON.stringify(h));
  } else await page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; const t = c.maison; t.attaques = [{ annee: 1, tour: 1, won: true, koku: 0, morts: [], nous: [] }]; });
  // ---------- l'hiver : personne à recruter, un jeune se présente
  await page.evaluate(() => { window.kenbuFast = true; const d = window.kenbuDebug.campDebug, c = d.c, x = c.nodes.find(n => n.kind === 'chateau'); c.step = x.step; c.path = [c.nodes.find(q => q.next.includes(x.id)).id]; c.rest = undefined; c.koku = 30; d.goto('carte'); });
  await click('.campagne .go'); await click('[data-act=arrive]'); await page.waitForFunction(() => window.kenbuDebug.campBattle); await page.evaluate(() => window.kenbuDebug.campFinish(true, 0, 0)); await click('[data-act=accept]');
  await page.waitForSelector('.chro'); await page.evaluate(() => { document.querySelector('.chfeuille').click(); document.querySelector('.ouvre')?.classList.remove('ouvre'); }); await click('.chfermer'); await page.waitForTimeout(300);
  if (await page.$('[data-act=adieu][data-r=non]')) await click('[data-act=adieu][data-r=non]'); await page.screenshot({ path: `shots/dh-village-${width}.png` }); await click('.tcarnet'); await page.waitForSelector('.p-depart'); await verifie('hiver', '.campagne .sheet', blocs);
  if (await page.$('[data-act=appeler]')) dit('l\'hiver propose encore des recrues'); if (!await page.$('.ho[data-cid=jeune], .ho [data-cid=jeune]')) dit('aucun jeune ne se présente');
  await page.close();
}
await Promise.all(TAILLES.map((t, i) => tour(t, process.env.SANS !== 'combat' && (TAILLES.length === 1 || i === 1)))).catch(e => { erreurs.push(e.message); console.log(e.message.slice(0, 900)); }); await nav.close(); stop();
if (erreurs.length) { console.error(erreurs.length + ' échec(s)'); process.exit(1); }
console.log('dix-huit hommes : tout est bon'); process.exit(0);
