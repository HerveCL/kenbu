/* Kenbu – écran de chargement avant la première bataille (choix A « L'estampe se peint » d'Hervé, 24/12/2026, contre un étendard qui se
   teinte et les portraits du clan) : l'image de l'accueil se peint à l'encre depuis les deux bords, au rythme réel du chargement, puis fond dans le champ de
   bataille. Ni barre, ni pourcentage, ni bouton ; une phrase des règles. Rien si tout est déjà là. */
import estampe from '../assets/accueil/accueil-pc.webp';

/** Une phrase par chargement ; `tests/chargement.test.ts` vérifie que les règles citées sont toujours vraies. */
export const PHRASES = [
  'Quitte ta zone de départ, et tu perds pour toujours ton bonus DÉF +1.',
  'À INI égale, le défenseur frappe le premier.',
  'Les guerriers voisins d’un combat s’y joignent, trois par camp au plus.',
  'Un cavalier s’enlise dans le marais : le traverser lui coûte deux points.',
  'Avec un katana, un guerrier avance d’une case de plus dans l’arène.',
  'Le wakizashi pare les coups : DÉF +1.',
  'À deux contre un, au contact, chaque coup fait DÉG +1.',
  'Deux ashigaru côte à côte tiennent mieux : DÉF +1.',
  'Quitter un ennemi aussi vif que toi, ou plus vif, te coûte un coup.',
  'Les PV perdus ne reviennent qu’à la fin de la bataille : ménage tes hommes.',
  'Un kit de soin rend 3 PV, à toi ou à un voisin, sans coûter le tour.',
  'L’arme d’un ennemi reste cachée tant que tu ne l’as pas combattu.',
];
/** Le joueur n'est jamais bloqué : après 45 s en tout, ou 10 s sans rien recevoir, il entre ; les fanions et les ombres remplacent les figurines. */
export const tropLong = (passe: number, sansRien: number) => passe > 45000 || sansRien > 10000;
/** Une fois montré, l'écran reste au moins ce temps, pour ne pas passer comme un éclair. */
const MIN_MS = 1200, FONDU_MS = 600;

/** Part peinte à l'écran : suit le chargement sans jamais reculer, et sans sauter d'un coup (2,5 fois la largeur par seconde au plus). */
export function avancer(peint: number, charge: number, ms: number) {
  const but = Math.max(peint, Math.min(1, charge)); return Math.min(but, peint + Math.min(2.5 * ms / 1000, (but - peint) * (1 - Math.exp(-ms / 180)) + 0.02 * ms / 1000));
}

const POINTS = 'attribute vec2 a; varying vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }';
// d : du bord (0) au milieu (1) ; bruit à quatre échelles : le front d'encre est effiloché ; l'encre grise passe d'abord, la couleur suit
const PEINTURE = `precision highp float; varying vec2 v; uniform sampler2D img; uniform vec2 cadre; uniform float p;
float h(vec2 q) { q = fract(q * vec2(.1031, .1030)); q += dot(q, q.yx + 33.33); return fract((q.x + q.y) * q.x); }
float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 u = (v - .5) * cadre + .5, q = vec2(u.x, 1. - u.y) * vec2(1920, 1080);
  float d = 1. - abs(v.x - .5) * 2., b = n(q / vec2(210, 120)) * .5 + n(q / vec2(70, 34)) * .28 + n(q / vec2(18, 11)) * .14 + n(q / vec2(5, 4)) * .08;
  float e = p * 1.62 - .1 - d * .72 - b * .5;
  vec3 c = texture2D(img, u).rgb; float g = dot(c, vec3(.3, .59, .11));
  float bas = smoothstep(.1, .2, v.y);
  gl_FragColor = vec4(1. - (1. - mix(vec3(g), c, smoothstep(.1, .4, e))) * smoothstep(0., .07, e) * bas, 1.); }`;

/** Peintre de l'estampe sur le canvas, ou null sans carte graphique (l'image apparaît alors en fondu). */
function peintre(cv: HTMLCanvasElement, im: HTMLImageElement) {
  const gl = cv.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return null;
  const pr = gl.createProgram()!;
  for (const [t, s] of [[gl.VERTEX_SHADER, POINTS], [gl.FRAGMENT_SHADER, PEINTURE]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return {
    peindre(p: number) {
      const r = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
      const k = (w / h) / (im.naturalWidth / im.naturalHeight); gl.uniform2f(gl.getUniformLocation(pr, 'cadre'), Math.min(1, k), Math.min(1, 1 / k)); // l'image couvre l'écran
      gl.uniform1f(gl.getUniformLocation(pr, 'p'), p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    rendre() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

export interface Suivi { /** part chargée, de 0 à 1 */ part(): number; /** tout est posé et dessiné */ pret(): boolean; /** le relief est là : on peut entrer sans les figurines */ jouable(): boolean }
let ecran: HTMLElement | null = null;
/** L'écran de chargement couvre-t-il la bataille ? */
export const enChargement = () => !!ecran;

/** Couvre la bataille jusqu'à ce que `s.pret()`, puis se fond dans le champ ; `fini` est appelé au début du fondu. */
export function chargement(s: Suivi, fini: () => void) {
  if (ecran) return;
  const el = ecran = document.createElement('div'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.className = 'chargement'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Chargement de la bataille');
  el.innerHTML = '<canvas aria-hidden="true"></canvas><p></p>'; el.querySelector('p')!.textContent = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  document.body.append(el);
  const cv = el.querySelector('canvas')!, im = new Image(); let P: ReturnType<typeof peintre> = null, sansGl = false;
  im.onload = () => { if (el !== ecran) return; if (!calme) P = peintre(cv, im); if (!P) { sansGl = true; cv.replaceWith(im); } }; im.alt = ''; im.src = estampe;
  const t0 = performance.now(); let avant = t0, peint = 0, part = 0, passe = 0, rien = 0;
  const pas = () => {
    const t = performance.now(), ms = Math.min(250, t - avant), pret = s.pret(), q = s.part(); avant = t;
    passe += ms; rien += ms; if (q > part) { part = q; rien = 0; } // un PC figé un instant ne compte pas comme une connexion coupée
    peint = avancer(peint, pret ? 1 : Math.min(0.94, 0.2 + 0.8 * part) /* un peu d'encre tout de suite : une feuille vide paraîtrait figée */, Math.min(100, ms) * (pret ? 3 : 1));
    P?.peindre(peint); if (sansGl) im.style.opacity = String(calme ? 1 : peint); el.dataset.peint = peint.toFixed(3);
    const assez = tropLong(passe, rien);
    if ((pret && passe > MIN_MS && (peint > 0.985 || assez)) || (assez && s.jouable())) {
      ecran = null; el.classList.add('fini'); fini(); setTimeout(() => { el.remove(); P?.rendre(); }, FONDU_MS); return;
    }
    setTimeout(() => requestAnimationFrame(pas), 16);
  };
  pas();
}
