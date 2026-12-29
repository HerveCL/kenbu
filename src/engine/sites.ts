/* Kenbu – le site où finit chaque année (Hervé, 29/12/2026 : les années ne finissent pas toutes au château), sans affichage.
 * La dernière étape garde sa clé interne `chateau` ; ici, ses mots et son décor, selon la province. */
export interface Site { le: string; du: string; au: string; /** nom court, pour la légende et les titres */ court: string; feminin: boolean; /** décor de la bataille (lieux.ts) */ lieu: 'fort' | 'barriere' }
const SITES: Record<string, Site> = {
  'Ōmi': { le: 'le fort d\'Ōmi', du: 'du fort d\'Ōmi', au: 'au fort d\'Ōmi', court: 'Fort', feminin: false, lieu: 'fort' },
  Suruga: { le: 'la barrière de Kiyomi', du: 'de la barrière de Kiyomi', au: 'à la barrière de Kiyomi', court: 'Barrière', feminin: true, lieu: 'barriere' },
};
export const siteDe = (province?: string): Site => SITES[province || ''] || SITES['Ōmi'];
/** Site au bout de la carte en cours. */
export const siteFinal = (c: { nodes: { kind: string; province: string }[] }): Site => siteDe(c.nodes.find(n => n.kind === 'chateau')?.province);
