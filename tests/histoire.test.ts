// Histoire de la campagne « Le père trahi » (choix d'Hervé le 22/12/2026) : l'enquête se tient, le traître n'est nommé qu'à la fin.
import { describe, expect, it } from 'vitest';
import { type Campaign, newCampaign, stepsOf } from '../src/engine/campaign';
import { SUSPECTS, SUSPECT_KEYS, enquete, epilogue, indiceEtape, intrigue, prologue } from '../src/engine/histoire';
import ancienne from './fixtures/campagne-ancienne-carte.json';

const CLAN = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'katana' }] as const;
const camp = (seed: number) => newCampaign({ seed, clan: CLAN.map(e => ({ ...e })) });
/** Campagne arrivée devant le château, par un chemin quelconque. */
const auBout = (c: Campaign) => { c.path = Array.from({ length: stepsOf(c) - 1 }, (_, s) => c.nodes.find(n => n.step === s)!.id); return c; };

describe('histoire de la campagne', () => {
  it('chacun des trois suspects peut être le traître, et l\'innocenté n\'est jamais lui', () => {
    const vus = new Map<string, number>();
    for (let s = 1; s <= 300; s++) {
      const i = intrigue({ seed: s });
      expect(i.innocent).not.toBe(i.traitre);
      expect(intrigue({ seed: s })).toEqual(i);
      vus.set(i.traitre, (vus.get(i.traitre) || 0) + 1);
    }
    SUSPECT_KEYS.forEach(k => expect(vus.get(k)! / 300, k).toBeGreaterThan(0.2));
  });
  it('un indice différent à chaque province du milieu, aucun à la 1re bataille ni au château', () => {
    for (let s = 1; s <= 40; s++) {
      const c = camp(s), last = stepsOf(c) - 1, t = Array.from({ length: last - 1 }, (_, i) => indiceEtape(c, i + 1));
      expect(indiceEtape(c, 0)).toBeNull();
      expect(indiceEtape(c, last)).toBeNull();
      expect(t.every(Boolean)).toBe(true);
      expect(new Set(t).size).toBe(t.length);
    }
  });
  it('les indices suffisent à deviner, sans jamais nommer le traître avant la fin', () => {
    for (const c of [...Array.from({ length: 40 }, (_, i) => camp(i + 1)), JSON.parse(JSON.stringify(ancienne)) as Campaign]) {
      auBout(c);
      const { traitre } = intrigue(c), e = enquete(c), textes = e.indices.map(i => i.texte);
      expect(textes).toContain(SUSPECTS[traitre].trace);
      expect(e.suspects.filter(s => s.innocente).length).toBe(1);
      expect(e.suspects.find(s => s.key === traitre)!.innocente).toBe(false);
      expect([...prologue(c), ...textes].join(' ')).not.toContain(SUSPECTS[traitre].aveu);
      expect(textes.filter(t => t.includes(SUSPECTS[traitre].name)).length).toBe(1); // seulement dans la liste des trois noms
    }
  });
  it('au départ on ne sait rien ; le nom n\'est donné que si le château est pris', () => {
    const c = camp(7);
    expect(enquete(c)).toEqual({ indices: [], suspects: [] });
    c.status = 'perdue';
    SUSPECT_KEYS.forEach(k => expect(epilogue(c)).not.toContain(SUSPECTS[k].name));
    c.status = 'gagnee';
    expect(epilogue(c)).toContain(SUSPECTS[intrigue(c).traitre].name);
  });
});
