/** Heure de la journée du décor PC (Hervé, 22/12/2026) : aube, plein jour, crépuscule, nuit ; une heure fixe par bataille.
 *  « Plein jour » garde la lumière validée du jeu. ?heure=nuit impose une heure (captures, comparaisons).
 *  Ce fichier ne contient que les réglages et le choix de l'heure ; la mise en lumière est dans ambiance3d.ts. */
import { rng } from '../engine/board';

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
  /** Fond, brume au ras du sol (brume3d.ts : couleur, épaisseur × ; 0 = aucune, comme en plein jour et au crépuscule : Hervé, 22/12/2026)
   *  et distance à laquelle le sol se perd dans la couleur du fond (×). */
  fond: number; brume: number; brumeForce: number; brumeLoin: number;
  /** Teinte de l'image, du côté du soleil au côté opposé (multipliée ; blanc = aucune). */
  teinte: [string, string];
  /** Eau du marais : teinte, ciel reflété (bas, haut), éclats. */
  eau: number; cielBas: number; cielHaut: number; eclats: number;
  /** Lucioles (la nuit seulement, Hervé, 22/12/2026) : couleur, nombre, taille du halo. */
  lucioles?: { couleur: number; n: number; taille: number };
  /** Lumière ajoutée dans les arènes au sol sombre (×), pour garder les cases lisibles. */
  sombre?: { bambou: number; riziere: number };
  /** Traits de la grille éclaircis (0 = encre). */
  grille?: number;
  /** Lanternes de pierre allumées. */
  lanternes?: boolean;
}

export const REGLAGES: Record<Heure, ReglageHeure> = {
  aube: { soleil: 0xffc6a6, force: 2.9, cap: 165, hauteur: 21, ombre: 0.75, ciel: 0xc3cdee, sol: 0x7a6f8c, ambiance: 1.7, contre: 0xb9c4e6, contreForce: 0.6, figurines: 0.06,
    fond: 0xc9bdca, brume: 0xf3dfdf, brumeForce: 1, brumeLoin: 0.62, teinte: ['#ffeee4', '#cfd6f2'], eau: 0xe6dfe6, cielBas: 0xd8b9ae, cielHaut: 0x8f96ab, eclats: 0xffdcc0 },
  // plein jour : exactement la lumière validée du jeu (INK dans estampe3d.ts) ; cap et hauteur ne servent pas (voir ambiance3d.ts)
  jour: { soleil: 0xfff3e2, force: 2.7, cap: 143, hauteur: 29, ombre: 1, ciel: 0xeee8da, sol: 0x6e6450, ambiance: 1.35, contre: 0x7f95c0, contreForce: 0.45, figurines: 0,
    fond: 0xcfc6b0, brume: 0xefe9dc, brumeForce: 0, brumeLoin: 1, teinte: ['#ffffff', '#ffffff'], eau: 0xffffff, cielBas: 0x6f7b78, cielHaut: 0x4a585d, eclats: 0xfff1dc },
  crepuscule: { soleil: 0xffb27a, force: 3.0, cap: 22, hauteur: 19, ombre: 0.82, ciel: 0xc4bcd6, sol: 0x66545a, ambiance: 1.35, contre: 0x8a86c8, contreForce: 0.7, figurines: 0.08,
    fond: 0xa98585, brume: 0xecb79c, brumeForce: 0, brumeLoin: 0.95, teinte: ['#fff0dc', '#c6b8d2'], eau: 0xe0b9a4, cielBas: 0xe0895a, cielHaut: 0x6a5a78, eclats: 0xffb070,
    lanternes: true, sombre: { bambou: 1.1, riziere: 1.2 } },
  nuit: { soleil: 0xa9c2f2, force: 1.45, cap: 55, hauteur: 42, ombre: 0.85, ciel: 0x6f86b8, sol: 0x343a54, ambiance: 0.95, contre: 0xaac0f0, contreForce: 0.55, figurines: 0.2,
    fond: 0x1f2738, brume: 0x5c6c8e, brumeForce: 0.8, brumeLoin: 0.95, teinte: ['#e8eeff', '#8f9bc4'], eau: 0x54658c, cielBas: 0x5b6f9a, cielHaut: 0x1c2740, eclats: 0xcfdcff,
    lucioles: { couleur: 0xe6ee8a, n: 42, taille: 0.09 }, lanternes: true, sombre: { bambou: 1.75, riziere: 1.75 }, grille: 26 },
};

export function lireHeure(search: string): Heure | null {
  const v = (new URLSearchParams(search).get('heure') || '').toLowerCase();
  return (HEURES as string[]).includes(v) ? v as Heure : null;
}
const imposee = typeof location === 'undefined' ? null : lireHeure(location.search);
let heure: Heure = imposee || 'jour';
const abonnes = new Set<() => void>();
export const heureOn = () => heure;
export function setHeure(h: Heure) { if (h === heure) return; heure = h; abonnes.forEach(f => f()); }
/** Heure d'une bataille qui commence ou se reprend (?heure= garde la main). */
export function poserHeure(h: Heure) { setHeure(imposee || h); }
/** Partie simple : heure tirée de la partie, la même du début à la fin et quand on la reprend. */
export function heurePartie(seed: number): Heure { return HEURES[Math.floor(rng(seed * 7907 + 3)() * HEURES.length)]; }
/** Campagne : 1re bataille en plein jour, puis l'heure change à chaque étape (jamais deux fois la même de suite). */
export function heureProvince(seed: number, etape: number, id: number): Heure {
  if (!etape) return 'jour';
  const deux: Heure[] = etape % 2 ? ['nuit', 'aube'] : ['jour', 'crepuscule'];
  return deux[Math.floor(rng(seed * 7907 + id * 131 + 3)() * 2)];
}
export function surHeure(f: () => void) { abonnes.add(f); }
if (typeof window !== 'undefined') (window as unknown as { kenbuHeure: typeof setHeure }).kenbuHeure = setHeure; // captures et essai
