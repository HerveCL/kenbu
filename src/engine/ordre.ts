/* Kenbu – l'histoire de la deuxième année, « L'ordre » (huit étapes acceptées par Hervé, 29/12/2026), sans affichage.
 * Le shogun ordonne à Kamon de soumettre les Mitsuboshi : leur loi interdit un impôt qui n'a pas été lu. Ici : la route, quand chaque scène arrive, et ce que
 * coûtent les trois choix. Les textes sont dans src/ui/ordre.ts. Chaque scène est attachée à son étape, quelle que soit la province choisie, bataille gagnée ou perdue. */
import type { Campaign, MapNode } from './campaign';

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
  /** acheter le riz de l'armée (non : rations réduites) */ vivres?: 'oui' | 'non'; /** laisser finir la moisson avant de prendre des porteurs (non : les emmener tout de suite) */ moisson?: 'oui' | 'non'; /** payer le sentier du marchand de sel */ sel?: 'oui' | 'non';
  /** rations réduites jusqu'à la fin de la prochaine bataille */ rations?: boolean;
}
export const nouvelOrdre = (): Ordre => ({ vus: [] });
export type Choix = 'vivres' | 'moisson' | 'sel';
export const estChoix = (s: string): s is Choix => s === 'vivres' || s === 'moisson' || s === 'sel';
/** Prix du riz de l'armée, et du sentier que montre le marchand de sel (Hervé, 29/12/2026 : des koku, plutôt qu'un homme qui part avec lui). */
export const VIVRES = 8, SENTIER = 12, PRIX: Partial<Record<Choix, number>> = { vivres: VIVRES, sel: SENTIER };

/** Page due pendant la route. */
export const ordreDue = (c: Campaign): SceneOrdre | null => SCENES_ORDRE.find(([s, k]) => c.step >= k && !c.ordre!.vus.includes(s))?.[0] || null;
/** Page due une fois la barrière prise, avant la chronique de l'année. */
export function finDue(c: Campaign): SceneOrdre | null {
  if (!c.ordre || c.results[c.nodes.find(n => n.kind === 'chateau')!.id] !== 'victoire' || !c.clan.length) return null;
  return FIN.find(s => !c.ordre!.vus.includes(s)) || null;
}
/** Ce qui empêche d'accepter ; vide si rien. */
export const refuse = (c: Campaign, s: Choix): string => (c.koku < (PRIX[s] || 0) ? `Il te faut ${PRIX[s]} koku.` : '');
export function repondreOrdre(c: Campaign, s: Choix, reponse: 'oui' | 'non') {
  const o = c.ordre; if (!o || o.vus.includes(s)) throw new Error('Personne n\'attend de réponse');
  if (reponse === 'oui' && refuse(c, s)) throw new Error(refuse(c, s));
  o[s] = reponse;
}
export function tournerOrdre(c: Campaign, s: SceneOrdre) {
  const o = c.ordre!; o.vus.push(s);
  if (s === 'vivres') { if (o.vivres === 'oui') { c.koku -= VIVRES; c.log.push(`Riz acheté aux villages : ${VIVRES} koku.`); } else { o.rations = true; c.log.push('Rations réduites : PV −1 par homme à la prochaine bataille.'); } }
  if (s === 'moisson') c.log.push(o.moisson === 'oui' ? 'La moisson est rentrée. Doan a reçu des hommes.' : 'Les porteurs sont partis avant la fin de la moisson. Les villages ont fermé leurs portes.');
  if (s === 'sel' && o.sel === 'oui') { c.koku -= SENTIER; c.log.push(`Sentier du marchand de sel : ${SENTIER} koku.`); }
}
/** La barrière n'a qu'une garnison : levée −1, sauf si Doan a eu le temps de recevoir des hommes (la moisson attendue). Mesuré le 29/12/2026 : sans cela, une année gagnée sur trois. */
export const garnison = (c: Campaign, n: MapNode) => !!c.ordre && n.kind === 'chateau' && c.ordre.moisson !== 'oui';
/** La barrière est prise par-derrière : ses hommes perdent leur bonus de zone. */
export const contournee = (c: Campaign, n: MapNode) => n.kind === 'chateau' && c.ordre?.sel === 'oui';
/** Dernier camp : les villages dont on a emmené les porteurs avant la fin de la moisson ne donnent ni hommes ni soins. */
export const villagesFermes = (c: Campaign) => c.ordre?.moisson === 'non' && c.step === 7;
/** Celui qui mène les Mitsuboshi dans cette province. */
export const meneurDe = (c: Campaign, n: MapNode) => (c.ordre && n.clan === SOUMIS ? (n.kind === 'chateau' ? DOAN : GYOBU) : null);
