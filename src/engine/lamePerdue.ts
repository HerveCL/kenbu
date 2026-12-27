/* Kenbu – la lame perdue (idée 4 de « Évolution de la campagne », acceptée par Hervé, 27/12/2026), sans affichage.
 * L'arme d'un homme aguerri mort dans une défaite reste sur le champ de bataille. Elle peut reparaître une fois, plus tard, dans la main d'un ennemi :
 * la fenêtre d'arrivée le nomme. Le tuer et gagner la bataille la rend au clan ; sinon elle est perdue pour de bon. L'ennemi, lui, ne se souvient de rien
 * et n'a rien de plus que les autres : seule l'arme revient. */
import { type ClanEntry, type UnitType, rng } from './board';
import type { Campaign, MapNode } from './campaign';
import type { Arme } from './armesClan';

export interface LamePerdue { arme: Arme; /** celui qui est tombé avec elle */ nom: string; province: string; /** rang de l'étape dans toute la partie */ depuis: number }
/** Étapes à attendre avant qu'elle puisse reparaître, chance à chaque bataille ensuite. */
export const ATTENTE = 2, CHANCE = 0.5;
const rangEtape = (c: Campaign, step: number) => (c.annee || 1) * 100 + step;

/** Elle reste aux mains de l'ennemi. */
export function egarer(c: Campaign, n: MapNode, arme: Arme, nom: string) { (c.egarees ||= []).push({ arme, nom, province: n.province, depuis: rangEtape(c, n.step) }); }
/** À l'arrivée dans une province : une lame perdue y est peut-être. Une seule par année, et chacune une seule fois. */
export function tirerLame(c: Campaign, n: MapNode): LamePerdue | undefined {
  if (c.lameVue === (c.annee || 1)) return undefined;
  const l = (c.egarees || []).filter(x => x.depuis + ATTENTE <= rangEtape(c, n.step)), rand = rng((c.seed * 257 + n.id * 41 + (c.annee || 1) * 7) >>> 0); rand();
  if (!l.length || rand() >= CHANCE) return undefined;
  const x = l[Math.floor(rand() * l.length)]; c.egarees = c.egarees!.filter(y => y !== x); c.lameVue = c.annee || 1; return x;
}
const RANG: Record<UnitType, number> = { cavalier: 3, hatamoto: 2, soldat: 1, monomi: 1, roi: 0 };
/** Celui qui la porte : jamais un taishō, qui garde l'arme de son clan ; l'homme de plus haut rang sinon, de préférence un de ceux qui se battent déjà avec cette arme. */
export function tenant<T extends ClanEntry>(armee: T[], a: Arme): T | undefined {
  const note = (e: T) => RANG[e.type] * 2 + (e.weapon === a.type ? 1 : 0);
  return armee.filter(e => e.type !== 'roi').reduce<T | undefined>((m, e) => (!m || note(e) > note(m) ? e : m), undefined);
}
