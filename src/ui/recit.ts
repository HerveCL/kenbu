/* Kenbu – l'histoire de la première année, « Les signatures » : le carnet de Kamon et l'acte signé en cercle (choix A d'Hervé, 26/12/2026,
 * contre un texte posé sur la carte et des scènes peintes). À gauche un objet, à droite ce que Kamon écrit ; un clic tourne la page.
 * Textes acceptés par Hervé le 26/12/2026 : ne rien y changer sans son accord. Quand chaque page arrive et ce que coûtent les réponses : src/engine/recit.ts. */
import './recit.css';
import * as S from '../engine/board';
import { stepsOf, type Campaign } from '../engine/campaign';
import * as R from '../engine/recit';
import { jourEtape, saisonDu } from '../engine/temps';
import { kokuIcon } from './pictos';
import { portraitHtml } from './portraits';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
const NOMBRE = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
const nb = (n: number) => NOMBRE[n] || String(n);

// ---------- les textes ----------
export const TITRE: Record<R.Scene, string> = { ordre: 'L\'ordre', rentrent: 'Ceux qui rentrent', sceaux: 'Douze sceaux', lettres: 'Douze lettres', rendues: 'Les lettres rendues', heritier: 'L\'héritier', comptes: 'Les comptes', insigne: 'L\'insigne' };
const ACTE = 'C\'est la copie d\'un acte. À la fin de l\'hiver, un homme a voulu tuer le shogun. Il est mort sans parler, et il portait sur la manche l\'insigne des Hishi. Douze clans m\'accusent de l\'avoir envoyé. Ils ont signé en cercle, pour qu\'on ne sache pas qui a signé le premier. Je connais six de ces sceaux.';
/** Ce que dit l'héritier de chaque clan. Kurogane et Yukishiro auront leur propre scène. */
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
  const premiere = c.results[c.path[0]], morts = c.memorial.length;
  switch (s) {
    case 'ordre': return ['Premier jour du printemps. Un officier attend devant ma porte avec une troupe. Il a l\'ordre de m\'emmener, parce que j\'aurais voulu faire tuer le shogun.',
      'J\'ai demandé à voir le sceau du shogun. L\'ordre ne porte que des sceaux de clans. Si mon maître m\'avait appelé, je serais sorti seul et sans arme.',
      'J\'ai fait dire à l\'officier combien d\'hommes j\'avais derrière le mur. Il est resté.'];
    case 'rentrent': {
      const debut = 'J\'ai attendu au camp. Le taishō, qui mène mes hommes au combat, ', page = 'Demain matin, je recopierai une page de prières, comme les autres jours.';
      if (premiere === 'victoire') return morts ? [debut + 'est venu faire son rapport et il est resté debout. Il m\'a donné les noms de ceux qui sont tombés. Je les ai écrits.', `J'ai ensuite ouvert la liste des veuves et ajouté une ligne pour chaque maison. Demain matin, je recopierai ${nb(1 + morts)} pages de prières.`]
        : [debut + 'est venu me dire que tous étaient rentrés. J\'ai demandé qu\'on les recompte. Le nombre était juste.', page];
      const retraite = debut + 'est revenu à la nuit et m\'a dit que nous devions quitter la place. ';
      return morts ? [retraite + 'Des hommes sont restés là-bas.', 'J\'ai écrit leurs noms en premier. Puis j\'ai demandé qui connaissait assez le terrain pour aller chercher les corps avant l\'aube.'] : [retraite + 'Tous ont pu rentrer.', page];
    }
    case 'sceaux': return [premiere === 'victoire' ? 'Le taishō a posé devant moi un papier trouvé sur l\'officier.' : 'Le taishō a posé devant moi un papier que l\'ennemi avait cloué à ma porte.', ACTE,
      'Le taishō m\'a demandé contre qui marcher. Je lui ai relu la dernière ligne de l\'acte : un clan peut retirer sa signature, s\'il le fait par écrit. Nous irons donc les voir l\'un après l\'autre.',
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
      'Je n\'ai pas de quoi payer les deux. Le taishō m\'a rappelé que nos hommes savent toujours qui est payé et qui ne l\'est pas.'];
    case 'insigne': return ['Un moine a demandé à me voir. Il a enterré l\'homme qui a voulu tuer le shogun, et il veut savoir quel nom écrire sur la tombe. Il pensait que je le connaissais. Je ne le connais pas.',
      'Il m\'a laissé l\'insigne que cet homme portait sur la manche. Depuis le printemps, je le croyais faux. J\'ai retourné le tissu, et la couture est celle de nos ateliers, à Mikawa. On a pu nous le voler. L\'homme a pu être l\'un des miens.',
      'Le taishō voulait le brûler avant que quelqu\'un le voie. Je l\'ai gardé. J\'ai envoyé mon meilleur cavalier à Mikawa chercher le registre des insignes. Il y est écrit à qui nous les avons donnés.'];
  }
}
/** La phrase que Kamon ajoute une fois la réponse donnée. */
export function suite(c: Campaign, s: R.Scene): string {
  const r = c.recit!;
  if (s === 'heritier') return { oui: 'J\'ai accepté. Il a écrit la rétractation de sa main, et j\'ai rayé un nom de ma liste.', non: 'J\'ai refusé. Il m\'a rendu la lettre, et le nom reste sur ma liste.', '': '' }[r.heritier!.reponse || ''];
  if (s === 'comptes') return { nous: 'Nos maisons ont reçu leur part entière. Aux autres, je n\'ai rien envoyé. Le prochain clan le saura avant notre arrivée.', deux: 'Chaque maison a reçu la moitié, chez nous et en face. Deux familles de Mikawa ont fait dire qu\'elles gardaient leur second fils à la ferme. Je n\'ai puni personne.', '': '' }[r.comptes || ''];
  return '';
}

