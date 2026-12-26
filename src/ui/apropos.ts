/** « À propos » et « Licences », onglet du menu Options (textes et mention de l'IA acceptés par Hervé, 26/12/2026) : ne pas les réécrire sans son accord.
 *  Les auteurs et les textes de licence viennent de `vite.config.ts`, qui les écrit aussi dans `licences.txt`. */
declare const __LICENCES__: { sons: string[]; decors: string[]; textes: { nom: string; texte: string }[] };

const sur = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const FICTION = 'Kenbu est une œuvre de fiction. Les clans, les personnages et les événements de cette histoire sont inventés. Les provinces, les lieux, les titres, les armes et les coutumes viennent du Japon du XVIe siècle, parfois adaptés pour le jeu. Les prénoms sont ceux de l\'époque. Toute ressemblance avec des personnes ou des familles ayant existé serait involontaire.';
/** « la voix » est celle de l'ouverture du jeu. Quand elles seront dans le jeu, ajouter « les musiques ». */
export const IA = 'Kenbu a été imaginé et dirigé par une seule personne, avec l\'aide d\'intelligences artificielles. Les images, les modèles 3D, la voix, le code et les textes ont été créés avec ces outils, puis choisis, corrigés et adaptés pour le jeu. Aucune IA ne crée de contenu pendant que tu joues.';

/** Nom donné par Hervé pour les crédits (26/12/2026). */
export const AUTEUR = 'Conception et direction : Hervé Clairet. © 2026 Hervé Clairet.';

export const pageApropos = () => `<div class="oprop"><h3>Une œuvre de fiction</h3><p>${FICTION}</p>
  <h3>Fait avec l'aide de l'IA</h3><p>${IA}</p>
  <h3>Crédits</h3><p>${AUTEUR}</p><p>Bruitages : ${__LICENCES__.sons.length} auteurs de Freesound. Arbres, plantes et pierres : auteurs du catalogue Meshy. Polices : Faustina et Shippori Mincho. Affichage 3D : three.js.</p>
  <p class="oplien"><button class="lien" id="voirLicences">Licences</button></p></div>`;

export const pageLicences = () => `<div class="oprop"><p class="oplien"><button class="lien" id="finLicences">Retour</button></p>
  <h3>Bruitages</h3><p>Freesound, licence CC0 : ${__LICENCES__.sons.map(sur).join(', ')}.</p>
  <h3>Arbres, plantes et pierres</h3><p>Catalogue Meshy, licence CC0 : ${__LICENCES__.decors.map(sur).join(', ')}.</p>
  ${__LICENCES__.textes.map(t => `<h3>${sur(t.nom)}</h3>${t.texte.split(/\n\s*\n/).map(p => `<p class="oplic" lang="en">${sur(p)}</p>`).join('')}`).join('')}</div>`;
