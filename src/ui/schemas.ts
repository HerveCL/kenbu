/* Kenbu – schémas des bonus de combat (choix d'Hervé, 25/12/2026 : « B et C ensemble » ; « les schémas sont très parlants, plus que des longues phrases »).
   Neuf règles, un petit dessin en hexagones pour chacune, le même partout : en grand dans le chapitre « Les bonus » des règles du jeu, où il joue la règle,
   et en petit dans l'arène, sur un papier, la première fois que la règle compte. Dessin SVG, sans image. */
import * as Arena from '../engine/arena';
import { SHIELD, sigle } from './pictos';

export type Bonus = 'charge' | 'deux' | 'cote' | 'garde' | 'quitter' | 'ordre' | 'repli' | 'protege' | 'monomi';
/** Nom, effet et phrase de chaque règle : les mêmes mots dans les règles du jeu et dans l'arène. */
export const BONUS: Record<Bonus, { nom: string; effet: string; phrase: string; alt: string }> = {
  charge: { nom: 'La charge', effet: 'DÉG +1', phrase: 'Un kiba-musha avance de deux cases en ligne droite, puis frappe.', alt: 'Un cavalier avance de deux cases en ligne droite, puis frappe l\'ennemi devant lui.' },
  deux: { nom: 'Deux contre un', effet: 'DÉG +1', phrase: 'Frappe au contact un ennemi qu\'un de tes hommes touche déjà.', alt: 'Deux guerriers touchent le même ennemi.' },
  cote: { nom: 'Côte à côte', effet: 'DÉF +1', phrase: 'Deux ashigaru voisins se protègent, sauf à deux contre un.', alt: 'Deux ashigaru sur des cases voisines ont chacun un bouclier.' },
  garde: { nom: 'La garde', effet: 'Coup ÷ 2', phrase: 'Au lieu de frapper : premier coup au contact divisé par deux, puis riposte. Jamais deux tours de suite.', alt: 'Un guerrier en garde encaisse un coup réduit de moitié, puis riposte.' },
  quitter: { nom: 'Quitter un ennemi', effet: 'Un coup reçu', phrase: 'Si son INI est égale ou plus forte, il te frappe quand tu t\'éloignes.', alt: 'Un guerrier s\'éloigne d\'un ennemi, qui le frappe.' },
  ordre: { nom: 'L\'ordre', effet: 'Un tour de plus', phrase: 'Une fois par combat, au lieu d\'attaquer, ton daimyō fait jouer un allié tout de suite.', alt: 'Un daimyō désigne un allié, qui avance et frappe aussitôt.' },
  protege: { nom: 'Le garde du corps', effet: 'Coup détourné', phrase: 'Au lieu d\'attaquer, le hatamoto protège un allié voisin : il prend à sa place le prochain coup, même une flèche.', alt: 'Un garde du corps s\'interpose devant son allié et reçoit le coup.' },
  monomi: { nom: 'L\'éclaireur', effet: 'Insaisissable', phrase: 'Le monomi quitte un ennemi sans être frappé. Sur le plateau, il découvre l\'arme des ennemis voisins.', alt: 'Un éclaireur s\'éloigne d\'un ennemi sans recevoir de coup.' },
  repli: { nom: 'Le repli', effet: 'Un homme sauvé', phrase: 'Il sort par le bord de ton camp, s\'il a déjà combattu. Un seul par bataille, et sans XP.', alt: 'Un guerrier blessé quitte le combat par le bord de son camp.' },
};
export const ORDRE = ['charge', 'deux', 'cote', 'garde', 'quitter', 'ordre', 'protege', 'monomi', 'repli'] as const satisfies readonly Bonus[];

