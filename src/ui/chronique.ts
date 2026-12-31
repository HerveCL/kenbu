/* Kenbu – « Chronique de l'année 1538 » : une seule page pour toute l'année, montée en rouleau (Hervé, 26/12/2026), qui s'ouvre seul depuis le milieu ; un clic le montre entier.
 * « La carte de l'année » (choix B d'Hervé, 28/12/2026) : à gauche la route suivie, numérotée ; à droite les huit étapes, l'estampe du coup décisif (estampes.ts) et deux lignes ;
 * en bas ce que chaque homme est devenu, et les armes gagnées. Rien à décider : « Fermer » seulement. Les faits et les titres sont dans src/engine/chronique.ts. */
import './chronique.css';
import { type Chronique, type Fait, type Homme, cleImage, mortsDe, resume, texteFait, texteFin, titres } from '../engine/chronique';
import type { Campaign, NodeKind } from '../engine/campaign';
import type { Arme } from '../engine/armesClan';
import { mot, nomArme } from './armesTexte';
import { type Tache, MH, MW, POS, graver, imgCarte, loadImg, route, tracer } from './carteEncre';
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
const GRAVURE: Record<NodeKind, string> = { bataille: imgBataille, elite: imgFort, chateau: imgFort, village: imgVillage, sanctuaire: imgSanctuaire, rencontre: imgVillage };
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));

export const titre = (an: number) => `Chronique de l'année ${an}`;
/** « Le katana de Goro », « Le nodachi pris en Kōzuke » ; le surnom d'abord, s'il y en a un. */
export function nomPrise(a: Arme): string { const f = a.porteurs.at(-1)?.fin; return !a.surnom && f?.quoi === 'pris' && f.province ? `Le ${mot(a)} pris en ${f.province}` : a.porteurs.length || a.surnom ? nomArme(a) : `Le ${mot(a)} du fort d'Ōmi`; }

