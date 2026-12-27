/** Kenbu – qualité de l'affichage (demande d'Hervé, 27/12/2026) : « Élevé » est l'image complète ; « Normal » demande moins à la carte graphique.
 *  La netteté (résolution, bords lissés, ombres portées), les figurines, les cases et tous les repères sont les mêmes dans les deux modes. */
export type Qualite = 'normale' | 'elevee';
export interface Leviers { /** part des touffes d'herbe gardées */ herbe: number; /** largeur des touffes, pour que le sol reste couvert */ large: number; /** mesures de brume par point */ brume: number; /** taches d'ombre des feuilles (1 = oui) */ feuilles: number }
export const LEVIERS: Record<Qualite, Leviers> = { elevee: { herbe: 1, large: 1, brume: 2, feuilles: 1 }, normale: { herbe: 0.5, large: 1.3, brume: 1, feuilles: 1 } };
/** Valeurs lues par les matières : un Float32Array partagé, à changer avant de dessiner. [largeur de l'herbe, mesures de brume] */
export const QUALITE = new Float32Array([1, 2]);
export const leviers: Leviers = { ...LEVIERS.elevee };
export function appliquerLeviers(l: Partial<Leviers>) { Object.assign(leviers, l); QUALITE[0] = leviers.large; QUALITE[1] = leviers.brume; }
