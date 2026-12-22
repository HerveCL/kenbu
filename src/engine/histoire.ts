/* Kenbu – histoire de la campagne, « Le père trahi » (intrigue choisie par Hervé le 22/12/2026). Aucun affichage ici : seulement les textes et leur tirage.
 * Le père du seigneur a été tué lors d'un banquet au château d'Ōmi, vendu par un des siens. Trois suspects ; un indice par province du milieu ;
 * le traître, tiré avec la carte, n'est nommé qu'à la prise du château. Rien n'est ajouté à la sauvegarde : tout se déduit de la campagne. */
import { rng } from './board';
import { type Campaign, stepsOf } from './campaign';

export type SuspectKey = 'oncle' | 'general' | 'conseiller';
interface Suspect { name: string; role: string; trait: string; /** indice qui l'innocente */ innocent: string; /** indice qui le trahit, sans le nommer */ trace: string; /** révélation, au château */ aveu: string }
export const SUSPECTS: Record<SuspectKey, Suspect> = {
  oncle: {
    name: 'Morinobu', role: 'ton oncle', trait: 'il est gaucher',
    innocent: 'Un médecin a soigné Morinobu la nuit du banquet : il s\'est battu pour ton père jusqu\'au bout. Ce n\'est pas lui.',
    trace: 'Un ancien garde du château a vu la main qui levait la barre de la porte. C\'était une main gauche.',
    aveu: 'Au sommet du donjon, un homme laisse tomber le sabre qu\'il tenait de la main gauche. C\'est Morinobu, ton oncle : il voulait la place de son frère.',
  },
  general: {
    name: 'Kageyasu', role: 'le général de ton père', trait: 'une vieille blessure le fait boiter',
    innocent: 'La tombe de Kageyasu est au bord de la route. Il est mort devant la porte, le sabre à la main. Ce n\'est pas lui.',
    trace: 'Un palefrenier a vu des pas dans la boue, devant la porte ouverte. L\'homme traînait une jambe.',
    aveu: 'Au sommet du donjon, un homme vient vers toi en boitant. C\'est Kageyasu, le général de ton père : on lui avait promis une armée plus grande.',
  },
  conseiller: {
    name: 'Sōan', role: 'le moine qui conseillait ton père', trait: 'il ne quitte jamais son chapelet de jade',
    innocent: 'Sōan était parti en pèlerinage la veille du banquet : tout un village le jure. Ce n\'est pas lui.',
    trace: 'Une servante a trouvé quelque chose sous la barre de la porte : un grain de jade.',
    aveu: 'Au sommet du donjon, un chapelet de jade roule jusqu\'à tes pieds. C\'est Sōan, le conseiller : il croyait acheter la paix avec la vie de ton père.',
  },
};
export const SUSPECT_KEYS = Object.keys(SUSPECTS) as SuspectKey[];
export const TITRE = 'Le père trahi';

/** Le traître de cette campagne, et le suspect innocenté en route : toujours les mêmes pour une campagne donnée. */
export function intrigue(c: { seed: number }): { traitre: SuspectKey; innocent: SuspectKey } {
  const rand = rng(c.seed * 8111 + 23), traitre = SUSPECT_KEYS[Math.floor(rand() * SUSPECT_KEYS.length)];
  const autres = SUSPECT_KEYS.filter(k => k !== traitre);
  return { traitre, innocent: autres[Math.floor(rand() * autres.length)] };
}
const rival = (c: Campaign) => c.nodes.find(n => n.kind === 'chateau')?.clan || '';

/** Texte du départ. */
export const prologue = (c: Campaign): string[] => [
  `Il y a un an, le clan ${rival(c)} invita ton père à un banquet de paix, au château d'Ōmi. Cette nuit-là, une porte s'ouvrit devant les assassins. Ton père ne revint pas.`,
  'La porte ne s\'ouvrait que de l\'intérieur : quelqu\'un de sa maison l\'a trahi.',
  'La route d\'Ōmi est trop bien gardée. Depuis Mikawa, ton clan fera le détour par l\'est et le nord : une année de marche, pour s\'aguerrir et trouver le nom du traître.',
];

const INDICES = 6;
function indice(c: Campaign, i: number): string {
  const { traitre, innocent } = intrigue(c);
  return [
    'Un survivant du banquet se cache ici. « Trois hommes seulement avaient la garde de cette porte, cette nuit-là. »',
    `Tu apprends les trois noms : ${SUSPECT_KEYS.map(k => `${SUSPECTS[k].name}, ${SUSPECTS[k].role} (${SUSPECTS[k].trait})`).join(' ; ')}.`,
    `Un marchand se souvient : la veille du banquet, le clan ${rival(c)} a fait porter un coffre d'or à l'un des trois.`,
    SUSPECTS[innocent].innocent,
    'Un passeur a fait traverser un homme seul, la nuit du banquet. Il ne fuyait pas : il retournait au château.',
    SUSPECTS[traitre].trace,
  ][i];
}
/** Indice trouvé en arrivant à une étape (rien à la 1re bataille ni au château). Les campagnes en 6 étapes gardent les quatre indices utiles. */
export function indiceEtape(c: Campaign, step: number): string | null {
  const last = stepsOf(c) - 1;
  if (step < 1 || step >= last) return null;
  const ordre = last - 1 >= INDICES ? [0, 1, 2, 3, 4, 5] : [0, 1, 3, 5];
  const i = ordre[step - 1];
  return i === undefined ? null : indice(c, i);
}
/** Tout ce que le joueur sait déjà : les indices des provinces atteintes, et l'état des suspects une fois leurs noms connus. */
export function enquete(c: Campaign): { indices: { province: string; texte: string }[]; suspects: { key: SuspectKey; innocente: boolean }[] } {
  const indices = c.path.map(id => c.nodes.find(n => n.id === id)!).flatMap(n => { const texte = indiceEtape(c, n.step); return texte ? [{ province: n.province, texte }] : []; });
  const dit = (t: string) => indices.some(i => i.texte === t), { innocent } = intrigue(c);
  const suspects = dit(indice(c, 1)) ? SUSPECT_KEYS.map(key => ({ key, innocente: key === innocent && dit(SUSPECTS[key].innocent) })) : [];
  return { indices, suspects };
}
export const AU_CHATEAU = 'Le traître est derrière ces murs. Ce soir, tu sauras son nom.';
/** Dernière page : le nom du traître si le château est pris, sinon il reste inconnu. */
export const epilogue = (c: Campaign): string => (c.status === 'gagnee' ? SUSPECTS[intrigue(c).traitre].aveu + ' Ton père est vengé.' : 'Le nom du traître reste enfermé derrière les murs d\'Ōmi.');
