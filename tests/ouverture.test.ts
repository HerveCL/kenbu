// Ouverture du jeu : phrases acceptées par Hervé (26/12/2026), chronologie calée sur la voix japonaise.
import { describe, expect, it } from 'vitest';
import { FIN, PHRASES, PLANS, planA, presence } from '../src/ui/ouverture';

/** Quand la voix japonaise dit chaque phrase (s), mesuré sur le film (recette : caler.py) ; la première ligne ne se dit pas. */
const VOIX: Record<number, [number, number]> = { 1: [5.6, 8.3], 2: [8.6, 10.8], 3: [11.1, 14.9], 4: [17.2, 25.6], 5: [27.3, 30.5], 6: [32.7, 40.3], 7: [41.5, 50.8] };

describe('ouverture', () => {
  it('garde les textes acceptés par Hervé', () => {
    expect(PHRASES.map(p => p.html.replace(/<img[^>]*>/, '').replace(/<br>/g, ' / ').replace(/<[^>]+>/g, '|'))).toEqual([
      'Japon, XVI|e| siècle.', 'Mon nom est Fujikawa Kamon.', 'Je dirige le clan Hishi.', 'Le shogun nous a confié la province de Mikawa.',
      'Chaque automne, je lui envoie une part de notre riz. / Cette année encore, elle est arrivée au jour dit.', 'Mes samouraïs ont passé l\'hiver au village.',
      'On a recousu le losange du clan sur leurs manches. / Tous ceux qui me servent le portent.',
      'La neige fond depuis trois jours. Des hommes en armes montent vers ma maison. / Je n\'ai invité personne.', '', '|Kenbu|La Guerre des clans']);
  });
  it('montre chaque phrase tant que la voix la dit', () => {
    for (const [i, [a, b]] of Object.entries(VOIX)) {
      const p = PHRASES[+i]; expect(p.a).toBeLessThanOrEqual(a);
      expect(presence(p, a + .8), `phrase ${i} lisible au début`).toBeGreaterThan(.9);
      expect(presence(p, b - .5), `phrase ${i} lisible jusqu'au bout`).toBeGreaterThan(.9);
    }
  });
  it('montre les trois phrases de la carte l\'une après l\'autre, puis ensemble', () => {
    const n = (t: number) => [1, 2, 3].filter(i => presence(PHRASES[i], t) > .5).length;
    expect([5, 7, 9.5, 13, 17].map(n)).toEqual([0, 1, 2, 3, 0]);
  });
  it('ne superpose jamais deux phrases, hors de la carte et du titre', () => {
    const pile = new Set([1, 2, 3]);
    for (let t = 0; t < FIN; t += .1) {
      const la = PHRASES.map((p, i) => ({ i, q: presence(p, t) })).filter(x => x.q > 0 && x.i < 8).map(x => x.i);
      if (la.length > 1) expect(la.every(i => pile.has(i)), `${t.toFixed(1)} s : ${la}`).toBe(true);
    }
    expect(presence(PHRASES[7], PHRASES[8].a)).toBe(0); // le titre arrive une fois la dernière phrase partie
  });
  it('images fixes : chaque phrase sur son image, sans fondu', () => {
    expect([4, 5, 6, 7, 8].map(i => planA(PHRASES[i].a + .1))).toEqual([1, 2, 3, 4, 5]); expect(planA(12)).toBe(0); expect(PLANS).toHaveLength(6);
    expect(presence(PHRASES[1], 5.41, true)).toBe(1); expect(presence(PHRASES[1], 15.7, true)).toBe(0);
  });
});
