/* Choix des essais joués sur GitHub selon les fichiers modifiés (Hervé, 22/12/2026 : l'attente était trop longue).
   Décor, son, images ou textes seuls : tests rapides + écrans. Dès qu'un autre fichier change (règles, interface, essais, outils
   du dépôt…) : tout, parties complètes comprises. Un fichier inconnu compte donc comme « tout » : on ne se trompe que du côté prudent.
   Usage : node tools/ci/portee.mjs [fichiers modifiés…] ; sans fichier : tout. Affiche la liste des morceaux en JSON. */
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DECOR_ET_TEXTES = [
  /^[^/]+\.md$/,
  /^tools\/(?!ci\/)/,
  /^src\/assets\//,
  /^src\/ui\/(ambiance3d|arc3d|decorfin|eau3d|estampe3d|etendards3d|fond3d|nature3d|objets3d|ombres3d|cache3d|saisons|vie3d|abords|fortLac|torrent3d|brume3d|bruit|qualite|lointain|lieux|pays|nappes|marais3d|essaiHeures|essaiDecors)\.ts$/,
  /^src\/ui\/(son\.ts|sons\.json|terrainText\.ts)$/,
];
export const parties = fichiers => !fichiers.length || fichiers.some(f => !DECOR_ET_TEXTES.some(r => r.test(f)));

/** Essais d'écran, groupés pour durer à peu près autant (10 à 15 min chacun, mesuré le 23/12/2026, dernier groupe
    coupé en deux le 25/12/2026, puis de nouveau le 27/12/2026 : il durait 43 à 55 min ; puis en trois le 01/01/2027 :
    80 min, arrêté avant la fin ; GitHub arrête un morceau à 80 min, et ses machines vont parfois moitié moins vite). Tout nouvel essai va dans le dernier groupe. */
const A_PART = ['play.mjs', 'capture.mjs', 'serveur.mjs'];
const GROUPES = [['campagne.mjs', 'marche.mjs'], ['arene-cam.mjs', 'fenetres.mjs', 'sons.mjs'], ['gains.mjs', 'heures.mjs'],
  ['bandeaux.mjs', 'chargement.mjs', 'face-a-face.mjs', 'provinces.mjs', 'regles-combat.mjs', 'survol-ennemi.mjs'],
  ['abords.mjs', 'atelier.mjs', 'chronique.mjs', 'clans.mjs', 'coup-decisif.mjs', 'couvrir.mjs', 'etendards.mjs', 'galerie.mjs', 'vies.mjs'],
  ['hiver.mjs', 'lieux.mjs'], ['dix-huit.mjs', 'embuscades.mjs', 'menu.mjs', 'qualite.mjs', 'rencontres.mjs']];
export function morceaux(fichiers, essais = readdirSync('e2e')) {
  const ecrans = essais.filter(f => f.endsWith('.mjs') && !A_PART.includes(f)).sort();
  const reste = ecrans.filter(f => !GROUPES.flat().includes(f));
  const lots = [...GROUPES.map(g => g.filter(f => ecrans.includes(f))), reste].filter(g => g.length);
  const M = [{ nom: 'regles', essais: '' }, ...lots.map((g, i) => ({ nom: 'ecrans-' + (i + 1), essais: g.join(' ') }))];
  if (parties(fichiers)) for (const v of ['desktop', 'plan2d', 'difficile', 'divers']) M.push({ nom: 'parties-' + v.split(',')[0], essais: 'play.mjs', vues: v });
  return M;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(morceaux(process.argv.slice(2))));
