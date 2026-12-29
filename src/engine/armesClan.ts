/* Kenbu – les armes du clan (sept règles acceptées par Hervé, 26/12/2026), sans affichage.
 * Chaque arme a sa forge (ou sa laque, ou sa ferrure), sa qualité et la liste de ceux qui l'ont portée. L'arme d'un homme d'au moins une étoile
 * mort dans une bataille gagnée revient au clan ; un taishō ennemi tué laisse rarement la sienne (`laisseSonArme` dans campaign.ts) ; elles attendent au râtelier et se confient l'hiver (annees.ts).
 * Aucune ne se perd ensuite ; le trésor (`tresor`, Hervé, 27/12/2026) n'est que la vitrine : les dix plus précieuses.
 * Le surnom se gagne quand un porteur de deux étoiles ou plus meurt ou quitte l'armée. Seules les lames de renom comptent au combat :
 * DÉG +1 au premier coup de chaque combat (`renom` dans arena.ts) ; deux au plus en quatre ans, en prenant un château. */
import { type UnitType, type WeaponKey, level, rng } from './board';
import type { Campaign, Member } from './campaign';
import type { Saison } from './temps';

export type Forge = 'shimada' | 'muramasa' | 'odawara' | 'seki' | 'osafune' | 'dotanuki' | 'norishige';
export type Laque = 'nu' | 'noire' | 'shigeto' | 'nurigome' | 'rouge' | 'spirale';
export type Ferrure = 'bandes' | 'ruban' | 'tete' | 'pointes' | 'barre' | 'clous';
export type Facture = Forge | Laque | Ferrure;
/** Lames : faite en série, sur commande, raccourcie, de renom. Un yumi ou un kanabō est ordinaire (serie) ou soigné (commande). */
export type Qualite = 'serie' | 'commande' | 'raccourcie' | 'renom';
export type Fin = { quoi: 'mort' | 'adieu' | 'change' | 'pris' | /** lame perdue, reprise à un ennemi (lamePerdue.ts) */ 'repris'; /** province de sa mort */ province?: string; /** étape de sa mort, pour la saison */ step?: number; annee: number };
export interface Porteur { name: string; type: UnitType; portrait?: number; /** chef ennemi à qui on l'a prise : son clan */ clan?: string; /** année où il l'a reçue */ annee: number; /** batailles livrées avec elle */ batailles: number; /** absente : il la porte encore */ fin?: Fin }
export interface Arme {
  id: number; type: WeaponKey; facture: Facture; qualite: Qualite; surnom?: string;
  /** Dessin : poignée (0 à 5) et garde (0 à 11) des lames ; absents d'un yumi et d'un kanabō. */
  poignee?: number; garde?: number;
  /** Prise dans un château : elle attendait au clan vaincu. */
  chateau?: string;
  /** où elle a été trouvée, si ce n'est pas un château : « à la barrière de Kiyomi » (année 2) */
  site?: string;
  porteurs: Porteur[];
}
export const LAMES: WeaponKey[] = ['katana', 'wakizashi', 'nodachi'];
export const estLame = (t: WeaponKey) => LAMES.includes(t);
/** Lames de renom gagnées au plus dans une partie. */
export const MAX_RENOM = 2;

/** Forge la plus proche de chaque province : un chef y fait faire son sabre. Muramasa travaillait en Ise, Tsunahiro à Odawara, Seki fournissait tout le centre. */
const FORGE_DE: Record<string, Forge> = {
  Suruga: 'shimada', 'Tōtōmi': 'shimada', Kai: 'shimada', Sagami: 'odawara', Izu: 'odawara', Musashi: 'odawara', Kazusa: 'odawara', Shimotsuke: 'odawara', 'Kōzuke': 'odawara',
  Ise: 'muramasa', Kii: 'muramasa', Mikawa: 'muramasa', Shinano: 'seki', Hida: 'seki', Echizen: 'seki', 'Ōmi': 'seki', 'Etchū': 'norishige', Echigo: 'norishige',
  Tamba: 'osafune', Harima: 'osafune', Settsu: 'osafune',
};
/** Sabres de Mikawa : Seki surtout, Muramasa très porté, Shimada chez le voisin. */
const FORGES_MIKAWA: Forge[] = ['seki', 'seki', 'seki', 'muramasa', 'muramasa', 'shimada'];
const GARDES_SIMPLES = [0, 7, 8], GARDES_SOIGNEES = [1, 2, 3, 4, 5, 6, 9, 10, 11];

