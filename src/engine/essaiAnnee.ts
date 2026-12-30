/* Kenbu – essai d'une année (demande d'Hervé, 29/12/2026 : jouer directement l'année de son choix), sans affichage ; appelé seulement par l'atelier (F9).
 * Les années d'avant sont vécues d'un coup avec les vraies règles, toutes gagnées : routes, pages d'histoire, camp, hiver, départ. Le clan arrive donc au printemps
 * voulu avec ses étoiles, ses morts, ses armes et ses chroniques. Expérience réglée sur des parties mesurées : un taishō à une douzaine de points par année, une
 * demi-douzaine pour ceux qui l'ont suivi. */
import type { AiLevel, ClanEntry, CombatReport } from './board';
import { TYPES, rng } from './board';
import * as C from './campaign';
import * as A from './annees';
import * as R from './recit';
import { estAffaire, repondreAffaire } from './renommee';
import { estChoix, refuse, repondreOrdre } from './ordre';
import { fillIdentities } from './names';

/** Clan du premier printemps : 6 de levée. */
const CLAN: ClanEntry[] = [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'nodachi' }, { type: 'soldat', weapon: 'wakizashi' }];
/** Batailles de l'année où un homme tombe ; il survit ou non, selon la règle habituelle. */
const TOMBE = [2, 5];

export function anneeDEssai(annee: number, seed: number, ai: AiLevel = 'normal'): C.Campaign {
  const c = C.newCampaign({ seed, ai, clan: fillIdentities(CLAN.map(e => ({ ...e })), rng(seed * 7 + 3)), recit: true });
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
/** Une année entière, gagnée, jusqu'à l'hiver. */
function vivre(c: C.Campaign) {
  while (!c.hiver) {
    pages(c, 'route');
    const l = C.choices(c), n = l[(c.seed + c.step) % l.length], g = C.enter(c, n.id);
    if (g) { pages(c, 'arrivee'); gagner(c); } else if (c.rest?.kind === 'sanctuaire') C.sanctuary(c, false);
    if (c.hiver) break;
    pages(c, 'camp');
    c.clan.forEach(m => C.ouvertes(m) && m.wounds.slice().forEach(w => { if (w !== 'convalescence' && w !== 'cicatrice' && c.koku >= C.healPrice(c)) C.heal(c, m.cid, w); }));
    while (C.clanPoints(c) < C.nextCap(c) && c.koku >= C.PRICES.soldat) C.recruit(c, C.clanPoints(c) % 2 ? 'soldat' : 'monomi', 'katana');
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
/** L'hiver : les anciens restent, les plus aguerris repartent, le domaine complète la levée. */
function hiverner(c: C.Campaign) {
  if (c.hiver!.adieu) A.repondre(c, 'non');
  A.disponibles(c).sort((a, b) => b.xp - a.xp).forEach(m => { if (!c.hiver!.partent.includes(m.cid) && TYPES[m.type].cost <= A.placeDepart(c)) A.choisir(c, m.cid); });
  while (A.placeDepart(c) > 0) A.placeDepart(c) > 1 ? A.appeler(c, 'cavalier', 'nodachi') : A.appeler(c, 'soldat', 'wakizashi');
  A.partir(c);
}
