/** Réglages de l'affichage (menu Options, Hervé, 22/12/2026) : caméra (sens de rotation et d'inclinaison, vitesse), scènes des coups décisifs (26/12/2026). Gardés sur l'ordinateur du joueur. */
export type Vitesse = 'lente' | 'normale' | 'rapide';
export interface Commandes { invX: boolean; invY: boolean; vitesse: Vitesse; scenes: boolean }
const CLE = 'kenbu.commandes.v1';
export const VITESSES: Record<Vitesse, number> = { lente: .55, normale: 1, rapide: 1.7 };
export const commandes: Commandes = { invX: false, invY: false, vitesse: 'normale', scenes: true };
/** Relit des réglages enregistrés ; tout ce qui n'est pas reconnu garde sa valeur de départ. */
export function lireCommandes(json: string | null) {
  try {
    const s = JSON.parse(json || 'null') as Partial<Commandes> | null; if (!s) return;
    if (typeof s.invX === 'boolean') commandes.invX = s.invX;
    if (typeof s.invY === 'boolean') commandes.invY = s.invY;
    if (typeof s.scenes === 'boolean') commandes.scenes = s.scenes;
    if (s.vitesse && Object.hasOwn(VITESSES, s.vitesse)) commandes.vitesse = s.vitesse;
  } catch { /* réglages de départ */ }
}
try { lireCommandes(localStorage.getItem(CLE)); } catch { /* navigation privée */ }
export function reglerCommandes(c: Partial<Commandes>) {
  Object.assign(commandes, c);
  try { localStorage.setItem(CLE, JSON.stringify(commandes)); } catch { /* navigation privée */ }
}
/** Rotation et inclinaison demandées à la souris ou au clavier, dans le sens et à la vitesse choisis. */
export const tourner = (a: number) => a * (commandes.invX ? -1 : 1) * VITESSES[commandes.vitesse];
export const incliner = (a: number) => a * (commandes.invY ? -1 : 1) * VITESSES[commandes.vitesse];
/** Le zoom et le déplacement de la vue gardent leur sens ; seul le zoom suit la vitesse. */
export const zoomer = (a: number) => a * VITESSES[commandes.vitesse];
