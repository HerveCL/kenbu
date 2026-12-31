/* Kenbu – « Règles du jeu » (Hervé, 23/12/2026, maquette A « La grande page ») : une page de papier par chapitre, une petite scène filmée
   dans le vrai jeu à gauche, trois phrases courtes à droite qui s'allument au bon moment. On feuillette avec une flèche de chaque côté,
   les flèches du clavier ou le nom des chapitres. Chiffres lus dans les règles (src/engine), jamais recopiés à la main.
   Films et images : tools/regles/ (à refaire quand le décor change nettement). */
import './regles.css';
import * as S from '../engine/board';
import * as Arena from '../engine/arena';
import type { ArenaState } from '../engine/arena';
import { bonusIcon, chevIcon, rankIcon, levee, shieldIcon, troupeIcon } from './pictos';
import { statPicto, terrainPicto } from './statPictos';
import { terrainPlateau, terrainCombat } from './terrainText';
import { weaponImg } from './weaponImages';
import { effetPicto, WEAPON_EFFET, EFFET_NAME } from './effetPictos';
import { portraitHtml } from './portraits';
import { LE } from './armeTexte';
import { VISAGE } from './troupes';
import { chiffres } from './bandeau';
import { BONUS, ORDRE, jouerSchema, type Bonus } from './schemas';
import REPERES from '../assets/regles/films.json';
import carte from '../assets/regles/carte.webp';

const FICHIERS = import.meta.glob<string>('../assets/regles/*.{webm,webp}', { eager: true, import: 'default', query: '?url' });
const fichier = (n: string) => FICHIERS[`../assets/regles/${n}`];
type Film = keyof typeof REPERES;

const sgn = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
const portee = (t: S.TerrainKey) => Arena.bowRange({ terrain: t } as ArenaState);
const ARME: Record<S.WeaponKey, string> = {
  wakizashi: 'Pare les coups<br>En forêt : DÉG +1',
  katana: 'Équilibré et mobile, sans point faible.',
  nodachi: 'Touche aussi un 2ᵉ ennemi au contact<br>En forêt : DÉG −1',
  kanabo: 'Ignore la DÉF et repousse d\'une case<br>Cible bloquée : 1 PV de plus perdu',
  yumi: `Grand arc : tire à 2–${portee('plaine')} cases (${portee('bambou')} en forêt)<br>Au contact : DÉG 1`,
};
const familieres = () => (['cavalier', 'soldat'] as const).map(t => `${LE[S.FAMILIERE[t]!]} pour un ${S.TYPES[t].name.toLowerCase()}`).join(', ');
const nomme = (t: S.UnitType) => S.TYPES[t].name.toLowerCase();
const TROUPE: Record<S.UnitType, string> = {
  roi: 'Le général et sa garde : la troupe la plus solide.',
  cavalier: 'Une poignée de samouraïs à cheval : rapides, mais gênés par les marais.',
  hatamoto: 'La garde du général : lente, elle renforce tout allié à côté d\'elle.',
  soldat: 'Une bande de fantassins : fragiles, mais nombreux.',
  monomi: 'Des éclaireurs : vifs, ils découvrent les armes et quittent un ennemi sans risque.',
};

function armes(): string {
  const effet = (k: S.WeaponKey) => { const e = WEAPON_EFFET[k]; return e ? `<span class="eff" data-eff="${e}" title="${EFFET_NAME[e]}">${effetPicto(e, 20)}</span>` : ''; };
  return `<div class="rarmes"><div class="wrow rtete"><span></span><span></span><span>${statPicto('dmg', 20)}DÉG</span><span>${statPicto('init', 20)}INI</span><span>${statPicto('move', 20)}MVT</span><span>${statPicto('def', 20)}DÉF</span></div>
    ${S.WEAPON_KEYS.map(k => { const w = S.WEAPONS[k]; return `<div class="wrow"><span class="rimg">${weaponImg(k, w.name, 'wimg')}</span><div><b>${w.name}</b><span>${effet(k)}${lie(ARME[k])}</span></div><i>${w.dmg}</i><i>${sgn(w.init)}</i><i>${sgn(Arena.WMOVE[k])}</i><i>${sgn(w.defMod || 0)}</i></div>`; }).join('')}</div>
    <p class="rnote"><b>Arme familière :</b> ${familieres()} ; elle perd son défaut.<br><b>Arme du clan :</b> ${LE[S.armeDuClan({ owner: 0 })]} pour un taishō Hishi ; ${lie('DÉG +1')}.</p>`;
}
/** Les six abréviations (Hervé, 24/12/2026) : le mot entier est écrit ici seulement ; partout ailleurs, l'abréviation puis le chiffre, « DÉG +1 ». */
const LEGENDE = `<p class="rleg">${([['hp', 'PV', 'points de vie'], ['att', 'ATT', 'attaque'], ['def', 'DÉF', 'défense'], ['dmg', 'DÉG', 'dégâts de l\'arme'], ['init', 'INI', 'initiative'], ['move', 'MVT', 'mouvement']] as const).map(([k, a, n]) => `<span>${statPicto(k, 18)}<b>${a}</b> ${n}</span>`).join('')}</p>`;
function clan(): string {
  return `<div class="rtrois cinq">${(['roi', 'cavalier', 'hatamoto', 'soldat', 'monomi'] as const).map(t => { const T = S.TYPES[t];
    return `<div>${portraitHtml({ owner: 0, type: t, portrait: VISAGE[t] }, 170, false, true)}<h3>${T.long.replace(/ (\S+)$/, '<br>$1')}</h3><p class="rrang">${rankIcon(t, 16)}${troupeIcon(t, 22)}${levee(T.cost)}</p>${chiffres([[T.hp, 'PV'], [T.att, 'Attaque'], [T.def, 'Défense'], [T.init, 'Initiative']])}<p>${TROUPE[t]}</p></div>`; }).join('')}</div>
    ${LEGENDE}
    <p class="rnote"><b>Expérience :</b> un pion qui survit à ses combats gagne des étoiles : PV +2, puis ATT +1, puis DÉF +1.<br><b>Armes cachées :</b> ton adversaire ne connaît l'arme d'un pion qu'après l'avoir combattu, et toi non plus.</p>`;
}
const lie = (t: string) => t.replace(/ (?=[−+]?\d)/g, '\u00a0'); // un chiffre ne passe jamais seul à la ligne
const terrains = () => `<div class="rquatre">${(['plaine', 'bambou', 'colline', 'riziere'] as const).map(t => `<div><img src="${fichier(`terrain-${t}.webp`)}" alt=""><h3>${terrainPicto(t, 24)}${S.TERRAINS[t].name}</h3><p><b>Plateau</b><span>${terrainPlateau(t).map(lie).join('<br>')}</span></p><p><b>Combat</b><span>${terrainCombat(t).map(lie).join('<br>')}</span></p></div>`).join('')}</div>`;

