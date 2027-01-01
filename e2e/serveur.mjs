/* Serveur local du jeu construit (dist/) pour les tests dans le navigateur : port libre, arrêté à la sortie,
   même si un ancien serveur oublié tourne encore (Vite refusait alors de démarrer et tout tombait en attente). */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';

const freePort = () => new Promise(r => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });

export async function serveur() {
  if (!existsSync('dist/index.html')) { console.error('dist/ absent : lancer « npm run build » d\'abord'); process.exit(2); }
  const port = await freePort(), base = `http://localhost:${port}/`;
  const proc = spawn('node_modules/.bin/vite', ['preview', '--port', String(port), '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
  const stop = () => { try { proc.kill(); } catch { /* déjà arrêté */ } };
  process.on('exit', stop);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(130); });
  for (let i = 0; i < 80; i++) { try { await fetch(base); return { base, stop }; } catch { await new Promise(r => setTimeout(r, 250)); } }
  stop(); console.error('le serveur du jeu ne répond pas sur ' + base); process.exit(2);
}

/** Sur GitHub, une image 3D en version complète prend parfois plus d'une minute (24/12/2026) : attente minimale, la même pour tous les essais.
    Chaque essai peut demander plus, jamais moins. En local aussi depuis le 25/12/2026 : sans carte graphique, le premier clic de l'accueil prend parfois une minute. */
const PATIENCE = 240000;
const patient = o => { const regler = o.setDefaultTimeout.bind(o); o.setDefaultTimeout = t => regler(Math.max(t, PATIENCE)); regler(PATIENCE); return o; };

const DEJA_VUE = ([r, e]) => { try { localStorage.setItem('kenbu.ouverture.v1', '1'); if (!r) localStorage.setItem('kenbu.recit', 'non'); if (!e) localStorage.setItem('kenbu.embuscades', 'non'); } catch { /* page sans stockage */ } };
/** Navigateur pour les tests : WebGL sans carte graphique (rendu logiciel SwiftShader). L'ouverture du premier lancement y est déjà vue,
    sauf si l'essai la demande (e2e/ouverture.mjs) : elle couvrirait le menu de tous les autres. De même, les campagnes s'y jouent sans les pages de l'histoire, sauf dans e2e/recit.mjs, et sans embuscade, sauf dans e2e/embuscades.mjs. */
export async function lancerChrome(chromium, { ouverture = false, recit = false, embuscades = false } = {}) {
  const chrome = existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const nav = await chromium.launch({ ...chrome, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const contexte = nav.newContext.bind(nav), page = nav.newPage.bind(nav);
  nav.newContext = async o => { const c = patient(await contexte(o)), np = c.newPage.bind(c); if (!ouverture) await c.addInitScript(DEJA_VUE, [recit, embuscades]); c.newPage = async () => patient(await np()); return c; };
  nav.newPage = async o => { const p = patient(await page(o)); if (!ouverture) await p.addInitScript(DEJA_VUE, [recit, embuscades]); return p; };
  return nav;
}

/** Version allégée (?leger, src/ui/leger.ts) par défaut en local ; version complète sur GitHub (CI) ou avec KENBU_COMPLET=1. */
export const LEGER = !process.env.CI && process.env.KENBU_COMPLET !== '1';

/** Un geste dans l'atelier (F9), comme un joueur : le bon onglet, « Plus… » ou la liste repliée d'abord, puis le bouton. */
export async function atelier(page, sel) {
  const s = '#atelier ' + sel; await page.waitForSelector(s, { state: 'attached' });
  const chemin = () => page.evaluate(s => {
    const b = document.querySelector(s), on = document.querySelector('#atelier [data-page][aria-pressed=true]').dataset.page, vu = x => !!x && x.getClientRects().length > 0; if (vu(b)) return null;
    const o = b.closest('[data-seul]:not([data-seul=plus])')?.dataset.seul.split(' '), pg = o ? o : b.closest('[data-plus]') ? ['decors'] : null; if (pg && !pg.includes(on)) return `[data-page=${pg[0]}]`;
    if (b.closest('[data-plus]') && !vu(document.querySelector('#atelier [data-plus]'))) return '[data-fait=plus]';
    const l = b.closest('[data-liste]'); return l && l.hidden ? `[data-ouvre=${l.dataset.liste}]` : null;
  }, s);
  for (let c, i = 0; i < 4 && (c = await chemin()); i++) await page.click('#atelier ' + c + ':not([disabled])');
  await page.waitForSelector(s + ':not([disabled])'); await page.click(s);
}
/** Premier départ d'une campagne (version 0.5 : dix-huit hommes au village) : partent ceux-là, dans cet ordre, et personne d'autre. */
export async function armee(page, troupes = ['roi', 'cavalier', 'soldat']) {
  await page.waitForSelector('.mdepart');
  await page.evaluate(l => {
    const cases = part => [...document.querySelectorAll(`.mdepart [data-part][aria-pressed="${part}"]`)], NOMS = { roi: 'Taishō', cavalier: 'Kiba', hatamoto: 'Hatamoto', monomi: 'Monomi', soldat: 'Ashigaru' };
    for (let b; (b = cases(true)[0]);) b.click();
    for (const t of l) cases(false).find(b => b.textContent.includes(NOMS[t])).click();
  }, troupes);
}
/** Mikawa ne sera plus attaqué : pour un essai qui saute d'une étape à l'autre (l'attaque a le sien, dix-huit.mjs). */
export const paixMikawa = page => page.evaluate(() => { const M = window.kenbuDebug.campDebug.c.maison; if (M) M.attaques = [0, 1, 2, 3, 4].map(tour => ({ annee: tour + 1, tour, won: true, koku: 0, morts: [] })); });
/** Une campagne commencée avant la version 0.5 : elle garde ses règles (recrutement au camp, prétendants l'hiver). */
export const avant05 = page => page.evaluate(() => { const c = window.kenbuDebug.campDebug.c; delete c.maison; c.village = []; c.clan.forEach(m => { delete m.neuf; }); });