// ---------- les objets, dessinés par le code ----------
/** Nom de chaque clan tel qu'il est écrit sur l'acte, dans l'ordre du cercle. */
export const SIGNES: [string, string][] = [['Hayate', '疾風'], ['Shiranami', '白波'], ['Aonami', '青波'], ['Homura', '焔'], ['Kagaribi', '篝火'], ['Mizuchi', '蛟'], ['Kurogane', '黒鉄'], ['Tsukikage', '月影'], ['Akagiri', '赤霧'], ['Karasuba', '烏羽'], ['Usugumo', '薄雲'], ['Yukishiro', '雪代']];
const PAPIER = '#fbf4e2', ENCRE = '#1f1712', SCEAU = '#b8332a';
const OMBRE = '<filter id="rob" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="8" stdDeviation="9" flood-color="#3a2412" flood-opacity=".38"/></filter>';
const FEUILLE = 'M8 14L240 9 470 16 712 10 709 210 714 420 708 614 480 610 250 616 10 611 13 400 7 200Z';
const svg = (dit: string, corps: string) => `<svg class="robj" viewBox="0 0 720 624" role="img" aria-label="${esc(dit)}"><defs>${OMBRE}</defs>${corps}</svg>`;
const sceau = (x: number, y: number, k = 1, off = false) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-13" y="-13" width="26" height="26" rx="3" fill="${off ? 'none' : SCEAU}" stroke="${SCEAU}" stroke-width="2"/><path d="M-7-6H7M0-6V7M-7 7H7M-6 1H6" stroke="${off ? SCEAU : '#f3e6cb'}" stroke-width="2" fill="none"/></g>`;
const colonne = (mot: string, x: number, y: number, px: number, pas = px * 1.06) => [...mot].map((ch, j) => `<text x="${x}" y="${y + j * pas}" font-size="${px}" text-anchor="middle" dominant-baseline="middle">${ch}</text>`).join('');
/** L'acte : douze signatures en cercle ; les retirées sont rayées d'un trait d'encre et leur sceau s'efface. */
function acte(retirees: string[]) {
  const signes = SIGNES.map(([clan, mot], i) => {
    const off = retirees.includes(clan);
    return `<g transform="translate(360 312) rotate(${i * 30})"><title>${clan}${off ? ', signature retirée' : ''}</title><g${off ? ' opacity=".42"' : ''}><g fill="${ENCRE}">${colonne(mot, 0, mot.length > 1 ? -236 : -212, 45, 48)}</g>${sceau(0, -134, 1.2, off)}</g>${off ? `<path d="M-3-272C5-230-5-180 3-108L-1-106C-9-170-2-225-7-271Z" fill="${ENCRE}"/>` : ''}</g>`;
  }).join('');
  return svg(`L'acte, signé en cercle par douze clans${retirees.length ? `. Signatures retirées : ${retirees.join(', ')}` : ''}`, `<path d="${FEUILLE}" fill="${PAPIER}" filter="url(#rob)"/><path d="M182 12V613M540 14V611" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><path d="M185 12V613M543 14V611" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><circle cx="360" cy="312" r="96" fill="none" stroke="#2b211a" stroke-width="1.6" opacity=".55"/>${signes}`);
}
/** L'ordre d'arrestation : quatre sceaux de clans, et la place du sceau du shogun, vide. */
const ordre = () => svg('Un ordre plié, avec quatre sceaux de clans ; la place du sceau du shogun est vide', `<g transform="rotate(-2 360 312)"><path d="M196 22L360 17 526 24 523 300 528 604 362 608 194 602 198 310Z" fill="${PAPIER}" filter="url(#rob)"/><path d="M196 214H524M197 408H525" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><path d="M196 217H524M197 411H525" stroke="#fff" stroke-opacity=".8" stroke-width="2"/>
  <rect x="306" y="66" width="108" height="108" rx="6" fill="none" stroke="#4a2c18" stroke-opacity=".5" stroke-width="2" stroke-dasharray="9 8"/><g fill="${ENCRE}">${colonne('命', 360, 312, 104)}</g>${[252, 324, 396, 468].map((x, i) => sceau(x, 506 + (i % 2) * 6, 1.75)).join('')}</g>`);
