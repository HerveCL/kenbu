/** Page « Options » du menu principal sur PC (version A choisie par Hervé, codée le 22/12/2026) : une page de papier, des onglets à gauche.
 *  Rien que des textes et des lignes de choix : les réglages eux-mêmes restent dans `main.ts`, `son.ts` et `commandes.ts`. */
import './menu.css';

export const ONGLETS = [
  { id: 'son', kj: '音', t: 'Son' },
  { id: 'affichage', kj: '画', t: 'Affichage' },
  { id: 'partie', kj: '戦', t: 'Partie' },
  { id: 'raccourcis', kj: '鍵', t: 'Raccourcis' },
  { id: 'langue', kj: '語', t: 'Langue' },
  { id: 'apropos', kj: '者', t: 'À propos' },
] as const;
export type Onglet = typeof ONGLETS[number]['id'];

export interface Choix { v: string; t: string; html?: string }
/** Une ligne : à gauche ce qu'on règle, à droite le choix (sépia plein = choisi). */
export const ligne = (label: string, regle: string, choix: Choix[], actuel: string, aide = '') => `<div class="oli"><div class="olb"><b>${label}</b>${aide ? `<span>${aide}</span>` : ''}</div>
  <div class="dopt" role="radiogroup" aria-label="${label}">${choix.map(c => `<button class="${c.v === actuel ? 'on' : ''}" data-regle="${regle}:${c.v}" role="radio" aria-checked="${c.v === actuel}">${c.html || c.t}</button>`).join('')}</div></div>`;
export const ouiNon = (label: string, regle: string, oui: boolean, aide = '') => ligne(label, regle, [{ v: 'non', t: 'Non' }, { v: 'oui', t: 'Oui' }], oui ? 'oui' : 'non', aide);

const touches = (l: [string, string[]][]) => l.map(([t, k]) => `<div class="orac"><span>${t}</span><span class="ok">${k.map(x => `<kbd>${x}</kbd>`).join('')}</span></div>`).join('');
/** Raccourcis : `gauche` et `droite` sont les lettres écrites sur le clavier du joueur (A et E en français, Q et E ailleurs). */
export const raccourcis = (gauche: string, droite: string) => `<div class="orc"><div><h3>Partie</h3>${touches([['Finir le tour', ['Entrée']], ['Annuler un déplacement', ['Retour arrière']], ['Repères de tous les pions', ['Alt']], ['Où un adversaire peut aller', ['Souris sur lui']], ['Menu principal, retour au jeu', ['Échap']]])}</div>
  <div><h3>Caméra</h3>${touches([['Vue d\'ensemble', ['Espace']], ['Tourner', [gauche, droite]], ['Tourner et incliner', ['Clic droit + glisser']], ['Incliner', ['Ctrl + molette']], ['Zoomer', ['Molette']], ['Déplacer la vue', ['Glisser']]])}</div></div>`;

export const pageOptions = (o: Onglet, contenu: string, fermer: string) => `<h2>Options <span class="kj" aria-hidden="true">設</span></h2>
  <div class="ocorps"><div class="oong" role="tablist" aria-label="Options">${ONGLETS.map(x => `<button role="tab" aria-selected="${x.id === o}" class="${x.id === o ? 'on' : ''}" data-onglet="${x.id}"><span class="kj" aria-hidden="true">${x.kj}</span>${x.t}</button>`).join('')}</div>
  <div class="opage" role="tabpanel">${contenu}</div></div>
  <div class="btns"><button class="primary" id="setDone">${fermer}</button></div>`;
