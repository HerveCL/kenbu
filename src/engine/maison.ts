/* Kenbu – le clan de dix-huit hommes (version 0.5 ; règles acceptées par Hervé, 31/12/2026), sans affichage.
 * Un clan connu en entier dès le premier jour, pour quatre ans : on ne recrute plus. À chaque départ et à chaque camp, le joueur choisit qui marche, dans la levée, et qui reste à Mikawa.
 * Un mort n'est pas remplacé ; deux jeunes au plus se présentent, l'hiver qui suit la première et la troisième année. Chaque automne, des pillards attaquent Mikawa : ceux du village le défendent.
 * Seules les grandes campagnes qui ont `Campaign.maison` suivent ces règles : une campagne commencée avant, comme « Les trois provinces », garde les siennes. */
import { type ClanEntry, type Combat, type CombatReport, type TerrainKey, type Unit, type UnitType, type WeaponKey, type WoundKey, TYPES, TYPE_KEYS, WOUND_KEYS, XP_BATAILLE, rng } from './board';
import { equiper, porteurActuel } from './armesClan';
import { PAYS_RELIEF, SURVIVE, XP_ANNEE, armeDuMort, clanPoints, figer, join, nextCap, ouvert, ouvertes, partis, type Campaign, type MapNode, type Member, type Pretendant } from './campaign';
import { fillIdentities, nomLibre, pickPortrait, visages, type Identity } from './names';
import { XP_PRETENDANT, SOIN, niveau } from './renommee';

/** Les dix-huit hommes du premier jour. */
export const EFFECTIF: Record<UnitType, number> = { roi: 2, cavalier: 3, hatamoto: 3, monomi: 4, soldat: 6 };
/** Un homme tombé survit plus souvent : il ne se remplace plus. */
export const SURVIE = { won: 0.9, lost: 0.7 };
/** Expérience de plus des ennemis, année après année. */
export const XP_ANNEE_MAISON = [0, 0.5, 1, 1.5];
/** La première année, une levée ennemie de plus à partir de la troisième bataille : huit au plus, neuf au dernier château. */
export const LEVEE_PLUS = { des: 2, max: 8 };
/** Les jeunes : l'hiver qui suit ces années-là, une seule fois chacune, pour ces koku. */
export const JEUNES = { apres: [1, 3], prix: 5 };
/** L'attaque de Mikawa : l'étape où elle vient (en plein automne), ce qu'on peut lui opposer, ce qu'elle coûte. */
export const ATTAQUE = { etape: 5, levee: 4, hommes: 3, koku: 10, mort: 0.5 };
/** Les pillards : un cavalier et deux fantassins, un peu plus aguerris d'année en année. */
export const PILLARDS: { type: UnitType; armes: WeaponKey[] }[] = [{ type: 'cavalier', armes: ['katana', 'nodachi'] }, { type: 'soldat', armes: ['katana', 'yumi', 'wakizashi'] }, { type: 'soldat', armes: ['nodachi', 'yumi', 'katana'] }];
export const XP_PILLARDS = [0, 1, 2, 4];

export interface BilanAttaque { won: boolean; koku: number; kills: number; hommes: { cid: number; name: string; type: UnitType; portrait?: number; xp: number; mort?: boolean; blessure?: WoundKey }[] }
export interface Attaque { annee: number; terrain: TerrainKey; /** les défenseurs (cid) */ nous: number[]; bilan?: BilanAttaque }
export interface Maison {
  /** années dont le jeune s'est déjà présenté */ jeunes: number[];
  /** attaque en cours, jusqu'à la fin de son bilan ; celles des années passées */ attaque?: Attaque;
  attaques?: { annee: number; /** place dans la partie : une année perdue se rejoue, et Mikawa est encore attaqué */ tour: number; won: boolean; koku: number; morts: { name: string; type: UnitType; portrait?: number }[]; nous: string[] }[];
}

