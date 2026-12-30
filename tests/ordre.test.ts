// L'année 2, « L'ordre » (huit étapes acceptées par Hervé, 29/12/2026) : la route, les trois choix et ce qu'ils coûtent, la dernière bataille contre Doan.
import { describe, expect, test } from 'vitest';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';
import * as A from '../src/engine/annees';
import { estAffaire, repondreAffaire } from '../src/engine/renommee';
import * as O from '../src/engine/ordre';
import { estDemande, repondreDemande, sceneDue, tourner, type Scene } from '../src/engine/recit';
import { siteFinal } from '../src/engine/sites';

const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'nodachi' }];
/** Finit l'année sans tirage au sort : personne ne tombe, le site final est pris ou tient. */
function finir(c: C.Campaign, gagnee: boolean) {
  const ch = c.nodes.find(n => n.kind === 'chateau')!; c.step = ch.step; c.path = [c.nodes.find(n => n.next.includes(ch.id))!.id]; c.rest = undefined;
  const g = C.enter(c, ch.id)!; g.winner = gagnee ? 0 : 1; const o = C.outcome(c, g, []); o.members = c.clan.map(m => ({ ...m })); o.dead = []; o.lordDead = false; C.accept(c, o); return c;
}
const annee2 = (seed = 5) => { const c = C.newCampaign({ seed, clan: CLAN }); finir(c, true); A.partir(c); return c; };
const a = (c: C.Campaign, step: number) => { c.step = step; const n = c.nodes.find(x => x.step === step - 1); c.path = n ? [n.id] : []; c.rest = undefined; return c; };
const tour = (c: C.Campaign, s: Scene) => { if (O.estChoix(s)) O.repondreOrdre(c, s, 'non'); else if (estDemande(s)) repondreDemande(c, 'non'); else if (estAffaire(s)) repondreAffaire(c, 'oui'); tourner(c, s); };
/** Tourne les pages jusqu'à celle-ci, en refusant tout. */
function jusqua(c: C.Campaign, s: O.SceneOrdre) { for (let i = 0; i < 12 && sceneDue(c) !== s; i++) tour(c, sceneDue(c)!); expect(sceneDue(c)).toBe(s); }

