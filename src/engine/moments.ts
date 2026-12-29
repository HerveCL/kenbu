/* Kenbu – les pages d'histoire déjà tournées (Hervé, 29/12/2026), sans affichage. Chaque page que Kamon a écrite garde ce qu'il faut pour être relue telle
 * qu'elle était, réponse comprise : les textes et les dessins suivent l'état de la partie, qui change ensuite. */
import type { Campaign, Member } from './campaign';
import { estChoix } from './ordre';
import type { Ordre } from './ordre';
import type { Heritier, Recit, Scene } from './recit';
import type { UnitType } from './board';

type Vu = { name: string; type: UnitType; portrait?: number; cid?: number };
export interface Moment {
  scene: Scene; /** nombre de batailles et de haltes déjà livrées quand la page a été tournée */ apres: number;
  reponse?: string; /** l'héritier : son clan, son seigneur mort au combat, le nom de l'otage */ clan?: string; mort?: boolean; otage?: string;
  /** Ce que la page montrait (absent pour une année commencée avant le 29/12/2026 : la page est nommée, sans pouvoir être rouverte). */
  vue?: { province: string; pas: number; clan: Vu[]; morts: (Vu & { province: string })[]; retirees: string[]; tues: number; heritier?: Heritier; victoire: boolean; halte: boolean };
}
const nu = (m: Vu): Vu => ({ name: m.name, type: m.type, portrait: m.portrait, ...(m.cid === undefined ? {} : { cid: m.cid }) });
/** Appelé au moment où la page se tourne, avant que la réponse prenne effet. */
export function retenir(c: Campaign, scene: Scene) {
  if (c.genre) return;
  const r = c.recit, h = scene === 'heritier' ? r?.heritier : undefined, reponse = h ? h.reponse : scene === 'comptes' ? r?.comptes : scene === 'pont' || scene === 'recolte' ? c.demandes?.reponse : estChoix(scene) ? c.ordre?.[scene] : undefined;
  const clos = c.hiver || c.status !== 'en_cours' ? c.chroniques?.at(-1) : undefined, guide = scene === 'sel' ? c.clan.find(m => m.cid === c.ordre?.guide)?.name : undefined; // page de fin : l'année est déjà close
  (clos ? clos.moments ||= [] : c.moments ||= anciens(c)).push(JSON.parse(JSON.stringify({ scene, apres: (clos ? clos.faits : c.chronique)?.length || 0, reponse, ...(guide ? { otage: guide } : {}), ...(h ? { clan: h.clan, mort: h.mort, otage: c.clan.find(m => m.cid === h.otage)?.name } : {}),
    vue: { province: c.nodes.find(n => n.id === c.path.at(-1))?.province || 'Mikawa', pas: Math.max(0, c.path.length - 1), clan: c.clan.map(nu), morts: c.memorial.map(d => ({ ...nu(d), province: d.province })), retirees: r?.retirees || [], tues: r?.tues || 0, heritier: h, victoire: c.results[c.path[0]] === 'victoire', halte: !!c.rest } })));
}
/** Année commencée avant que les pages soient gardées : on sait lesquelles ont été tournées, et qui a retiré sa signature. */
function anciens(c: Campaign): Moment[] {
  const r = c.recit, f = c.chronique || [], vus = (s: Scene) => !!r?.vus.includes(s), au: [Scene, number][] = [['ordre', 0], ['rentrent', 1], ['sceaux', 1], ['lettres', 1], ['rendues', 1], ['comptes', 3], ['insigne', 4]];
  return [...au.filter(([s]) => vus(s)).map(([scene, k]) => ({ scene, apres: Math.min(k, f.length), ...(scene === 'comptes' && r?.comptes ? { reponse: r.comptes } : {}) })),
    ...f.flatMap((x, i) => (r && x.won && x.step > 0 && x.kind !== 'chateau' && x.clan && r.heritier?.clan !== x.clan ? [{ scene: 'heritier' as const, apres: i + 1, clan: x.clan, reponse: r.retirees.includes(x.clan) ? 'oui' : 'non' }] : []))];
}
export const moments = (c: Campaign): Moment[] => c.moments || anciens(c);
/** La partie telle qu'elle était quand la page a été écrite, assez pour l'afficher de nouveau. */
export function revoir(c: Campaign, m: Moment, an: number): Campaign {
  const v = m.vue!, recit: Recit = { vus: [], retirees: v.retirees, tues: v.tues, heritier: v.heritier, comptes: m.scene === 'comptes' ? (m.reponse as 'nous' | 'deux') : undefined };
  const ordre: Ordre | undefined = estChoix(m.scene) ? { vus: [], [m.scene]: m.reponse, guide: v.clan.find(x => x.name === m.otage)?.cid } : c.ordre;
  return { ...c, ordre, clan: v.clan as Member[], memorial: v.morts as Campaign['memorial'], recit, demandes: { vues: [], reponse: m.scene === 'pont' || m.scene === 'recolte' ? (m.reponse as 'oui' | 'non') : undefined },
    path: Array.from({ length: v.pas + 1 }, () => 0), results: { 0: v.victoire ? 'victoire' : 'defaite' }, rest: v.halte ? ({} as Campaign['rest']) : undefined, hiver: undefined, status: 'en_cours', annees: (c.annees || []).slice(0, an - 1538) };
}
