/* Kenbu – « Chronique de l'année 1538 » (rouleau choisi par Hervé, 26/12/2026) : une seule page pour toute l'année, montée en rouleau. Il s'ouvre seul à la fin de
 * l'année, depuis le milieu, et un clic le montre entier. Huit étapes, deux par saison : l'estampe du coup décisif (estampes.ts), le sceau, une phrase de Kamon,
 * les morts ; en bas la dernière phrase et les armes gagnées. Rien à décider : « Fermer » seulement. Les faits et les phrases sont dans src/engine/chronique.ts. */
import './chronique.css';
import { type Fait, cleImage, resume, texteFait, texteFin } from '../engine/chronique';
import type { Campaign, NodeKind } from '../engine/campaign';
import type { Arme } from '../engine/armesClan';
import { SAISONS } from '../engine/temps';
import { mot, nomArme } from './armesTexte';
import { armeSvg } from './dessinArmes';
import { L, H, lire } from './estampes';
import { portraitHtml } from './portraits';
import imgBataille from '../assets/campagne/bataille.webp';
import imgFort from '../assets/campagne/elite.webp';
import imgVillage from '../assets/campagne/village.webp';
import imgSanctuaire from '../assets/campagne/sanctuaire.webp';
import imgVictoire from '../assets/campagne/sceau-victoire.webp';
import imgDefaite from '../assets/campagne/sceau-defaite.webp';

/** Sans estampe : la gravure du lieu. Ōmi est un fort de bois et de terre en 1538, jamais un château de pierre. */
const GRAVURE: Record<NodeKind, string> = { bataille: imgBataille, elite: imgFort, chateau: imgFort, village: imgVillage, sanctuaire: imgSanctuaire };
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const titre = (an: number) => `Chronique de l'année ${an}`;
/** « Le katana de Goro », « Le nodachi pris en Kōzuke » ; le surnom d'abord, s'il y en a un. */
export function nomPrise(a: Arme): string { const f = a.porteurs.at(-1)?.fin; return !a.surnom && f?.quoi === 'pris' && f.province ? `Le ${mot(a)} pris en ${f.province}` : a.porteurs.length || a.surnom ? nomArme(a) : `Le ${mot(a)} du fort d'Ōmi`; }

function etape(c: Campaign, an: number, f: Fait): string {
  const t = texteFait(f), nommes = f.morts.every(m => t.includes(m.name)), seul = f.morts.length <= 2;
  const morts = !f.morts.length ? '' : seul ? `<div class="chmorts n${f.morts.length}">${f.morts.map(m => `<span>${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 74, false, true)}<b>† ${esc(m.name)}</b></span>`).join('')}</div>` : '';
  const lieu = f.won === undefined ? '' : ` <span>contre ${esc(f.clan)}</span>`;
  return `<article class="chc" style="grid-area:${f.step < 4 ? 2 : 4}/${f.step % 4 + 1}"><div class="chim">${f.image ? `<canvas width="${L}" height="${H}" data-cle="${esc(cleImage(c, an, f.step))}" data-sinon="${GRAVURE[f.kind]}" aria-hidden="true"></canvas>` : `<img src="${GRAVURE[f.kind]}" alt="">`}</div>
    <div class="chtx">${f.won === undefined ? '' : `<img class="chsc" src="${f.won ? imgVictoire : imgDefaite}" alt="${f.won ? 'Victoire' : 'Défaite'}">`}<div><h3>${esc(f.province)}${lieu}</h3>${t ? `<p>${fr(t)}</p>` : ''}${!seul && !nommes ? `<p><b>† ${f.morts.map(m => esc(m.name)).join(', ')}</b></p>` : ''}${f.enRoute ? `<p><b>† ${f.enRoute.map(m => esc(m.name)).join(', ')}, en route</b></p>` : ''}</div>${morts}</div></article>`;
}
const FL = (cls: string, k: number, an: number, d: string) => `<button class="hfl ${cls}" data-act="chroAn" data-k="${k}" aria-label="Année ${an}"><svg viewBox="0 0 34 68"><path d="${d}"/></svg></button>`;
export function chroniqueHtml(c: Campaign, k: number, ouvre: boolean): string {
  const l = c.chroniques!, a = l[k], [batailles, hommes] = resume(a), av = l[k - 1], ap = l[k + 1];
  return `<div class="chro${ouvre ? ' ouvre' : ''}${l.length > 1 ? ' plus' : ''}"><div class="chombre"></div>
    <section class="chfeuille" aria-label="${titre(a.an)}"><div class="chhaut"><h1>${titre(a.an)}</h1><p><b>${batailles}</b> ${hommes}</p><button class="chfermer" data-act="chroFermer">Fermer</button></div>
      <div class="chgr">${SAISONS.map((s, i) => !a.faits.some(f => f.step >> 1 === i) ? '' : `<h2 style="grid-area:${i < 2 ? 1 : 3}/${i % 2 * 2 + 1}/auto/span 2">${maj(s.nom)}</h2>`).join('')}${a.faits.slice(0, 8).map(f => etape(c, a.an, f)).join('')}</div>
      <div class="chbas"><p>${fr(texteFin(a))}</p>${a.armes.map(x => `<figure>${armeSvg(x)}<figcaption>${esc(nomPrise(x))}</figcaption></figure>`).join('')}</div></section>
    <i class="chb g"></i><i class="chb d"></i>${av ? FL('avant', k - 1, av.an, 'M27 7 9 34l18 27') : ''}${ap ? FL('apres', k + 1, ap.an, 'M7 7l18 27L7 61') : ''}</div>`;
}
/** Pose les estampes gardées ; une image perdue laisse la place à la gravure du lieu. */
export function poserImages(el: HTMLElement): Promise<unknown> {
  return Promise.all([...el.querySelectorAll<HTMLCanvasElement>('canvas[data-cle]')].map(async cv => {
    const b = await lire(cv.dataset.cle!), im = b && await createImageBitmap(b).catch(() => null);
    if (im) { cv.getContext('2d')!.drawImage(im, 0, 0, L, H); cv.classList.add('la'); } else { const i = new Image(); i.src = cv.dataset.sinon!; i.alt = ''; cv.replaceWith(i); }
  }));
}
/** « La chronique de 1538 » : lien discret pour relire la dernière année écrite. */
export const lienChronique = (c: Campaign) => { const a = c.chroniques?.at(-1); return a ? `<button class="chlien" data-act="chronique">La chronique de ${a.an}</button>` : ''; };
