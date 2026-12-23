/** Saisons (Hervé, 22/12/2026, validées le soir même) : décor seulement, aucune règle ne change. Une saison fixe par bataille, comme l'heure :
 *  celle de la marche en campagne (engine/temps.ts), tirée de la partie en partie simple. ?saison=hiver en impose une (captures, comparaisons). */
import * as THREE from 'three';
import { rng } from '../engine/board';
import { SAISONS as CALENDRIER, type Saison } from '../engine/temps';

export type { Saison };
export const SAISONS: Saison[] = CALENDRIER.map(s => s.key);
export const SAISON_NOM = Object.fromEntries(CALENDRIER.map(s => [s.key, s.nom])) as Record<Saison, string>;
export function lireSaison(search: string): Saison | null {
  const v = new URLSearchParams(search).get('saison') as Saison | null;
  return v && SAISONS.includes(v) ? v : null;
}
const imposee = typeof location === 'undefined' ? null : lireSaison(location.search);
let saison: Saison = imposee || 'ete';
export const saisonOn = () => saison;
/** Neige sur le dessus des objets : la même valeur pour toutes les matières, changée sans rien recharger. */
export const NEIGE = { value: 0 };
/** Teinte des herbes hautes et des buissons du catalogue (sinon gris-vert toute l'année), et part de leurs fleurs blanches : au printemps surtout. */
export const PLANTES = { herbes: { value: new THREE.Color() }, buisson: { value: new THREE.Color() }, fleurs: { value: 0 } };
const TONS: Record<Saison, [number, number, number]> = { printemps: [0x84904f, 0x768a4e, 1], ete: [0x788046, 0x667a48, 0.3], automne: [0x8f7647, 0x8f6a46, 0], hiver: [0x9a9078, 0x857a64, 0] };
export function setSaison(s: Saison) {
  saison = s; NEIGE.value = s === 'hiver' ? 1 : 0;
  const [h, b, f] = TONS[s]; PLANTES.herbes.value.setHex(h, THREE.LinearSRGBColorSpace); PLANTES.buisson.value.setHex(b, THREE.LinearSRGBColorSpace); PLANTES.fleurs.value = f;
}
setSaison(saison);
/** Saison d'une bataille qui commence ou se reprend (?saison= garde la main). */
export function poserSaison(s: Saison) { setSaison(imposee || s); }
/** Partie simple : saison tirée de la partie, la même du début à la fin et quand on la reprend. */
export function saisonPartie(seed: number): Saison { return SAISONS[Math.floor(rng(seed * 6151 + 17)() * SAISONS.length)]; }

/** Sol peint de la saison (même nom que le sol d'été, suivi de la saison) ; null : garder le sol d'été. */
const SOLS: Partial<Record<Saison, string[]>> = { printemps: ['peint-prairie'], automne: ['peint-prairie', 'peint-mousse'], hiver: ['peint-prairie', 'peint-roche', 'peint-mousse', 'peint-vase'] };
export function solDeSaison(nom: string) { return SOLS[saison]?.includes(nom) ? nom + '-' + saison : nom; }

/** Teintes des herbes dessinées par le code. */
const HERBES: Partial<Record<Saison, number[]>> = {
  printemps: [0x8fa04e, 0x9db05c, 0x7c8f45, 0xa9b868], automne: [0xa8813f, 0x9a6b35, 0xb08d4e, 0x8a5c30], hiver: [0xa8a89c, 0x94917f, 0xbfc0ba, 0x857f6c],
};
export const herbesDeSaison = (tons: number[]) => HERBES[saison] || tons;
/** Plantes absentes en hiver (elles sèchent ou gèlent). */
export const pousse = (k: string) => !(saison === 'hiver' && (k.startsWith('fougere') || k === 'iris'));

/** Lucioles : seulement aux nuits de printemps et d'été ; dans la neige, on les prenait pour des étincelles (22/12/2026). */
export const aLucioles = () => saison === 'printemps' || saison === 'ete';

/** Neige posée sur ce qui regarde vers le ciel. `part` : épaisseur (1 = pierre ou branche, moins sur les plantes et les dalles plates) ;
 *  `seuil` : plus il est haut, plus la neige se limite au dessus. */
export function enneiger(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, part: number, apres = '#include <color_fragment>', seuil = 0.3) {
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
    float k = smoothstep(${seuil.toFixed(2)}, ${(seuil + 0.3).toFixed(2)}, normalize(vHaut).y + (l - .35) * .5 + plaques * ${(0.12 + (1 - part) * 0.5).toFixed(2)}) * ${Math.min(1, part + 0.15).toFixed(2)};
    diffuseColor.rgb = mix(diffuseColor.rgb, pow(vec3(.79, .825, .86) * (.86 + l * .3), vec3(2.2)), k); }`);
}
/** Matière existante (couleurs par sommet) qui prend la neige. */
export function matiereNeige<M extends THREE.Material>(m: M, part = 1): M {
  m.onBeforeCompile = sh => enneiger(sh as never, part); m.customProgramCacheKey = () => 'neige' + part; return m;
}

/** Sol de forêt du plateau (Hervé, 23/12/2026) : teinte de la mousse, et force des plaques de terre et d'aiguilles.
 *  Sous la neige, la teinte verte donnait une couleur menthe : presque neutre, et la terre ne fait que percer. */
export const solForet = (s: Saison = saison): { mousse: [number, number, number]; plaques: number } =>
  s === 'hiver' ? { mousse: [0.77, 0.79, 0.74], plaques: 0.8 } : { mousse: [0.8, 1, 0.76], plaques: 1 };

/** Sol et herbes du plateau : teintes plus sourdes que dans l'arène, car elles couvrent tout l'écran et les figurines doivent rester devant.
 *  Absent en été : couleurs du jeu. */
export const TERRES: Partial<Record<Saison, { pre: [number, number]; friche: number; sousBois: number; rive: number; vase: number; roche?: [number, number]; herbes: number[] }>> = {
  printemps: { pre: [0x7f8c55, 0x8c9560], friche: 0x66724a, sousBois: 0x4f6636, rive: 0x6f7a4c, vase: 0x4d4e36, herbes: [0x869350, 0x949f5e, 0x748148, 0x9da66c] },
  automne: { pre: [0x8a7553, 0x96805c], friche: 0x74624a, sousBois: 0x56632f, rive: 0x766648, vase: 0x4f4632, herbes: [0x9c7a45, 0x8d683c, 0xa58752, 0x7e5a38] },
  hiver: { pre: [0xb4b7b2, 0xc4c7c2], friche: 0x9fa4a0, sousBois: 0x8f918a, rive: 0xa3a69f, vase: 0x57564c, roche: [0xa4a49e, 0x8b8a84], herbes: HERBES.hiver! },
};
