/* Kenbu – l'histoire de la deuxième année, « L'ordre » : pages du carnet de Kamon, comme la première année (recit.ts, seul fichier à importer celui-ci).
 * « mandat » reprend mot pour mot les phrases acceptées par Hervé le 27/12/2026 ; les autres textes sont des brouillons de Claude (29/12/2026), à faire accepter un par un.
 * Quand chaque page arrive et ce que coûtent les réponses : src/engine/ordre.ts. */
import * as S from '../engine/board';
import type { Campaign } from '../engine/campaign';
import { type Choix, type SceneOrdre, VIVRES, estChoix, refuse } from '../engine/ordre';
import { otages } from '../engine/recit';
import { ENCRE, FEUILLE, PAPIER, CROQUIS, colonne, esc, kamon, reponse, sceau, svg } from './recit';
import { kokuIcon } from './pictos';
import { portraitHtml } from './portraits';
import imgHauteur from '../assets/recit/hauteur.webp';
import imgLettres from '../assets/recit/lettres.webp';

export const TITRE_ORDRE: Record<SceneOrdre, string> = { mandat: 'L\'ordre du shogun', treve: 'La trêve', lettre: 'La lettre à Doan', vivres: 'Le riz de l\'armée', offre: 'L\'offre de Doan', moisson: 'La moisson', exigence: 'La deuxième lettre', sel: 'Le marchand de sel', doan: 'La mort de Doan', impot: 'L\'impôt' };
export function texteOrdre(c: Campaign, s: SceneOrdre): string[] {
  switch (s) {
    case 'mandat': return ['L\'an dernier, douze clans m\'ont accusé. Le shogun a fait brûler leur acte. Le nom des Hishi est lavé.',
      'Les Mitsuboshi ont une loi écrite, la même pour tous. Leur seigneur doit y obéir comme un simple paysan. Le shogun exige d\'eux un impôt, tout de suite. Leur loi l\'interdit tant qu\'il n\'a pas été annoncé dans les villages. Leur seigneur a donc refusé.',
      'J\'ai reçu l\'ordre de les soumettre. Suruga est à six jours de marche.'];
    case 'treve': return [`Les Mitsuboshi nous attendaient au bord du fleuve Ōi. ${c.results[c.path[0]] === 'victoire' ? 'Nous avons gagné la bataille.' : 'Nous avons perdu la bataille.'} Le soir, Gyobu, qui les commandait, a demandé une trêve pour relever les morts des deux camps. J'ai accepté, jusqu'à l'aube.`,
      'Il l\'a respectée. Au matin, le reste de leur armée tenait l\'autre rive. Nous n\'entrerons pas en Suruga par ici.',
      'Il faut passer par les montagnes, puis revenir par l\'est. Le taishō compte huit mois.'];
    case 'lettre': return ['J\'ai écrit à Doan, le seigneur des Mitsuboshi. Je lui ai dit que je serais en Suruga avant la fin de l\'hiver, et par quelle route.',
      'L\'usage est d\'annoncer la guerre à celui qu\'on va combattre. Il n\'oblige pas à donner sa route. Je l\'ai fait parce que Doan a refusé de m\'accuser l\'an dernier, et pour que ses villages aient le temps de mettre les familles à l\'abri.',
      'Sa réponse est arrivée neuf jours plus tard. Il me remercie de l\'avoir prévenu. Il m\'indique aussi les villages où l\'eau est bonne, pour mes hommes.'];
    case 'vivres': return ['Il nous reste du riz pour quatre jours. Les clans d\'ici ont reçu l\'ordre de nous laisser passer, pas celui de nous nourrir. J\'ai interdit de prendre quoi que ce soit dans les fermes.',
      `Les villages acceptent de vendre. Le taishō a fait le compte : ${VIVRES} koku pour des rations entières.`];
    case 'offre': return ['Doan propose de payer l\'impôt cet hiver, en entier, dès qu\'il aura été lu dans ses villages. Leur loi ne demande rien de plus. J\'ai fait porter sa lettre au shogun le jour même.',
      'La réponse est arrivée. Le shogun refuse. Son ordre passe avant la loi d\'un clan, et la guerre continue.'];
    case 'moisson': return ['Le riz est mûr, et la route passe au milieu des champs. Trois villages me demandent d\'attendre dix jours, le temps de tout couper. Si nous passons maintenant, nous écraserons une partie de la récolte.',
      'Le taishō a fait un autre compte. En dix jours, Doan aura le temps de recevoir des hommes.'];
    case 'exigence': return ['Une deuxième lettre du shogun. Quand les Mitsuboshi seront battus, Doan devra mourir.',
      'J\'ai écrit à Doan ce que le shogun exige, et ce que je peux promettre : il mourra seul. Aucun de ses hommes ne sera exécuté.', 'Il ne m\'a rien demandé pour lui. Il veut seulement que cette promesse porte mon sceau. Je l\'ai renvoyée avec le sceau.'];
    case 'sel': return ['Un marchand de sel est venu au camp. La barrière de Kiyomi ferme la route de la côte, et il ne peut plus vendre son sel. Il connaît un sentier derrière la falaise, et propose d\'y conduire l\'un de mes hommes.',
      'Les Mitsuboshi verraient du monde au-dessus d\'eux et devraient quitter leurs défenses. Mais l\'homme qui part ne sera pas avec nous devant la porte.'];
    case 'doan': return ['La barrière est prise. J\'ai fait dire à la garnison de poser les armes et de rentrer chez elle.',
      'Doan a relu la promesse qui portait mon sceau, puis il l\'a remise à Gyobu. Il s\'est fait seppuku dans la cour du temple, pour que ses hommes gardent la vie.', 'J\'ai rendu son corps aux siens, avec l\'armure et les sabres. Le soir, il n\'y avait plus personne à la barrière. J\'ai laissé la porte ouverte.'];
    case 'impot': return ['Gyobu est maintenant le seigneur des Mitsuboshi. Douze jours après la mort de Doan, il a fait lire l\'impôt dans chaque village. Puis il l\'a payé en entier.',
      'C\'est ce que Doan proposait l\'été dernier.', 'J\'ai noté la date.'];
  }
}
const REPONDU: Record<Choix, { oui: string; non: string }> = {
  vivres: { oui: 'J\'ai payé. Le chef du village a recompté devant moi. Le compte y était.', non: 'J\'ai réduit les rations, la mienne aussi. Le soir, personne n\'a laissé un grain dans son bol.' },
  moisson: { oui: 'Nous avons attendu dix jours. Des hommes sont allés aider à porter les gerbes. Je ne l\'avais pas demandé.', non: 'Nous sommes passés le lendemain. Les paysans coupaient encore devant nous. Derrière nous, les villages ont fermé leurs portes.' },
  sel: { oui: 'Ils sont partis à la nuit, avec une corde et du riz pour deux jours.', non: 'J\'ai refusé. Il a laissé un sac de sel pour les hommes et il est reparti.' },
};
export const suiteOrdre = (c: Campaign, s: SceneOrdre): string => (estChoix(s) && c.ordre?.[s] ? REPONDU[s][c.ordre[s]!] : '');

