/** Saisons (Hervé, 22/12/2026) : décor seulement, aucune règle ne change. Essai : seulement avec ?saison=…, ou dans une version construite
 *  avec VITE_ESSAI=saisons. Le jeu publié reste en été, avec ses décors actuels, tant qu'Hervé n'a pas validé. */
import * as THREE from 'three';

export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';
export const SAISONS: Saison[] = ['printemps', 'ete', 'automne', 'hiver'];
export const SAISON_NOM: Record<Saison, string> = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver' };
const qs = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
let saison: Saison = SAISONS.includes(qs.get('saison') as Saison) ? qs.get('saison') as Saison : 'ete';
/** Décors détaillés du catalogue (peinture d'origine) autour de l'arène. */
let fin = qs.get('decor') === 'fin' || qs.has('saison') || import.meta.env?.VITE_ESSAI === 'saisons';
export const saisonOn = () => saison, decorFin = () => fin;
/** Neige sur le dessus des objets : la même valeur pour toutes les matières, changée sans rien recharger. */
export const NEIGE = { value: 0 };
export function setSaison(s: Saison, f = fin) { saison = s; fin = f; NEIGE.value = f && s === 'hiver' ? 1 : 0; }
setSaison(saison, fin);

/** Sol peint de la saison (même nom que le sol d'été, suivi de la saison) ; null : garder le sol d'été. */
const SOLS: Partial<Record<Saison, string[]>> = { printemps: ['peint-prairie'], automne: ['peint-prairie'], hiver: ['peint-prairie', 'peint-roche', 'peint-feuilles', 'peint-vase'] };
export function solDeSaison(nom: string) { return fin && SOLS[saison]?.includes(nom) ? nom + '-' + saison : nom; }

/** Teintes des herbes dessinées par le code. */
const HERBES: Partial<Record<Saison, number[]>> = {
  printemps: [0x8fa04e, 0x9db05c, 0x7c8f45, 0xa9b868], automne: [0xa8813f, 0x9a6b35, 0xb08d4e, 0x8a5c30], hiver: [0xa8a89c, 0x94917f, 0xbfc0ba, 0x857f6c],
};
export const herbesDeSaison = (tons: number[]) => (fin && HERBES[saison]) || tons;
/** Plantes absentes en hiver (elles sèchent ou gèlent). */
export const pousse = (k: string) => !(fin && saison === 'hiver' && (k === 'fougere' || k === 'iris'));

/** Neige posée sur ce qui regarde vers le ciel. `part` : épaisseur (1 = pierre ou branche, moins sur les plantes et les dalles plates). */
export function enneiger(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, part: number, apres = '#include <color_fragment>') {
  sh.uniforms.uNeige = NEIGE;
  sh.vertexShader = 'varying vec3 vHaut; varying vec3 vOu;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vHaut = normal; vec4 ou = vec4(transformed, 1.); 
  #ifdef USE_INSTANCING
  ou = instanceMatrix * ou;
  #endif
  vOu = ou.xyz;`);
  sh.fragmentShader = 'uniform float uNeige; varying vec3 vHaut; varying vec3 vOu;\n' + sh.fragmentShader.replace(apres, apres + `
  if (uNeige > 0.) { float l = pow(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .4545);
    float plaques = sin(vOu.x * 9.1 + vOu.z * 5.3) * .5 + sin(vOu.z * 13.7 - vOu.x * 6.1) * .5; // la pierre reste visible par endroits
    float k = smoothstep(.3, .6, normalize(vHaut).y + (l - .35) * .5 + plaques * ${(0.12 + (1 - part) * 0.5).toFixed(2)}) * ${Math.min(1, part + 0.15).toFixed(2)};
    diffuseColor.rgb = mix(diffuseColor.rgb, pow(vec3(.79, .825, .86) * (.86 + l * .3), vec3(2.2)), k); }`);
}
/** Matière existante (couleurs par sommet) qui prend la neige. */
export function matiereNeige<M extends THREE.Material>(m: M, part = 1): M {
  if (!fin) return m;
  m.onBeforeCompile = sh => enneiger(sh as never, part); m.customProgramCacheKey = () => 'neige' + part; return m;
}
