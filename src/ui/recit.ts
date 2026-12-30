/* Kenbu – l'histoire de la première année, « Les signatures » : le carnet de Kamon et l'acte signé en cercle (choix A d'Hervé, 26/12/2026,
 * contre un texte posé sur la carte et des scènes peintes). À gauche Kamon (images, choix A d'Hervé, 28/12/2026) ou un objet qui suit la partie, à droite ce que Kamon écrit ; un clic tourne la page.
 * Les demandes de Mikawa (27/12/2026) se lisent sur la même page, toutes les années.
 * Textes acceptés par Hervé les 26 et 27/12/2026 : ne rien y changer sans son accord. Quand chaque page arrive et ce que coûtent les réponses : src/engine/recit.ts. */
import { estOrdre } from '../engine/ordre';
import { TITRE_ORDRE, objetOrdre, reponsesOrdre, suiteOrdre, texteOrdre } from './ordre';
export { loi } from './ordre';
import './recit.css';
import * as S from '../engine/board';
import { stepsOf, type Campaign } from '../engine/campaign';
import { anReel } from '../engine/chronique';
import * as R from '../engine/recit';
import { jourEtape, saisonDu } from '../engine/temps';
import { kokuIcon } from './pictos';
import { portraitHtml } from './portraits';
import imgOrdre from '../assets/recit/ordre.webp';
import imgHauteur from '../assets/recit/hauteur.webp';
import imgLettres from '../assets/recit/lettres.webp';
import imgInsigne from '../assets/recit/insigne.webp';

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
const NOMBRE = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
export const nb = (n: number) => NOMBRE[n] || String(n);

