import { chromium } from 'playwright'; import { serveur, lancerChrome } from './serveur.mjs';
const [W, H] = (process.env.T || '1366x768').split('x').map(Number), scenes = process.argv.slice(2), full = process.env.C ? '' : 'leger&';
const { base } = await serveur(), nav = await lancerChrome(chromium);
for (const s of scenes) {
  const ctx = await nav.newContext({ viewport: { width: W, height: H } }); await ctx.addInitScript(() => { window.process = { env: { RIZ: 6 } }; localStorage.setItem('kenbu.tuto.v1', '1'); });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  const clic = async q => { await p.waitForSelector(q + ':not([disabled])'); await p.click(q); };
  await p.goto(base + '?' + full + 'seed=' + (process.env.SEED || 5) + '&saison=ete&heure=jour&lieu=hameau' + (s.includes('rouge') ? '&rouge' : '') + (s.includes('etendard') ? '&etendard' : '')); await p.evaluate(() => { window.kenbuFast = true; });
  await clic('#aCamp'); await clic('#composer'); for (const t of ['roi', 'cavalier', 'soldat']) await clic(`[data-add="${t}"]`); await clic('#toCamp'); await p.waitForSelector('.cmapcv[data-painted]');
  await p.evaluate(s => { const n = window.kenbuDebug.campDebug.c.nodes[0]; n.clan = 'Shiranami'; if (s.startsWith('caches')) n.caches = true; else n.goal = s.split('-')[0]; n.relief = s.startsWith('caches') ? 'foret' : 'plaine'; }, s);
  await clic('.campagne .go'); await p.waitForSelector('[data-act=arrive]');
  if (s.endsWith('arrivee')) { await p.waitForTimeout(500); await p.screenshot({ path: `shots/m-${s}.png` }); await ctx.close(); continue; }
  await clic('[data-act=arrive]'); await clic('#autoPlace');
  const pret = () => p.waitForFunction(() => { const o = window.kenbu3d; return o && o.objets !== 'charge' && o.figurines !== 'charge'; });
  await clic('#start'); await p.waitForFunction(() => window.kenbuDebug.game.turn === 0 && document.querySelector('#actionbar .dots, #endTurn')); await pret();
  const info = await p.evaluate(s => { const g = window.kenbuDebug.game, o = g.objective, m = g.units.filter(u => u.owner === 0), e = g.units.filter(u => u.owner === 1), put = (u, q, r) => { if (u) { u.q = q; u.r = r; } };
    if (o?.kind === 'riz') { o.brule = ['-3,3']; o.done = 3; put(m[0], -1, 1); put(m[1], -2, 0); put(m[2], 0, -2); put(e[0], 1, 0); put(e[1], 1, -3); put(e[2], -1, 3); }
    if (o?.kind === 'messager') { const c = e.find(u => u.id === o.cible), a = e.filter(u => u !== c); put(c, 1, -2); put(a[0], 1, 0); put(a[1], 0, 1); put(m[0], -2, 0); put(m[1], -1, -1); put(m[2], -2, 2); e.forEach(u => { if (u.q >= 2) u.r += 0; }); }
    const bois = Object.entries(g.terrain).filter(([, t]) => t === 'bambou').map(([k]) => k.split(',').map(Number)).map(([q, r]) => ({ q, r })), c = g.caches?.units || [];
    if (s === 'caches-oies') g.oies = [c[0]]; if (s === 'caches-doutes') g.doutes = bois.filter(h => Math.abs(h.r) >= 2 && Math.abs(h.q + h.r / 2) < 2.5 && !g.units.some(u => u.q === h.q && u.r === h.r));
    window.kenbuDebug.render(); if (s === 'caches-oies') document.querySelectorAll('*').forEach(x => { if (!x.children.length && /portent un kit|avance de/.test(x.textContent)) x.textContent = 'Des oies quittent le bois en désordre.'; }); return { caches: c.map(u => [u.q, u.r]), units: g.units.map(u => [u.owner, u.type, u.q, u.r]), cible: o?.cible }; }, s); console.log(s, JSON.stringify(info));
  await p.waitForTimeout(1500); await p.screenshot({ path: `shots/m-${s}.png` }); await ctx.close();
}
await nav.close(); process.exit(0);
