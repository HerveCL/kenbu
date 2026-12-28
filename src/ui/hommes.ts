/* Kenbu – les hommes du clan (Hervé, 27/12/2026 : « pouvoir visualiser les hommes du clan systématiquement afin de s'y attacher ») :
 * la bande du bas sur les pages du carnet, comptée par troupe, et la page « Les hommes du clan », ouverte depuis la carte, le camp et le carnet.
 * Comme le râtelier (armes.ts) : à gauche tous les hommes, à droite celui qu'on choisit. Rien ne s'y décide. campagne.ts reçoit les clics (`data-act`). */
import './hommes.css';
import * as A from '../engine/annees';
import * as S from '../engine/board';
import type { Campaign, Member } from '../engine/campaign';
import { caracteristiques, vie } from '../engine/gains';
import { personnage } from '../engine/personnages';
import type { Arme } from '../engine/armesClan';
import { laisse } from './armes';
import { courte, nomArme } from './armesTexte';
import { ABREGE } from './bandeau';
import { armeSvg } from './dessinArmes';
import { rankIcon, troupeIcon } from './pictos';
import { portraitHtml } from './portraits';

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
export const por = (m: { type: S.UnitType; portrait?: number; name: string }, cls = '', plus = '') => `<span class="hpor ${cls}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 120, false, true)}${plus}</span>`;
/** Étoiles gagnées seulement, leur titre au survol ; rien sans étoile (Hervé, 27/12/2026). */
export const etoiles = (xp: number) => { const n = S.level(xp) - 1; return n ? `<span class="et" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''}, ${S.TITRES[n][0]}" title="${S.TITRES[n][0]}">${'<i>★</i>'.repeat(n)}</span>` : ''; };
/** Titre d'un guerrier sur sa propre ligne : le mot français, le mot japonais en petit, puis ses étoiles ; rien sans étoile. */
export const titre = (xp: number) => { const [fr, jp] = S.TITRES[S.level(xp) - 1]; return fr ? `<span class="titre" title="${fr} (${jp})"><b>${fr}</b><small>${jp}</small>${etoiles(xp)}</span>` : ''; };
export const rang = (m: { type: S.UnitType; xp?: number }) => `<span class="hrang">${rankIcon(m.type, 14)}${S.TYPES[m.type].name}${etoiles(m.xp || 0)}</span>`;
/** Le même rang quand les hommes sont nombreux : le sigle de la troupe à la place de son nom, qui vient au survol. */
export const rangSerre = (m: { type: S.UnitType; xp?: number }) => `<span class="hrang" title="${S.TYPES[m.type].name}">${rankIcon(m.type, 14)}${troupeIcon(m.type, 17)}${etoiles(m.xp || 0)}</span>`;
/** Plaies qui restent, une goutte vermillon et des mots. */
const PLAIE: Record<S.WoundKey, string> = { bras: 'Bras, ATT −1', jambe: 'Jambe, MVT −1', cotes: 'Côtes, PV −2', oeil: 'Œil, INI −1', cicatrice: 'Cicatrice', convalescence: 'Convalescent, PV −1' };
/** Blessures à écrire, une par ligne : les convalescences n'en font qu'une, avec leur total. */
export const conval = (m: Member) => m.wounds.filter(w => w === 'convalescence').length;
export const mots = (m: Member) => { const n = conval(m); return [...m.wounds.filter(w => w !== 'convalescence').map(w => ({ w, mot: PLAIE[w] })), ...(n ? [{ w: 'convalescence' as const, mot: `Convalescent, PV −${n}` }] : [])]; };
/** Les plaies sur une seule ligne, chiffres seuls, là où les hommes sont nombreux ; les mots entiers au survol. Une cicatrice n'enlève rien : au survol seulement. */
export const plaiesCourtes = (m: Member) => { const tout = mots(m), l = tout.filter(x => x.w !== 'cicatrice'); return l.length ? `<span class="hplaie${l.every(x => x.w === 'convalescence') ? ' conv' : ''}" title="${tout.map(x => x.mot).join(' ; ')}">${l.map(x => x.mot.split(', ')[1]).join(', ')}</span>` : ''; };
export const plaies = (m: Member) => mots(m).map(({ w, mot }) => `<span class="hplaie${w === 'cicatrice' ? ' cic' : w === 'convalescence' ? ' conv' : ''}">${mot}</span>`).join('');
/** La vie d'un homme, telle que la galerie la raconte. */
export const histoire = (m: { type: S.UnitType; portrait: number }) => personnage(0, m.type, m.portrait).histoire;