/** Un ennemi au contact peut-il venir le frapper avant son prochain tour ? S'il n'a lui-même personne à frapper, c'est le bon moment pour se mettre en garde. */
const menace = (A: Arena.ArenaState, f: Arena.Fighter) => Arena.alive(A).some(e => e.side !== f.side && !e.bow && Arena.dist(e, f) - 1 <= e.move);
/** Règles qui comptent maintenant pour le pion `f`, la plus pressante d'abord : un coup à craindre, puis un bonus à prendre, puis ce qui change le coup annoncé. */
export function bonusEnJeu(A: Arena.ArenaState, f: Arena.Fighter): Bonus[] {
  const out: Bonus[] = [], ici = Arena.targets(A, f), dit = (w: Arena.Why) => ici.some(t => t.why?.includes(w));
  const zone = A.moved ? [] : [...Arena.reach(A, f).values()];
  if (zone.some(c => Arena.auPassage(A, f, c).length)) out.push('quitter');
  const r = f.hp * 2 <= f.max ? Arena.repliDe(A, f) : null; if (r?.sortie && !r.mortel) out.push('repli');
  const el = zone.length ? Arena.elans(A, f) : null;
  if (dit('charge') || (el?.size && zone.some(c => Arena.targets(A, f, c, el).some(t => t.why?.includes('charge'))))) out.push('charge');
  if (dit('garde') || (Arena.peutGarder(A, f) && menace(A, f) && !Arena.assauts(A, f).size)) out.push('garde');
  if (!Arena.assauts(A, f).size && Arena.aOrdonner(A, f).some(o => Arena.assauts({ ...A, active: o.id, moved: false }, o).size)) out.push('ordre'); // lui n'a personne à frapper, un allié si
  if (!Arena.assauts(A, f).size && Arena.aProteger(A, f).length) out.push('protege');
  if (f.type === 'monomi' && zone.length && Arena.alive(A).some(e => e.side !== f.side && Arena.dist(e, f) === 1 && e.s.init >= f.s.init)) out.push('monomi');
  if (dit('deux')) out.push('deux');
  if (dit('cote') || (f.type === 'soldat' && Arena.coteACote(A, f))) out.push('cote');
  return out;
}

// ---------- dessin ----------
type P = [number, number];
/** Rayon d'une case ; trois rangées de 5, 4 et 5 cases, pointe en haut comme dans l'arène vue de côté. */
const R = 30, LARG = R * Math.sqrt(3), L = 266, H = 156;
const centre = (c: number, r: number): P => [LARG * (c + (r & 1) / 2) + LARG / 2 + 3, 45 * r + R + 3];
const n1 = (n: number) => n.toFixed(1);
const RANGEES = [5, 4, 5];
const COIN = [0, 1, 2, 3, 4, 5].map(i => Math.PI / 3 * i + Math.PI / 6);
const grille = (allumees: string[]) => RANGEES.map((n, r) => Array.from({ length: n }, (_, c) => { const [x, y] = centre(c, r);
  return `<polygon class="h${allumees.includes(c + ',' + r) ? ' on' : ''}" points="${COIN.map(a => n1(x + R * Math.cos(a)) + ',' + n1(y + R * Math.sin(a))).join(' ')}"/>`; }).join('')).join('');