/** Douze lettres pliées, au nom de chaque clan. Rendues, elles sont encore nouées. */
const lettres = (rendues: boolean) => svg(rendues ? 'Douze lettres rendues, encore nouées' : 'Douze lettres, une pour chaque clan', SIGNES.map(([clan, mot], i) => {
  const x = 66 + (i % 6) * 118, y = 24 + Math.floor(i / 6) * 304, a = [-2, 1.4, -.8, 2.2, -1.5, .9][(i * 5 + 2) % 6];
  return `<g transform="rotate(${a} ${x} ${y + 134})"><title>${clan}</title><path d="M${x - 45} ${y + 2}L${x + 46} ${y} ${x + 45} ${y + 268} ${x - 44} ${y + 270}Z" fill="${PAPIER}" filter="url(#rob)"/><path d="M${x + 19} ${y + 1}V${y + 268}" stroke="#8a6b46" stroke-opacity=".3" stroke-width="2"/><g fill="${ENCRE}">${colonne(mot, x - 10, y + (mot.length > 1 ? 62 : 86), 42, 46)}</g>${rendues ? `<path d="M${x - 46} ${y + 186}H${x + 47}" stroke="#7a3a2c" stroke-width="5"/><path d="M${x - 10} ${y + 186}l-15-13q-9 11 15 13l16-14q9 12-16 14l-11 25m11-25l14 23" fill="none" stroke="#7a3a2c" stroke-width="4" stroke-linecap="round"/>` : sceau(x - 10, y + 216, 1)}</g>`;
}).join(''));
/** Les comptes : un trait par mort, par paquets de cinq ; les nôtres à droite, ceux d'en face à gauche (on lit de droite à gauche). */
function comptes(nous: number, eux: number) {
  const traits = (n: number, x0: number) => { const m = Math.min(n, 60), serre = m > 30 ? .62 : 1; return Array.from({ length: m }, (_, i) => { const g = Math.floor(i / 5), k = i % 5, x = x0 + (g % 2) * 142 + k * 21, y = 128 + Math.floor(g / 2) * 132 * serre, d = [0, 4, -3, 2, -1][(i * 7) % 5]; return `<path d="M${x} ${y + d}q3 ${40 * serre} -1 ${84 * serre}" stroke-width="${5 + (i * 3) % 3}"/>`; }).join(''); };
  return svg(`Une page en deux colonnes : ${nous} morts chez nous, ${eux} en face`, `<path d="${FEUILLE}" fill="${PAPIER}" filter="url(#rob)"/><path d="M360 40V584" stroke="#a2543f" stroke-opacity=".6" stroke-width="2"/><g class="rtit" fill="#4a2c18" font-size="26" text-anchor="middle"><text x="198" y="78">Ceux d'en face : ${eux}</text><text x="534" y="78">Les nôtres : ${nous}</text></g><g fill="none" stroke="${ENCRE}" stroke-linecap="round">${traits(eux, 84)}${traits(nous, 422)}</g>`);
}
/** L'insigne : un carré de tissu bengara, le losange des Hishi, cousu à points réguliers. */
const insigne = () => svg('L\'insigne des Hishi, un morceau de tissu cousu', `<defs><pattern id="rtis" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1.5H6M1.5 0V6" stroke="#2b0f0a" stroke-opacity=".28" stroke-width="1.4"/><path d="M0 4.5H6M4.5 0V6" stroke="#f0c9b4" stroke-opacity=".13" stroke-width="1.2"/></pattern><filter id="reff"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="13"/></filter></defs>
  <g transform="rotate(-5 360 312)"><g filter="url(#rob)"><path id="rti" d="M150 100L566 92 574 520 148 530Z" fill="#7d3a2e" filter="url(#reff)"/></g><path d="M150 100L566 92 574 520 148 530Z" fill="url(#rtis)" filter="url(#reff)"/><path d="M361 168L488 311 361 454 234 311Z" fill="#e6d8b8"/><path d="M361 168L488 311 361 454 234 311Z" fill="url(#rtis)" opacity=".55"/>
  <path d="M178 126L540 119 547 493 176 502Z" fill="none" stroke="#e6d8b8" stroke-width="4" stroke-dasharray="15 11" stroke-linecap="round" opacity=".85"/></g>`);
