import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as M from '../src/engine/moments';
import * as R from '../src/engine/recit';
import { evenements, type Fait } from '../src/engine/chronique';
import { aFaire, cadreCarnet, onglets } from '../src/ui/carnet';
import { recitHtml } from '../src/ui/recit';
// Des lieux et un seul carnet (maquettes validées par Hervé, 29/12/2026)
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
const neuve = (seed = 5) => C.newCampaign({ seed, clan: CLAN, recit: true });
const dit = (c: C.Campaign) => aFaire(c).map(t => `${t.n} ${t.mot}`);

test('ce qu\'il reste à faire : des nombres sans noms, rien à zéro, accordés', () => {
  const c = neuve(), [a, b, d] = c.clan; c.koku = 0; expect(dit(c)).toEqual([]);
  a.wounds = ['cicatrice', 'convalescence']; expect(dit(c)).toEqual([]); // rien à y soigner
  a.wounds = ['bras']; expect(dit(c)).toEqual(['1 homme à soigner']); b.wounds = ['jambe']; expect(dit(c)).toEqual(['2 hommes à soigner']);
  a.wounds = []; b.wounds = []; c.clan = [a, b]; expect(dit(c)).toEqual(['1 place libre']); c.clan = [a, d]; expect(dit(c)).toEqual(['2 places libres']);
  c.clan = [a, b]; b.xp = 10; expect(dit(c)).toEqual(['1 place libre']); c.koku = C.PRICES.promotion; expect(dit(c)).toEqual(['1 place libre', '1 homme à promouvoir']);
});
test('taishō mort : une seule chose à faire, et elle est obligatoire', () => {
  const c = neuve(); c.clan = c.clan.filter(m => m.cid !== c.lord); c.clan[0].wounds = ['bras'];
  expect(aFaire(c)).toEqual([expect.objectContaining({ cle: 'taisho', n: 1, onglet: 'hommes', alerte: true })]);
});
test('trois onglets, sans aucun sceau dans le carnet ; « Les trois provinces » n\'ont que les hommes', () => {
  const c = neuve(); expect(onglets(c).map(o => o[1])).toEqual(['Les hommes', 'Les armes', 'La chronique du clan']); expect(onglets({ ...c, genre: 'provinces' })).toHaveLength(1);
  const h = cadreCarnet(c, 'armes', '', ''); expect(h).toMatch(/Les armes/); expect(h).not.toMatch(/class="[^"]*\bgo\b/);
});
test('une page d\'histoire se relit telle qu\'elle était, même quand la partie a changé, et la sauvegarde la garde', () => {
  let c = neuve(); c.recit = { vus: [], retirees: ['Hayate'], tues: 0 }; const avant = recitHtml(c, 'sceaux'); M.retenir(c, 'sceaux');
  c.recit.retirees.push('Homura'); c.clan = c.clan.slice(0, 1); c = JSON.parse(JSON.stringify(c));
  const m = M.moments(c); expect(m).toHaveLength(1); expect(m[0].vue!.retirees).toEqual(['Hayate']); expect(m[0].vue!.clan).toHaveLength(3); expect(recitHtml(M.revoir(c, m[0], 1538), 'sceaux')).toBe(avant); expect(c.recit!.retirees).toEqual(['Hayate', 'Homura']);
});
test('année commencée avant la mise à jour : les pages déjà tournées sont nommées, sans pouvoir être rouvertes ; rien aux trois provinces', () => {
  const c = neuve(); c.recit = { vus: ['ordre', 'rentrent', 'sceaux'] as R.Scene[], retirees: [], tues: 0 }; expect(M.moments(c).map(m => [m.scene, !!m.vue])).toEqual([['ordre', false], ['rentrent', false], ['sceaux', false]]);
  const p = { ...neuve(), genre: 'provinces' as const }; M.retenir(p, 'pont'); expect(p.moments).toBeUndefined();
});
test('l\'année en quelques lignes : dans l\'ordre, avec les morts, la signature, l\'otage et le fort ; une année sans histoire n\'en parle pas', () => {
  const F = (step: number, province: string, clan: string, x: Partial<Fait> = {}): Fait => ({ step, province, kind: 'bataille', clan, won: true, morts: [], blesses: 0, phrase: 'un1', ...x }) as Fait, vue = {} as M.Moment['vue'];
  const faits = [F(0, 'Mikawa', 'Hayate'), F(1, 'Suruga', 'Homura', { morts: [{ name: 'Goro', type: 'soldat', portrait: 1 }] }), { step: 2, province: 'Izu', kind: 'village', morts: [], blesses: 0, phrase: 'village' } as unknown as Fait, F(3, 'Kai', 'Akagiri', { won: false }), F(7, 'Ōmi', 'Kurogane', { kind: 'chateau' })];
  const l: M.Moment[] = [{ scene: 'ordre', apres: 0, vue }, { scene: 'rentrent', apres: 1, vue }, { scene: 'sceaux', apres: 1, vue }, { scene: 'heritier', apres: 2, clan: 'Homura', reponse: 'oui', otage: 'Yahei', vue }, { scene: 'pont', apres: 4, reponse: 'non', vue }], e = evenements(faits, l, true);
  expect(e.map(x => [x.titre, x.page])).toEqual([['L\'ordre', 0], [expect.stringMatching(/Mikawa/), undefined], ['L\'acte', 2], [expect.stringMatching(/Suruga/), undefined], ['Halte en Izu', undefined], [expect.stringMatching(/Kai/), undefined], ['Le pont', 4], [expect.stringMatching(/Ōmi/), undefined]]);
  expect(e[3].texte).toBe('Goro est mort. Le clan Homura retire sa signature. Yahei reste chez lui en otage.'); expect(e[5]).toMatchObject({ issue: 'defaite', texte: 'Le clan Akagiri garde sa signature.' }); expect(e[7].texte).toBe('Le clan Kurogane tenait le fort.');
  expect(evenements(faits, [], false).some(x => /signature/.test(x.texte))).toBe(false);
});
