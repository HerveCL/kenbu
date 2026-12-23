// Fin d'un combat sur PC : un étendard se déroule à droite de l'arène (maquette B choisie par Hervé le 22/12/2026) ; sur le plateau aussi, quand une bataille de campagne s'y termine.
// Il attend la fin du dernier geste, reste jusqu'à « Continuer » et ne se rejoue pas quand l'écran se redessine.
import './etendard.css';
import { kokuIcon } from './pictos';

const n = (k: number, un: string, des: string) => (k > 1 ? `${k} ${des}` : `1 ${un}`);
/** Les deux lignes du bas : ennemis tombés, puis pertes du joueur. */
export function bilanCombat(fighters: { owner: number; hp: number }[]) {
  const tombes = (o: number) => fighters.filter(f => f.owner === o && f.hp <= 0).length, eux = tombes(1), moi = tombes(0);
  return [eux ? n(eux, 'ennemi tombé', 'ennemis tombés') : 'Aucun ennemi tombé', moi ? n(moi, 'perte dans ton clan', 'pertes dans ton clan') : 'Aucune perte'];
}

let pour: object | null = null;
/** `combat` : le combat fini, ou null pour ranger l'étendard ; `attente` : temps restant du dernier geste (ms). */
export function etendard(combat: { fighters: { owner: number; hp: number }[] } | null, gagne = false, attente = 0, koku: () => number | null = () => null) {
  if (combat === pour) return;
  pour = combat;
  const el = document.getElementById('etendard')!;
  el.hidden = !combat;
  if (!combat) { el.innerHTML = ''; return; }
  el.className = 'etendard ' + (gagne ? 'gagne' : 'perdu');
  el.style.setProperty('--attente', Math.round(attente) + 'ms');
  const k = koku(); // à la fin d'une bataille de campagne : ce qu'elle rapporte (Hervé, 23/12/2026)
  el.innerHTML = `<i class="hampe"></i><div class="etoffe"><span class="kj" aria-hidden="true">${gagne ? '勝' : '敗'}</span><b>${gagne ? 'Victoire' : 'Défaite'}</b><p>${bilanCombat(combat.fighters).join('<br>')}</p>${k === null ? '' : `<p class="butin"><b>+${k}</b> koku ${kokuIcon(18)}</p>`}</div>`;
}
