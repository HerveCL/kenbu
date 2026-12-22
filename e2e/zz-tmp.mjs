import { chromium } from 'playwright'; import { readFileSync } from 'node:fs'; import { serveur, lancerChrome } from './serveur.mjs';
const { base, stop } = await serveur(); const b = await lancerChrome(chromium);
await Promise.all(['0c7169e','b218d0a','9a8abe2','HEAD'].map(async h => {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); let errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + '?leger'); const n = {};
  for (const [k, seed, s] of JSON.parse(readFileSync(`/tmp/rep/s-${h}.json`)).filter(x=>x[1]<=(process.env.N||5))) {
    errs = []; await p.evaluate(s => { localStorage.clear(); localStorage.setItem('kenbu.tuto.v1','1'); localStorage.setItem('kenbu.settings.v1', JSON.stringify({ viewMode: '2d' })); localStorage.setItem('kenbu.campagne.v1', s); }, s);
    await p.reload(); const has = await p.$('#aCampResume'); if (!has) { (n['pas de bouton'] ||= []).push(k + '/' + seed); continue; }
    await p.click('#aCampResume'); await p.waitForTimeout(250);
    const r = await p.evaluate(() => ({ map: !document.getElementById('campagne').hidden && document.getElementById('campagne').innerHTML.length > 50, bat: !!document.querySelector('#autoPlace') }));
    const v = errs.length ? 'ERREUR ' + errs[0] : r.map ? 'carte' : r.bat ? 'bataille' : 'RIEN'; (n[v] ||= []).push(k + '/' + seed);
  }
  console.log(h, Object.entries(n).map(([k, v]) => `${k}: ${v.length} (${v.slice(0, 5).join(' ')})`).join(' | '));
}));
await b.close(); stop(); process.exit(0);