export const survie = (c: Campaign) => (c.maison ? SURVIE : SURVIVE);
export const xpAnnee = (c: Campaign) => (c.maison ? XP_ANNEE_MAISON : XP_ANNEE)[(c.annee || 1) - 1];
/** Levée de plus de l'ennemi, la première année. */
export const renfortEnnemi = (c: Campaign, n: MapNode, levee: number) => (c.maison && (c.annee || 1) === 1 && n.step >= LEVEE_PLUS.des && (n.kind === 'chateau' || levee < LEVEE_PLUS.max) ? 1 : 0);

// ---------- le premier jour ----------
const ARMES: Record<UnitType, WeaponKey[]> = { roi: ['katana', 'katana'], cavalier: ['katana', 'nodachi', 'katana'], hatamoto: ['katana', 'kanabo', 'nodachi'], monomi: ['wakizashi', 'yumi', 'wakizashi', 'katana'], soldat: ['katana', 'yumi', 'katana', 'wakizashi', 'yumi', 'nodachi'] };
/** Les dix-huit hommes, avec leur visage, leur nom et leur arme : les mêmes pour une même graine. */
export function effectif(seed: number): (ClanEntry & Identity)[] {
  const l = TYPE_KEYS.flatMap(type => Array.from({ length: EFFECTIF[type] }, (_, i) => ({ owner: 0 as const, type, weapon: ARMES[type][i] }))) as (ClanEntry & Identity)[];
  fillIdentities<Identity>(l, rng(seed * 47 + 3)); return l;
}
/** Range à Mikawa ceux qui ne partent pas. */
export function installer(c: Campaign, reste: ClanEntry[], rand: () => number) {
  const part = c.clan.length;
  reste.forEach(e => join(c, e.type, e.weapon, rand, e.name, e.portrait));
  c.village = c.clan.splice(part); c.maison = { jeunes: [] };
  [...c.clan, ...c.village].forEach(m => { m.neuf = true; });
}

// ---------- le village et l'armée ----------
/** Ceux qui sont vraiment à Mikawa : ni otages, ni en garde dans un autre village. */
export const auVillage = (c: Campaign): Member[] => (c.village || []).filter(m => !m.otage && !m.garde);
export const absents = (c: Campaign): Member[] => (c.village || []).filter(m => m.otage || m.garde);
export const plaies = (m: Member) => m.wounds.filter(w => w !== 'cicatrice' && w !== 'convalescence');
const ici = (c: Campaign, cid: number) => { const m = auVillage(c).find(x => x.cid === cid); if (!m) throw new Error('Cet homme n\'est pas à Mikawa'); return m; };
const cout = (m: { type: UnitType }) => TYPES[m.type].cost;
/** L'armée marche sans taishō : tant qu'un survivant n'est pas nommé, le second général peut encore venir de Mikawa. */
const sansChef = (c: Campaign) => !c.clan.some(m => m.cid === c.lord);
/** Pourquoi cet homme ne peut pas venir ; vide s'il le peut. */
export function empecheVenir(c: Campaign, m: Member): string {
  if (plaies(m).length) return 'Blessé : soigne-le d\'abord';
  if (sansChef(c) && m.type !== 'roi') return 'Nomme d\'abord un taishō';
  return clanPoints(c) + cout(m) > nextCap(c) ? 'La levée ne suffit pas' : '';
}
/** Un homme de Mikawa rejoint l'armée, tout de suite et sans rien payer. */
export function faireVenir(c: Campaign, cid: number) {
  const m = ici(c, cid), chef = sansChef(c), non = empecheVenir(c, m);
  if (!(chef && m.type === 'roi')) ouvert(c); else if (c.status !== 'en_cours' || c.current || c.hiver) throw new Error('Le camp est fermé');
  if (non) throw new Error(non);
  figer(c); c.village = c.village!.filter(x => x !== m); delete m.repos; c.clan.push(m); if (chef) c.lord = cid;
  c.log.push(`${m.name} arrive de Mikawa.`);
}
/** Celui qui mène l'armée ne rentre que si un second général peut la mener. */
export const releve = (c: Campaign, m: Member) => c.clan.find(x => x.type === 'roi' && x !== m);
export const empecheRentrer = (c: Campaign, m: Member): string => (m.passage ? 'Il part après la prochaine bataille' : m.cid === c.lord && !releve(c, m) ? 'Il mène l\'armée' : '');
/** Un homme de l'armée rentre à Mikawa, blessé ou non : sa place se libère. Il a marché cette année : il ne s'entraîne pas. */
export function renvoyerAMikawa(c: Campaign, cid: number) {
  ouvert(c); const m = c.clan.find(x => x.cid === cid); if (!m) throw new Error('Pion absent du clan');
  const non = empecheRentrer(c, m); if (non) throw new Error(non);
  figer(c); if (cid === c.lord) c.lord = releve(c, m)!.cid;
  c.clan = c.clan.filter(x => x !== m); if (!m.neuf) m.repos = true; (c.village ||= []).push(m); c.porteurs = c.porteurs?.filter(x => x !== cid);
  c.log.push(`${m.name} rentre à Mikawa.`);
}
/** Soigner un homme resté à Mikawa, au prix du camp : il peut revenir avant l'hiver, qui le guérirait pour rien. */
export const prixMikawa = (c: Campaign) => SOIN[niveau(c)];
export function soignerAMikawa(c: Campaign, cid: number, w: WoundKey) {
  ouvert(c); const m = ici(c, cid), i = m.wounds.indexOf(w), prix = prixMikawa(c);
  if (i < 0 || w === 'cicatrice' || w === 'convalescence') throw new Error('Pas cette blessure');
  if (c.koku < prix) throw new Error('Pas assez de koku');
  c.koku -= prix; m.wounds.splice(i, 1); m.wounds.push('convalescence');
}
/** Il ne reste personne, ni en marche, ni à Mikawa, ni retenu ailleurs. */
export const eteint = (c: Campaign) => !c.clan.length && !(c.village || []).length;