/** Ceux qui rentrent : l'armée, les morts en noir et blanc. */
const rappel = (c: Campaign) => { const l = [...c.clan.map(m => ({ type: m.type, portrait: m.portrait, name: m.name, province: '' })), ...c.memorial]; return `<div class="rgens rang${l.length > 4 ? 3 : 2}">${l.map(m => `<div class="${m.province ? 'mort' : ''}"><span class="rpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 200, false, true)}</span><b>${esc(m.name)}</b><small>${m.province ? 'Tombé en ' + esc(m.province) : S.TYPES[m.type].name}</small></div>`).join('')}</div>`; };

const signatures = (l: string[]) => (l.length ? `L'acte : ${nb(l.length)} signature${l.length > 1 ? 's retirées' : ' retirée'} sur douze` : 'L\'acte : douze signatures');
/** L'objet de la page et ce qu'on en dit dessous. */
function objet(c: Campaign, s: R.Scene): [string, string] {
  const r = c.recit!;
  switch (s) {
    case 'ordre': return [ordre(), 'L\'ordre : la place du sceau du shogun est vide'];
    case 'rentrent': return [rappel(c), c.memorial.length ? '' : 'Tous sont rentrés'];
    case 'sceaux': return [acte([]), signatures([])];
    case 'lettres': return [lettres(false), 'Une lettre pour chaque signataire'];
    case 'rendues': return [lettres(true), 'Douze lettres, aucune ouverte'];
    case 'heritier': { const h = r.heritier!, l = h.reponse === 'oui' ? [...r.retirees, h.clan] : r.retirees; return [acte(l), signatures(l) + (R.affaibli(c) ? '' : `<br>À ${nb(R.ASSEZ)} signatures retirées, le dernier ennemi aura moins d'hommes`)]; }
    case 'comptes': return [comptes(c.memorial.length, r.tues), 'Un trait pour chaque mort'];
    case 'insigne': return [insigne(), 'L\'insigne trouvé sur l\'homme'];
  }
}

// ---------- les réponses du joueur ----------
const reponse = (r: string, on: boolean, t: string, x: string, non = '') => `<button class="hrep${on ? ' on' : ''}" data-act="recitRep" data-r="${r}" role="radio" aria-checked="${on}"${non ? ' disabled' : ''}><b>${t}</b><span>${non || x}</span></button>`;
function reponses(c: Campaign, s: R.Scene): string {
  const r = c.recit!, tient = (x: string) => `<div class="hreps" role="radiogroup" aria-label="Ta réponse">${x}</div>`;
  if (s === 'comptes') { const n = R.comptesDus(c), k = `${n} koku ${kokuIcon(15)}.`; return tient(reponse('nous', r.comptes === 'nous', 'Tout donner aux maisons des Hishi', `${k} Le prochain héritier posera une condition deux fois plus lourde.`) + reponse('deux', r.comptes === 'deux', 'Partager entre les deux camps', `${k} Levée −1 à la prochaine bataille.`)); }
  if (s !== 'heritier' || r.heritier!.mort) return '';
  const h = r.heritier!, n = R.prix(h), il = R.manque(c, h);
  const cout = h.condition === 'riz' ? `${n} koku ${kokuIcon(15)}. Tu en as ${c.koku}.` : h.condition === 'soins' ? `${n} kit${n > 1 ? 's' : ''} de soin. Tu en as ${c.kits}.` : 'Un homme absent jusqu\'à l\'hiver, avec son arme.';
  const non = !il ? '' : h.condition === 'riz' ? `Il te manque ${il} koku.` : h.condition === 'soins' ? 'Tu n\'as pas assez de kits de soin.' : 'Tu n\'as personne à laisser.';
  const otages = h.condition === 'otage' && h.reponse === 'oui' ? `<div class="hparmi" role="radiogroup" aria-label="L'homme qui reste">${R.otages(c).map(m => `<button class="${m.cid === h.otage ? 'on' : ''}" data-act="recitOtage" data-cid="${m.cid}" role="radio" aria-checked="${m.cid === h.otage}"><span class="hpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 90, false, true)}</span><b>${esc(m.name)}</b><small>${S.TYPES[m.type].name}</small></button>`).join('')}</div>` : '';
  return tient(reponse('oui', h.reponse === 'oui', 'Accepter', cout, non) + reponse('non', h.reponse === 'non', 'Refuser', 'La signature reste sur l\'acte.')) + otages;
}

// ---------- la page ----------
const an = (c: Campaign) => 1537 + (c.annee || 1);
export function recitHtml(c: Campaign, s: R.Scene, province: string): string {
  const [o, leg] = objet(c, s), saison = saisonDu(jourEtape(Math.max(0, c.path.length - 1), stepsOf(c))).nom.toLowerCase(), apres = suite(c, s), attend = R.attend(c, s);
  return `<div class="carnet recit r-${s}"><div class="hhaut"><h1>${TITRE[s]}</h1><span>${esc(province)}, ${saison} ${an(c)}</span></div>
    <div class="rcorps"><figure>${o}${leg ? `<figcaption>${leg}</figcaption>` : ''}</figure><div class="rtxt">${texte(c, s).map(p => `<p>${fr(p)}</p>`).join('')}${reponses(c, s)}${apres ? `<p class="rsuite">${fr(apres)}</p>` : ''}</div></div>
    <div class="foot"><span class="ped"></span>${attend ? '' : '<button class="btn main" data-act="recitSuite">Continuer</button>'}</div></div>`;
}
/** L'acte, relu depuis la carte : où en sont les signatures. */
export function acteHtml(c: Campaign): string {
  const l = c.recit!.retirees, reste = SIGNES.map(([k]) => k).filter(k => !l.includes(k));
  return `<div class="carnet recit r-acte"><div class="hhaut"><h1>L'acte</h1><button class="btn" data-act="map">Retour à la carte</button></div>
    <div class="rcorps"><figure>${acte(l)}<figcaption>${signatures(l)}</figcaption></figure><div class="rtxt"><p>${fr(ACTE)}</p><h2>Signatures retirées</h2><p>${l.length ? l.join(', ') : 'Aucune pour l\'instant'}</p><h2>Encore sur l'acte</h2><p>${reste.join(', ')}</p><p class="rnote">${R.affaibli(c) ? 'Le dernier ennemi aura moins d\'hommes.' : `À ${nb(R.ASSEZ)} signatures retirées, le dernier ennemi aura moins d'hommes.`}</p></div></div></div>`;
}
