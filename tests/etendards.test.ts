import { test } from 'vitest';
import assert from 'node:assert';
import { existsSync } from 'node:fs';
import { onde, voileEnMarche, ETOILES, COUL_ETOILES } from '../src/ui/etendards3d';
import { TYPE_KEYS } from '../src/engine/board';
import { PLATEAU_STEP_MS, STEP_MS } from '../src/ui/marche';

test('fanion : en marche, la toile part derrière le guerrier, comme une voile (Hervé, 23/12/2026)', () => {
  for (let i = 0; i < 12; i++) {
    const cap = i * Math.PI / 6, a = voileEnMarche(cap), toile = [Math.cos(a), -Math.sin(a)], marche = [Math.sin(cap), Math.cos(cap)];
    assert.ok(Math.abs(toile[0] * marche[0] + toile[1] * marche[1] + 1) < 1e-9, 'toile à l\'opposé de la marche');
  }
});

test('fanion : le bord de la hampe et le haut restent tenus, le bas du bord libre flotte sans se déchirer', () => {
  const w = 0.265;
  let max = 0;
  for (let t = 0; t < 12; t += 0.37) for (const elan of [0, 1]) for (let j = 0; j <= 10; j++) {
    const v = j / 10, [x0, y0, z0] = onde(0, v, t, w, elan);
    assert.ok(Math.abs(x0) + Math.abs(y0) + Math.abs(z0) < 1e-9, 'bord tenu par la hampe');
    const [x, , z] = onde(1, v, t, w, elan); max = Math.max(max, Math.abs(z));
    assert.ok(Math.hypot(x, z) < w * 1.2 && x > w * 0.8, 'toile ni étirée ni repliée');
    if (!j) assert.ok(Math.abs(z) < w * 0.1, 'haut tenu par la traverse');
  }
  assert.ok(max > w * 0.3, 'le vent se voit');
});

test('étendards : une toile par clan et par troupe (chevrons et sigle, Hervé, 25/12/2026), une écrue pour les objectifs', () => {
  for (const f of [...['hishi', 'mitsuboshi', 'kurogane', 'yukishiro', 'shiranami', 'akagiri', 'homura'].flatMap(c => TYPE_KEYS.map(t => `${c}-${t}`)), 'ecru']) assert.ok(existsSync(`src/assets/etendards/${f}.webp`), f);
});

test('plateau : marche plus lente que dans l\'arène, dont le rythme ne change pas', () => assert.ok(PLATEAU_STEP_MS === 800 && STEP_MS === 560));

test('étoiles de niveau : trois tiennent sur la toile, sous le sigle de la troupe et au-dessus de la bande de Yukishiro (Hervé, 24/12/2026)', () => {
  const large = 2 * ETOILES.pas + 2 * ETOILES.rayon * Math.cos(Math.PI / 10);
  assert.ok(large < 0.94, 'débordent de la toile : ' + large);
  const v = (ETOILES.de + ETOILES.a) / 48, r = ETOILES.rayon / 3.7; // hauteur sur la toile, 0 en haut
  assert.ok(v - r > 0.685 && v + r < 0.848, 'touchent le sigle ou la bande du bas');
  const bas = 0.01 / 3.7, deux = ETOILES.ligne / 2 / 3.7; assert.ok(v + bas - deux - r > 0.685 && v + bas + deux + r * Math.cos(Math.PI / 5) < 0.848, 'quatre étoiles deux par deux : touchent le sigle ou la bande du bas');
  assert.ok(ETOILES.rayon * 2 < (ETOILES.a - ETOILES.de) / 24 * 3.7, 'coupées par le bord de leur bande');
  const lum = (h: string) => [1, 3, 5].reduce((a, i, k) => a + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0);
  for (const [toile, c] of [['#8F4536', 0], ['#3E4D62', 0], ['#35312f', 0], ['#e4e4dc', 1], ['#33524f', 0], ['#553947', 0], ['#b57b43', 1]] as const) assert.ok(Math.abs(lum(toile) - lum(COUL_ETOILES[c])) > 90, 'illisibles en noir et blanc sur ' + toile);
});
