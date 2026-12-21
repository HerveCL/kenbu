/** Version allégée du jeu, pour les tests et les captures de Claude (Hervé, 21/12/2026 : les demandes devenaient très longues).
 *  ?leger dans l'adresse : sans ombres portées, sans lissage des bords, à la résolution de l'écran (pas ×2), figurines d'avant
 *  (≈ 10 000 facettes au lieu de 50 000 à 65 000), et les objets du décor sans leur contour à l'encre. Mêmes règles, même interface,
 *  mêmes objets aux mêmes places : seul le dessin est moins fin. Le jeu publié, sans ?leger, ne change pas. */
export function legerOn(search = typeof location === 'undefined' ? '' : location.search) {
  const v = new URLSearchParams(search).get('leger');
  return v !== null && v !== 'non' && v !== '0';
}
/** Réglages du moteur de dessin selon la version (complète ou allégée). */
export function rendu(leger = legerOn()) {
  return { antialias: !leger, ombres: !leger, pixelRatio: leger ? 1 : Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2), contourObjets: !leger };
}
