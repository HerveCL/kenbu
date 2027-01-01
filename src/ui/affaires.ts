/* Kenbu – les pages que la renommée amène dans le carnet de Kamon : la lame de renom, le corps du seigneur vaincu, l'appel d'un clan, les réfugiés
 * (textes acceptés par Hervé, 30/12/2026 : ne rien y changer sans son accord), et la jauge elle-même, dix losanges du clan (modèle C, choisi par lui le 29/12/2026).
 * recit.ts est le seul fichier à importer ses pages. Règles : src/engine/renommee.ts. */
import type { Campaign } from '../engine/campaign';
import { type Affaire, MAX_RENOMMEE, RECRUE, RIZ_HERITIER, SOIN, appelant, effet, lameTrouvee, niveau, renommee } from '../engine/renommee';
import { ALLIE, type Scene } from '../engine/recit';
import { nomArme, sens } from './armesTexte';
import { armeSvg, largeurGrande } from './dessinArmes';
import { CROQUIS, ENCRE, FEUILLE, PAPIER, SIGNES, colonne, reponse, sceau, svg } from './recit';

// ---------- la jauge ----------
const LOSANGE = 'M9 1L17 11 9 21 1 11Z', NIVEAU = { mauvaise: 'Mauvaise', moyenne: 'Moyenne', bonne: 'Bonne' };
const DIT = {
  mauvaise: `<b>Mauvaise renommée.</b> Soin : ${SOIN.mauvaise} koku. Riz d'un héritier : ${RIZ_HERITIER.mauvaise} koku. Chaque recrue coûte ${RECRUE.mauvaise} koku de plus.`,
  moyenne: '<b>Renommée moyenne.</b> Les prix habituels.',
  bonne: `<b>Bonne renommée.</b> Soin : ${SOIN.bonne} koku. Riz d'un héritier : ${RIZ_HERITIER.bonne} koku. L'hiver, un prétendant a déjà une étoile.`,
};
/** Le clan de dix-huit hommes ne recrute pas : la renommée joue sur le jeune qui se présente. */
const DIT_MAISON = { ...DIT, mauvaise: DIT.mauvaise.replace(/ Chaque recrue.*/, ' Aucun jeune ne se présente.'), bonne: DIT.bonne.replace(/ L'hiver.*/, ' Un jeune qui se présente a déjà une étoile.') };
/** Dix losanges, groupés 3, 3 et 4 : le vide entre les groupes sépare mauvaise, moyenne et bonne. */
export function jaugeRenommee(c: Campaign): string {
  if (c.genre) return '';
  const r = renommee(c), n = niveau(c);
  return `<div class="renom" tabindex="0" role="img" aria-label="Renommée : ${r} sur ${MAX_RENOMMEE}, ${NIVEAU[n].toLowerCase()}"><b>Renommée</b><span>${NIVEAU[n]}</span><svg viewBox="0 0 236 22" aria-hidden="true">${Array.from({ length: MAX_RENOMMEE }, (_, i) => `<path class="${i < r ? 'plein' : ''}" transform="translate(${i * 22 + (i > 2 ? 10 : 0) + (i > 5 ? 10 : 0)} 0)" d="${LOSANGE}"/>`).join('')}</svg>
    <div class="renbulle" role="tooltip">${(['mauvaise', 'moyenne', 'bonne'] as const).map(k => `<p class="${k === n ? 'on' : ''}">${(c.maison ? DIT_MAISON : DIT)[k].replace(/ :/g, '\u00a0:')}</p>`).join('')}</div></div>`;
}
/** « Renommée +1 », partout de la même façon. */
export const renomTexte = (d: number) => (d ? `Renommée ${d > 0 ? '+' : '−'}${Math.abs(d)}` : '');
/** Ce que change une réponse, à la fin de sa ligne. */
export const enRenom = (s: Scene, r: string) => { const d = effet(s, r); return d ? `${renomTexte(d)}.` : ''; };

// ---------- les pages ----------
export const TITRE_AFFAIRE: Record<Affaire, string> = { lame: 'La lame de renom', corps: 'Le corps du seigneur', appel: 'L\'appel d\'un clan', refugies: 'Les réfugiés' };
const des = (clan?: string) => `des ${clan || ALLIE}`;
export function texteAffaire(c: Campaign, s: Affaire): string[] {
  switch (s) {
    case 'lame': return ['Le taishō a trouvé une lame dans la réserve, seule dans son coffre. Il l\'a sortie du fourreau et l\'a tenue à la lumière. Il est resté un moment sans parler.',
      'Un serviteur du clan vaincu attendait à la porte. Il m\'a demandé si la famille pouvait la reprendre. Elle est chez eux depuis trois générations.'];
    case 'corps': return [`Le seigneur ${des(c.affaires?.corps)} est mort au combat. Son corps est chez nous, avec l'armure et les sabres.`,
      'Sa maison est à quatre jours de marche, et le pays n\'est pas sûr. Il faut des hommes pour le ramener.'];
    case 'appel': return [`Un messager ${des(appelant(c))} est arrivé sur un cheval épuisé. Depuis qu'ils ont retiré leur signature, leurs voisins les traitent de traîtres. Deux de leurs greniers ont brûlé.`,
      'L\'héritier me demande des hommes. Il a joint à sa lettre une copie de celle où il retirait son nom.'];
    case 'refugies': return ['Une trentaine de personnes se cachent dans un bois au-dessus de la route. Une armée a brûlé leur village. Ils ne savent pas laquelle. J\'ai compté deux vieillards et neuf enfants.',
      'Une femme a parlé pour les autres. Elle demande une escorte jusqu\'à la vallée, à cause des pillards. Elle m\'a prévenu qu\'ils n\'avaient rien pour payer.'];
  }
}
const REPONDU: Record<Affaire, { oui: string; non: string }> = {
  lame: { oui: 'Je l\'ai gardée. Je l\'ai inscrite au registre, avec le nom du clan d\'où elle vient.', non: 'Je l\'ai rendue. Le serviteur l\'a enveloppée et il est reparti à pied.' },
  corps: { oui: 'Je l\'ai fait ramener. Son héritier a reçu mes hommes debout. Il leur a donné à manger avant de les renvoyer.', non: 'J\'ai laissé le corps au temple voisin, avec l\'armure et les sabres. J\'ai écrit à sa famille où le trouver.' },
  appel: { oui: 'J\'ai envoyé des hommes. Le messager a demandé un cheval frais, et il est parti devant.', non: 'J\'ai répondu que je ne pouvais envoyer personne. Le messager a voulu que je l\'écrive, avec mon sceau. Je l\'ai fait.' },
  refugies: { oui: 'J\'ai donné une escorte. Ils sont partis avant la nuit.', non: 'J\'ai gardé mes hommes. Je lui ai montré sur ma carte le chemin le plus sûr.' },
};
export const suiteAffaire = (c: Campaign, s: Affaire) => (c.affaires?.reponse ? REPONDU[s][c.affaires.reponse] : '');
const HOMMES = 'Levée −1 à la prochaine bataille.';
export function reponsesAffaire(s: Affaire): string {
  const [oui, non, x, y] = ({ lame: ['Garder la lame', 'La rendre à la famille', 'DÉG +1 au premier coup de chaque combat.', 'La lame est perdue.'], corps: ['Le raccompagner', 'Le laisser aux siens', HOMMES, ''], appel: ['Envoyer des hommes', 'Refuser', HOMMES, ''], refugies: ['Les escorter', 'Continuer sans eux', HOMMES, ''] })[s];
  return reponse('oui', oui, `${x} ${enRenom(s, 'oui')}`) + reponse('non', non, `${y} ${enRenom(s, 'non')}`.trim());
}

// ---------- les dessins ----------
/** Les deux sabres du seigneur, au fourreau, sur une toile pliée. */
const sabres = () => {
  const sabre = (y: number, l: number, k: number) => `<g transform="translate(${360 - l / 2} ${y})"><path d="M${l * .27} ${-9 * k}Q${l * .65} ${-30 * k} ${l} ${-8 * k}l-6 ${17 * k}Q${l * .65} ${-10 * k} ${l * .27} ${10 * k}Z" fill="${ENCRE}"/><path d="M${l * .3} ${-6 * k}Q${l * .65} ${-25 * k} ${l - 12} ${-6 * k}" fill="none" stroke="#8a7a68" stroke-width="2"/>
    <path d="M0 ${2 * k}Q${l * .12} ${-10 * k} ${l * .25} ${-9 * k}V${10 * k}Q${l * .12} ${10 * k} 4 ${19 * k}Z" fill="#5a4030" stroke="${ENCRE}" stroke-width="3"/><path d="${[.03, .07, .11, .15, .19].map(p => `M${l * p} ${3 * k}l${l * .025} ${-8 * k} ${l * .022} ${8 * k}-${l * .024} ${7 * k}Z`).join('')}" fill="#d9c49a"/><rect x="${l * .25 - 1}" y="${-22 * k}" width="${9 * k}" height="${44 * k}" rx="3" fill="#2b211a"/>
    <path d="M${l * .37} ${-14 * k}q14 ${14 * k} 2 ${27 * k}m10 ${-29 * k}q14 ${14 * k} 3 ${27 * k}m-6 ${-6 * k}q24 ${40 * k} 70 ${36 * k}m-62 ${-34 * k}q14 ${50 * k} 50 ${56 * k}" fill="none" stroke="#7a3a2c" stroke-width="5" stroke-linecap="round"/></g>`;
  return svg('Les deux sabres du seigneur vaincu, au fourreau, posés sur une toile pliée', `<path d="M58 150L640 128 668 470 80 498Z" fill="${CROQUIS}" filter="url(#rob)"/><path d="M58 150L640 128 646 206 64 230Z" fill="#fff" opacity=".28"/><path d="M64 230L646 206M74 420L662 396M210 144L230 492M494 134L514 476" stroke="#8a6b46" stroke-opacity=".34" stroke-width="2.4" fill="none"/><path d="M76 440L664 416" stroke="#8a6b46" stroke-opacity=".5" stroke-width="7"/>${sabre(276, 560, 1.15)}${sabre(368, 380, 1)}`);
};
/** La lettre du messager et, dessus, la copie de celle où le clan retirait son nom. */
const appel = (clan: string) => {
  const mot = SIGNES.find(([k]) => k === clan)?.[1] || '', lignes = [0, 1, 2, 3, 4, 5, 6].map(i => { const x = 396 - i * 44; return `<path d="M${x} ${92 + (i % 3) * 12}q-5 38 1 74t-2 82q6 40 0 ${60 + (i * 37) % 70}" stroke-dasharray="${30 + i * 5} 11 ${46 - i * 3} 9 22 13"/>`; }).join('');
  return svg(`La lettre du clan ${clan}, et la copie de celle où il retirait son nom`, `<g transform="rotate(-5 300 300)"><path d="M70 44L456 34 450 300 462 540 78 552 82 290Z" fill="${CROQUIS}" filter="url(#rob)"/><path d="M166 42L172 550M264 40L268 548M360 37L364 544" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><g fill="none" stroke="${ENCRE}" stroke-width="7" opacity=".62">${lignes}</g></g>
    <g transform="rotate(4 520 340)"><path d="M392 150L652 142 648 360 656 584 398 592 400 370Z" fill="${PAPIER}" filter="url(#rob)"/><path d="M522 146V588" stroke="#8a6b46" stroke-opacity=".28" stroke-width="2"/><g fill="none" stroke="${ENCRE}" stroke-width="6" opacity=".62"><path d="M620 190q-4 50 1 96t-2 110" stroke-dasharray="26 10 40 9"/><path d="M582 206q4 44-1 90t2 130" stroke-dasharray="38 11 22 9"/></g><g fill="${ENCRE}">${colonne(mot, 462, mot.length > 1 ? 262 : 300, 72, 78)}</g>${sceau(462, 476, 2)}</g>`);
};
/** Ce que Kamon a compté dans le bois : un trait par personne. */
const compte = () => {
  const traits = (n: number, x0: number, y0: number, h: number) => Array.from({ length: n }, (_, i) => `<path d="M${x0 + Math.floor(i / 5) * 128 + (i % 5) * 21} ${y0 + [0, 4, -3, 2, -1][(i * 7) % 5]}q3 ${h / 2} -1 ${h}" stroke-width="${5 + (i * 3) % 3}"/>`).join('');
  const l = (y: number, t: string) => `<text x="96" y="${y}">${t}</text>`;
  return svg('Ce que Kamon a compté : deux vieillards, neuf enfants et dix-neuf autres personnes', `<path d="${FEUILLE}" fill="${PAPIER}" filter="url(#rob)"/><g class="rtit" fill="#4a2c18" font-size="26">${l(88, 'Vieillards')}${l(264, 'Enfants')}${l(420, 'Les autres')}</g><path d="M92 226H628M92 382H628" stroke="#a2543f" stroke-opacity=".5" stroke-width="2"/><g fill="none" stroke="${ENCRE}" stroke-linecap="round">${traits(2, 100, 116, 82)}${traits(9, 100, 290, 58)}${traits(19, 100, 448, 88)}</g>`);
};
export function objetAffaire(c: Campaign, s: Affaire): [string, string] {
  switch (s) {
    case 'lame': { const a = lameTrouvee(c); return a ? [`<div class="rlame" style="--l:${largeurGrande(a)}px">${armeSvg(a)}</div>`, `<b>${nomArme(a)}</b>${sens(a) ? `<br>${sens(a).replace('« ', '«\u00a0').replace(' »', '\u00a0»')}` : ''}`] : ['', '']; }
    case 'corps': return [sabres(), 'Les sabres du seigneur'];
    case 'appel': return [appel(appelant(c) || ''), 'La lettre, et la copie de l\'autre'];
    case 'refugies': return [compte(), 'Un trait par personne'];
  }
}
