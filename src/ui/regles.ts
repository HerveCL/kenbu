/* Kenbu – « Règles du jeu » (Hervé, 23/12/2026, maquette A « La grande page ») : une page de papier par chapitre, une petite scène filmée
   dans le vrai jeu à gauche, trois phrases courtes à droite qui s'allument au bon moment. On feuillette avec une flèche de chaque côté,
   les flèches du clavier ou le nom des chapitres. Chiffres lus dans les règles (src/engine), jamais recopiés à la main.
   Films et images : tools/regles/ (à refaire quand le décor change nettement). */
import './regles.css';
import * as S from '../engine/board';
import * as Arena from '../engine/arena';
import type { ArenaState } from '../engine/arena';
import { rankIcon, renommee, shieldIcon } from './pictos';
import { statPicto, terrainPicto } from './statPictos';
import { terrainPlateau, terrainCombat } from './terrainText';
import { weaponImg } from './weaponImages';
import { effetPicto, WEAPON_EFFET, EFFET_NAME } from './effetPictos';
import { portraitHtml } from './portraits';
import { chiffres } from './bandeau';
import REPERES from '../assets/regles/films.json';
import carte from '../assets/regles/carte.webp';

const FICHIERS = import.meta.glob<string>('../assets/regles/*.{webm,webp}', { eager: true, import: 'default', query: '?url' });
const fichier = (n: string) => FICHIERS[`../assets/regles/${n}`];
type Film = keyof typeof REPERES;

const sgn = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
const portee = (t: S.TerrainKey) => Arena.bowRange({ terrain: t } as ArenaState);
const ARME: Record<S.WeaponKey, string> = {
  wakizashi: `Parade : ${sgn(S.WEAPONS.wakizashi.defMod || 0)} en Défense. +1 dégât en forêt.`,
  katana: 'Équilibré et mobile, sans point faible.',
  nodachi: 'Touche aussi un 2ᵉ ennemi au contact. −1 dégât en forêt.',
  kanabo: 'Ignore la Défense et repousse d\'une case (1 PV si la cible est bloquée).',
  yumi: `Tire à 2–${portee('plaine')} cases (${portee('bambou')} en forêt, ${portee('colline')} sur une colline). Au contact : 1 dégât. Défense ${sgn(S.WEAPONS.yumi.defMod || 0)}.`,
};
const TROUPE: Record<S.UnitType, string> = {
  roi: 'Le seigneur et sa garde : la troupe la plus solide.',
  cavalier: 'Une poignée de samouraïs à cheval : rapides, mais gênés par les marais.',
  soldat: 'Une bande de fantassins : fragiles, mais nombreux.',
};

function armes(): string {
  const effet = (k: S.WeaponKey) => { const e = WEAPON_EFFET[k]; return e ? `<span class="eff" data-eff="${e}" title="${EFFET_NAME[e]}">${effetPicto(e, 20)}</span>` : ''; };
  return `<div class="rarmes"><div class="wrow rtete"><span></span><span></span><span>${statPicto('dmg', 20)}Dégâts</span><span>${statPicto('init', 20)}Initiative</span><span>${statPicto('move', 20)}Mouvement</span></div>
    ${S.WEAPON_KEYS.map(k => { const w = S.WEAPONS[k]; return `<div class="wrow"><span class="rimg">${weaponImg(k, w.name, 'wimg')}</span><div><b>${w.name}</b><span>${effet(k)}${ARME[k]}</span></div><i>${w.dmg}</i><i>${sgn(w.init)}</i><i>${sgn(Arena.WMOVE[k])}</i></div>`; }).join('')}</div>`;
}
function clan(): string {
  return `<div class="rtrois">${(['roi', 'cavalier', 'soldat'] as const).map(t => { const T = S.TYPES[t];
    return `<div>${portraitHtml({ owner: 0, type: t, portrait: 1 }, 170, false, true)}<h3>${T.long}</h3><p class="rrang">${rankIcon(t, 16)}${renommee(T.cost)}</p>${chiffres([[T.hp, 'PV'], [T.att, 'Attaque'], [T.def, 'Défense'], [T.init, 'Initiative']])}<p>${TROUPE[t]}</p></div>`; }).join('')}</div>
    <p class="rnote"><b>Expérience :</b> un pion qui survit à ses combats gagne des étoiles : +2 PV, puis +1 en Attaque, puis +1 en Défense.<br><b>Armes cachées :</b> ton adversaire ne connaît l'arme d'un pion qu'après l'avoir combattu, et toi non plus.</p>`;
}
const lie = (t: string) => t.replace(/ (?=[−+]?\d)/g, '\u00a0'); // un chiffre ne passe jamais seul à la ligne
const terrains = () => `<div class="rquatre">${(['plaine', 'bambou', 'colline', 'riziere'] as const).map(t => `<div><img src="${fichier(`terrain-${t}.webp`)}" alt=""><h3>${terrainPicto(t, 24)}${S.TERRAINS[t].name}</h3><p><b>Plateau</b><span>${lie(terrainPlateau(t))}</span></p><p><b>Combat</b><span>${lie(terrainCombat(t))}</span></p></div>`).join('')}</div>`;

