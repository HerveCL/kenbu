// Figurines Meshy (1ʳᵉ déposée par Hervé le 18/12/2026) : fichier léger et préparé, mains trouvées, armes fabriquées par le code,
// arme cachée jamais montrée, figurine de l'autre clan en attendant la sienne, pion en bois pour un rang pas encore modélisé.
import { test } from 'vitest';
import assert from 'node:assert';
import { statSync, readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { prepareFig, pickFig, buildFigure, weaponGeo, WEAPON_3D_LEN, figKey, FIG_TYPES, CLAN_FIG, type BakedFig, type FigLib } from '../src/ui/figurines3d';
import { WEAPON_KEYS } from '../src/engine/board';

const files = readdirSync('src/assets/figurines').filter(f => f.endsWith('.json'));
const load = (k: string) => prepareFig(JSON.parse(readFileSync('src/assets/figurines/' + k + '.json', 'utf8')) as BakedFig);

test('figurines : fichiers légers (moins de 800 Ko + texture de 350 Ko), nommés <rang>-<clan>, 1 de haut, mains de chaque côté à hauteur des hanches', () => {
  assert.ok(files.includes('soldat-mitsuboshi.json'));
  assert.ok(!readdirSync('src/assets/figurines').some(f => f.endsWith('.glb')), 'aucun .glb : refusé à la mise en ligne');
  for (const f of files) {
    const k = f.replace('.json', ''), [type, clan] = k.split('-');
    assert.ok(FIG_TYPES.includes(type as never) && CLAN_FIG.includes(clan as never), k + ' : nom attendu <rang>-<clan>');
    // budget relevé le 18/12/2026 (Hervé : figurines trop floues) : ~32 000 facettes et vraie texture
    assert.ok(statSync('src/assets/figurines/' + f).size < 800_000, k + ' trop lourd');
    const d = JSON.parse(readFileSync('src/assets/figurines/' + f, 'utf8')) as BakedFig;
    assert.ok(d.uv && d.tex, k + ' : figurine texturée attendue');
    assert.ok(statSync('src/assets/figurines/' + k + '.webp').size < 350_000, k + ' : texture trop lourde');
    assert.ok(d.hands, k + ' : mains non trouvées');
    const fig = load(k); fig.geo.computeBoundingBox(); const bb = fig.geo.boundingBox!;
    assert.ok(fig.geo.index!.count / 3 > 25_000, k + ' : pas assez de détail (' + fig.geo.index!.count / 3 + ' facettes)');
    const uv = fig.geo.attributes.uv; let lo = 1, hi = 0; for (let i = 0; i < uv.count; i++) { lo = Math.min(lo, uv.getX(i), uv.getY(i)); hi = Math.max(hi, uv.getX(i), uv.getY(i)); }
    assert.ok(lo >= 0 && hi <= 1 && hi - lo > 0.5, k + ' : coordonnées de texture');
    // contour à l'encre : mêmes facettes que la figurine, sans valeur invalide (bug du 18/12/2026 : index oublié, normales NaN)
    assert.strictEqual(fig.outline.index!.count, fig.geo.index!.count, k + ' : contour');
    for (const a of [fig.outline.attributes.position.array, fig.outline.attributes.normal.array, fig.geo.attributes.normal.array]) assert.ok(a.every(Number.isFinite), k + ' : valeur invalide');
    assert.ok(Math.abs(bb.max.y - 1) < 0.02 && Math.abs(bb.min.y) < 0.02, k + ' : 1 de haut, pieds à y = 0');
    // face à +z : la main droite est du côté -x
    assert.ok(fig.hands.r.x < -0.1 && fig.hands.l.x > 0.1, k + ' : mains ' + JSON.stringify(fig.hands));
    for (const h of [fig.hands.r, fig.hands.l]) assert.ok(h.y > 0.3 && h.y < 0.6, k + ' : main trop haute ou trop basse ' + h.y);
  }
});

test('armes 3D : les cinq armes du jeu, à la bonne longueur, colorées', () => {
  assert.deepStrictEqual(Object.keys(WEAPON_3D_LEN).sort(), [...WEAPON_KEYS].sort());
  assert.ok(WEAPON_3D_LEN.wakizashi < WEAPON_3D_LEN.katana && WEAPON_3D_LEN.katana < WEAPON_3D_LEN.nodachi && WEAPON_3D_LEN.yumi > WEAPON_3D_LEN.nodachi && WEAPON_3D_LEN.kanabo === WEAPON_3D_LEN.katana, 'proportions des armes');
  // Hervé (18/12/2026) : armes trop grosses ; aucune plus longue que la figurine n'est haute
  for (const w of WEAPON_KEYS) assert.ok(WEAPON_3D_LEN[w] <= 0.9, w + ' trop longue');
  for (const w of WEAPON_KEYS) {
    const g = weaponGeo(w); g.computeBoundingBox(); const s = new THREE.Vector3(); g.boundingBox!.getSize(s);
    assert.ok(Math.abs(s.y - WEAPON_3D_LEN[w]) < 0.06, w + ' : longueur ' + s.y);
    assert.ok(g.attributes.color.count === g.attributes.position.count, w + ' : couleurs');
  }
});

test('figurine : socle avec les lignes de rang (?socle=oui), arme en main seulement si elle est connue', () => {
  const fig = load('soldat-mitsuboshi'), wood = new THREE.MeshStandardMaterial();
  const base = { type: 'soldat' as const, owner: 1 as const, radius: 0.4, lacquer: 0x3d5f8f, top: 0x3E4D62, wood, style: 'socle' as const };
  const shown = buildFigure(fig, { ...base, weapon: 'katana', lines: 1 }), hidden = buildFigure(fig, { ...base, lines: 1 });
  assert.strictEqual(shown.getObjectByName('arme')?.userData.weapon, 'katana');
  assert.ok(!hidden.getObjectByName('arme'), 'arme cachée montrée');
  // socle rond sous un fantassin, ovale sous un cavalier (le cheval dépasserait)
  assert.strictEqual(shown.getObjectByName('base')!.scale.z, 1);
  if (files.includes('cavalier-mitsuboshi.json')) assert.ok(buildFigure(load('cavalier-mitsuboshi'), { ...base, type: 'cavalier', lines: 2 }).getObjectByName('base')!.scale.z > 1.3, 'socle du cavalier pas allongé');
  // arme tenue perpendiculaire au corps, pointée devant (+z) ; réduite sur un cavalier (Hervé, 18/12/2026)
  const arme = shown.getObjectByName('arme')!, tip = new THREE.Vector3(0, 1, 0).applyEuler(arme.rotation);
  assert.ok(tip.z > 0.95, 'sabre pas pointé devant ' + JSON.stringify(tip));
  if (files.includes('cavalier-mitsuboshi.json')) assert.ok(buildFigure(load('cavalier-mitsuboshi'), { ...base, type: 'cavalier', weapon: 'katana', lines: 2 }).getObjectByName('arme')!.scale.x < 0.9, 'arme du cavalier pas réduite');
  for (const n of [1, 2, 3]) { let k = 0; buildFigure(fig, { ...base, lines: n }).traverse(o => { if (o.name === 'rang') k++; }); assert.strictEqual(k, n, 'lignes de rang'); }
});

test("arène : plus de rond de clan sous les figurines, une ombre douce commune aux deux camps (Hervé, 24/12/2026)", () => {
  const fig = load('soldat-mitsuboshi'), wood = new THREE.MeshStandardMaterial();
  const sol = (top: number, sansRond?: boolean) => buildFigure(fig, { type: 'soldat', owner: 1, radius: 0.4, lacquer: 0x3d5f8f, top, wood, lines: 1, sansRond }).getObjectByName('anneau') as THREE.Mesh;
  assert.ok(sol(0x3E4D62, true).userData.ombre && !sol(0x3E4D62).userData.ombre, 'le plateau garde son anneau, pas l\'arène');
  assert.strictEqual(sol(0x3E4D62, true).material, sol(0x8F4536, true).material);
  assert.notStrictEqual(sol(0x3E4D62).material, sol(0x8F4536).material);
});

test("figurine sans socle (choix d'Hervé le 18/12/2026) : pieds dans l'herbe sur l'anneau du clan, le même pour tous les rangs, ovale sous le cavalier", () => {
  const fig = load('soldat-mitsuboshi'), wood = new THREE.MeshStandardMaterial();
  const base = { type: 'soldat' as const, owner: 1 as const, radius: 0.4, lacquer: 0x3d5f8f, top: 0x3E4D62, wood };
  const g = buildFigure(fig, { ...base, weapon: 'katana', lines: 1 }); // sans réglage : sans socle
  assert.ok(!g.getObjectByName('socle') && !g.getObjectByName('base'), 'socle encore là');
  const ring = g.getObjectByName('anneau')!, corps = g.getObjectByName('corps')!;
  assert.ok(ring && ring.position.y < 0.012, 'anneau pas posé au sol');
  assert.ok(Math.abs(corps.position.y) < 1e-6, 'figurine pas posée au sol');
  assert.strictEqual(g.getObjectByName('arme')?.userData.weapon, 'katana');
  // plus de lignes de rang au pied du pion (Hervé, 21/12/2026) : même anneau pour tous les rangs d'un clan
  const mat = (n: number) => (buildFigure(fig, { ...base, lines: n }).getObjectByName('anneau') as THREE.Mesh).material;
  for (const n of [2, 3]) assert.strictEqual(mat(n), mat(1), 'anneau différent selon le rang');
  assert.strictEqual(ring.scale.z, 1);
  if (files.includes('cavalier-mitsuboshi.json')) assert.ok(buildFigure(load('cavalier-mitsuboshi'), { ...base, type: 'cavalier', lines: 2 }).getObjectByName('anneau')!.scale.z > 1.3, 'anneau du cavalier pas allongé');
});

test("figurine : celle de l'autre clan en attendant la sienne, aucune pour un rang pas encore modélisé (pion en bois)", () => {
  const lib: FigLib = { [figKey('soldat', 1)]: load('soldat-mitsuboshi') };
  assert.strictEqual(pickFig(lib, 'soldat', 1), lib['soldat-mitsuboshi']);
  assert.strictEqual(pickFig(lib, 'soldat', 0), lib['soldat-mitsuboshi']);
  assert.strictEqual(pickFig(lib, 'roi', 0), null);
  assert.strictEqual(pickFig(null, 'soldat', 0), null);
});

test('armes Meshy (18/12/2026) : les cinq, légères, à leur longueur de jeu, la main sur la poignée', async () => {
  const { prepareArme, WEAPON_GRIP } = await import('../src/ui/figurines3d');
  for (const w of WEAPON_KEYS) {
    const f = 'src/assets/armes3d/' + w + '.json';
    assert.ok(statSync(f).size < 150_000, w + ' trop lourde');
    const g = prepareArme(w, JSON.parse(readFileSync(f, 'utf8'))); g.computeBoundingBox(); const b = g.boundingBox!;
    assert.ok(Math.abs(b.max.y - b.min.y - WEAPON_3D_LEN[w]) < 0.01, w + ' : longueur');
    assert.ok(Math.abs(b.min.y + WEAPON_GRIP[w] * WEAPON_3D_LEN[w]) < 0.01, w + ' : la main (origine) doit être sur la poignée');
  }
});