// ---------- les textes ----------
/** Les titres de l'année 2 sont lus au moment d'écrire la page : `ordre.ts` se sert des dessins de ce fichier, ses mots n'existent pas encore quand celui-ci se charge. */
const titre = (s: R.Scene) => (TITRE as Record<string, string>)[s] ?? TITRE_ORDRE[s as keyof typeof TITRE_ORDRE];
const TITRE: Record<Exclude<R.Scene, keyof typeof TITRE_ORDRE>, string> = { ordre: 'L\'ordre', rentrent: 'Ceux qui rentrent', sceaux: 'Douze sceaux', lettres: 'Douze lettres', rendues: 'Les lettres rendues', heritier: 'L\'héritier', comptes: 'Les comptes', insigne: 'L\'insigne', ami: 'Le vieil ami', remis: 'L\'acte remis', envoye: 'L\'envoyé du shogun', pont: 'Le pont', recolte: 'La récolte' };
export const ACTE = 'C\'est la copie d\'un acte. À la fin de l\'hiver, un homme a voulu tuer le shogun. Il est mort sans parler, et il portait sur la manche l\'insigne des Hishi. Douze clans m\'accusent de l\'avoir envoyé. Ils ont signé en cercle, pour qu\'on ne sache pas qui a signé le premier. Je connais six de ces sceaux.';
/** Ce que dit l'héritier de chaque clan. Kurogane et Yukishiro ont leur propre scène. */
export const RAISON: Record<string, string> = {
  Hayate: 'Il m\'a dit que son frère aîné voulait se faire un nom, et qu\'il avait signé le jour même.',
  Shiranami: 'Il m\'a dit qu\'on leur avait promis du riz contre la signature. Le riz n\'est jamais arrivé.',
  Aonami: 'Son frère est mort dans une guerre où leur clan combattait à côté du mien. Il m\'a demandé si je me souvenais de son nom. Je m\'en souvenais.',
  Homura: 'Il m\'a dit que son père me croyait coupable. Lui n\'en sait rien, et il ne veut pas signer ce qu\'il ne sait pas.',
  Kagaribi: 'Il m\'a dit que son père avait signé pour ne pas être accusé à son tour.',
  Mizuchi: 'Il m\'a demandé de lui lire l\'acte. Chez eux, personne ne l\'avait lu avant de signer.',
  Tsukikage: 'Il m\'a montré l\'argent reçu pour la signature. La moitié n\'était pas encore dépensée.',
  Akagiri: 'Il m\'a parlé d\'une terre que nous leur avons prise. Je lui ai répondu que c\'était vrai.',
  Karasuba: 'Il m\'a dit que leur père avait signé avant de mourir, et que son frère n\'avait pas osé le contredire.',
  Usugumo: 'Il m\'a dit que leur sceau avait servi sans leur accord, et m\'a demandé de ne le répéter à personne. Je l\'écris seulement ici.',
};
const CONDITION = (h: R.Heritier) => ({ riz: `Il retirera la signature si je donne ${nb(R.prix(h))} koku de riz à ses villages.`, soins: 'Il retirera la signature si je lui laisse de quoi soigner ses blessés.', otage: 'Il retirera la signature si l\'un de mes hommes reste chez lui jusqu\'à l\'hiver.' }[h.condition]);
/** Ce que Kamon écrit, un paragraphe par entrée. */
export function texte(c: Campaign, s: R.Scene): string[] {
  if (estOrdre(s)) return texteOrdre(c, s);
  const premiere = c.results[c.path[0]], morts = c.memorial.length;
  switch (s) {
    case 'ordre': return ['Premier jour du printemps. Un officier attend devant ma porte avec une troupe. Il a l\'ordre de m\'emmener, parce que j\'aurais voulu faire tuer le shogun.',
      'J\'ai demandé à voir le sceau du shogun. L\'ordre ne porte que des sceaux de clans. Si mon maître m\'avait appelé, je serais sorti seul et sans arme.',
      'J\'ai fait dire à l\'officier combien d\'hommes j\'avais derrière le mur. Il est resté.'];
    case 'rentrent': {
      const debut = 'J\'ai suivi la bataille depuis la hauteur. Le taishō, qui mène mes hommes au combat, ', page = 'Demain matin, je recopierai une page de prières, comme les autres jours.';
      if (premiere === 'victoire') return morts ? [debut + 'est venu faire son rapport et il est resté debout. Il m\'a donné les noms de ceux qui sont tombés. Je les ai écrits.', `J'ai ensuite ouvert la liste des veuves et ajouté une ligne pour chaque maison. Demain matin, je recopierai ${nb(1 + morts)} pages de prières.`]
        : [debut + 'est venu me dire que tous étaient rentrés.', page];
      const retraite = debut + 'est revenu à la nuit et m\'a dit que nous devions quitter la place. ';
      return morts ? [retraite + 'Des hommes sont restés là-bas.', 'J\'ai écrit leurs noms en premier. Puis j\'ai demandé qui connaissait assez le terrain pour aller chercher les corps avant l\'aube.'] : [retraite + 'Tous ont pu rentrer.', page];
    }
    case 'sceaux': return [premiere === 'victoire' ? 'Le taishō a posé devant moi un papier trouvé sur l\'officier.' : 'Le taishō a posé devant moi un papier que l\'ennemi avait cloué à ma porte.', ACTE,
      'Le taishō m\'a demandé contre qui marcher. Je lui ai relu la dernière ligne de l\'acte : un clan peut retirer sa signature, s\'il le fait par écrit. L\'acte lui-même est gardé par l\'un des douze. S\'il le rend, l\'accusation tombe pour tous. Ils n\'ont pas écrit lequel. Nous irons donc les voir l\'un après l\'autre.',
      'J\'ai recopié les douze noms. Yukishiro est notre voisin, mais je l\'ai écrit en dernier. Puis j\'ai demandé lequel des autres était le plus près, et à combien de jours.'];
    case 'lettres': return ['J\'ai écrit douze fois la même lettre. Je demande à chaque clan de retirer sa signature, et je l\'avertis que je viens avec mes hommes.',
      'Le taishō voulait rayer la dernière phrase, parce qu\'elle laisse à l\'ennemi le temps de se préparer. Je n\'entre pas chez un seigneur sans le prévenir. La phrase est restée.',
      'Il a demandé des flèches en plus. Je les lui ai données.'];
    case 'rendues': return ['Les douze lettres sont revenues. Aucune n\'a été ouverte. Lire la lettre d\'un traître est déjà une faute, et aucun des douze n\'a voulu la commettre. Le taishō a dit que c\'était donc la guerre. Je n\'ai rien trouvé à lui répondre.',
      // au village ou au sanctuaire, pas de seigneur à affronter
      'J\'ai fait ranger les lettres dans mon coffre. Je les remettrai moi-même, une par une.' + (c.rest ? '' : ' La première est pour le seigneur de cette province.')];
    case 'heritier': {
      const h = c.recit!.heritier!;
      if (h.mort) return [`Le seigneur des ${h.clan} est mort au combat. Son héritier m'a reçu debout. Il m'a rendu la lettre sans la lire et je n'ai pas insisté.`, 'J\'ai fait ramener le corps, avec l\'armure et les sabres. Le nom reste sur ma liste.'];
      return [`Le seigneur des ${h.clan} s'est rasé la tête ce matin et a quitté sa charge. Son héritier m'a reçu à sa place. Je lui ai remis la lettre et il l'a lue devant moi.`, `${RAISON[h.clan] ? RAISON[h.clan] + ' ' : ''}${CONDITION(h)}`];
    }
    case 'comptes': return [`${morts ? 'J\'ai ouvert la liste des veuves et j\'ai compté le riz dû à chaque maison.' : 'J\'ai ouvert le registre des blessés et j\'ai compté le riz dû à ceux qui ne feront pas la récolte.'} Puis j'ai compté les morts d'en face, sur la même page. L'hiver dernier, plusieurs de ces clans étaient encore nos alliés.`,
      'Je n\'ai pas assez de riz pour leurs familles et les nôtres.'];
    case 'insigne': return ['Un moine a demandé à me voir. Il a enterré l\'homme qui a voulu tuer le shogun, et il veut savoir quel nom écrire sur la tombe. Il pensait que je le connaissais. Je ne le connais pas.',
      'Il m\'a laissé l\'insigne que cet homme portait sur la manche. Depuis le printemps, je le croyais faux. J\'ai retourné le tissu, et la couture est celle de nos ateliers, à Mikawa. On a pu nous le voler. L\'homme a pu être l\'un des miens.',
      'Le taishō voulait le brûler avant que quelqu\'un le voie. Je l\'ai gardé. J\'ai envoyé mon meilleur cavalier à Mikawa chercher le registre des insignes. Il y est écrit à qui nous les avons donnés.'];
    // le gardien de l'acte (accord d'Hervé, 30/12/2026)
    case 'ami': return c.recit!.ami === 'victoire' ? ['Le seigneur de Yukishiro s\'est rasé la tête et a laissé sa charge à son héritier. Il m\'a servi le thé lui-même. Je lui ai demandé pourquoi il avait signé.',
      'Les autres clans voulaient ma mort. Il a accepté de signer à une condition : que la peine soit l\'exil. Personne d\'autre n\'avait parlé pour moi. Je ne le savais pas quand j\'ai envoyé mes hommes contre les siens.',
      'Il m\'a dit : « L\'acte est au fort d\'Ōmi, chez les Kurogane. »',
      'Ses écuries étaient vides. Il y a des années, il nous avait donné ses chevaux pour une guerre. Je lui ai demandé combien étaient revenus. Il m\'a demandé si je voulais encore du thé.']
      : ['Le seigneur de Yukishiro m\'a écrit. Il a signé pour que ma peine soit l\'exil et non la mort.', 'Il écrit aussi : « L\'acte est au fort d\'Ōmi, chez les Kurogane. »', 'Il ajoute qu\'il a fait soigner nos blessés.'];
    case 'remis': return [...(c.recit!.gardienMort ? ['Le seigneur de Kurogane est mort en défendant la porte. Ses hommes m\'ont remis l\'acte. Il en était le gardien.', 'Ils sont repartis pour l\'Ise avec son corps, son armure et leurs armes.']
      : ['Le seigneur de Kurogane m\'a ouvert la porte lui-même et m\'a remis l\'acte. Il en était le gardien.', 'Il m\'a dit qu\'il l\'avait gardé tant qu\'il avait assez d\'hommes pour le faire. Je lui ai répondu qu\'il n\'avait commis aucune faute.',
        'Il s\'est rasé la tête et a laissé sa charge à son héritier. Ses hommes sont repartis pour l\'Ise avec leurs armes et leurs blessés.']), 'Les douze signatures ne valent plus rien.'];
    case 'envoye': return ['L\'envoyé du shogun est venu chercher l\'acte. Il l\'a lu, puis il l\'a brûlé devant moi.', 'Il a écrit que le seigneur des Hishi n\'était plus accusé de rien.'];
    case 'pont': return ['Le chef d\'un village de Mikawa est arrivé au camp après six jours de marche. La crue a emporté le pont. Leur riz est coupé, mais il est sur l\'autre rive, et il pleut encore.',
      'Il demande de quoi payer des charpentiers et trois bateaux. Il a fait le compte lui-même. Je l\'ai refait, il est juste.'];
    case 'recolte': return ['Une lettre de Mikawa, écrite par l\'intendant. Il a plu pendant la floraison, et un grain sur trois est vide. Il en a mis une poignée dans la lettre pour que je le voie.',
      'Quarante maisons n\'auront pas de quoi passer l\'hiver. Onze d\'entre elles m\'ont donné un homme. Il demande que je rende une part du riz déjà versé.'];
  }
}
const REPONDU: Record<R.Demande, { oui: string; non: string }> = {
  pont: { oui: 'J\'ai payé. Il a demandé s\'il pouvait dormir une heure avant de repartir, et il est reparti sans attendre le repas.', non: 'J\'ai refusé. Ils passeront le riz à gué, sac par sac. Un de mes hommes est rentré les aider.' },
  recolte: { oui: 'J\'ai fait repartir les sacs par la même route. Il m\'a renvoyé un reçu, et rien d\'autre.', non: 'J\'ai répondu que l\'armée avait besoin de ce riz. Un homme a demandé à rentrer pour chasser et couper du bois. Je ne l\'ai pas retenu.' },
};
/** La phrase que Kamon ajoute une fois la réponse donnée. */
export function suite(c: Campaign, s: R.Scene): string {
  if (R.estDemande(s)) return c.demandes?.reponse ? REPONDU[s][c.demandes.reponse] : '';
  if (estOrdre(s)) return suiteOrdre(c, s);
  const r = c.recit!;
  if (s === 'heritier') return { oui: 'J\'ai accepté. Il a écrit la rétractation de sa main, et j\'ai rayé un nom de ma liste.', non: 'J\'ai refusé. Il m\'a rendu la lettre, et le nom reste sur ma liste.', '': '' }[r.heritier!.reponse || ''];
  if (s === 'comptes') return { nous: 'Nos maisons ont reçu leur part entière. Aux autres, je n\'ai rien envoyé. Le prochain clan le saura avant notre arrivée.', deux: 'Chaque maison a reçu la moitié, chez nous et en face. Deux familles de Mikawa ont fait dire qu\'elles gardaient leur second fils à la ferme. Je n\'ai puni personne.', '': '' }[r.comptes || ''];
  return '';
}