interface Chapitre { nom: string; titre: string; intro?: string; film?: Film; image?: string; phrases?: string[]; corps?: () => string }
export const CHAPITRES: Chapitre[] = [
  { nom: 'Le but', titre: 'Deux clans, un vainqueur', intro: 'Élimine tout le clan adverse.', film: 'but', phrases: [
    'Ton clan est en rouge, celui de l\'adversaire en bleu.',
    'Pour attaquer, entre sur la case d\'un ennemi.',
    `Les pions collés à cette case, des deux camps, viennent en renfort : ${S.MAX_ATT} par camp au plus. Reste groupé.`] },
  { nom: 'Ton clan', titre: 'Compose ton clan', intro: 'Ta renommée est de <b>6</b> : elle dit combien de troupes te suivent. Chaque troupe en demande autant que ses chevrons.', corps: clan },
  { nom: 'Les armes', titre: 'Les armes', intro: 'Dégâts infligés = arme + Attaque − Défense de la cible (au moins 1). La plus forte Initiative joue en premier.', corps: armes },
  { nom: 'Le placement', titre: 'Place tes pions', film: 'placement', phrases: [
    'Clique sur une case de ta zone, au bord rouge, pour y poser un pion.',
    `Tant qu'il n'a pas quitté sa zone, un pion a <b>+1 en Défense</b> : l'écusson ${shieldIcon(20)} le montre.`,
    'Dès qu\'il sort de sa zone, il perd ce bonus pour toujours.'] },
  { nom: 'Le déplacement', titre: 'Déplace-toi', film: 'deplacement', phrases: [
    'Clique sur un pion : le chiffre posé sur chaque case dit combien de points elle coûte.',
    'Clique sur la case où tu veux aller.',
    `Dépense <b>exactement ${S.MOVES} points</b> par tour, avec un ou plusieurs pions. <span class="rpas">${statPicto('move', 22).repeat(S.MOVES)}</span>`] },
  { nom: 'Les terrains', titre: 'Les terrains', intro: 'Chaque terrain coûte plus ou moins cher à traverser, et il change le combat qu\'on y livre.', corps: terrains },
  { nom: 'Le combat', titre: 'Combats', intro: 'À la fin du tour, chaque attaque se règle dans une arène.', film: 'combat', phrases: [
    'Chacun joue à son tour, selon son Initiative. Sa case s\'allume en or ; le trait clair entoure les cases où il peut aller.',
    'Un chiffre rouge au-dessus d\'un ennemi : il est à portée. Ce chiffre dit combien de PV il perdra.',
    'Clique sur lui pour frapper.'] },
  { nom: 'La campagne', titre: 'La campagne', intro: 'Mène le même clan de province en province.', image: carte, phrases: [
    'Tes pions gardent leur expérience, leurs armes et leurs blessures d\'une bataille à l\'autre.',
    'Entre deux batailles, le camp te permet de soigner, de recruter et de t\'équiper, contre des koku.',
    'Protège ton seigneur : s\'il meurt, la campagne s\'arrête.'] },
];

const FLECHE = { tPrev: 'M31 6C23 20 15 31 7 40 16 50 24 61 32 74', tNext: 'M9 6C17 20 25 31 33 40 24 50 16 61 8 74' };
const fleche = (id: keyof typeof FLECHE, mot: string) => `<button id="${id}" class="rfl" aria-label="${mot}"><svg viewBox="0 0 40 80" aria-hidden="true"><path d="${FLECHE[id]}"/></svg></button>`;

export function reglesHtml(i: number): string {
  const c = CHAPITRES[i], intro = c.intro ? `<p class="rintro">${c.intro}</p>` : '', titre = `<h2>${c.titre}</h2>${intro}`;
  const scene = c.film ? `<div class="rfilm" style="background-image:url('${fichier(c.film + '-debut.webp')}')"><video data-film="${c.film}" src="${fichier(c.film + '.webm')}" muted loop playsinline preload="auto" aria-hidden="true"></video></div>` : `<div class="rfilm"><img src="${c.image}" alt=""></div>`;
  return `<button id="tSkip" class="rfermer">Fermer</button>
    ${c.phrases ? `<div class="rpage">${scene}<div>${titre}<ol class="${c.film ? 'suit' : ''}">${c.phrases.map((p, k) => `<li class="${k ? '' : 'on'}">${p}</li>`).join('')}</ol></div></div>` : `<div class="rpage large">${titre}${c.corps!()}</div>`}
    <nav class="rchap" aria-label="Chapitres">${CHAPITRES.map((x, k) => `<button data-chapitre="${k}"${k === i ? ' class="on" aria-current="page"' : ''}>${x.nom}</button>`).join('')}</nav>
    ${i > 0 ? fleche('tPrev', 'Chapitre précédent') : ''}${i < CHAPITRES.length - 1 ? fleche('tNext', 'Chapitre suivant') : ''}`;
}
let avance: HTMLImageElement[] | null = null;
/** Lance le film du chapitre affiché et allume la phrase qui va avec ; image fixe et phrases toutes nettes si le joueur demande moins de mouvements. */
export function lancerFilm(el: HTMLElement) {
  // premières images chargées d'avance : posées derrière le film, elles évitent une page vide le temps qu'il démarre
  avance ??= (Object.keys(REPERES) as Film[]).map(f => { const i = new Image(); i.src = fichier(f + '-debut.webp'); return i; });
  const v = el.querySelector<HTMLVideoElement>('video[data-film]'); if (!v) return;
  const f = v.dataset.film as Film, ol = el.querySelector('ol')!, li = [...ol.children];
  const fixe = () => { v.outerHTML = `<img src="${fichier(f + '.webp')}" alt="">`; ol.classList.remove('suit'); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fixe(); return; }
  v.addEventListener('error', fixe); // film illisible : l'image fixe le remplace
  v.addEventListener('timeupdate', () => { const n = REPERES[f].filter(t => v.currentTime >= t).length; li.forEach((e, k) => e.classList.toggle('on', k === n)); });
  v.muted = true; v.play().catch(() => { /* fenêtre refermée entre-temps */ });
}
