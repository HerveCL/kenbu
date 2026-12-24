/* Kenbu – eau vivante du marais (PC), essai demandé par Hervé le 21/12/2026 : « des effets plus réels » sur l'eau.
   A : vraie carte de vagues (texture d'eau de three.js, licence MIT) qui glisse lentement en deux couches croisées, reflet du ciel
       qui grandit quand on regarde l'eau de biais, éclats du soleil qui scintillent, eau plus sombre et plus réfléchissante au large.
   B : A + reflet miroir de la scène (roseaux, rochers, troncs, samouraïs), déformé par les vaguelettes ; une image de plus à dessiner.
   L'eau reste claire sur les cases (on voit la vase et les pions) : reflets et éclats y sont très atténués. */
import * as THREE from 'three';
import { BRUME, BRUME_GLSL } from './brume3d';
import { Reflector } from 'three/addons/objects/Reflector.js';

export type EauStyle = 'avant' | 'A' | 'B';
/** Eau A choisie par Hervé le 21/12/2026 (plus légère et plus lisible que B, dont les reflets brouillaient l'eau) ;
 *  ?eau=B (reflet miroir) ou ?eau=avant pour comparer. */
export function eauStyle(): EauStyle {
  const v = typeof location === 'undefined' ? null : (new URLSearchParams(location.search).get('eau') || '').toUpperCase();
  return v === 'B' ? 'B' : v === 'AVANT' ? 'avant' : 'A';
}
/** Vitesse des vaguelettes au plus rapide (unités du monde par seconde), pour les tests : très lente au marais. */
export const EAU_VITESSE_MAX = Math.max(Math.hypot(0.0045, 0.003) / 0.3, Math.hypot(0.0035, 0.005) / 0.47, Math.hypot(0.0012, 0.0015) / 0.09);
/** Temps de l'eau (secondes), avancé avec la respiration des pions et les herbes au vent. */
export const EAU_TEMPS = { value: 0 };

const VS = /* glsl */`
uniform mat4 textureMatrix;
attribute vec4 aEau;   // couleur de l'eau (rgb) et opacité
attribute float aProf; // 0 sur les cases, 1 au large
varying vec4 vEau; varying float vProf; varying vec3 vWorld; varying vec4 vMirror;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vEau = aEau; vProf = aProf;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0); vWorld = worldPosition.xyz; vMirror = textureMatrix * worldPosition;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <shadowmap_vertex>
}`;

const FS = /* glsl */`
uniform sampler2D tDiffuse; uniform sampler2D uVagues; uniform float uMiroir; uniform float uTemps;
uniform vec3 uSoleil; uniform vec3 uSoleilCol; uniform vec3 uCielBas; uniform vec3 uCielHaut; uniform vec3 uFond; uniform vec3 uTeinte; uniform vec3 color;
varying vec4 vEau; varying float vProf; varying vec3 vWorld; varying vec4 vMirror;
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${BRUME_GLSL}
vec2 vague(vec2 uv) { return texture2D(uVagues, uv).rg * 2.0 - 1.0; }
void main() {
  vec2 p = vWorld.xz; float t = uTemps;
  // vaguelettes très lentes (Hervé, 21/12/2026 : un marécage, pas un lac) : deux couches qui glissent en sens croisés, une houle plus large et plus lente par-dessous
  vec2 n2 = vague(p * 0.3 + vec2(t * 0.0045, t * 0.003)) + vague(p * 0.47 - vec2(t * 0.0035, -t * 0.005))
          + 0.6 * vague(p * 0.09 + vec2(-t * 0.0012, t * 0.0015));
  float force = mix(0.12, 0.3, vProf); // eau calme et claire sur les cases, plus agitée au large
  vec3 n = normalize(vec3(n2.x * force, 1.0, n2.y * force));
  vec3 oeil = normalize(cameraPosition - vWorld);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(oeil, n), 0.0), 5.0);
  vec3 r = reflect(-oeil, n);
  vec3 ciel = mix(uCielBas, uCielHaut, clamp(r.y * 1.3, 0.0, 1.0));
  vec3 refl = ciel;
  if (uMiroir > 0.5) { // reflet de la scène, déformé par les vagues ; le ciel là où rien ne se reflète
    vec4 m = texture2DProj(tDiffuse, vMirror + vec4(n.x, n.z, 0.0, 0.0) * 0.035 * vMirror.w);
    float objet = clamp(length(m.rgb - uFond) * 5.0, 0.0, 1.0); // là où l'image du miroir n'est que le fond, on garde le ciel
    refl = mix(ciel, m.rgb * vec3(0.55, 0.6, 0.58), objet * 0.95); // reflet assombri et verdi par l'eau trouble du marais
  }
  float part = clamp(mix(0.04, 0.34, vProf) + fres * 1.2, 0.0, 0.8); // part du reflet : faible sur les cases, forte au large
  vec3 h = normalize(uSoleil + oeil);
  float eclat = pow(max(dot(n, h), 0.0), 900.0) * mix(0.04, 0.3, vProf); // éclats du soleil sur les crêtes
  float ombre = mix(0.45, 1.0, getShadowMask()); // ombres des roseaux, rochers et pions sur l'eau
  vec3 fond = vEau.rgb * uTeinte * (0.82 + 0.18 * n.y) * ombre;
  vec3 col = mix(fond, refl * mix(1.0, ombre, 0.6), part) + uSoleilCol * eclat * ombre;
  float a = clamp(vEau.a * (1.0 + part * 0.6) + eclat * 0.6, 0.0, 0.97);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uBrume[1].rgb, brumeVue(vWorld, cameraPosition));
}`;

