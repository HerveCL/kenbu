/** Heure de la journée du décor PC (essai demandé par Hervé le 22/12/2026) : aube, plein jour, crépuscule, nuit.
 *  Sans ?heure= dans l'adresse, rien ne change : le jeu garde sa lumière habituelle (la même que « jour »).
 *  Ce fichier ne contient que les réglages et le choix de l'heure ; la mise en lumière est dans ambiance3d.ts. */
export type Heure = 'aube' | 'jour' | 'crepuscule' | 'nuit';
export const HEURES: Heure[] = ['aube', 'jour', 'crepuscule', 'nuit'];
export const HEURE_NOM: Record<Heure, string> = { aube: 'Aube', jour: 'Plein jour', crepuscule: 'Crépuscule', nuit: 'Nuit' };

export interface ReglageHeure {
  /** Soleil (ou lune) : couleur, force, direction à l'écran (degrés : 0 = droite, 90 = fond, 180 = gauche) et hauteur au-dessus de l'horizon. */
  soleil: number; force: number; cap: number; hauteur: number;
  /** Noirceur des ombres portées (1 = pleine). */
  ombre: number;
  /** Lumière d'ambiance : ciel, sol, force. */
  ciel: number; sol: number; ambiance: number;
  /** Contre-jour, qui détache les silhouettes. */
  contre: number; contreForce: number;
  /** Lumière propre des figurines : elles restent lisibles quand le décor s'assombrit. */
  figurines: number;
  /** Fond, brume (couleur, opacité ×) et distance de la brume sur le plateau (×). */
  fond: number; brume: number; brumeForce: number; brumeLoin: number;
  /** Teinte de l'image, du côté du soleil au côté opposé (multipliée ; blanc = aucune). */
  teinte: [string, string];
  /** Eau du marais : teinte, ciel reflété (bas, haut), éclats. */
  eau: number; cielBas: number; cielHaut: number; eclats: number;
  /** Poussières ou lucioles dans l'air : couleur, nombre, taille ; lucioles : elles clignotent. */
  air?: { couleur: number; n: number; taille: number; lucioles?: boolean };
  /** Lumière ajoutée dans les arènes au sol sombre (×), pour garder les cases lisibles. */
  sombre?: { bambou: number; riziere: number };
  /** Traits de la grille éclaircis (0 = encre). */
  grille?: number;
  /** Lanternes de pierre allumées. */
  lanternes?: boolean;
}

export const REGLAGES: Record<Heure, ReglageHeure> = {
  aube: { soleil: 0xffc6a6, force: 2.9, cap: 165, hauteur: 21, ombre: 0.75, ciel: 0xc3cdee, sol: 0x7a6f8c, ambiance: 1.7, contre: 0xb9c4e6, contreForce: 0.6, figurines: 0.06,
    fond: 0xc9bdca, brume: 0xf3dfdf, brumeForce: 1.3, brumeLoin: 0.62, teinte: ['#ffeee4', '#cfd6f2'], eau: 0xe6dfe6, cielBas: 0xd8b9ae, cielHaut: 0x8f96ab, eclats: 0xffdcc0,
    air: { couleur: 0xfff3e4, n: 70, taille: 0.05 } },
  // plein jour : exactement la lumière validée du jeu (INK dans estampe3d.ts) ; cap et hauteur ne servent pas (voir ambiance3d.ts)
  jour: { soleil: 0xfff3e2, force: 2.7, cap: 143, hauteur: 29, ombre: 1, ciel: 0xeee8da, sol: 0x6e6450, ambiance: 1.35, contre: 0x7f95c0, contreForce: 0.45, figurines: 0,
    fond: 0xcfc6b0, brume: 0xefe9dc, brumeForce: 1, brumeLoin: 1, teinte: ['#ffffff', '#ffffff'], eau: 0xffffff, cielBas: 0x6f7b78, cielHaut: 0x4a585d, eclats: 0xfff1dc },
  crepuscule: { soleil: 0xffb27a, force: 3.0, cap: 22, hauteur: 19, ombre: 0.82, ciel: 0xc4bcd6, sol: 0x66545a, ambiance: 1.35, contre: 0x8a86c8, contreForce: 0.7, figurines: 0.08,
    fond: 0xa98585, brume: 0xecb79c, brumeForce: 0.8, brumeLoin: 0.95, teinte: ['#fff0dc', '#c6b8d2'], eau: 0xe0b9a4, cielBas: 0xe0895a, cielHaut: 0x6a5a78, eclats: 0xffb070,
    air: { couleur: 0xffd79a, n: 110, taille: 0.045 }, lanternes: true, sombre: { bambou: 1.35, riziere: 1.2 } },
  nuit: { soleil: 0xa9c2f2, force: 1.45, cap: 55, hauteur: 42, ombre: 0.85, ciel: 0x6f86b8, sol: 0x343a54, ambiance: 0.95, contre: 0xaac0f0, contreForce: 0.55, figurines: 0.2,
    fond: 0x1f2738, brume: 0x5c6c8e, brumeForce: 0.55, brumeLoin: 0.95, teinte: ['#e8eeff', '#8f9bc4'], eau: 0x54658c, cielBas: 0x5b6f9a, cielHaut: 0x1c2740, eclats: 0xcfdcff,
    air: { couleur: 0xe6ee8a, n: 42, taille: 0.085, lucioles: true }, lanternes: true, sombre: { bambou: 2.1, riziere: 1.75 }, grille: 26 },
};

export function lireHeure(search: string): Heure | null {
  const v = (new URLSearchParams(search).get('heure') || '').toLowerCase();
  return (HEURES as string[]).includes(v) ? v as Heure : null;
}
let heure: Heure | null = typeof location === 'undefined' ? null : lireHeure(location.search);
const abonnes = new Set<() => void>();
export const heureOn = () => heure;
export function setHeure(h: Heure | null) { if (h === heure) return; heure = h; abonnes.forEach(f => f()); }
export function surHeure(f: () => void) { abonnes.add(f); }
if (typeof window !== 'undefined') (window as unknown as { kenbuHeure: typeof setHeure }).kenbuHeure = setHeure; // captures et essai
