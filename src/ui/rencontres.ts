/* Kenbu – les quatre rencontres de la route dans le carnet de Kamon : une page comme les autres, un dessin fait par le code à gauche, ses mots et les réponses à droite.
 * Textes acceptés par Hervé (31/12/2026, https://claude.ai/artifact/KHUYSyzgTxZ3AuvD9ZUL7j) : ne rien y changer sans son accord. Un clic répond et ramène à la carte. Règles : src/engine/rencontres.ts. */
import type { Campaign } from '../engine/campaign';
import * as Q from '../engine/rencontres';
import { reponseHommes } from './hommes';
import { renomTexte } from './affaires';
import { kokuIcon } from './pictos';
import { CROQUIS, ENCRE, PAPIER, colonne, esc, svg } from './recit';

const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
export const TITRE_ROUTE: Record<Q.Route, string> = { barriere: 'La barrière de péage', garde: 'Un homme pour le village', marchand: 'Le marchand', blesse: 'L\'ennemi blessé' };
function texte(c: Campaign, r: Q.Route): string[] {
  switch (r) {
    case 'barriere': return ['Un temple a fermé la route avec une barrière. Deux moines et huit hommes armés la gardent. Tout le monde paie, un sac de riz par cheval.',
      'L\'autre route passe par la montagne. Elle prend trois jours de plus, et l\'ennemi sait déjà que nous arrivons.'];
    case 'garde': return ['Le chef d\'un village est venu au-devant de nous avec six sacs de riz. Deux armées sont déjà passées chez eux. Depuis, des soldats perdus viennent la nuit et prennent ce qui reste.',
      'J\'ai promis que mes hommes ne voleraient rien. Il a répondu que nous partions demain. Il demande un homme en armes jusqu\'à l\'hiver.'];
    case 'marchand': return ['Un marchand s\'est arrêté près du camp. Il vend aux deux armées et il ne le cache pas. Il lui reste un cheval et un pot d\'onguent.',
      'Hier, il a livré des cordes d\'arc à ceux d\'en face. Il a vu leurs armes, et cela aussi, il le vend. Il ne me cède qu\'une chose. Le reste est promis.'];
    case 'blesse': return [`Un fantassin des ${Q.dernierClan(c)} était assis au bord du chemin, la cuisse ouverte. Les siens sont partis depuis deux jours. Il m'a dit son nom et celui de son village. Son père en est le chef et paierait pour le revoir.`,
      'Il faut le soigner maintenant, ou envoyer un messager à son père. Le kit que je prendrais pour lui manquera à mes hommes.'];
  }
}

// ---------- les réponses ----------
function reponses(c: Campaign, ev: Q.Route): string {
  const k = (n: number) => `${n} koku ${kokuIcon(15)}`, act = (r: Q.Reponse) => `data-act="rencontre" data-r="${r}"`;
  const rep = (r: Q.Reponse, t: string, x: string) => { const non = Q.empeche(c, r); return `<button class="hrep" ${act(r)}${non ? ' disabled' : ''}><b>${t}</b><span>${x}${non ? ` ${non}.` : ''}</span></button>`; };
  const homme = (r: Q.Reponse, t: string, x: string, l: Parameters<typeof reponseHommes>[0], dit: (n: string) => string) => (Q.empeche(c, r) ? rep(r, t, x) : reponseHommes(l, t, x, '', act(r), dit));
  const l = {
    barriere: () => rep('payer', 'Payer le passage', `${k(Q.PEAGE)}. Tu en as ${c.koku}.`) + rep('montagne', 'Prendre la montagne', 'Ennemi : levée +1 à la prochaine bataille.'),
    garde: () => homme('laisser', 'Laisser un homme', `${k(Q.SACS)} gagnés. L'homme revient l'hiver, avec son arme.`, Q.gardiens(c), n => `Laisser ${n} au village`) + rep('refuser', 'Refuser', `${renomTexte(Q.REFUS_GARDE)}.`),
    marchand: () => homme('cheval', 'Le cheval', `${k(Q.CHEVAL)}. Un ashigaru d'une étoile ou plus devient kiba-musha, s'il reste 1 de levée.`, Q.montables(c), n => `Acheter le cheval pour ${n}`)
      + homme('onguent', 'L\'onguent', `${k(Q.ONGUENT)}. Une blessure guérie tout de suite, sans PV −1 jusqu'à l'hiver.`, Q.soignables(c), n => `Acheter l'onguent pour ${n}`)
      + rep('nouvelles', 'Ce qu\'il a vu', `${k(Q.NOUVELLES)}. Les armes de l'ennemi sont connues dès le début de la prochaine bataille.`) + rep('rien', 'Ne rien prendre', `Tu as ${k(c.koku)}.`),
    blesse: () => rep('soigner', 'Le soigner', `1 kit de soin. Tu en as ${c.kits}. Il rejoint le clan : ashigaru sans étoile, PV −1 jusqu'à l'hiver.`) + rep('pere', 'Le rendre à son père', `${k(Q.RANCON)} gagnés.`),
  }[ev]();
  return `<div class="hreps" role="group" aria-label="Ta réponse">${l}</div>`;
}