const SHADER = {
  name: 'eauVivante',
  uniforms: {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    color: { value: null as THREE.Color | null }, tDiffuse: { value: null as THREE.Texture | null }, textureMatrix: { value: null as THREE.Matrix4 | null },
    uVagues: { value: null as THREE.Texture | null }, uMiroir: { value: 0 }, uTemps: EAU_TEMPS, uBrume: { value: BRUME },
    uSoleil: { value: new THREE.Vector3(-0.55, 0.62, -0.56).normalize() }, uSoleilCol: { value: new THREE.Color(0xfff1dc) },
    uCielBas: { value: new THREE.Color(0x6f7b78) }, uCielHaut: { value: new THREE.Color(0x4a585d) }, uFond: { value: new THREE.Color(0xcfc6b0) },
    uTeinte: { value: new THREE.Color(0xffffff) }, // heure de la journée (ambiance3d.ts)
  },
  vertexShader: VS, fragmentShader: FS,
};

/** Nappe d'eau vivante. geo : plan non tourné (x, y), couché ensuite à la hauteur Y ; aEau et aProf déjà posés.
 *  soleil : direction de la lumière principale de la scène (pour les éclats). */
export function eauVivante(geo: THREE.BufferGeometry, Y: number, style: 'A' | 'B', vagues: THREE.Texture, soleil?: THREE.Vector3, fond?: THREE.Color): THREE.Mesh {
  let w: THREE.Mesh;
  if (style === 'B' && typeof window !== 'undefined') {
    const px = Math.min(1600, Math.round((window.innerWidth || 1280) * (window.devicePixelRatio || 1) * 0.5));
    w = new Reflector(geo, { shader: SHADER, textureWidth: px, textureHeight: Math.round(px * 0.6), clipBias: 0.003, multisample: 0 });
    (w.material as THREE.ShaderMaterial).uniforms.uMiroir.value = 1;
    // la brume posée au-dessus de l'eau ne se reflète pas (vue d'en dessous, elle blanchissait tout le reflet)
    const avant = w.onBeforeRender.bind(w), cache: THREE.Object3D[] = [];
    w.onBeforeRender = (r, scene, cam, g, mat, grp) => {
      cache.length = 0; scene.traverseVisible(o => { if (o.name === 'brume' || o.name === 'fog') cache.push(o); });
      cache.forEach(o => { o.visible = false; }); avant(r, scene, cam, g, mat, grp); cache.forEach(o => { o.visible = true; });
    };
  } else {
    const u = THREE.UniformsUtils.clone(SHADER.uniforms); u.uTemps = EAU_TEMPS; u.textureMatrix.value = new THREE.Matrix4();
    w = new THREE.Mesh(geo, new THREE.ShaderMaterial({ name: SHADER.name, uniforms: u, vertexShader: VS, fragmentShader: FS, lights: true }));
  }
  const m = w.material as THREE.ShaderMaterial;
  m.uniforms.uTemps = EAU_TEMPS; m.uniforms.uVagues.value = vagues;
  if (soleil) m.uniforms.uSoleil.value.copy(soleil).normalize();
  if (fond) m.uniforms.uFond.value = fond; // le fond de la scène lui-même (sa couleur change avec l'heure et la saison)
  m.transparent = true; m.depthWrite = false; m.lights = true; w.receiveShadow = true;
  vagues.wrapS = vagues.wrapT = THREE.RepeatWrapping;
  w.rotation.x = -Math.PI / 2; w.position.y = Y; w.name = 'eau'; w.userData.eau = style; w.renderOrder = 1;
  return w;
}
