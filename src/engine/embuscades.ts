/* Kenbu – les embuscades (idée d'Hervé, 27/12/2026), sans affichage. Pendant une marche de la grande campagne, des hommes sans clan barrent parfois la route :
 * nobushi en montagne et en forêt, rōnin dans les terres ouvertes, chasseurs de fuyards (ochimusha-gari) seulement après une bataille perdue.
 * Trois de nos hommes au plus, tirés au sort, combattent tout de suite dans l'arène ; puis la marche reprend, gagnée ou perdue.
 * L'embuscade se règle avant d'entrer dans la province (enter, campaign.ts) : la bataille qui suit se recommence donc avec le clan tel qu'il y arrive. */
import { type Combat, type CombatReport, type TerrainKey, type Unit, type UnitType, type WeaponKey, type WoundKey, WOUND_KEYS, XP_BATAILLE, rng } from './board';
import { porteurActuel } from './armesClan';
import { type Campaign, type MapNode, type Member, MAX_WOUNDS, PAYS_RELIEF, SURVIVE, XP_ANNEE, armeDuMort, choices, finir, haltes, kitsApres, ouvertes, porteurs, second, stepsOf, verser } from './campaign';

export type Bande = 'nobushi' | 'ronin' | 'chasseurs';
/** Trois visages par bande, le chef d'abord : `visage` est la place du sien parmi les neuf (tools/portraits/bandits.py). Ils n'ont pas de nom :
 *  `un` et « Chef » en tiennent lieu dans l'arène, `chef` dans les phrases. */
export const BANDES: Record<Bande, { un: string; des: string; chef: string; visage: number; armes: WeaponKey[]; xp: number }> = {
  nobushi: { un: 'Nobushi', des: 'Des nobushi', chef: 'le chef des nobushi', visage: 0, armes: ['nodachi', 'yumi', 'wakizashi'], xp: 0 },
  ronin: { un: 'Rōnin', des: 'Des rōnin', chef: 'le chef des rōnin', visage: 3, armes: ['katana', 'nodachi', 'katana'], xp: 10 },
  chasseurs: { un: 'Chasseur', des: 'Des chasseurs de fuyards', chef: 'le chef des chasseurs', visage: 6, armes: ['kanabo', 'yumi', 'nodachi'], xp: 0 },
};
/** Troupe d'emprunt pour les règles : les forces d'un ashigaru, sans son « côte à côte » (coteACote, arena.ts). */
export const CORPS: UnitType = 'soldat';
export const PRISE = 3, PERTE = 5;
/** Au plus dans une année ; jamais à la première marche, ni à celle du château. */
export const PAR_AN = 2, PREMIERE = 2;
type Homme = { name: string; type: UnitType; portrait?: number };
export interface BilanEmbuscade {
  won: boolean; koku: number; kills: number; kits: number; porteurs: number[];
  hommes: (Homme & { cid: number; xp: number; mort?: boolean; blessure?: WoundKey })[];
}
export interface Embuscade {
  bande: Bande; /** province où l'on va */ node: number; step: number; terrain: TerrainKey;
  /** nos hommes (cid) et le nombre de bandits */ nous: number[]; eux: number;
  /** combat fini, pas encore appliqué */ bilan?: BilanEmbuscade;
}
export interface EmbuscadePassee { step: number; bande: Bande; won: boolean; morts: Homme[] }

const destination = (c: Campaign, id: number) => c.nodes.find(n => n.id === id)!;
/** Étapes où l'on peut tomber dans une embuscade cette année : une ou deux, jamais de suite, tirées une fois pour toutes. */
export function etapesPrevues(c: Campaign): number[] {
  const rand = rng(c.seed * 433 + 17), n = rand() < 0.5 ? 1 : PAR_AN, libres = Array.from({ length: Math.max(0, stepsOf(c) - 1 - PREMIERE) }, (_, i) => PREMIERE + i), l: number[] = [];
  while (l.length < n) { const ici = libres.filter(s => l.every(x => Math.abs(x - s) > 1)); if (!ici.length) break; l.push(ici[Math.floor(rand() * ici.length)]); }
  return l.sort((a, b) => a - b);
}
const perduAvant = (c: Campaign) => c.results[c.path[c.path.length - 1]] === 'defaite';
/** Chaque bande une seule fois par année (Hervé, 28/12/2026 : des rōnin deux fois la même année). Pour les rōnin, celui du sanctuaire compte aussi ;
 *  et la route ne prend jamais la dernière rencontre qui reste au sanctuaire : une province déjà montrée changerait. */
