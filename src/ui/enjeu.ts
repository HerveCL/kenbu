/* Kenbu – « La chronique du clan » dans le carnet (essai validé par Hervé, 29/12/2026) : deux sous-parties, « L'enjeu » (pourquoi on se bat, et tout ce qui s'est passé
 * dans l'année, sur une seule page) et « Les batailles » (la carte de l'année, chronique.ts). L'année se choisit à droite et change les deux.
 * Le document dessiné à gauche dépend de l'année : l'acte des douze clans la première ; les autres années auront le leur avec leur histoire. Les faits sont dans src/engine/chronique.ts. */
import { type Chronique, enCours, evenements } from '../engine/chronique';
import type { Campaign } from '../engine/campaign';
import { ASSEZ } from '../engine/recit';
import { siteDe } from '../engine/sites';
import { estOrdre } from '../engine/ordre';
import { loi } from './ordre';
import { revoir } from '../engine/moments';
import { corpsChronique } from './chronique';
import { jaugeRenommee, renomTexte } from './affaires';
import { ACTE, SIGNES, acte, nb, relireHtml } from './recit';

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const fr = (s: string) => esc(s.replace(/ ([;:?!»])/g, '\u00a0$1'));
export type Sous = 'enjeu' | 'batailles';
/** Les années qu'on peut relire : celles qui sont closes, puis celle qu'on joue. */
export const annees = (c: Campaign): Chronique[] => [...(c.chroniques || []), ...(c.hiver || c.status !== 'en_cours' ? [] : [enCours(c)])];
const signes = (a: Chronique) => !!a.moments?.some(m => m.scene === 'sceaux');
const compte = (n: number) => `${n} signature${n > 1 ? 's' : ''} retirée${n > 1 ? 's' : ''} sur 12.`;
/** Où en est l'acte : gardé par l'un des douze, puis au fort d'Ōmi, puis rendu (accord d'Hervé, 30/12/2026). */
const rendu = (a: Chronique) => !!a.moments?.some(m => m.scene === 'remis');
const gardien = (a: Chronique) => (rendu(a) ? 'Son gardien l\'a rendu : les douze signatures ne valent plus rien.' : `${a.moments?.some(m => m.scene === 'ami') ? 'Il est gardé au fort d\'Ōmi, chez les Kurogane.' : 'L\'un des douze le garde.'} S'il est rendu, l'accusation tombe pour tous.`);
const promesse = (n: number, fini: boolean) => (fini ? (n >= ASSEZ ? 'Le dernier ennemi avait moins d\'hommes.' : '') : n >= ASSEZ ? 'Le dernier ennemi aura moins d\'hommes.' : `À ${nb(ASSEZ)}, le dernier ennemi aura moins d'hommes.`);

