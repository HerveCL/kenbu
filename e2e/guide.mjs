/* Première bataille guidée (choix C d'Hervé, 26/12/2026 ; src/ui/guide.ts) : proposée une seule fois à qui n'a jamais joué, jouée du placement
   à la victoire avec de vrais clics (plan simple), un papier à la fois ; puis les mêmes papiers en relief, entiers à l'écran, en trois tailles. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serveur, lancerChrome } from './serveur.mjs';

mkdirSync('shots', { recursive: true });
const joue = v => !process.env.GUIDE || process.env.GUIDE.split(',').includes(v); // GUIDE=partie,1920,1366,1100 : ces morceaux seulement
const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const ouvrir = async (taille, reglages, q = '') => {
  const page = await (await browser.newContext({ viewport: taille })).newPage(); page.on('pageerror', e => ok(false, 'erreur JS ' + e.message));
  await page.addInitScript(r => { if (!localStorage.getItem('kenbu.settings.v1')) localStorage.setItem('kenbu.settings.v1', JSON.stringify(r)); }, reglages);
  await page.goto(base + '?leger&seed=5' + q); await page.evaluate(() => { window.kenbuFast = true; }); return page;
};
const etape = page => page.evaluate(() => { const p = document.getElementById('papier'); return p.hidden ? null : p.dataset.etape || 'bonus'; });
const reglages = page => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kenbu.settings.v1')); return s.aiLevel + '/' + s.combatMode; });

try {
  if (joue('partie')) { // la bataille entière, en plan simple
    const page = await ouvrir({ width: 1366, height: 768 }, { viewMode: '2d', aiLevel: 'difficile', combatMode: 'auto' });
    await page.evaluate(() => localStorage.setItem('kenbu.save.v1', '"garde"')); // une sauvegarde témoin : la bataille guidée ne doit pas y toucher
    await page.click('#aNew'); ok(await page.isVisible('#guideGo') && await page.isVisible('#accueil'), 'premier clic sur « Bataille rapide » : la page demande quoi faire');
    await page.screenshot({ path: 'shots/guide-choix.png' });
    await page.keyboard.press('Escape'); ok(!await page.isVisible('#modal') && await page.isVisible('#accueil'), 'Échap ramène au menu');
    await page.click('#aNew'); await page.click('#guideGo');
    ok(await etape(page) === 'pose', 'étape « Pose tes hommes »');
    const camps = () => page.evaluate(() => [0, 1].map(o => window.kenbuDebug.game.units.filter(u => u.owner === o).map(u => u.type).sort().join()).join(' / '));
    for (let i = 0; i < 3; i++) { ok(await etape(page) === 'pose', 'le papier reste jusqu’au dernier homme'); const c = await page.evaluate(() => { const g = window.kenbuDebug.game, S = window.kenbuDebug.S, l = [...document.querySelectorAll('#board .hex')].map(h => [+h.dataset.q, +h.dataset.r]).filter(([q, r]) => S.zoneOf(q, r) === 0 && !g.units.some(u => u.q === q && u.r === r)); return l.sort((a, b) => (b[0] + b[1] / 2) - (a[0] + a[1] / 2) || Math.abs(a[1]) - Math.abs(b[1]))[0]; }); await page.click(`#board .hex[data-q="${c[0]}"][data-r="${c[1]}"]`); }
    ok(await etape(page) === null, 'le papier part quand tous sont posés'); await page.click('#start');
    ok(await camps() === 'cavalier,roi,soldat / soldat,soldat,soldat', 'trois hommes contre trois ashigaru : ' + await camps());
    ok(await page.evaluate(() => window.kenbuDebug.game.turn === 0 && window.kenbuDebug.game.pays === 'plaine'), 'le joueur commence, dans une plaine');
    const vues = ['pose'], voir = async () => { const e = await etape(page); if (e && e !== 'bonus' && vues.at(-1) !== e) { ok(!vues.includes(e), 'étape « ' + e + ' », une seule fois'); vues.push(e); } return e; };
    let fini = false;
    for (let n = 0; n < 400 && !fini; n++) {
      const e = await voir();
      const s = await page.evaluate(e => {
        const p = document.getElementById('papier'), ici = p.hidden ? null : p.dataset.etape || 'bonus'; if (ici !== e) return {}; // le jeu a avancé entre-temps : on relit le papier d'abord
        const d = window.kenbuDebug, g = d.game, S = d.S; if (document.querySelector('#modal:not([hidden]) .end')) return { fini: true };
        if (d.arena) { const A = d.arena.A, R = d.Arena, f = R.fighter(A, A.active); if (document.getElementById('aNext')) return { bouton: '#aNext' }; if (!f || f.owner !== 0) return {};
          const t = R.targets(A, f)[0]; if (t) return { fig: t.id };
          const ass = [...R.assauts(A, f).values()][0]?.[0]; if (ass?.va) return { case: [ass.x, ass.y] };
          if (e === 'garde') return { bouton: '#aGarde' };
          const foes = A.fighters.filter(x => x.owner === 1 && x.hp > 0), c = A.moved ? null : [...R.reach(A, f).values()].sort((a, b) => Math.min(...foes.map(o => R.dist(a, o))) - Math.min(...foes.map(o => R.dist(b, o))))[0];
          return c ? { case: [c.x, c.y] } : { bouton: '#aPass' }; }
        if (g.turn !== 0 || document.querySelector('#actionbar').textContent.includes('adversaire joue')) return {};
        if (document.querySelector('#endTurn:not([disabled])')) return { bouton: '#endTurn' };
        const moi = g.units.filter(u => u.owner === 0 && !u.attacking), sel = moi.find(u => u.id === d.selected);
        const loin = c => Math.min(...g.units.filter(u => u.owner === 1).map(o => S.dist(c, o)));
        const vise = u => [...S.reachable(g, u).values()].find(c => c.attack);
        if (e === 'attaque') return sel && vise(sel) ? { hex: [vise(sel).q, vise(sel).r], att: true } : { faute: 'aucun pion choisi : les deux lames ne se voient pas' };
        const but = moi.map(u => ({ u, c: vise(u) || [...S.reachable(g, u).values()].sort((a, b) => loin(a) - loin(b) || a.cost - b.cost)[0] })).filter(x => x.c).sort((a, b) => (b.c.attack ? 1 : 0) - (a.c.attack ? 1 : 0) || loin(a.c) - loin(b.c))[0];
        if (!but) return {}; return sel?.id === but.u.id ? { hex: [but.c.q, but.c.r] } : { unit: but.u.id };
      }, e);
      if (s.fini) { fini = true; break; } if (s.faute) { ok(false, s.faute); break; }
      const c = s.bouton || (s.hex && `#board .hex[data-q="${s.hex[0]}"][data-r="${s.hex[1]}"]`) || (s.unit !== undefined && `#board .unit[data-id="${s.unit}"]`) || (s.fig !== undefined && `#board .afig[data-id="${s.fig}"]`) || (s.case && `#board .acell[data-x="${s.case[0]}"][data-y="${s.case[1]}"]`);
      if (c) await page.evaluate(([c, e]) => { const p = document.getElementById('papier'); if ((p.hidden ? null : p.dataset.etape || 'bonus') === e) document.querySelector(c)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, [c, e]); await page.waitForTimeout(30);
    }
    console.log('  étapes vues : ' + vues.join(', '));
    ok(fini, 'la bataille va jusqu’au bout'); for (const e of ['avance', 'groupe', 'attaque', 'frappe', 'garde', 'fin']) ok(vues.includes(e), 'étape vue : ' + e);
    ok(await etape(page) === null, 'plus de papier à la fin'); await page.screenshot({ path: 'shots/guide-fin.png' });
    ok(await page.evaluate(() => localStorage.getItem('kenbu.save.v1')) === '"garde"', 'la partie sauvegardée est intacte');
    await page.click('#guideNon'); ok(await page.isVisible('#randClan') && !await page.isVisible('#resume'), '« Composer mon clan » mène à la page du clan');
    ok(await page.evaluate(() => document.querySelector('[data-lvl].on').dataset.lvl) === 'difficile' && await reglages(page) === 'difficile/auto', 'les réglages du joueur reviennent');
    await page.keyboard.press('Escape'); await page.click('#aNew'); ok(!await page.isVisible('#modal') && await page.isVisible('#randClan'), 'la question n’est posée qu’une fois');
    // toujours accessible depuis les règles ; « Jouer sans aide » enlève les papiers, pas la bataille
    await page.keyboard.press('Escape'); await page.click('#aDecouvrir'); await page.click('#aHelp'); await page.screenshot({ path: 'shots/guide-regles.png' }); await page.click('#guideGo'); ok(await etape(page) === 'pose' && await page.isHidden('#accueil'), 'relancée depuis les règles');
    await page.click('#guideMuet'); ok(await etape(page) === null, '« Jouer sans aide » enlève le papier'); await page.click('#autoPlace'); await page.click('#start'); ok(await etape(page) === null && await page.evaluate(() => window.kenbuDebug.game.units.length) === 6, 'la bataille continue sans aide');
    await page.keyboard.press('Escape'); await page.click('#aBack'); ok(await page.isVisible('#actionbar'), 'le menu et « Reprendre » marchent pendant la bataille guidée');
    await page.context().close();
  }
  if (joue('partie')) { // « Composer mon clan » dès la question
    const page = await ouvrir({ width: 1366, height: 768 }, { viewMode: '2d' }); await page.click('#aNew'); await page.click('#guideNon'); ok(await page.isVisible('#randClan') && await etape(page) === null, '« Composer mon clan » : pas de guide');
    await page.context().close();
  }
  for (const [width, height] of [[1920, 1080], [1366, 768], [1100, 640]].filter(t => joue(String(t[0])))) { // en relief : papier entier, lisible, sans couvrir une case où poser un homme
    const n = 'guide-' + width, page = await ouvrir({ width, height }, { viewMode: '3d' }); await page.click('#aNew'); await page.click('#guideGo');
    await page.waitForFunction(() => window.kenbu3d?.objets === 'ok' && window.kenbu3d.figurines === 'ok');
    const juge = async nom => { await page.waitForTimeout(500); await page.screenshot({ path: `shots/${n}-${nom}.png` });
      const r = await page.evaluate(() => { const p = document.getElementById('papier'), q = p.getBoundingClientRect(), b = document.getElementById('actionbar').getBoundingClientRect(), t = [...p.querySelectorAll('h3,p,button')];
        return { la: !p.hidden, dehors: q.left < 0 || q.top < 0 || q.right > innerWidth || q.bottom > b.top, coupe: t.some(e => e.scrollWidth > e.clientWidth + 1), petit: t.some(e => parseFloat(getComputedStyle(e).fontSize) < 15 || !/^"?Faustina/.test(getComputedStyle(e).fontFamily)) }; });
      ok(r.la && !r.dehors && !r.coupe && !r.petit, `${n} ${nom} : papier entier et lisible ` + JSON.stringify(r)); };
    await juge('pose');
    const libre = async quand => { const n1 = await page.evaluate(() => { const q = document.getElementById('papier').getBoundingClientRect(); return window.kenbu3d.last.cells.filter(c => { const p = window.kenbu3d.screenOf(c.q, c.r); return p.x > q.left && p.x < q.right && p.y > q.top && p.y < q.bottom; }).length; }); ok(!n1, `${n} ${quand} : ${n1} case(s) sous le papier`); };
    await libre('pose');
    await page.click('#autoPlace'); await page.click('#start'); await juge('avance');
    ok(await page.evaluate(() => [...document.querySelectorAll('#papier .gdes svg')].every(x => x.getBoundingClientRect().height > 50)), 'les trois paires de sandales se voient');
    await libre('avance');
    // un ennemi à portée : dès que « Reste groupé » a servi, un pion qui peut l'attaquer est choisi et les deux lames se voient
    await page.evaluate(() => { const d = window.kenbuDebug, g = d.game, S = d.S, u = g.units.find(x => x.owner === 0), e = g.units.find(x => x.owner === 1); d.guide.vues.add('avance'); d.guide.vues.add('groupe');
      const c = window.kenbu3d.last.cells.find(c => S.dist(c, u) === 1 && !g.units.some(o => o.q === c.q && o.r === c.r)); e.q = c.q; e.r = c.r; d.render(); });
    ok(await etape(page) === 'attaque' && await page.evaluate(() => window.kenbu3d.sceaux().length) > 0, n + ' : « Attaque » montre les deux lames'); await juge('attaque');
    await page.evaluate(() => window.kenbuDebug.arenaTest('plaine')); await page.waitForFunction(() => window.kenbuArena3d && !['charge'].includes(window.kenbuArena3d.objets) && document.getElementById('aPass')); await juge('arene');
    await page.context().close();
  }
} catch (e) { ok(false, String(e)); }
await browser.close(); stop();
console.log(errors.length ? 'ERREURS : ' + errors.length : 'AUCUNE ERREUR'); process.exit(errors.length ? 1 : 0);