// ---------- les objets, dessinés par le code ----------
const papier = (dit: string, mots: string[], px: number, cachet: boolean, fond = PAPIER) => {
  const x0 = 360 + (mots.length - 1) * px * 0.8;
  return svg(dit, `<path d="${FEUILLE}" fill="${fond}" filter="url(#rob)"/><path d="M182 12V613M540 14V611" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><g fill="${ENCRE}">${mots.map((m, i) => colonne(m, x0 - i * px * 1.6, 312 - (m.length - 1) * px * 0.55, px, px * 1.1)).join('')}</g>${cachet ? sceau(126, 500, 2.6) : ''}`);
};
/** Panneau de bois sous son petit toit : la loi, ou l'impôt, affichés pour tout le village. */
const panneau = (dit: string, mots: string[], px: number) => svg(dit, `<g filter="url(#rob)"><path d="M150 150V604h26V150M544 150V604h26V150" fill="#6d5138"/><path d="M120 176H600V452H120Z" fill="#c9ab7c"/><path d="M84 160L360 62 636 160 628 178 360 88 92 178Z" fill="#4d3a2a"/></g>
  <path d="M120 268H600M120 360H600" stroke="#7c5f3c" stroke-opacity=".5" stroke-width="2"/><path d="M160 214q60-8 120 0t130 2M390 318q70 9 170-2M150 410q80 7 190-3" stroke="#7c5f3c" stroke-opacity=".32" stroke-width="2" fill="none"/><g fill="${ENCRE}">${mots.map((m, i) => colonne(m, 360 + (mots.length - 1) * px * 0.75 - i * px * 1.5, 316 - (m.length - 1) * px * 0.52, px, px * 1.04)).join('')}</g>`);
