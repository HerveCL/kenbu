/* Kenbu – la première bataille guidée (choix C d'Hervé, 26/12/2026 ; déroulé et textes acceptés par lui le même jour) : un clan tout prêt,
   trois ashigaru en face, et un petit papier à la fois, qui part dès que le geste est fait. Ici : la bataille, les textes et le choix de l'étape
   (sans affichage) ; main.ts pose le papier. Ne pas réécrire ces textes sans l'accord d'Hervé. */
import * as S from '../engine/board';
import * as Arena from '../engine/arena';
import { SCEAU_ATTAQUE, bonusIcon, troupeIcon } from './pictos';
import { statPicto } from './statPictos';
import { weaponPicto } from './weaponArt';
import { portraitHtml } from './portraits';

export const ETAPES = {
  pose: ['Pose tes hommes', 'Choisis une case au bord rouge : c\'est ta zone. Tant qu\'un homme y reste, il se défend mieux.'],
  avance: ['Avance', 'Tu as trois pas à dépenser à chaque tour, avec un seul homme ou plusieurs.'],
  groupe: ['Reste groupé', 'Quand un combat éclate, les hommes voisins viennent aider.'],
  attaque: ['Attaque', 'Clique sur l\'ennemi marqué de deux lames. Le combat se joue de près.'],
  frappe: ['Dans l\'arène, frappe', 'Pointe un ennemi : tu vois les dégâts avant de cliquer.'],
  garde: ['Garde-toi', 'Personne à frapper ? Mets-toi en garde : le prochain coup fera deux fois moins mal.'],
  fin: ['Fin du combat', 'Tes survivants gagnent de l\'expérience. Abats les trois ennemis pour gagner.'],
} as const;
export type Etape = keyof typeof ETAPES;

/** Toujours la même bataille : plaine, plein jour, été, trois hommes contre trois. */
export const BATAILLE = { seed: 12, pays: 'plaine', clan: 'Mitsuboshi', heure: 'jour', saison: 'ete', lieu: 'hameau', ai: 'facile' } as const;
export const TON_CLAN = (): S.ClanEntry[] => [{ type: 'roi', weapon: 'katana' }, { type: 'cavalier', weapon: 'nodachi' }, { type: 'soldat', weapon: 'wakizashi' }];
export const EN_FACE = (): S.ClanEntry[] => [{ type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'katana' }, { type: 'soldat', weapon: 'wakizashi' }];

export interface Situation { g: S.Game; aPlacer: number; /** un pion est choisi */ choisi: boolean; busy: boolean; arene: { A: Arena.ArenaState; done: boolean; auto?: boolean } | null }
/** Tes pions qui peuvent attaquer un ennemi avec les pas qui restent. */
export const attaquants = (g: S.Game) => g.units.filter(u => u.owner === g.turn && !u.attacking && [...S.reachable(g, u).values()].some(c => c.attack));
const pvEnnemis = (A: Arena.ArenaState) => A.fighters.reduce((n, f) => n + (f.owner === 1 ? Math.max(0, f.hp) : 0), 0);

/** Suit la partie et dit quel papier montrer ; une étape faite ne revient jamais. */
export class Guide {
  readonly vues = new Set<Etape>();
  vue: Etape | null = null;
  /** « Jouer sans aide » : la bataille continue, sans papier. */
  muet = false;
  private tour = ''; private pv = 0;

