/* Kenbu – l'histoire de la première année, « Les signatures » (textes et déroulé acceptés par Hervé, 26/12/2026), sans affichage.
 * Douze clans ont signé l'acte qui accuse Kamon. Après une victoire, l'héritier du clan battu pose une condition pour retirer sa signature ;
 * trois signatures retirées affaiblissent le dernier ennemi. L'un des douze garde l'acte lui-même (Hervé, 30/12/2026) : s'il le rend, l'accusation tombe pour tous. Kamon l'ignore
 * jusqu'à l'étape 7, où son vieil allié lui dit où il est ; à la fin de l'année, l'acte est remis, puis brûlé. Ici : quand chaque scène arrive, et ce que les réponses coûtent. Les textes sont dans src/ui/recit.ts.
 * Aucune scène tant que l'armée n'a pas de taishō : c'est lui qui parle à Kamon. */
import { TYPES, rng } from './board';
import { retenir } from './moments';
import { type Affaire, RIZ_HERITIER, affaireDue, bouger, corpsAttendu, estAffaire, lameDue, laisserCorps, niveau, tournerAffaire } from './renommee';
import { type SceneOrdre, estChoix, estOrdre, finDue, ordreDue, tournerOrdre } from './ordre';
import { type Campaign, type MapNode, type Member, CLANS, SURVIVE, clanPoints, nextCap, sansTaisho } from './campaign';

export type Scene = 'ordre' | 'rentrent' | 'sceaux' | 'lettres' | 'rendues' | 'heritier' | 'comptes' | 'insigne' | 'ami' | 'remis' | 'envoye' | Demande | SceneOrdre | Affaire;
/** Les demandes de Mikawa (textes, prix et règle acceptés par Hervé, 27/12/2026) : elles viennent toutes les années, même sans l'histoire de la première. */
export type Demande = 'pont' | 'recolte';
export interface Demandes { /** celles de l'année, déjà réglées */ vues: Demande[]; reponse?: 'oui' | 'non'; /** levée de moins à la prochaine bataille */ moins?: boolean }
export type Condition = 'riz' | 'soins' | 'otage';
export interface Heritier {
  clan: string; /** le seigneur est mort au combat : son héritier refuse, sans condition */ mort: boolean;
  condition: Condition; /** condition deux fois plus lourde (parties d'avant le 30/12/2026) */ double?: boolean; /** koku demandés, selon la renommée du clan */ riz?: number;
  reponse?: 'oui' | 'non'; /** l'homme laissé en otage (cid) */ otage?: number;
}
export interface Recit {
  vus: Scene[]; /** clans qui ont retiré leur signature */ retirees: string[]; /** ennemis tombés depuis le départ */ tues: number;
  heritier?: Heritier; /** réponse à « Les comptes » : tout aux maisons des Hishi, ou partagé avec celles d'en face */ comptes?: 'nous' | 'deux';
  /** levée de moins à la prochaine bataille */ moins?: boolean;
  /** la bataille contre le vieil allié, à l'étape 7 : sa page attend, ou il l'a déjà écrite */ ami?: 'victoire' | 'defaite'; /** le seigneur de Kurogane est mort en défendant l'acte */ gardienMort?: boolean;
}
export const nouveauRecit = (): Recit => ({ vus: [], retirees: [], tues: 0 });

/** Kurogane garde l'acte et ne se rencontre qu'à la dernière étape ; Yukishiro, le vieil allié, à l'étape 7, chez lui, en Shinano. */
export const GARDIEN = 'Kurogane', ALLIE = 'Yukishiro';
/** La route de cette année-là : l'est, le nord, puis Shinano par ses voisines, et Ōmi. Listes rangées du nord au sud ; l'ouest attend les années suivantes. */
export const ROUTE_RECIT: string[][] = [[], ['Kai', 'Suruga'], ['Sagami', 'Kazusa', 'Izu'], ['Shimotsuke', 'Musashi'], ['Echigo', 'Kōzuke'], ['Etchū', 'Hida'], ['Shinano']];
export const SIGNATAIRES = CLANS;
/** Clans qu'on peut rencontrer en route pendant cette histoire. */
export const enRoute = (c: { recit?: Recit }, clans = CLANS) => (c.recit ? clans.filter(k => k !== GARDIEN && k !== ALLIE) : clans);
/** Prix d'une condition et des comptes. */
export const RIZ = 6, SOINS = 1, COMPTES = 6;
/** Signatures retirées à partir desquelles des hommes refusent de défendre l'acte : levée −1 pour le dernier ennemi. */
export const ASSEZ = 3;
export const affaibli = (c: Campaign) => (c.recit?.retirees.length || 0) >= ASSEZ;

