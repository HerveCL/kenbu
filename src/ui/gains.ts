// Fin d'un combat : l'expérience au-dessus de chaque guerrier, et le riz là où les ennemis sont tombés (maquette A choisie par Hervé, 23/12/2026).
import './gains.css';
import { TITRES } from '../engine/board';
import type { GainXp } from '../engine/gains';
import { kokuIcon } from './pictos';

type Point = { x: number; y: number };
export interface Etiquette extends Point { w: number; h: number }
/** Remonte les étiquettes qui se recouvrent, la plus basse d'abord ; (x, y) = milieu du bas. */
export function ecarter<T extends Etiquette>(l: T[]): T[] {
  const mis: T[] = [];
  for (const e of [...l].sort((a, b) => b.y - a.y)) {
    for (let n = 0; n < 20; n++) { const o = mis.find(m => Math.abs(m.x - e.x) < (m.w + e.w) / 2 && e.y > m.y - m.h && m.y > e.y - e.h); if (!o) break; e.y = o.y - o.h; }
    mis.push(e);
  }
  return l;
}
export interface GainsChamp { xp: GainXp[]; /** cases où un ennemi est tombé */ tombes: Point[]; /** koku par ennemi, 0 si la bataille continue */ parEnnemi: number }
/** Texte d'un guerrier : son expérience et, s'il vient de changer de niveau, ses étoiles (une par niveau gagné depuis le premier), son titre et leur bonus. */
export const texteXp = (g: GainXp) => `+${g.xp} XP${g.niveau ? `<small><i aria-hidden="true">${'★'.repeat(g.niveau - 1)}</i> ${[TITRES[g.niveau - 1][0], g.bonus].filter(Boolean).join(', ')}</small>` : ''}`;

let pour: object | null = null, places: { el: HTMLElement; ou: () => Point | null; w: number; h: number }[] = [];
/** `combat` : le combat fini, ou null pour tout ranger. `tete` et `sol` donnent la place à l'écran d'un guerrier et d'une case. */
export function gainsChamp(combat: object | null, lire: () => GainsChamp, attente: number, tete: (id: number) => Point | null, sol: (c: Point) => Point | null) {
  if (combat !== pour) {
    pour = combat; places = [];
    const el = document.getElementById('gains')!; el.hidden = !combat; el.innerHTML = '';
    if (!combat) return;
    const G = lire(), poser = (html: string, ou: () => Point | null, i: number) => {
      const d = document.createElement('div'); d.style.setProperty('--d', Math.round(attente + 700 + i * 140) + 'ms'); d.innerHTML = `<span>${html}</span>`; el.append(d);
      places.push({ el: d, ou, w: d.offsetWidth, h: d.offsetHeight });
    };
    G.xp.forEach((g, i) => poser(texteXp(g), () => tete(g.id), i));
    // une arme gagnée tient le milieu du champ : le riz se lit alors sur l'étendard
    if (G.parEnnemi && document.getElementById('prise')?.hidden !== false) G.tombes.forEach((c, i) => poser(`+${G.parEnnemi} <em>${kokuIcon(22)}</em>`, () => { const p = sol(c); return p && { x: p.x, y: p.y + 26 }; }, G.xp.length + i));
  }
  placerGains();
}
/** Suit la caméra : rappelé à chaque dessin de l'arène. */
export function placerGains() {
  if (!places.length) return;
  // l'arme gagnée passe avant : une étiquette qui tomberait dessus s'efface, le bilan la redira
  const pris = document.getElementById('prise'), z = pris && !pris.hidden ? pris.getBoundingClientRect() : null;
  const r = document.getElementById('gains')!.getBoundingClientRect(), l = places.flatMap(p => { const o = p.ou(); p.el.hidden = !o; return o ? [{ el: p.el, x: o.x - r.left, y: o.y - r.top, w: p.w, h: p.h }] : []; });
  // l'encre se fond sur les bords : seul le milieu compte pour les recouvrements ; aucune ne sort de l'écran ni ne passe sous le bandeau (la vue ne recule plus en fin de combat)
  const bas = (document.getElementById('actionbar')?.getBoundingClientRect().top || r.bottom) - r.top;
  const haut = (e: Etiquette) => { e.x = Math.max(e.w / 2 + 29, Math.min(r.width - e.w / 2 - 29, e.x)); e.y = Math.max(Math.min(e.y, bas), e.h + 17); }; // 29 et 17 : le fondu de l'encre, retiré plus haut des tailles
  l.forEach(e => { Object.assign(e, { w: e.w - 56, h: e.h - 16 }); haut(e); });
  ecarter(l).forEach(haut); l.forEach(e => {
    e.el.style.visibility = z && e.x + r.left + e.w / 2 > z.left && e.x + r.left - e.w / 2 < z.right && e.y + r.top > z.top && e.y + r.top - e.h < z.bottom ? 'hidden' : '';
    e.el.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px) translate(-50%,-100%)`; });
}
