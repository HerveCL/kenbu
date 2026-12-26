import { afterEach, describe, expect, it } from 'vitest';
import { commandes, incliner, lireCommandes, reglerCommandes, tourner, VITESSES, zoomer } from '../src/ui/commandes';
import { sonFige } from '../src/ui/son';

afterEach(() => reglerCommandes({ invX: false, invY: false, vitesse: 'normale' }));

describe('réglages de la caméra (menu Options)', () => {
  it('ne changent rien au départ', () => { expect([tourner(1), incliner(1), zoomer(1)]).toEqual([1, 1, 1]); });
  it('chaque axe s\'inverse seul, le zoom jamais', () => {
    reglerCommandes({ invX: true }); expect([tourner(1), incliner(1), zoomer(1)]).toEqual([-1, 1, 1]);
    reglerCommandes({ invX: false, invY: true }); expect([tourner(1), incliner(1), zoomer(1)]).toEqual([1, -1, 1]);
  });
  it('la vitesse s\'applique à tout', () => { reglerCommandes({ vitesse: 'rapide' }); expect([tourner(1), incliner(-1), zoomer(1)]).toEqual([VITESSES.rapide, -VITESSES.rapide, VITESSES.rapide]); });
  it('relit une sauvegarde, même abîmée', () => {
    lireCommandes('{"invX":true,"invY":"oui","vitesse":"toString","scenes":1}'); expect(commandes).toEqual({ invX: true, invY: false, vitesse: 'normale', scenes: true });
    lireCommandes('{"scenes":false}'); expect(commandes.scenes).toBe(false); commandes.scenes = true;
    lireCommandes('pas du json'); lireCommandes(null); expect(commandes.invX).toBe(true);
  });
});

describe('sortie de son figée (plus de son après une veille, Hervé, 22/12/2026)', () => {
  it('repart quand l\'horloge n\'avance plus ou que la sortie est arrêtée', () => {
    expect(sonFige('running', 4, 4)).toBe(true); expect(sonFige('interrupted', 4, 5)).toBe(true); expect(sonFige('running', 4, 4.6)).toBe(false);
  });
});
