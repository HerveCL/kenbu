/** Kenbu – ombres qui bougent (demande d'Hervé, 23/12/2026) : le vent balance les arbres et les plantes hautes, et leur ombre avec eux ;
 *  dans l'arène, la lumière passe entre les feuilles de la forêt (taches d'ombre douces qui dérivent lentement sur le sol et les figurines).
 *  Tout est calculé par la carte graphique, sans objet ni image de plus. Immobile quand le joueur demande moins de mouvements (l'heure du vent
 *  n'avance pas). Affichage seulement. */
import * as THREE from 'three';
import { WIND } from './estampe3d';
import type { TerrainKey } from '../engine/board';
import type { Saison } from './saisons';

/** Ombre des feuillages : force (0 = aucune), heure du vent, part au centre du champ (1 = partout, 0 = seulement vers les arbres du bord).
 *  Un Float32Array est partagé par toutes les matières (three.js ne le recopie pas), donc une seule valeur à changer avant de dessiner. */
export const OMBRE = new Float32Array(3);

const DECL = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform vec3 uOmbre;
float obHasard( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float obBruit( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( obHasard( i ), obHasard( i + vec2( 1., 0. ) ), f.x ), mix( obHasard( i + vec2( 0., 1. ) ), obHasard( i + 1. ), f.x ), f.y ); }
float ombreFeuilles( vec4 c ) {
  if ( uOmbre.x <= 0. ) return 1.;
  vec2 p = ( c.xy / c.w - .5 ) * 14.; float t = uOmbre.y; // vu du soleil : la même tache tombe sur le sol et sur la figurine
  vec2 houle = vec2( sin( t * .55 + p.y * .4 ), cos( t * .42 + p.x * .35 ) ) * .16 + vec2( sin( t * .19 ), 0. ) * .22;
  vec2 fremit = vec2( sin( t * 1.9 + p.y * 2.3 ), cos( t * 1.6 + p.x * 2.1 ) ) * .05;
  float f = obBruit( p * .62 + houle * .62 ) * .6 + obBruit( p * 2.3 + houle * 2.3 + fremit * 2.3 + 17. ) * .4;
  return 1. - uOmbre.x * smoothstep( .44, .6, f ) * mix( smoothstep( 1.8, 5.2, length( p ) ), 1., uOmbre.z );
}
#endif
`;
const LUMIERE = 'vDirectionalShadowCoord[ i ] ) : 1.0;';
/** Ajoute l'ombre des feuilles à la lumière du soleil de toutes les matières qui reçoivent des ombres. */
export function brancherOmbres(C: Record<string, string> = THREE.ShaderChunk as unknown as Record<string, string>) {
  if (C.shadowmap_pars_fragment.includes('ombreFeuilles')) return true;
  if (!C.lights_fragment_begin.includes(LUMIERE)) return false; // three.js a changé : pas d'ombre de feuilles plutôt qu'un écran noir (vérifié par tests/ombres.test.ts)
  C.shadowmap_pars_fragment += DECL;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(LUMIERE, LUMIERE + '\n\t\tdirectLight.color *= ( directLight.visible && receiveShadow ) ? ombreFeuilles( vDirectionalShadowCoord[ i ] ) : 1.0;');
  for (const n of ['toon', 'standard', 'physical', 'lambert', 'phong'] as const) (THREE.ShaderLib[n].uniforms as Record<string, unknown>).uOmbre = { value: OMBRE };
  return true;
}
brancherOmbres();

/** Force et étendue des taches d'ombre d'une arène : sous les arbres en forêt ; vers les bords, là où sont les arbres, en plaine et sur la colline.
 *  Moins en hiver (arbres nus) ; aucune au marais, qui n'a pas d'arbres. */
export function ombreArene(t: TerrainKey, s: Saison): [number, number] {
  const hiver = s === 'hiver';
  if (t === 'bambou') return [hiver ? 0.34 : 0.55, 1];
  if (t === 'colline') return [0.42, 0.1];
  if (t === 'plaine') return [hiver ? 0.18 : 0.42, 0.1];
  return [0, 0];
}
/** À appeler juste avant chaque dessin : le plateau et l'arène partagent la même valeur. */
export function reglerOmbre(force = 0, centre = 0) { OMBRE[0] = force; OMBRE[1] = WIND.uTime.value % 10000; OMBRE[2] = centre; }

/** Souplesse au vent (part de la hauteur dont la cime se déplace). Pierres, souches et troncs couchés ne bougent pas. */
export const SOUPLE: Record<string, number> = { pin: 0.014, pin2: 0.02, 'cedre-jeune': 0.022, 'cedre-loin': 0.022, pin3: 0.02, matsu: 0.012, pinroche: 0.01, arbre: 0.018, saule: 0.022, cerisier: 0.018,
  bambou: 0.035, 'bambou-loin': 0.035, buisson: 0.03, roseaux: 0.045, fougere: 0.03, 'fougere-petite': 0.03, iris: 0.03, susuki: 0.045, herbes: 0.045 };

const BALANCE = `
  #ifdef USE_INSTANCING
  { float bv = position.y * position.y, bph = instanceMatrix[3].x * .9 - instanceMatrix[3].z * .5; // le pied ne bouge pas, la cime suit la même vague de vent que ses voisines
    float bh = sin( uVent * 1.05 - bph ) * .6 + sin( uVent * .61 - bph * 1.7 ) * .4 + .2;
    vec3 bd = ( vec3( .92, 0., -.38 ) * bh + vec3( sin( uVent * 2.7 + position.x * 9. + bph ), 0., cos( uVent * 2.3 + position.z * 9. ) ) * .22 ) * bv * SOUPLESSE;
    transformed += vec3( dot( bd, normalize( instanceMatrix[0].xyz ) ), 0., dot( bd, normalize( instanceMatrix[2].xyz ) ) ); }
  #endif`;
/** Fait balancer une matière (objets posés en nombre, base à 0, 1 de haut), en gardant ce qu'elle fait déjà. */
export function balancer<M extends THREE.Material>(m: M, souple: number): M {
  if (m.userData.vent) return m;
  m.userData.vent = souple; const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); sh.uniforms.uVent = WIND.uTime;
    sh.vertexShader = 'uniform float uVent;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BALANCE.replace('SOUPLESSE', souple.toFixed(4))); };
  m.customProgramCacheKey = () => cle.call(m) + '|vent' + souple; return m;
}
/** Matière de l'ombre portée du même objet : elle balance pareil (sinon l'ombre resterait immobile sous l'arbre). */
export const ombreAuVent = (souple: number) => balancer(new THREE.MeshDepthMaterial(), souple);
