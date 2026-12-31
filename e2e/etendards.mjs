/* Fanions du plateau (Hervé, 23/12/2026) : un par guerrier, figurines deux fois plus petites et jamais réduites, clic sur le fanion,
   toile tournée comme une voile derrière celui qui marche, clic qui écourte la marche, arbre qui s'efface devant un pion. */
import { chromium } from 'playwright';
import { serveur, lancerChrome } from './serveur.mjs';

const errors = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) errors.push(m); };
const { base, stop } = await serveur(), browser = await lancerChrome(chromium);
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); page.setDefaultTimeout(process.env.CI ? 120000 : 60000);
page.on('pageerror', e => ok(false, 'erreur JS ' + e.message)); page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) ok(false, 'fichier manquant ' + r.url()); });
const click = async sel => { await page.waitForSelector(sel + ':not([disabled])'); await page.click(sel); };
try {
  // partie avec forêts et montagnes : il faut des arbres pour les essais plus bas (peu : le calcul les essaie tous)
  await page.goto(base + '?leger&notuto&seed=8'); await page.evaluate(() => { window.kenbuFast = true; });
  if (await page.isVisible('#aNew')) await click('#aNew');
  await click('#composer'); await click('#randClan'); await click('#toPlace'); await click('#autoPlace'); await click('#start');
  await page.waitForFunction(() => window.kenbu3d?.objets === 'ok' && window.kenbu3d.figurines === 'ok');
  // si l'adversaire commence, son pion marche : sur une machine lente, son fanion n'est plus là où on l'a mesuré
  const calme = () => page.waitForFunction(() => window.kenbuDebug.game.turn === 0 && window.kenbu3d.walkLeft() === 0); await calme();
  const f = await page.evaluate(() => { window.kenbu3d.renderNow(); return { f: window.kenbu3d.fanions3d(), n: window.kenbuDebug.game.units.length }; });
  ok(f.f.length === f.n && f.f.every(x => x.visible && x.echelle === 0.6), `un fanion par guerrier, figurines à moitié taille (${f.n})`);

  // clic sur la toile : choisit le pion ; et chaque toile est entière à l'écran
  const vue = await page.evaluate(() => { const b = window.kenbu3d, L = []; b.frame(); b.scene.updateMatrixWorld(true);
    b.pawns.forEach((e, id) => { const m = e.obj.getObjectByName('toile'), P = m.geometry.attributes.position, au = i => { const v = e.to.clone().set(P.getX(i), P.getY(i), P.getZ(i)); return b.toScreen(m.localToWorld(v)); };
      L.push({ id, moi: window.kenbuDebug.game.units.find(u => u.id === id).owner === 0, c: au((P.count - 1) / 2), coins: [au(0), au(8), au(P.count - 1)] }); }); return L; });
  ok(vue.every(v => v.coins.every(p => p.x > 0 && p.x < 1280 && p.y > 0 && p.y < 700)), 'toiles entières à l’écran');
  // un guerrier devant peut cacher une partie de la toile : ce qu'on en voit doit choisir son pion, et le reste, celui qui est devant
  const touche = await page.evaluate(L => L.map(v => { const [h, d, b] = v.coins, P = []; for (let i = 1; i < 8; i++) for (const k of [0.25, 0.5, 0.75]) P.push(window.kenbu3d.pick(h.x + (d.x - h.x) * k + (b.x - d.x) * i / 8, h.y + (d.y - h.y) * k + (b.y - d.y) * i / 8).unitId);
    return { part: P.filter(id => id === v.id).length / P.length, vide: P.filter(id => id === null).length / P.length }; }), vue);
  ok(touche.every(t => t.part > 0.2 && t.vide < 0.2), 'clic sur la toile = clic sur le pion ' + JSON.stringify(touche.map(t => [+t.part.toFixed(2), +t.vide.toFixed(2)])));
  const calls = await page.evaluate(() => { const g = window.kenbu3d.scene.getObjectByName('fanions'); return g.children.map(o => o.name).sort().join(); }); ok(calls === 'etoiles,hampes,toiles', 'tous les fanions dessinés en trois fois, quel que soit leur nombre (hampes, toiles, étoiles)');
  const mien = vue.find((v, i) => v.moi && touche[i].part > 0.9) || vue.find(v => v.moi); await page.mouse.click(mien.c.x, mien.c.y); ok(await page.evaluate(() => window.kenbuDebug.selected) === mien.id, 'pion choisi par son fanion');

  // attaque : personne n'est réduit, face à face de part et d'autre du bord
  const duel = await page.evaluate(() => { const b = window.kenbu3d, v = b.last, a = v.pawns.find(p => p.owner === 0), d = v.pawns.find(p => p.owner === 1);
    const pres = { ...a, q: d.q - 1, r: d.r }; const rest = v.pawns.filter(p => p !== a && !(p.q === pres.q && p.r === pres.r)); b.update({ ...v, pawns: [pres, ...rest] });
    b.update({ ...v, pawns: [{ ...pres, q: d.q, attacking: true, of: 2 }, ...rest.map(p => (p === d ? { ...d, slot: 1, of: 2 } : p))] });
    const A = b.pawns.get(a.id), D = b.pawns.get(d.id), r = { ecart: D.to.x - A.to.x, tailles: [A.obj.scale.x, D.obj.scale.x], face: [Math.sin(A.rest), Math.sin(D.rest)] }; b.update(v); return r; });
  ok(duel.ecart > 1.2 && duel.ecart < 2.2 && duel.tailles.every(t => t === 0.6) && duel.face[0] > 0.9 && duel.face[1] < -0.9, 'attaque : face à face au bord, sans rétrécir ' + JSON.stringify(duel));

  // arbres : transparent si, et seulement si, il cache un pion au joueur. Calcul refait ici sur les vraies facettes de chaque arbre, pion par
  // pion sur toutes les cases, caméra droite puis tournée (Hervé, 23/12/2026 : ceux qui cachaient restaient pleins, d'autres s'effaçaient pour rien)
  const arbre = await page.evaluate(() => { const b = window.kenbu3d, v = b.last, r = { total: b.arbres3d().total, seuls: 0, effaces: 0, manques: 0, inutiles: 0 };
    b.visible = false; // calcul seulement, sans dessiner chaque essai
    b.update({ ...v, pawns: [] }); b.frame(); r.seuls = b.arbres3d().effaces;
    const perce = (g, p, d) => { const a = g.getAttribute('position').array, ix = g.index?.array, n = ix ? ix.length : a.length / 3;
      for (let t = 0; t < n; t += 3) { const [i, j, k] = [0, 1, 2].map(q => (ix ? ix[t + q] : t + q) * 3), ux = a[j] - a[i], uy = a[j + 1] - a[i + 1], uz = a[j + 2] - a[i + 2], wx = a[k] - a[i], wy = a[k + 1] - a[i + 1], wz = a[k + 2] - a[i + 2];
        const hx = d.y * wz - d.z * wy, hy = d.z * wx - d.x * wz, hz = d.x * wy - d.y * wx, det = ux * hx + uy * hy + uz * hz; if (Math.abs(det) < 1e-12) continue;
        const sx = p.x - a[i], sy = p.y - a[i + 1], sz = p.z - a[i + 2], m = (sx * hx + sy * hy + sz * hz) / det; if (m < 0 || m > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (d.x * qx + d.y * qy + d.z * qz) / det; if (w < 0 || m + w > 1) continue;
        const l = (wx * qx + wy * qy + wz * qz) / det; if (l > 0 && l < 1) return true; } return false; };
    for (const tour of [0, 0.5]) { b.orbit(tour, 0);
      for (const c of v.cells) { b.update({ ...v, pawns: [] }); b.frame(); b.update({ ...v, pawns: [{ ...v.pawns[0], q: c.q, r: c.r, slot: 0, of: 1 }] }); b.frame(); const g = b.regard3d();
        for (const a of g.arbres) { const oeil = g.cam.clone().applyMatrix4(a.inv), part = Math.max(...g.pions[0].map(l => l.filter(p => { const o = p.clone().applyMatrix4(a.inv); return perce(a.geo, o, oeil.clone().sub(o)); }).length / l.length));
          r.effaces += a.efface; if (part >= 0.5 && !a.efface) r.manques++; if (part === 0 && a.efface) r.inutiles++; } } }
    b.visible = true; b.overview(); b.update(v); b.frame(); return r; });
  ok(arbre.total > 0 && arbre.seuls === 0 && arbre.effaces > 0 && arbre.manques === 0 && arbre.inutiles === 0, 'arbre transparent seulement s’il cache un pion ' + JSON.stringify(arbre));

  // un arbre effacé laisse vraiment voir ce qu'il y a derrière, même très touffu (Hervé, 23/12/2026 : les couches de feuilles s'ajoutaient)
  const reste = await page.evaluate(() => { const b = window.kenbu3d, v = b.last, r = []; b.orbit(0, 0);
    for (const c of v.cells) { if (r.length === 4) break; b.visible = false; b.update({ ...v, pawns: [{ ...v.pawns[0], q: c.q, r: c.r, slot: 0, of: 1 }] }); b.frame(); b.visible = true; if (b.arbres3d().effaces) r.push(+b.resteArbres().reste.toFixed(2)); }
    b.visible = true; b.overview(); b.update(v); b.frame(); return r; });
  ok(reste.length > 1 && reste.every(x => x > 0.05 && x < 0.4), 'arbre touffu bien transparent (part encore visible) ' + JSON.stringify(reste));

  // marche : la toile part derrière ; un clic mène à l'arrivée
  const but = await page.evaluate(() => { const d = window.kenbuDebug, g = d.game; for (const u of g.units.filter(u => u.owner === 0)) for (const c of d.S.reachable(g, u).values()) if (!c.attack && c.cost > 1 && Math.abs(c.r - u.r) < 2) { const p = window.kenbu3d.tapUnit(u.id); if (p) return { id: u.id, q: c.q, r: c.r, p }; } return null; });
  if (await page.evaluate(() => window.kenbuDebug.selected) !== but.id) await page.mouse.click(but.p.x, but.p.y);
  const cible = await page.evaluate(b => window.kenbu3d.tapCell(b.q, b.r), but);
  await page.evaluate(() => { window.kenbuFast = false; window.kenbu3d.walkSeen = []; }); await page.mouse.click(cible.x, cible.y);
  // sur une machine lente, on ralentit la marche pour laisser à la toile le temps de tourner
  const voile = await page.evaluate(async id => { const b = window.kenbu3d, e = b.pawns.get(id); if (!e.walk) return null; e.walk.step = 60000; b.visible = false; const t = performance.now(); while (performance.now() - t < 2500) { b.frame(); await new Promise(r => setTimeout(r, 16)); } b.visible = true;
    const [p, q] = e.walk.pts, l = Math.hypot(q.x - p.x, q.z - p.z), a = e.fan.angle(); return { derriere: -(Math.cos(a) * (q.x - p.x) - Math.sin(a) * (q.z - p.z)) / l, reste: b.walkLeft() }; }, but.id);
  ok(voile && voile.derriere > 0.95 && voile.reste > 5000, 'en marche, la toile flotte derrière le guerrier ' + JSON.stringify(voile));
  await page.mouse.click(640, 90); ok(await page.evaluate(() => window.kenbu3d.walkLeft()) === 0, 'un clic mène tout de suite le pion à l’arrivée');
  ok(await page.evaluate(b => { const u = window.kenbuDebug.game.units.find(u => u.id === b.id); return u.q === b.q && u.r === b.r; }, but), 'ce clic ne change rien au déplacement');
} catch (e) { ok(false, String(e).slice(0, 400)); }
await browser.close(); stop();
if (errors.length) { console.error(errors.length + ' échec(s)'); process.exit(1); }
console.log('étendards : tout est bon'); process.exit(0);
