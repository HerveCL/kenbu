import { chromium } from 'playwright'; import { serveur, lancerChrome } from './serveur.mjs';
const [foret, pion, scene, out, extra=''] = process.argv.slice(2);
const { base } = await serveur(); const b = await lancerChrome(chromium);
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); p.setDefaultTimeout(110000);
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type()==='warning'&&/objets/.test(m.text())&&console.log(m.text()));
await p.goto(`${base}?seed=5&notuto&saison=ete&heure=jour&foret=${foret}&pion=${pion}${extra}`); await p.evaluate(() => { window.kenbuFast = true; });
if (await p.isVisible('#aNew')) await p.click('#aNew');
for (const s of ['#randClan','#toPlace','#autoPlace','#start']) { await p.waitForSelector(s+':not([disabled])'); await p.click(s); }
const pret = a => p.waitForFunction(a => window[a] && window[a].objets !== 'charge' && window[a].figurines !== 'charge', a);
await pret('kenbu3d');
if (scene === 'plateau') {
  console.log(await p.evaluate(() => { const g = window.kenbuDebug.game, T = g.terrain; const bam = Object.keys(T).filter(k => T[k] === 'bambou').map(k => k.split(',').map(Number)); const has = (q, r) => T[q+','+r]; 
    const me = g.units.filter(u => u.owner === 0), en = g.units.filter(u => u.owner === 1);
    const dansF = [me[0], en[0], me[1]]; bam.slice(0, 3).forEach(([q, r], i) => { if (dansF[i]) { dansF[i].q = q; dansF[i].r = r; } });
    const L = [en[1], me[1]]; [[-1,2],[0,2]].forEach(([q,r],i)=>{L[i].q=q;L[i].r=r;}); // un pion juste derrière une forêt (vu de la caméra)
    window.__w = bam; for (const [q, r] of bam) for (const [dq, dr] of [[0,-1],[1,-1],[-1,0],[0,1],[-1,1],[1,0]]) { }
    window.kenbuDebug.render(); return JSON.stringify({ bam, u: g.units.map(u => [u.type, u.owner, u.q, u.r]) }); }));
} else { await p.evaluate(t => window.kenbuDebug.arenaTest(t), scene); await p.waitForTimeout(400); await pret('kenbuArena3d'); }
await p.waitForTimeout(1500); await p.screenshot({ path: out, timeout: 110000 });
console.log(out, await p.evaluate(a => JSON.stringify(window[a].info?.() ?? window[a].triangles?.() ?? ''), scene === 'plateau' ? 'kenbu3d' : 'kenbuArena3d')); await b.close(); process.exit(0);
