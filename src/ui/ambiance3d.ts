/* Kenbu – mise en lumière du plateau et de l'arène selon l'heure (PC, 22/12/2026 ; réglages dans heures.ts).
   Pas d'effet plein écran coûteux ni de lampe à ombres : une seule lumière porte des ombres, comme avant ; les lanternes éclairent
   sans ombre ; les lucioles tiennent en un seul dessin ; la teinte de l'image est un simple voile posé sous les repères. */
import * as THREE from 'three';
import { REGLAGES, heureOn, type Heure, type ReglageHeure } from './heures';
import { aLucioles } from './saisons';
import { WIND, rng } from './estampe3d';
import { FENETRES } from './decorfin';
import { figLueur } from './figurines3d';
import { brumeOn, type ChampBrume } from './brume3d';

export interface AmbianceScene { scene: THREE.Scene; camera: THREE.PerspectiveCamera; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; rim: THREE.DirectionalLight }
/** Ce qui change avec le terrain affiché : lanternes posées (haut de la lanterne) et étendue du champ. */
export interface AmbianceLieu { lanternes: { x: number; y: number; z: number; h: number }[]; ex: number; ez: number; /** milieu du champ et hauteur du sol plat, pour la brume */ cx?: number; cz?: number; sol?: number; /** part de sol gardée claire au-delà du champ (×) : une arène a des coins, la brume les laisse libres */ marge?: number; /** hauteur minimale du soleil (degrés) : le sol peint de l'arène s'éteint sous une lumière trop rasante */ hauteurMin?: number; terrain?: string }

/** Direction de la lumière (du sol vers le soleil), à partir de son cap et de sa hauteur en degrés. */
export function versSoleil(cap: number, hauteur: number) {
  const a = cap * Math.PI / 180, e = hauteur * Math.PI / 180;
  return new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), -Math.cos(e) * Math.sin(a));
}