describe('l\'ordre du shogun', () => {
  test('la route part de Tōtōmi et finit en Suruga, chez les Mitsuboshi ; Gyobu ouvre l\'année, Doan tient la barrière', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const c = annee2(seed); expect(c.ordre).toBeDefined();
      for (const n of c.nodes) { expect(O.ROUTE_ORDRE[n.step], n.province).toContain(n.province); for (const id of n.next) expect(c.nodes.find(x => x.id === id)!.step).toBe(n.step + 1); }
      const [un] = c.nodes.filter(n => n.step === 0), fin = c.nodes.find(n => n.kind === 'chateau')!;
      expect([un.province, un.clan, fin.province, fin.clan]).toEqual(['Tōtōmi', 'Mitsuboshi', 'Suruga', 'Mitsuboshi']); expect(siteFinal(c).lieu).toBe('barriere');
      expect([O.meneurDe(c, un)?.name, O.meneurDe(c, fin)?.name]).toEqual(['Gyobu', 'Doan']);
      expect(c.nodes.filter(n => n.step > 0 && n.kind !== 'chateau').some(n => n.clan === 'Mitsuboshi')).toBe(false);
    }
  });
  test('une année 1 perdue ne lance pas l\'ordre ; une année 2 perdue se rejoue sans lui', () => {
    const c = C.newCampaign({ seed: 5, clan: CLAN }); expect(c.ordre).toBeUndefined(); finir(c, false); A.partir(c); expect(c.ordre).toBeUndefined();
    const d = annee2(); finir(d, false); A.partir(d); expect(d.ordre).toBeUndefined(); expect(siteFinal(d).lieu).toBe('fort');
  });
  test('chaque page vient une seule fois, à son étape', () => {
    const c = annee2(), vus: string[] = [];
    for (let k = 0; k < 8; k++) { a(c, k); for (let i = 0; i < 4; i++) { const s = sceneDue(c); if (!s) break; if (O.estOrdre(s)) vus.push(k + s); tour(c, s); } }
    expect(vus).toEqual(['0mandat', '1treve', '2lettre', '3vivres', '4offre', '5moisson', '6exigence', '7sel']);
  });
  test('le riz : 8 koku, ou PV −1 par homme à la prochaine bataille seulement', () => {
    const pv = (c: C.Campaign) => { C.enter(c, C.choices(c).find(n => C.isFight(n.kind))!.id); return C.battle(c).units.filter(u => u.owner === 0).reduce((s, u) => s + S.pvDe(u), 0); }, total: number[] = [];
    for (const r of ['oui', 'non'] as const) { const c = a(annee2(), 3); c.koku = 20; jusqua(c, 'vivres'); O.repondreOrdre(c, 'vivres', r); tourner(c, 'vivres' as never); expect(c.koku).toBe(r === 'oui' ? 12 : 20); expect(!!c.ordre!.rations).toBe(r === 'non'); c.nodes.forEach(n => { if (n.step === 3) n.kind = 'bataille'; }); total.push(pv(c)); }
    expect(total[0] - total[1]).toBe(CLAN.length);
    const c = a(annee2(), 3); c.koku = 7; jusqua(c, 'vivres'); expect(O.refuse(c, 'vivres')).toBe('Il te faut 8 koku.'); expect(() => O.repondreOrdre(c, 'vivres', 'oui')).toThrow();
  });
  test('la moisson : attendre renforce le dernier ennemi, avancer ferme les villages au dernier camp', () => {
    const c = a(annee2(), 5), fin = c.nodes.find(n => n.kind === 'chateau')!; jusqua(c, 'moisson'); O.repondreOrdre(c, 'moisson', 'oui'); tourner(c, 'moisson' as never); expect(O.garnison(c, fin)).toBe(false); expect(C.leveeEnnemie(c, fin)).toBe(8); a(c, 7); expect(O.villagesFermes(c)).toBe(false);
    const d = a(annee2(), 5); jusqua(d, 'moisson'); O.repondreOrdre(d, 'moisson', 'non'); tourner(d, 'moisson' as never); expect(O.garnison(d, fin)).toBe(true); expect(C.leveeEnnemie(d, fin)).toBe(7); expect(O.villagesFermes(d)).toBe(false); a(d, 7); expect(O.villagesFermes(d)).toBe(true);
    d.koku = 50; const n = d.clan.length; expect(() => C.recruit(d, 'soldat', 'katana')).toThrow(); expect(d.clan.length).toBe(n);
  });
  test('le marchand de sel : 12 koku pour tourner la barrière, personne ne manque la bataille ; trop pauvre, on ne peut que refuser', () => {
    const c = a(annee2(), 7), fin = c.nodes.find(n => n.kind === 'chateau')!; c.koku = 20; jusqua(c, 'sel'); const avant = c.clan.length;
    O.repondreOrdre(c, 'sel', 'oui'); tourner(c, 'sel' as never); expect(c.koku).toBe(20 - O.SENTIER); expect(O.contournee(c, fin)).toBe(true); C.enter(c, C.choices(c)[0].id);
    const g = C.battle(c); expect(g.units.filter(u => u.owner === 0).length).toBe(avant); expect(g.units.filter(u => u.owner === 1).every(u => u.leftZone)).toBe(true);
    const d = a(annee2(), 7); d.koku = O.SENTIER - 1; jusqua(d, 'sel'); expect(O.refuse(d, 'sel')).toBe('Il te faut 12 koku.'); expect(() => O.repondreOrdre(d, 'sel', 'oui')).toThrow();
    O.repondreOrdre(d, 'sel', 'non'); tourner(d, 'sel' as never); expect(d.koku).toBe(O.SENTIER - 1); expect(O.contournee(d, fin)).toBe(false);
  });
  test('la barrière prise, Doan puis l\'impôt ; la barrière tenue, aucune des deux pages', () => {
    const c = annee2(); a(c, 7); while (sceneDue(c)) tour(c, sceneDue(c)!);
    finir(c, true); expect(sceneDue(c, 'fin')).toBe('lame'); tour(c, 'lame'); expect(sceneDue(c, 'fin')).toBe('doan'); expect(O.finDue(c)).toBe('doan'); O.tournerOrdre(c, 'doan'); expect(O.finDue(c)).toBe('impot'); O.tournerOrdre(c, 'impot'); expect(O.finDue(c)).toBeNull();
    const d = finir(annee2(), false); expect(O.finDue(d)).toBeNull();
  });
  test('la barrière prise donne aussi sa lame de renom, comme un château ; tenue, rien', () => {
    const c = annee2(), n = c.renoms; expect(n).toBe(1); finir(c, true); expect(c.renoms).toBe(2); expect(c.ratelier!.filter(x => x.qualite === 'renom').length).toBe(2); expect(c.ratelier!.map(x => x.site)).toContain('à la barrière de Kiyomi');
    expect(finir(annee2(), false).renoms).toBe(1);
  });
  test('une campagne déjà en deuxième année, commencée avant l\'ordre, continue comme avant', () => {
    const c = annee2(); const vieux = JSON.parse(JSON.stringify(c)); delete vieux.ordre; const r = C.repair(vieux); expect((r || vieux).ordre).toBeUndefined(); expect(() => sceneDue(vieux)).not.toThrow();
  });
});