// ---------- les jeunes ----------
/** L'hiver commence : un jeune se présente peut-être. Mauvaise renommée : personne ne vient ; bonne : il a déjà une étoile. */
export function attendreJeune(c: Campaign): Pretendant | undefined {
  const an = c.annee || 1, n = niveau(c); if (!c.maison || !JEUNES.apres.includes(an) || c.maison.jeunes.includes(an) || n === 'mauvaise') return undefined;
  c.maison.jeunes.push(an);
  const siens = [...c.clan, ...(c.village || [])], r = rng(c.seed * 19 + c.nextCid * 6151), portrait = pickPortrait(0, 'soldat', visages(siens), r, visages(partis(c)));
  return { type: 'soldat', portrait, name: nomLibre(0, 'soldat', portrait, siens.map(m => m.name), r), ...(n === 'bonne' ? { xp: XP_PRETENDANT } : {}) };
}
/** Le jeune rejoint le clan ; on peut le rendre à son village, et reprendre ses koku, jusqu'au départ. */
export function accueillir(c: Campaign): Member {
  const h = c.hiver, j = h?.jeune; if (!h || !j || j.cid) throw new Error('Personne ne se présente');
  if (c.koku < JEUNES.prix) throw new Error('Pas assez de koku');
  c.koku -= JEUNES.prix; const m = join(c, 'soldat', 'katana', rng(c.seed * 19 + c.nextCid * 6151), j.name, j.portrait, j.xp || 0);
  m.neuf = true; j.cid = m.cid; return m;
}
export function rendreJeune(c: Campaign) {
  const h = c.hiver, j = h?.jeune; if (!h || !j?.cid) throw new Error('Il n\'est pas au clan');
  c.clan = c.clan.filter(m => m.cid !== j.cid); h.partent = h.partent.filter(x => x !== j.cid); h.armes = h.armes?.filter(x => x.cid !== j.cid);
  if (h.adieu?.eleve === j.cid) h.adieu.eleve = null;
  delete j.cid; c.koku += JEUNES.prix;
}

