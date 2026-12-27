import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as C from '../src/engine/campaign';
import type { ClanEntry, Game } from '../src/engine/board';
import { CAMP_KEY, cle, effacerCampagne, garderCampagne, lireCampagne, min, parties, placeLibre, PLACES, PROV_KEY, quand, resumeBataille, resumeCampagne } from '../src/ui/parties';

const mem = new Map<string, string>();
beforeEach(() => { mem.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } }); });
const clan: ClanEntry[] = [{ type: 'roi', weapon: 'katana', name: 'Danjo', portrait: 1 }, { type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }];
const neuve = (seed: number, o: Partial<Parameters<typeof C.newCampaign>[0]> = {}) => C.newCampaign({ seed, clan, ...o });

describe('les parties gardées (règles d\'Hervé, 27/12/2026)', () => {
  it('reprend telle quelle la campagne commencée avant, sans date', () => {
    const c = neuve(7); mem.set('kenbu.campagne.v1', JSON.stringify(c));
    expect(CAMP_KEY).toBe('kenbu.campagne.v1'); expect(PROV_KEY).toBe('kenbu.provinces.v1');
    expect(parties().map(p => [p.place, p.c.seed])).toEqual([[0, 7]]); expect(quand(parties()[0].c.date)).toBe(''); expect(placeLibre()).toBe(1);
  });
  it('trois par jeu, chacun chez soi, la dernière jouée d\'abord', () => {
    vi.useFakeTimers();
    [1, 2, 3].forEach(k => { vi.setSystemTime(k * 1000); garderCampagne(neuve(k), placeLibre()!); });
    expect(PLACES).toBe(3); expect(parties().map(p => p.c.seed)).toEqual([3, 2, 1]); expect(placeLibre()).toBeNull();
    expect(parties('provinces')).toEqual([]); expect(placeLibre('provinces')).toBe(0);
    vi.setSystemTime(9000); garderCampagne(lireCampagne(undefined, 0)!, 0); expect(parties().map(p => p.c.seed)).toEqual([1, 3, 2]);
    effacerCampagne(undefined, 1); expect(parties().map(p => p.c.seed)).toEqual([1, 3]); expect(placeLibre()).toBe(1); vi.useRealTimers();
  });
  it('une sauvegarde illisible n\'est ni montrée, ni écrasée tant qu\'il reste une place vide', () => {
    mem.set(cle(undefined, 0), 'abîmée'); garderCampagne(neuve(2), 1);
    expect(parties().map(p => p.place)).toEqual([1]); expect(placeLibre()).toBe(2); expect(mem.get(CAMP_KEY)).toBe('abîmée');
    garderCampagne(neuve(3), 2); expect(placeLibre()).toBe(0);
  });
});

describe('les mots de l\'accueil', () => {
  it('campagne : saison, année, étape, province et qui mène', () => {
    const c = neuve(4); expect(resumeCampagne(c)).toMatchObject({ titre: 'Printemps 1538, étape 1 sur 8', detail: 'En Mikawa. Danjo mène deux hommes.', chef: { name: 'Danjo' } });
    const n = c.nodes.find(x => x.step === 2)!; c.step = 3; c.path = [n.id]; c.mode = 'honneur'; c.annee = 2; c.annees = [{ annee: 1, gagnee: true, rival: 'Kurogane' }];
    expect(resumeCampagne(c)).toMatchObject({ titre: 'Été 1539, étape 4 sur 8', detail: `Deuxième année. En ${n.province}. Danjo mène deux hommes. Mode Honneur.` });
    c.step = 8; expect(resumeCampagne(c).titre).toBe('Hiver 1539, étape 8 sur 8');
    c.clan = c.clan.filter(m => m.cid !== c.lord); expect(resumeCampagne(c)).toMatchObject({ detail: expect.stringContaining('un homme est à nommer'), chef: { type: 'soldat' } });
    c.clan = [{ ...neuve(4).clan[0] }]; expect(resumeCampagne(c).detail).toContain('Danjo est seul.');
  });
  it('trois provinces : ce qui est pris', () => {
    const c = neuve(4, { genre: 'provinces' }); expect(resumeCampagne(c)).toMatchObject({ titre: 'Aucune province prise', detail: 'Danjo mène deux hommes.' });
    c.results[c.nodes[0].id] = 'victoire'; expect(resumeCampagne(c)).toMatchObject({ titre: 'Une province prise sur trois', detail: `${c.nodes[0].province} est à toi. Danjo mène deux hommes.` });
    c.results[c.nodes[1].id] = 'victoire'; expect(resumeCampagne(c).titre).toBe('Deux provinces prises sur trois');
  });
  it('bataille rapide et dates', () => {
    const u = (owner: number, type: string) => ({ owner, type }), g = { turnCount: 10, clan: 'Kurogane', units: [u(0, 'soldat'), u(0, 'roi'), u(1, 'soldat')] } as unknown as Game;
    expect(resumeBataille(g)).toMatchObject({ titre: 'Tour 6, deux hommes contre un', detail: 'Contre le clan Kurogane.', chef: { type: 'roi' } });
    const t = (...a: [number, number, number, number, number]) => new Date(...a).getTime(), m = t(2027, 0, 1, 9, 30);
    expect(quand(t(2027, 0, 1, 8, 5), m)).toBe('aujourd\'hui, 8 h 05'); expect(quand(t(2026, 11, 31, 21, 40), m)).toBe('hier, 21 h 40'); expect(quand(t(2026, 11, 24, 9, 0), m)).toBe('24 décembre 2026'); expect(quand(t(2027, 0, 1, 9, 0), t(2027, 4, 2, 0, 0))).toBe('1er janvier');
    expect(min('Été 1538')).toBe('été 1538');
  });
});