interface Chapitre { nom: string; titre: string; intro?: string; film?: Film; image?: string; phrases?: string[]; corps?: () => string; /** quatre règles jouées par un schéma */ schemas?: true }
export const CHAPITRES: Chapitre[] = [
  { nom: 'Le but', titre: 'Deux clans, un vainqueur', intro: 'Élimine tout le clan adverse.', film: 'but', phrases: [
    'Ton clan est en rouge, celui de l\'adversaire en bleu.',
    'Pour attaquer, entre sur la case d\'un ennemi.',
    `Les pions collés à cette case, des deux camps, viennent en renfort : ${S.MAX_ATT} par camp au plus. Reste groupé.`] },
  { nom: 'Ton clan', titre: 'Compose ton clan', intro: `Ta levée est de <b>6</b> ${chevIcon(18)}. Dépense-la pour composer ton armée : un ${nomme('roi')} en vaut ${S.TYPES.roi.cost}, un ${nomme('cavalier')} ou un ${nomme('hatamoto')} ${S.TYPES.cavalier.cost}, un ${nomme('soldat')} ou un ${nomme('monomi')} ${S.TYPES.soldat.cost}.`, corps: clan },
  { nom: 'Les armes', titre: 'Les armes', intro: 'PV perdus = DÉG de l\'arme + ATT − DÉF de la cible (au moins 1). La plus forte INI joue en premier.', corps: armes },
  { nom: 'Le placement', titre: 'Place tes pions', film: 'placement', phrases: [
    'Clique sur une case de ta zone, au bord rouge, pour y poser un pion.',
    `Tant qu'il n'a pas quitté sa zone, un pion a <b>DÉF +1</b> : l'écusson ${shieldIcon(20)} le montre.`,
    'Dès qu\'il sort de sa zone, il perd ce bonus pour toujours.'] },
  { nom: 'Le déplacement', titre: 'Déplace-toi', film: 'deplacement', phrases: [
    'Clique sur un pion : le chiffre posé sur chaque case dit combien de points elle coûte.',
    'Clique sur la case où tu veux aller.',
    `Dépense <b>exactement ${S.MOVES} points</b> par tour, avec un ou plusieurs pions. <span class="rpas">${statPicto('move', 22).repeat(S.MOVES)}</span>`] },
  { nom: 'Les terrains', titre: 'Les terrains', intro: 'Chaque terrain coûte plus ou moins cher à traverser, et il change le combat qu\'on y livre.', corps: terrains },
  { nom: 'Le combat', titre: 'Combats', intro: 'À la fin du tour, chaque attaque se règle dans une arène.', film: 'combat', phrases: [
    'Chacun joue à son tour, selon son INI. Sa case s\'allume en or ; la zone claire montre où il peut aller.',
    'Pointe un ennemi : si une épée apparaît, tu peux l\'attaquer. Le chiffre rouge dit combien de PV il perdra.',
    'Un clic : ton pion avance et frappe. Les PV perdus ne reviennent qu\'à la fin de la bataille ; ton clan a 2 kits de soin.'] },
  { nom: 'Les bonus', titre: 'Bien se battre, c\'est bien se placer', schemas: true },
  { nom: 'La campagne', titre: 'La campagne', intro: 'Mène le même clan de province en province.', image: carte, phrases: [
    'Tes pions gardent leur expérience, leurs armes et leurs blessures d\'une bataille à l\'autre.',
    'Ton clan compte dix-huit hommes. Entre deux batailles, au camp, tu soignes les blessés et tu fais venir ceux restés à Mikawa.',
    'Un homme mort n\'est pas remplacé. Si ton taishō meurt, ton second taishō ou un survivant prend sa place.'] },
];