/** Koku demandés par le village. Le pont demande des hommes, pas du riz : levée −1 à la prochaine bataille. Refuser ne coûte que de la renommée (Hervé, 30/12/2026). */
export const DEMANDES: Record<Demande, number> = { pont: 0, recolte: 12 };
export const estDemande = (s: Scene): s is Demande => s in DEMANDES;
/** Demande qui attend une réponse, avant que le shogun prenne sa part (payer la fait baisser) : une seule la première année, à la fin de l'automne ;
 *  les autres, la récolte à la fin de l'été et le pont à la fin de l'automne. Jamais le pont tant que la levée est déjà baissée : jamais deux levées de moins pour une bataille. */
export function demandeDue(c: Campaign): Demande | null {
  if (c.genre) return null;
  const premiere = (c.annee || 1) === 1, moins = moinsDeLevee(c); if (premiere && c.demandes?.vues.length) return null;
  const d = c.step === 6 ? (premiere && (moins || rng(c.seed * 613 + 5)() < .5) ? 'recolte' : moins ? null : 'pont') : c.step === 4 && !premiere ? 'recolte' : null;
  return d && !c.demandes?.vues.includes(d) ? d : null;
}
export function repondreDemande(c: Campaign, reponse: 'oui' | 'non') {
  const d = demandeDue(c); if (!d) throw new Error('Mikawa ne demande rien');
  if (reponse === 'oui' && c.koku < DEMANDES[d]) throw new Error('Pas assez de koku');
  (c.demandes ||= { vues: [] }).reponse = reponse;
}
/** La prochaine bataille se livre avec une levée de moins (« Les comptes » partagés, ou des hommes envoyés au secours de quelqu'un). */
export const moinsDeLevee = (c: Campaign) => !!(c.recit?.moins || c.demandes?.moins);

/** Un clan déjà affronté ne revient pas : sa place va à un signataire pas encore rencontré. */
export function sansDoublon(c: Campaign) {
  if (!c.recit) return;
  const combat = (n: MapNode) => !!n.clan && n.step > 0 && n.kind !== 'chateau', vus = new Set(c.nodes.filter(n => combat(n) && c.path.includes(n.id)).map(n => n.clan!));
  c.nodes.filter(n => combat(n) && !c.path.includes(n.id) && vus.has(n.clan!)).forEach(n => {
    const libres = enRoute(c).filter(k => !vus.has(k)), pres = c.nodes.filter(x => x !== n && Math.abs(x.step - n.step) <= 1).map(x => x.clan);
    const mieux = libres.filter(k => !pres.includes(k)), l = mieux.length ? mieux : libres;
    if (l.length) n.clan = l[Math.floor(rng(c.seed * 89 + n.id)() * l.length)];
  });
}
/** Le seigneur ennemi tombé au combat : mort ou relevé, comme nos hommes dans un combat perdu. */
export const seigneurMort = (c: Campaign, n: MapNode) => rng(c.seed * 211 + n.id * 17 + (c.current?.retried ? 5 : 0))() >= SURVIVE.lost;

