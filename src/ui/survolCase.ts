/* Kenbu – nom du terrain d'une case du plateau (choix A d'Hervé, 24/12/2026) : le clic sert déjà à déplacer un pion, donc rien à cliquer.
   La souris s'arrête un instant sur une case : son nom apparaît et reste tant qu'elle bouge dans cette case ; elle en sort, il s'efface. Une seule étiquette à la fois. */
export const ARRET = 450; // ms sans bouger ; plus court, l'étiquette clignoterait au passage

export interface Endroit { x: number; y: number; nom: string }
/** `ou` : ce qu'il y a sous la souris (null : rien à dire) ; `reste` : la souris est-elle encore sur la case affichée ? ; `montrer` : l'affiche, ou l'efface (null). */
export function survolCase(zones: Element[], ou: (e: PointerEvent) => Endroit | null, reste: (e: PointerEvent) => boolean, montrer: (o: Endroit | null) => void) {
  let minuteur = 0, visible = false;
  const effacer = () => { clearTimeout(minuteur); if (visible) { visible = false; montrer(null); } };
  zones.forEach(z => {
    z.addEventListener('pointermove', ev => { const e = ev as PointerEvent; if (visible && !e.buttons && reste(e)) return;
      effacer(); if (e.pointerType === 'touch' || e.buttons) return;
      minuteur = window.setTimeout(() => { const o = ou(e); if (o) { visible = true; montrer(o); } }, ARRET); });
    z.addEventListener('pointerleave', effacer);
  });
  // tout autre geste change ce qu'il y a sous la souris
  ['pointerdown', 'wheel', 'keydown', 'blur', 'resize'].forEach(n => window.addEventListener(n, effacer, { capture: true, passive: true }));
  return effacer;
}