export const loi = () => panneau('La loi des Mitsuboshi, écrite sur un panneau de bois', ['法度'], 112);
/** Une balle de riz par koku demandé. */
const balles = () => svg(`${VIVRES} balles de riz`, Array.from({ length: VIVRES }, (_, i) => {
  const l = i < 4 ? 0 : i < 7 ? 1 : 2, k = i - [0, 4, 7][l], x = 126 + l * 78 + k * 156, y = 478 - l * 130;
  // Une balle (tawara) : un rouleau de paille couché, serré par des cordes fines, son bout rond tressé vers nous. Pailles dans la longueur : des cercles épais en faisaient un tonneau.
  const brin = Array.from({ length: 13 }, (_, j) => { const h = -40 + j * 6.7, d = (j * 37 + i * 53) % 40; return `M${-62 + d * 0.5} ${h}q30 ${j % 2 ? 2 : -2} ${46 + d} 0`; }).join(''), corde = (u: number) => `M${u - 3}-47Q${u + 11} 0 ${u - 3} 47M${u + 4}-47Q${u + 18} 0 ${u + 4} 47`;
  const bout = Array.from({ length: 12 }, (_, j) => { const a = j * Math.PI / 6 + i; return `M52 0L${(52 + 17 * Math.cos(a)).toFixed(1)} ${(42 * Math.sin(a)).toFixed(1)}`; }).join('');
  return `<g transform="translate(${x} ${y})"${l ? '' : ' filter="url(#rob)"'}><path d="M52-47H-58Q-76-30-74 0-76 30-58 47H52Z" fill="#cdb47c" stroke="${ENCRE}" stroke-width="3.4" stroke-linejoin="round"/><path d="${brin}" stroke="#9c7d49" stroke-width="1.8" fill="none"/><path d="${corde(-44)}${corde(-6)}${corde(28)}" stroke="#5a4128" stroke-width="3" fill="none"/><ellipse cx="52" cy="0" rx="20" ry="47" fill="#dcc794" stroke="${ENCRE}" stroke-width="3.4"/><path d="${bout}" stroke="#9c7d49" stroke-width="1.8"/><ellipse cx="52" cy="0" rx="7" ry="16" fill="#b59660" stroke="#5a4128" stroke-width="2.4"/><path d="M-72-14l-10-8M-73 0h-11M-72 14l-10 8" stroke="${ENCRE}" stroke-width="2.4"/></g>`;
}).join(''));
/** Trois tiges mûres, courbées par leurs grains. */
const epis = () => svg('Des épis de riz mûrs', [[250, -1, 0], [372, 1, -30], [486, 1, 26]].map(([x, d, h]) => {
  const pt = (t: number) => [x + d * (150 * t * t), 600 - (470 + h) * t + 210 * t * t * t * t], grains = Array.from({ length: 13 }, (_, i) => { const t = 0.62 + i * 0.031, [a, b] = pt(t), v = i % 2 ? 1 : -1; return `<path transform="translate(${(a + v * 13).toFixed(0)} ${(b + 8).toFixed(0)}) rotate(${d * 34 + v * 24 + 90})" d="M-17 0Q0-13 17 0 0 13-17 0Z" fill="#c39a4e" stroke="${ENCRE}" stroke-width="2.6"/>`; }).join('');
  return `<path d="M${Array.from({ length: 21 }, (_, i) => pt(i / 20).map(v => v.toFixed(0)).join(' ')).join('L')}" fill="none" stroke="${ENCRE}" stroke-width="5" stroke-linecap="round"/><path d="M${x} 560Q${x - d * 60} 380 ${x - d * 130} 330 ${x - d * 70} 420 ${x + 8} 580Z" fill="#8f8a54" stroke="${ENCRE}" stroke-width="3"/>${grains}`;
}).join(''));
/** Le croquis du marchand : la mer, la porte sur la route, la falaise, et le sentier en rouge. */
const sentier = () => svg('Un croquis : la porte entre la mer et la falaise, et un sentier derrière la falaise, en rouge', `<path d="M70 30L364 24 652 34 648 312 655 592 360 598 66 590 71 310Z" fill="${CROQUIS}" filter="url(#rob)"/>
  <g fill="none" stroke="${ENCRE}" stroke-linecap="round" stroke-linejoin="round"><path d="M92 470C190 452 260 476 350 462S540 446 634 458" stroke-width="5"/>${[0, 1, 2, 3].map(i => `<path d="M${110 + i * 26} ${502 + i * 22}q24-9 48 0t48 0 48 0 48 0 48 0 48 0 48 0" stroke-width="3" opacity="${0.85 - i * 0.15}"/>`).join('')}
  <path d="M96 420C200 400 262 416 330 408M410 404C480 398 560 408 630 396" stroke-width="3" opacity=".7"/><path d="M148 372C190 300 214 214 286 176 330 150 396 160 432 196 486 246 520 308 584 352" stroke-width="7"/><path d="M226 330l28-66M268 340l20-88M322 336l6-84M380 332l-4-76M436 334l-22-70M486 344l-30-62" stroke-width="3" opacity=".7"/>
  <path d="M334 438V340M406 436V338M318 344H422M326 360H414M352 438V362M370 438V362M388 438V362" stroke-width="7"/></g><path d="M602 408C612 300 540 190 440 128 340 84 226 120 168 220 140 280 132 330 128 402" fill="none" stroke="#b0402f" stroke-width="6" stroke-dasharray="16 13" stroke-linecap="round"/><g fill="${ENCRE}">${colonne('海', 560, 556, 38)}${colonne('関', 370, 312, 34)}</g>`);

