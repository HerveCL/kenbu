import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { COUP, IMPACT, SONS, coup, marcher, pas, vus, type Bruit } from '../src/ui/son';
import { WEAPON_KEYS } from '../src/engine/board';

const noms = () => vus.map(v => v.k), quand = (k: Bruit) => vus.filter(v => v.k === k);
describe('bruitages', () => {
  beforeEach(() => { vus.length = 0; vi.stubGlobal('window', {}); vi.stubGlobal('matchMedia', () => ({ matches: true })); });
  afterEach(() => vi.unstubAllGlobals());

  it('les extraits se suivent dans la bande sans se chevaucher, et la bande reste légère', () => {
    const l = Object.values(SONS).flat().sort((a, b) => a.t - b.t);
    l.slice(1).forEach((e, i) => expect(e.t, e.f).toBeGreaterThanOrEqual(l[i].t + l[i].d + 100));
    l.forEach(e => expect(e.pic, e.f).toBeLessThanOrEqual(e.d));
    expect(statSync('src/assets/sons/bruitages.mp3').size).toBeLessThan(1_500_000);
  });
  it('sons courts : 5 s au plus, 1,7 s au plus dans l\'arène, 0,6 s au plus pour un pas ou un bouton (Hervé : sons trop longs)', () => {
    for (const [k, v] of Object.entries(SONS)) for (const e of v) expect(e.d, e.f).toBeLessThanOrEqual(/^[DB]/.test(k) ? 600 : k[0] === 'A' ? 1700 : 5000);
  });
  it('tous les sons ont une licence CC0 notée', () => {
    expect(existsSync('tools/sons/licences.csv')).toBe(true);
    const lic = readFileSync('tools/sons/licences.csv', 'utf8').split('\n');
    readFileSync('tools/sons/recette.txt', 'utf8').split('\n').filter(l => l && l[0] !== '#').forEach(l => {
      const [k, id] = l.split('|').map(s => s.trim());
      // un son composé (tambours de guerre) : chacun des coups dont il est fait doit avoir sa licence
      const sources = id.startsWith('guerre-') ? [...readFileSync('tools/sons/guerre.py', 'utf8').matchAll(/lire\((\d+)/g)].map(m => m[1]) : [id];
      expect(sources.length, k).toBeGreaterThan(0);
      for (const n of sources) expect(lic.some(x => x.startsWith(k + ' ') && x.includes(';' + n + '.mp3') && x.includes('publicdomain/zero')), k + ' ' + n).toBe(true);
    });
  });
  it('le coup claque à l\'impact, et la voix du blessé vient après', () => {
    for (const w of WEAPON_KEYS) {
      vus.length = 0; coup(w, w !== 'yumi', 200, 1200, [{ type: 'soldat', mort: false, recule: true }]);
      const s = quand(w === 'yumi' ? 'A6' : COUP[w])[0]; expect(s.dans + s.pic, w).toBeGreaterThan(1050); expect(s.dans + s.pic, w).toBeLessThanOrEqual(1200);
      const i = quand(IMPACT[w])[0]; expect(i.dans + i.pic, w).toBe(1200); // l'armure sonne à l'impact exactement
      expect(quand('A14')[0].dans).toBeGreaterThan(1200); expect(noms()).not.toContain('A15');
    }
  });
  it('arc : corde tendue au début du geste, flèche avant l\'impact ; au contact, un coup de bois', () => {
    coup('yumi', false, 200, 1200, [{ type: 'soldat', mort: false, recule: false }]);
    expect(quand('A5')[0].dans).toBe(200); expect(quand('A6')).toHaveLength(1); expect(noms()).not.toContain('A7');
    vus.length = 0; coup('yumi', true, 200, 1200, [{ type: 'soldat', mort: false, recule: false }]);
    expect(noms()).toContain('A7'); expect(noms()).not.toContain('A5'); expect(noms()).not.toContain('A10');
  });
  it('kanabō : le pion glisse s\'il recule, cogne s\'il est bloqué ; un mort crie, un cavalier tué fait hennir son cheval', () => {
    coup('kanabo', true, 0, 800, [{ type: 'soldat', mort: false, recule: true }]); expect(noms()).toContain('A11'); expect(noms()).not.toContain('A12');
    vus.length = 0; coup('kanabo', true, 0, 800, [{ type: 'soldat', mort: false, recule: false }]); expect(noms()).toContain('A12');
    vus.length = 0; coup('katana', true, 0, 800, [{ type: 'soldat', mort: true, recule: false }]); expect(noms()).toEqual(expect.arrayContaining(['A15', 'A16'])); expect(noms()).not.toContain('A14');
    vus.length = 0; coup('katana', true, 0, 800, [{ type: 'cavalier', mort: true, recule: false }]); expect(noms()).toContain('A17'); expect(noms()).not.toContain('A15');
  });
  it('pas : le bruit suit le terrain de chaque case, deux pas par case à pied, une foulée à cheval', () => {
    expect(pas('riziere', 'cavalier')).toBe('D4'); expect(pas('plaine', 'cavalier')).toBe('D5'); expect(pas('bambou', 'soldat')).toBe('D3');
    marcher(['plaine', 'colline'], 'soldat', 560); expect(noms()).toEqual(['D1', 'D1', 'D2', 'D2']);
    vus.length = 0; marcher(['plaine', 'colline'], 'cavalier', 560); expect(vus.map(v => v.dans)).toEqual([0, 560]);
    vus.length = 0; marcher(['plaine'], 'roi', 560); expect(noms()).toContain('D7'); // l'armure du daimyō
  });
  it('deux coups de suite ne prennent pas le même extrait', () => {
    for (let i = 0; i < 20; i++) marcher(['plaine'], 'soldat', 560);
    vus.slice(1).forEach((v, i) => expect(v.f).not.toBe(vus[i].f));
  });
  it('impacts et morts variés (Hervé, 24/12/2026) : plusieurs sons par bruitage, jamais deux fois de suite le même, calés sur l\'impact', () => {
    for (const k of ['A8', 'A9', 'A10', 'A14', 'A15', 'A16', 'A17'] as const) expect(SONS[k].length, k).toBeGreaterThan(1);
    for (const w of ['katana', 'kanabo', 'yumi'] as const) for (const type of ['soldat', 'cavalier'] as const) {
      const joues = new Map<string, string[]>(); // assez de coups pour que chaque variante sorte, sans dépendre de la chance
      for (let i = 0; i < 600; i++) {
        vus.length = 0; coup(w, w !== 'yumi', 200, 1200, [{ type, mort: i % 2 === 0, recule: true }]);
        vus.forEach(v => joues.set(v.k, [...joues.get(v.k) || [], v.f]));
        quand(IMPACT[w]).forEach(v => expect(v.dans + v.pic, v.f).toBe(1200));
      }
      for (const k of [IMPACT[w], 'A14', type === 'cavalier' ? 'A17' : 'A15', 'A16'] as const) {
        const l = joues.get(k)!; expect(new Set(l).size, k).toBe(SONS[k].length); l.slice(1).forEach((f, i) => expect(f, k).not.toBe(l[i]));
      }
    }
  });
  it('aucun bruitage pour les renforts (retiré par Hervé, 24/12/2026)', () => { expect(Object.keys(SONS)).not.toContain('P4'); });
  it('écran trop petit et mode rapide des tests : aucun son', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false })); marcher(['plaine'], 'soldat', 560); expect(vus).toHaveLength(0);
    vi.stubGlobal('matchMedia', () => ({ matches: true })); vi.stubGlobal('window', { kenbuFast: true }); marcher(['plaine'], 'soldat', 560); expect(vus).toHaveLength(0);
  });
});