// ---------- les dessins ----------
const PLI = '#8a6b46', PAILLE = '#d3b67d', trait = (d: string, w = 3, plus = '') => `<path d="${d}" fill="none" stroke="${ENCRE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${plus}/>`;
/** Le registre du temple, ouvert à la page du jour : qui passe, avec combien de chevaux ; la dernière colonne attend notre nom. */
const registre = () => {
  const passages: [string, string][] = [['米商', '馬五'], ['塩商', '馬三'], ['巡礼', '六人'], ['大工', '二人'], ['米商', '馬二'], ['僧侶', '三人'], ['油商', '馬四']];
  const x = [636, 566, 496, 426, 296, 226, 156];
  return svg('Le registre du temple, ouvert à la page du jour : une colonne par passage, la dernière est vide', `<path d="M22 66Q190 40 360 74 530 40 698 66L706 560Q530 536 360 570 190 536 14 560Z" fill="#4a3426" filter="url(#rob)"/>
    <path d="M34 58Q196 34 360 66V556Q196 524 30 548Z" fill="${CROQUIS}"/><path d="M686 58Q524 34 360 66V556Q524 524 690 548Z" fill="${PAPIER}"/><path d="M360 66V556" stroke="${ENCRE}" stroke-width="3"/><path d="M360 66Q330 62 306 58V542Q334 548 360 556Z" fill="${PLI}" opacity=".2"/><path d="M360 66Q384 61 404 58V542Q382 548 360 556Z" fill="${PLI}" opacity=".12"/>
    <path d="${[601, 531, 461, 391, 331, 261, 191, 121].map(a => `M${a} 76V516`).join('')}M52 82Q196 62 344 88M668 82Q524 62 376 88" stroke="#a2543f" stroke-opacity=".5" stroke-width="2" fill="none"/>
    <g fill="${ENCRE}">${passages.map(([qui, q], i) => colonne(qui, x[i], 134, 46) + `<g opacity=".78">${colonne(q, x[i], 288, 36)}</g>`).join('')}</g>
    <g fill="none" stroke="#b8332a" stroke-width="3">${x.map((a, i) => `<rect x="${a - 15}" y="${438 + (i * 5) % 9}" width="30" height="30" rx="3"/><path d="M${a - 8} ${453 + (i * 5) % 9}h16m-8-8v16"/>`).join('')}</g>
    <g transform="rotate(-24 100 430)"><path d="M88 300h16l-2 210h-12Z" fill="#7a5a3a" stroke="${ENCRE}" stroke-width="3"/><path d="M88 510h14l-1 30q-5 26-7 34-3-10-6-34Z" fill="${ENCRE}"/><path d="M87 498h16" stroke="${ENCRE}" stroke-width="5"/></g>`);
};
/** Une balle de riz, vue de bout et de côté : paille tressée, trois liens de corde. */
const balle = (x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-84-46Q0-58 74-48 104-40 104 0 104 42 74 48 0 58-84 46Z" fill="${PAILLE}" stroke="${ENCRE}" stroke-width="4" stroke-linejoin="round"/><path d="M-84 8Q0 18 100 10L98 24Q90 44 74 48 0 58-84 46Z" fill="${PLI}" opacity=".42"/>
  <path d="M-70-34Q0-42 78-34M-66-20Q10-28 92-20M-66 20Q10 26 92 22M-70 34Q0 42 78 36M-60 0Q10-4 96 2" stroke="${PLI}" stroke-width="2.4" fill="none" stroke-dasharray="38 7 22 6"/>
  <path d="M-34-52Q-18 0-34 52M14-53Q32 0 14 53M58-51Q76 0 58 51" stroke="#6b4a2a" stroke-width="8" fill="none"/><path d="M-34-52Q-18 0-34 52M14-53Q32 0 14 53M58-51Q76 0 58 51" stroke="#e7d2a0" stroke-width="2.4" fill="none" stroke-dasharray="5 6"/>
  <ellipse cx="-84" cy="0" rx="27" ry="47" fill="#e3cb95" stroke="${ENCRE}" stroke-width="4"/><path d="M-84-34V34M-101-24L-67 24M-67-24L-101 24M-108 0H-60" stroke="${PLI}" stroke-width="2.4"/><circle cx="-84" cy="0" r="9" fill="#6b4a2a"/></g>`;
/** Six balles de riz posées devant l'entrée du village : deux poteaux, une haie, un toit de chaume derrière. */
const sacs = () => svg('Six sacs de riz posés à l\'entrée du village', `<g opacity=".5">${`<path d="M196 232Q300 92 372 84 450 92 548 232 372 212 196 232Z" fill="#b9a47c" stroke="${ENCRE}" stroke-width="3"/><path d="M236 230V320H512V230" fill="#e2d3b0" stroke="${ENCRE}" stroke-width="3"/><path d="M328 236V320H420V236Z" fill="#6d5844"/><path d="M262 206L330 116M310 204L352 104M372 204V96M432 204L392 104M484 208L414 116" stroke="#7d6a4a" stroke-width="2.4"/>`}</g>
    <path d="M20 330Q190 312 360 322 540 312 700 330L706 560Q520 584 360 574 180 586 14 560Z" fill="${CROQUIS}"/><path d="M40 344Q160 332 250 338M470 338Q600 330 690 346" stroke="${PLI}" stroke-width="3" fill="none"/>
    ${[60, 92, 124, 156, 560, 592, 624, 656].map((x, i) => `<path d="M${x} ${222 + (i * 7) % 13}l5-9 5 9V346h-10Z" fill="#a78a5c" stroke="${ENCRE}" stroke-width="2.6"/>`).join('')}<path d="M48 262H180M48 308H180M548 262H680M548 308H680" stroke="#6b4a2a" stroke-width="5"/>
    ${[190, 516].map(x => `<path d="M${x} 150l14-4 1 206-16 2Z" fill="#7a5a3a" stroke="${ENCRE}" stroke-width="3.4"/>`).join('')}<path d="M168 178Q360 206 552 178" stroke="#6b4a2a" stroke-width="7" fill="none"/><path d="M280 194l-7 30 12-6 7 14 2-37M430 194l-7 30 12-6 7 14 2-37" fill="${PAPIER}" stroke="${ENCRE}" stroke-width="2.2"/>
    <ellipse cx="368" cy="548" rx="330" ry="20" fill="${ENCRE}" opacity=".16"/>${balle(158, 496)}${balle(368, 500)}${balle(578, 496)}${balle(262, 402)}${balle(472, 404)}${balle(368, 308)}`);
/** La toile du marchand : une selle, un pot d'onguent, un rouleau de cordes d'arc. */
const etal = () => svg('La toile du marchand : une selle, un pot d\'onguent et un rouleau de cordes d\'arc', `<path d="M46 148L648 104 686 500 34 536Z" fill="${CROQUIS}" filter="url(#rob)"/><path d="M46 148L648 104 652 146 45 192Z" fill="${PLI}" opacity=".2"/><path d="M58 206L656 160M52 488L678 452M200 138L176 528M508 114L540 508" stroke="${PLI}" stroke-opacity=".34" stroke-width="2.4" fill="none"/>
    <ellipse cx="252" cy="424" rx="196" ry="24" fill="${ENCRE}" opacity=".16"/>
    <path d="M86 300Q70 380 92 418 150 432 176 404 190 350 178 300ZM330 296Q322 350 338 402 366 430 420 414 440 376 420 294Z" fill="#4a3426" stroke="${ENCRE}" stroke-width="4"/><path d="M104 318Q92 376 108 402M402 314Q418 372 404 398" stroke="#a2543f" stroke-width="4" fill="none"/>
    <path d="M78 306Q70 214 122 176 160 168 176 214 200 262 254 262 312 260 330 206 344 158 388 162 440 196 430 300 412 320 372 312 350 286 254 292 158 290 138 318 98 326 78 306Z" fill="#6b3a2b" stroke="${ENCRE}" stroke-width="5" stroke-linejoin="round"/><path d="M96 294Q92 222 128 194M416 288Q418 212 386 180M186 268Q254 286 320 262" stroke="#c98a6a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M132 196Q118 178 122 176 160 168 176 214M388 162Q352 158 330 206" stroke="#d9c49a" stroke-width="6" fill="none"/>
    ${trait('M150 318Q142 380 162 446M366 314Q378 380 356 446', 9, 'opacity=".9"')}<path d="M138 446h48l8 32q-34 14-64 0ZM332 446h48l10 32q-34 14-66 0Z" fill="#8a8274" stroke="${ENCRE}" stroke-width="4"/>
    <ellipse cx="560" cy="306" rx="72" ry="11" fill="${ENCRE}" opacity=".16"/><path d="M500 214Q488 268 512 304 560 318 608 304 632 268 620 214Z" fill="#7d8478" stroke="${ENCRE}" stroke-width="4"/><path d="M512 232Q504 268 520 292" stroke="#c9cdbf" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M492 190Q560 166 628 190L624 216Q560 232 496 216Z" fill="#efe3c6" stroke="${ENCRE}" stroke-width="4"/><path d="M494 214Q560 232 626 214" stroke="#6b4a2a" stroke-width="7" fill="none"/><path d="M596 222q24 12 18 38m-12-36q6 18-4 34" stroke="#6b4a2a" stroke-width="4" fill="none"/>
    <ellipse cx="566" cy="446" rx="92" ry="22" fill="${ENCRE}" opacity=".14"/><g fill="none" stroke="${ENCRE}" stroke-width="16"><ellipse cx="560" cy="420" rx="74" ry="42"/></g><g fill="none" stroke="#e7d9b4" stroke-width="11"><ellipse cx="560" cy="420" rx="74" ry="42"/></g><g fill="none" stroke="${PLI}" stroke-width="1.8"><ellipse cx="560" cy="420" rx="77" ry="45"/><ellipse cx="560" cy="420" rx="73" ry="41"/><ellipse cx="560" cy="419" rx="70" ry="38"/></g><path d="M612 382l22 32M486 408l-8 24" stroke="#a2543f" stroke-width="11"/><path d="M548 462q-34 24-66 12t-50 14" stroke="${ENCRE}" stroke-width="7" fill="none"/><path d="M548 462q-34 24-66 12t-50 14" stroke="#e7d9b4" stroke-width="3.6" fill="none"/>`);
/** Ce qu'il avait sur lui : sa gourde, son chapeau de fer fendu, l'amulette de son village. */
const affaires = () => svg('Ce que le blessé avait sur lui : une gourde, un chapeau fendu, une amulette', `<ellipse cx="300" cy="396" rx="260" ry="34" fill="${ENCRE}" opacity=".15"/>
    <path d="M46 372Q120 236 296 122 312 112 330 122 480 230 560 368 440 418 304 418 160 418 46 372Z" fill="#2b2420" stroke="${ENCRE}" stroke-width="5" stroke-linejoin="round"/><path d="M46 372Q160 398 304 398 446 398 560 368 440 418 304 418 160 418 46 372Z" fill="#6b5a48"/><path d="M302 122Q196 236 160 388M320 124Q330 260 320 396M326 126Q420 240 462 384" stroke="#6b5a48" stroke-width="3" fill="none"/><path d="M118 316Q190 212 284 146" stroke="#8d7c68" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M394 176L382 220 400 246 380 292 402 322 388 398 416 394 424 330 404 296 424 250 402 216Z" fill="#efe3c6" stroke="${ENCRE}" stroke-width="3.4" stroke-linejoin="round"/><path d="M120 384Q134 470 214 486M480 384Q470 452 392 476" stroke="#7a3a2c" stroke-width="7" fill="none" stroke-linecap="round"/>
    <ellipse cx="586" cy="546" rx="104" ry="16" fill="${ENCRE}" opacity=".15"/><path d="M566 214Q562 196 582 194 604 194 602 214L604 236Q636 254 630 292 624 320 612 334 672 362 676 440 672 530 586 540 500 534 494 446 496 364 556 334 540 318 538 290 536 252 566 236Z" fill="#a9743f" stroke="${ENCRE}" stroke-width="5" stroke-linejoin="round"/><path d="M612 334Q672 362 676 440 672 530 586 540 640 500 636 430 632 366 588 344Z" fill="#5a3a20" opacity=".5"/><path d="M520 410Q512 452 526 486M560 262Q552 280 560 300" stroke="#e7c48e" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M548 330Q584 350 622 330M548 340Q584 360 622 340" stroke="#7a3a2c" stroke-width="7" fill="none"/><path d="M620 336q42 6 44-26t-28-60-46-44" stroke="#7a3a2c" stroke-width="5" fill="none"/><path d="M570 172h28l3 24h-34Z" fill="#6b4a2a" stroke="${ENCRE}" stroke-width="3.4"/>
    <g transform="rotate(-11 260 520)"><path d="M250 456q-44-34-8-52t42 14-20 40" stroke="#a2543f" stroke-width="5" fill="none"/><path d="M206 470L228 450H292L314 470V590H206Z" fill="#8f4536" stroke="${ENCRE}" stroke-width="4.4" stroke-linejoin="round"/><path d="M206 470H314" stroke="${ENCRE}" stroke-width="2.4"/><rect x="236" y="484" width="48" height="94" fill="#efe3c6" stroke="${ENCRE}" stroke-width="2.4"/><g fill="${ENCRE}">${colonne('守', 260, 531, 36)}</g><path d="M216 482v98M304 482v98" stroke="#d9a18c" stroke-width="2.4" stroke-dasharray="7 6"/></g>`);
const DESSIN: Record<Q.Route, [() => string, string]> = { barriere: [registre, 'Le registre du temple, les passages du jour'], garde: [sacs, 'Six sacs, à l\'entrée du village'], marchand: [etal, 'Ce qui reste sur sa toile'], blesse: [affaires, 'Ce qu\'il avait sur lui'] };

// ---------- la page ----------
export function rencontreHtml(c: Campaign, ev: Q.Route, quand: string): string {
  const [d, leg] = DESSIN[ev];
  return `<div class="carnet recit r-${ev}"><div class="hhaut"><h1>${TITRE_ROUTE[ev]}</h1><span>${esc(quand)}</span></div>
    <div class="rcorps"><figure>${d()}<figcaption>${leg}</figcaption></figure><div class="rtxt">${texte(c, ev).map(p => `<p>${fr(p)}</p>`).join('')}${reponses(c, ev)}</div></div>
    <div class="foot"><span class="ped"></span></div></div>`;
}
