import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import { estJeune, moments, rencontrer, TRESOR_BAS, USAGES, usage } from '../src/engine/usages';
// Usages du temps (Hervé, 26/12/2026) : une note par étape au plus, jamais deux fois dans la même partie, au moment où la chose arrive
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
const neuve = (seed = 5) => C.newCampaign({ seed, clan: CLAN });
/** Place le clan dans une province de ce genre, à cette étape. */
function aller(c: C.Campaign, kind: C.NodeKind, r?: 'victoire' | 'defaite') { const n = { ...c.nodes[0], id: 900 + c.path.length, kind }; c.nodes.push(n); c.path.push(n.id); if (r) c.results[n.id] = r; return c; }

test('huit notes courtes, chacune avec son titre et son signe', () => {
  expect(USAGES).toHaveLength(8); expect(new Set(USAGES.map(u => u.cle)).size).toBe(8); expect(new Set(USAGES.map(u => u.kanji)).size).toBe(8);
  for (const u of USAGES) { expect(u.texte.length, u.titre).toBeLessThanOrEqual(330); expect(u.texte).not.toMatch(/(^|[ '])(tu|ton|ta|tes|joueur)[ ,.]|’/i); expect(u.titre.length).toBeLessThan(32); }
});
test('chaque note vient quand la chose arrive', () => {
  const c = aller(neuve(), 'bataille'); expect(moments(c, 'arrivee')).toEqual(['coupes']); c.annee = 2; expect(moments(c, 'arrivee')).toEqual([]);
  c.annee = 1; aller(c, 'bataille', 'victoire'); expect(moments(c, 'arrivee')).toEqual(['sandales']); c.koku = 30; expect(moments(c, 'camp')).toEqual([]);
  expect(moments(c, 'bilan')).toEqual([]); expect(moments(c, 'bilan', { chef: true })).toEqual(['dents']); expect(moments(c, 'camp', { sabre: true })).toEqual(['lame']); expect(moments(c, 'camp', { jeune: true })).toEqual(['nom']);
  c.koku = TRESOR_BAS - 1; expect(moments(c, 'camp')).toEqual(['corde']); c.koku = 30; c.results[c.path[1]] = 'defaite'; expect(moments(c, 'camp')).toEqual(['corde']);
  c.clan = c.clan.filter(m => m.type !== 'cavalier'); expect(moments(c, 'arrivee')).toEqual([]);
  for (const k of ['village', 'sanctuaire'] as const) { aller(c, k); expect(moments(c, 'arrivee')).toEqual(['porte']); c.koku = 0; expect(moments(c, 'camp')).toEqual([]); }
  expect(moments(c, 'carnet')).toEqual(['lettre']);
});
test('une seule note par étape, la même tant qu\'on y reste, et jamais deux fois', () => {
  const c = aller(neuve(), 'bataille'); expect(rencontrer(c, 'arrivee')).toBe(usage('coupes')); expect(rencontrer(c, 'arrivee')).toBe(usage('coupes'));
  expect(rencontrer(c, 'bilan', { chef: true })).toBeNull(); expect(rencontrer(c, 'camp', { sabre: true })).toBeNull();
  aller(c, 'bataille', 'defaite'); expect(rencontrer(c, 'arrivee')?.cle).toBe('sandales'); expect(rencontrer(c, 'camp')).toBeNull();
  aller(c, 'bataille', 'defaite'); expect(rencontrer(c, 'arrivee')).toBeNull(); expect(rencontrer(c, 'bilan')).toBeNull(); expect(rencontrer(c, 'camp')?.cle).toBe('corde');
  const d = JSON.parse(JSON.stringify(c)) as C.Campaign; expect(rencontrer(d, 'camp')?.cle).toBe('corde'); // la partie reprise retrouve la même
  aller(d, 'bataille', 'defaite'); expect(rencontrer(d, 'camp')).toBeNull(); expect(rencontrer(d, 'camp', { sabre: true })?.cle).toBe('lame'); // l'étape encore libre accueille ce qui vient d'arriver
  expect(d.usages!.map(v => v.cle)).toEqual(['coupes', 'sandales', 'corde', 'lame']);
});
test('en jouant une année entière, les notes arrivent peu à peu et ne se répètent pas', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const c = neuve(seed), vues: string[] = [];
    for (let k = 0; k < C.STEPS && C.choices(c).length; k++) {
      const g = C.enter(c, C.choices(c)[0].id), ici = new Set<string>(), voir = (...a: Parameters<typeof rencontrer>) => { const u = rencontrer(...a); if (u) ici.add(u.cle); };
      voir(c, 'arrivee'); if (g) { voir(c, 'bilan', { chef: true }); g.winner = 0; const o = C.outcome(c, g, []); o.members = JSON.parse(JSON.stringify(c.clan)); o.dead = []; o.lordDead = false; C.accept(c, o); }
      if (!c.hiver) voir(c, 'camp'); expect(ici.size).toBeLessThanOrEqual(1); vues.push(...ici);
    }
    const u = rencontrer(c, 'carnet'); expect(u?.cle).toBe('lettre'); expect(new Set(vues).size).toBe(vues.length); expect(vues[0]).toBe('coupes'); expect(vues.length).toBeGreaterThanOrEqual(3);
  }
});
test('un vétéran à cheveux blancs n\'amène pas la note sur l\'âge adulte', () => {
  expect([0, 3, 14, 17].map(portrait => estJeune({ type: 'soldat', portrait }))).toEqual([true, false, true, false]); expect(estJeune({ type: 'cavalier', portrait: 0 })).toBe(false);
});
