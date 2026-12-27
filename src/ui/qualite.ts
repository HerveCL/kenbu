/** Kenbu – qualité de l'affichage (demande d'Hervé, 27/12/2026 ; dose B « herbe rase » choisie par lui) : « Élevé » est l'image complète,
 *  « Normal » demande moins à la carte graphique. La netteté (résolution, bords lissés, ombres portées), les figurines, les cases et tous les
 *  repères sont les mêmes dans les deux modes. Le changement se voit tout de suite, rien n'est reconstruit. */
export type Qualite = 'normale' | 'elevee';
export type Lieu = 'arene' | 'plateau';
export interface Leviers { /** part des touffes d'herbe gardées */ herbe: number; /** largeur des touffes, pour que le sol reste couvert */ large: number; /** mesures de brume par point */ brume: number; /** taches d'ombre des feuilles (1 = oui) */ feuilles: number }
const PLEIN: Leviers = { herbe: 1, large: 1, brume: 2, feuilles: 1 };
/** Plateau : plus d'herbe gardée, le champ paraissait nu à un tiers. */
export const LEVIERS: Record<Qualite, Record<Lieu, Leviers>> = {
  elevee: { arene: PLEIN, plateau: PLEIN },
  normale: { arene: { herbe: .35, large: 1.15, brume: 1, feuilles: 0 }, plateau: { herbe: .6, large: 1.12, brume: 1, feuilles: 0 } },
};
export const QUALITES: { v: Qualite; t: string }[] = [{ v: 'normale', t: 'Normal' }, { v: 'elevee', t: 'Élevé' }];
/** Valeurs lues par les matières : un seul tableau partagé, réglé avant chaque dessin. [largeur de l'herbe, mesures de brume] */
export const QUALITE = new Float32Array([1, 2]);
export let leviers: Leviers = PLEIN;

const CLE = 'kenbu.qualite.v1', CLE_DIT = 'kenbu.qualite.dit.v1';
export const lireQualite = (v: string | null): Qualite => v === 'normale' ? 'normale' : 'elevee';
let choisie: Qualite = 'elevee', essai: Qualite | null = null;
try { choisie = lireQualite(localStorage.getItem(CLE)); } catch { /* navigation privée */ }
const abonnes = new Set<() => void>();
/** Prévient quand le mode change, pour redessiner. */
export const surQualite = (f: () => void) => { abonnes.add(f); };
export const qualiteOn = () => essai || choisie;
/** Choix du joueur, gardé sur son ordinateur. */
export function reglerQualite(q: Qualite) { choisie = q; try { localStorage.setItem(CLE, q); } catch { /* navigation privée */ } abonnes.forEach(f => f()); }
/** Atelier (F9) : mode montré sans toucher au choix du joueur ; null le lui rend. */
export function essayerQualite(q: Qualite | null) { if (q === essai) return; essai = q; abonnes.forEach(f => f()); }
/** À appeler juste avant de dessiner : le plateau et l'arène partagent les mêmes matières, pas les mêmes doses. */
export function poserQualite(l: Lieu) { leviers = LEVIERS[qualiteOn()][l]; QUALITE[0] = leviers.large; QUALITE[1] = leviers.brume; }

// ---------- jeu lent ----------
/** Temps moyen entre deux images au-delà duquel « Normal » est proposé (ms) : moins de 36 images par seconde. */
export const LENT = 28;
/** Images de mouvement ignorées au début (matières qui se préparent), puis mesurées. */
export const CHAUFFE = 90, MESUREES = 240;
let avant = 0, vues = 0, somme = 0, surLent: (() => void) | null = null;
/** Demande à être prévenu si le jeu reste lent en « Élevé » ; null arrête la surveillance. */
export function guetterLenteur(f: (() => void) | null) { surLent = f; avant = vues = somme = 0; }
/** Une image vient d'être dessinée en plein mouvement (marche, coup, caméra) ; `bouge` faux : l'écran est au repos, l'intervalle suivant ne compte pas. */
export function noterImage(t: number, bouge: boolean) {
  if (!surLent || choisie !== 'elevee' || essai) return;
  const d = t - avant, suite = avant > 0; avant = bouge ? t : 0;
  if (!suite || !bouge || d > 250) return; // page cachée, chargement : pas la faute de la carte graphique
  if (++vues <= CHAUFFE) return;
  somme += d; if (vues < CHAUFFE + MESUREES) return;
  const lent = somme / MESUREES > LENT; vues = CHAUFFE; somme = 0;
  if (lent) { const f = surLent; surLent = null; f(); }
}
/** « Normal » n'est proposé qu'une fois par ordinateur. */
export const dejaPropose = () => { try { return !!localStorage.getItem(CLE_DIT); } catch { return true; } };
export const noterPropose = () => { try { localStorage.setItem(CLE_DIT, '1'); } catch { /* navigation privée */ } };