/** Une arme neuve du clan (`c` donne son numéro) ; `par` : la troupe pour qui elle est faite ; `province` : terre du chef à qui on la prend. */
export function forger(c: Campaign, type: WeaponKey, par: UnitType, o: { province?: string; renom?: boolean } = {}): Arme {
  const id = c.nextArme = (c.nextArme || 0) + 1, rand = rng((c.seed * 131 + id * 7717) >>> 0), pick = <T>(l: T[]) => l[Math.floor(rand() * l.length)];
  rand(); // premier tirage trop proche d'un numéro à l'autre
  const soignee = par === 'roi' || !!o.province || !!o.renom;
  if (type === 'yumi') return { id, type, facture: par === 'roi' ? 'shigeto' : soignee ? pick<Laque>(['nurigome', 'shigeto', 'rouge']) : par === 'cavalier' || par === 'hatamoto' ? pick<Laque>(['noire', 'spirale']) : pick<Laque>(['nu', 'noire']), qualite: soignee ? 'commande' : 'serie', porteurs: [] };
  if (type === 'kanabo') return { id, type, facture: soignee ? pick<Ferrure>(['tete', 'clous', 'barre']) : pick<Ferrure>(['bandes', 'ruban', 'pointes']), qualite: soignee ? 'commande' : 'serie', porteurs: [] };
  const facture = o.renom ? pick<Forge>(['dotanuki', 'norishige', 'osafune']) : o.province ? FORGE_DE[o.province] || 'seki' : pick(FORGES_MIKAWA);
  // les lames de Norishige avaient deux siècles : on ne les trouve que raccourcies
  const qualite: Qualite = o.renom ? 'renom' : facture === 'norishige' ? 'raccourcie' : soignee ? 'commande' : 'serie';
  return { id, type, facture, qualite, poignee: type === 'wakizashi' ? 2 : type === 'nodachi' ? 5 : soignee ? pick([3, 4]) : pick([0, 1]), garde: pick(soignee ? GARDES_SOIGNEES : GARDES_SIMPLES), porteurs: [] };
}

// ---------- qui la porte ----------
export const annee = (c: Campaign) => c.annee || 1;
const porteur = (m: { name: string; type: UnitType; portrait?: number }, an: number): Porteur => ({ name: m.name, type: m.type, portrait: m.portrait, annee: an, batailles: 0 });
/** Donne une arme à un homme. */
export function confierA(a: Arme, m: Member, an: number) { a.porteurs.push(porteur(m, an)); m.arme = a; m.weapon = a.type; }
/** Celui qui la porte en ce moment. */
export const porteurActuel = (a: Arme) => { const p = a.porteurs.at(-1); return p && !p.fin ? p : undefined; };
/** Son porteur ne la porte plus. */
export function rendre(a: Arme, fin: Fin) { const p = porteurActuel(a); if (p) p.fin = fin; return a; }
/** Donne une arme à chaque homme qui n'en a pas, ou dont l'arme a changé de type (recrue, sauvegarde d'avant le 26/12/2026) ; tient à jour nom, visage et rang de celui qui la porte. */
export function equiper(c: Campaign) {
  if (c.genre) return; // « Les trois provinces » : ni hiver ni râtelier
  [...c.clan, ...(c.village || [])].forEach(m => {
    if (m.arme?.type !== m.weapon) confierA(forger(c, m.weapon, m.type), m, annee(c));
    const p = m.arme!.porteurs.at(-1)!; p.name = m.name; p.type = m.type; p.portrait = m.portrait;
  });
}
/** Toutes les armes du clan : celles que les hommes portent, puis celles du râtelier. */
export const toutes = (c: Campaign): Arme[] => [...c.clan, ...(c.village || [])].flatMap(m => (m.arme ? [m.arme] : [])).concat(c.ratelier || []);
/** Une arme qui mérite le râtelier ; une arme ordinaire sans histoire retourne avec celles de tout le monde. */
export const aGarder = (a: Arme, xp = 0) => precieuse(a) || !!a.surnom || a.qualite !== 'serie' || a.porteurs.length > 1 || level(xp) >= 2;
/** Range au râtelier l'arme qu'un homme quitte, si elle le mérite. */
export function ranger(c: Campaign, a: Arme, xp: number, fin: Fin) { if (aGarder(a, xp)) (c.ratelier ||= []).push(a); return rendre(a, fin); }

// ---------- le trésor ----------
/** Armes que montre le trésor, au plus (Hervé, 27/12/2026) ; le clan garde aussi toutes les autres. */
export const MAX_TRESOR = 10;
/** Batailles, tous porteurs confondus, à partir desquelles une arme ordinaire devient précieuse. */
export const VIEILLE = 10;
export const batailles = (a: Arme) => a.porteurs.reduce((n, p) => n + p.batailles, 0);
/** Chef ennemi à qui on l'a prise. */
export const prisA = (a: Arme) => a.porteurs.find(p => p.clan && p.fin?.quoi !== 'repris');
/** Ennemi à qui le clan a repris cette arme, perdue dans une défaite. */
export const repriseA = (a: Arme) => a.porteurs.find(p => p.fin?.quoi === 'repris');
/** Une arme de valeur : lame de renom, arme qui a un surnom, prise à un chef ennemi, perdue puis reprise, lame ancienne raccourcie, ou qui a livré au moins dix batailles. */
export const precieuse = (a: Arme) => !!a.surnom || a.qualite === 'renom' || a.qualite === 'raccourcie' || !!prisA(a) || !!repriseA(a) || batailles(a) >= VIEILLE;
const valeur = (a: Arme) => (a.qualite === 'renom' ? 1000 : 0) + (a.surnom ? 400 : 0) + (a.qualite === 'raccourcie' ? 100 : 0) + (prisA(a) ? (prisA(a)!.type === 'roi' ? 150 : 60) : 0) + (repriseA(a) ? 120 : 0) + batailles(a) * 5;
/** De la plus précieuse à la plus ordinaire. */
export const parValeur = (l: Arme[]) => [...l].sort((a, b) => valeur(b) - valeur(a) || a.id - b.id);
/** Les dix plus précieuses, qu'un homme les porte ou non. */
export const tresor = (l: Arme[]) => parValeur(l.filter(precieuse)).slice(0, MAX_TRESOR);

