/** Panneau d'essai des heures (Hervé, 22/12/2026) : changer d'heure pendant la partie, ouvrir une arène de chaque terrain et mesurer la
 *  fluidité sur son PC. Absent du jeu publié : seulement avec ?essai=heures, ou dans une version construite avec VITE_ESSAI=heures. */
import { HEURES, HEURE_NOM, heureOn, setHeure, type Heure } from './heures';
import type { TerrainKey } from '../engine/board';

export interface Vue { renderNow(): void; readonly renderer: { getContext(): WebGLRenderingContext | WebGL2RenderingContext } }
interface Acces { vue(): Vue | null; arene(t: TerrainKey): boolean }
/** Mesure d'une heure : temps de dessin d'une image (ms, valeur du milieu) et images par seconde vues à l'écran. */
export interface Mesure { heure: Heure; ms: number; ips: number }

const milieu = (a: number[]) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
/** Avis en clair : la version PC vise 60 images par seconde, soit 16,7 ms par image. */
export function avis(ms: number) { return ms <= 11 ? 'fluide, avec de la marge' : ms <= 16.7 ? 'fluide, juste' : ms <= 33 ? 'un peu saccadé' : 'saccadé'; }

/** Dessine l'écran en continu pendant `duree` ms. Lire un point de l'image oblige à attendre la carte graphique : on mesure le vrai temps
 *  de dessin, même quand l'écran plafonne à 60 images par seconde. */
export async function mesurer(v: Vue, heure: Heure, duree: number): Promise<Mesure> {
  const gl = v.renderer.getContext(), px = new Uint8Array(4), ms: number[] = [];
  const image = () => new Promise<number>(r => requestAnimationFrame(r));
  setHeure(heure); const d0 = performance.now();
  for (let i = 0; i < 30; i++) { await image(); v.renderNow(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (performance.now() - d0 > 1500) break; } // premières images : préparation des matières, hors mesure
  const t0 = await image(); let t = t0, n = 0;
  while (t - t0 < duree) { const a = performance.now(); v.renderNow(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - a); t = await image(); n++; }
  return { heure, ms: milieu(ms), ips: Math.round(n * 1000 / (t - t0)) };
}

const ARENES: [TerrainKey, string][] = [['plaine', 'Plaine'], ['bambou', 'Bambous'], ['colline', 'Colline'], ['riziere', 'Marais']];

export function panneauHeures(acces: Acces) {
  const css = document.createElement('style');
  css.textContent = `#essaiH{position:fixed;left:14px;top:112px;z-index:7;width:172px;padding:10px;border-radius:12px;background:#1d2023e6;color:#e3d9c0;box-shadow:inset 0 0 0 1px #ffffff2a;font:14px/1.35 "Faustina","Shippori Mincho",serif}
#essaiH h2{font:700 13px "Faustina","Shippori Mincho",serif;margin:0 0 6px;color:#e3d9c0}#essaiH h2:not(:first-child){margin-top:8px}
#essaiH .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}#essaiH button{min-height:36px;margin:0;padding:0 6px;border:0;border-radius:8px;background:#ffffff14;color:#e3d9c0;font:700 13px "Faustina","Shippori Mincho",serif;box-shadow:inset 0 0 0 1px #ffffff26;cursor:pointer}
#essaiH button:hover{background:#ffffff26}#essaiH button[aria-pressed=true]{background:#8F4536}#essaiH button:disabled{opacity:.5;cursor:default}#essaiH .m{width:100%;margin-top:8px}
#essaiH p{margin:6px 0 0;font-size:13px}#essaiH dl{margin:4px 0 0;font-size:13px}#essaiH dt{font-weight:700;margin-top:3px}#essaiH dd{margin:0}`;
  const el = document.createElement('div'); el.id = 'essaiH';
  el.innerHTML = `<button class="m" data-r0 aria-expanded="true" style="margin:0 0 8px">Réduire</button><div data-c><h2>Heure</h2><div class="g">${HEURES.map(h => `<button data-h="${h}">${HEURE_NOM[h]}</button>`).join('')}</div>
<h2>Voir une arène</h2><div class="g">${ARENES.map(([k, n]) => `<button data-a="${k}">${n}</button>`).join('')}</div>
<button class="m" data-m>Mesurer la fluidité</button><div data-r aria-live="polite"></div></div>`;
  document.head.appendChild(css); document.body.appendChild(el);
  const res = el.querySelector('[data-r]') as HTMLElement, marquer = () => el.querySelectorAll<HTMLElement>('[data-h]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.h === (heureOn() || 'jour'))));
  marquer();
  const dire = (t: string) => { res.innerHTML = '<p></p>'; res.firstElementChild!.textContent = t; };
  el.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    b.blur(); // Espace doit rester « Vue d'ensemble »
    if (b.dataset.r0 !== undefined) { const c = el.querySelector('[data-c]') as HTMLElement; c.hidden = !c.hidden; b.textContent = c.hidden ? 'Essai des heures' : 'Réduire'; b.setAttribute('aria-expanded', String(!c.hidden)); b.style.marginBottom = c.hidden ? '0' : '10px'; return; }
    if (b.dataset.h) { setHeure(b.dataset.h as Heure); marquer(); return; }
    if (b.dataset.a) { if (!acces.arene(b.dataset.a as TerrainKey)) dire('Commence d’abord une partie et place tes pions.'); else res.innerHTML = ''; return; }
    const v = acces.vue(); if (!v) { dire('Commence d’abord une partie et place tes pions.'); return; }
    const avant = heureOn() || 'jour', bs = [...el.querySelectorAll('button')]; bs.forEach(x => { x.disabled = true; });
    const out: Mesure[] = [];
    try { for (const h of HEURES) { dire(`Mesure en cours : ${HEURE_NOM[h].toLowerCase()}…`); out.push(await mesurer(v, h, 3000)); } }
    finally { setHeure(avant); marquer(); bs.forEach(x => { x.disabled = false; }); }
    res.innerHTML = '<dl>' + out.map(m => `<dt>${HEURE_NOM[m.heure]}</dt><dd>${m.ips} images/s, ${m.ms.toFixed(1).replace('.', ',')} ms<br>${avis(m.ms)}</dd>`).join('') + '</dl>';
  });
}
