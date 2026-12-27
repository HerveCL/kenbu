/** Atelier (F9) : ce qui pèse sur la carte graphique du joueur (27/12/2026 : « Normal » ne rend que 5 images par seconde à Hervé, il faut savoir où
 *  passe le reste avant d'alléger autre chose). La même image est redessinée sans une seule chose à la fois : le temps gagné est ce qu'elle coûte. */
import * as THREE from 'three';
import { heureOn } from './heures';
import { mesurer, type Vue } from './essaiHeures';

export type Scene3D = Vue & { readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene };
const sous = (o: THREE.Object3D | null, nom: string) => { for (; o; o = o.parent) if (o.name === nom) return true; return false; };
/** Contours à l'encre : la forme redessinée à l'envers, un peu plus grande. */
const trait = (o: THREE.Object3D) => o.name === 'ink' || ([(o as THREE.Mesh).material].flat()[0] as THREE.Material | undefined)?.side === THREE.BackSide;
/** Ce qu'on enlève tour à tour ; un objet peut compter dans deux lignes (le contour d'une figurine), le total dépasse donc un peu l'image. */
export const PARTS: [string, (o: THREE.Object3D) => boolean][] = [
  ['herbe', o => /^herbes|^grass$/.test(o.name)], ['arbres et rochers', o => sous(o, 'objets')], ['guerriers', o => sous(o, 'figurine')], ['contours', trait], ['sol', o => o.name === 'natureGround'],
];
/** Cache les objets choisis ; la fonction rendue les remet comme ils étaient. */
export function cacher(scene: THREE.Object3D, f: (o: THREE.Object3D) => boolean) {
  const l: THREE.Object3D[] = []; scene.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible && f(o)) l.push(o); });
  l.forEach(o => { o.visible = false; }); return () => l.forEach(o => { o.visible = true; });
}
/** Nom de la carte graphique, sans le jargon de Windows : dit si le jeu tourne sur la vraie carte ou sur la petite puce du processeur. */
export function nomCarte(brut: string) { return (/^ANGLE \([^,]+, (.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*| OpenGL.*|,.*|\))$/i.exec(brut)?.[1] || brut).slice(0, 60); }

/** Une ligne par renseignement, à recopier telle quelle. `dire` annonce l'étape. */
export async function peser(v: Scene3D, dire: (t: string) => void, duree = 1200): Promise<string[]> {
  const r = v.renderer, gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), ms = async () => (await mesurer(v, heureOn(), duree)).ms, fr = (x: number) => x.toFixed(1).replace('.', ',');
  const essai = async (nom: string, poser: () => () => void) => { dire(`Mesure en cours : sans ${nom}…`); const rendre = poser(); try { return await ms(); } finally { rendre(); } };
  dire('Mesure en cours : image entière…'); const tout = await ms(), l: [string, number][] = [];
  for (const [nom, f] of PARTS) l.push([nom, tout - await essai(nom, () => cacher(v.scene, f))]);
  l.push(['ombres portées', tout - await essai('ombres portées', () => { const s = r.shadowMap, a = s.autoUpdate; s.autoUpdate = false; return () => { s.autoUpdate = a; }; })]);
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, demi = await essai('la moitié des points', () => { const p = r.getPixelRatio(); r.setPixelRatio(p * Math.SQRT1_2); return () => { r.setPixelRatio(p); }; });
  v.renderNow();
  return [`Poids en ms, sur ${fr(tout)} : ${l.sort((a, b) => b[1] - a[1]).map(([n, x]) => `${n} ${fr(Math.max(0, x))}`).join(', ')}`,
    `Moitié des points : ${fr(demi)} ms`, `Image ${w} × ${h}, carte ${nomCarte(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))}`];
}