function dejaVue(c: Campaign, bande: Bande): boolean {
  if (c.embuscades?.some(e => e.bande === bande)) return true;
  if (bande !== 'ronin') return false;
  const { events } = haltes(c); return events.has('ronin') || events.size >= 2;
}
/** Qui attend sur la route de cette province : toujours la même réponse tant que la campagne n'a pas avancé. */
export function guetteurs(c: Campaign, id: number): Bande | null {
  const s = c.step, faites = c.embuscades || [];
  if (c.genre || c.embuscade || c.clan.length < 2 || s < PREMIERE || s > stepsOf(c) - 2 || !choices(c).some(n => n.id === id)) return null;
  if (faites.length >= PAR_AN || faites.some(e => s - e.step < 2)) return null;
  if (perduAvant(c) && !dejaVue(c, 'chasseurs') && rng(c.seed * 97 + s * 13 + 3)() < 0.5) return 'chasseurs';
  if (!etapesPrevues(c).includes(s)) return null;
  const r = destination(c, id).relief, bande: Bande = r === 'montagne' || r === 'foret' ? 'nobushi' : 'ronin'; return dejaVue(c, bande) ? null : bande;
}
/** Pose l'embuscade : elle reste dans la sauvegarde jusqu'à la reprise de la marche. La redevance du shogun part d'abord, au montant annoncé avant le départ. */
export function tomber(c: Campaign, id: number, bande: Bande): Embuscade {
  verser(c);
  const rand = rng(c.seed * 641 + c.step * 7 + 1), l = c.clan.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const nous = l.slice(0, 3).map(m => m.cid);
  return c.embuscade = { bande, node: id, step: c.step, terrain: PAYS_RELIEF[destination(c, id).relief], nous, eux: Math.min(EUX[bande], nous.length) };
}
const EUX: Record<Bande, number> = { nobushi: 3, ronin: 3, chasseurs: 3 };
const enCours = (c: Campaign): Embuscade => { if (!c.embuscade) throw new Error('Aucune embuscade en cours'); return c.embuscade; };

/** Le combat de l'arène. Les bandits attaquent : s'il s'éternise, ce sont eux qui renoncent. */
export function combat(c: Campaign): Combat {
  const e = enCours(c), B = BANDES[e.bande], kits = porteurs(c), xp = B.xp + XP_ANNEE[(c.annee || 1) - 1];
  const pion = { q: 0, r: 0, leftZone: true, attacking: false, moved: 0 };
  const def = e.nous.map((cid, i): Unit => { const m = c.clan.find(x => x.cid === cid)!; return { ...pion, id: i + 1, owner: 0, revealed: true, type: m.type, weapon: m.weapon, xp: m.xp, xpMax: m.xp + XP_BATAILLE, name: m.name, portrait: m.portrait, wounds: m.wounds.slice(), cid, ...(kits.get(cid) ? { kit: kits.get(cid) } : {}), ...(m.arme?.qualite === 'renom' ? { renom: true } : {}) }; });
  const att = Array.from({ length: e.eux }, (_, i): Unit => ({ ...pion, id: i + 11, owner: 1, revealed: true, type: CORPS, weapon: B.armes[i], xp, name: i ? B.un : 'Chef', portrait: B.visage + i, bande: e.bande }));
  return { q: 0, r: 0, terrain: e.terrain, att, def };
}
export const graine = (c: Campaign) => (c.seed * 101 + enCours(c).step * 59) >>> 0 || 1;

