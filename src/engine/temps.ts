/* Kenbu – temps de la campagne (Hervé, 22/12/2026) : une année de marche, deux étapes par saison, du printemps en Mikawa à l'hiver au château.
 * Décor seulement, aucune règle n'en dépend. Rien dans la sauvegarde : la date se déduit de l'étape et de la longueur de la route. */
export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';
export const SAISONS: { key: Saison; nom: string; kanji: string; /** premier jour */ jour: number }[] = [
  { key: 'printemps', nom: 'Printemps', kanji: '春', jour: 1 }, { key: 'ete', nom: 'Été', kanji: '夏', jour: 92 },
  { key: 'automne', nom: 'Automne', kanji: '秋', jour: 184 }, { key: 'hiver', nom: 'Hiver', kanji: '冬', jour: 275 },
];
/** Une armée à pied avec ses bagages. */
export const KM_PAR_JOUR = 20;
export const saisonDu = (jour: number) => [...SAISONS].reverse().find(s => jour >= s.jour) || SAISONS[0];
/** Jour d'arrivée à une étape (0 : départ). `km` : longueur de la route qui y mène ; une longue route fait arriver plus tard,
 *  sans jamais changer la saison de l'étape. */
export function jourEtape(step: number, steps: number, km = 0): number {
  if (step <= 0) return 1;
  return Math.ceil(step * 365 / steps) + 1 + Math.min(24, Math.round(km / KM_PAR_JOUR));
}