/** Hommes que l'héritier peut garder en otage : tous, sauf celui qui mène l'armée. */
export const otages = (c: Campaign): Member[] => c.clan.filter(m => m.cid !== c.lord);
/** Après une bataille : compte les morts d'en face et, après une victoire en route, prépare la rencontre avec l'héritier. */
export function apresBataille(c: Campaign, n: MapNode, o: { won: boolean; kills: number; seigneurMort?: boolean }) {
  delete c.demandes?.moins; delete c.ordre?.rations;
  const r = c.recit, corps = !!o.seigneurMort && o.won && n.step > 0 && n.kind !== 'chateau' && corpsAttendu(c);
  if (corps) laisserCorps(c, n.clan!); // la première fois, sa page remplace celle de l'héritier, qui garde sa signature
  if (!r) return;
  r.tues += o.kills; delete r.moins; delete r.heritier;
  if (n.kind === 'chateau' && o.won && o.seigneurMort) r.gardienMort = true;
  if (n.clan === ALLIE) { r.ami = o.won ? 'victoire' : 'defaite'; return; } // sa signature ne demande aucune condition
  if (!o.won || n.step === 0 || n.kind === 'chateau' || corps) return;
  const mort = !!o.seigneurMort, l: Condition[] = ['riz', 'soins', ...(c.clan.length > 2 && otages(c).length ? ['otage' as const] : [])];
  r.heritier = { clan: n.clan!, mort, riz: RIZ_HERITIER[niveau(c)], condition: l[Math.floor(rng(c.seed * 401 + n.id)() * l.length)] };
}
export const prix = (h: Heritier) => (h.condition === 'riz' ? h.riz ?? RIZ : SOINS) * (h.double ? 2 : 1);
/** Ce qui manque pour accepter la condition (0 : rien). */
export const manque = (c: Campaign, h: Heritier) => (h.condition === 'otage' ? (otages(c).length ? 0 : 1) : Math.max(0, prix(h) - (h.condition === 'riz' ? c.koku : c.kits)));

/** Réponse à l'héritier, qu'on peut reprendre tant qu'on n'a pas continué. */
export function repondreHeritier(c: Campaign, reponse: 'oui' | 'non', otage?: number) {
  const h = c.recit?.heritier; if (!h || h.mort) throw new Error('Personne n\'attend de réponse');
  if (reponse === 'oui' && manque(c, h)) throw new Error('Tu ne peux pas remplir cette condition');
  if (reponse === 'oui' && h.condition === 'otage') {
    const l = otages(c), m = l.find(x => x.cid === otage) || l.slice().sort((a, b) => TYPES[a.type].cost - TYPES[b.type].cost || a.xp - b.xp)[0];
    h.otage = m.cid;
  } else delete h.otage;
  h.reponse = reponse;
}
export function repondreComptes(c: Campaign, reponse: 'nous' | 'deux') { if (!c.recit) throw new Error('Pas de comptes à régler'); c.recit.comptes = reponse; }
/** Koku versés aux familles : ce que le trésor permet. */
export const comptesDus = (c: Campaign) => Math.min(COMPTES, c.koku);