export interface Vue { sous: Sous; /** année choisie */ k: number; /** l'acte en grand */ acte: boolean; /** page d'histoire rouverte */ relire: number | null }
export function chroniqueCarnet(c: Campaign, v: Vue): string {
  const l = annees(c), a = l[Math.min(v.k, l.length - 1)], joue = (x: Chronique) => x === l.at(-1) && !c.hiver && c.status === 'en_cours';
  if (!a) return '<p>Rien encore.</p>';
  if (v.relire !== null && a.moments?.[v.relire]?.vue) return relire(c, a, v.relire);
  const nom = (x: Chronique) => `${x.an}${joue(x) ? ', en cours' : ''}`;
  const sous = ([['enjeu', 'L\'enjeu'], ['batailles', 'Les batailles']] as const).map(([k, n]) => `<button data-act="sous" data-s="${k}"${k === v.sous ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${n}</button>`).join('');
  const ans = l.length > 1 ? l.map((x, i) => `<button data-act="chroAn" data-k="${i}"${x === a ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${nom(x)}</button>`).join('') : `<span>${nom(a)}</span>`;
  return `<div class="lvsous">${sous}${jaugeRenommee(c)}<div class="lvan">${ans}</div></div>${v.sous === 'batailles' ? corpsChronique(c, a) : v.acte && signes(a) ? pageActe(a, joue(a)) : enjeu(a, joue(a))}`;
}
function enjeu(a: Chronique, joue: boolean): string {
  const s = signes(a), l = evenements(a.faits.slice(0, 8), a.moments || [], s), n = a.retirees?.length || 0, lieu = siteDe(a.faits.find(f => f.kind === 'chateau')?.province ?? a.but), ordre = !s && !!a.moments?.some(m => estOrdre(m.scene));
  const ev = l.map(e => `<div class="lvev">${e.issue ? `<i title="${e.issue === 'victoire' ? 'Victoire' : 'Défaite'}">${e.issue === 'victoire' ? '勝' : '敗'}</i>` : '<i class="pt"></i>'}${e.page === undefined ? `<b>${esc(e.titre)}</b>` : `<button data-act="relire" data-i="${e.page}" title="Relire cette page">${esc(e.titre)}</button>`}${e.renom ? `<small>${renomTexte(e.renom)}</small>` : ''}<p>${fr(e.texte)}</p></div>`);
  if (!joue) ev.push(`<div class="lvev"><i class="pt"></i><b>${a.gagnee ? 'Année gagnée' : 'Année perdue'}</b><p>${a.gagnee ? `${lieu.le.charAt(0).toUpperCase()}${lieu.le.slice(1)} est ${lieu.feminin ? 'prise' : 'pris'}.` : 'Le clan rentre à Mikawa.'}</p></div>`);
  if (!ev.length) return '<div class="lvenj seul"><p>L\'année commence. Rien n\'est encore écrit.</p></div>';
  const deux = (s || ordre) && ev.length > 9, m = Math.ceil(ev.length / 2), col = (x: string[]) => `<div class="lvliste">${x.join('')}</div>`;
  if (!s && !ordre) return ev.length > 9 ? `<div class="lvenj deux sans">${col(ev.slice(0, m))}${col(ev.slice(m))}</div>` : `<div class="lvenj seul">${col(ev)}</div>`;
  const fig = ordre ? `<figure>${loi()}<figcaption><h2>La loi des Mitsuboshi</h2><p>Aucun impôt ne peut être pris s'il n'a pas été annoncé dans les villages. Leur seigneur y obéit comme les paysans.</p></figcaption></figure>` : `<figure>${acte(rendu(a) ? SIGNES.map(([k]) => k) : a.retirees || [])}<figcaption><h2>L'acte des douze clans</h2><p>${fr(gardien(a))}</p>${rendu(a) ? '' : `<p>${compte(n)}</p>`}${promesse(n, !joue) ? `<p>${promesse(n, !joue)}</p>` : ''}<button class="lvlien" data-act="acte">Voir qui a signé</button></figcaption></figure>`;
  return `<div class="lvenj${deux ? ' deux' : ''}">${fig}${deux ? col(ev.slice(0, m)) + col(ev.slice(m)) : col(ev)}</div>`;
}
/** L'acte en grand : qui a retiré sa signature, qui la garde, qui n'a pas encore été rencontré. */
function pageActe(a: Chronique, joue: boolean): string {
  const r = a.retirees || [], vus = [...new Set(a.faits.filter(f => f.won !== undefined).map(f => f.clan || ''))].filter(Boolean).filter(k => !r.includes(k)), reste = SIGNES.map(([k]) => k).filter(k => !r.includes(k) && !vus.includes(k));
  const bloc = (t: string, l: string[], vide = '') => (l.length || vide ? `<h2>${t}</h2><p>${l.join(', ') || vide}</p>` : '');
  return `<div class="lvacte"><figure>${acte(rendu(a) ? SIGNES.map(([k]) => k) : r)}</figure><div><p>${fr(ACTE)}</p><p>${fr(gardien(a))}</p>${bloc(`A retiré sa signature : ${r.length} sur 12`.replace(/^A retiré/, r.length > 1 ? 'Ont retiré' : 'A retiré').replace('sa signature', r.length > 1 ? 'leur signature' : 'sa signature'), r, 'Aucun clan pour l\'instant')}${bloc(rendu(a) ? 'Rencontrés, ils l\'avaient gardée' : 'Rencontrés, ils la gardent', vus)}${bloc(joue ? 'Pas encore rencontrés' : 'Jamais rencontrés', reste)}
    ${joue ? `<p class="rnote">${r.length >= ASSEZ ? 'Le dernier ennemi aura moins d\'hommes.' : `À ${nb(ASSEZ)} signatures retirées, le dernier ennemi aura moins d'hommes.`}</p>` : ''}<button class="lvlien" data-act="acteFermer">Retour à l'enjeu</button></div></div>`;
}
/** Une page d'histoire rouverte, telle qu'elle était ; les flèches passent aux autres pages de l'année. */
function relire(c: Campaign, a: Chronique, i: number): string {
  const m = a.moments!, vues = m.map((x, j) => (x.vue ? j : -1)).filter(j => j >= 0), p = vues.indexOf(i);
  return relireHtml(revoir(c, m[i], a.an), m[i].scene, m[i].vue!.province, vues[p - 1], vues[p + 1]);
}
