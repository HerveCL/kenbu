/* Kenbu – le clan de dix-huit hommes à l'écran (version 0.5, choix A « L'armée, puis Mikawa » d'Hervé, 31/12/2026) ; règles dans engine/maison.ts.
 * Toutes ces pages reprennent la page standard (fiche.ts). Ici : les signes de tout le clan (plein : en marche ; contour : à Mikawa ; croix : mort), le village dans le bandeau de la carte,
 * le premier départ et l'attaque de Mikawa. Textes du premier départ et de l'attaque : brouillons de Claude, à faire accepter par Hervé avant la mise en ligne. */
import './maison.css';
import * as S from '../engine/board';
import type { ClanEntry } from '../engine/board';
import * as C from '../engine/campaign';
import type { Campaign, Member } from '../engine/campaign';
import * as M from '../engine/maison';
import { disponibles, partants } from '../engine/annees';
import { anReel } from '../engine/chronique';
import { batailles, caseHomme, deuxVolets, enTete, fiche, groupe, type Homme } from './fiche';
import { esc, parRang } from './hommes';
import { chevIcon, troupeIcon } from './pictos';

export const TROUPES: S.UnitType[] = ['roi', 'cavalier', 'hatamoto', 'monomi', 'soldat'];
export const MAISON = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12 12 4l9.5 8M5.5 10v10h13V10M10 20v-6h4v6"/></svg>';
/** Un homme : plein, il marche avec l'armée ; en contour, il est à Mikawa. */
export const homme = (marche: boolean) => `<svg class="pt ${marche ? 'ma' : 'mk'}" viewBox="0 0 14 18" width="15" height="19" aria-hidden="true"><path d="M7 1.2a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8ZM1.2 16.8c0-4.6 2.3-6.8 5.8-6.8s5.8 2.2 5.8 6.8Z"/></svg>`;
const MORT = '<b class="pt mo" aria-hidden="true">†</b>';
const pluriel = (n: number, un: string, des: string) => (n > 1 ? `${n} ${des}` : `${n} ${un}`);
const LETTRES = ['Aucun', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze', 'Seize', 'Dix-sept', 'Dix-huit'];
export const lettres = (n: number) => LETTRES[n] ?? String(n);
/** Titres des groupes, avec le signe qui sert aussi en haut de la page. */
export const titreMarche = (mot = 'En marche') => `<span>${homme(true)} ${mot}</span>`;
export const titreMikawa = (mot = 'À Mikawa') => `<span>${homme(false)} ${mot}</span>`;
export const levee = (n: number, sur: number, mot = 'Levée') => `<span class="hlev">${chevIcon(14)}${mot} : <b>${n} sur ${sur}</b></span>`;

/** Tout le clan d'un regard : un signe par homme, rangés par troupe. Un homme promu compte dans sa nouvelle troupe ; un homme de passage n'est pas du clan ; un vétéran parti n'a plus de signe. */
export function ensemble(c: Campaign): string {
  const part = c.hiver ? partants(c) : c.clan, ici = part.filter(m => !m.passage), la = c.hiver ? disponibles(c).filter(m => !part.includes(m)) : M.auVillage(c), loin = M.absents(c), morts = c.memorial.filter(d => !d.passage), partis = (c.retires || []).filter(d => !d.passage);
  return `<div class="ens">${TROUPES.map(t => { const [a, b, l, d, p] = [ici, la, loin, morts, partis].map(x => (x as { type: S.UnitType }[]).filter(m => m.type === t).length);
    const dit = [`${a} ${c.hiver ? 'au départ' : 'en marche'}`, `${b} à Mikawa`, l ? pluriel(l, 'retenu ailleurs', 'retenus ailleurs') : '', d ? pluriel(d, 'mort', 'morts') : '', p ? `${p} parti${p > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    return `<span title="${S.TYPES[t].name} : ${dit}" role="img" aria-label="${S.TYPES[t].name} : ${dit}">${troupeIcon(t, 24)}${homme(true).repeat(a)}${homme(false).repeat(b + l)}${MORT.repeat(d)}</span>`; }).join('')}</div>`;
}
/** Sur la carte : le village à côté des hommes en marche, un compte par troupe ; un clic ouvre la page des hommes. */
export function bandeMikawa(c: Campaign): string {
  if (!c.maison) return ''; const l = M.auVillage(c);
  return `<button class="cbmik" data-act="carnet" data-o="hommes" title="${pluriel(l.length, 'homme', 'hommes')} à Mikawa. Un clic : le carnet"><i>À Mikawa</i><span>${TROUPES.map(t => { const n = l.filter(m => m.type === t).length; return `<span title="${S.TYPES[t].name}"${n ? '' : ' class="nul"'}>${troupeIcon(t, 26)}<b>${n}</b></span>`; }).join('')}</span></button>`;
}

// ---------- le premier départ ----------
/** `tous` : les dix-huit, `partent` : ceux qui marchent ; `f` : la fiche de l'homme montré ; `pied` : les boutons du bas. */
export function premierDepart(o: { tous: ClanEntry[]; partent: ClanEntry[]; vu: ClanEntry; fiche: string; boutons: string; manque: string }): string {
  const cout = o.partent.reduce((n, e) => n + S.TYPES[e.type].cost, 0), libre = C.capFor(0) - cout, l = parRang(o.tous as Member[]) as unknown as ClanEntry[];
  const la = l.filter(e => !o.partent.includes(e)), ici = l.filter(e => o.partent.includes(e));
  const tuile = (e: ClanEntry) => { const i = o.tous.indexOf(e), part = o.partent.includes(e), cher = !part && S.TYPES[e.type].cost > libre;
    return caseHomme(e as Homme, { cle: String(i), attrs: cher ? '' : `data-part="${i}" aria-pressed="${part}"`, vu: e === o.vu, pale: cher, dit: cher ? 'La levée ne suffit pas pour lui' : part ? 'Un clic : il reste à Mikawa' : 'Un clic : il part avec l\'armée' }); };
  const n = ici.length, r = la.length;
  return `<div class="deux serre mdepart">${enTete({ avant: `Printemps ${anReel({ annee: 1 } as Campaign)}, Mikawa`, titre: 'Qui part avec l\'armée ?', dit: 'Ton clan compte dix-huit hommes pour quatre ans. Un mort n\'est pas remplacé.' })}
    ${deuxVolets(groupe(ici.map(tuile), 5, { titre: titreMarche('Partent au printemps'), note: levee(cout, C.capFor(0)), cls: 'clair', vide: 'Personne encore.' }) + groupe(la.map(tuile), 4, { titre: titreMikawa('Restent à Mikawa'), note: pluriel(r, 'homme', 'hommes'), cls: 'petit' }), o.fiche)}
    <div class="cbas"><div class="csort" aria-live="polite"><p><b>${o.manque || `${lettres(n)} homme${n > 1 ? 's' : ''} ${n > 1 ? 'partent' : 'part'}, ${lettres(r).toLowerCase()} restent.`}</b></p><p>Ceux du village le défendent, et tu peux les faire venir entre deux batailles.</p></div><span class="fb">${o.boutons}</span></div></div>`;
}

// ---------- l'attaque de Mikawa ----------
/** Un mot par homme qu'on ne peut pas choisir : la même raison pour tous ceux qui ne peuvent pas défendre. */
export function attaqueHtml(c: Campaign, choix: number[]): string {
  const l = parRang(M.auVillage(c)), ch = l.filter(m => choix.includes(m.cid)), n = M.leveeDefense(ch), noms = ch.map(m => esc(m.name));
  const tuile = (m: Member) => { const on = choix.includes(m.cid), non = on ? '' : M.empecheDefendre(ch, m);
    return caseHomme(m, { cle: String(m.cid), attrs: non ? '' : `data-act="defenseur" data-cid="${m.cid}" aria-pressed="${on}"`, on, pale: !!non, dit: esc(non) }); };
  const qui = !ch.length ? 'Personne ne défend encore le village.' : ch.length === 1 ? `${noms[0]} défend seul le village.` : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]} défendent le village.`;
  return `<div class="deux mattaque${l.length > 10 ? ' serre' : ''}">${enTete({ avant: `Automne ${anReel(c)}, Mikawa`, titre: 'Des pillards marchent sur Mikawa', dit: 'Ton armée est trop loin pour rentrer. Choisis qui défend le village, trois hommes au plus.' })}
    ${deuxVolets(groupe(l.map(tuile), 5, { titre: titreMikawa(), note: levee(n, M.ATTAQUE.levee, 'Levée défensive') }), ficheDefense(ch[0] || l[0]))}
    <div class="cbas"><div class="csort" aria-live="polite"><p><b>${qui}</b></p><p>Si ses défenseurs perdent, le village perd ${M.ATTAQUE.koku} koku.</p></div><span class="fb">${ch.length ? '<button class="btn main" data-act="defendre">Défendre Mikawa</button>' : ''}</span></div></div>`;
}
export const ficheDefense = (m: Member) => fiche(m, { cle: String(m.cid), situation: 'À Mikawa<br>' + batailles(m.batailles) });