  suivre(s: Situation): Etape | null {
    this.noter(s);
    const e = this.muet ? null : this.voulue(s);
    this.vue = e && !this.vues.has(e) ? e : null;
    if (s.arene) { this.tour = this.cle(s); this.pv = pvEnnemis(s.arene.A); }
    return this.vue;
  }
  private cle(s: Situation) { return s.arene ? [s.g.turnCount, s.arene.A.round, s.arene.A.active].join() : ''; }
  /** Le geste demandé par le papier affiché vient-il d'être fait ? */
  private noter({ g, aPlacer, arene, ...s }: Situation) {
    const v = this.vue; if (g.phase === 'play' && g.units.some(u => u.owner === 0 && u.attacking)) this.vues.add('attaque');
    const fait = v === 'pose' ? !aPlacer : v === 'avance' ? !g.movesLeft || g.turn !== 0 || !!arene : v === 'groupe' ? g.movesLeft < S.MOVES || g.turn !== 0 || (s.choisi && attaquants(g).length > 0) // un ennemi à portée : place au papier « Attaque »
      : v === 'frappe' ? !!arene && pvEnnemis(arene.A) < this.pv : v === 'garde' ? this.cle({ g, aPlacer, arene, ...s }) !== this.tour : v === 'fin' && !arene;
    if (v && fait) this.vues.add(v);
  }
  private voulue({ g, aPlacer, busy, arene }: Situation): Etape | null {
    if (g.phase === 'placement') return aPlacer ? 'pose' : null;
    if (g.phase !== 'play' || g.winner !== null) return null;
    if (arene) {
      const { A } = arene, f = Arena.fighter(A, A.active);
      if (arene.done || A.winner) return g.units.filter(u => u.owner === 1).length > A.fighters.filter(x => x.owner === 1 && x.hp <= 0).length ? 'fin' : null; // plus d'ennemi : la bataille est gagnée
      if (busy || arene.auto || !f || f.owner !== 0) return null;
      return Arena.assauts(A, f).size ? 'frappe' : Arena.peutGarder(A, f) ? 'garde' : null;
    }
    if (busy || g.turn !== 0 || !g.movesLeft) return null;
    if (!this.vues.has('avance')) return 'avance';
    if (!this.vues.has('groupe') && g.turnCount >= 2 && g.movesLeft === S.MOVES) return 'groupe';
    return attaquants(g).length ? 'attaque' : null;
  }
}

/** Dessin à gauche du papier : la chose dont il parle, telle que le joueur la voit à l'écran. */
function dessin(e: Etape, homme?: S.ClanEntry, arme?: S.WeaponKey): string {
  if (e === 'pose') return homme ? portraitHtml({ ...homme, owner: 0 }, 88, false, true) : '';
  if (e === 'avance') return statPicto('move', 60, 'pas').repeat(S.MOVES);
  if (e === 'groupe') return (['roi', 'cavalier', 'soldat'] as const).map(t => troupeIcon(t, 38)).join('');
  if (e === 'attaque') return SCEAU_ATTAQUE.replace(/width="\d+" height="\d+"/, 'width="64" height="64"');
  if (e === 'frappe') return weaponPicto(arme || 'katana', 84);
  if (e === 'garde') return bonusIcon('garde', 72);
  return '<b class="gxp">+1 XP</b>';
}
export const papierGuide = (e: Etape, homme?: S.ClanEntry, arme?: S.WeaponKey) =>
  `<div class="gdes" aria-hidden="true">${dessin(e, homme, arme)}</div><div><h3>${ETAPES[e][0]}</h3><p>${ETAPES[e][1].replace(/ ([:?])/g, '\u00a0$1')}</p><button id="guideMuet">Jouer sans aide</button></div>`;

/** Au tout premier clic sur « Bataille rapide ». */
export const choixDebut = () => `<h2>Ta première bataille</h2><p>Ton clan est prêt : trois hommes contre trois. Le jeu t'explique chaque geste au moment où il sert.</p>
  <p>Tu retrouveras cette bataille dans les règles du jeu.</p><div class="btns"><button class="primary" id="guideGo">Apprendre en jouant</button><button id="guideNon">Composer mon clan</button></div>`;
/** Fin de la bataille guidée : la suite est de composer son propre clan. */
export const finGuide = (gagne: boolean) => (gagne ? '<div class="btns"><button class="primary" id="guideNon">Composer mon clan</button><button id="look">Voir le plateau</button></div>'
  : '<div class="btns"><button class="primary" id="guideGo">Recommencer</button><button id="guideNon">Composer mon clan</button></div>');
