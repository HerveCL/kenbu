import { expect, test } from 'vitest';
import * as A from '../src/engine/annees';
import * as C from '../src/engine/campaign';
import { type Chronique, type Fait, PHRASES, anReel, choisirPhrase, clore, resume, mortsDe, texteFait, texteFin, titres } from '../src/engine/chronique';
import type { ClanEntry } from '../src/engine/board';

const clan: ClanEntry[] = [{ type: 'roi', weapon: 'katana', name: 'Danjo', portrait: 0 }, { type: 'cavalier', weapon: 'katana', name: 'Zenbei', portrait: 1 }, { type: 'soldat', weapon: 'katana', name: 'Goro', portrait: 3 }] as ClanEntry[];
type Issue = Partial<ReturnType<typeof C.outcome>>;
/** Livre la prochaine bataille avec l'issue voulue ; s'arrête aux haltes. */
function etape(c: C.Campaign, x: Issue = {}) {
  const n = C.choices(c)[0], g = C.enter(c, n.id); if (!g) return;
  const morts = new Set((x.dead || []).map(d => d.name));
  C.accept(c, { won: true, goal: false, koku: 10, recolte: 0, kills: 3, kits: 2, porteurs: [], wounded: [], dead: [], lordDead: false, canRetry: false, members: c.clan.filter(m => !morts.has(m.name)), ...x } as ReturnType<typeof C.outcome>);
}
const annee = (seed: number, fin: Issue = {}) => { const c = C.newCampaign({ seed, clan }); while (c.step < C.stepsOf(c) - 1) etape(c); etape(c, fin); return c; };
const fait = (x: Partial<Fait>): Fait => ({ step: 2, province: 'Izu', kind: 'bataille', clan: 'Homura', won: true, morts: [], blesses: 0, ...x });
const goro = { name: 'Goro', type: 'soldat' as const, portrait: 3 }, genta = { name: 'Genta', type: 'soldat' as const, portrait: 4 };

