/* Kenbu – la carte ancienne peinte à l'encre : places des provinces, routes, et la gravure qui n'apparaît que là où le clan est passé, au bord effiloché.
 * Sert à la carte de campagne (campagne.ts) et à la carte de l'année (chronique.ts). */
import ROUTES_DATA from './carteRoutes.json';
import imgCarte from '../assets/campagne/carte.webp';
export { imgCarte };

export const POS = ROUTES_DATA.pos as unknown as Record<string, [number, number]>;
const ROUTES = ROUTES_DATA.routes as unknown as Record<string, [number, number][]>;
/** Chemin dessiné entre deux provinces (calculé d'avance par tools/campagne/routes.py : vallées et côtes, jamais la mer). */
export function route(a: string, b: string): [number, number][] {
  const r = ROUTES[a + '|' + b]; if (r) return r;
  const v = ROUTES[b + '|' + a]; return v ? v.slice().reverse() : [POS[a], POS[b]];
}
/** Dimensions de la carte de référence (positions en pixels de l'image d'origine, 1344 × 756). */
export const MW = 1344, MH = 756;

const imgCache: Record<string, Promise<HTMLImageElement>> = {};
export const loadImg = (src: string) => (imgCache[src] ||= new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(i); i.src = src; }));

/** Courbe douce qui passe par tous les points d'une route. */
export function tracer(pts: number[][]): string {
  let d = 'M' + pts[0].map(n => n.toFixed(1)).join(',');
  for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; }
  return d;
}

/** Tache d'encre qui découvre la gravure : x, y et rayon en pixels de la carte de référence, force de 0 à 1. */
export type Tache = [number, number, number, number];
/** Peint la gravure à travers un masque de taches au bord effiloché ; `g` est déjà réglé dans le repère de la carte (MW × MH), le papier dessous reste intact. */
export function graver(g: CanvasRenderingContext2D, map: HTMLImageElement, taches: Tache[], seed: number) {
  let s = 11 + seed % 97; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const QW = 672, QH = 378, m = document.createElement('canvas'); m.width = QW; m.height = QH;
  const mg = m.getContext('2d')!; mg.scale(QW / MW, QH / MH);
  const blob = (x: number, y: number, r: number, a: number) => { mg.fillStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < 26; i++) { const an = rnd() * 6.28, d = rnd() * r * 0.55, rr = r * (0.35 + rnd() * 0.45); mg.beginPath(); mg.arc(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.8, rr, 0, 6.28); mg.fill(); } };
  taches.forEach(t => blob(...t));
  // bord effiloché : flou, bruit à deux échelles, seuil doux
  const m2 = document.createElement('canvas'); m2.width = QW; m2.height = QH; const g2 = m2.getContext('2d')!;
  g2.filter = 'blur(9px)'; g2.drawImage(m, 0, 0); g2.filter = 'none';
  const noise = (w: number, h: number) => { const n = document.createElement('canvas'); n.width = w; n.height = h; const gn = n.getContext('2d')!, d = gn.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const val = rnd() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = val; d.data[i + 3] = 255; } gn.putImageData(d, 0, 0); return n; };
  const n2 = document.createElement('canvas'); n2.width = QW; n2.height = QH; const gn2 = n2.getContext('2d')!;
  gn2.drawImage(noise(84, 48), 0, 0, QW, QH); gn2.globalAlpha = 0.45; gn2.drawImage(noise(336, 189), 0, 0, QW, QH);
  const md = g2.getImageData(0, 0, QW, QH), nn = gn2.getImageData(0, 0, QW, QH).data;
  const edge = g2.createImageData(QW, QH);
  for (let i = 0; i < md.data.length; i += 4) {
    const a = md.data[i + 3] / 255, n = nn[i] / 255;
    let val = a * 1.1 + (n - 0.5) * 0.55; val = Math.min(1, Math.max(0, (val - 0.38) / 0.2)); val = val * val * (3 - 2 * val);
    const al = val * Math.min(1, a * 1.6);
    md.data[i] = md.data[i + 1] = md.data[i + 2] = 255; md.data[i + 3] = al * 255;
    const e = Math.max(0, 1 - Math.abs(al - 0.35) / 0.35); edge.data[i] = 70; edge.data[i + 1] = 60; edge.data[i + 2] = 50; edge.data[i + 3] = e * 46;
  }
  g2.putImageData(md, 0, 0);
  const lay = document.createElement('canvas'); lay.width = map.naturalWidth || MW; lay.height = map.naturalHeight || MH; const gl = lay.getContext('2d')!;
  gl.drawImage(map, 0, 0); gl.globalCompositeOperation = 'destination-in'; gl.drawImage(m2, 0, 0, lay.width, lay.height);
  g.drawImage(lay, 0, 0, MW, MH);
  // liseré gris très léger là où le dessin s'arrête
  const ec = document.createElement('canvas'); ec.width = QW; ec.height = QH; ec.getContext('2d')!.putImageData(edge, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.filter = 'blur(1.5px)'; g.drawImage(ec, 0, 0, MW, MH); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
}