/** Guerrier : ses chevrons, ou le sigle de sa troupe quand la règle est propre à elle. */
const pion = ([x, y]: P, moi: boolean, qui: 1 | 2 | 3 | 'monomi' | 'hatamoto') => { const chevrons = typeof qui === 'number' ? qui : 0; return `<g class="${moi ? 'moi' : 'eux'}" transform="translate(${n1(x)} ${n1(y)})"><circle r="14.5"/>${typeof qui === 'string' ? `<g class="sig" transform="translate(-9.6 -9.6) scale(.8)">${sigle(qui)}</g>` : ''}${Array.from({ length: chevrons }, (_, i) => `<path d="M-5.5 ${n1(2 - (chevrons - 1) * 2.7 + i * 5.4)}l5.5-4.4l5.5 4.4"/>`).join('')}</g>`; };
/** Flèche de `a` vers `b`, en laissant `da` et `db` libres aux deux bouts. */
function fleche(a: P, b: P, genre: '' | 'coup' | 'eux' | 'pointille' = '', da = 16, db = 17): string {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < da + db + 4) return '';
  const u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l, x = b[0] - u * db, y = b[1] - v * db;
  return `<g class="fl ${genre}"><path d="M${n1(a[0] + u * da)} ${n1(a[1] + v * da)}L${n1(x - u * 7)} ${n1(y - v * 7)}"/><polygon points="${n1(x)},${n1(y)} ${n1(x - u * 11 - v * 7)},${n1(y - v * 11 + u * 7)} ${n1(x - u * 11 + v * 7)},${n1(y - v * 11 - u * 7)}"/></g>`;
}
const bouclier = ([x, y]: P) => `<path class="ecu" transform="translate(${n1(x + 3)} ${n1(y - 27)})" d="${SHIELD}"/>`;
/** Lame tenue en travers : le guerrier est en garde. */
const parade = ([x, y]: P) => `<path class="lame" d="M${n1(x + 11)} ${n1(y + 15)}L${n1(x + 23)} ${n1(y - 15)}"/>`;
const mot = ([x, y]: P, t: string, force: number, genre = '') => (force > 0 ? `<text class="${genre}" x="${n1(x)}" y="${n1(y)}" opacity="${force.toFixed(2)}">${t.replace(/ /g, '\u00a0')}</text>` : '');

const borne = (x: number) => Math.max(0, Math.min(1, x)), doux = (x: number) => { x = borne(x); return x * x * (3 - 2 * x); };
const entre = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Élan vers la cible, puis retour. */
const elan = (a: P, b: P, t: number) => entre(a, b, 0.2 * Math.sin(Math.PI * borne(t)));

