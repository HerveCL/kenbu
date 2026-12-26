// « Les trois provinces » (Hervé, 24/12/2026) : trois terres à prendre dans l'ordre qu'on veut, récolte après chaque victoire. Mesures : SIM=1.
import { expect, test } from 'vitest';
import * as A from '../src/engine/arena';
import * as S from '../src/engine/board';
import * as C from '../src/engine/campaign';

const CLAN: S.ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'yumi' }, { type: 'soldat', weapon: 'katana' }];
const debut = (seed = 5) => C.newCampaign({ seed, clan: CLAN, genre: 'provinces' });
const id = (c: C.Campaign, p: string) => c.nodes.find(n => n.province === p)!.id;
/** Livre la bataille sans la jouer : gagnée ou perdue, sans mort. */
function bataille(c: C.Campaign, p: string, gagnee = true) {
  const g = C.enter(c, id(c, p))!; g.winner = gagnee ? 0 : 1;
  const o = C.outcome(c, g, []); C.accept(c, o); return { g, o };
}

test('trois provinces au choix dès le départ, chacune avec son clan et son terrain', () => {
  const c = debut();
  expect(C.choices(c).map(n => n.province).sort()).toEqual(['Ise', 'Shinano', 'Suruga']);
  expect(C.CONQUETE.map(p => { const cc = debut(), g = C.enter(cc, id(cc, p.province))!; return [g.clan, g.pays]; })).toEqual([['Mitsuboshi', 'plaine'], ['Yukishiro', 'colline'], ['Kurogane', 'riziere']]);
});
test('récolte : chaque province tenue donne son riz après chaque victoire, donc l\'ordre compte', () => {
  const tour = (ordre: string[]) => { const c = debut(); return ordre.map(p => bataille(c, p).o.recolte); };
  expect(tour(['Suruga', 'Shinano', 'Ise'])).toEqual([6, 14, 26]);
  expect(tour(['Ise', 'Shinano', 'Suruga'])).toEqual([12, 20, 26]);
  const c = debut(), { o } = bataille(c, 'Ise'); expect(o.koku).toBe(C.GAINS.victoire + 12); expect(c.koku).toBe(o.koku);
});
test('la levée grandit d\'une par province prise, l\'ennemi suit, la troisième province finit la conquête', () => {
  const c = debut(), force = (g: S.Game) => g.units.filter(u => u.owner === 1).reduce((a, u) => a + S.TYPES[u.type].cost, 0);
  ['Shinano', 'Ise', 'Suruga'].forEach((p, i) => { expect(C.nextCap(c)).toBe(6 + i); expect(force(bataille(c, p).g)).toBe(6 + i); });
  expect(c.status).toBe('gagnee'); expect(C.choices(c)).toEqual([]);
});
test('une bataille perdue laisse la province à l\'ennemi : on peut y revenir, ce n\'est pas la même bataille ; ni récolte ni levée', () => {
  const c = debut(), a = bataille(c, 'Ise', false);
  expect(a.o.koku).toBe(C.GAINS.defaite); expect(a.o.recolte).toBe(0); expect(c.status).toBe('en_cours'); expect(C.nextCap(c)).toBe(6);
  expect(C.choices(c).length).toBe(3); const b = bataille(c, 'Ise');
  expect(b.g.terrain).not.toEqual(a.g.terrain); expect(C.prises(c).map(n => n.province)).toEqual(['Ise']);
});
test('le second essai retrouve la même bataille ; le taishō mort, un survivant le remplace ; la sauvegarde se relit', () => {
  const c = debut(), g = C.enter(c, id(c, 'Shinano'))!; g.winner = 1;
  expect(C.outcome(c, g, []).canRetry).toBe(true); expect(C.retry(c).terrain).toEqual(g.terrain);
  const o = C.outcome(c, g, []); o.lordDead = true; o.members = o.members.filter(m => m.cid !== c.lord); C.accept(c, o); expect(c.status).toBe('en_cours'); expect(() => C.enter(c, id(c, 'Ise'))).toThrow(/taishō/); C.nommer(c, c.clan[0].cid); expect(C.enter(c, id(c, 'Ise'))).toBeTruthy();
  const d = debut(); bataille(d, 'Suruga'); const e = JSON.parse(JSON.stringify(d)) as C.Campaign; expect(C.stepsOf(e)).toBe(3); expect(C.nextCap(e)).toBe(7); expect(C.choices(e).length).toBe(2);
});
test('la grande campagne ne change pas : ni récolte, ni genre', () => {
  const c = C.newCampaign({ seed: 5, clan: CLAN }), g = C.enter(c, C.choices(c)[0].id)!; g.winner = 0;
  expect(c.genre).toBeUndefined(); expect(C.outcome(c, g, []).recolte).toBe(0); expect([0, 1, 2, 6, 7].map(n => C.capFor(n))).toEqual([6, 6, 7, 7, 8]);
});

/** Conquête jouée par l'IA : soins, puis recrues jusqu'au plafond. */
function conquete(seed: number, moi: S.AiLevel, lui: S.AiLevel, ordre: string[]) {
  const c = debut(seed); c.ai = lui; let n = 0;
  while (c.status === 'en_cours' && n++ < 12) {
    const but = ordre.find(p => C.choices(c).some(x => x.province === p))!;
    let g = C.enter(c, id(c, but))!;
    for (let essai = 0; ; essai++) {
      g.phase = 'play'; const reps: S.CombatReport[] = []; let t = 0;
      while (g.winner === null && t++ < 200) { S.aiPlan(g, g.turn === 0 ? moi : lui).forEach(p => S.move(g, p.id, p.q, p.r)); reps.push(...S.endTurn(g, A.resolver('B', seed + t + (essai + n * 31) * 5003, { 0: moi, 1: lui }))); }
      const o = C.outcome(c, g, reps); if (o.canRetry) { g = C.retry(c); continue; }
      C.accept(c, o); if (C.sansTaisho(c)) C.nommer(c, [...c.clan].sort((a, b) => b.xp - a.xp)[0].cid); break;
    }
    if (c.status !== 'en_cours') break;
    c.clan.forEach(m => m.wounds.slice().forEach(w => { if (c.koku >= C.healPrice(c)) C.heal(c, m.cid, w); }));
    for (;;) { const libre = C.nextCap(c) - C.clanPoints(c); if (libre >= 2 && c.koku >= C.PRICES.cavalier) C.recruit(c, 'cavalier', 'katana'); else if (libre >= 1 && c.koku >= C.PRICES.soldat) C.recruit(c, 'soldat', 'katana'); else break; }
  }
  return { c, n };
}
(process.env.SIM ? test : test.skip)('mesures : trois provinces, IA contre IA', () => {
  const N = +(process.env.N || 40), from = +(process.env.FROM || 1), moi = (process.env.MOI || 'normal') as S.AiLevel, lui = (process.env.AI || 'normal') as S.AiLevel, ordre = (process.env.ORDRE || 'Suruga,Shinano,Ise').split(',');
  let ok = 0, b = 0; const chute: Record<string, number> = {};
  for (let i = from; i < from + N; i++) { const { c, n } = conquete(i, moi, lui, ordre); b += n; if (c.status === 'gagnee') ok++; else { const k = C.prises(c).length + ' prise(s)'; chute[k] = (chute[k] || 0) + 1; } }
  process.stdout.write(`RES ${moi} contre ${lui}, ${ordre.join('>')}, N=${N} : ${ok} gagnées, ${(b / N).toFixed(1)} batailles, arrêtées à ${JSON.stringify(chute)}\n`);
}, 3600000);
