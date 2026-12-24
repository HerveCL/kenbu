/** Kenbu – brume vivante (demande d'Hervé, 24/12/2026), à l'aube et la nuit : une vraie épaisseur au ras du sol, qui glisse avec le vent. Les creux
 *  se remplissent, le pied des arbres s'y perd, leur cime en sort. Pas de nappes posées à plat : chaque matière de la scène calcule ce que le regard
 *  traverse de brume avant de l'atteindre, donc aucun objet ni dessin de plus, et jamais de coupure nette contre un tronc ou un mur.
 *  Immobile quand le joueur demande moins de mouvements (l'heure du vent n'avance pas). Affichage seulement. */
import * as THREE from 'three';
import { WIND } from './estampe3d';

export interface ReglageBrume {
  /** Épaisseur au-dehors, et part de cette épaisseur au-dessus des cases (elles doivent rester lisibles). */
  force: number; champ: number;
  /** Hauteur (au-dessus du sol plat) et taille des bancs. */
  haut: number; taille: number;
  /** 0 = brouillard uni, 1 = bancs séparés par des trouées. */
  trouees: number;
  /** 0 = brume naturelle, 1 = bandes d'estampe étirées, aux bords nets. */
  bandes: number;
  /** Vitesse de dérive (unités par seconde). */
  vent: number;
}
/** Essais proposés à Hervé (24/12/2026) ; ?brume=A|B|C, ?brume=avant pour les anciennes nappes. */
export const BRUMES: Record<string, ReglageBrume> = {
  A: { force: 1.9, champ: 0.24, haut: 0.8, taille: 0.3, trouees: 0.85, bandes: 0, vent: 0.16 },
  B: { force: 2.3, champ: 0.12, haut: 1.15, taille: 0.24, trouees: 0.55, bandes: 0, vent: 0.12 },
  C: { force: 2.2, champ: 0.18, haut: 0.7, taille: 0.3, trouees: 1, bandes: 1, vent: 0.14 },
};
export const brumeOn = (): ReglageBrume | null => { const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('brume'); return q === 'avant' ? null : BRUMES[q || 'A'] || BRUMES.A; };

/** Réglages lus par toutes les matières : un Float32Array n'est pas recopié par three.js, une seule valeur à changer avant de dessiner.
 *  [force, heure, sol, hauteur] [couleur, part sur le champ] [centre x, z, demi-largeur, demi-profondeur] [taille, trouées, bandes, vent] */
export const BRUME = new Float32Array(16);

export const BRUME_GLSL = `
uniform vec4 uBrume[4];
float brHasard( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float brBruit( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( brHasard( i ), brHasard( i + vec2( 1., 0. ) ), f.x ), mix( brHasard( i + vec2( 0., 1. ) ), brHasard( i + 1. ), f.x ), f.y ); }
float brDensite( vec3 p ) { // p.y : 0 au sol, 1 en haut de la brume
  float t = uBrume[ 0 ].y * uBrume[ 3 ].w; vec2 q = p.xz * uBrume[ 3 ].x * mix( vec2( 1., 1.5 ), vec2( .55, 2.6 ), uBrume[ 3 ].z );
  vec2 d = vec2( t, t * .22 ) * uBrume[ 3 ].x;
  float n = brBruit( q - d ) * .62 + brBruit( q * 2.7 - d * 3.6 + p.y * .9 ) * .38;
  float seuil = mix( .18, .4, uBrume[ 3 ].y ) + p.y * .22, k = smoothstep( seuil, seuil + mix( .34, .07, uBrume[ 3 ].z ), n );
  float e = length( ( p.xz - uBrume[ 2 ].xy ) / uBrume[ 2 ].zw ) + ( brBruit( p.xz * .55 - d * 1.4 + 31. ) - .5 ) * .42; // 1 au bord du champ, bord qui avance et recule
  return mix( 1., k, max( uBrume[ 3 ].y, .5 ) ) * ( 1. - p.y * p.y ) * mix( uBrume[ 1 ].w, 1., smoothstep( .82, 1.28, e ) );
}
float brumeVue( vec3 P, vec3 oeil ) { // part de brume entre l'œil et le point P
  float H = uBrume[ 0 ].w, y = ( P.y - uBrume[ 0 ].z ) / H;
  if ( uBrume[ 0 ].x <= 0. || y >= 1. ) return 0.;
  vec3 v = oeil - P; v /= max( v.y, .25 * length( v ) ); // remonte le regard, par unité de hauteur
  float h = 1. - max( y, -.6 ), s = 0.;
  for ( int i = 0; i < 3; i ++ ) { float u = ( float( i ) + .5 ) / 3. * h; s += brDensite( vec3( P.x + v.x * u * H, clamp( y + u, 0., 1. ), P.z + v.z * u * H ) ); }
  return 1. - exp( - s / 3. * h * H * uBrume[ 0 ].x * length( v ) );
}
`;
const V0 = 'vFogDepth = - mvPosition.z;', F0 = 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );';
/** Ajoute la brume à toutes les matières qui connaissent déjà le brouillard de three.js. */
export function brancherBrume(C: Record<string, string> = THREE.ShaderChunk as unknown as Record<string, string>) {
  if (C.fog_pars_fragment.includes('uBrume')) return true;
  if (!C.fog_vertex.includes(V0) || !C.fog_fragment.includes(F0) || !C.fog_pars_vertex.includes('varying float vFogDepth;')) return false; // three.js a changé : pas de brume plutôt qu'un écran noir (tests/brume.test.ts)
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vBrumeP;');
  C.fog_vertex = C.fog_vertex.replace(V0, V0 + '\n\tvBrumeP = cameraPosition + mvPosition.xyz * mat3( viewMatrix );');
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vBrumeP;' + BRUME_GLSL);
  C.fog_fragment = C.fog_fragment.replace(F0, F0 + '\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, uBrume[ 1 ].rgb, brumeVue( vBrumeP, cameraPosition ) );');
  for (const s of Object.values(THREE.ShaderLib)) if ((s.uniforms as Record<string, unknown>).fogColor) (s.uniforms as Record<string, unknown>).uBrume = { value: BRUME };
  return true;
}
brancherBrume();

export interface ChampBrume { /** sol plat */ y: number; x: number; z: number; rx: number; rz: number; couleur: number; force: number }
/** À appeler juste avant chaque dessin (le plateau et l'arène partagent les mêmes valeurs) ; rien = pas de brume. */
export function reglerBrume(c?: ChampBrume | null, r = brumeOn()) {
  if (!c || !r || !(c.force > 0)) { BRUME[0] = 0; return; }
  const k = c.couleur;
  BRUME.set([r.force * c.force, WIND.uTime.value % 100000, c.y, r.haut, (k >> 16) / 255, (k >> 8 & 255) / 255, (k & 255) / 255, r.champ, c.x, c.z, c.rx, c.rz, r.taille, r.trouees, r.bandes, r.vent]);
}