/** Durée d'une scène, en secondes. */
export const DUREE = 4.2;
/** La règle jouée, à l'instant `t` (secondes). */
const SCENE: Record<Bonus, (t: number) => string> = {
  charge(t) {
    const a = centre(0, 0), b = centre(0, 1), c = centre(2, 1), x = centre(3, 1), m = t < 1.1 ? entre(a, b, doux((t - 0.5) / 0.5)) : entre(b, c, doux((t - 1.1) / 0.9));
    return grille(t > 1.1 ? ['1,1', '2,1'] : []) + (t > 1.1 ? fleche(b, m, '', 4, 17) : '') + pion(x, false, 1) + pion(elan(m, x, (t - 2.2) / 0.4), true, 2) + mot([x[0], x[1] - 26], BONUS.charge.effet, doux((t - 2.35) / 0.2));
  },
  deux(t) {
    const x = centre(2, 1), y = centre(1, 1), m = entre(centre(4, 0), centre(3, 0), doux((t - 0.6) / 0.7));
    return grille(['2,1']) + pion(y, true, 1) + pion(x, false, 2) + pion(elan(m, x, (t - 1.7) / 0.4), true, 2) + mot([x[0], x[1] + 30], BONUS.deux.effet, doux((t - 1.85) / 0.2));
  },
  cote(t) {
    const y = centre(1, 1), b = centre(1, 2), x = centre(2, 1), m = entre(centre(0, 2), b, doux((t - 0.6) / 0.7)), ok = t > 1.3;
    return grille(ok ? ['1,1', '1,2'] : []) + pion(m, true, 1) + pion(y, true, 1) + pion(elan(x, y, (t - 2.1) / 0.4), false, 2)
      + (ok ? bouclier(y) + bouclier(m) + mot([centre(0, 1)[0] + 4, y[1] - 4], BONUS.cote.effet, doux((t - 1.35) / 0.2), 'def') : '');
  },
  garde(t) {
    const a = centre(1, 1), x = centre(2, 1), pare = t > 0.5 && t < 1.75;
    return grille(['1,1']) + pion(elan(x, a, (t - 1.2) / 0.4), false, 2) + pion(elan(a, x, (t - 2.3) / 0.4), true, 1) + (pare ? parade(a) : '')
      + mot([a[0], a[1] + 30], 'coup ÷ 2', doux((t - 1.35) / 0.2)) + mot([x[0], x[1] - 24], 'riposte', doux((t - 2.45) / 0.2));
  },
  quitter(t) {
    const a = centre(2, 1), c = centre(0, 1), x = centre(3, 1), debut = entre(a, c, 0.18), m = t < 1.6 ? entre(a, debut, doux((t - 0.6) / 0.4)) : entre(debut, c, doux((t - 1.6) / 0.9));
    return grille([]) + (t > 0.6 ? fleche(m, c, 'pointille', 17, 4) : '') + pion(elan(x, a, (t - 1) / 0.4), false, 2) + pion(m, true, 1) + mot([m[0], m[1] - 26], '−2 PV', doux((t - 1.15) / 0.2) * (1 - doux((t - 3.3) / 0.4)));
  },
  ordre(t) {
    const d = centre(0, 0), a = centre(1, 2), b = centre(2, 2), x = centre(3, 2), m = entre(a, b, doux((t - 1.6) / 0.6)), ok = t > 0.7;
    return grille(ok ? [t < 1.6 ? '1,2' : t < 2.2 ? '' : '2,2'] : []) + (ok && t < 1.7 ? fleche(d, a, 'pointille', 17, 18) : '') + pion(d, true, 3) + pion(x, false, 1) + pion(elan(m, x, (t - 2.4) / 0.4), true, 1) + mot([d[0] + 58, d[1] + 5], 'ordre !', doux((t - 0.6) / 0.2) * (1 - doux((t - 3.3) / 0.4)));
  },
  protege(t) {
    const a = centre(1, 1), x = centre(2, 1), g = centre(2, 2), devant = entre(a, x, 0.42), va = doux((t - 1) / 0.35) * (1 - doux((t - 2.6) / 0.4)), h = entre(g, devant, va), ok = t > 0.5;
    return grille(ok && t < 3 ? ['1,1', '2,2'] : []) + (ok && t < 1 ? fleche(g, a, 'pointille', 15, 15) : '') + pion(entre(a, [a[0] - 14, a[1]], va), true, 1) + pion(elan([x[0] + 12 * va, x[1]], devant, (t - 1.5) / 0.4), false, 2) + pion(h, true, 'hatamoto')
      + mot([devant[0], devant[1] - 24], 'coup pris', doux((t - 1.65) / 0.2) * (1 - doux((t - 3.3) / 0.4)));
  },
  monomi(t) {
    const a = centre(2, 1), c = centre(0, 1), x = centre(3, 1), m = entre(a, c, doux((t - 0.7) / 1.1));
    return grille([]) + (t > 0.6 && t < 1.8 ? fleche(m, c, 'pointille', 17, 4) : '') + pion(x, false, 2) + pion(m, true, 'monomi') + mot([c[0] + 8, c[1] + 32], 'aucun coup reçu', doux((t - 1.9) / 0.25), 'def');
  },
  repli(t) {
    const a = centre(2, 1), c = centre(0, 1), x = centre(4, 0), m: P = [entre(a, c, doux((t - 0.8) / 1))[0] - 44 * doux((t - 1.8) / 0.5), a[1]], part = 1 - 0.8 * doux((t - 2) / 0.4);
    return grille(t > 0.5 ? ['0,1'] : []) + (t > 0.5 && t < 1.7 ? fleche(m, c, 'pointille', 17, 4) : '') + pion(x, false, 2) + `<g opacity="${part.toFixed(2)}">${pion(m, true, 1)}</g>` + mot([centre(1, 0)[0] - 22, centre(0, 1)[1] + 34], 'vivant', doux((t - 2.2) / 0.3));
  },
};
/** La même règle en une seule image, avec des flèches. */
const FIXE: Record<Bonus, () => string> = {
  charge: () => grille(['1,1', '2,1']) + fleche(centre(0, 0), centre(0, 1), 'pointille', 16, 5) + fleche(centre(0, 1), centre(2, 1), '', 4, 2) + pion(centre(0, 0), true, 2) + pion(centre(3, 1), false, 1),
  deux: () => grille(['2,1']) + fleche(centre(1, 1), centre(2, 1)) + fleche(centre(3, 0), centre(2, 1)) + pion(centre(1, 1), true, 1) + pion(centre(3, 0), true, 2) + pion(centre(2, 1), false, 2),
  cote: () => grille(['1,1', '1,2']) + fleche(centre(3, 1), centre(1, 1), 'eux') + pion(centre(1, 1), true, 1) + pion(centre(1, 2), true, 1) + pion(centre(3, 1), false, 2) + bouclier(centre(1, 1)) + bouclier(centre(1, 2)),
  garde: () => grille(['1,1']) + fleche([centre(2, 1)[0], centre(2, 1)[1] - 8], [centre(1, 1)[0], centre(1, 1)[1] - 8], 'eux', 13, 13) + fleche([centre(1, 1)[0], centre(1, 1)[1] + 8], [centre(2, 1)[0], centre(2, 1)[1] + 8], '', 13, 13) + pion(centre(1, 1), true, 1) + pion(centre(2, 1), false, 2) + parade(centre(1, 1)),
  quitter: () => grille([]) + fleche(centre(2, 1), centre(0, 1), '', 16, 4) + fleche(centre(3, 1), centre(2, 1), 'coup') + pion(centre(2, 1), true, 1) + pion(centre(3, 1), false, 2),
  ordre: () => grille(['1,2']) + fleche(centre(0, 0), centre(1, 2), 'pointille', 17, 18) + fleche(centre(1, 2), centre(3, 2)) + pion(centre(0, 0), true, 3) + pion(centre(1, 2), true, 1) + pion(centre(3, 2), false, 1),
  protege: () => grille(['1,1', '2,2']) + fleche(centre(2, 1), centre(1, 1), 'eux') + fleche(centre(2, 2), entre(centre(1, 1), centre(2, 1), 0.5), '', 15, 6) + pion(centre(1, 1), true, 1) + pion(centre(2, 1), false, 2) + pion(centre(2, 2), true, 'hatamoto'),
  monomi: () => grille([]) + fleche(centre(2, 1), centre(0, 1), '', 16, 4) + pion(centre(2, 1), true, 'monomi') + pion(centre(3, 1), false, 2),
  repli: () => grille(['0,1']) + fleche(centre(2, 1), [centre(0, 1)[0] - 24, centre(0, 1)[1]], '', 16, 2) + pion(centre(2, 1), true, 1) + pion(centre(4, 0), false, 2),
};
export const dessin = (b: Bonus, t: number | null) => `<svg class="sch" viewBox="0 0 ${L} ${H}" role="img" aria-label="${BONUS[b].alt}">${t === null ? FIXE[b]() : SCENE[b](t)}</svg>`;

/** Joue une ou plusieurs règles à la suite dans `el` ; `change` dit laquelle commence. Après `tours` passages, l'image fixe reste. S'arrête tout seul quand `el` quitte la page. */
export function jouerSchema(el: HTMLElement, quoi: readonly Bonus[], change?: (b: Bonus) => void, tours = Infinity) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { change?.(quoi[0]); el.innerHTML = dessin(quoi[0], null); return; }
  const jeton = el.dataset.joue = String(Math.random()); let debut = 0, vu = 0;
  const image = (now: number) => {
    if (!el.isConnected || el.dataset.joue !== jeton) return;
    debut ||= now; const s = (now - debut) / 1000, n = Math.floor(s / DUREE), b = quoi[n % quoi.length];
    if (n >= tours * quoi.length) { el.innerHTML = dessin(b, null); return; }
    if (n !== vu) { vu = n; change?.(b); }
    el.innerHTML = dessin(b, s % DUREE); requestAnimationFrame(image);
  };
  change?.(quoi[0]); el.innerHTML = dessin(quoi[0], 0); requestAnimationFrame(image); // allumée dès le clic, sans attendre l'image suivante (machine lente)
}
