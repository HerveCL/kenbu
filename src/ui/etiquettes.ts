/** Étiquettes au-dessus des guerriers de l'arène (choix d'Hervé, 25/12/2026) : un seul style, le petit rectangle noir, à la place des grands pictos
 *  cernés et du cadre rouge des dégâts. Sur une même ligne, deux rectangles séparés : à gauche ce qu'est ce guerrier (chevrons de rang, arme, étoiles, puis
 *  les pictos de son état : garde, côte à côte, ordre, rempart), à droite ce que ton coup lui fait (charge, deux contre un, dégâts). L'arène dit quoi montrer
 *  et où (`Arena3D.etiquettes`) ; le sigle de la troupe n'y est pas, on le confondait avec les pictos d'état (Hervé, 27/12/2026) : il est dans la fiche du bandeau ; tout garde la même taille à l'écran quel que soit le zoom. */
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { WEAPONS } from '../engine/board';
import { bonusIcon, rankIcon, type BonusPicto } from './pictos';
import { weaponPicto } from './weaponArt';

/** Trois lettres à côté du picto des sabres, qui se ressemblent en petit (Hervé, 21/12/2026) ; le kanabō et l'arc se reconnaissent seuls. */
export const SABRES: Partial<Record<WeaponKey, string>> = { wakizashi: 'wak.', katana: 'kat.', nodachi: 'nod.' };
export interface Etiquette {
  id: number; x: number; y: number;
  /** rang, arme et étoiles : pion sous la souris, ou tous tant qu'Alt est tenue */
  qui: { type: UnitType; owner: Player; weapon: WeaponKey; etoiles: number; /** homme sans clan : ni rang ni sigle */ bande?: boolean } | null;
  etat: BonusPicto[];
  coup: { pictos: BonusPicto[]; texte: string } | null;
  /** PV que vient de rendre un kit de soin, montrés un instant */
  soin?: number;
}
const picto = (k: BonusPicto) => bonusIcon(k, 14);
/** Les deux rectangles d'un guerrier. */
export function etiquetteHtml(e: Etiquette): string {
  const q = e.qui, abr = q && SABRES[q.weapon];
  const gauche = (q ? `${q.bande ? '' : rankIcon(q.type, 9)}<span class="arme" title="${WEAPONS[q.weapon].name}">${weaponPicto(q.weapon, 14)}${abr ? `<small>${abr}</small>` : ''}</span>${q.etoiles ? `<span class="st" aria-label="${q.etoiles} étoile${q.etoiles > 1 ? 's' : ''}">${'★'.repeat(q.etoiles)}</span>` : ''}` : '') + e.etat.map(picto).join('');
  return (gauche ? `<span class="figtip${q ? ' qui' : ''}${q?.owner ? ' p1' : ''}">${gauche}</span>` : '') + (e.coup ? `<span class="figtip coup">${e.coup.pictos.map(picto).join('')}<b>${e.coup.texte}</b></span>` : '') + (e.soin ? `<span class="figtip coup soigne"><b>+${e.soin} PV</b></span>` : '');
}
const posees = new Map<number, { el: HTMLElement; html: string }>();
/** Appelé à chaque dessin de l'arène : les étiquettes suivent la caméra et les pions, sans jamais sortir de l'écran. */
export function poserEtiquettes(l: Etiquette[]) {
  const boite = document.getElementById('etiquettes')!, vues = new Set<number>();
  for (const e of l) {
    const html = etiquetteHtml(e); if (!html) continue; vues.add(e.id);
    let p = posees.get(e.id); if (!p) { p = { el: document.createElement('div'), html: '' }; p.el.className = 'etiq'; p.el.dataset.fig = String(e.id); boite.append(p.el); posees.set(e.id, p); }
    if (p.html !== html) { p.html = html; p.el.innerHTML = html; }
    const w = p.el.offsetWidth;
    p.el.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, e.x - w / 2)))}px,${Math.round(Math.max(4, e.y - 21))}px)`;
  }
  posees.forEach((p, id) => { if (!vues.has(id)) { p.el.remove(); posees.delete(id); } });
}