/** Du plus haut rang au plus bas, puis du plus aguerri au plus jeune. */
export const parRang = (l: Member[]) => [...l].sort((a, b) => S.TYPES[b.type].cost - S.TYPES[a.type].cost || S.TYPE_KEYS.indexOf(a.type) - S.TYPE_KEYS.indexOf(b.type) || b.xp - a.xp);
/** Combien d'hommes de cette troupe : le chiffre d'abord, « 0 » compris, pour voir ce qui manque. */
const compte = (t: S.UnitType, n: number) => `<span class="hmcompte${n ? '' : ' zero'}">${rankIcon(t, 14)}<b>${n}</b>${S.TYPES[t].name}</span>`;
const TROUPES = [...S.TYPE_KEYS].sort((a, b) => S.TYPES[b].cost - S.TYPES[a].cost);
const total = (n: number) => `${n} homme${n > 1 ? 's' : ''}`;

/** Bande du bas des pages « Les morts » et « Les adieux » : chaque homme avec son visage, sous le compte de sa troupe ; celui dont on parle en sépia plein.
 * `don` : l'arme d'un mort à transmettre. C'est alors dans la bande qu'on choisit qui la reçoit : les mêmes hommes ne sont jamais montrés deux fois sur la page. */
export function bandeClan(c: Campaign, lui?: number, don?: Arme): string {
  const l = parRang(A.disponibles(c)), pour = don ? A.confieeA(c, don.id) : null, recoit = don && l.find(m => m.cid === pour);
  const tete = don ? `<div class="hmdon"><h2>À qui la confier ?</h2><button class="argarde${pour === null ? ' on' : ''}" data-act="confier" data-arme="${don.id}" aria-pressed="${pour === null}">La garder au râtelier</button></div>` : `<h2>Ton clan<small>${total(l.length)}</small></h2>`;
  const homme = (m: Member) => { if (!don) return `<button class="hmtete${m.cid === lui ? ' on' : ''}" data-act="hommes" data-cid="${m.cid}" title="${esc(m.name)} : le voir de près">${por(m)}<b>${esc(m.name)}</b>${etoiles(m.xp)}</button>`;
    const x = A.armeDe(c, m)?.id === don.id ? m.arme : A.armeDe(c, m); return `<button class="hmtete${m === recoit ? ' on' : ''}" data-act="confier" data-arme="${don.id}" data-cid="${m.cid}" aria-pressed="${m === recoit}" title="${esc(laisse(c, don, m))}">${por(m)}<b>${esc(m.name)}</b><small>${S.WEAPONS[x?.type || m.weapon].name}</small></button>`; };
  return `<section class="hmbande${l.length > 7 ? ' foule' : ''}" aria-label="Ton clan : ${total(l.length)}">${tete}${TROUPES.map(t => { const g = l.filter(m => m.type === t);
    return `<div class="hmtroupe${g.length ? '' : ' zero'}">${compte(t, g.length)}<div>${g.map(homme).join('')}</div></div>`; }).join('')}</section>`;
}
/** L'homme qui part est-il le seul de sa troupe ? */
export const dernier = (c: Campaign, m: Member) => (A.hommes(c).filter(x => x.type === m.type).length < 2 ? `C'est ton seul ${S.TYPES[m.type].name.toLowerCase()}.` : '');