const FLECHE = { tPrev: 'M31 6C23 20 15 31 7 40 16 50 24 61 32 74', tNext: 'M9 6C17 20 25 31 33 40 24 50 16 61 8 74' };
const fleche = (id: keyof typeof FLECHE, mot: string) => `<button id="${id}" class="rfl" aria-label="${mot}"><svg viewBox="0 0 40 80" aria-hidden="true"><path d="${FLECHE[id]}"/></svg></button>`;

export function reglesHtml(i: number): string {
  const c = CHAPITRES[i], intro = c.intro ? `<p class="rintro">${c.intro}</p>` : '', titre = `<h2>${c.titre}</h2>${intro}`;
  const scene = c.film ? `<div class="rfilm" style="background-image:url('${fichier(c.film + '-debut.webp')}')"><video data-film="${c.film}" src="${fichier(c.film + '.webm')}" muted loop playsinline preload="auto" aria-hidden="true"></video></div>` : `<div class="rfilm"><img src="${c.image}" alt=""></div>`;
  const bonus = () => `<div class="rpage"><div class="rgrand"><div class="rschema"></div><p class="rphrase"></p></div><div>${titre}<ol class="suit bonus">${ORDRE.map(b => `<li data-regle="${b}"><button data-bonus="${b}"><b><span>${BONUS[b].nom}${b === 'quitter' ? '' : bonusIcon(b, 26)}</span><i>${lie(BONUS[b].effet)}</i></b></button></li>`).join('')}</ol></div></div>`;
  return `<button id="tSkip" class="rfermer">Fermer</button>
    ${c.schemas ? bonus() : c.phrases ? `<div class="rpage">${scene}<div>${titre}<ol class="${c.film ? 'suit' : ''}">${c.phrases.map((p, k) => `<li class="${k ? '' : 'on'}">${p}</li>`).join('')}</ol>${i ? '' : '<button id="guideGo" class="rguide">Apprendre en jouant une bataille guidée</button>'}</div></div>` : `<div class="rpage large">${titre}${c.corps!()}</div>`}
    <nav class="rchap" aria-label="Chapitres">${CHAPITRES.map((x, k) => `<button data-chapitre="${k}"${k === i ? ' class="on" aria-current="page"' : ''}>${x.nom}</button>`).join('')}</nav>
    ${i > 0 ? fleche('tPrev', 'Chapitre précédent') : ''}${i < CHAPITRES.length - 1 ? fleche('tNext', 'Chapitre suivant') : ''}`;
}
/** Numéro du chapitre « Les bonus », ouvert depuis l'arène. */
export const CH_BONUS = CHAPITRES.findIndex(c => c.schemas);
let avance: HTMLImageElement[] | null = null;
/** Lance le film du chapitre affiché et allume la phrase qui va avec ; image fixe et phrases toutes nettes si le joueur demande moins de mouvements. */
export function lancerFilm(el: HTMLElement) {
  // premières images chargées d'avance : posées derrière le film, elles évitent une page vide le temps qu'il démarre
  avance ??= (Object.keys(REPERES) as Film[]).map(f => { const i = new Image(); i.src = fichier(f + '-debut.webp'); return i; });
  const s = el.querySelector<HTMLElement>('.rschema');
  if (s) { // les quatre règles à la suite ; un clic sur l'une la rejoue en boucle
    const allume = (b: Bonus) => el.querySelectorAll<HTMLElement>('li[data-regle]').forEach(l => { const on = l.dataset.regle === b; l.classList.toggle('on', on); l.firstElementChild!.setAttribute('aria-pressed', String(on)); if (on) el.querySelector('.rphrase')!.innerHTML = lie(BONUS[b].phrase); });
    el.querySelectorAll<HTMLElement>('button[data-bonus]').forEach(b => b.addEventListener('click', () => jouerSchema(s, [b.dataset.bonus as Bonus], allume)));
    jouerSchema(s, ORDRE, allume); return;
  }
  const v = el.querySelector<HTMLVideoElement>('video[data-film]'); if (!v) return;
  const f = v.dataset.film as Film, ol = el.querySelector('ol')!, li = [...ol.children];
  const fixe = () => { v.outerHTML = `<img src="${fichier(f + '.webp')}" alt="">`; ol.classList.remove('suit'); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fixe(); return; }
  v.addEventListener('error', fixe); // film illisible : l'image fixe le remplace
  v.addEventListener('timeupdate', () => { const n = REPERES[f].filter(t => v.currentTime >= t).length; li.forEach((e, k) => e.classList.toggle('on', k === n)); });
  v.muted = true; v.play().catch(() => { /* fenêtre refermée entre-temps */ });
}