function toile(w: number, h: number, dessin: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; dessin(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Ambiance {
  private groupe = new THREE.Group();
  private voile: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private halo: THREE.Texture | null = null;
  /** Heure affichée en ce moment (null : lumière habituelle), pour les tests. */
  active: Heure | null = null;
  /** Brume à dessiner (brume3d.ts), null s'il n'y en a pas à cette heure. */
  brume: ChampBrume | null = null;
  constructor(private s: AmbianceScene) { this.groupe.name = 'ambiance'; s.scene.add(this.groupe); }

  /** Distance de la brume du plateau (×). */
  brumeLoin() { return this.active ? REGLAGES[this.active].brumeLoin : 1; }

  /** À appeler après la lumière habituelle, dès que le terrain, la taille ou l'heure change. `on` : grand écran avec décor. */
  appliquer(on: boolean, lieu: AmbianceLieu) {
    const h = on ? heureOn() : null, avant = this.active; this.active = h;
    if (!h && !avant) return; // jamais d'heure choisie : rien à toucher
    const R = REGLAGES[h || 'jour'], { sun, hemi, rim, scene } = this.s;
    figLueur(R.figurines);
    rim.color.set(R.contre); rim.intensity = R.contreForce; sun.shadow.intensity = R.ombre;
    if (h) {
      const k = R.sombre?.[lieu.terrain as 'bambou'] || 1;
      sun.color.set(R.soleil); sun.intensity = R.force * k;
      if (h !== 'jour') sun.position.copy(versSoleil(R.cap, Math.max(R.hauteur, lieu.hauteurMin || 0)).multiplyScalar(sun.position.length() || 20));
      hemi.color.set(R.ciel); hemi.groundColor.set(R.sol); hemi.intensity = R.ambiance * k;
      (scene.background as THREE.Color).set(R.fond); (scene.fog as THREE.Fog | null)?.color.set(R.fond);
    }
    this.brume = h && R.brumeForce > 0 ? { y: lieu.sol || 0, x: lieu.cx || 0, z: lieu.cz || 0, rx: (lieu.ex / 2 + 1) * (lieu.marge || 1), rz: (lieu.ez / 2 + 1) * (lieu.marge || 1), couleur: R.brume, force: h === 'nuit' ? 0.8 : 1 } : null;
    FENETRES.value = R.lanternes ? (h === 'nuit' ? 1 : 0.6) : 0; this.teinter(R);
    this.vider();
    if (h && h !== 'jour') { this.poserVoile(R); if (R.lanternes) this.allumer(lieu, h === 'nuit' ? 1 : 0.6); if (R.lucioles && aLucioles()) this.poserLucioles(R.lucioles, lieu); }
  }

  /** Brumes et eau : matières sans lumière, à teinter à la main. */
  private teinter(R: ReglageHeure) {
    this.s.scene.traverse(o => {
      const m = (o as THREE.Mesh).material as (THREE.MeshBasicMaterial & THREE.ShaderMaterial) | undefined; if (!m) return;
      if (o.name === 'brume' || o.parent?.name === 'fog') { m.userData.op ??= m.opacity; m.color.set(R.brume); m.opacity = Math.min(1, m.userData.op * R.brumeForce); o.visible = R.brumeForce > 0 && !brumeOn(); }
      if (o.name === 'grille') m.color.setScalar(1 + (R.grille || 0)); // encre sombre le jour, trait pâle la nuit
      if (o.name === 'eau' && m.uniforms?.uTeinte) {
        m.uniforms.uTeinte.value.set(R.eau); m.uniforms.uCielBas.value.set(R.cielBas); m.uniforms.uCielHaut.value.set(R.cielHaut); m.uniforms.uSoleilCol.value.set(R.eclats);
        m.uniforms.uSoleil.value.copy(this.s.sun.position).normalize();
      }
    });
  }

  private brumes() { let n = 0; this.s.scene.traverse(o => { if (o.visible && (o.name === 'brume' || o.parent?.name === 'fog')) n++; }); return n; }

  private vider() {
    this.groupe.children.forEach(o => { const p = o as THREE.Points; if (p.isPoints) { p.geometry.dispose(); (p.material as THREE.Material).dispose(); } });
    this.groupe.clear();
    if (this.voile) { this.s.camera.remove(this.voile); this.voile.geometry.dispose(); this.voile.material.map?.dispose(); this.voile.material.dispose(); this.voile = null; }
  }

  /** Teinte de l'image : dégradé du côté éclairé au côté opposé, bords un peu plus sombres. Dessiné sous les barres de PV et les repères. */
  private poserVoile(R: ReglageHeure) {
    const d = R.cap < 90 ? 1 : 0; // lumière venue de la droite ou de la gauche
    const map = toile(128, 72, c => {
      const g = c.createLinearGradient(d ? 128 : 0, 0, d ? 0 : 128, 72); g.addColorStop(0, R.teinte[0]); g.addColorStop(1, R.teinte[1]); c.fillStyle = g; c.fillRect(0, 0, 128, 72);
      const v = c.createRadialGradient(64, 36, 34, 64, 36, 78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.22)'); c.fillStyle = v; c.fillRect(0, 0, 128, 72);
    });
    const m = new THREE.MeshBasicMaterial({ map, transparent: true, premultipliedAlpha: true, blending: THREE.MultiplyBlending, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(position, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0);'); };
    m.customProgramCacheKey = () => 'kenbu-voile';
    this.voile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.voile.name = 'voile'; this.voile.frustumCulled = false; this.voile.renderOrder = 1.5; this.voile.raycast = () => {};
    this.s.camera.add(this.voile);
  }

  /** Lanternes de pierre : flamme chaude, halo, lumière au sol. */
  private allumer(lieu: AmbianceLieu, k: number) {
    if (!lieu.lanternes.length) return;
    this.halo ??= toile(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,226,160,1)'); g.addColorStop(0.18, 'rgba(255,170,80,.55)'); g.addColorStop(0.5, 'rgba(255,130,50,.14)'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    for (const l of lieu.lanternes.slice(0, 6)) { // les plus proches du champ éclairent le sol ; les autres n'ont que leur flamme
      const y = l.y + l.h * 0.62;
      const p = new THREE.PointLight(0xff9a45, 1.9 * k, 4.6, 1.3); p.position.set(l.x, y + 0.25, l.z + 0.6); this.groupe.add(p);
    }
    // halos : un seul dessin pour toutes les lanternes ; PointsMaterial ne connaît pas l'ouverture de la caméra, d'où la tangente
    const g = new THREE.BufferGeometry().setFromPoints(lieu.lanternes.map(l => new THREE.Vector3(l.x, l.y + l.h * 0.62, l.z + 0.3)));
    const s = new THREE.Points(g, new THREE.PointsMaterial({ map: this.halo, size: lieu.lanternes[0].h * 1.7 / Math.tan(this.s.camera.fov * Math.PI / 360), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0.8 * k }));
    s.name = 'halo'; s.renderOrder = 4; s.frustumCulled = false; s.raycast = () => {}; this.groupe.add(s);
  }

  /** Lucioles : un seul dessin, mouvement et clignotement calculés par la carte graphique. */
  private poserLucioles(a: NonNullable<ReglageHeure['lucioles']>, lieu: AmbianceLieu) {
    const r = rng(41), pos: number[] = [], g = new THREE.BufferGeometry();
    for (let i = 0; i < a.n; i++) { let x = (r() - 0.5) * (lieu.ex + 6), z = (r() - 0.5) * (lieu.ez + 5);
      if (Math.abs(x) < lieu.ex / 2 && Math.abs(z) < lieu.ez / 2) { if (r() < 0.5) x = Math.sign(x || 1) * (lieu.ex / 2 + r() * 2.5); else z = Math.sign(z || 1) * (lieu.ez / 2 + r() * 2); } // autour du champ : sur les cases, elles se confondraient avec les pastilles dorées
      pos.push(x, 0.35 + r() * 0.9, z); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: WIND.uTime, uCol: { value: new THREE.Color(a.couleur) }, uTaille: { value: a.taille }, uHaut: { value: 800 } },
      vertexShader: `uniform float uTime, uTaille, uHaut; varying float vA;
        void main() { float k = position.x * 7.3 + position.z * 3.1; vec3 p = position;
          p += vec3(sin(uTime * .21 + k), sin(uTime * .33 + k * 1.7) * .45, cos(uTime * .17 + k * .6)) * .7;
          vA = smoothstep(-.35, .9, sin(uTime * 1.1 + k * 2.3));
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          vec4 q = projectionMatrix * (mv + vec4(0., uTaille, 0., 0.));
          gl_PointSize = max(3., (q.y / q.w - gl_Position.y / gl_Position.w) * uHaut * .5); }`,
      fragmentShader: `uniform vec3 uCol; varying float vA;
        void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(.45, .15, d) + pow(max(0., 1. - d), 2.) * .45; gl_FragColor = vec4(uCol, a * vA);
          #include <colorspace_fragment>
        }` });
    const p = new THREE.Points(g, m); p.name = 'lucioles'; p.frustumCulled = false; p.renderOrder = 6; p.raycast = () => {};
    p.onBeforeRender = rd => { m.uniforms.uHaut.value = rd.domElement.height; };
    this.groupe.add(p);
  }

  /** Pour les tests : ce qui est posé dans la scène. */
  etat() { const n = (f: (o: THREE.Object3D) => boolean) => this.groupe.children.filter(f).length;
    return { heure: this.active, lanternes: n(o => (o as THREE.PointLight).isPointLight), lucioles: n(o => o.name === 'lucioles'), brume: this.brumes(), voile: !!this.voile, soleil: this.s.sun.position.clone().normalize().toArray() }; }
}
