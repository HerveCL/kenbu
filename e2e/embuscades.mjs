/* Embuscades en route (Hervé, 27/12/2026) : l'étendard s'arrête en chemin, la caméra de l'arène est derrière les bandits, puis revient du côté du joueur qui prend la main ;
   le petit bilan dit ce que l'embuscade coûte ou rapporte, et la marche reprend jusqu'à la province choisie. Un clic écourte l'ouverture ; le jeu fermé en plein combat, elle recommence.
   Rien de coupé, rien sous 15 px, un seul sceau, à trois tailles d'écran. Photos : shots/embuscade-*.png */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const COMPLET = process.argv.includes('--complet'), { base, stop } = await serveur(), nav = await lancerChrome(chromium, { embuscades: true }), erreurs = [];
async function tour(width, height, bande, gagne) {
  const page = await nav.newPage({ viewport: { width, height } }), dit = m => { erreurs.push(m); console.log('✗', bande, width, ':', m); };
  page.on('pageerror', e => dit('erreur JS ' + e.message));
  const click = async s => { await page.waitForSelector(s, { state: 'attached', timeout: 60000 }); await page.evaluate(s => document.querySelector(s).click(), s); };
  const photo = nom => page.screenshot({ path: `shots/embuscade-${bande}-${nom}-${width}.png` });
  const verifie = async (nom, racine, blocs) => {
    await photo(nom);
    const r = await page.evaluate(([racine, blocs]) => {
      const f = document.querySelector(racine), vu = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }, mot = e => `${e.className?.baseVal ?? e.className} « ${e.textContent.trim().slice(0, 40)} »`;
      const txt = [...f.querySelectorAll('*')].filter(e => vu(e) && !e.closest('svg,.btip') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())), bl = [...f.querySelectorAll(blocs)].filter(vu), z = e => { let k = 1; for (let x = e; x; x = x.parentElement) k *= +getComputedStyle(x).zoom || 1; return k; };
      const croise = (a, b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2; };
      return { petits: txt.filter(e => parseFloat(getComputedStyle(e).fontSize) * z(e) < 14.4 || !/^"?(Faustina|Shippori)/.test(getComputedStyle(e).fontFamily)).map(mot),
        dehors: txt.filter(e => { const q = e.getBoundingClientRect(); return q.bottom > innerHeight || q.right > innerWidth || q.left < 0; }).map(mot),
        croises: bl.flatMap((x, i) => bl.slice(i + 1).filter(y => croise(x, y)).map(y => mot(x) + ' / ' + mot(y))),
        sceaux: [...f.querySelectorAll('button:not(:disabled)')].filter(e => vu(e) && /143, 69, 54/.test(getComputedStyle(e, '::before').backgroundColor)).length };
    }, [racine, blocs]);
    for (const k of ['petits', 'dehors', 'croises']) if (r[k].length) dit(`${nom} : ${k} ${r[k].slice(0, 5).join(' | ')}`); if (r.sceaux > 1) dit(`${nom} : ${r.sceaux} sceaux`);
  };
  await page.addInitScript(() => localStorage.setItem('kenbu.tuto.v1', '1'));
  await page.goto(base + (COMPLET ? '?' : '?leger&') + 'seed=5'); await page.evaluate(() => { window.kenbuFast = true; });
  await click('#aCamp'); await click('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await click(`[data-add=${t}]`); await click('#toCamp'); await page.waitForSelector('.cmapcv[data-painted]');
  // deux provinces plus loin, sur une route où ces hommes-là attendent
  const but = await page.evaluate(bande => {
    const d = window.kenbuDebug.campDebug, c = d.c, chemin = [c.nodes.find(n => n.step === 0).id]; chemin.push(c.nodes.find(n => n.id === chemin[0]).next[0]);
    c.path = chemin; c.step = 2; c.rest = c.current = undefined; c.results[chemin[0]] = 'victoire'; c.results[chemin[1]] = bande === 'chasseurs' ? 'defaite' : 'victoire'; c.koku = 14;
    const id = c.nodes.find(n => n.id === chemin[1]).next[0]; c.nodes.find(n => n.id === id).relief = bande === 'ronin' ? 'plaine' : 'montagne'; c.clan[0].xp = 4;
    for (let s = 1; s < 500 && d.guetteurs(id) !== bande; s++) c.seed = s; d.goto('carte'); return d.guetteurs(id) === bande ? id : null;
  }, bande);
  if (but === null) { dit('aucune embuscade possible'); return page.close(); }
  await click(`.hit[data-node="${but}"]`); await page.evaluate(() => { window.kenbuFast = false; }); const etat = () => page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; return { koku: c.koku, emb: !!c.embuscade, chemin: c.path.length, bilan: c.embuscade?.bilan?.koku }; });
  await click('.campagne .go'); await page.waitForSelector('.campagne.marche .jours'); await page.waitForTimeout(900); await photo('marche');
  await page.waitForSelector('#guet h2', { timeout: 60000 }); if (!await page.evaluate(() => window.kenbuDebug.campDebug.hidden)) dit('la carte reste devant l\'arène');
  await page.waitForFunction(() => { const o = window.kenbuArena3d; if (o) o.guetArret = 2600; return o?.guetVu() === 'guet'; }, null, { timeout: 45000 }); await page.waitForTimeout(3500);
  // au milieu de l'ouverture : la caméra est derrière les bandits, nos hommes au loin
  await verifie('guet', '#guet', '.portrait,h2,p');
  if (await page.evaluate(() => getComputedStyle(document.getElementById('actionbar')).opacity) !== '0') dit('le bandeau du combat se voit pendant l\'ouverture');
  // le jeu fermé à ce moment-là : l'embuscade recommence à la reprise
  await page.evaluate(() => { window.kenbuArena3d.guetArret = null; });
  if (gagne) { await page.reload(); await click('#aCont'); await page.waitForFunction(() => window.kenbuArena3d?.guetVu() === 'guet', null, { timeout: 45000 }); await page.mouse.click(width / 2, height / 3); await page.waitForTimeout(100); if (await page.evaluate(() => window.kenbuArena3d.guetVu())) dit('un clic n\'écourte pas l\'ouverture'); }
  else await page.waitForFunction(() => !window.kenbuArena3d.guetVu(), null, { timeout: 60000 });
  await page.waitForSelector('#guet', { state: 'detached', timeout: 10000 }).catch(() => dit('le texte de l\'embuscade reste')); await page.waitForTimeout(900); await photo('combat');
  const bandeau = await page.textContent('#actionbar'); if (/ashigaru.*Nobushi|IA/.test(bandeau) || /Mitsuboshi/.test(bandeau)) dit('un bandit est présenté comme un homme de clan');
  const vue = await page.evaluate(() => { const o = window.kenbuArena3d; return [o.orbYaw, o.tiltOff, document.body.classList.contains('en-scene'), o.last.figs.filter(f => f.bande).length]; }); if (vue[0] || vue[1] || vue[2] || vue[3] !== 3) dit('la vue du joueur n\'est pas revenue ' + vue);
  // la suite toute seule, avec un camp presque à terre
  await page.evaluate(g => { window.kenbuFast = true; window.kenbuDebug.arena.A.fighters.forEach(f => { if ((f.owner === 1) === g) f.hp = 1; }); }, gagne);
  for (let i = 0; i < 600 && !await page.$('#aNext'); i++) { await page.evaluate(() => { const b = document.querySelector('#aAuto:not(.run)'); if (b && !document.querySelector('#aMain')) b.click(); }); await page.waitForTimeout(100); }
  await page.waitForTimeout(1600); await photo('fin'); await click('#aNext'); await page.waitForSelector('.campagne.embuscade .sheet'); await page.waitForTimeout(200); await verifie('bilan', '.campagne .sheet', '.res h1,.res p,.ln,.card,.foot button,.grave');
  const e = await etat(), attendu = await page.evaluate(() => document.querySelector('.sealbig').alt); if (e.bilan !== (attendu === 'Victoire' ? 3 : -5) || e.koku !== 14 || !e.emb) dit('bilan faux ' + JSON.stringify([e, attendu])); if ((attendu === 'Victoire') !== gagne) console.log('  (issue inattendue du combat :', attendu, ')');
  // les trois hommes peuvent mourir (la campagne, donc le tirage, change à chaque essai) ; ANEANTI=1 joue ce cas à coup sûr
  if (process.env.ANEANTI && bande === 'ronin') await page.evaluate(() => window.kenbuDebug.campDebug.c.embuscade.bilan.hommes.forEach(h => { h.mort = true; }));
  await click('[data-act=repartir]'); const f = await etat(); if (f.koku !== 14 + e.bilan || f.emb) dit('embuscade mal réglée ' + JSON.stringify(f));
  const ecran = await page.evaluate(() => window.kenbuDebug.campDebug.screen);
  const aneanti = await page.evaluate(() => !window.kenbuDebug.campDebug.c.clan.length);
  if (aneanti) { if (ecran !== 'chronique' || f.chemin !== 2) dit('armée anéantie : l\'année ne finit pas sur sa chronique ' + JSON.stringify([ecran, f])); await photo('aneanti'); }
  else if (ecran === 'camp') { if (f.chemin !== 2) dit('au camp avant d\'avoir nommé un taishō, la province est déjà atteinte'); }
  else { // au sanctuaire, la question tout de suite, sans fenêtre d'arrivée (28/12/2026)
    const halte = await page.evaluate(id => window.kenbuDebug.campDebug.c.nodes.find(n => n.id === id).kind, but);
    await page.waitForSelector(halte === 'sanctuaire' ? '.campagne [data-act=sanctNo]' : halte === 'rencontre' ? '.campagne [data-act=rencontre]' : '.campagne.arrivee [data-act=arrive]', { timeout: 20000 }); if (f.chemin !== 3) dit('la marche ne reprend pas vers la province choisie'); await photo('arrivee'); }
  await page.close();
}
const TOUT = [[1920, 1080, 'nobushi', true], [1366, 768, 'ronin', false], [1100, 600, 'chasseurs', true]], SEUL = process.env.BANDE;
for (const [w, h, b, g] of TOUT.filter(t => !SEUL || SEUL.split(',').includes(t[2]))) await tour(w, h, b, g).catch(e => { erreurs.push(e.message); console.log('✗', b, e.message.slice(0, 500)); });
await nav.close(); stop();
console.log(erreurs.length ? `✗ ${erreurs.length} problème(s)` : '✓ embuscades : arrêt sur la route, ouverture, combat, bilan et reprise de la marche'); process.exit(erreurs.length ? 1 : 0);
