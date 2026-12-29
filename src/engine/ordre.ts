/* Kenbu – l'histoire de la deuxième année, « L'ordre » (huit étapes acceptées par Hervé, 29/12/2026), sans affichage.
 * Le shogun ordonne à Kamon de soumettre les Mitsuboshi : leur loi interdit un impôt qui n'a pas été lu. Ici : la route, quand chaque scène arrive, et ce que
 * coûtent les trois choix. Les textes sont dans src/ui/ordre.ts. Chaque scène est attachée à son étape, quelle que soit la province choisie, bataille gagnée ou perdue. */
import { TYPES } from './board';
import { otages } from './recit';
import type { Campaign, MapNode, Member } from './campaign';

/** Les Mitsuboshi, et les deux hommes qui les mènent (leur place parmi les seigneurs de personnages.ts). */
export const SOUMIS = 'Mitsuboshi', DOAN = { name: 'Doan', portrait: 1 }, GYOBU = { name: 'Gyobu', portrait: 2 };
/** La route : le fleuve Ōi, les montagnes, le nord, l'est, puis la barrière de Kiyomi par l'autre côté. Listes rangées du nord au sud. */
export const ROUTE_ORDRE: string[][] = [['Tōtōmi'], ['Hida', 'Shinano'], ['Etchū', 'Echigo'], ['Kōzuke', 'Shimotsuke'], ['Musashi', 'Kazusa'], ['Kai', 'Sagami'], ['Izu'], ['Suruga']];

export type SceneOrdre = 'mandat' | 'treve' | 'lettre' | 'vivres' | 'offre' | 'moisson' | 'exigence' | 'sel' | 'doan' | 'impot';
/** Scènes de la route, avec le nombre d'étapes livrées qui les amène ; `doan` et `impot` viennent après la dernière bataille gagnée. */
export const SCENES_ORDRE: [SceneOrdre, number][] = [['mandat', 0], ['treve', 1], ['lettre', 2], ['vivres', 3], ['offre', 4], ['moisson', 5], ['exigence', 6], ['sel', 7]];
const FIN: SceneOrdre[] = ['doan', 'impot'];
export const estOrdre = (s: string): s is SceneOrdre => FIN.includes(s as SceneOrdre) || SCENES_ORDRE.some(([x]) => x === s);
export interface Ordre {
  vus: SceneOrdre[];
  /** acheter le riz de l'armée (non : rations réduites) */ vivres?: 'oui' | 'non'; /** laisser finir la moisson (non : avancer) */ moisson?: 'oui' | 'non'; /** suivre le marchand de sel */ sel?: 'oui' | 'non';
  /** l'homme parti avec le guide (cid) */ guide?: number; /** rations réduites jusqu'à la fin de la prochaine bataille */ rations?: boolean;
}
export const nouvelOrdre = (): Ordre => ({ vus: [] });
export type Choix = 'vivres' | 'moisson' | 'sel';
export const estChoix = (s: string): s is Choix => s === 'vivres' || s === 'moisson' || s === 'sel';
/** Prix du riz de l'armée. */
export const VIVRES = 8;

/** Page due pendant la route. */
export const ordreDue = (c: Campaign): SceneOrdre | null => SCENES_ORDRE.find(([s, k]) => c.step >= k && !c.ordre!.vus.includes(s))?.[0] || null;
/** Page due une fois la barrière prise, avant la chronique de l'année. */
export function finDue(c: Campaign): SceneOrdre | null {
  if (!c.ordre || c.results[c.nodes.find(n => n.kind === 'chateau')!.id] !== 'victoire' || !c.clan.length) return null;
  return FIN.find(s => !c.ordre!.vus.includes(s)) || null;
}
/** Ce qui empêche d'accepter ; vide si rien. */
export const refuse = (c: Campaign, s: Choix): string => (s === 'vivres' && c.koku < VIVRES ? `Il te faut ${VIVRES} koku.` : s === 'sel' && !otages(c).length ? 'Ton taishō est seul.' : '');
export function repondreOrdre(c: Campaign, s: Choix, reponse: 'oui' | 'non', guide?: number) {
  const o = c.ordre; if (!o || o.vus.includes(s)) throw new Error('Personne n\'attend de réponse');
  if (reponse === 'oui' && refuse(c, s)) throw new Error(refuse(c, s));
  if (s === 'sel' && reponse === 'oui') o.guide = (otages(c).find(m => m.cid === guide) || otages(c).sort((a, b) => TYPES[a.type].cost - TYPES[b.type].cost || a.xp - b.xp)[0]).cid; else if (s === 'sel') delete o.guide;
  o[s] = reponse;
}
export function tournerOrdre(c: Campaign, s: SceneOrdre) {
  const o = c.ordre!; o.vus.push(s);
  if (s === 'vivres') { if (o.vivres === 'oui') { c.koku -= VIVRES; c.log.push(`Riz acheté aux villages : ${VIVRES} koku.`); } else { o.rations = true; c.log.push('Rations réduites : PV −1 par homme à la prochaine bataille.'); } }
  if (s === 'moisson') c.log.push(o.moisson === 'oui' ? 'La moisson est rentrée. Doan a reçu des hommes.' : 'L\'armée est passée avant la moisson. Les villages ont fermé leurs portes.');
  if (s === 'sel' && o.sel === 'oui') c.log.push(`${guideDe(c)?.name} est parti avec le marchand de sel.`);
}
/** La barrière n'a qu'une garnison : levée −1, sauf si Doan a eu le temps de recevoir des hommes (la moisson attendue). Mesuré le 29/12/2026 : sans cela, une année gagnée sur trois. */
export const garnison = (c: Campaign, n: MapNode) => !!c.ordre && n.kind === 'chateau' && c.ordre.moisson !== 'oui';
/** La barrière est prise par-derrière : ses hommes perdent leur bonus de zone. */
export const contournee = (c: Campaign, n: MapNode) => n.kind === 'chateau' && c.ordre?.sel === 'oui' && !!guideDe(c);
/** L'homme qui guide le détour : il manque la dernière bataille. */
export const guideDe = (c: Campaign): Member | undefined => (c.ordre?.guide === undefined ? undefined : c.clan.find(m => m.cid === c.ordre!.guide && m.cid !== c.lord));
/** Dernier camp : les villages dont on a pris la route avant la moisson ne donnent ni hommes ni soins. */
export const villagesFermes = (c: Campaign) => c.ordre?.moisson === 'non' && c.step === 7;
/** Celui qui mène les Mitsuboshi dans cette province. */
export const meneurDe = (c: Campaign, n: MapNode) => (c.ordre && n.clan === SOUMIS ? (n.kind === 'chateau' ? DOAN : GYOBU) : null);