// ---------- l'attaque de Mikawa ----------
/** Une par année jouée ; `annees` compte les années finies, perdues comprises. */
const tour = (c: Campaign) => c.annees?.length || 0;
export const attaqueDue = (c: Campaign) => !!c.maison && c.status === 'en_cours' && !c.hiver && !c.current && c.step >= ATTAQUE.etape && !c.maison.attaque && !c.maison.attaques?.some(a => a.tour === tour(c));
/** Qui peut défendre : un homme qui est au village et qui n'a pas de plaie ouverte. */
export const defenseurs = (c: Campaign): Member[] => auVillage(c).filter(m => !plaies(m).length);
export const leveeDefense = (l: { type: UnitType }[]) => l.reduce((a, m) => a + cout(m), 0);
/** Peut-il s'ajouter à ceux qui sont déjà choisis ? Vide s'il le peut. */
export function empecheDefendre(choisis: Member[], m: Member): string {
  if (plaies(m).length) return 'Blessé';
  if (choisis.length >= ATTAQUE.hommes) return 'Trois hommes au plus';
  return leveeDefense(choisis) + cout(m) > ATTAQUE.levee ? 'La levée défensive ne suffit pas' : '';
}
/** Le choix d'un joueur pressé (essais, mesures, proposition de départ) : la levée remplie, les plus forts d'abord, à trois si possible. */
export function defenseProposee(c: Campaign): Member[] {
  const l = defenseurs(c); let mieux: Member[] = [], note = -1;
  const essai = (i: number, pris: Member[]) => {
    const n = leveeDefense(pris) * 100 + pris.length * 40 + pris.reduce((a, m) => a + Math.min(m.xp, 20), 0); if (n > note) { note = n; mieux = pris; }
    for (let j = i; j < l.length; j++) if (!empecheDefendre(pris, l[j])) essai(j + 1, [...pris, l[j]]);
  };
  essai(0, []); return mieux;
}
/** Les défenseurs prennent place. Personne à opposer : Mikawa est pillé sans combat. */
export function defendre(c: Campaign, cids: number[]): Attaque {
  if (!attaqueDue(c)) throw new Error('Mikawa n\'est pas attaqué');
  const l: Member[] = []; cids.forEach(cid => { const m = defenseurs(c).find(x => x.cid === cid); if (!m || l.includes(m)) throw new Error('Cet homme ne peut pas défendre Mikawa'); const non = empecheDefendre(l, m); if (non) throw new Error(non); l.push(m); });
  if (!l.length && defenseurs(c).length) throw new Error('Choisis au moins un défenseur');
  const a: Attaque = { annee: c.annee || 1, terrain: PAYS_RELIEF[c.nodes.find(n => n.province === 'Mikawa')?.relief || 'plaine'], nous: cids.slice() };
  if (!l.length) a.bilan = { won: false, koku: -Math.min(ATTAQUE.koku, c.koku), kills: 0, hommes: [] };
  return (c.maison!.attaque = a);
}
const enCours = (c: Campaign): Attaque => { const a = c.maison?.attaque; if (!a) throw new Error('Mikawa n\'est pas attaqué'); return a; };
export const graineAttaque = (c: Campaign) => (c.seed * 103 + 271) >>> 0 || 1;
/** Les pillards de cette année-là. */
export const pillards = (c: Campaign) => { const r = rng(c.seed * 367 + 29), xp = XP_PILLARDS[(c.annee || 1) - 1]; return PILLARDS.map(p => ({ type: p.type, weapon: p.armes[Math.floor(r() * p.armes.length)], xp })); };
/** Le combat de l'arène : les pillards attaquent, ceux de Mikawa défendent ; ils n'ont pas de kit de soin, l'armée les a emportés. */
export function combatMikawa(c: Campaign): Combat {
  const a = enCours(c), pion = { q: 0, r: 0, leftZone: true, attacking: false, moved: 0, revealed: true };
  const def = a.nous.map((cid, i): Unit => { const m = ici(c, cid); return { ...pion, id: i + 1, owner: 0, type: m.type, weapon: m.weapon, xp: m.xp, xpMax: m.xp + XP_BATAILLE, name: m.name, portrait: m.portrait, wounds: m.wounds.slice(), cid, ...(m.arme?.qualite === 'renom' ? { renom: true } : {}) }; });
  const eux = pillards(c); // trois visages de brigands ; le cavalier les mène
  const att = eux.map((p, i): Unit => ({ ...pion, id: i + 11, owner: 1, ...p, name: i ? 'Pillard' : 'Chef', portrait: i, bande: 'nobushi' }));
  return { q: 0, r: 0, terrain: a.terrain, att, def };
}
/** Ce que le combat laisse. Gagné : les hommes tombés sont relevés blessés. Perdu : chacun meurt une fois sur deux, et les pillards emportent dix koku au plus. */
export function reglerAttaque(c: Campaign, units: Unit[], rep: CombatReport): BilanAttaque {
  const a = enCours(c), won = !rep.attWin, rand = rng(c.seed * 619 + 23), debout = units.filter(u => u.owner === 0 && !rep.dead.some(d => d.id === u.id));
  const hommes = a.nous.map(cid => {
    const m = ici(c, cid), u = debout.find(x => x.cid === cid), h: BilanAttaque['hommes'][number] = { cid, name: m.name, type: m.type, portrait: m.portrait, xp: u?.xp ?? rep.dead.find(d => d.cid === cid)?.xp ?? m.xp };
    if (u) return h;
    const meurt = rand() < ATTAQUE.mort, w = WOUND_KEYS[Math.floor(rand() * WOUND_KEYS.length)];
    if (!won && meurt) h.mort = true; else h.blessure = w;
    return h;
  });
  return (a.bilan = { won, koku: won ? 0 : -Math.min(ATTAQUE.koku, c.koku), kills: rep.dead.filter(d => d.owner === 1).length, hommes });
}
/** Applique le bilan : l'armée, elle, n'a pas bougé. */
export function finirAttaque(c: Campaign): BilanAttaque {
  const a = enCours(c), b = a.bilan; if (!b) throw new Error('Le combat n\'est pas fini');
  const M = c.maison!, n = { ...c.nodes[0], province: 'Mikawa', step: Math.min(c.step, 5) } as MapNode, morts: NonNullable<Maison['attaques']>[number]['morts'] = [];
  b.hommes.forEach(h => {
    const m = ici(c, h.cid); m.xp = h.xp; if (m.batailles !== undefined) m.batailles++;
    if (!h.mort) { delete m.neuf; if (m.arme) porteurActuel(m.arme)!.batailles++; if (h.blessure) { if (ouvertes(m) < 2) m.wounds.push(h.blessure); m.repos = true; } return; }
    c.village = c.village!.filter(x => x !== m); morts.push({ name: m.name, type: m.type, portrait: m.portrait });
    const arme = armeDuMort(c, n, m.arme, m.xp, false);
    c.memorial.push({ name: m.name, type: m.type, portrait: m.portrait, xp: m.xp, weapon: m.weapon, ...(m.batailles !== undefined ? { batailles: m.batailles } : {}), province: 'Mikawa', ...(c.annee ? { annee: c.annee } : {}), ...(arme ? { arme } : {}) });
  });
  c.koku += b.koku; equiper(c);
  (M.attaques ||= []).push({ annee: a.annee, tour: tour(c), won: b.won, koku: b.koku, morts, nous: b.hommes.map(h => h.name) }); delete M.attaque;
  c.log.push(`Des pillards à Mikawa : ${b.won ? 'repoussés' : 'ils l\'ont emporté'}${b.koku ? `, ${b.koku} koku` : ''}${morts.length ? ', morts : ' + morts.map(m => m.name).join(', ') : ''}`);
  return b;
}
