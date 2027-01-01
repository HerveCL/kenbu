/* Kenbu – les rencontres de la marche (Hervé, 29 au 31/12/2026), sans affichage. Huit en tout : le village des guérisseurs, trois au sanctuaire, quatre sur la route.
 * Deux par année au plus, jamais deux fois la même dans toute la campagne ; quand il n'en reste plus, une bataille. Elle se tire en arrivant dans la province,
 * parmi celles où les deux réponses sont possibles à ce moment-là. Textes acceptés par Hervé : https://claude.ai/artifact/KHUYSyzgTxZ3AuvD9ZUL7j, ne pas les réécrire. */
import { type UnitType, level, rng } from './board';
import { type Campaign, type Member, RONIN_PRICE, aRepondre, clanPoints, figer, haltes, join, nextCap, sanctuary } from './campaign';
import type { Fait } from './chronique';
import { CARACTERES } from './clans';
import { portraitMonte } from './personnages';
import { bouger } from './renommee';

export type Sanctuaire = 'offrande' | 'ronin' | 'rumeur';
export type Route = 'barriere' | 'garde' | 'marchand' | 'blesse';
export type Rencontre = 'village' | Sanctuaire | Route;
export const SANCTUAIRE: Sanctuaire[] = ['offrande', 'ronin', 'rumeur'];
export const ROUTE: Route[] = ['barriere', 'garde', 'marchand', 'blesse'];
export const RENCONTRES: Rencontre[] = ['village', ...SANCTUAIRE, ...ROUTE];
/** Rencontres par année. */
export const RENCONTRES_AN = 2;
export const estRoute = (r?: string): r is Route => ROUTE.includes(r as Route);

/** Koku : le passage, le riz du village, le cheval, l'onguent, ce que le marchand a vu, le riz du père. */
export const PEAGE = 6, SACS = 6, CHEVAL = 10, ONGUENT = 10, NOUVELLES = 4, RANCON = 6;
/** Renommée perdue quand on refuse un homme au village. */
export const REFUS_GARDE = -1;
/** Réponses possibles, la première d'abord. */
export type Reponse = 'payer' | 'montagne' | 'laisser' | 'refuser' | 'cheval' | 'onguent' | 'nouvelles' | 'rien' | 'soigner' | 'pere';
export const REPONSES: Record<Route, Reponse[]> = { barriere: ['payer', 'montagne'], garde: ['laisser', 'refuser'], marchand: ['cheval', 'onguent', 'nouvelles', 'rien'], blesse: ['soigner', 'pere'] };

