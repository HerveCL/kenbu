// même scène dans chaque version : node e2e/maq.mjs colline 0 A B
import { chromium } from 'playwright'; import { serveur, lancerChrome } from './serveur.mjs';
const [terr, ...V] = process.argv.slice(2); const { base } = await serveur(); const b = await lancerChrome(chromium);
const S = { colline: ['1,3','4,5','3,1'], bambou: ['0,4','1,5','4,2','2,3','4,5','5,3'], riziere: ['1,3','4,5'], plaine: ['3,4'] }[terr];
const complet = !process.env.LEGER;
await Promise.all(V.map(async v => { const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); p.setDefaultTimeout(180000); await p.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(base + '?' + (complet ? '' : 'leger&') + 'seed=5&heure=jour&saison=ete&cam=non&notuto' + (v === '0' ? '' : '&maq=' + v)); await p.evaluate(() => { window.kenbuFast = true; });
  if (await p.isVisible('#aNew')) await p.click('#aNew'); for (const s of ['#randClan', '#toPlace', '#autoPlace', '#start']) { await p.waitForSelector(s + ':not([disabled])'); await p.click(s); }
  await p.waitForFunction(() => window.kenbu3d && window.kenbu3d.objets !== 'charge' && window.kenbu3d.figurines !== 'charge');
  await p.evaluate(([t, v, obs]) => { const d = window.kenbuDebug; if (v === 'B') d.Arena.setGeo(6, 8, true); const G = d.game.units, T = ['cavalier', 'roi', 'soldat'], K = [['katana', 'nodachi', 'yumi'], ['wakizashi', 'katana', 'kanabo']];
    [0, 1].forEach(o => { const L = G.filter(u => u.owner === o); while (L.length < 3) { const c = { ...L[0], id: 90 + G.length }; G.push(c); L.push(c); } L.slice(0, 3).forEach((u, i) => { u.type = T[i]; u.weapon = K[o][i]; u.revealed = true; }); });
    const k0 = d.S.WEAPONS.katana.init; d.S.WEAPONS.katana.init = 40; G.filter(u => u.owner === 1)[1].weapon = 'kanabo'; d.arenaTest(t); d.S.WEAPONS.katana.init = k0; const A = d.arena.A; A.obs = new Set(obs);
    const me = A.fighters.filter(f => f.owner === 0), en = A.fighters.filter(f => f.owner === 1), put = (f, x, y) => { if (f) { f.x = x; f.y = y; } };
    const cav = me.find(f => f.type === 'cavalier') || me[0], r = me.filter(f => f !== cav); put(cav, 2, 6); put(r[0], 0, 7); put(r[1], 4, 7); cav.move = 3; cav.s.init = 4;
    const ec = en.find(f => f.type === 'cavalier') || en[0], q = en.filter(f => f !== ec); put(ec, 2, 2); put(q[0], 0, 1); put(q[1], 5, 1);
    A.active = cav.id; A.idx = A.order.indexOf(cav.id); A.moved = false; d.arena.key = 'maq'; window.kenbuArena3d.key = 'x'; d.render(); }, [terr, v, S]);
  await p.waitForTimeout(500); await p.waitForFunction(() => { const o = window.kenbuArena3d; return o.objets !== 'charge' && o.figurines !== 'charge' && o.solsLoaded >= 2; });
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.screenshot({ path: `shots/maq-${terr}-${v}.png` }); console.log(terr, v); await p.close(); }));
await b.close(); process.exit(0);
