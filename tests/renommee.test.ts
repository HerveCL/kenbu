import { expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as A from '../src/engine/annees';
import * as N from '../src/engine/renommee';
import * as R from '../src/engine/recit';
import { jaugeRenommee } from '../src/ui/affaires';
import { recitHtml } from '../src/ui/recit';
import { chroniqueCarnet } from '../src/ui/enjeu';
// La renommée du clan (jauge, effets, événements et textes acceptés par Hervé, 29 et 30/12/2026)
const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
const neuve = (seed = 5, recit = true) => C.newCampaign({ seed, clan: CLAN, recit });
const camp = (step: number, an = 1, recit = true) => { const c = neuve(5, recit); c.annee = an; c.step = step; c.path = [c.nodes[0].id]; c.results[c.path[0]] = 'victoire'; c.koku = 30; if (c.recit) c.recit.vus = ['ordre', 'rentrent', 'sceaux', 'lettres', 'rendues', 'comptes', 'insigne']; return c; };
/** Livre la première bataille ; `chef` : le chef d'en face tombe. */
function bataille(c: C.Campaign, gagnee: boolean, plus: Partial<C.Outcome> = {}) {
  if (!c.current) C.enter(c, C.choices(c).find(n => C.isFight(n.kind))!.id);
  const g = C.battle(c); g.winner = gagnee ? 0 : 1; const o = C.outcome(c, g, []); o.members = JSON.parse(JSON.stringify(c.clan)); o.dead = []; o.wounded = []; o.lordDead = false; Object.assign(o, plus); C.accept(c, o); return o;
}

test('la jauge part de 5, reste entre 0 et 10, et change de niveau à 4 et à 7', () => {
  const c = neuve(); expect([N.renommee(c), N.niveau(c)]).toEqual([5, 'moyenne']);
  for (const [r, n] of [[0, 'mauvaise'], [3, 'mauvaise'], [4, 'moyenne'], [6, 'moyenne'], [7, 'bonne'], [10, 'bonne']] as const) { c.renommee = r; expect(N.niveau(c)).toBe(n); expect(jaugeRenommee(c).match(/class="plein"/g)?.length || 0).toBe(r); }
  N.bouger(c, 5); expect(N.renommee(c)).toBe(10); N.bouger(c, -20); expect(N.renommee(c)).toBe(0);
});
test('une victoire la monte de 1, une défaite la baisse de 1', () => {
  const v = neuve(), d = neuve(); bataille(v, true); bataille(d, false); expect([N.renommee(v), N.renommee(d)]).toEqual([6, 4]);
});
test('elle change des prix, jamais la force au combat : soin 10, 8 ou 7 koku, recrue 2 de plus quand elle est mauvaise', () => {
  const prix = (r: number) => { const c = camp(3); c.renommee = r; return [C.healPrice(c), C.prixRecrue(c, 'soldat'), C.prixRecrue(c, 'hatamoto')]; };
  expect([prix(2), prix(5), prix(8)]).toEqual([[10, 7, 12], [8, 5, 10], [7, 5, 10]]);
  const c = camp(3); c.renommee = 2; C.recruit(c, 'soldat', 'katana'); expect(c.koku).toBe(23);
  const levee = (r: number) => { const x = camp(3); x.renommee = r; const n = x.nodes.find(y => y.step === 3 && C.isFight(y.kind)) || x.nodes[0]; return [C.nextCap(x), C.leveeEnnemie(x, n)]; }; expect(levee(0)).toEqual(levee(10));
});
test('« Les trois provinces » n\'ont pas de renommée', () => {
  const c = C.newCampaign({ seed: 5, clan: CLAN, genre: 'provinces' }); c.renommee = 0; expect([C.healPrice(c), C.prixRecrue(c, 'soldat'), jaugeRenommee(c)]).toEqual([8, 5, '']);
});
test('chaque printemps, elle revient de 2 vers 5 ; bonne, un prétendant de l\'hiver a déjà une étoile, jamais le taishō', () => {
  for (const [r, apres] of [[10, 8], [7, 5], [6, 5], [5, 5], [4, 5], [1, 3], [0, 2]]) { const c = neuve(); c.renommee = r; N.oublier(c); expect(N.renommee(c)).toBe(apres); }
  for (let seed = 1; seed <= 12; seed++) for (const r of [5, 9]) {
    const c = neuve(seed); c.renommee = r; c.step = C.stepsOf(c) - 1; const fin = c.nodes.find(n => n.kind === 'chateau')!; c.current = undefined as never; c.path = [c.nodes.find(n => n.next.includes(fin.id))!.id]; C.enter(c, fin.id); bataille(c, false);
    c.renommee = r; const p = A.pretendants(c).filter(x => x.xp); expect(p.length).toBe(r === 9 ? 1 : 0); expect(p.some(x => x.type === 'roi')).toBe(false); if (p[0]) expect(S.level(p[0].xp!)).toBe(2);
  }
});
test('le corps du seigneur mort : une seule fois dans toute la partie, sur la route seulement ; le raccompagner prend des hommes', () => {
  const c = camp(2); N.laisserCorps(c, 'Hayate'); expect(R.sceneDue(c, 'camp')).toBe('corps'); expect(recitHtml(c, 'corps', 'Kai')).toMatch(/[Ll]evée −1.*Renommée \+1.*Renommée −1/s); expect(() => R.tourner(c, 'corps')).toThrow();
  const plein = C.nextCap(c); N.repondreAffaire(c, 'oui'); R.tourner(c, 'corps'); expect([N.renommee(c), C.nextCap(c), N.corpsAttendu(c)]).toEqual([6, plein - 1, false]); expect(R.sceneDue(c, 'camp')).not.toBe('corps');
  const d = camp(2); N.laisserCorps(d, 'Hayate'); N.repondreAffaire(d, 'non'); R.tourner(d, 'corps'); expect([N.renommee(d), C.nextCap(d)]).toEqual([4, plein]);
});
test('l\'appel d\'un clan : la première année, d\'un clan qui a retiré sa signature, jamais Yukishiro ; envoyer +2 et levée −1, refuser −2', () => {
  const c = camp(5); expect(N.affaireDue(c)).not.toBe('appel'); c.recit!.retirees = ['Yukishiro']; expect(N.affaireDue(c)).not.toBe('appel'); c.recit!.retirees = ['Yukishiro', 'Hayate']; expect(N.affaireDue(c)).toBe('appel');
  const plein = C.nextCap(c), non = structuredClone(c); N.repondreAffaire(c, 'oui'); R.tourner(c, 'appel'); expect([N.renommee(c), C.nextCap(c)]).toEqual([7, plein - 1]); expect(N.affaireDue(c)).toBeNull();
  N.repondreAffaire(non, 'non'); R.tourner(non, 'appel'); expect([N.renommee(non), C.nextCap(non)]).toEqual([3, plein]);
});
test('jamais deux levées de moins pour une même bataille', () => {
  const c = camp(5); c.recit!.retirees = ['Hayate']; c.demandes = { vues: [], moins: true }; expect(N.affaireDue(c)).toBeNull(); expect(R.sceneDue(c, 'camp')).not.toBe('pont');
  const d = camp(3, 2, false); expect(N.affaireDue(d)).toBe('refugies'); d.demandes = { vues: [], moins: true }; expect(N.affaireDue(d)).toBeNull();
});
test('la lame de renom : la garder −1 et garder son effet, la rendre +2 et la perdre pour toute la partie', () => {
  const prise = () => { const c = neuve(7); const fin = c.nodes.find(n => n.kind === 'chateau')!; c.step = C.stepsOf(c) - 1; c.path = [c.nodes.find(n => n.next.includes(fin.id))!.id]; C.enter(c, fin.id); bataille(c, true); c.renommee = 5; return c; };
  const c = prise(), d = structuredClone(c), renoms = (x: C.Campaign) => (x.ratelier || []).filter(a => a.qualite === 'renom').length; expect(R.sceneDue(c, 'fin')).toBe('lame'); expect(renoms(c)).toBe(1); expect(recitHtml(c, 'lame', 'Ōmi')).toMatch(/DÉG \+1/);
  N.repondreAffaire(c, 'oui'); R.tourner(c, 'lame'); expect([N.renommee(c), renoms(c)]).toEqual([4, 1]); expect(R.sceneDue(c, 'fin')).toBe('remis');
  N.repondreAffaire(d, 'non'); R.tourner(d, 'lame'); expect([N.renommee(d), renoms(d), d.renoms]).toEqual([7, 0, 1]); expect(d.chroniques!.at(-1)!.armes.some(a => a.qualite === 'renom')).toBe(false);
});
test('l\'offrande des moines : prendre 8 koku, ou leur laisser leur riz et gagner 1', () => {
  const c = camp(2); c.rest = { node: 0, kind: 'sanctuaire', event: 'offrande' } as never; const d = structuredClone(c); C.sanctuary(c, true); C.sanctuary(d, false); expect([c.koku, N.renommee(c), d.koku, N.renommee(d)]).toEqual([38, 5, 30, 6]);
});
test('aucune réponse n\'est meilleure que l\'autre sur tous les points (Hervé, 29/12/2026) : ce qui monte la renommée coûte', () => {
  for (const s of ['corps', 'appel', 'refugies'] as const) { const [oui, non] = [N.effet(s, 'oui'), N.effet(s, 'non')]; expect(oui, s).toBeGreaterThan(0); expect(non, s).toBeLessThan(0); }
  expect(N.effet('vivres', 'oui')).toBe(0); expect(N.effet('sel', 'oui')).toBe(0);
});
test('le carnet montre la jauge et ce que chaque page a changé', () => {
  const c = camp(5); c.recit!.retirees = ['Hayate']; N.repondreAffaire(c, 'non'); R.tourner(c, 'appel'); const h = chroniqueCarnet(c, { sous: 'enjeu', k: 0, acte: false, relire: null }); expect(h).toMatch(/class="renom"/); expect(h).toMatch(/Renommée −2/);
});
