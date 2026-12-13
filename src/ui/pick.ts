/* Kenbu – que faire quand le joueur touche le plateau (2D ou 3D) : déplacer, attaquer, sélectionner. Sans affichage. */
import * as S from '../engine/board';
import type { Game, Hex } from '../engine/board';

export type PickAction =
  | { kind: 'move'; id: number; q: number; r: number; cost: number; attack: boolean }
  | { kind: 'select'; id: number | null }
  | { kind: 'place'; q: number; r: number }
  | { kind: 'none' };

/** unitId : pion touché (prioritaire : c'est ce que le joueur voit) ; cell : case touchée (sous le doigt, hors pions). */
export function decide(g: Game, sel: number | null, unitId: number | null, cell: Hex | null): PickAction {
  if (g.phase === 'placement') return cell ? { kind: 'place', q: cell.q, r: cell.r } : { kind: 'none' };
  if (g.phase !== 'play') return { kind: 'none' };
  // toucher la case d'un pion vaut toucher le pion (sur téléphone le pion est petit, la case l'est moins) ; ton pion d'abord
  const here = cell ? S.unitsAt(g, cell.q, cell.r).sort((a, b) => a.owner - b.owner) : [];
  const target = unitId !== null ? g.units.find(u => u.id === unitId) : here[0];
  const at = target ? { q: target.q, r: target.r } : cell;
  if (!at) return { kind: 'none' };
  if (sel && g.turn === 0) {
    const u = g.units.find(x => x.id === sel);
    const d = u && S.reachable(g, u).get(S.key(at.q, at.r));
    if (u && d) return { kind: 'move', id: u.id, q: at.q, r: at.r, cost: d.cost, attack: d.attack };
  }
  return { kind: 'select', id: target ? target.id : null };
}
