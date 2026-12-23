import { test } from 'vitest';
import assert from 'node:assert';
import { existsSync } from 'node:fs';
import { onde, voileEnMarche } from '../src/ui/etendards3d';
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

test('étendards : une toile par clan et par rang, une écrue pour les objectifs', () => {
  for (const f of ['hishi-1', 'hishi-2', 'hishi-3', 'mitsuboshi-1', 'mitsuboshi-2', 'mitsuboshi-3', 'kurogane-1', 'kurogane-2', 'kurogane-3', 'yukishiro-1', 'yukishiro-2', 'yukishiro-3', 'ecru']) assert.ok(existsSync(`src/assets/etendards/${f}.webp`), f);
});

test('plateau : marche plus lente que dans l\'arène, dont le rythme ne change pas', () => assert.ok(PLATEAU_STEP_MS === 800 && STEP_MS === 560));
