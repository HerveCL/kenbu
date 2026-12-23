/* Kenbu – horloge des gestes de l'arène (Hervé, 23/12/2026 : combat automatique trop lent, vitesse ×2).
   Marches, coups, chutes, caméra, bruitages et attentes de l'arène comptent tous en « ms de jeu » : accélérer l'horloge
   accélère tout ensemble, sans rien décaler. À la vitesse 1, elle suit exactement performance.now(). */
let vitesse = 1, reel0 = 0, jeu0 = 0;
/** Heure de jeu (ms) à l'heure réelle `reel`. */
export const maintenant = (reel = performance.now()) => jeu0 + (reel - reel0) * vitesse;
/** Vitesse en cours : 1, ou 2 pendant un combat automatique accéléré. */
export const cadence = () => vitesse;
/** Change la vitesse sans saut : un geste commencé continue d'où il en est. */
export function reglerCadence(v: number, reel = performance.now()) {
  if (v === vitesse) return;
  jeu0 = maintenant(reel); reel0 = reel; vitesse = v;
}