export function objetOrdre(_c: Campaign, s: SceneOrdre): [string, string] {
  switch (s) {
    case 'mandat': return [loi(), 'La loi des Mitsuboshi, affichée dans leurs villages'];
    case 'treve': return [kamon(imgHauteur, 'Kamon dirige la bataille depuis la hauteur, un messager à côté de lui'), 'La trêve finit à l\'aube'];
    case 'lettre': return [kamon(imgLettres, 'Kamon écrit une lettre, la nuit, à la lampe'), 'Une lettre pour Doan'];
    case 'vivres': return [balles(), `${VIVRES} koku pour des rations entières`];
    case 'offre': return [papier('La réponse du shogun : un refus, avec son sceau', ['不可'], 150, true), 'La réponse du shogun : il refuse'];
    case 'moisson': return [epis(), 'Dix jours pour tout couper'];
    case 'exigence': return [papier('L\'exigence du shogun, avec son sceau', ['道安', '切腹'], 112, true), 'Le shogun exige la mort de Doan'];
    case 'sel': return [sentier(), 'Le croquis du marchand : le sentier est en rouge'];
    case 'doan': return [papier('La promesse de Kamon, avec son sceau', ['助命'], 150, true, CROQUIS), 'La promesse : aucun de ses hommes ne sera exécuté'];
    case 'impot': return [panneau('L\'impôt, affiché sur un panneau de bois', ['年貢'], 112), 'L\'impôt, affiché dans chaque village'];
  }
}
/** Les deux réponses d'un choix ; prix et effets écrits avant (Hervé, 28/12/2026 : un clic répond et tourne la page). */
export function reponsesOrdre(c: Campaign, s: SceneOrdre): string {
  if (!estChoix(s)) return '';
  const non = refuse(c, s);
  if (s === 'vivres') return reponse('oui', 'Acheter le riz', `${VIVRES} koku ${kokuIcon(15)}. Tu en as ${c.koku}.`, non && `${VIVRES} koku ${kokuIcon(15)}. Il te manque ${VIVRES - c.koku} koku.`) + reponse('non', 'Réduire les rations', 'PV −1 pour chaque homme à la prochaine bataille.');
  if (s === 'moisson') return reponse('oui', 'Attendre la fin de la moisson', 'Le dernier ennemi aura une levée de plus.') + reponse('non', 'Passer maintenant', 'Ni recrue ni soin au dernier camp.');
  const qui = otages(c).map(m => `<button data-act="recitOtage" data-cid="${m.cid}" aria-label="Accepter et envoyer ${esc(m.name)}"><span class="hpor">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 90, false, true)}</span><b>${esc(m.name)}</b><small>${S.TYPES[m.type].name}</small></button>`).join('');
  return (non ? reponse('oui', 'Accepter', '', non) : `<div class="hrep qui"><b>Accepter</b><span>L'ennemi perd le bonus de défense de sa zone. L'homme choisi manque la dernière bataille. Lequel ?</span><div class="hparmi">${qui}</div></div>`) + reponse('non', 'Refuser', 'Tout le monde sera devant la porte.');
}