/** Une étape : son numéro sur la carte, l'image, ce qui s'est passé et contre qui. La phrase de Kamon ne vient qu'au survol. */
function etape(c: Campaign, an: number, f: Fait, i: number): string {
  const [quoi, qui] = titres(f), t = texteFait(f);
  return `<article class="chc"${t ? ` title="${fr(t)}"` : ''}><div class="chim">${f.image ? `<canvas width="${L}" height="${H}" data-cle="${esc(cleImage(c, an, f.step))}" data-sinon="${GRAVURE[f.kind]}" aria-hidden="true"></canvas>` : `<img src="${GRAVURE[f.kind]}" alt="">`}</div>
    <div class="chtx"><h3>${i + 1}. ${esc(quoi)}</h3><p>${esc(qui)}</p></div></article>`;
}
/** Part de la carte à montrer : la route de l'année, avec de la marge pour les noms ; jamais trop près quand la marche a été courte. */
export function cadre(faits: { province: string }[]): { x: number; y: number; w: number; h: number } {
  const pts = [...faits.map(f => POS[f.province]), ...faits.slice(1).flatMap((f, i) => route(faits[i].province, f.province))], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const axe = (l: number[], avant: number, apres: number, min: number, max: number) => { let a = Math.min(...l) - avant, b = Math.max(...l) + apres; if (b - a < min) { const m = (a + b) / 2; a = m - min / 2; b = m + min / 2; } a = Math.max(0, Math.min(a, max - (b - a))); return [a, Math.min(max, b) - a]; };
  const [x, w] = axe(xs, 90, 95, 520, MW), [y, h] = axe(ys, 85, 95, 330, MH); return { x, y, w, h };
}
/** Les tronçons de la route ; un chemin déjà pris n'est pas retracé, ses points se mêlaient à ceux du premier passage. */
export function chemins(faits: { province: string }[]): [number, number][][] {
  const vus: [number, number][] = [], out: [number, number][][] = [];
  faits.slice(1).forEach((f, i) => {
    const r = route(faits[i].province, f.province), neuf = r.map(([x, y]) => !vus.some(([a, b]) => Math.hypot(a - x, b - y) < 9)); let l: [number, number][] = [];
    r.forEach((p, j) => { if (neuf[j] || neuf[j + 1] || neuf[j - 1]) l.push(p); else { if (l.length > 1) out.push(l); l = []; } }); if (l.length > 1) out.push(l);
    vus.push(...r);
  });
  return out;
}
/** La carte de l'année (choix B d'Hervé, 28/12/2026) : la route suivie, un numéro et un sceau par étape, le nom de la province dessous. */
function carte(faits: Fait[]): string {
  const v = cadre(faits), pc = (n: number) => n.toFixed(2) + '%', d = chemins(faits).map(l => tracer(l.map(([x, y]) => [x - v.x, y - v.y]))).join('');
  return `<div class="chcarte"><div class="chplan" style="--r:${(v.w / v.h).toFixed(4)}"><canvas data-carte="${[v.x, v.y, v.w, v.h].map(Math.round).join()}" aria-hidden="true"></canvas><svg viewBox="0 0 ${v.w.toFixed(1)} ${v.h.toFixed(1)}" aria-hidden="true"><path d="${d}"/></svg>${faits.map((f, i) => { const [x, y] = POS[f.province];
    return `<div class="chlieu" style="left:${pc((x - v.x) / v.w * 100)};top:${pc((y - v.y) / v.h * 100)}"><span><i>${i + 1}</i>${f.won === undefined ? '' : `<img src="${f.won ? imgVictoire : imgDefaite}" alt="${f.won ? 'Victoire' : 'Défaite'}">`}</span><b>${esc(f.province)}</b></div>`; }).join('')}</div></div>`;
}
const pl = (n: number, un: string, des: string) => (n > 1 ? des : un);
/** Ce que chaque homme parti est devenu, en portraits. Les otages rentrent avec l'hiver, juste après cette page ; si la partie s'arrête là, ils sont encore chez l'autre. */
function hommes(c: Campaign, a: Chronique, carnet = false): string {
  const b = a.hommes, morts = mortsDe(a), finie = c.status !== 'en_cours' && a === c.chroniques!.at(-1), n = morts.length + (b ? b.rentres.length + b.blesses.length + b.otages.length + (b.gardes?.length || 0) : 0);
  const groupe = (cls: string, nom: string, l: Homme[]) => (l.length ? `<div class="chg ${cls}"><b>${nom}</b><div>${l.map(m => `<span title="${esc(m.name)}${cls ? `, mort en ${esc(m.province)}` : ''}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 66, false, true)}<em>${cls ? '† ' : ''}${esc(m.name)}</em>${cls && carnet ? `<small>${m.province ? 'en ' + esc(m.province) : ''}</small>` : ''}</span>`).join('')}</div></div>` : '');
  return `<div class="chh${n > 9 ? ' serre' : ''}">${b ? groupe('', pl(b.rentres.length, 'Rentré avec l\'armée', 'Rentrés avec l\'armée'), b.rentres) + groupe('', pl(b.blesses.length, 'Blessé, rentré plus tôt', 'Blessés, rentrés plus tôt'), b.blesses)
    + groupe('', finie ? pl(b.otages.length, 'Encore otage', 'Encore otages') : pl(b.otages.length, 'Otage, libéré cet hiver', 'Otages, libérés cet hiver'), b.otages) + groupe('', finie ? 'Encore en garde au village' : 'En garde au village, de retour cet hiver', b.gardes || []) : ''}${groupe('mort', pl(morts.length, 'Mort', 'Morts') + (carnet ? ' cette année' : ''), morts) || (b && !carnet ? '' : '<p>Aucun mort cette année.</p>')}</div>`;
}
const FL = (cls: string, k: number, an: number, d: string) => `<button class="hfl ${cls}" data-act="chroAn" data-k="${k}" aria-label="Année ${an}"><svg viewBox="0 0 34 68"><path d="${d}"/></svg></button>`;
export function chroniqueHtml(c: Campaign, k: number, ouvre: boolean): string {
  const l = c.chroniques!, a = l[k], av = l[k - 1], ap = l[k + 1], faits = a.faits.slice(0, 8);
  return `<div class="chro${ouvre ? ' ouvre' : ''}${l.length > 1 ? ' plus' : ''}"><div class="chombre"></div>
    <section class="chfeuille" aria-label="${titre(a.an)}${a.hommes ? '. ' + resume(a).join(' ') : ''}"><div class="chhaut"><h1>${titre(a.an)}</h1><p>${fr(texteFin(a))}</p><button class="chfermer" data-act="chroFermer">Fermer</button></div>
      <div class="chcorps">${faits.length ? carte(faits) : ''}<div class="chgr">${faits.map((f, i) => etape(c, a.an, f, i)).join('')}</div></div>
      <div class="chbas">${hommes(c, a)}${armesHtml(a)}</div></section>
    <i class="chb g"></i><i class="chb d"></i>${av ? FL('avant', k - 1, av.an, 'M27 7 9 34l18 27') : ''}${ap ? FL('apres', k + 1, ap.an, 'M7 7l18 27L7 61') : ''}</div>`;
}
const armesHtml = (a: Chronique) => a.armes.map(x => `<figure>${armeSvg(x)}<figcaption>${esc(nomPrise(x))}</figcaption></figure>`).join('');
/** « Les batailles », dans le carnet : la même page sans son rouleau (Hervé, 29/12/2026) ; pour l'année en cours aussi. */
export function corpsChronique(c: Campaign, a: Chronique): string {
  const faits = a.faits.slice(0, 8);
  return `<div class="chro dans">${faits.length ? `<div class="chcorps">${carte(faits)}<div class="chgr">${faits.map((f, i) => etape(c, a.an, f, i)).join('')}</div></div>` : '<p class="chrien">Aucune bataille encore cette année.</p>'}<div class="chbas">${hommes(c, a, true)}${armesHtml(a)}</div></div>`;
}
/** La gravure, seulement autour de la route de l'année. */
async function peindreCarte(cv: HTMLCanvasElement, seed: number) {
  const [x, y, w, h] = cv.dataset.carte!.split(',').map(Number), im = await loadImg(imgCarte), k = 2; cv.width = w * k; cv.height = h * k;
  const g = cv.getContext('2d')!; g.setTransform(k, 0, 0, k, -x * k, -y * k);
  const l = [...cv.parentElement!.querySelectorAll('.chlieu b')].map(b => b.textContent!), taches: Tache[] = l.map(p => [...POS[p], 100, 1]);
  l.slice(1).forEach((p, i) => route(l[i], p).forEach(([a, b], j) => { if (j % 2 === 0) taches.push([a, b, 40, 0.9]); }));
  graver(g, im, taches, seed); cv.classList.add('la');
}
/** Pose la carte et les estampes gardées ; une image perdue laisse la place à la gravure du lieu. */
export function poserImages(el: HTMLElement, seed = 1): Promise<unknown> {
  const plan = el.querySelector<HTMLCanvasElement>('canvas[data-carte]');
  return Promise.all([plan && peindreCarte(plan, seed), ...[...el.querySelectorAll<HTMLCanvasElement>('canvas[data-cle]')].map(async cv => {
    const b = await lire(cv.dataset.cle!), im = b && await createImageBitmap(b).catch(() => null);
    if (im) { cv.getContext('2d')!.drawImage(im, 0, 0, L, H); cv.classList.add('la'); } else { const i = new Image(); i.src = cv.dataset.sinon!; i.alt = ''; cv.replaceWith(i); }
  })]);
}
/** « La chronique de 1538 » : lien discret pour relire la dernière année écrite. */
export const lienChronique = (c: Campaign) => { const a = c.chroniques?.at(-1); return a ? `<button class="chlien" data-act="chronique">La chronique de ${a.an}</button>` : ''; };