/** Ce que cette campagne a déjà rencontré, toutes années confondues. Une campagne commencée avant : ce que disent encore ses chroniques et son journal. */
export function vues(c: Campaign): Rencontre[] {
  if (c.rencontres) return c.rencontres;
  const l = new Set<Rencontre>(haltes(c).events as Set<Rencontre>), dit = (r: Rencontre, m: RegExp) => { if (c.log.some(x => m.test(x))) l.add(r); };
  if (c.path.some(id => c.nodes.find(n => n.id === id)?.kind === 'village') || c.chroniques?.some(a => a.faits.some(f => f.kind === 'village'))) l.add('village');
  dit('ronin', /^Le rōnin .* rejoint/); dit('rumeur', /^Une rumeur te révèle/); dit('offrande', /^J'ai (accepté\. Ils ont aidé|fait retourner les balles)/);
  if (!c.path.some(id => c.nodes.find(n => n.id === id)?.event === 'ronin') && !c.log.some(x => /^Le rōnin/.test(x))) l.delete('ronin'); // des rōnin en embuscade ne sont pas une rencontre
  return (c.rencontres = [...l]);
}
/** Plus aucune halte cette année : deux déjà faites, ou toutes vues. `plus` : celles qu'on fera sûrement avant. */
export const epuisees = (c: Campaign, plus = 0) => haltes(c).nombre + plus >= RENCONTRES_AN || vues(c).length + plus >= RENCONTRES.length;

/** Dernier clan affronté cette année : le blessé est un des siens. */
export const dernierClan = (c: Campaign): string | undefined => c.path.map(id => c.nodes.find(n => n.id === id)!).filter(n => n.clan && c.results[n.id] !== 'halte').at(-1)?.clan;
/** Hommes qu'on peut laisser au village : ils ont déjà combattu, et jamais celui qui mène l'armée. */
export const gardiens = (c: Campaign): Member[] => c.clan.filter(m => m.cid !== c.lord && !m.neuf && !m.passage);
/** Fantassins qui peuvent monter le cheval ; hommes à qui l'onguent sert. */
export const montables = (c: Campaign): Member[] => c.clan.filter(m => m.type === 'soldat' && level(m.xp) >= 2);
const plaie = (m: Member) => m.wounds.find(w => w !== 'cicatrice' && w !== 'convalescence');
export const soignables = (c: Campaign): Member[] => c.clan.filter(m => !!plaie(m));

const possibles: Record<Route, (c: Campaign) => boolean> = {
  barriere: c => c.koku >= PEAGE,
  garde: c => c.clan.length > 2 && gardiens(c).length > 0,
  marchand: c => c.koku >= NOUVELLES,
  blesse: c => c.kits > 0 && clanPoints(c) < nextCap(c) && !!dernierClan(c),
};
/** La rencontre qui attend dans une province sans bataille ; null : il n'y en a plus, on s'y bat. Toujours la même tant que rien n'a changé. */
export function tirer(c: Campaign, id: number): Rencontre | null {
  if (epuisees(c)) return null;
  const { events } = haltes(c), l = RENCONTRES.filter(r => !vues(c).includes(r) && !(r === 'ronin' && events.has('ronin')) && (!estRoute(r) || possibles[r](c)));
  return l.length ? l[Math.floor(rng(c.seed * 71 + id * 7 + 1)() * l.length)] : null;
}

const manqueKoku = (c: Campaign, prix: number) => (c.koku < prix ? `Il te manque ${prix - c.koku} koku` : '');
/** Pourquoi une réponse n'est pas possible ; vide si elle l'est. */
export function empeche(c: Campaign, r: Reponse): string {
  if (r === 'payer') return manqueKoku(c, PEAGE);
  if (r === 'laisser') return gardiens(c).length ? '' : 'Aucun homme à laisser';
  if (r === 'cheval') return manqueKoku(c, CHEVAL) || (!montables(c).length ? 'Aucun ashigaru n\'a d\'étoile' : clanPoints(c) + 1 > nextCap(c) ? 'La levée du clan ne suffit pas' : '');
  if (r === 'onguent') return manqueKoku(c, ONGUENT) || (soignables(c).length ? '' : 'Aucun homme à soigner');
  if (r === 'nouvelles') return manqueKoku(c, NOUVELLES);
  if (r === 'soigner') return c.kits < 1 ? 'Plus de kit de soin' : clanPoints(c) + 1 > nextCap(c) ? 'La levée du clan ne suffit pas' : '';
  return '';
}

/** Ce que Kamon écrit de la réponse. */
export function dit(f: Pick<Fait, 'reponse' | 'homme'>): string {
  switch (f.reponse) {
    case 'payer': return 'J\'ai payé. Le moine a compté les sacs, puis il a écrit notre nom dans son registre, sous celui d\'un marchand d\'huile.';
    case 'montagne': return 'Nous avons pris la montagne. Il a fallu décharger les chevaux deux fois.';
    case 'laisser': return `${f.homme} est resté. Avant la nuit, il avait fait le tour des maisons et demandé une cloche.`;
    case 'refuser': return 'J\'ai refusé. Il a fait recharger les six sacs.';
    case 'cheval': return `J'ai pris le cheval. ${f.homme} en a fait le tour deux fois avant de monter.`;
    case 'onguent': return 'J\'ai pris l\'onguent. Le marchand a demandé qu\'on lui rende le pot.';
    case 'nouvelles': return 'J\'ai payé. Il a compté leurs arcs et leurs sabres sur ses doigts. Il comptera sans doute les nôtres ce soir.';
    case 'rien': return 'Je n\'ai rien pris. Il a remballé et nous a souhaité bonne route.';
    case 'soigner': return 'On l\'a pansé. Je lui ai dit qu\'il pouvait rentrer chez lui. Trois jours plus tard, il marchait derrière les chevaux.';
    case 'pere': return 'Son père est venu avec six sacs de riz et un cheval pour le porter. Il a voulu voir la blessure avant de payer.';
    default: return '';
  }
}
const TITRES: Record<Reponse, string> = {
  payer: 'Le passage payé à un temple', montagne: 'Trois jours de détour par la montagne', laisser: 'Un homme laissé en garde dans un village', refuser: 'Un village laissé sans garde',
  cheval: 'Un cheval acheté', onguent: 'Un onguent acheté', nouvelles: 'Des nouvelles achetées', rien: 'Un marchand de passage', soigner: 'Un blessé recueilli', pere: 'Un blessé rendu à son père',
};
/** Titre dans la chronique ; tant que le joueur n'a pas répondu, une simple halte. */
export const titre = (f: Pick<Fait, 'reponse'>): string => (f.reponse && TITRES[f.reponse]) || 'Halte sur la route';

/** Donne la réponse : ses effets tout de suite, une phrase de Kamon et une ligne dans la chronique. `cid` : l'homme désigné (garde, cheval, onguent). */
export function repondreRencontre(c: Campaign, r: Reponse, cid?: number): string {
  const h = c.rest, ev = h?.event;
  if (!h || h.kind !== 'rencontre' || h.used || !estRoute(ev) || !REPONSES[ev].includes(r)) throw new Error('Pas de rencontre ici');
  const non = empeche(c, r); if (non) throw new Error(non);
  const parmi = (l: Member[]) => { const m = l.find(x => x.cid === cid); if (!m) throw new Error('Choisis un homme'); return m; };
  const f: Partial<Fait> = c.chronique?.at(-1) || {}, ou = c.nodes.find(n => n.id === h.node)!;
  if (r === 'payer') c.koku -= PEAGE;
  if (r === 'montagne') c.detour = true;
  if (r === 'laisser') {
    const m = parmi(gardiens(c)); figer(c); c.clan = c.clan.filter(x => x !== m); c.porteurs = c.porteurs?.filter(x => x !== m.cid);
    m.garde = ou.province; (c.village ||= []).push(m); c.koku += SACS; f.homme = m.name;
  }
  if (r === 'refuser') { bouger(c, REFUS_GARDE); f.renom = REFUS_GARDE; }
  if (r === 'cheval') { const m = parmi(montables(c)); c.koku -= CHEVAL; figer(c); m.portrait = portraitMonte(m.portrait); m.type = 'cavalier'; f.homme = m.name; } // il monte à cheval, il garde son visage
  if (r === 'onguent') { const m = parmi(soignables(c)); c.koku -= ONGUENT; m.wounds.splice(m.wounds.indexOf(plaie(m)!), 1); f.homme = m.name; }
  if (r === 'nouvelles') { c.koku -= NOUVELLES; c.nouvelles = true; }
  if (r === 'soigner') {
    figer(c); c.kits--; const armes = CARACTERES[dernierClan(c)!].armes, type: UnitType = 'soldat';
    const m = join(c, type, armes[Math.floor(rng(c.seed * 5 + h.node)() * armes.length)], rng(c.seed * 11 + h.node)); m.wounds = ['convalescence']; f.homme = m.name;
  }
  if (r === 'pere') c.koku += RANCON;
  h.used = true; f.reponse = r;
  const t = dit(f); c.log.push(t); return t;
}
/** Répond à la place du joueur (essais et mesures) : la première réponse possible, ou la dernière, qui l'est toujours. */
export function repondreSeul(c: Campaign, oui = false): void {
  const ev = c.rest?.event;
  if (!aRepondre(c)) return;
  if (!estRoute(ev)) { if (oui && ev === 'ronin' && (clanPoints(c) + 2 > nextCap(c) || c.koku < RONIN_PRICE)) oui = false; sanctuary(c, oui); return; }
  const r = oui ? REPONSES[ev].find(x => !empeche(c, x))! : REPONSES[ev].at(-1)!;
  repondreRencontre(c, r, (r === 'laisser' ? gardiens(c).sort((a, b) => a.xp - b.xp) : r === 'cheval' ? montables(c) : r === 'onguent' ? soignables(c) : [])[0]?.cid);
}
