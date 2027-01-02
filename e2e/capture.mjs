/* Captures rapides du jeu construit, sans jouer de partie : pour regarder un changement d'affichage en quelques secondes.
   Version allégée du jeu (?leger) par défaut ; --complet pour la version complète (décor, figurines fines, ombres, contours).

   npm run capture                         plateau et arène de plaine, sur PC (1280×800)
   npm run capture -- plateau --complet    plateau tel que le joueur le voit (pour un changement de décor)
   npm run capture -- tout                 accueil, clan, placement, plateau, les 4 arènes

   Scènes : accueil, clan, placement, placement-fini (tous placés, sceau « Commencer la bataille »), plateau, arene-plaine, arene-bambou, arene-colline, arene-marais (arene = arene-plaine),
   campagne-clan, campagne-clan0 (vide), campagne-clan6 (six pions), campagne-fin, campagne-carte, campagne-arrivee, campagne-bilan, campagne-camp, campagne-sanctuaire (rōnin sans place), campagne-carte4 et campagne-carte8 (carte à l'étape 4, puis devant le château),
   campagne-col et campagne-escorte (batailles à objectif sur le plateau ; -pret : juste avant de commencer ; -arrivee, -bilan : leurs fenêtres ; campagne = toutes), tout.
   Options : --taille=1920x1080, --complet, --seed=N, --q=param=valeur (ajouté à l'adresse, ex. --q=saison=hiver, --q=adversaire=Kurogane),
             --xp : pions déjà expérimentés (étoiles 1, 2, 3, 0…), sur le plateau et dans l'arène,
             --heures : plateau et arènes à l'aube, en plein jour, au crépuscule et la nuit, pendant le même combat (une image par heure),
             --camera=rotation,inclinaison en degrés (ex. --camera=30,-15 : caméra tournée de 30°, 15° plus rasante).
   Images dans shots/capture-<scène>[-complet].png ; le temps de chaque scène s'affiche. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

const args = process.argv.slice(2), opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const ARENES = { 'arene-plaine': 'plaine', 'arene-bambou': 'bambou', 'arene-colline': 'colline', 'arene-marais': 'riziere' };
const CAMPAGNE = ['regles', 'campagne-regles', 'campagne-clan', 'campagne-clan0', 'campagne-clan6', 'campagne-fin', 'campagne-carte', 'campagne-arrivee', 'campagne-bilan', 'campagne-camp', 'campagne-sanctuaire', 'campagne-carte4', 'campagne-carte8', 'campagne-col', 'campagne-escorte', 'campagne-col-arrivee', 'campagne-escorte-arrivee', 'campagne-col-bilan', 'campagne-col-pret', 'campagne-escorte-pret'];
const TOUT = ['accueil', 'clan', 'placement', 'placement-fini', 'plateau', ...Object.keys(ARENES), ...CAMPAGNE];
let scenes = args.filter(a => !a.startsWith('--')).flatMap(s => s === 'arene' ? ['arene-plaine'] : s === 'campagne' ? CAMPAGNE : [s]);
if (!scenes.length) scenes = ['plateau', 'arene-plaine'];
if (scenes.includes('tout')) scenes = TOUT;
const bad = scenes.filter(s => !TOUT.includes(s));
if (bad.length) { console.error('scène inconnue : ' + bad.join(', ') + '\nscènes : ' + TOUT.join(', ') + ', tout'); process.exit(2); }
const complet = args.includes('--complet');
const [w, h] = (opt('taille') || '1280x800').split('x').map(Number);
const seed = opt('seed') || '5', extra = args.filter(a => a.startsWith('--q=')).map(a => '&' + a.slice(4)).join('');
const camera = opt('camera') ? opt('camera').split(',').map(v => Number(v || 0) * Math.PI / 180) : null;
const suffixe = (opt('taille') ? '-' + w + 'x' + h : '') + (complet ? '-complet' : '') + (camera ? '-camera' + opt('camera').replace(',', '_') : '');

mkdirSync('shots', { recursive: true });
const t0 = Date.now(), sec = t => ((Date.now() - t) / 1000).toFixed(1) + ' s';
const { base } = await serveur();
const browser = await lancerChrome(chromium);
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
ctx.setDefaultTimeout(complet ? 120000 : 60000);
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push('erreur JS ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text())) erreurs.push('console ' + m.text()); });

const url = base + '?' + (complet ? '' : 'leger&') + 'seed=' + seed + extra;
// sans tutoriel, sans attente de l'adversaire, sans respiration ni vent (le dessin ne tourne pas en boucle pendant la capture)
const ouvrir = async tuto => { await page.goto(url + (tuto ? '' : '&notuto')); await page.evaluate(() => { window.kenbuFast = true; }); };
const clic = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
const image = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const pret = api => page.waitForFunction(a => { const o = window[a]; if (!o) return false;
  const solsOk = a !== 'kenbuArena3d' || !o.bigView?.() || o.solsLoaded >= 2; // sols peints de l'arène (PC)
  return o.objets !== 'charge' && o.figurines !== 'charge' && solsOk; }, api).catch(() => erreurs.push(api + ' : dessin pas prêt à temps'));
const shot = async nom => { await image(); const f = `shots/capture-${nom}${suffixe}.png`; await page.screenshot({ path: f }); return f; };

for (const s of scenes) { // chaque scène part d'une page neuve
  const t = Date.now();
  if (s.startsWith('campagne')) await campagne(s);
  else if (s === 'accueil') { await ouvrir(true); await page.waitForFunction(() => [...document.querySelectorAll('#accueil img')].every(i => i.complete)).catch(() => {}); }
  else {
    await ouvrir(false); if (await page.isVisible('#aNew')) await clic('#aNew');
    if (s === 'regles') { console.log(await shot(s)); continue; }
    await clic('#composer'); await clic('#randClan');
    if (s !== 'clan') await clic('#toPlace');
    if (s !== 'clan' && s !== 'placement') {
      await clic('#autoPlace'); if (s !== 'placement-fini') await clic('#start'); await pret('kenbu3d');
      if (args.includes('--xp')) { await page.evaluate(() => { [0, 1].forEach(o => window.kenbuDebug.game.units.filter(u => u.owner === o).forEach((u, i) => { u.xp = [4, 10, 20, 40, 0][(i + o) % 5]; })); window.kenbuDebug.render(); }); await image(); }
      if (ARENES[s]) { await page.evaluate(t => window.kenbuDebug.arenaTest(t), ARENES[s]); await page.waitForTimeout(300); await pret('kenbuArena3d'); }
    }
  }
  if (camera && ['plateau', ...Object.keys(ARENES)].includes(s))
    await page.evaluate(([y, t, a]) => window[a].orbit(y, t || 0), [camera[0], camera[1], ARENES[s] ? 'kenbuArena3d' : 'kenbu3d']);
  if (args.includes('--heures') && ['plateau', ...Object.keys(ARENES)].includes(s)) {
    for (const h of ['aube', 'jour', 'crepuscule', 'nuit']) { await page.evaluate(v => window.kenbuHeure(v), h); console.log((s + ' ' + h).padEnd(24), sec(t).padStart(7), ' ', await shot(s + '-' + h)); }
    continue;
  }
  console.log(s.padEnd(14), sec(t).padStart(7), ' ', await shot(s));
}
await browser.close();
/** Campagne : composition du clan, carte, bilan d'une bataille (gagnée, un pion tombé), camp, carte à l'étape 4. Les batailles ne sont pas jouées. */
async function campagne(s) {
  await ouvrir(true); await page.evaluate(() => localStorage.setItem('kenbu.tuto.v1', '1'));
  await clic('#aCamp');
  if (s === 'campagne-regles') return;
  await clic('#composer'); if (s === 'campagne-clan0') return;
  for (const t of s === 'campagne-clan6' ? Array(6).fill('soldat') : ['roi', 'cavalier', 'soldat']) await clic(`[data-add="${t}"]`);
  if (s.startsWith('campagne-clan')) return;
  await clic('#toCamp');
  const carte = () => page.waitForSelector('.cmapcv[data-painted]');
  await carte(); if (s === 'campagne-carte') return;
  if (s === 'campagne-fin') { // château pris
    await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c;
      c.path = Array.from({ length: 8 }, (_, k) => c.nodes.find(n => n.step === k).id); c.path.forEach(id => { c.results[id] = 'victoire'; }); c.step = 8; c.status = 'gagnee'; d.goto('fin'); }); return; }
  const but0 = s.match(/^campagne-(col|escorte|messager|riz|caches)/)?.[1];
  if (but0) { // bataille à objectif : posée sur la première province
    await page.evaluate(k => { const n = window.kenbuDebug.campDebug.c.nodes[0]; if (k === 'caches') n.caches = true; else n.goal = k; }, but0);
    await clic('.campagne .go'); await page.waitForSelector('[data-act=arrive]'); if (s.endsWith('arrivee')) return;
    await clic('[data-act=arrive]'); await clic('#autoPlace');
    if (s.endsWith('pret')) { await pret('kenbu3d'); return; }
    if (s.endsWith('bilan')) { await page.evaluate(() => { window.kenbuDebug.game.objective.met = true; window.kenbuDebug.campFinish(true, 0); }); await page.waitForSelector('[data-act=accept]'); return; }
    await clic('#start'); await page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar .dots, #endTurn')); await pret('kenbu3d'); return;
  }
  const bataille = async fallen => { await clic('.campagne .go'); await page.waitForSelector('[data-act=arrive]'); if (s === 'campagne-arrivee') return 'stop'; await clic('[data-act=arrive]');
    if (await page.evaluate(() => window.kenbuDebug.campBattle)) { await page.evaluate(f => window.kenbuDebug.campFinish(true, f), fallen); return true; } return false; };
  if (await bataille(1) === 'stop') return; await page.waitForSelector('[data-act=accept]'); if (s === 'campagne-bilan') return;
  await clic('[data-act=accept]'); if (s === 'campagne-camp') return;
  if (s === 'campagne-sanctuaire') { await page.evaluate(() => { const d = window.kenbuDebug.campDebug, c = d.c; c.rest = { node: c.path[c.path.length - 1], kind: 'sanctuaire', event: 'ronin' }; d.goto('sanctuaire'); }); return; }
  await clic('[data-act=map]'); await carte();
  const but = s === 'campagne-carte8' ? 7 : 3;
  while (await page.evaluate(b => window.kenbuDebug.campDebug.c.step < b, but)) {
    if (await bataille(0)) await clic('[data-act=accept]');
    else if (await page.$eval('[data-act=sanctYes]', b => !b.disabled).catch(() => false)) await clic('[data-act=sanctYes]');
    else if (await page.$('[data-act=rencontre]')) { await clic('[data-act=rencontre][data-r]:not([disabled])'); await carte(); continue; }
    else if (await page.isVisible('[data-act=sanctNo]')) { await clic('[data-act=sanctNo]'); await carte(); continue; } // ramène droit à la carte
    await clic('[data-act=map]'); await carte();
  }
}
console.log((complet ? 'version complète' : 'version allégée (?leger)') + ', ' + w + '×' + h + ', total ' + sec(t0));
if (erreurs.length) { console.log('ERREURS :\n' + erreurs.join('\n')); process.exit(1); }
process.exit(0);
