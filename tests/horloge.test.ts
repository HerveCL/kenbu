import { afterEach, test } from 'vitest';
import assert from 'node:assert/strict';
import { cadence, maintenant, reglerCadence } from '../src/ui/horloge';

afterEach(() => reglerCadence(1, 0));

test('horloge des gestes : vitesse ×2 sans saut, puis retour au rythme normal (Hervé, 23/12/2026)', () => {
  const t0 = maintenant(1000);
  reglerCadence(2, 1000);
  assert.equal(cadence(), 2);
  assert.equal(maintenant(1000), t0); // un geste commencé continue d'où il en est
  assert.equal(maintenant(1500) - t0, 1000); // une demi-seconde réelle = une seconde de jeu
  reglerCadence(2, 1500); // rappelée à chaque dessin : ne change rien
  assert.equal(maintenant(1500) - t0, 1000);
  reglerCadence(1, 1500);
  assert.equal(maintenant(1700) - t0, 1200);
});
