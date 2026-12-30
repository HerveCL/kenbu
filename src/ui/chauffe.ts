/* Kenbu – préparer un décor avant de le montrer (Hervé, 30/12/2026 : saccades à l'ouverture du plateau, sur son PC Windows). Un objet montré pour la
   première fois fige l'image le temps de fabriquer ses effets de lumière et d'envoyer ses peintures à la carte graphique. Ici, les effets se
   fabriquent à côté, puis les peintures partent une par une, quelques-unes par image ; l'objet n'apparaît qu'ensuite. Affichage seulement. */
import * as THREE from 'three';

/** Temps donné aux peintures dans chaque image, en ms ; au-delà de l'attente, on montre quand même. */
const PAR_IMAGE = 6, ATTENTE = 4000;
type Peintre = Pick<THREE.WebGLRenderer, 'compile' | 'initTexture' | 'info'>;
const image = () => new Promise<void>(r => (typeof document !== 'undefined' && document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r())));

/** Peintures d'une matière, y compris celles de ses propres réglages (eau, herbe). */
export function peinturesDe(m: THREE.Material) {
  const l: THREE.Texture[] = [], voir = (x: unknown) => { const t = x as THREE.Texture | null; if (t?.isTexture && !(t as THREE.DataTexture).isDataTexture && !(t as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) l.push(t); };
  Object.values(m).forEach(voir); Object.values((m as THREE.ShaderMaterial).uniforms || {}).forEach(u => voir(u?.value));
  return l;
}
export function matieresDe(o: THREE.Object3D) {
  const s = new Set<THREE.Material>();
  o.traverse(c => { const m = (c as THREE.Mesh).material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => s.add(x)); if (c.customDepthMaterial) s.add(c.customDepthMaterial); });
  return s;
}

export class Chauffe {
  private envoyees = new WeakMap<THREE.Texture, number>();
  constructor(private r: Peintre & { debug?: { checkShaderErrors: boolean } }) {
    // relire chaque effet pour y chercher une erreur fige l'image : seulement dans les essais, jamais chez le joueur
    if (r.debug && typeof location !== 'undefined' && location.hostname !== 'localhost') r.debug.checkShaderErrors = false;
  }
  private restantes(ms: Iterable<THREE.Material>) {
    const s = new Set<THREE.Texture>(); for (const m of ms) for (const t of peinturesDe(m)) if (t.version > 0 && t.image && this.envoyees.get(t) !== t.version) s.add(t);
    return [...s];
  }
  /** Envoie les peintures de ces matières, sans jamais prendre toute une image. */
  async peintures(ms: Iterable<THREE.Material>, fin = performance.now() + ATTENTE) {
    const l = this.restantes(ms); if (!l.length) return;
    await image();
    for (let t0 = performance.now(), i = 0; i < l.length && performance.now() < fin; i++) {
      if (performance.now() - t0 > PAR_IMAGE) { await image(); t0 = performance.now(); }
      this.r.initTexture(l[i]); this.envoyees.set(l[i], l[i].version);
    }
  }
  /** Prépare un objet déjà posé dans la scène mais encore caché ; rend `null` si tout était déjà prêt : à montrer tout de suite. */
  objet(o: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene): Promise<void> | null {
    const avant = this.r.info.programs?.length ?? 0, ms = matieresDe(o), faits = this.r.compile(o, camera as THREE.PerspectiveCamera, scene), neufs = (this.r.info.programs ?? []).slice(avant) as unknown as { isReady?: () => boolean }[];
    if (!faits || !neufs.length && !this.restantes(ms).length) return null;
    const fin = performance.now() + ATTENTE;
    return (async () => { await this.peintures(ms, fin); while (neufs.some(p => p.isReady && !p.isReady()) && performance.now() < fin) await image(); })();
  }
}
