/** Kenbu – hasard lissé partagé par la brume (brume3d.ts) et les ombres de feuilles (ombres3d.ts). Une petite image de 256 × 256 valeurs tirées une fois
 *  pour toutes : la carte graphique y lit directement une valeur adoucie, au lieu d'en recalculer quatre à chaque point de l'écran (Hervé, 26/12/2026 :
 *  arènes à 38-57 images par seconde à l'aube et la nuit, quand toutes les matières calculent la brume). Même dessin, bien moins de travail. */
import * as THREE from 'three';

const N = 256;
export const BRUIT = (() => {
  const d = new Uint8Array(N * N); let a = 20261226;
  for (let i = 0; i < d.length; i++) { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = (t ^ (t >>> 14)) >>> 24; }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  t.clone = () => t; // three.js recopie les réglages de chaque matière : l'image, elle, reste unique
  return t;
})();
/** Bruit lissé de 0 à 1, un tirage par unité ; se répète toutes les 256 unités. Écrit une seule fois même si brume et ombres le demandent toutes les deux. */
export const BRUIT_GLSL = `
#ifndef KENBU_BRUIT
#define KENBU_BRUIT
uniform sampler2D uBruit;
float bruitLisse( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f ); return texture2D( uBruit, ( i + f + .5 ) / ${N}. ).r; }
#endif
`;