// ---------- les surnoms ----------
/** Surnoms et leur sens ; `quand` : la saison ou la terre où tombe celui qui lui donne son nom. Les lames de renom ont déjà le leur. */
export const SURNOMS: { nom: string; sens: string; quand?: Saison[]; terre?: string[]; type?: WeaponKey; renom?: boolean }[] = [
  { nom: 'Matsukaze', sens: 'Le vent dans les pins', terre: ['montagne', 'foret'] },
  { nom: 'Yamabiko', sens: 'L\'écho de la montagne', terre: ['montagne'] },
  { nom: 'Kawagiri', sens: 'La brume de la rivière', terre: ['delta'] },
  { nom: 'Asaarashi', sens: 'La tempête du matin' },
  { nom: 'Ukigumo', sens: 'Le nuage qui passe' },
  { nom: 'Harusame', sens: 'La pluie de printemps', quand: ['printemps'] },
  { nom: 'Oborozuki', sens: 'La lune voilée', quand: ['printemps'] },
  { nom: 'Yūdachi', sens: 'L\'averse du soir', quand: ['ete'] },
  { nom: 'Semishigure', sens: 'Le chant des cigales', quand: ['ete'] },
  { nom: 'Akikaze', sens: 'Le vent d\'automne', quand: ['automne'] },
  { nom: 'Karigane', sens: 'Le cri des oies sauvages', quand: ['automne'] },
  { nom: 'Sasa no yuki', sens: 'La neige sur la feuille de bambou', quand: ['hiver'] },
  { nom: 'Hatsuyuki', sens: 'La première neige', quand: ['hiver'] },
  { nom: 'Kogarashi', sens: 'Le vent qui dépouille les arbres', quand: ['hiver'] },
  { nom: 'Kagotsurube', sens: 'Le seau d\'osier', renom: true },
  { nom: 'Yume no aida', sens: 'Le temps d\'un rêve', renom: true },
  { nom: 'Oni-hōchō', sens: 'Le couteau du démon', renom: true, type: 'wakizashi' },
];
export const sensDe = (surnom?: string) => SURNOMS.find(s => s.nom === surnom)?.sens || '';
/** Surnom que gagnerait cette arme ; vide si elle en a déjà un, si son porteur n'avait pas deux étoiles, ou s'il n'en reste plus. Toujours le même pour la même arme. */
export function surnomPour(c: Campaign, a: Arme, xp: number, ou: { saison: Saison; terre?: string }): string {
  if (a.surnom || level(xp) < 3) return '';
  const pris = c.surnoms || [], libres = SURNOMS.filter(s => !s.renom && !pris.includes(s.nom) && (!s.quand || s.quand.includes(ou.saison)) && (!s.terre || s.terre.includes(ou.terre || '')));
  const precis = libres.filter(s => s.quand || s.terre), l = precis.length ? precis : libres;
  return l.length ? l[Math.floor(rng((c.seed * 61 + a.id * 911) >>> 0)() * l.length)].nom : '';
}
export function surnommer(c: Campaign, a: Arme, nom: string) { if (nom) { a.surnom = nom; (c.surnoms ||= []).push(nom); } }

/** Lame de renom trouvée dans un château pris ; rien si le clan en a déjà gagné deux. */
export function lameDuChateau(c: Campaign, clan: string, site?: string): Arme | null {
  if ((c.renoms || 0) >= MAX_RENOM) return null;
  const rand = rng((c.seed * 173 + 29) >>> 0); rand();
  const a = forger(c, LAMES[Math.floor(rand() * LAMES.length)], 'roi', { renom: true });
  const l = SURNOMS.filter(s => s.renom && !(c.surnoms || []).includes(s.nom) && (!s.type || s.type === a.type)), propre = l.filter(s => s.type);
  c.renoms = (c.renoms || 0) + 1; a.chateau = clan; if (site) a.site = site; surnommer(c, a, (propre[0] || l[0]).nom);
  (c.ratelier ||= []).push(a); return a;
}