export type Lieu = 'arrivee' | 'camp' | 'route' | 'fin';
/** Pages qui attendent : `fin` (l'année gagnée, avant sa chronique), `arrivee` (avant la fenêtre de la province), `camp` (en rentrant au camp), `route` (avant la carte). */
export function sceneDue(c: Campaign, lieu: Lieu): Scene | null {
  if (lieu === 'fin') return lameDue(c) || acteDu(c) || finDue(c);
  if (c.status !== 'en_cours' || c.hiver) return null;
  const pose = lieu !== 'arrivee' && libre(c), affaire = pose ? affaireDue(c) : null;
  return (affaire === 'corps' && affaire) || (c.recit && histoire(c, c.recit, lieu)) || (c.ordre && pose && ordreDue(c)) || affaire || (pose ? demandeDue(c) : null);
}
/** Ni bataille, ni rencontre au sanctuaire en cours, ni taishō à nommer : Kamon peut écrire. */
const libre = (c: Campaign) => !(c.current || sansTaisho(c) || (c.rest?.kind === 'sanctuaire' && !c.rest.used));
/** L'année gagnée : l'acte est remis, puis brûlé. */
function acteDu(c: Campaign): Scene | null {
  if (!c.recit || !c.clan.length || c.results[c.nodes.find(n => n.kind === 'chateau')!.id] !== 'victoire') return null;
  return (['remis', 'envoye'] as const).find(s => !c.recit!.vus.includes(s)) || null;
}
function histoire(c: Campaign, r: Recit, lieu: 'arrivee' | 'camp' | 'route'): Scene | null {
  const neuf = (s: Scene) => !r.vus.includes(s);
  // le pourquoi d'abord, avant la carte et « Livrer bataille » (Hervé, 30/12/2026) ; une partie enregistrée juste après ce bouton la lit encore
  if (c.path.length < 2 && !c.step && neuf('ordre')) return lieu === 'camp' ? null : 'ordre';
  if (lieu === 'arrivee') return c.path.length === 2 && neuf('rendues') ? 'rendues' : null;
  if (!libre(c)) return null;
  if (c.step >= 1 && neuf('rentrent')) return 'rentrent';
  if (c.step >= 1 && neuf('sceaux')) return 'sceaux';
  if (r.heritier) return 'heritier';
  if (r.ami && neuf('ami')) return 'ami';
  if (c.step >= 3 && neuf('comptes') && (c.koku >= COMPTES || c.step >= 4) && !moinsDeLevee(c)) return 'comptes';
  if (c.step >= 4 && neuf('insigne')) return 'insigne';
  return lieu === 'route' && c.step === 1 && neuf('lettres') ? 'lettres' : null;
}
/** Il manque une réponse du joueur avant de tourner la page. */
export const attend = (c: Campaign, s: Scene) => (estAffaire(s) ? !c.affaires?.reponse : estDemande(s) ? !c.demandes?.reponse : estOrdre(s) ? estChoix(s) && !c.ordre![s] : s === 'heritier' ? !c.recit!.heritier!.mort && !c.recit!.heritier!.reponse : s === 'comptes' && !c.recit!.comptes);
/** La page est tournée : elle ne revient plus, et la réponse donnée prend effet. */
export function tourner(c: Campaign, s: Scene) {
  if (attend(c, s)) throw new Error('Kamon attend ta réponse');
  bouger(c, retenir(c, s));
  if (estAffaire(s)) return tournerAffaire(c, s);
  if (estOrdre(s)) return tournerOrdre(c, s);
  if (estDemande(s)) {
    const d = c.demandes!, oui = d.reponse === 'oui'; delete d.reponse; d.vues.push(s);
    if (oui && s === 'pont') d.moins = true; else if (oui) c.koku -= DEMANDES[s];
    c.log.push(!oui ? 'Mikawa attendra.' : s === 'pont' ? 'Des hommes rentrent à Mikawa : levée −1 à la prochaine bataille.' : `Mikawa reçoit ${DEMANDES[s]} koku.`); return;
  }
  const r = c.recit!;
  if (s === 'heritier') {
    const h = r.heritier!; delete r.heritier;
    if (h.reponse !== 'oui') { c.log.push(`Le clan ${h.clan} garde sa signature.`); return; }
    if (h.condition === 'riz') c.koku -= prix(h);
    else if (h.condition === 'soins') c.kits -= prix(h);
    else { // l'otage attend l'hiver hors de l'armée, comme les hommes restés au village
      const m = c.clan.find(x => x.cid === h.otage)!; c.clan = c.clan.filter(x => x !== m); m.otage = true; m.chez = h.clan; (c.village ||= []).push(m);
      c.porteurs = c.porteurs?.filter(x => x !== m.cid); c.log.push(`${m.name} reste en otage jusqu'à l'hiver.`);
    }
    r.retirees.push(h.clan); c.log.push(`Le clan ${h.clan} retire sa signature.`); return;
  }
  r.vus.push(s);
  if (s === 'ami') { if (r.ami === 'victoire') { r.retirees.push(ALLIE); c.log.push(`Le clan ${ALLIE} retire sa signature.`); } c.log.push('L\'acte est au fort d\'Ōmi.'); }
  if (s === 'comptes') { c.koku -= comptesDus(c); if (r.comptes === 'deux') r.moins = true; }
}

/** Levée −1 : si l'armée est trop grande pour ce qui reste, un homme demeure à la ferme pendant la prochaine bataille, le moins aguerri et jamais le taishō. */
export function resteALaFerme(c: Campaign): Member | null {
  if (!moinsDeLevee(c) || clanPoints(c) <= nextCap(c)) return null;
  return otages(c).sort((a, b) => TYPES[a.type].cost - TYPES[b.type].cost || a.xp - b.xp || b.cid - a.cid)[0] || null;
}
