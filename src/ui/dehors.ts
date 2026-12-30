/* Kenbu – un clic en dehors d'une fenêtre qu'on consulte la ferme, comme Échap (demande d'Hervé, 30/12/2026).
   Jamais une fenêtre qui attend une réponse (bilan, histoire, composition du clan). Le geste doit commencer ET finir dehors :
   un curseur de volume lâché à côté de la feuille ne la ferme pas. */
let appui: Element | null = null, note = false;
/** Où le bouton de la souris s'est enfoncé, avant tout autre écouteur ; une petite note ouverte (usages) part seule d'abord. */
export function noterAppui(t: EventTarget | null, noteOuverte = false) { appui = t as Element | null; note = noteOuverte; }
if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => noterAppui(e.target, !!document.querySelector('.unote')), { capture: true, passive: true });
/** Le clic s'est-il fait entièrement hors de `dedans` (sélecteur de la feuille et de ce qui la commande) ? */
export function dehors(e: { target: EventTarget | null }, dedans: string): boolean {
  return !note && [e.target as Element | null, appui].every(t => !t?.closest || !t.closest(dedans));
}