/** Les hommes de la page, dans l'ordre où on les feuillette : ceux qui marchent, les otages, puis ceux qui sont au village. */
const otages = (c: Campaign) => parRang((c.village || []).filter(m => m.otage)), auVillage = (c: Campaign) => parRang((c.village || []).filter(m => !m.otage));
export const lesHommes = (c: Campaign) => (c.hiver ? parRang(A.disponibles(c)) : [...parRang(c.clan), ...otages(c), ...auVillage(c)]);
export function hommesHtml(c: Campaign, sel: number | null): string {
  const tous = lesHommes(c), m = tous.find(x => x.cid === sel) || tous[0], retenus = c.hiver ? [] : otages(c), village = c.hiver ? [] : auVillage(c), devant = tous.filter(x => !retenus.includes(x) && !village.includes(x));
  const groupe = (titre: string, l: Member[], note = '') => (l.length ? `${titre ? `<h2>${titre}${note ? `<small>${note}</small>` : ''}</h2>` : ''}<div class="hparmi" role="radiogroup" aria-label="${titre || 'Les hommes du clan'}">${l.map(x => `<button class="${x === m ? 'on' : ''}" data-act="homme" data-cid="${x.cid}" role="radio" aria-checked="${x === m}">${por(x)}<b>${esc(x.name)}</b>${rang(x)}</button>`).join('')}</div>` : '');
  const haut = `<div class="arhaut"><h1>Les hommes du clan</h1><button class="btn" data-act="hommesFermer">Fermer</button></div>`;
  if (!m) return `<div class="hmpage">${haut}<p class="hmvide">Aucun homme n'est rentré.</p></div>`;
  const n = m.batailles || 0, a = c.hiver ? A.armeDe(c, m) : m.arme, P = vie(m), chef = m.cid === c.lord && m.type === 'roi';
  const chiffres = [{ v: P.pv, mot: 'PV', bl: P.perdus > 0 }, ...caracteristiques(m).map(k => ({ v: k.v, mot: ABREGE[k.nom], bl: k.plaie < 0 }))];
  return `<div class="hmpage">${haut}
    <p class="hmcomptes"><b>${total(tous.length)}</b>${TROUPES.map(t => compte(t, tous.filter(x => x.type === t).length)).join('')}</p>
    <div class="hmdeux"><div class="hmliste${tous.length > 8 ? ' foule' : ''}${tous.length > 6 && village.length && retenus.length ? ' trois' : ''}">${groupe(village.length || retenus.length ? 'En marche' : '', devant)}${groupe('Retenus en otage', retenus, retenus.length > 1 ? 'Ils reviennent cet hiver, avec leur arme.' : 'Il revient cet hiver, avec son arme.')}${groupe('À Mikawa', village)}</div>
    <div class="hmfiche"><div class="hmvisage">${por(m)}<div><h2 class="hnom">${esc(m.name)}</h2>${rang({ type: m.type })}${titre(m.xp)}${chef ? '<p>Ton taishō</p>' : ''}${m.otage && !c.hiver ? `<p>En otage ${m.chez ? `chez le clan ${esc(m.chez)} ` : ''}jusqu'à l'hiver</p>` : ''}<p>${n ? `${n} bataille${n > 1 ? 's' : ''} livrée${n > 1 ? 's' : ''}` : 'N\'a pas encore combattu'}</p>${plaies(m)}</div></div>
      <p class="hmvie">${esc(histoire(m))}</p>
      <div class="hmchiffres">${chiffres.map(k => `<span class="${k.bl ? 'bl' : ''}"><b>${k.v}</b><small>${k.mot}</small></span>`).join('')}</div>
      ${a ? `<button class="harmeb" data-act="armes" data-arme="${a.id}" title="${esc(nomArme(a))} : voir les armes du clan"><span class="harme">${armeSvg(a, 'centre')}</span><span class="hanom"><b>${esc(a.surnom || S.WEAPONS[a.type].name)}</b><small>${esc(courte(a))}</small></span></button>` : `<p class="hmarme">${S.WEAPONS[m.weapon].name}</p>`}</div></div></div>`;
}