/** Ce que le combat laisse : rien n'est appliqué avant reprendre(). `units` : nos hommes et les bandits après le combat (applyCombat). */
export function regler(c: Campaign, units: Unit[], rep: CombatReport): BilanEmbuscade {
  const e = enCours(c), won = !rep.attWin, rand = rng(c.seed * 613 + e.step * 29 + 11), debout = units.filter(u => u.owner === 0 && !rep.dead.some(d => d.id === u.id)), kills = rep.dead.filter(d => d.owner === 1).length;
  const hommes = e.nous.map(cid => {
    const m = c.clan.find(x => x.cid === cid)!, u = debout.find(x => x.cid === cid), h: BilanEmbuscade['hommes'][number] = { cid, name: m.name, type: m.type, portrait: m.portrait, xp: u?.xp ?? rep.dead.find(d => d.cid === cid)?.xp ?? m.xp };
    if (u) return h;
    const releve = rand() < (won ? SURVIVE.won : SURVIVE.lost), w = WOUND_KEYS[Math.floor(rand() * WOUND_KEYS.length)];
    if (releve && ouvertes(m) < MAX_WOUNDS) h.blessure = w; else h.mort = true;
    return h;
  });
  // les kits de ceux qui n'ont pas combattu ne bougent pas
  const parti = [...porteurs(c)].filter(([cid]) => !e.nous.includes(cid)), reste = debout.filter(u => u.kit);
  return e.bilan = { won, koku: won ? PRISE : -Math.min(PERTE, c.koku), kills, hommes, kits: parti.reduce((a, [, k]) => a + k, 0) + reste.reduce((a, u) => a + u.kit!, 0), porteurs: [...reste.map(u => u.cid!), ...parti.map(([cid]) => cid)] };
}
/** Applique le bilan et rend la province où la marche continue ; null si l'armée est morte (l'année est finie). */
export function reprendre(c: Campaign): MapNode | null {
  const e = enCours(c), b = e.bilan, n = destination(c, e.node); if (!b) throw new Error('Le combat n\'est pas fini');
  const morts: Homme[] = [];
  b.hommes.forEach(h => {
    const m = c.clan.find(x => x.cid === h.cid)!; m.xp = h.xp; if (m.batailles !== undefined) m.batailles++;
    if (!h.mort) { delete m.neuf; if (m.arme) porteurActuel(m.arme)!.batailles++; if (h.blessure) m.wounds.push(h.blessure); return; }
    c.clan = c.clan.filter(x => x !== m); morts.push({ name: m.name, type: m.type, portrait: m.portrait });
    const arme = armeDuMort(c, n, m.arme, m.xp, b.won);
    c.memorial.push({ name: m.name, type: m.type, portrait: m.portrait, xp: m.xp, weapon: m.weapon, ...(m.batailles !== undefined ? { batailles: m.batailles } : {}), province: n.province, ...(c.annee ? { annee: c.annee } : {}), ...(arme ? { arme } : {}) });
  });
  c.koku += b.koku; c.kits = kitsApres(b.kits); c.porteurs = b.porteurs;
  (c.embuscades ||= []).push({ step: e.step, bande: e.bande, won: b.won, morts }); c.embuscade = undefined;
  c.log.push(`${BANDES[e.bande].des} sur la route ${/^[aeiouyâêîôûéèāēīōū]/i.test(n.province) ? 'd\'' : 'de '}${n.province} : ${b.won ? 'repoussés' : 'ils l\'ont emporté'}, ${b.koku > 0 ? '+' : ''}${b.koku} koku${morts.length ? ', morts : ' + morts.map(m => m.name).join(', ') : ''}`);
  if (!c.clan.length) { finir(c, false, 'Ton armée est anéantie.'); return null; }
  if (!c.clan.some((m: Member) => m.cid === c.lord)) { const s = second(c); if (s) { c.lord = s.cid; c.log.push(s.name + ' prend le commandement.'); } }
  return n;
}
