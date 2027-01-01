/* Kenbu – essai d'une année (demande d'Hervé, 29/12/2026 : jouer directement l'année de son choix), sans affichage ; appelé seulement par l'atelier (F9).
 * Les années d'avant sont vécues d'un coup avec les vraies règles, toutes gagnées : routes, pages d'histoire, camp, hiver, départ. Le clan arrive donc au printemps
 * voulu avec ses étoiles, ses morts, ses armes et ses chroniques. Expérience réglée sur des parties mesurées : un taishō à une douzaine de points par année, une
 * demi-douzaine pour ceux qui l'ont suivi. */
import type { AiLevel, CombatReport, UnitType } from './board';
import { TYPES } from './board';
import * as C from './campaign';
import { RENCONTRES, type Route, repondreSeul } from './rencontres';
import * as A from './annees';
import * as R from './recit';
import { estAffaire, repondreAffaire } from './renommee';
import { estChoix, refuse, repondreOrdre } from './ordre';
import * as M from './maison';

/** Ceux qui partent au premier printemps : 6 de levée ; les autres restent à Mikawa. */
const PARTENT: UnitType[] = ['roi', 'cavalier', 'soldat'];
/** Batailles de l'année où un homme tombe ; il survit ou non, selon la règle habituelle. */
const TOMBE = [2, 5];

export function anneeDEssai(annee: number, seed: number, ai: AiLevel = 'normal'): C.Campaign {
  const tous = M.effectif(seed), clan = PARTENT.map(t => tous.find(e => e.type === t)!);
  const c = C.newCampaign({ seed, ai, clan, village: tous.filter(e => !clan.includes(e)), recit: true });
  c.log.push('Ton clan prend les armes en Mikawa.');
  while ((c.annee || 1) < annee) { vivre(c); hiverner(c); }
  return c;
}
/** Tourne les pages qui attendent, en acceptant ce que le clan peut payer. */
function pages(c: C.Campaign, lieu: R.Lieu) {
  for (let s; (s = R.sceneDue(c, lieu)); R.tourner(c, s)) {
    if (s === 'heritier' && R.attend(c, s)) R.repondreHeritier(c, R.manque(c, c.recit!.heritier!) || c.recit!.heritier!.condition === 'otage' ? 'non' : 'oui');
    else if (s === 'comptes') R.repondreComptes(c, c.seed % 2 ? 'nous' : 'deux');
    else if (R.estDemande(s)) R.repondreDemande(c, c.koku >= R.DEMANDES[s] ? 'oui' : 'non');
    else if (estAffaire(s)) repondreAffaire(c, 'oui');
    else if (estChoix(s)) repondreOrdre(c, s, refuse(c, s) ? 'non' : 'oui');
  }
}
/** Une rencontre de la route, juste avant la réponse : trois étapes déjà gagnées, et un clan pour qui chaque réponse est possible. */
export function rencontreDEssai(r: Route, seed: number, ai: AiLevel = 'normal'): C.Campaign {
  const c = anneeDEssai(1, seed, ai); vivre(c, 3); pages(c, 'route');
  const l = C.choices(c), n = l[0], taisho = c.clan.find(m => m.cid === c.lord)!;
  c.village = [...c.village!, ...c.clan.filter(m => m !== taisho)]; const hommes = (['soldat', 'monomi'] as UnitType[]).map(t => c.village!.find(m => m.type === t)!);
  c.clan = [taisho, ...hommes]; c.village = c.village.filter(m => !hommes.includes(m));
  hommes.forEach((m, i) => { delete m.neuf; m.batailles = 2; m.xp = i ? 2 : 5; }); hommes[0].wounds = ['bras']; c.koku = 14; c.kits = 2;
  c.rencontres = RENCONTRES.filter(x => x !== r); n.kind = 'rencontre'; C.enter(c, n.id); c.rencontres = [r];
  return c;
}
/** Une année entière, gagnée, jusqu'à l'hiver ; `etapes` : seulement les premières, sans halte. */
function vivre(c: C.Campaign, etapes = 0) {
  while (!c.hiver && (!etapes || c.path.length < etapes)) {
    pages(c, 'route');
    const l = C.choices(c), n = (etapes && l.find(x => C.isFight(x.kind))) || l[(c.seed + c.step) % l.length], g = C.enter(c, n.id);
    if (g) { pages(c, 'arrivee'); gagner(c); } else repondreSeul(c);
    if (c.hiver) break;
    pages(c, 'camp');
    c.clan.forEach(m => C.ouvertes(m) && m.wounds.slice().forEach(w => { if (w !== 'convalescence' && w !== 'cicatrice' && c.koku >= C.healPrice(c)) C.heal(c, m.cid, w); }));
    if (M.attaqueDue(c)) defendre(c);
    for (let m; (m = M.auVillage(c).filter(x => !M.empecheVenir(c, x)).sort((a, b) => b.xp - a.xp)[0]);) M.faireVenir(c, m.cid);
  }
  pages(c, 'fin');
}
/** La bataille en cours, gagnée : tous les ennemis tombent sauf leur chef, et parfois un des nôtres. */
function gagner(c: C.Campaign) {
  const g = C.battle(c), chef = C.chef(C.armeeEnnemie(c, c.nodes.find(n => n.id === c.current!.node)!)).name, nous = g.units.filter(u => u.owner === 0);
  nous.forEach(u => { u.xp += u.cid === c.lord ? 2 : 1; });
  const faible = TOMBE.includes(c.step) && nous.length > 2 ? nous.filter(u => u.cid !== c.lord).sort((a, b) => a.xp - b.xp)[0] : null;
  const morts = g.units.filter(u => u === faible || (u.owner === 1 && u.name !== chef));
  g.units = g.units.filter(u => !morts.includes(u)); g.winner = 0;
  C.accept(c, C.outcome(c, g, [{ attackers: nous, defenders: [], attWin: true, dead: morts } as unknown as CombatReport]));
}
/** Les pillards de Mikawa, repoussés sans une égratignure. */
function defendre(c: C.Campaign) {
  M.defendre(c, M.defenseProposee(c).map(m => m.cid)); if (!c.maison!.attaque!.bilan) { const k = M.combatMikawa(c); M.reglerAttaque(c, k.def, { attackers: k.att, defenders: k.def, attWin: false, dead: k.att } as unknown as CombatReport); }
  M.finirAttaque(c);
}
/** L'hiver : les anciens restent, les plus aguerris repartent ; un jeune qui se présente est accueilli. */
function hiverner(c: C.Campaign) {
  if (c.hiver!.adieu) A.repondre(c, 'non');
  if (c.hiver!.jeune && c.koku >= M.JEUNES.prix) M.accueillir(c);
  A.disponibles(c).sort((a, b) => b.xp - a.xp).forEach(m => { if (!c.hiver!.partent.includes(m.cid) && TYPES[m.type].cost <= A.placeDepart(c)) A.choisir(c, m.cid); });
  A.partir(c);
}