// ---------- les objets, dessinés par le code ----------
/** Nom de chaque clan tel qu'il est écrit sur l'acte, dans l'ordre du cercle. */
export const SIGNES: [string, string][] = [['Hayate', '疾風'], ['Shiranami', '白波'], ['Aonami', '青波'], ['Homura', '焔'], ['Kagaribi', '篝火'], ['Mizuchi', '蛟'], ['Kurogane', '黒鉄'], ['Tsukikage', '月影'], ['Akagiri', '赤霧'], ['Karasuba', '烏羽'], ['Usugumo', '薄雲'], ['Yukishiro', '雪代']];
/** Papier du village, plus brun que celui des clans. */
export const CROQUIS = '#efe3c6';
export const PAPIER = '#fbf4e2', ENCRE = '#1f1712', SCEAU = '#b8332a';
const OMBRE = '<filter id="rob" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="8" stdDeviation="9" flood-color="#3a2412" flood-opacity=".38"/></filter>';
export const FEUILLE = 'M8 14L240 9 470 16 712 10 709 210 714 420 708 614 480 610 250 616 10 611 13 400 7 200Z';
export const svg = (dit: string, corps: string) => `<svg class="robj" viewBox="0 0 720 624" role="img" aria-label="${esc(dit)}"><defs>${OMBRE}</defs>${corps}</svg>`;
export const sceau = (x: number, y: number, k = 1, off = false) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-13" y="-13" width="26" height="26" rx="3" fill="${off ? 'none' : SCEAU}" stroke="${SCEAU}" stroke-width="2"/><path d="M-7-6H7M0-6V7M-7 7H7M-6 1H6" stroke="${off ? SCEAU : '#f3e6cb'}" stroke-width="2" fill="none"/></g>`;
export const colonne = (mot: string, x: number, y: number, px: number, pas = px * 1.06) => [...mot].map((ch, j) => `<text x="${x}" y="${y + j * pas}" font-size="${px}" text-anchor="middle" dominant-baseline="middle">${ch}</text>`).join('');
/** L'acte : douze signatures en cercle ; les retirées sont rayées d'un trait d'encre et leur sceau s'efface. */
export function acte(retirees: string[]) {
  const signes = SIGNES.map(([clan, mot], i) => {
    const off = retirees.includes(clan);
    return `<g transform="translate(360 312) rotate(${i * 30})"><title>${clan}${off ? ', signature retirée' : ''}</title><g${off ? ' opacity=".42"' : ''}><g fill="${ENCRE}">${colonne(mot, 0, mot.length > 1 ? -236 : -212, 45, 48)}</g>${sceau(0, -134, 1.2, off)}</g>${off ? `<path d="M-3-272C5-230-5-180 3-108L-1-106C-9-170-2-225-7-271Z" fill="${ENCRE}"/>` : ''}</g>`;
  }).join('');
  return svg(`L'acte, signé en cercle par douze clans${retirees.length ? `. Signatures retirées : ${retirees.join(', ')}` : ''}`, `<path d="${FEUILLE}" fill="${PAPIER}" filter="url(#rob)"/><path d="M182 12V613M540 14V611" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><path d="M185 12V613M543 14V611" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><circle cx="360" cy="312" r="96" fill="none" stroke="#2b211a" stroke-width="1.6" opacity=".55"/>${signes}`);
}
/** L'acte brûlé : ce qu'il en reste, la feuille mangée par le feu et ses cendres. */
const brule = () => {
  // le bord mangé par le feu : de grandes morsures, puis de petites dents
  const r = S.rng(31), N = 110, bord = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, x = 712 - t * 704; return [x, 118 + 300 * Math.sin(Math.PI * t) ** .55 - 46 * Math.abs(Math.sin(t * 13 + .6)) + 24 * Math.sin(t * 31) + (r() - .5) * 13]; });
  const feu = bord.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(''), reste = `M8 14L240 9 470 16 712 10${feu}Z`, ligne = 'M' + feu.slice(1);
  const signes = SIGNES.map(([, mot], i) => `<g transform="translate(360 312) rotate(${i * 30})"><g fill="${ENCRE}">${colonne(mot, 0, mot.length > 1 ? -236 : -212, 45, 48)}</g>${sceau(0, -134, 1.2)}</g>`).join('');
  const cendres = Array.from({ length: 46 }, () => { const x = 110 + r() * 500, y = 452 + r() * r() * 150, p = Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3, d = (3 + r() * 9) * (k % 3 ? 1 : 1.5); return `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d * .55).toFixed(1)}`; }); return `<path d="M${p.join('L')}Z" fill="${ENCRE}" opacity="${(.3 + r() * .55).toFixed(2)}"/>`; }).join('');
  return svg('Ce qui reste de l\'acte, brûlé : le haut de la feuille, et des cendres', `<defs><clipPath id="rbr"><path d="${reste}"/></clipPath><filter id="rbf" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="13"/></filter><filter id="rbn" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>
    <path d="${reste}" fill="${PAPIER}" filter="url(#rob)"/><g clip-path="url(#rbr)">${signes}<g fill="none"><path d="${ligne}" stroke="#7a4d28" stroke-opacity=".75" stroke-width="72" filter="url(#rbf)"/><path d="${ligne}" stroke="#24150b" stroke-width="30" filter="url(#rbn)"/><path d="${ligne}" stroke="${ENCRE}" stroke-width="9"/></g></g>${cendres}`);
};
/** Les douze lettres rendues, au nom de chaque clan, encore nouées. */
const rendues = () => svg('Douze lettres rendues, encore nouées', SIGNES.map(([clan, mot], i) => {
  const x = 66 + (i % 6) * 118, y = 24 + Math.floor(i / 6) * 304, a = [-2, 1.4, -.8, 2.2, -1.5, .9][(i * 5 + 2) % 6];
  return `<g transform="rotate(${a} ${x} ${y + 134})"><title>${clan}</title><path d="M${x - 45} ${y + 2}L${x + 46} ${y} ${x + 45} ${y + 268} ${x - 44} ${y + 270}Z" fill="${PAPIER}" filter="url(#rob)"/><path d="M${x + 19} ${y + 1}V${y + 268}" stroke="#8a6b46" stroke-opacity=".3" stroke-width="2"/><g fill="${ENCRE}">${colonne(mot, x - 10, y + (mot.length > 1 ? 62 : 86), 42, 46)}</g><path d="M${x - 46} ${y + 186}H${x + 47}" stroke="#7a3a2c" stroke-width="5"/><path d="M${x - 10} ${y + 186}l-15-13q-9 11 15 13l16-14q9 12-16 14l-11 25m11-25l14 23" fill="none" stroke="#7a3a2c" stroke-width="4" stroke-linecap="round"/></g>`;
}).join(''));
/** Les comptes : un trait par mort, par paquets de cinq ; les nôtres à droite, ceux d'en face à gauche (on lit de droite à gauche). */
function comptes(nous: number, eux: number) {
  const traits = (n: number, x0: number) => { const m = Math.min(n, 60), serre = m > 30 ? .62 : 1; return Array.from({ length: m }, (_, i) => { const g = Math.floor(i / 5), k = i % 5, x = x0 + (g % 2) * 142 + k * 21, y = 128 + Math.floor(g / 2) * 132 * serre, d = [0, 4, -3, 2, -1][(i * 7) % 5]; return `<path d="M${x} ${y + d}q3 ${40 * serre} -1 ${84 * serre}" stroke-width="${5 + (i * 3) % 3}"/>`; }).join(''); };
  return svg(`Une page en deux colonnes : ${nous} morts chez nous, ${eux} en face`, `<path d="${FEUILLE}" fill="${PAPIER}" filter="url(#rob)"/><path d="M360 40V584" stroke="#a2543f" stroke-opacity=".6" stroke-width="2"/><g class="rtit" fill="#4a2c18" font-size="26" text-anchor="middle"><text x="198" y="78">Ceux d'en face : ${eux}</text><text x="534" y="78">Les nôtres : ${nous}</text></g><g fill="none" stroke="${ENCRE}" stroke-linecap="round">${traits(eux, 84)}${traits(nous, 422)}</g>`);
}
/** Le pont : le croquis du chef du village, deux rives, le tablier rompu au-dessus de la crue ; la partie emportée en bengara. */
const pont = () => {
  const eau = [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${215 + i * 5} ${392 + i * 24}q32-10 66 0t66 0 66 0 66 0" stroke-width="${3 + i % 2}" opacity="${.9 - i * .07}"/>`).join('');
  const planches = [...[172, 196, 220, 244, 268].map(x => `M${x} ${276 - (x - 150) * .1}v18`), ...[548, 524, 500].map(x => `M${x} ${271 - (572 - x) * .1}v18`)].join('');
  return svg('Un croquis : le pont rompu entre les deux rives, la partie emportée marquée en rouge', `<path d="M70 30L364 24 652 34 648 312 655 592 360 598 66 590 71 310Z" fill="${CROQUIS}" filter="url(#rob)"/><path d="M71 118L651 112" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/>
  <g fill="none" stroke="#2b211a" stroke-linecap="round" stroke-linejoin="round"><path d="M84 300C120 292 160 296 196 298 206 330 200 372 216 410 220 460 232 520 226 566M636 296C600 290 560 294 524 298 516 340 522 376 506 412 500 470 494 520 500 566" stroke-width="6"/><path d="M150 278L300 262M152 296L292 282M572 274L470 262M570 292L478 282M322 414l70-22M420 432l58 14" stroke-width="7"/><path d="${planches}M104 298l10-52 12 50M596 294l12-60 14 60" stroke-width="4"/><path d="M236 290V420M282 284V440M488 284V420M340 372l-10 80M408 356l22 92" stroke-width="9"/>${eau}<path d="M318 236C350 214 410 214 444 236M318 226v20M444 226v20" stroke="#8f4536" stroke-width="5"/></g><g class="rtit" fill="#4a2c18" font-size="26" text-anchor="middle"><text x="381" y="196">Emporté</text></g>`);
};
/** La récolte : une poignée de grains sur la lettre dépliée ; un sur trois est plat, vide et sans couleur. */
const recolte = () => {
  const r = S.rng(77), pris: [number, number][] = []; let grains = '';
  for (let e = 0; pris.length < 62 && e < 4000; e++) {
    const x = 200 + r() * 320, y = 190 + r() * 235; if (((x - 360) / 175) ** 2 + ((y - 306) / 125) ** 2 > 1 || pris.some(p => Math.hypot(p[0] - x, p[1] - y) < 27)) continue;
    grains += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${(r() * 180).toFixed(0)})">${pris.length % 3 ? '<path d="M-15 0Q0-13 15 0 0 12-15 0Z" fill="#a9824a" stroke="#2b211a" stroke-width="2.4"/><path d="M-10-1Q0-6 10-1" fill="none" stroke="#e9d3a0" stroke-width="2"/>' : `<path d="M-15 0Q0-7 15 0 0 6-15 0Z" fill="${CROQUIS}" stroke="#2b211a" stroke-width="2" opacity=".75"/><path d="M-9 0H9" stroke="#2b211a" stroke-width="1.4" opacity=".6"/>`}</g>`; pris.push([x, y]);
  }
  return svg('Une poignée de grains de riz sur une lettre dépliée ; un grain sur trois est vide', `<g transform="rotate(-3 360 312)"><path d="M96 70L620 58 632 552 88 566Z" fill="${CROQUIS}" filter="url(#rob)"/><path d="M270 66L262 560M448 62L456 556M92 232L626 222M90 402L630 394" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><path d="M273 66L265 560M451 62L459 556M92 235L626 225M90 405L630 397" stroke="#fff" stroke-opacity=".75" stroke-width="2"/><ellipse cx="360" cy="318" rx="186" ry="132" fill="#6b4a2a" opacity=".1"/>${grains}</g>`);
};
/** Kamon dans la scène : images créées avec Gemini d'après son portrait (`tools/recit/images.py`). */
export const kamon = (src: string, dit: string) => `<img class="rimg" src="${src}" alt="${esc(dit)}" width="1400" height="1128">`;
/** Ceux qui rentrent : l'armée, les morts en noir et blanc. */
const rappel = (c: Campaign) => { const l = [...c.clan.map(m => ({ type: m.type, portrait: m.portrait, name: m.name, province: '' })), ...c.memorial]; return `<div class="rgens">${l.map(m => `<div class="${m.province ? 'mort' : ''}"><span class="rpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 200, false, true)}</span><b>${esc(m.name)}</b><small>${m.province ? 'Tombé en ' + esc(m.province) : S.TYPES[m.type].name}</small></div>`).join('')}</div>`; };

const signatures = (l: string[]) => (l.length ? `L'acte : ${nb(l.length)} signature${l.length > 1 ? 's retirées' : ' retirée'} sur douze` : 'L\'acte : douze signatures');
/** L'objet de la page et ce qu'on en dit dessous. */
function objet(c: Campaign, s: R.Scene): [string, string] {
  if (s === 'pont') return [pont(), 'Le croquis du chef du village'];
  if (s === 'recolte') return [recolte(), 'Un grain sur trois est vide'];
  if (estOrdre(s)) return objetOrdre(c, s);
  const r = c.recit!;
  switch (s) {
    case 'ordre': return [kamon(imgOrdre, 'Kamon, assis devant l\'ordre déplié ; des soldats attendent derrière la cloison'), 'L\'ordre : la place du sceau du shogun est vide'];
    case 'rentrent': return [kamon(imgHauteur, 'Kamon dirige la bataille depuis la hauteur, un messager à côté de lui') + rappel(c), c.memorial.length ? '' : 'Tous sont rentrés'];
    case 'sceaux': return [acte([]), signatures([])];
    case 'lettres': return [kamon(imgLettres, 'Kamon écrit ses lettres, la nuit, à la lampe'), 'Une lettre pour chaque signataire'];
    case 'rendues': return [rendues(), 'Douze lettres, aucune ouverte'];
    case 'heritier': { const h = r.heritier!, l = h.reponse === 'oui' ? [...r.retirees, h.clan] : r.retirees; return [acte(l), signatures(l) + (R.affaibli(c) ? '' : `<br>À ${nb(R.ASSEZ)} signatures retirées, le dernier ennemi aura moins d'hommes`)]; }
    case 'comptes': return [comptes(c.memorial.length, r.tues), 'Un trait pour chaque mort'];
    case 'ami': return [acte(r.ami === 'victoire' && !r.retirees.includes(R.ALLIE) ? [...r.retirees, R.ALLIE] : r.retirees), signatures(r.ami === 'victoire' && !r.retirees.includes(R.ALLIE) ? [...r.retirees, R.ALLIE] : r.retirees) + '<br>Il est gardé au fort d\'Ōmi'];
    case 'remis': return [acte(SIGNES.map(([k]) => k)), 'L\'acte : les douze signatures ne valent plus rien'];
    case 'envoye': return [brule(), 'Ce qui reste de l\'acte'];
    case 'insigne': return [kamon(imgInsigne, 'Kamon examine la couture de l\'insigne'), 'L\'insigne trouvé sur l\'homme'];
  }
}

// ---------- les réponses du joueur ----------
/** Une réponse : un clic la donne et tourne la page (Hervé, 28/12/2026). */
export const reponse = (r: string, t: string, x: string, non = '') => `<button class="hrep" data-act="recitRep" data-r="${r}"${non ? ' disabled' : ''}><b>${t}</b><span>${non || x}</span></button>`;
function reponses(c: Campaign, s: R.Scene): string {
  const tient = (x: string) => `<div class="hreps" role="group" aria-label="Ta réponse">${x}</div>`;
  if (R.estDemande(s)) {
    const n = R.DEMANDES[s], il = n - c.koku;
    return tient(reponse('oui', s === 'pont' ? 'Payer les charpentiers' : 'Rendre le riz', `${n} koku ${kokuIcon(15)}. Tu en as ${c.koku}.`, il > 0 ? `${n} koku ${kokuIcon(15)}. Il te manque ${il} koku.` : '')
      + reponse('non', 'Refuser', `Un homme rentre ${s === 'pont' ? 'les aider' : 'nourrir les siens'} : levée −1 à la prochaine bataille.`));
  }
  if (estOrdre(s)) { const x = reponsesOrdre(c, s); return x && tient(x); }
  const r = c.recit!;
  if (s === 'comptes') { const n = R.comptesDus(c), k = `${n} koku ${kokuIcon(15)}.`; return tient(reponse('nous', 'Tout donner aux maisons des Hishi', `${k} Le prochain héritier posera une condition deux fois plus lourde.`) + reponse('deux', 'Partager entre les deux camps', `${k} Levée −1 à la prochaine bataille.`)); }
  if (s !== 'heritier' || r.heritier!.mort) return '';
  const h = r.heritier!, n = R.prix(h), il = R.manque(c, h);
  const cout = h.condition === 'riz' ? `${n} koku ${kokuIcon(15)}. Tu en as ${c.koku}.` : h.condition === 'soins' ? `${n} kit${n > 1 ? 's' : ''} de soin. Tu en as ${c.kits}.` : 'Un homme retenu en otage jusqu\'à l\'hiver. Il revient ensuite, avec son arme. Lequel ?';
  const non = !il ? '' : h.condition === 'riz' ? `Il te manque ${il} koku.` : h.condition === 'soins' ? 'Tu n\'as pas assez de kits de soin.' : 'Tu n\'as personne à laisser.';
  // l'homme qu'on désigne est la réponse : accepter ne demande pas un clic de plus
  const otages = () => `<div class="hparmi">${R.otages(c).map(m => `<button data-act="recitOtage" data-cid="${m.cid}" aria-label="Accepter et laisser ${esc(m.name)}"><span class="hpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 90, false, true)}</span><b>${esc(m.name)}</b><small>${S.TYPES[m.type].name}</small></button>`).join('')}</div>`;
  return tient((h.condition === 'otage' && !non ? `<div class="hrep qui"><b>Accepter</b><span>${fr(cout)}</span>${otages()}</div>` : reponse('oui', 'Accepter', cout, non)) + reponse('non', 'Refuser', 'La signature reste sur l\'acte.'));
}

// ---------- la page ----------
export function recitHtml(c: Campaign, s: R.Scene, province: string): string {
  const [o, leg] = objet(c, s), saison = saisonDu(jourEtape(Math.max(0, c.path.length - 1), stepsOf(c))).nom.toLowerCase(), attend = R.attend(c, s);
  return `<div class="carnet recit r-${s}"><div class="hhaut"><h1>${titre(s)}</h1><span>${esc(province)}, ${saison} ${anReel(c)}</span></div>
    <div class="rcorps"><figure>${o}${leg ? `<figcaption>${leg}</figcaption>` : ''}</figure><div class="rtxt">${texte(c, s).map(p => `<p>${fr(p)}</p>`).join('')}${reponses(c, s)}</div></div>
    <div class="foot"><span class="ped"></span>${attend ? '' : '<button class="btn main" data-act="recitSuite">Continuer</button>'}</div></div>`;
}
/** Une page déjà tournée, relue dans le carnet : ni question ni « Continuer », la réponse donnée à la place. */
export function relireHtml(c: Campaign, s: R.Scene, province: string, avant?: number, apres?: number): string {
  const [o, leg] = objet(c, s), saison = saisonDu(jourEtape(Math.max(0, c.path.length - 1), stepsOf(c))).nom.toLowerCase(), dit = suite(c, s);
  const fl = (cls: string, i: number | undefined, d: string) => (i === undefined ? '' : `<button class="hfl ${cls}" data-act="relire" data-i="${i}" aria-label="Page ${cls === 'avant' ? 'précédente' : 'suivante'}"><svg viewBox="0 0 34 68"><path d="${d}"/></svg></button>`);
  return `<div class="carnet recit r-${s}"><div class="hhaut"><h2 class="lvrt">${titre(s)}</h2><span>${esc(province)}, ${saison} ${anReel(c)}</span><button class="lvlien" data-act="relireFin">Retour à l'enjeu</button></div>
    <div class="rcorps"><figure>${o}${leg ? `<figcaption>${leg}</figcaption>` : ''}</figure><div class="rtxt">${texte(c, s).map(p => `<p>${fr(p)}</p>`).join('')}${dit ? `<p>${fr(dit)}</p>` : ''}</div></div>${fl('avant', avant, 'M27 7 9 34l18 27')}${fl('apres', apres, 'M7 7l18 27L7 61')}</div>`;
}