test('une année entière : huit faits, jamais deux fois la même phrase, rangés avant l\'hiver', () => {
  for (let seed = 1; seed < 40; seed++) {
    const c = annee(seed), a = c.chroniques![0], p = a.faits.map(f => f.phrase).filter(Boolean);
    expect(a.faits.map(f => f.step)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]); expect(new Set(p).size).toBe(p.length);
    expect(a.faits.every(f => !texteFait(f).includes('undefined'))).toBe(true);
    expect([a.an, a.gagnee, a.partis, a.rentres]).toEqual([1538, true, 3, 3]); expect(c.chronique).toBeUndefined(); expect(c.hiver).toBeTruthy();
  }
});
test('le printemps efface la route, pas la chronique ; une année perdue avance aussi le calendrier', () => {
  const c = C.newCampaign({ seed: 5, clan }); expect(anReel(c)).toBe(1538);
  while (!c.hiver) etape(c, c.step === 7 ? { won: false } : {});
  expect(anReel(c)).toBe(1538); expect(texteFin(c.chroniques![0])).toMatch(/a tenu/);
  if (c.hiver.adieu) A.repondre(c, 'non'); A.partir(c);
  expect(c.path).toEqual([]); expect(anReel(c)).toBe(1539); expect(c.annee).toBe(1);
  etape(c); expect(c.chronique).toHaveLength(1); expect(c.chroniques).toHaveLength(1);
});
test('les morts passent avant le reste, le taishō avant tous', () => {
  const dit = (f: Fait, dites: string[] = []) => choisirPhrase(f, dites, () => 0)!;
  expect(dit(fait({ morts: [goro], chef: 'Genba', heros: 'Zenbei' }))).toBe('un1');
  expect(dit(fait({ morts: [goro, genta] }))).toBe('des1');
  expect(texteFait(fait({ morts: [goro, genta], phrase: 'des1' }))).toBe('La bataille est gagnée. Goro et Genta ne sont pas rentrés.');
  expect(dit(fait({ won: false, taisho: 'Danjo', morts: [goro] }))).toBe('taisho');
  expect(texteFait(fait({ won: false, morts: [goro], phrase: 'perdue2' }))).toBe('Nous avons quitté Izu de nuit, sans allumer de feux. Goro est resté là-bas.');
  expect(texteFait(fait({ blesses: 2, phrase: 'tous3' }))).toBe('La route d\'Izu est ouverte. Les blessés suivront dans les chariots.');
  expect(dit(fait({ goal: 'col', chef: 'Genba' }))).toBe('col');
  // sans homme mort, jamais une phrase de deuil ; à court de phrases, rien
  expect(choisirPhrase(fait({ kind: 'village', won: undefined }), ['village'], () => 0)).toBeUndefined();
});
test('ce qui serait faux n\'est pas écrit : plus personne pour relever le taishō, un héros mort, le fort quitté de nuit', () => {
  expect(texteFait(fait({ taisho: 'Danjo', fin: true, phrase: 'taisho' }))).not.toMatch(/autre/);
  for (const k of ['perdue2', 'tous3', 'un1']) expect(PHRASES[k].quand(fait({ kind: 'chateau', step: 7, fin: true, won: k !== 'perdue2', morts: k === 'un1' ? [goro] : [], blesses: 3 }))).toBe(false);
  const c = C.newCampaign({ seed: 3, clan }); C.enter(c, C.choices(c)[0].id); c.current!.coup = { nous: true, heros: 'Goro' };
  C.accept(c, { won: true, goal: false, koku: 0, recolte: 0, kills: 0, kits: 0, porteurs: [], wounded: [], dead: [{ name: 'Goro', type: 'soldat' }], lordDead: false, canRetry: false, members: c.clan.filter(m => m.name !== 'Goro') });
  expect(c.chronique![0]).toMatchObject({ image: true, morts: [{ name: 'Goro' }] }); expect(c.chronique![0].heros).toBeUndefined();
});
test('le résumé s\'accorde', () => {
  const a = (g: number, p: number, partis: number, rentres: number) => ({ an: 1538, gagnee: true, partis, rentres, armes: [], faits: [...Array(g).fill(fait({})), ...Array(p).fill(fait({ won: false })), fait({ kind: 'village', won: undefined })] }) as Chronique;
  expect(resume(a(7, 1, 6, 4))).toEqual(['Sept batailles gagnées, une perdue.', 'Six hommes partis, quatre rentrés.']);
  expect(resume(a(1, 2, 3, 0))).toEqual(['Une bataille gagnée, deux perdues.', 'Trois hommes partis, aucun rentré.']);
  expect(resume(a(0, 1, 1, 1))).toEqual(['Une bataille perdue.', 'Un homme parti, un rentré.']); expect(resume(a(8, 0, 4, 4))[1]).toBe('Quatre hommes partis, tous rentrés.');
  expect(resume({ ...a(6, 0, 4, 3), otages: 1 })[1]).toBe('Quatre hommes partis, trois rentrés, un laissé en otage.');
  expect(resume({ ...a(6, 0, 5, 3), otages: 2 })[1]).toBe('Cinq hommes partis, trois rentrés, deux laissés en otage.');
});
test('un otage n\'est pas « rentré », un blessé renvoyé à Mikawa l\'est, un homme resté au village n\'est pas parti (Hervé, 28/12/2026)', () => {
  const c = C.newCampaign({ seed: 3, clan }), [x, y] = c.clan.filter(m => m.cid !== c.lord), n = c.clan.length;
  c.clan = c.clan.filter(m => m === x || m.cid === c.lord); c.clan.push({ ...x, cid: 80 }); c.village = [{ ...y, otage: true }, { ...y, cid: 81, repos: true }, { ...y, cid: 82 }];
  expect(n).toBeGreaterThan(2); clore(c, true); const a = c.chroniques![0]; expect([a.partis, a.rentres, a.otages]).toEqual([5, 4, 1]);
});
test('les armes de l\'année : la plus belle d\'abord, deux au plus, celle du chef tué avec sa province', () => {
  const c = annee(8, { prise: { name: 'Genba', type: 'roi', weapon: 'nodachi' } }), a = c.chroniques![0].armes;
  expect(a.length).toBe(2); expect(a[0].qualite).toBe('renom'); expect(a[1].porteurs.at(-1)!.fin).toMatchObject({ quoi: 'pris', province: 'Ōmi' });
});
test('une campagne commencée avant la chronique garde ce qu\'on sait de son année ; « Les trois provinces » n\'en ont pas', () => {
  const c = C.newCampaign({ seed: 11, clan }); etape(c); etape(c, { dead: [goro] }); etape(c); delete c.chronique; delete c.cle; C.repair(c);
  expect(c.chronique).toHaveLength(3); expect(c.chronique![1].morts.map(m => m.name)).toEqual(c.memorial.map(m => m.name)); expect(c.cle).toBe(11);
  const p = C.newCampaign({ seed: 2, clan, genre: 'provinces' }); etape(p); expect(p.chronique).toBeUndefined(); expect(() => clore(p, true)).not.toThrow();
});
test('chaque titre dit ce qui s\'est passé, puis « le clan … » ou la province', () => {
  expect(titres(fait({}))).toEqual(['Bataille en Izu', 'contre le clan Homura']);
  expect(titres(fait({ goal: 'col' }))[0]).toBe('Col tenu en Izu'); expect(titres(fait({ goal: 'escorte' }))[0]).toBe('Escorte réussie en Izu'); expect(titres(fait({ kind: 'elite' }))[0]).toBe('Camp pris en Izu');
  expect(titres(fait({ won: false, kind: 'elite' }))[0]).toBe('Bataille perdue en Izu');
  expect(titres(fait({ kind: 'village', won: undefined }))).toEqual(['Halte dans un village', 'en Izu']); expect(titres(fait({ kind: 'sanctuaire', won: undefined }))).toEqual(['Halte au sanctuaire', 'en Izu']);
  expect(titres(fait({ kind: 'chateau', province: 'Ōmi', clan: 'Kurogane' }))).toEqual(['Prise du fort d\'Ōmi', 'tenu par le clan Kurogane']); expect(titres(fait({ kind: 'chateau', province: 'Ōmi', won: false }))[0]).toBe('Échec au fort d\'Ōmi');
});
test('chaque homme parti est rangé une seule fois : rentré, blessé rentré plus tôt, otage ou mort', () => {
  const c = C.newCampaign({ seed: 5, clan }), noms = (l: { name: string }[]) => l.map(m => m.name); etape(c, { dead: [goro] }); while (c.step < C.stepsOf(c) - 1) etape(c);
  const m = c.clan.find(x => x.name === 'Zenbei')!; c.village = [{ ...m, cid: 90, name: 'Yahei', otage: true }, { ...m, cid: 91, name: 'Sakon', repos: true }, { ...m, cid: 92, name: 'Resté' }];
  (c.embuscades ||= []).push({ step: 3, bande: 'nobushi', won: true, morts: [genta] }); etape(c); const a = c.chroniques![0], h = a.hommes!;
  expect([noms(h.rentres), noms(h.blesses), noms(h.otages), noms(h.morts)]).toEqual([['Danjo', 'Zenbei'], ['Sakon'], ['Yahei'], ['Goro', 'Genta']]);
  expect(h.rentres.length + h.blesses.length + h.otages.length + h.morts.length).toBe(a.partis); expect(h.morts.every(x => x.province)).toBe(true);
  // une chronique écrite avant ce jour ne connaît que ses morts
  delete a.hommes; expect(mortsDe(a)).toMatchObject([{ name: 'Goro', province: 'Mikawa' }]);
});
